/**
 * @module
 * `fia/check`: the mistakes TypeScript's types can't see, found at compile
 * time. Some bugs type-check because the cause is *when* code runs, not what
 * type it has: `p(count.value)` is a valid string, but it is read once and the
 * page never updates. `check()` reads your project with the TypeScript
 * compiler's own type information and reports each one with the same code the
 * runtime would warn with (W101, W102, W103, W104, W106), so they fail the
 * build instead of showing up in the browser. It also reports code that works
 * but is provably slow (P301, P302), with the change that makes it fast.
 *
 * Fia stays dependency-free: you pass in the TypeScript compiler's API
 * (TypeScript 7.0's `typescript/unstable/async` or 7.1's `typescript/async`),
 * which your project already has. Editors use {@link checkFile}, which checks
 * one file of a project the language server already has open.
 *
 * @example
 * ```ts nocheck
 * // scripts/fia-check.ts, run with `bun scripts/fia-check.ts`
 * import { API } from "typescript/unstable/async";
 * import { SyntaxKind } from "typescript/unstable/ast";
 * import { check, formatProblem } from "@fia/core/check";
 *
 * const api = new API({ cwd: process.cwd() });
 * const problems = await check({ api, SyntaxKind, project: "tsconfig.json" });
 * await api.close();
 * for (const problem of problems) console.error(formatProblem(problem));
 * process.exit(problems.length > 0 ? 1 : 0);
 * ```
 */

import { fiaMessage } from "../errors";
import {
  ALL_TRAITS,
  DIRECT_CHILD_ALLOWLIST,
  DL_DIV_ALLOWED,
  HEAD_NOSCRIPT_ALLOWED,
  REQUIRED_DIRECT_PARENT,
  T_HTML_EL,
  T_SVG_CHILD,
  forbiddenRulesFor,
  formatTag,
  resolveQualTag,
  traitsOfTag,
  type CallAttrHints,
  type QualTag,
  type TagNs,
} from "./nesting";

// =============================================================================
// The part of the TypeScript 7 API that check() uses. Declared structurally
// so Fia imports nothing: the real API satisfies these interfaces, and a
// TypeScript release that changes them fails your type-check, not your build.
// =============================================================================

/** A syntax node from the TypeScript compiler API. */
export interface TsNode {
  /** The node's `SyntaxKind`. */
  readonly kind: number;
  /** The enclosing node; undefined only on a source file. */
  readonly parent: TsNode | undefined;
  /** Visit each direct child; stops at the first visitor result that isn't undefined. */
  forEachChild<T>(visit: (node: TsNode) => T): T | undefined;
  /** Where the node's text starts, without leading trivia. */
  getStart(sourceFile?: TsSourceFile): number;
  /** Where the node's text ends. */
  readonly end: number;
  /** The node's source text. */
  getText(sourceFile?: TsSourceFile): string;
}

/** A parsed source file from the TypeScript compiler API. */
export interface TsSourceFile extends TsNode {
  /** The file's absolute path. */
  readonly fileName: string;
  /** Whether it is a `.d.ts` file. */
  readonly isDeclarationFile: boolean;
  /** A 0-based line and column for a position in the file. */
  getLineAndCharacterOfPosition(position: number): { readonly line: number; readonly character: number };
}

/** A symbol from the TypeScript compiler API. */
export interface TsSymbol {
  /** The symbol's name. */
  readonly name: string;
  /** Where it is declared. */
  readonly declarations: readonly { readonly path: string }[];
  /** The symbol it is a member of, e.g. `Array` for `map`. */
  getParent(): Promise<TsSymbol | undefined>;
}

/** A type from the TypeScript compiler API. */
export interface TsType {
  /** The type's id, unique within a snapshot. */
  readonly id: number;
  /** The symbol of the class, interface or alias the type comes from. */
  getSymbol(): Promise<TsSymbol | undefined>;
  /** The symbol of the type alias the type was written with, e.g. `ReactiveStore` or `Result`. */
  getAliasSymbol(): Promise<TsSymbol | undefined>;
  /** Whether this type is a union type (`A | B`). */
  isUnionType(): this is TsUnionType;
  /** Whether this type is a generic type reference (e.g. `Promise<T>`). */
  isTypeReference(): boolean;
}

/** A union type from the TypeScript compiler API. */
export interface TsUnionType extends TsType {
  /** The constituent members of the union. */
  getTypes(): Promise<readonly TsType[]>;
}

/** The type checker of a TypeScript project. */
export interface TsChecker {
  /** The types of the nodes. */
  getTypeAtLocation(nodes: readonly TsNode[]): Promise<readonly (TsType | undefined)[]>;
  /** The symbols the nodes refer to. */
  getSymbolAtLocation(nodes: readonly TsNode[]): Promise<readonly (TsSymbol | undefined)[]>;
  /** The type arguments of a generic type reference, e.g. `T` in `Promise<T>`. */
  getTypeArguments(type: TsType): Promise<readonly TsType[]>;
}

/** A TypeScript project opened from a tsconfig. */
export interface TsProject {
  /** The tsconfig's absolute path; undefined for a project with no tsconfig (TypeScript 7.1). */
  readonly configFileName?: string | undefined;
  /** The project's program: its source files. */
  readonly program: {
    getSourceFileNames(): Promise<readonly string[]>;
    getSourceFile(fileName: string): Promise<TsSourceFile | undefined>;
  };
  /** The project's type checker. */
  readonly checker: TsChecker;
}

/** A snapshot of the projects a TypeScript API has open. */
export interface TsSnapshot {
  /** The projects in the snapshot. */
  getProjects(): readonly TsProject[];
  /** Release the snapshot; check() does once it has read it. */
  dispose(): Promise<void>;
}

/** An instance of `API` from TypeScript 7.0's `typescript/unstable/async`. */
export interface TsApi70 {
  /** Open a project; check() opens the one you name. */
  updateSnapshot(params: { openProject: string }): Promise<TsSnapshot>;
}

/** An instance of `API` from TypeScript 7.1's `typescript/async`. */
export interface TsApi71 {
  /** Open projects; check() opens the one you name. */
  createSnapshot(params: { openProjects: readonly string[] }): Promise<TsSnapshot>;
}

/** An instance of `API` from TypeScript 7.0 (`typescript/unstable/async`) or 7.1 (`typescript/async`). */
export type TsApi = TsApi70 | TsApi71;

/** The members of TypeScript's `SyntaxKind` enum that check() reads. */
export type TsSyntaxKind = Readonly<
  Record<
    | "Identifier" | "PropertyAccessExpression" | "CallExpression" | "BinaryExpression"
    | "PrefixUnaryExpression" | "PostfixUnaryExpression" | "ArrowFunction" | "FunctionExpression"
    | "FunctionDeclaration" | "MethodDeclaration" | "Constructor" | "GetAccessor" | "SetAccessor"
    | "PropertyDeclaration" | "EqualsToken" | "FirstCompoundAssignment" | "LastCompoundAssignment"
    | "PlusPlusToken" | "MinusMinusToken" | "DeleteExpression" | "ElementAccessExpression" | "StringLiteral"
    | "ForStatement" | "ForInStatement" | "ForOfStatement" | "WhileStatement" | "DoStatement"
    | "VariableDeclaration" | "Parameter" | "BindingElement" | "Block" | "IfStatement"
    | "SwitchStatement" | "TryStatement" | "ConditionalExpression" | "BreakStatement"
    | "ContinueStatement" | "ReturnStatement" | "ThrowStatement" | "ExpressionStatement"
    | "VoidExpression" | "ParenthesizedExpression" | "AwaitExpression" | "CommaToken"
    | "AmpersandAmpersandToken" | "BarBarToken" | "QuestionQuestionToken"
    | "AmpersandAmpersandEqualsToken" | "BarBarEqualsToken" | "QuestionQuestionEqualsToken",
    number
  >
>;

/** What {@link check} needs: the TypeScript API, its `SyntaxKind` enum, and the project to read. */
export interface CheckOptions {
  /** `new API({ cwd })` from `typescript/unstable/async` (7.0) or `typescript/async` (7.1). check() doesn't close it. */
  readonly api: TsApi;
  /** `SyntaxKind` from `typescript/unstable/ast` (7.0) or `typescript/ast` (7.1). */
  readonly SyntaxKind: TsSyntaxKind;
  /** The tsconfig to check, relative to the API's `cwd`. */
  readonly project: string;
  /**
   * Which of the project's files to check. Default: every file but
   * declaration files, `node_modules` and Fia's own source.
   */
  readonly include?: (fileName: string) => boolean;
  /**
   * Enforce strict error-first style by reporting `throw` statements (W110)
   * and `try`/`catch` statements (W111) in app code. Default `true`; set to
   * `false` to opt out. `W109` (discarded `Result`) is always on.
   */
  readonly strictErrors?: boolean;
}

/** One mistake found by {@link check}. */
export interface CheckProblem {
  /**
   * The mistake's code; see the errors page. A `W1xx` code is a correctness
   * mistake (W101–W106 are also reported by `fia/dev` at run time; W109–W111
   * enforce error-first `Result` handling); a `P3xx` code is a performance
   * mistake, reported only here.
   */
  readonly code: "W101" | "W102" | "W103" | "W104" | "W106" | "W109" | "W110" | "W111" | "W113" | "W114" | "W210" | "W223" | "P301" | "P302";
  /** The file's absolute path. */
  readonly file: string;
  /** 1-based line. */
  readonly line: number;
  /** 1-based column. */
  readonly column: number;
  /** 1-based line where the code the problem is about ends. */
  readonly endLine: number;
  /** 1-based column just past the end of the code the problem is about, so an editor can underline it. */
  readonly endColumn: number;
  /** What is wrong and how to fix it, starting with `[Fia W1xx]` and ending with a link to the errors page. */
  readonly message: string;
}

// =============================================================================
// Which Fia function a call is
// =============================================================================

/**
 * What a call to one of Fia's functions does, for the rules. "document" is
 * `html`/`head`/`body`, element functions meant for the top level of a program.
 * "headOnly" is `title`/`base`/`link`/`meta`, which are only valid inside `head()`.
 * "shared" is `style`/`script`/`template`, valid in both `<head>` and `<body>`.
 */
type FiaCall = "element" | "headOnly" | "shared" | "document" | "control" | "effect" | "signal";

/**
 * Fia's files that declare the types check() looks for, wherever the package
 * is installed: the TypeScript source (a checkout, or JSR for Deno), or the
 * declaration files JSR's npm layer ships (`_dist/src/core/...d.ts`).
 */
const FIA_FILE = /(?:^|\/)core\/(reactivity\/reactivity|control\/control|result\/result|svg\/svg|elements\/\w+)(?:\.d)?\.ts$/i;
const RESULT_FILE = /(?:^|\/)core\/result\/result(?:\.d)?\.ts$/i;
const CONTROL = new Set(["Show", "Each", "Match", "Portal"]);
const HEAD_ONLY_FACTORIES = new Set(["TitleElementFactory", "BaseElementFactory", "LinkElementFactory", "MetaElementFactory"]);
const SHARED_FACTORIES = new Set(["StyleElementFactory", "ScriptElementFactory", "TemplateElementFactory"]);
const RESULT_ALIAS = new Set(["Result"]);
const RESULT_VARIANTS = new Set(["Ok", "Err"]);
const PROMISE_NAMES = new Set(["Promise", "PromiseLike"]);

/**
 * Which Fia function a callee is, from the symbol of its type: a function's
 * own symbol (`$e`, `Show`), or the interface an element factory is
 * declared with (`TextElementFactory<"p">`). Types survive imports, renames
 * and globals, so this finds `p` however it got into scope.
 */
function classify(symbol: TsSymbol): FiaCall | undefined {
  const file = FIA_FILE.exec(symbol.declarations[0]?.path ?? "")?.[1];
  if (file === undefined) return undefined;
  if (file === "reactivity/reactivity") return symbol.name === "$e" ? "effect" : symbol.name === "$" ? "signal" : undefined;
  if (file === "control/control") return CONTROL.has(symbol.name) ? "control" : undefined;
  if (symbol.name === "DocumentElementFactory") return "document";
  if (HEAD_ONLY_FACTORIES.has(symbol.name)) return "headOnly";
  if (SHARED_FACTORIES.has(symbol.name)) return "shared";
  return symbol.name.endsWith("ElementFactory") ? "element" : undefined;
}

// =============================================================================
// The check
// =============================================================================

/**
 * Check a TypeScript project for the Fia mistakes that type-check but
 * misbehave at run time, and return each one with its code, place and fix.
 *
 * Reported (each is also a `fia/dev` runtime warning; see the errors page):
 *
 * - **W101**: `$e()` at the top level of a module, outside any owner.
 * - **W102**: a computed `$(() => ...)` that writes a signal.
 * - **W103**: an element or `Show`/`Each`/`Match`/`Portal` at the top level of a module, with no parent
 *   (`head()` and `body()` are meant for the top level, so they aren't reported).
 * - **W104**: a writable signal read in the arguments of an element or
 *   control-flow call (`p(count.value)`), which shows its first value forever.
 * - **W106**: an effect that writes a signal it also reads.
 * - **W113**: a `<head>`-only element (`title()`, `base()`, `meta()`, `link()`)
 *   called outside `head()`, directly or through a helper function, or illegal
 *   `head()`/`body()`/`html()` nesting.
 * - **W114**: invalid HTML5/SVG parent–child or ancestor–descendant nesting
 *   (e.g. `div()` inside `p()`, `tr()` directly inside `table()`, orphan
 *   `li()`/`td()`/`option()`, HTML inside `svg()`, SVG shapes outside `svg()`,
 *   nested `form()`/`a()`/`button()`, or misordered `summary()`/`source()`/`caption()`).
 * - **W223**: interactive control nested inside `<a>` or `<button>`, directly
 *   or through helper functions.
 *
 * And the performance mistakes, which only this check reports:
 *
 * - **P301**: `delete` of a property the object's type declares, which makes
 *   V8 store the object as a slow dictionary.
 * - **P302**: a signal or store property read on every iteration of a loop
 *   (or array callback) in an effect or computed, though nothing in the loop
 *   writes it: read it once before the loop.
 *
 * It reports only what it can prove from the source, so it never flags
 * correct code; `enableDiagnostics()` in `fia/dev` still catches the cases
 * that only show at run time.
 *
 * @param options - The TypeScript API, its `SyntaxKind` enum, and the tsconfig to check
 * @returns The problems found, in file and position order
 *
 * @example
 * ```ts nocheck
 * import { API } from "typescript/unstable/async";
 * import { SyntaxKind } from "typescript/unstable/ast";
 * import { check, formatProblem } from "@fia/core/check";
 *
 * const api = new API({ cwd: process.cwd() });
 * const problems = await check({ api, SyntaxKind, project: "tsconfig.json" });
 * await api.close();
 * for (const problem of problems) console.error(formatProblem(problem));
 * ```
 */
export async function check(options: CheckOptions): Promise<CheckProblem[]> {
  const { api, project: config } = options;
  const snapshot = "createSnapshot" in api
    ? await api.createSnapshot({ openProjects: [config] })
    : await api.updateSnapshot({ openProject: config });
  try {
    // The snapshot holds every project the API has opened: pick this one
    const wanted = "/" + config.replace(/^\.\//, "");
    const project = snapshot.getProjects().find((p) => p.configFileName === config || p.configFileName?.endsWith(wanted) === true);
    if (project === undefined) throw new Error(`fia/check: TypeScript opened no project for ${config}`);
    const fileNames = await project.program.getSourceFileNames();
    // Fia's own source (core/ and testing/) is wherever its reactivity module is (a checkout mapped with `paths` included)
    const fiaRoots = fileNames.flatMap((f) => {
      const base = /^(.*\/)core\/reactivity\/reactivity(?:\.d)?\.ts$/.exec(f)?.[1];
      return base !== undefined ? [`${base}core/`, `${base}testing/`] : [];
    });
    const include = options.include ?? ((f: string) => defaultInclude(f) && !fiaRoots.some((root) => f.startsWith(root)));
    const problems: CheckProblem[] = [];
    for (const fileName of fileNames) {
      if (!include(fileName)) continue;
      const file = await project.program.getSourceFile(fileName);
      if (file === undefined || file.isDeclarationFile) continue;
      problems.push(...(await checkSource(file, project.checker, options.SyntaxKind, options.strictErrors !== false)));
    }
    return problems;
  } finally {
    await snapshot.dispose();
  }
}

/** What {@link checkFile} needs: a project that is already open, its `SyntaxKind` enum, and the file to check. */
export interface CheckFileOptions {
  /**
   * The project the file belongs to, from a snapshot you hold: in an editor,
   * `snapshot.getDefaultProjectForFile(file)` on the language server's
   * current snapshot, which includes unsaved changes.
   */
  readonly project: TsProject;
  /** `SyntaxKind` from `typescript/unstable/ast` (7.0) or `typescript/ast` (7.1). */
  readonly SyntaxKind: TsSyntaxKind;
  /** The file's absolute path. */
  readonly file: string;
  /**
   * Enforce strict error-first style by reporting `throw` statements (W110)
   * and `try`/`catch` statements (W111). Default `true`; set to `false` to opt out.
   */
  readonly strictErrors?: boolean;
}

/**
 * Check one file of a project that is already open, for the same mistakes as
 * {@link check}. This is what an editor runs as you type: it reads the
 * snapshot you pass, so it sees unsaved changes when that snapshot is the
 * language server's, and opens nothing itself.
 *
 * Declaration files, files under `node_modules` and Fia's own modules give no
 * problems, as in {@link check}.
 *
 * @param options - The project, its `SyntaxKind` enum, and the file to check
 * @returns The file's problems, in position order
 *
 * @example
 * ```ts nocheck
 * import { API } from "typescript/async";
 * import { SyntaxKind } from "typescript/ast";
 * import { checkFile } from "@fia/core/check";
 *
 * const api = await API.fromLSPConnection({ pipe }); // the editor's language server
 * const snapshot = await api.getCurrentLanguageServerSnapshot();
 * const project = await snapshot.getDefaultProjectForFile(fileName);
 * if (project) for (const problem of await checkFile({ project, SyntaxKind, file: fileName })) show(problem);
 * await snapshot.dispose();
 * ```
 */
export async function checkFile(options: CheckFileOptions): Promise<CheckProblem[]> {
  if (!defaultInclude(options.file)) return [];
  const file = await options.project.program.getSourceFile(options.file);
  if (file === undefined || file.isDeclarationFile) return [];
  return checkSource(file, options.project.checker, options.SyntaxKind, options.strictErrors !== false);
}

function defaultInclude(fileName: string): boolean {
  return !fileName.includes("/node_modules/") && !FIA_FILE.test(fileName) && !fileName.endsWith(".d.ts");
}

/**
 * Format a problem the way compilers do, `file:line:column - error W104: message`,
 * so editors and terminals link to the place.
 *
 * @param problem - A problem from {@link check}
 * @param cwd - Print the path relative to this directory (default: absolute)
 * @returns One line of text
 *
 * @example
 * ```ts nocheck
 * for (const problem of await check(options)) console.error(formatProblem(problem, process.cwd()));
 * ```
 */
export function formatProblem(problem: CheckProblem, cwd?: string): string {
  const file = cwd !== undefined && problem.file.startsWith(cwd + "/") ? problem.file.slice(cwd.length + 1) : problem.file;
  return `${file}:${problem.line}:${problem.column} - error ${problem.code}: ${problem.message}`;
}

/** A call expression: `callee(...arguments)`, or `callee?.(...)`. */
interface CallNode extends TsNode { readonly expression: TsNode; readonly arguments: readonly TsNode[]; readonly questionDotToken?: TsNode }
/** A property access: `expression.name`, or `expression?.name`. */
interface AccessNode extends TsNode { readonly expression: TsNode; readonly name: TsNode; readonly questionDotToken?: TsNode }
/** An element access: `expression[argumentExpression]`, or `expression?.[...]`. */
interface ElementNode extends TsNode { readonly expression: TsNode; readonly argumentExpression: TsNode; readonly questionDotToken?: TsNode }
/** A binary expression, assignments included: `left op right`. */
interface BinaryNode extends TsNode { readonly left: TsNode; readonly operatorToken: TsNode; readonly right: TsNode }
/** A prefix or postfix unary expression: `++operand`, `operand--`. */
interface UnaryNode extends TsNode { readonly operand: TsNode; readonly operator: number }
/** A `delete expression`. */
interface DeleteNode extends TsNode { readonly expression: TsNode }
/** An `ExpressionStatement`, `ParenthesizedExpression`, or `AwaitExpression`. */
interface ExpressionWrapperNode extends TsNode { readonly expression: TsNode }
/**
 * A loop. `for` runs `condition`, `incrementor` and `statement` on every
 * iteration; `while` and `do` run `expression` (their condition) and
 * `statement`; `for...of` and `for...in` evaluate `expression` (the iterable)
 * once, then run `statement`.
 */
interface LoopNode extends TsNode {
  readonly statement: TsNode;
  readonly initializer?: TsNode;
  readonly condition?: TsNode;
  readonly incrementor?: TsNode;
  readonly expression?: TsNode;
}
/** A declaration that binds names: a variable, a parameter or a destructuring element. */
interface BindingNode extends TsNode { readonly name?: TsNode }
/** A block: `{ statements }`. */
interface BlockNode extends TsNode { readonly statements: readonly TsNode[] }
/** An `if` or `switch`: `expression` always runs, the branches may not. */
interface BranchNode extends TsNode { readonly expression: TsNode }
/** A conditional expression: `condition ? whenTrue : whenFalse`. */
interface ConditionalNode extends TsNode { readonly condition: TsNode }

/** A read or write of a signal: `x.value`, `x()` or `x(v)`. */
interface Access {
  readonly node: TsNode;
  /** The signal expression, e.g. `count` in `count.value`. */
  readonly target: TsNode;
  readonly read: boolean;
  readonly write: boolean;
}

async function checkSource(
  file: TsSourceFile,
  checker: TsChecker,
  K: TsSyntaxKind,
  strictErrors: boolean,
): Promise<CheckProblem[]> {
  const isCall = (n: TsNode): n is CallNode => n.kind === K.CallExpression;
  const isAccess = (n: TsNode): n is AccessNode => n.kind === K.PropertyAccessExpression;
  const isBinary = (n: TsNode): n is BinaryNode => n.kind === K.BinaryExpression;
  const isUnary = (n: TsNode): n is UnaryNode => n.kind === K.PrefixUnaryExpression || n.kind === K.PostfixUnaryExpression;
  const isFunction = (n: TsNode): boolean =>
    n.kind === K.ArrowFunction || n.kind === K.FunctionExpression || n.kind === K.FunctionDeclaration ||
    n.kind === K.MethodDeclaration || n.kind === K.Constructor || n.kind === K.GetAccessor ||
    n.kind === K.SetAccessor || n.kind === K.PropertyDeclaration;

  const isElement = (n: TsNode): n is ElementNode => n.kind === K.ElementAccessExpression;
  const isDelete = (n: TsNode): n is DeleteNode => n.kind === K.DeleteExpression;
  const isExprStmt = (n: TsNode): n is ExpressionWrapperNode => n.kind === K.ExpressionStatement;

  const problems: CheckProblem[] = [];
  const report = (code: CheckProblem["code"], node: TsNode, message: string): void => {
    const start = file.getLineAndCharacterOfPosition(node.getStart(file));
    const end = file.getLineAndCharacterOfPosition(node.end);
    problems.push({
      code, file: file.fileName, line: start.line + 1, column: start.character + 1,
      endLine: end.line + 1, endColumn: end.character + 1, message: fiaMessage(code, message),
    });
  };
  const sorted = (): CheckProblem[] => problems.sort((a, b) => a.line - b.line || a.column - b.column);
  const text = (node: TsNode): string => node.getText(file);

  // 1. Every call, signal-shaped access, delete, discarded expression, and (in strict mode) throw/try
  const calls: CallNode[] = [];
  const accesses: Access[] = [];
  const deletes: DeleteNode[] = [];
  const discarded: TsNode[] = [];
  const throws: TsNode[] = [];
  const tries: TsNode[] = [];

  const collectDiscarded = (expr: TsNode): void => {
    let cur = expr;
    while (
      cur.kind === K.ParenthesizedExpression ||
      cur.kind === K.AwaitExpression ||
      cur.kind === K.VoidExpression
    ) {
      cur = (cur as ExpressionWrapperNode).expression;
    }
    if (isBinary(cur)) {
      const op = cur.operatorToken.kind;
      if (op === K.CommaToken) {
        collectDiscarded(cur.left);
        collectDiscarded(cur.right);
        return;
      }
      if (op === K.EqualsToken || (op >= K.FirstCompoundAssignment && op <= K.LastCompoundAssignment)) {
        return;
      }
    }
    discarded.push(cur);
  };

  const visit = (node: TsNode): void => {
    if (isDelete(node)) deletes.push(node);
    if (isExprStmt(node)) collectDiscarded(node.expression);
    if (strictErrors) {
      if (node.kind === K.ThrowStatement) throws.push(node);
      else if (node.kind === K.TryStatement) tries.push(node);
    }
    if (isCall(node)) {
      calls.push(node);
      if (node.arguments.length <= 1) {
        accesses.push({ node, target: node.expression, read: node.arguments.length === 0, write: node.arguments.length === 1 });
      }
    } else if (isAccess(node) && node.name.getText(file) === "value") {
      const parent = node.parent;
      let read = true;
      let write = false;
      if (parent !== undefined && isBinary(parent) && parent.left === node) {
        const op = parent.operatorToken.kind;
        if (op === K.EqualsToken) { read = false; write = true; }
        else if (op >= K.FirstCompoundAssignment && op <= K.LastCompoundAssignment) write = true;
      } else if (parent !== undefined && isUnary(parent) && (parent.operator === K.PlusPlusToken || parent.operator === K.MinusMinusToken)) {
        write = true;
      }
      accesses.push({ node, target: node.expression, read, write });
    }
    node.forEachChild(visit);
  };
  file.forEachChild(visit);

  // W110 / W111 (strictErrors): disallow throw and try/catch in app code
  for (const node of throws) {
    report("W110", node, "`throw` is disallowed in error-first mode. Return `err(...)` as a `Result<T, E>` so callers handle the failure explicitly.");
  }
  for (const node of tries) {
    report("W111", node, "`try`/`catch` is disallowed in error-first mode. Wrap throwing JS or Web APIs with `tryCatch(...)` or `tryAsync(...)` at the boundary.");
  }

  // The symbol of each type, fetched once per type
  const typeSymbols = new Map<number, TsSymbol | undefined>();
  const symbolOf = async (type: TsType | undefined): Promise<TsSymbol | undefined> => {
    if (type === undefined) return undefined;
    if (!typeSymbols.has(type.id)) typeSymbols.set(type.id, await type.getSymbol());
    return typeSymbols.get(type.id);
  };

  // W109: discarded Result (must-use), checked even in non-UI modules
  if (discarded.length > 0) {
    const isResultSymbol = (symbol: TsSymbol | undefined, names: ReadonlySet<string>): boolean =>
      symbol !== undefined && names.has(symbol.name) && symbol.declarations.some((d) => RESULT_FILE.test(d.path));
    const resultCache = new Map<number, boolean>();
    const containsResult = async (
      type: TsType | undefined,
      seen: Set<number>,
      cycle: { hit: boolean },
    ): Promise<boolean> => {
      if (type === undefined) return false;
      const cached = resultCache.get(type.id);
      if (cached !== undefined) return cached;
      if (seen.has(type.id)) {
        cycle.hit = true;
        return false;
      }
      seen.add(type.id);
      let found = false;
      const alias = await type.getAliasSymbol();
      if (isResultSymbol(alias, RESULT_ALIAS)) {
        found = true;
      } else {
        const symbol = await symbolOf(type);
        if (isResultSymbol(symbol, RESULT_VARIANTS)) {
          found = true;
        } else if (type.isUnionType()) {
          for (const member of await type.getTypes()) {
            if (await containsResult(member, seen, cycle)) {
              found = true;
              break;
            }
          }
        } else if (type.isTypeReference() && symbol !== undefined && PROMISE_NAMES.has(symbol.name)) {
          for (const arg of await checker.getTypeArguments(type)) {
            if (await containsResult(arg, seen, cycle)) {
              found = true;
              break;
            }
          }
        }
      }
      if (!cycle.hit) resultCache.set(type.id, found);
      return found;
    };

    const discardedTypes = await checker.getTypeAtLocation(discarded);
    for (let i = 0; i < discarded.length; i++) {
      if (await containsResult(discardedTypes[i], new Set<number>(), { hit: false })) {
        const node = discarded[i]!;
        report("W109", node, `The Result returned by ${text(node)} is discarded without checking \`ok\`. Assign it and handle \`!result.ok\`, or return it to the caller.`);
      }
    }
  }

  // P301: `delete` of a property the type declares (one batched request). An
  // index signature's key resolves to `__index`, a tuple's to a number, and an
  // array's to nothing: deleting those makes a hole, which costs nothing
  // measurable, so only a named property of an object is reported.
  const deleted = deletes.flatMap((d) => {
    const target = d.expression;
    if (isAccess(target)) return [{ node: d, object: target.expression, key: target.name }];
    // A variable key resolves to the variable, not to a property: only a literal key names one
    if (isElement(target) && target.argumentExpression.kind === K.StringLiteral) return [{ node: d, object: target.expression, key: target.argumentExpression }];
    return [];
  });
  if (deleted.length > 0) {
    const keySymbols = await checker.getSymbolAtLocation(deleted.map((d) => d.key));
    for (let i = 0; i < deleted.length; i++) {
      const name = keySymbols[i]?.name;
      if (name === undefined || name === "__index" || /^\d+$/.test(name)) continue;
      const { node, object } = deleted[i]!;
      report("P301", node, `${text(node)} removes a property its type declares, so V8 stops using the object's hidden class and stores it as a dictionary: every later read or write of ${text(object)}'s properties is slower. Assign undefined instead (under exactOptionalPropertyTypes, declare it ${name}?: T | undefined), copy it without the property (const { ${name}, ...rest } = ${text(object)}), or use a Map for keys that come and go.`);
    }
  }
  if (calls.length === 0) return sorted();

  // 2. Which calls are Fia's (one batched request)
  const calleeTypes = await checker.getTypeAtLocation(calls.map((c) => c.expression));
  const fia = new Map<CallNode, FiaCall>();
  const tagOf = new Map<CallNode, QualTag>();
  for (let i = 0; i < calls.length; i++) {
    const call = calls[i]!;
    const symbol = await symbolOf(calleeTypes[i]);
    const kind = symbol === undefined ? undefined : classify(symbol);
    if (kind === undefined) continue;
    fia.set(call, kind);
    if (kind === "element" || kind === "headOnly" || kind === "shared" || kind === "document") {
      const path = symbol?.declarations[0]?.path ?? "";
      const ns: TagNs = /\/svg\/svg(?:\.d)?\.ts$/i.test(path) ? "svg" : "html";
      const leaf = text(call.expression).split(".").pop() ?? text(call.expression);
      tagOf.set(call, resolveQualTag(ns, leaf));
    }
  }
  if (fia.size === 0) return sorted();

  // 3. Which accesses are on a writable signal (one batched request)
  const signalAccesses = accesses.filter((a) => !(isCall(a.node) && fia.has(a.node)));
  const types = await checker.getTypeAtLocation(signalAccesses.map((a) => a.target));
  const writable = new Set<TsNode>();
  for (let i = 0; i < signalAccesses.length; i++) {
    const symbol = await symbolOf(types[i]);
    if (symbol?.name === "WritableSignal" && FIA_FILE.test(symbol.declarations[0]?.path ?? "")) writable.add(signalAccesses[i]!.node);
  }
  const signalAt = new Map<TsNode, Access>();
  for (const a of signalAccesses) if (writable.has(a.node)) signalAt.set(a.node, a);

  // 4. The rules
  const atModuleScope = (node: TsNode): boolean => {
    for (let n = node.parent; n !== undefined; n = n.parent) if (isFunction(n)) return false;
    return true;
  };
  /**
   * The signal accesses that run when `node` is evaluated, or when it runs if
   * it is a function: not those in functions nested inside it, which run
   * later or not at all.
   */
  const signalsIn = (node: TsNode): Access[] => {
    const found: Access[] = [];
    const walk = (n: TsNode): void => {
      const access = signalAt.get(n);
      if (access !== undefined) found.push(access);
      if (!isFunction(n)) n.forEachChild(walk);
    };
    if (isFunction(node)) node.forEachChild(walk);
    else walk(node);
    return found;
  };
  const reported = new Set<TsNode>();

  for (const [call, kind] of fia) {
    const name = text(call.expression);
    const fn = call.arguments[0];
    if (kind === "effect") {
      if (atModuleScope(call)) {
        report("W101", call, `${name}() runs at the top level of the module, outside any owner, so nothing disposes it. Create it inside a component (under mount() or render()), or in root() and keep the dispose function.`);
      }
      if (fn !== undefined && isFunction(fn)) {
        const inBody = signalsIn(fn);
        const readTargets = new Set(inBody.filter((a) => a.read).map((a) => text(a.target)));
        for (const a of inBody) {
          if (a.write && readTargets.has(text(a.target))) {
            report("W106", a.node, `This effect writes ${text(a.target)} and reads it in the same run, so it re-runs itself. Derive the value with $(() => ...) instead, or read it with ${text(a.target)}.peek() if the effect shouldn't depend on it.`);
            readTargets.delete(text(a.target));
          }
        }
      }
    } else if (kind === "signal") {
      if (fn !== undefined && isFunction(fn)) {
        for (const a of signalsIn(fn)) {
          if (a.write) report("W102", a.node, `This computed writes ${text(a.target)}. Computeds must be pure: derive ${text(a.target)} with its own $(() => ...), or write it from an effect or an event handler.`);
        }
      }
    } else {
      if (kind !== "document" && kind !== "headOnly" && atModuleScope(call)) {
        report("W103", call, `${name}() runs at the top level of the module, with no parent element, so it is appended to document.body. Create it inside a component passed to mount(), or inside a parent element's children callback.`);
      }
      for (const arg of call.arguments) {
        if (isFunction(arg)) continue; // children, handlers and conditions run later, tracked
        for (const a of signalsIn(arg)) {
          if (!a.read || reported.has(a.node)) continue;
          reported.add(a.node);
          const signal = text(a.target);
          report("W104", a.node, `${text(a.node)} is read once while rendering, so ${name}() shows its first value and never updates. Pass the signal itself (${signal}), or derive the value: $(() => ...${text(a.node)}...).`);
        }
      }
    }
  }

  checkHeadScopes();
  checkNesting();
  checkHeadingOrder();
  await checkLoopReads();
  return sorted();

  /**
   * W114 / W223: full HTML5 & SVG 2 parent–child, ancestor–descendant,
   * namespace boundary, and ordering/cardinality validation with single-file
   * helper call-graph propagation. Zero runtime bundle cost.
   */
  function checkNesting(): void {
    const isIdentifier = (n: TsNode): boolean => n.kind === K.Identifier;
    const leafName = (expr: TsNode): string => text(expr).split(".").pop() ?? text(expr);
    const isPortalCall = (c: CallNode): boolean => fia.get(c) === "control" && leafName(c.expression) === "Portal";
    const isPassThroughCall = (c: CallNode): boolean => {
      const k = fia.get(c);
      if (k === "control") return !isPortalCall(c);
      return k === undefined && leafName(c.expression) === "fragment";
    };

    const attrHintsOf = (call: CallNode, q: QualTag): CallAttrHints => {
      const args = call.arguments;
      const first = args[0];
      const objText = args.find((a) => !isFunction(a) && text(a).trimStart().startsWith("{"))?.getText(file) ?? "";
      const hasHref = (q === "html:a" && first !== undefined && !isFunction(first) && !text(first).trimStart().startsWith("{"))
        || /\bhref\s*:/.test(objText);
      const isHiddenInput = q === "html:input" && /\btype\s*:\s*["']hidden["']/.test(objText);
      const hasControls = (q === "html:audio" || q === "html:video") && /\bcontrols\s*:/.test(objText) && !/\bcontrols\s*:\s*false\b/.test(objText);
      const hasItemProp = /\bitem[Pp]rop\s*:/.test(objText);
      return { isHiddenInput, hasControls, hasItemProp, isLinkWithoutHref: q === "html:a" && !hasHref };
    };

    // 1. Collect top-level helper functions
    interface HelperSummary {
      readonly name: string;
      readonly node: TsNode;
      readonly rootTags: Set<QualTag>;
      readonly rootChain: Map<QualTag, readonly string[]>;
      traitMask: number;
      readonly traitChain: Map<number, readonly string[]>;
    }
    const localFns = new Map<string, HelperSummary>();
    const fnByNode = new Map<TsNode, HelperSummary>();
    const registerFn = (name: string, node: TsNode): void => {
      const summary: HelperSummary = {
        name,
        node,
        rootTags: new Set(),
        rootChain: new Map(),
        traitMask: 0,
        traitChain: new Map(),
      };
      localFns.set(name, summary);
      fnByNode.set(node, summary);
    };
    file.forEachChild((top) => {
      if (top.kind === K.FunctionDeclaration) {
        const nameNode = (top as BindingNode).name;
        if (nameNode !== undefined && isIdentifier(nameNode)) registerFn(text(nameNode), top);
      } else {
        const scan = (n: TsNode): void => {
          if (n.kind === K.VariableDeclaration) {
            const vd = n as BindingNode & { readonly initializer?: TsNode };
            if (vd.name !== undefined && isIdentifier(vd.name) && vd.initializer !== undefined && isFunction(vd.initializer)) {
              registerFn(text(vd.name), vd.initializer);
            }
            return;
          }
          if (!isFunction(n)) n.forEachChild(scan);
        };
        scan(top);
      }
    });

    /**
     * Ancestor chain for a call node, nearest first, stopping at scope-reset
     * boundaries (`Portal`, `template`) or the enclosing helper function.
     */
    interface AncestorInfo {
      /** Nearest element parent (including transparent ones), or undefined at root/reset. */
      readonly directParent: QualTag | undefined;
      /** True if inside a `<dl><div>` wrapper (allows `dt`/`dd`!). */
      readonly isDlDiv: boolean;
      /** True if inside `<head><noscript>` (only `link`/`style`/`meta`). */
      readonly isHeadNoscript: boolean;
      /** All enclosing element tags (nearest first) up to a scope reset or helper boundary. */
      readonly chain: readonly QualTag[];
      /** Enclosing helper function if not inside a reset boundary. */
      readonly ownerFn: HelperSummary | undefined;
    }

    const ancestorsOf = (node: TsNode): AncestorInfo => {
      const chain: QualTag[] = [];
      let ownerFn: HelperSummary | undefined;
      for (let cur = node.parent; cur !== undefined; cur = cur.parent) {
        if (!isFunction(cur)) continue;
        const helper = fnByNode.get(cur);
        if (helper !== undefined) {
          ownerFn = helper;
          break;
        }
        const p = cur.parent;
        if (p !== undefined && isCall(p) && p.arguments.includes(cur)) {
          if (isPortalCall(p)) break;
          if (isPassThroughCall(p)) continue;
          const pq = tagOf.get(p);
          if (pq === "html:template") break;
          if (pq !== undefined) {
            chain.push(pq);
            if (pq === "svg:foreignObject") break;
            continue;
          }
        }
        // Arbitrary non-helper callback (e.g. `.map(() => ...)` or `mount(() => ...)`)
        // Keep walking only if inside a plain array callback inside an element; stop at named/other callbacks
        if (p !== undefined && isCall(p) && fia.get(p) === undefined) {
          const pname = leafName(p.expression);
          if (pname === "map" || pname === "forEach" || pname === "flatMap" || pname === "filter") continue;
        }
        break;
      }
      const directParent = chain[0];
      const isDlDiv = directParent === "html:div" && chain[1] === "html:dl";
      const isHeadNoscript = directParent === "html:noscript" && chain.includes("html:head");
      return { directParent, isDlDiv, isHeadNoscript, chain, ownerFn };
    };

    const isShadowed = (node: TsNode, name: string): boolean => {
      for (let cur = node.parent; cur !== undefined; cur = cur.parent) {
        if (cur.kind === K.Parameter || cur.kind === K.VariableDeclaration) {
          const b = cur as BindingNode;
          if (b.name !== undefined && text(b.name) === name) return true;
        }
      }
      return false;
    };

    // 2. Seed helper summaries from direct element calls
    interface HelperEdge {
      readonly caller: HelperSummary;
      readonly callee: HelperSummary;
      readonly atRoot: boolean;
      readonly insideForeignObject: boolean;
      readonly insideSvg: boolean;
    }
    const edges: HelperEdge[] = [];
    const callRecords: { readonly call: CallNode; readonly anc: AncestorInfo; readonly q: QualTag | undefined; readonly helper: HelperSummary | undefined }[] = [];

    for (const call of calls) {
      const q = tagOf.get(call);
      const anc = ancestorsOf(call);
      if (q !== undefined) {
        callRecords.push({ call, anc, q, helper: undefined });
        const owner = anc.ownerFn;
        if (owner !== undefined) {
          const hints = attrHintsOf(call, q);
          const traits = traitsOfTag(q, hints);
          if (anc.directParent === undefined) {
            if (!owner.rootTags.has(q)) {
              owner.rootTags.add(q);
              owner.rootChain.set(q, [q]);
            }
          }
          // Only propagate traits upward into owner if NOT hidden behind `<svg>` (HTML inside foreignObject) or `template`
          const inSvg = anc.chain.includes("svg:svg");
          const inForeign = anc.chain.includes("svg:foreignObject");
          for (const bit of ALL_TRAITS) {
            if ((traits & bit) === 0) continue;
            if (bit === T_SVG_CHILD && inSvg) continue;
            if (bit === T_HTML_EL && inForeign) continue;
            if ((owner.traitMask & bit) === 0) {
              owner.traitMask |= bit;
              owner.traitChain.set(bit, [leafName(call.expression)]);
            }
          }
        }
      } else if (fia.get(call) === undefined && isIdentifier(call.expression)) {
        const name = text(call.expression);
        const callee = localFns.get(name);
        if (callee !== undefined && !isShadowed(call, name)) {
          callRecords.push({ call, anc, q: undefined, helper: callee });
          if (anc.ownerFn !== undefined) {
            edges.push({
              caller: anc.ownerFn,
              callee,
              atRoot: anc.directParent === undefined,
              insideForeignObject: anc.chain.includes("svg:foreignObject"),
              insideSvg: anc.chain.includes("svg:svg"),
            });
          }
        }
      }
    }

    // 3. Propagate helper summaries to a fixed point
    let changed = true;
    while (changed) {
      changed = false;
      for (const e of edges) {
        if (e.atRoot) {
          for (const [rt, rchain] of e.callee.rootChain) {
            if (!e.caller.rootTags.has(rt)) {
              e.caller.rootTags.add(rt);
              e.caller.rootChain.set(rt, [e.callee.name, ...rchain]);
              changed = true;
            }
          }
        }
        for (const bit of ALL_TRAITS) {
          if ((e.callee.traitMask & bit) === 0) continue;
          if (bit === T_SVG_CHILD && e.insideSvg) continue;
          if (bit === T_HTML_EL && e.insideForeignObject) continue;
          if ((e.caller.traitMask & bit) === 0) {
            e.caller.traitMask |= bit;
            const prev = e.callee.traitChain.get(bit) ?? [];
            e.caller.traitChain.set(bit, [e.callee.name, ...prev]);
            changed = true;
          }
        }
      }
    }

    const fmtChain = (names: readonly string[]): string => names.map((n) => `${n}()`).join(" → ");
    const reportedNodes = new Set<TsNode>();
    const emit = (code: "W114" | "W223", node: TsNode, msg: string): void => {
      if (reportedNodes.has(node)) return;
      reportedNodes.add(node);
      report(code, node, msg);
    };

    const isHeadDocNested = (parent: QualTag, child: QualTag): boolean =>
      (parent === "html:head" && child === "html:body") ||
      (parent === "html:body" && child === "html:head") ||
      ((parent === "html:head" || parent === "html:body") && child === "html:html");

    const checkDirectTag = (call: CallNode, anc: AncestorInfo, child: QualTag, label: string, hints: CallAttrHints): void => {
      const parent = anc.directParent;

      // Skip W113-owned cases so we don't double-report
      if (parent !== undefined && isHeadDocNested(parent, child)) return;
      if ((child === "html:title" || child === "html:base" || ((child === "html:meta" || child === "html:link") && !hints.hasItemProp))) {
        if (!anc.chain.includes("html:head")) return;
      }

      // Namespace boundaries: SVG children require <svg>; HTML inside <svg> requires <foreignObject>
      if (child.startsWith("svg:") && child !== "svg:svg") {
        if (!anc.chain.includes("svg:svg") && parent !== undefined) {
          emit("W114", call, `${label} is an SVG element and must be rendered inside svg(() => ...), not ${formatTag(parent)}.`);
          return;
        }
      } else if (child.startsWith("html:") && anc.chain.includes("svg:svg")) {
        // Note: ancestorsOf stops at svg:foreignObject, so any HTML with svg:svg in chain has no foreignObject in between
        emit("W114", call, `${label} is an HTML element inside <svg>: the HTML parser breaks out of SVG. Wrap it in svgForeignObject(() => ...).`);
        return;
      }

      // Special context: <head><noscript>
      if (anc.isHeadNoscript && !HEAD_NOSCRIPT_ALLOWED.has(child)) {
        emit("W114", call, `${label} cannot appear inside <head><noscript>. Only link(), style(), and meta() are valid there.`);
        return;
      }

      // Special context: <dl><div>
      if (anc.isDlDiv && !DL_DIV_ALLOWED.has(child)) {
        emit("W114", call, `${label} cannot be a direct child of <div> inside <dl>. Only dt(), dd(), script(), and template() belong there.`);
        return;
      }

      // Direct-child allowlist on parent
      if (parent !== undefined) {
        const allow = DIRECT_CHILD_ALLOWLIST[parent];
        if (allow !== undefined && !allow.allowed.has(child)) {
          emit("W114", call, allow.message(parent, child));
          return;
        }
      }

      // Required direct parent (orphan checks)
      const req = REQUIRED_DIRECT_PARENT[child];
      if (req !== undefined && parent !== undefined) {
        const valid = req.parents.includes(parent) || ((child === "html:dt" || child === "html:dd") && anc.isDlDiv);
        if (!valid) {
          if (parent === "html:table" && child === "html:tr") {
            emit("W114", call, `tr() cannot be a direct child of <table>: browsers insert an implicit <tbody>, breaking hydration (W108). Wrap it in tbody(() => tr(...)).`);
          } else {
            emit("W114", call, `${label} must be rendered inside ${req.hint}, not ${formatTag(parent)}.`);
          }
          return;
        }
      }

      // `<area>` requires a `<map>` ancestor
      if (child === "html:area" && parent !== undefined && !anc.chain.includes("html:map")) {
        emit("W114", call, `${label} must appear inside a <map> element.`);
        return;
      }
    };

    const checkTraits = (call: CallNode, anc: AncestorInfo, mask: number, chainFor: (bit: number) => string): void => {
      for (const ancestor of anc.chain) {
        // Transparent `<summary>` permits a heading inside it per WHATWG
        if (ancestor === "html:summary") continue;
        // Skip checking HTML tags against phrasing when inside foreignObject
        const rules = forbiddenRulesFor(ancestor);
        for (const r of rules) {
          // If both T_A/T_BUTTON and T_INTERACTIVE match, emit the first (W114) and skip duplicate W223
          if ((mask & r.trait) !== 0) {
            // Pick the specific matched bit for chain labeling
            const matchedBit = ALL_TRAITS.find((b) => (mask & r.trait & b) !== 0) ?? r.trait;
            emit(r.code, call, r.message(ancestor, chainFor(matchedBit)));
            if (reportedNodes.has(call)) return;
          }
        }
      }
    };

    // 4. Validate every direct element call and helper call site
    for (const rec of callRecords) {
      if (rec.q !== undefined) {
        const hints = attrHintsOf(rec.call, rec.q);
        const label = `${leafName(rec.call.expression)}()`;
        checkDirectTag(rec.call, rec.anc, rec.q, label, hints);
        if (!reportedNodes.has(rec.call)) {
          const traits = traitsOfTag(rec.q, hints);
          checkTraits(rec.call, rec.anc, traits, () => label);
        }
      } else if (rec.helper !== undefined) {
        const h = rec.helper;
        const emptyHints: CallAttrHints = { isHiddenInput: false, hasControls: false, hasItemProp: false, isLinkWithoutHref: false };
        for (const rt of h.rootTags) {
          const rchain = h.rootChain.get(rt) ?? [rt];
          const label = fmtChain([h.name, ...rchain.slice(0, -1), rchain[rchain.length - 1]!.replace(/^(?:html|svg):/, "")]);
          checkDirectTag(rec.call, rec.anc, rt, label, emptyHints);
          if (reportedNodes.has(rec.call)) break;
        }
        if (!reportedNodes.has(rec.call) && h.traitMask !== 0) {
          checkTraits(rec.call, rec.anc, h.traitMask, (bit) => {
            const tc = h.traitChain.get(bit) ?? [];
            return fmtChain([h.name, ...tc]);
          });
        }
      }
    }

    // 5. Ordering & cardinality rules within each parent element callback block
    const checkOrderIn = (parentTag: QualTag, stmts: readonly TsNode[]): void => {
      const directChildOf = (stmt: TsNode): { call: CallNode; q: QualTag } | undefined => {
        if (stmt.kind !== K.ExpressionStatement) return undefined;
        const expr = (stmt as ExpressionWrapperNode).expression;
        if (!isCall(expr)) return undefined;
        const q = tagOf.get(expr);
        return q !== undefined ? { call: expr, q } : undefined;
      };
      const items = stmts.map(directChildOf).filter((x): x is { call: CallNode; q: QualTag } => x !== undefined);
      if (items.length === 0) return;

      if (parentTag === "html:details") {
        let count = 0;
        items.forEach((it, idx) => {
          if (it.q !== "html:summary") return;
          count++;
          if (count > 1) emit("W114", it.call, `<details> may contain only one summary().`);
          else if (idx > 0) emit("W114", it.call, `summary() must be the first child of <details>.`);
        });
      } else if (parentTag === "html:fieldset") {
        let count = 0;
        items.forEach((it, idx) => {
          if (it.q !== "html:legend") return;
          count++;
          if (count > 1) emit("W114", it.call, `<fieldset> may contain only one legend().`);
          else if (idx > 0) emit("W114", it.call, `legend() must be the first child of <fieldset>.`);
        });
      } else if (parentTag === "html:figure") {
        let count = 0;
        items.forEach((it, idx) => {
          if (it.q !== "html:figcaption") return;
          count++;
          if (count > 1) emit("W114", it.call, `<figure> may contain only one figcaption().`);
          else if (idx > 0 && idx < items.length - 1) emit("W114", it.call, `figcaption() must be the first or last child of <figure>.`);
        });
      } else if (parentTag === "html:picture") {
        let seenImg = false;
        let imgCount = 0;
        for (const it of items) {
          if (it.q === "html:img") {
            imgCount++;
            seenImg = true;
            if (imgCount > 1) emit("W114", it.call, `<picture> may contain only one img().`);
          } else if (it.q === "html:source" && seenImg) {
            emit("W114", it.call, `source() after img() inside <picture> is ignored by browsers. Put source() before img().`);
          }
        }
      } else if (parentTag === "html:table") {
        let captions = 0;
        let theads = 0;
        let tfoots = 0;
        items.forEach((it, idx) => {
          if (it.q === "html:caption") {
            captions++;
            if (captions > 1) emit("W114", it.call, `<table> may contain only one caption().`);
            else if (idx > 0) emit("W114", it.call, `caption() must be the first child of <table>.`);
          } else if (it.q === "html:thead") {
            theads++;
            if (theads > 1) emit("W114", it.call, `<table> may contain only one thead().`);
          } else if (it.q === "html:tfoot") {
            tfoots++;
            if (tfoots > 1) emit("W114", it.call, `<table> may contain only one tfoot().`);
          }
        });
      } else if (parentTag === "html:hgroup") {
        let headings = 0;
        for (const it of items) {
          if (/^html:h[1-6]$/.test(it.q)) {
            headings++;
            if (headings > 1) emit("W114", it.call, `<hgroup> may contain only one heading (h1–h6).`);
          }
        }
      } else if (parentTag === "html:head") {
        let titles = 0;
        let bases = 0;
        for (const it of items) {
          if (it.q === "html:title") {
            titles++;
            if (titles > 1) emit("W114", it.call, `<head> may contain only one title().`);
          } else if (it.q === "html:base") {
            bases++;
            if (bases > 1) emit("W114", it.call, `<head> may contain only one base().`);
          }
        }
      }
    };

    const ORDER_CHECKED = new Set<QualTag>([
      "html:details", "html:fieldset", "html:figure", "html:picture", "html:table", "html:hgroup", "html:head",
    ]);
    for (const call of calls) {
      const q = tagOf.get(call);
      if (q === undefined || !ORDER_CHECKED.has(q)) continue;
      for (const arg of call.arguments) {
        if (!isFunction(arg)) continue;
        arg.forEachChild((c) => {
          if (c.kind === K.Block) checkOrderIn(q, (c as BlockNode).statements);
        });
      }
    }
  }

  /**
   * W210: same-block heading order check with single-file call-graph
   * propagation. Flags a heading (or helper that renders one) that skips
   * levels (`h1` → `h3`) or appears before `h1` in the same block (`h2` → `h1`).
   */
  function checkHeadingOrder(): void {
    interface HeadingEntry {
      readonly call: CallNode;
      readonly level: number;
      readonly chain: readonly string[];
    }
    const isIdentifier = (n: TsNode): boolean => n.kind === K.Identifier;
    const directHeadingLevel = (c: CallNode): number | undefined => {
      if (fia.get(c) !== "element") return undefined;
      const m = /^h([1-6])$/.exec(text(c.expression).split(".").pop() ?? "");
      return m ? Number(m[1]) : undefined;
    };
    const localFns = new Map<string, TsNode>();
    file.forEachChild((top) => {
      if (top.kind === K.FunctionDeclaration) {
        const nameNode = (top as BindingNode).name;
        if (nameNode !== undefined && isIdentifier(nameNode)) localFns.set(text(nameNode), top);
      } else {
        const scan = (n: TsNode): void => {
          if (n.kind === K.VariableDeclaration) {
            const vd = n as BindingNode & { readonly initializer?: TsNode };
            if (vd.name !== undefined && isIdentifier(vd.name) && vd.initializer !== undefined && isFunction(vd.initializer)) {
              localFns.set(text(vd.name), vd.initializer);
            }
            return;
          }
          if (!isFunction(n)) n.forEachChild(scan);
        };
        scan(top);
      }
    });

    /** Headings emitted by a single expression or statement inside a helper (direct or nested helper). */
    const cache = new Map<string, { readonly level: number; readonly chain: readonly string[] }[]>();
    const headingsOfFn = (name: string, seen: Set<string>): { readonly level: number; readonly chain: readonly string[] }[] => {
      const cached = cache.get(name);
      if (cached !== undefined) return cached;
      const fn = localFns.get(name);
      if (fn === undefined || seen.has(name)) return [];
      seen.add(name);
      const out: { readonly level: number; readonly chain: readonly string[] }[] = [];
      const walk = (n: TsNode): void => {
        if (n !== fn && isFunction(n)) {
          // Follow direct element children callbacks like `div(() => h2(text))`
          const p = n.parent;
          if (!(p !== undefined && isCall(p) && fia.get(p) === "element")) return;
        }
        if (isCall(n)) {
          const lvl = directHeadingLevel(n);
          if (lvl !== undefined) {
            out.push({ level: lvl, chain: [`h${lvl}`] });
          } else if (fia.get(n) === undefined && isIdentifier(n.expression)) {
            const callee = text(n.expression);
            if (localFns.has(callee)) {
              for (const h of headingsOfFn(callee, seen)) {
                out.push({ level: h.level, chain: [callee, ...h.chain] });
              }
            }
          }
        }
        n.forEachChild(walk);
      };
      walk(fn);
      seen.delete(name);
      cache.set(name, out);
      return out;
    };

    const headingEntriesOfStmt = (stmt: TsNode): HeadingEntry[] => {
      const expr =
        stmt.kind === K.ExpressionStatement
          ? (stmt as ExpressionWrapperNode).expression
          : stmt.kind === K.ReturnStatement
            ? (stmt as { readonly expression?: TsNode }).expression
            : undefined;
      if (expr === undefined || !isCall(expr)) return [];
      const lvl = directHeadingLevel(expr);
      if (lvl !== undefined) return [{ call: expr, level: lvl, chain: [`h${lvl}`] }];
      if (fia.get(expr) === undefined && isIdentifier(expr.expression)) {
        const callee = text(expr.expression);
        if (localFns.has(callee)) {
          return headingsOfFn(callee, new Set()).map((h) => ({
            call: expr,
            level: h.level,
            chain: [callee, ...h.chain],
          }));
        }
      }
      return [];
    };

    const formatChain = (chain: readonly string[]): string => chain.map((n) => `${n}()`).join(" → ");

    // Collect every block containing at least one direct heading or heading-helper call
    const blocks = new Set<BlockNode>();
    for (const call of calls) {
      const isHeading = directHeadingLevel(call) !== undefined;
      const isHelper = fia.get(call) === undefined && isIdentifier(call.expression) && localFns.has(text(call.expression));
      if (!isHeading && !isHelper) continue;
      const stmt = call.parent;
      if ((stmt?.kind === K.ExpressionStatement || stmt?.kind === K.ReturnStatement) && stmt.parent?.kind === K.Block) {
        blocks.add(stmt.parent as BlockNode);
      }
    }

    const reportedCalls = new Set<TsNode>();
    for (const block of blocks) {
      const entries: HeadingEntry[] = [];
      for (const stmt of block.statements) entries.push(...headingEntriesOfStmt(stmt));
      if (entries.length < 2) continue;
      const hasH1Later = (idx: number): boolean => entries.slice(idx + 1).some((h) => h.level === 1);
      let prev = 0;
      for (let i = 0; i < entries.length; i++) {
        const { call, level, chain } = entries[i]!;
        if (!reportedCalls.has(call)) {
          if (prev === 0 && level > 1 && hasH1Later(i)) {
            reportedCalls.add(call);
            report("W210", call, `${formatChain(chain)} appears before h1() in the same block. Put h1() first and go down one heading level at a time.`);
          } else if (prev > 0 && level > prev + 1) {
            reportedCalls.add(call);
            report("W210", call, `${formatChain(chain)} follows h${prev}() without h${prev + 1}(). Go one heading level at a time and use CSS to change how it looks.`);
          }
        }
        prev = level;
      }
    }
  }

  /**
   * W113: implicit `<head>` scope enforcement with single-file call-graph
   * propagation. `<head>`-only elements (`title`, `base`, `meta`, `link`) may
   * only be called inside `head(() => ...)` or inside helper functions that are
   * themselves only called inside `head()`.
   */
  function checkHeadScopes(): void {
    interface FnInfo {
      readonly name: string;
      readonly node: TsNode;
      /** Call chain to the head-only element, e.g. `["seo", "title"]`. */
      requiresHead: readonly string[] | undefined;
      /** Direct head-only or head-helper calls inside this function (for mixed-helper errors). */
      readonly headCalls: { readonly node: TsNode; readonly chain: readonly string[] }[];
      /** Whether this function directly creates non-head (body) elements. */
      hasBody: boolean;
    }

    const isIdentifier = (n: TsNode): boolean => n.kind === K.Identifier;
    const leafName = (expr: TsNode): string => text(expr).split(".").pop() ?? text(expr);
    const isHeadDocCall = (c: CallNode): boolean => fia.get(c) === "document" && leafName(c.expression) === "head";
    const isBodyDocCall = (c: CallNode): boolean => fia.get(c) === "document" && leafName(c.expression) === "body";
    const isHtmlDocCall = (c: CallNode): boolean => fia.get(c) === "document" && leafName(c.expression) === "html";
    const isTransparentCall = (c: CallNode): boolean => {
      const k = fia.get(c);
      if (k === "control") return true;
      if (k === "element" && leafName(c.expression) === "noscript") return true;
      return leafName(c.expression) === "fragment";
    };

    // 1. Collect top-level function definitions in this file
    const localFns = new Map<string, FnInfo>();
    const fnByNode = new Map<TsNode, FnInfo>();
    const registerFn = (name: string, node: TsNode): void => {
      const info: FnInfo = { name, node, requiresHead: undefined, headCalls: [], hasBody: false };
      localFns.set(name, info);
      fnByNode.set(node, info);
    };
    file.forEachChild((top) => {
      if (top.kind === K.FunctionDeclaration) {
        const nameNode = (top as BindingNode).name;
        if (nameNode !== undefined && isIdentifier(nameNode)) registerFn(text(nameNode), top);
      } else {
        // Handle `const seo = () => ...` / `export const seo = function() { ... }`
        const scan = (n: TsNode): void => {
          if (n.kind === K.VariableDeclaration) {
            const vd = n as BindingNode & { readonly initializer?: TsNode };
            if (vd.name !== undefined && isIdentifier(vd.name) && vd.initializer !== undefined && isFunction(vd.initializer)) {
              registerFn(text(vd.name), vd.initializer);
            }
            return;
          }
          if (!isFunction(n)) n.forEachChild(scan);
        };
        scan(top);
      }
    });

    /**
     * Classify where `node` runs:
     * - `"head"` inside `head(() => ...)`
     * - `"body"` inside `body(() => ...)` or a body-only element callback
     * - `FnInfo` inside a local helper function
     * - `undefined` at module scope (or inside an anonymous/non-registered fn)
     */
    const scopeOf = (node: TsNode): "head" | "body" | "otherFn" | FnInfo | undefined => {
      for (let cur = node.parent; cur !== undefined; cur = cur.parent) {
        if (!isFunction(cur)) continue;
        const info = fnByNode.get(cur);
        if (info !== undefined) return info;
        const p = cur.parent;
        if (p !== undefined && isCall(p) && p.arguments.includes(cur)) {
          if (isHeadDocCall(p)) return "head";
          if (isBodyDocCall(p)) return "body";
          if (isHtmlDocCall(p) || isTransparentCall(p)) continue;
          if (fia.get(p) === "element") return "body";
        }
        return "otherFn";
      }
      return undefined;
    };

    /** True if `name` is shadowed by a local parameter or binding inside an enclosing function. */
    const isShadowed = (node: TsNode, name: string): boolean => {
      for (let cur = node.parent; cur !== undefined; cur = cur.parent) {
        if (cur.kind === K.Parameter || cur.kind === K.VariableDeclaration) {
          const b = cur as BindingNode;
          if (b.name !== undefined && text(b.name) === name) return true;
        }
      }
      return false;
    };

    // 2. Seed direct headOnly & body calls, and collect helper call edges
    interface Edge {
      readonly caller: "head" | "body" | "otherFn" | FnInfo | undefined;
      readonly callee: FnInfo;
      readonly call: CallNode;
    }
    const edges: Edge[] = [];
    const formatChain = (chain: readonly string[]): string => chain.map((n) => `${n}()`).join(" → ");

    for (const call of calls) {
      const kind = fia.get(call);
      const scope = scopeOf(call);
      if (kind === "headOnly") {
        const name = leafName(call.expression);
        // Microdata `<meta itemProp>` / `<link itemProp>` is valid inside `<body>`
        if ((name === "meta" || name === "link") && call.arguments.some((a) => /\bitem[Pp]rop\s*:/.test(text(a)))) continue;
        if (scope === "head") continue;
        if (scope === "body" || scope === undefined) {
          report("W113", call, `${name}() renders <${name}>, which is only valid inside head(). Move it into head(() => ...).`);
        } else if (scope !== "otherFn") {
          scope.requiresHead ??= [name];
          scope.headCalls.push({ node: call, chain: [name] });
        }
      } else if (kind === "document") {
        const name = leafName(call.expression);
        if (name === "head" && scope === "body") {
          report("W113", call, `head() cannot be called inside body() or a body element. Call head() at the top level or directly inside html(() => ...).`);
        } else if (name === "body" && scope === "head") {
          report("W113", call, `body() cannot be called inside head(). Call body() at the top level or directly inside html(() => ...).`);
        } else if (name === "html" && (scope === "head" || scope === "body")) {
          report("W113", call, `html() cannot be called inside head() or body(). Call html() at the top level of the page.`);
        }
      } else if (kind === "element" && leafName(call.expression) !== "noscript") {
        if (scope !== undefined && scope !== "head" && scope !== "body" && scope !== "otherFn") {
          scope.hasBody = true;
        }
      } else if (kind === undefined && isIdentifier(call.expression)) {
        const name = text(call.expression);
        const callee = localFns.get(name);
        if (callee !== undefined && !isShadowed(call, name)) {
          edges.push({ caller: scope, callee, call });
        }
      }
    }

    // 3. Propagate `requiresHead` upward through the call graph to a fixed point
    let changed = true;
    while (changed) {
      changed = false;
      for (const edge of edges) {
        if (
          edge.callee.requiresHead !== undefined &&
          edge.caller !== undefined &&
          edge.caller !== "head" &&
          edge.caller !== "body" &&
          edge.caller !== "otherFn" &&
          edge.caller.requiresHead === undefined
        ) {
          const next = [edge.callee.name, ...edge.callee.requiresHead];
          edge.caller.requiresHead = next;
          changed = true;
        }
      }
    }

    // 4. Flag invalid call sites of `requiresHead` helpers and mixed helpers
    const reportedMixed = new Set<TsNode>();
    for (const fn of localFns.values()) {
      if (fn.requiresHead === undefined || !fn.hasBody) continue;
      for (const hc of fn.headCalls) {
        if (reportedMixed.has(hc.node)) continue;
        reportedMixed.add(hc.node);
        report("W113", hc.node, `${fn.name}() calls both ${formatChain(hc.chain)} (head-only) and body content. Move ${formatChain(hc.chain)} into head(() => ...).`);
      }
      for (const edge of edges) {
        if (edge.caller === fn && edge.callee.requiresHead !== undefined && !reportedMixed.has(edge.call)) {
          reportedMixed.add(edge.call);
          const chain = [edge.callee.name, ...edge.callee.requiresHead];
          report("W113", edge.call, `${fn.name}() calls both ${formatChain(chain)} (head-only) and body content. Move ${edge.callee.name}() into head(() => ...).`);
        }
      }
    }
    for (const edge of edges) {
      if (edge.callee.requiresHead === undefined) continue;
      if (edge.caller === "body" || edge.caller === undefined) {
        const chain = [edge.callee.name, ...edge.callee.requiresHead];
        report("W113", edge.call, `${formatChain(chain)} renders head-only metadata, which is only valid inside head(). Move ${edge.callee.name}() into head(() => ...).`);
      }
    }
  }

  /**
   * P302: a signal or store property read on every iteration of a loop in an
   * effect or computed, though nothing in the loop writes it. Reading it once
   * before the loop gives the same result with one read: an effect or
   * computed whose value changes mid-run some other way re-runs anyway.
   */
  async function checkLoopReads(): Promise<void> {
    const isIdentifier = (n: TsNode): boolean => n.kind === K.Identifier;
    const isLoop = (n: TsNode): n is LoopNode =>
      n.kind === K.ForStatement || n.kind === K.ForInStatement || n.kind === K.ForOfStatement ||
      n.kind === K.WhileStatement || n.kind === K.DoStatement;
    const isBlock = (n: TsNode): n is BlockNode => n.kind === K.Block;
    const isBranch = (n: TsNode): n is BranchNode => n.kind === K.IfStatement || n.kind === K.SwitchStatement;
    const isConditional = (n: TsNode): n is ConditionalNode => n.kind === K.ConditionalExpression;
    const isBinding = (n: TsNode): n is BindingNode =>
      n.kind === K.VariableDeclaration || n.kind === K.Parameter || n.kind === K.BindingElement;
    const isAssignment = (op: number): boolean =>
      op === K.EqualsToken || (op >= K.FirstCompoundAssignment && op <= K.LastCompoundAssignment);
    const shortCircuit = new Set([
      K.AmpersandAmpersandToken, K.BarBarToken, K.QuestionQuestionToken,
      K.AmpersandAmpersandEqualsToken, K.BarBarEqualsToken, K.QuestionQuestionEqualsToken,
    ]);
    const isAsync = (fn: TsNode): boolean => /^async\b/.test(text(fn));
    /** `a`, `a.b`, `a.b.c`: the identifier it starts from, or undefined for anything else. */
    const chainRoot = (n: TsNode): TsNode | undefined =>
      isIdentifier(n) ? n : isAccess(n) && n.questionDotToken === undefined ? chainRoot(n.expression) : undefined;
    /** Walk the parts of `root` that run when it runs, entering nested functions only where `enter` says. */
    const within = (root: TsNode, enter: (fn: TsNode) => boolean, each: (n: TsNode) => void): void => {
      const walk = (n: TsNode): void => {
        if (isFunction(n) && !enter(n)) return;
        each(n);
        n.forEachChild(walk);
      };
      root.forEachChild(walk);
    };

    const tracked = [...fia].flatMap(([call, kind]) => {
      const fn = call.arguments[0];
      if ((kind !== "effect" && kind !== "signal") || fn === undefined || !isFunction(fn) || isAsync(fn)) return [];
      return [{ fn, where: kind === "effect" ? "an effect" : "a computed" }];
    });
    if (tracked.length === 0) return;

    // Callbacks of array, Set and Map iteration methods run once per element,
    // synchronously: they are loops too. The method's own symbol says whose
    // method it is (Array, ReadonlyArray for a store's array, Set, Map), so a
    // `map` of your own class isn't taken for one.
    const ITERATING = new Set(["forEach", "map", "flatMap", "filter", "reduce", "reduceRight", "some", "every", "find", "findIndex", "findLast", "findLastIndex"]);
    const COLLECTION = /^(?:Readonly)?(?:Array|Set|Map)$|^(?:Big)?(?:Ui|I)nt(?:8|16|32|64)(?:Clamped)?Array$|^Float(?:16|32|64)Array$/;
    const LIB_FILE = /(?:^|\/)lib\.[\w.]+\.d\.ts$/;
    const iterationMethod = (fn: TsNode): TsNode | undefined => {
      const call = fn.parent;
      if (call === undefined || !isCall(call) || call.arguments[0] !== fn || isAsync(fn)) return undefined;
      return isAccess(call.expression) && ITERATING.has(text(call.expression.name)) ? call.expression.name : undefined;
    };
    const candidates: { fn: TsNode; method: TsNode }[] = [];
    for (const { fn } of tracked) {
      within(fn, (f) => iterationMethod(f) !== undefined, (n) => {
        const method = isFunction(n) ? iterationMethod(n) : undefined;
        if (method !== undefined) candidates.push({ fn: n, method });
      });
    }
    const callbacks = new Map<TsNode, string>();
    if (candidates.length > 0) {
      const methods = await checker.getSymbolAtLocation(candidates.map((c) => c.method));
      for (let i = 0; i < candidates.length; i++) {
        const method = methods[i];
        if (method === undefined || !method.declarations.some((d) => LIB_FILE.test(d.path))) continue;
        const owner = await method.getParent();
        if (owner !== undefined && COLLECTION.test(owner.name)) callbacks.set(candidates[i]!.fn, method.name);
      }
    }

    // The loops, in source order (outer before inner), with the parts that run on every iteration
    interface Region {
      readonly scope: TsNode;
      readonly parts: readonly TsNode[];
      /** "on every iteration of this loop" */
      readonly label: string;
      /** "the loop" or "the callback" */
      readonly noun: string;
      /** "before the loop" or "before calling .map()" */
      readonly before: string;
      readonly where: string;
    }
    const regions: Region[] = [];
    for (const { fn, where } of tracked) {
      within(fn, (f) => callbacks.has(f), (n) => {
        if (isLoop(n)) {
          const parts = n.kind === K.ForStatement ? [n.condition, n.incrementor, n.statement]
            : n.kind === K.WhileStatement || n.kind === K.DoStatement ? [n.expression, n.statement]
            : [n.statement];
          regions.push({ scope: n, parts: parts.filter((p) => p !== undefined), label: "on every iteration of this loop", noun: "the loop", before: "before the loop", where });
        } else if (callbacks.has(n)) {
          const parts: TsNode[] = [];
          n.forEachChild((c) => { if (!isBinding(c)) parts.push(c); });
          const method = callbacks.get(n);
          regions.push({ scope: n, parts, label: `on every call of this .${method}() callback`, noun: "the callback", before: `before calling .${method}()`, where });
        }
      });
    }
    if (regions.length === 0) return;

    /** Whether `n` contains a break, continue, return or throw: code after it may not run. */
    const mayJump = (n: TsNode): boolean => {
      if (n.kind === K.BreakStatement || n.kind === K.ContinueStatement || n.kind === K.ReturnStatement || n.kind === K.ThrowStatement) return true;
      return !isFunction(n) && n.forEachChild((c) => (mayJump(c) ? true : undefined)) === true;
    };
    /**
     * The nodes of `part` that run every time it runs: not branches, the
     * right side of `&&`/`||`/`??`, arguments after `?.`, `try` blocks,
     * nested loop bodies, nested functions, or statements after a possible jump.
     */
    const everyTime = (part: TsNode, each: (n: TsNode) => void): void => {
      const walk = (n: TsNode): void => {
        if (isFunction(n) || n.kind === K.TryStatement) return;
        each(n);
        if (isBlock(n)) {
          for (const statement of n.statements) {
            walk(statement);
            if (mayJump(statement)) return;
          }
        } else if (isBranch(n)) walk(n.expression);
        else if (isConditional(n)) walk(n.condition);
        else if (isBinary(n) && shortCircuit.has(n.operatorToken.kind)) walk(n.left);
        else if ((isCall(n) || isElement(n)) && (n.questionDotToken !== undefined || text(n.expression).includes("?."))) walk(n.expression);
        else if (isLoop(n)) {
          if (n.kind === K.ForStatement) { if (n.initializer) walk(n.initializer); if (n.condition) walk(n.condition); }
          else if (n.kind !== K.DoStatement && n.expression) walk(n.expression);
        } else n.forEachChild(walk);
      };
      walk(part);
    };

    // Candidate reads: `x.value`, `x()` and `x.key`, where `x` is `a` or `a.b.c`
    interface Read { readonly node: TsNode; readonly source: TsNode; readonly property: string | undefined }
    const readsIn = new Map<Region, Read[]>();
    const sources: TsNode[] = [];
    const isWritten = (n: TsNode): boolean => {
      const p = n.parent;
      if (p === undefined) return false;
      if (isBinary(p)) return p.left === n && isAssignment(p.operatorToken.kind);
      if (isUnary(p)) return p.operator === K.PlusPlusToken || p.operator === K.MinusMinusToken;
      return isDelete(p);
    };
    for (const region of regions) {
      const reads: Read[] = [];
      for (const part of region.parts) {
        everyTime(part, (n) => {
          if (isAccess(n) && n.questionDotToken === undefined && chainRoot(n.expression) !== undefined && !isWritten(n)) {
            reads.push({ node: n, source: n.expression, property: text(n.name) });
          } else if (isCall(n) && n.arguments.length === 0 && n.questionDotToken === undefined && chainRoot(n.expression) !== undefined) {
            reads.push({ node: n, source: n.expression, property: undefined });
          }
        });
      }
      readsIn.set(region, reads);
      for (const r of reads) sources.push(r.source);
    }
    if (sources.length === 0) return;

    // Which sources are Fia signals or stores (one batched request)
    const sourceTypes = await checker.getTypeAtLocation(sources);
    const reactive = new Map<TsNode, "signal" | "store">();
    for (let i = 0; i < sources.length; i++) {
      const type = sourceTypes[i];
      const symbol = await symbolOf(type);
      if ((symbol?.name === "Signal" || symbol?.name === "WritableSignal") && FIA_FILE.test(symbol.declarations[0]?.path ?? "")) {
        reactive.set(sources[i]!, "signal");
        continue;
      }
      const alias = type === undefined ? undefined : await type.getAliasSymbol();
      if (alias?.name === "ReactiveStore" && FIA_FILE.test(alias.declarations[0]?.path ?? "")) reactive.set(sources[i]!, "store");
    }

    /** Names a loop declares (its variables, a callback's parameters): reads of those change per iteration. */
    const declaredIn = (scope: TsNode): Set<string> => {
      const names = new Set<string>();
      const collect = (n: TsNode): void => { if (isIdentifier(n)) names.add(text(n)); n.forEachChild(collect); };
      const walk = (n: TsNode): void => {
        if (isBinding(n) && n.name !== undefined) collect(n.name);
        n.forEachChild(walk);
      };
      walk(scope);
      return names;
    };
    /** Everything the loop writes, anywhere in it: `a = `, `a++`, `a(v)`, `a.push(v)`, `delete a`. */
    const writesIn = (scope: TsNode): string[] => {
      const out: string[] = [];
      const walk = (n: TsNode): void => {
        if (isBinary(n) && isAssignment(n.operatorToken.kind)) out.push(text(n.left));
        else if (isUnary(n) && (n.operator === K.PlusPlusToken || n.operator === K.MinusMinusToken)) out.push(text(n.operand));
        else if (isCall(n) && n.arguments.length > 0) out.push(text(n.expression) + "()");
        else if (isDelete(n)) out.push(text(n.expression));
        n.forEachChild(walk);
      };
      walk(scope);
      return out;
    };

    const reportedIn = new Map<TsNode, Set<string>>();
    const reportedAbove = (scope: TsNode, target: string): boolean => {
      for (let n = scope.parent; n !== undefined; n = n.parent) if (reportedIn.get(n)?.has(target)) return true;
      return false;
    };
    for (const region of regions) {
      const declared = declaredIn(region.scope);
      const writes = writesIn(region.scope);
      const done = new Set<string>();
      for (const read of readsIn.get(region) ?? []) {
        const kind = reactive.get(read.source);
        // A signal is read with .value or (); a store with any key but the $raw escape hatch
        // (not a method a store array is called with: `todos.includes(x)` reads todos, and needs it as `this`)
        const parent = read.node.parent;
        const called = parent !== undefined && isCall(parent) && parent.expression === read.node;
        const target = kind === "signal" && (read.property === "value" || read.property === undefined) ? read.source
          : kind === "store" && read.property !== undefined && read.property !== "$raw" && !called ? read.node
          : undefined;
        if (target === undefined) continue;
        const name = text(target);
        if (done.has(name) || reportedAbove(region.scope, name)) continue;
        // The chain's prefixes (`a`, `a.b`): a write to any of them, or into the target, changes what it reads
        const prefixes: string[] = [];
        for (let n: TsNode | undefined = target; n !== undefined; n = isAccess(n) ? n.expression : undefined) prefixes.push(text(n));
        const root = prefixes[prefixes.length - 1]!;
        if (declared.has(root)) continue;
        if (writes.some((w) => prefixes.includes(w) || w.startsWith(name + ".") || w.startsWith(name + "[") || w === name + "()")) continue;
        done.add(name);
        const read_ = text(read.node);
        if (kind === "signal") {
          const local = `${text(read.source).split(".").pop()}Value`;
          report("P302", read.node, `${read_} is read ${region.label}, inside ${region.where}, though nothing in ${region.noun} writes it. Each read runs Fia's dependency tracking again. Read it once ${region.before} and use the local inside: const ${local} = ${read_};`);
        } else {
          report("P302", read.node, `${name} is read ${region.label}, inside ${region.where}, though nothing in ${region.noun} writes it. Each read is a store Proxy trap plus Fia's dependency tracking. Read it once ${region.before} and use the local inside: const ${read.property} = ${name}; (reads through the local are still tracked).`);
        }
      }
      reportedIn.set(region.scope, done);
    }
  }
}
