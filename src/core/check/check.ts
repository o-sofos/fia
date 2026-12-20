/**
 * @module
 * `fia/check`: the mistakes TypeScript's types can't see, found at compile
 * time. Some bugs type-check because the cause is *when* code runs, not what
 * type it has: `p(count.value)` is a valid string, but it is read once and the
 * page never updates. `check()` reads your project with the TypeScript
 * compiler's own type information and reports each one with the same code the
 * runtime would warn with (W101, W102, W103, W104, W106), so they fail the
 * build instead of showing up in the browser.
 *
 * Fia stays dependency-free: you pass in the TypeScript compiler's API
 * (TypeScript 7, `typescript/unstable/async`), which your project already has.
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
}

/** A type from the TypeScript compiler API. */
export interface TsType {
  /** The type's id, unique within a snapshot. */
  readonly id: number;
  /** The symbol of the class, interface or alias the type comes from. */
  getSymbol(): Promise<TsSymbol | undefined>;
}

/** The type checker of a TypeScript project. */
export interface TsChecker {
  /** The types of the nodes. */
  getTypeAtLocation(nodes: readonly TsNode[]): Promise<readonly (TsType | undefined)[]>;
}

/** A TypeScript project opened from a tsconfig. */
export interface TsProject {
  /** The tsconfig's absolute path. */
  readonly configFileName: string;
  /** The project's program: its source files. */
  readonly program: {
    getSourceFileNames(): Promise<readonly string[]>;
    getSourceFile(fileName: string): Promise<TsSourceFile | undefined>;
  };
  /** The project's type checker. */
  readonly checker: TsChecker;
}

/** An instance of `API` from `typescript/unstable/async`. */
export interface TsApi {
  /** Open a project; check() opens the one you name. */
  updateSnapshot(params: { openProject: string }): Promise<{ getProjects(): readonly TsProject[] }>;
}

/** The members of TypeScript's `SyntaxKind` enum that check() reads. */
export type TsSyntaxKind = Readonly<
  Record<
    | "Identifier" | "PropertyAccessExpression" | "CallExpression" | "BinaryExpression"
    | "PrefixUnaryExpression" | "PostfixUnaryExpression" | "ArrowFunction" | "FunctionExpression"
    | "FunctionDeclaration" | "MethodDeclaration" | "Constructor" | "GetAccessor" | "SetAccessor"
    | "PropertyDeclaration" | "EqualsToken" | "FirstCompoundAssignment" | "LastCompoundAssignment"
    | "PlusPlusToken" | "MinusMinusToken",
    number
  >
>;

/** What {@link check} needs: the TypeScript API, its `SyntaxKind` enum, and the project to read. */
export interface CheckOptions {
  /** `new API({ cwd })` from `typescript/unstable/async`. check() doesn't close it. */
  readonly api: TsApi;
  /** `SyntaxKind` from `typescript/unstable/ast`. */
  readonly SyntaxKind: TsSyntaxKind;
  /** The tsconfig to check, relative to the API's `cwd`. */
  readonly project: string;
  /**
   * Which of the project's files to check. Default: every file but
   * declaration files, `node_modules` and Fia's own source.
   */
  readonly include?: (fileName: string) => boolean;
}

/** One mistake found by {@link check}. */
export interface CheckProblem {
  /** The code the runtime warns with for the same mistake, e.g. `"W104"`; see the errors page. */
  readonly code: "W101" | "W102" | "W103" | "W104" | "W106";
  /** The file's absolute path. */
  readonly file: string;
  /** 1-based line. */
  readonly line: number;
  /** 1-based column. */
  readonly column: number;
  /** What is wrong and how to fix it, starting with `[Fia W1xx]` and ending with a link to the errors page. */
  readonly message: string;
}

// =============================================================================
// Which Fia function a call is
// =============================================================================

/** What a call to one of Fia's functions does, for the rules. */
type FiaCall = "element" | "control" | "effect" | "signal";

/** Fia's source files that declare the types check() looks for, wherever the package is installed. */
const FIA_FILE = /(?:^|\/)core\/(reactivity\/reactivity|control\/control|svg\/svg|elements\/\w+)\.ts$/i;
const CONTROL = new Set(["Show", "Each", "Match", "Portal"]);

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
 * - **W103**: an element or `Show`/`Each`/`Match`/`Portal` at the top level of a module, with no parent.
 * - **W104**: a writable signal read in the arguments of an element or
 *   control-flow call (`p(count.value)`), which shows its first value forever.
 * - **W106**: an effect that writes a signal it also reads.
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
  const snapshot = await options.api.updateSnapshot({ openProject: options.project });
  // The snapshot holds every project the API has opened: pick this one
  const wanted = "/" + options.project.replace(/^\.\//, "");
  const project = snapshot.getProjects().find((p) => p.configFileName === options.project || p.configFileName.endsWith(wanted));
  if (project === undefined) throw new Error(`fia/check: TypeScript opened no project for ${options.project}`);
  const include = options.include ?? defaultInclude;
  const problems: CheckProblem[] = [];
  for (const fileName of await project.program.getSourceFileNames()) {
    if (!include(fileName)) continue;
    const file = await project.program.getSourceFile(fileName);
    if (file === undefined || file.isDeclarationFile) continue;
    problems.push(...(await checkFile(file, project.checker, options.SyntaxKind)));
  }
  return problems;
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

/** A call expression: `callee(...arguments)`. */
interface CallNode extends TsNode { readonly expression: TsNode; readonly arguments: readonly TsNode[] }
/** A property access: `expression.name`. */
interface AccessNode extends TsNode { readonly expression: TsNode; readonly name: TsNode }
/** A binary expression, assignments included: `left op right`. */
interface BinaryNode extends TsNode { readonly left: TsNode; readonly operatorToken: TsNode }
/** A prefix or postfix unary expression: `++operand`, `operand--`. */
interface UnaryNode extends TsNode { readonly operand: TsNode; readonly operator: number }

/** A read or write of a signal: `x.value`, `x()` or `x(v)`. */
interface Access {
  readonly node: TsNode;
  /** The signal expression, e.g. `count` in `count.value`. */
  readonly target: TsNode;
  readonly read: boolean;
  readonly write: boolean;
}

async function checkFile(file: TsSourceFile, checker: TsChecker, K: TsSyntaxKind): Promise<CheckProblem[]> {
  const isCall = (n: TsNode): n is CallNode => n.kind === K.CallExpression;
  const isAccess = (n: TsNode): n is AccessNode => n.kind === K.PropertyAccessExpression;
  const isBinary = (n: TsNode): n is BinaryNode => n.kind === K.BinaryExpression;
  const isUnary = (n: TsNode): n is UnaryNode => n.kind === K.PrefixUnaryExpression || n.kind === K.PostfixUnaryExpression;
  const isFunction = (n: TsNode): boolean =>
    n.kind === K.ArrowFunction || n.kind === K.FunctionExpression || n.kind === K.FunctionDeclaration ||
    n.kind === K.MethodDeclaration || n.kind === K.Constructor || n.kind === K.GetAccessor ||
    n.kind === K.SetAccessor || n.kind === K.PropertyDeclaration;

  // 1. Every call and every signal-shaped access in the file
  const calls: CallNode[] = [];
  const accesses: Access[] = [];
  const visit = (node: TsNode): void => {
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
  if (calls.length === 0) return [];

  // The symbol of each type, fetched once per type
  const typeSymbols = new Map<number, TsSymbol | undefined>();
  const symbolOf = async (type: TsType | undefined): Promise<TsSymbol | undefined> => {
    if (type === undefined) return undefined;
    if (!typeSymbols.has(type.id)) typeSymbols.set(type.id, await type.getSymbol());
    return typeSymbols.get(type.id);
  };

  // 2. Which calls are Fia's (one batched request)
  const calleeTypes = await checker.getTypeAtLocation(calls.map((c) => c.expression));
  const fia = new Map<CallNode, FiaCall>();
  for (let i = 0; i < calls.length; i++) {
    const symbol = await symbolOf(calleeTypes[i]);
    const kind = symbol === undefined ? undefined : classify(symbol);
    if (kind !== undefined) fia.set(calls[i]!, kind);
  }
  if (fia.size === 0) return [];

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
  const problems: CheckProblem[] = [];
  const report = (code: CheckProblem["code"], node: TsNode, message: string): void => {
    const { line, character } = file.getLineAndCharacterOfPosition(node.getStart(file));
    problems.push({ code, file: file.fileName, line: line + 1, column: character + 1, message: fiaMessage(code, message) });
  };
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
  const text = (node: TsNode): string => node.getText(file);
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
      if (atModuleScope(call)) {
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
  return problems.sort((a, b) => a.line - b.line || a.column - b.column);
}
