/**
 * @module
 * `fia/analyzer` is fia-analyzer: the mistakes TypeScript's types can't see,
 * found at compile time. Some bugs type-check because the cause is *when* code runs, not what
 * type it has: `p(count.value)` is a valid string, but it is read once and the
 * page never updates. `check()` reads your project with the TypeScript
 * compiler's own type information and reports each one with the same code the
 * runtime would warn with (W101, W102, W103, W104, W106), so they fail the
 * build instead of showing up in the browser. It also reports code that works
 * but is provably slow (P301, P302), with the change that makes it fast, and code
 * it can't prove accessible (W2xx).
 *
 * Fia stays dependency-free: you pass in the TypeScript compiler's API
 * (TypeScript 7.0's `typescript/unstable/async` or 7.1's `typescript/async`),
 * which your project already has. Editors use {@link checkFile}, which checks
 * one file of a project the language server already has open.
 *
 * @example
 * ```ts nocheck
 * // scripts/fia-analyzer.ts, run with `bun scripts/fia-analyzer.ts`
 * import { API } from "typescript/unstable/async";
 * import { SyntaxKind } from "typescript/unstable/ast";
 * import { check, formatProblem } from "@fia/core/analyzer";
 *
 * const api = new API({ cwd: process.cwd() });
 * const problems = await check({ api, SyntaxKind, project: "tsconfig.json" });
 * await api.close();
 * for (const problem of problems) console.error(formatProblem(problem));
 * process.exit(problems.length > 0 ? 1 : 0);
 * ```
 */

import { fiaMessage } from "../errors";
import type { CheckCache } from "./cache";
import type { CheckCode } from "./codes";
import { FILLER, editAt, writerOf, type CheckEdit, type CheckFix } from "./fixes";
import { explainAt } from "./explain";
import { mayWriteSignals, reactivityQuestions, type Reactivity } from "./flow";
import { Order, rerunsOf } from "./order";
import type { FileStyles } from "./cascade";
import { Packages, type CheckPackage, type ReadText } from "./packages";
import { readPages, type PageFile } from "./page-file";
import { Interpreter, type CallNode, type DeclRef, type FnNode, type ForeignRef, type TreeFile } from "./render-tree";
import { REVIEW } from "./review";
import { readStylesheets } from "./stylesheets";
import { writeSummary } from "./summary";
import { FIA_FILE, TypeFacts, defaultInclude, foreignRef, readTreeFile, targetOf, type ReadFile } from "./tree-file";
import { TreeRules, type PlacedFinding } from "./tree-rules";
import { Lookups } from "./query-rules";
import { suggestClasses } from "./class-names-at";
import { classTests } from "./class-rules";
import { lifeProblems } from "./presence";

export { CheckCache } from "./cache";
export type { CheckCode } from "./codes";
export { run, type CheckerApi, type CheckerFiles, type RunOptions } from "./command";
export type { CheckEdit, CheckFix } from "./fixes";
export type { CheckPackage } from "./packages";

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
  /** Its whole text. */
  readonly text: string;
  /** A 0-based line and column for a position in the file. */
  getLineAndCharacterOfPosition(position: number): { readonly line: number; readonly character: number };
}

/** A symbol from the TypeScript compiler API. */
export interface TsSymbol {
  /** The symbol's name. */
  readonly name: string;
  /** Where it is declared. */
  readonly declarations: readonly { readonly path: string; readonly kind: number; resolve(): Promise<TsNode | undefined> }[];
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
  /** Whether this type is an intersection (`A & B`). */
  isIntersectionType(): this is TsIntersectionType;
  /** Whether this type is an object type: an interface, a class, an array, a function. */
  isObjectType(): boolean;
  /** Whether this type is a string literal (`"p"`). */
  isStringLiteralType(): this is TsType & { readonly value: string };
  /** Whether this type is a number literal (`2`). */
  isNumberLiteralType(): this is TsType & { readonly value: number };
  /** Whether this type is `true` or `false`; `boolean` is the union of both. */
  isBooleanLiteralType(): this is TsType & { readonly value: boolean };
  /** Whether this type is built in: `string`, `undefined`. */
  isIntrinsicType(): this is TsType & { readonly intrinsicName: string };
  /** Whether this type is a template literal type (`` `item-${number}` ``). */
  isTemplateLiteralType(): boolean;
  /** Whether this type is a string mapping type (`Uppercase<T>`). */
  isStringMappingType(): boolean;
  /** Whether this type is a generic type reference (e.g. `Promise<T>`). */
  isTypeReference(): boolean;
}

/** A union type from the TypeScript compiler API. */
export interface TsUnionType extends TsType {
  /** The constituent members of the union. */
  getTypes(): Promise<readonly TsType[]>;
}

/** An intersection type from the TypeScript compiler API. */
export interface TsIntersectionType extends TsType {
  /** The types it combines. */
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
  /** A type's call signatures (`kind` 0) or construct signatures (1). */
  getSignaturesOfType(type: TsType, kind: number): Promise<readonly unknown[]>;
  /** The property of a type with this name, its own or inherited. */
  getPropertyOfType(type: TsType, name: string): Promise<TsSymbol | undefined>;
  /** Follow all aliases to the original target symbol. */
  getAliasedSymbol(symbol: TsSymbol): Promise<TsSymbol>;
  /** What a module exports, `export *` included. */
  getExportsOfModule(symbol: TsSymbol): Promise<readonly TsSymbol[]>;
  /** Whether the symbol is the checker's unknown sentinel (e.g. an unresolved alias). */
  isUnknownSymbol(symbol: TsSymbol): Promise<boolean>;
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
    | "ArrayBindingPattern" | "ArrayLiteralExpression" | "AsExpression" | "CaseBlock" | "CatchClause"
    | "ClassDeclaration" | "ClassExpression" | "EqualsEqualsEqualsToken" | "ExclamationEqualsEqualsToken" | "ExclamationToken"
    | "EqualsEqualsToken" | "ExclamationEqualsToken" | "InstanceOfKeyword" | "RegularExpressionLiteral"
    | "FalseKeyword" | "ImportDeclaration" | "InterfaceDeclaration" | "LabeledStatement" | "MinusToken"
    | "NewExpression" | "NoSubstitutionTemplateLiteral" | "NonNullExpression" | "NullKeyword" | "NumericLiteral"
    | "ObjectBindingPattern" | "PlusToken" | "SatisfiesExpression" | "ShorthandPropertyAssignment" | "SpreadAssignment"
    | "SpreadElement" | "TaggedTemplateExpression" | "TemplateExpression" | "ThisKeyword" | "ComputedPropertyName" | "TrueKeyword" | "TypeAliasDeclaration" | "TypeOfExpression" | "VariableDeclarationList"
    | "VariableStatement"
    | "Identifier" | "PropertyAccessExpression" | "CallExpression" | "BinaryExpression"
    | "PrefixUnaryExpression" | "PostfixUnaryExpression" | "ArrowFunction" | "FunctionExpression"
    | "FunctionDeclaration" | "MethodDeclaration" | "Constructor" | "GetAccessor" | "SetAccessor"
    | "PropertyDeclaration" | "EqualsToken" | "FirstCompoundAssignment" | "LastCompoundAssignment"
    | "PlusPlusToken" | "MinusMinusToken" | "AsteriskToken" | "DefaultClause" | "DeleteExpression" | "ElementAccessExpression" | "StringLiteral"
    | "ForStatement" | "ForInStatement" | "ForOfStatement" | "WhileStatement" | "DoStatement"
    | "VariableDeclaration" | "Parameter" | "BindingElement" | "Block" | "IfStatement"
    | "SwitchStatement" | "TryStatement" | "ConditionalExpression" | "BreakStatement"
    | "ContinueStatement" | "ReturnStatement" | "ThrowStatement" | "ExpressionStatement"
    | "VoidExpression" | "ParenthesizedExpression" | "AwaitExpression" | "CommaToken"
    | "AmpersandAmpersandToken" | "BarBarToken" | "QuestionQuestionToken"
    | "AmpersandAmpersandEqualsToken" | "BarBarEqualsToken" | "QuestionQuestionEqualsToken"
    | "ExportAssignment" | "ImportClause" | "ImportSpecifier" | "NamespaceImport" | "SourceFile"
    | "ExportSpecifier" | "ImportEqualsDeclaration" | "ObjectLiteralExpression" | "PropertyAssignment",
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
  /** Which of those files to leave out: `(file) => file.includes("/legacy/")`. */
  readonly exclude?: (fileName: string) => boolean;
  /**
   * Reads a text file by its absolute path, for the CSS files the project
   * imports or links to and the `index.html` its app is mounted into:
   * `(file) => readFile(file, "utf8")`. It rejects for a file that isn't
   * there. With it, the check also reads the component summary of each
   * package the project uses (`fia-analyzer.components.json`, see
   * {@link summarizeComponents}) and follows calls to its components like
   * calls to your own. Without it, the check knows only the CSS in `style`
   * and `style()`, no HTML file and nothing of what a package's components
   * render, and leaves out what those could change.
   */
  readonly readFile?: (fileName: string) => Promise<string>;
  /**
   * Enforce strict error-first style by reporting `throw` statements (W110)
   * and `try`/`catch` statements (W111) in app code. A `throw` the types
   * prove unreachable (`default: throw new Error(String(x))` with every case
   * handled) and `try`/`finally` without `catch` are fine. Default `true`; set
   * to `false` to opt out. `W109` (discarded `Result`) is always on. It also
   * reports the DOM's own lookups, such as `querySelector()`, which give `null`
   * for a missing element where `query()` gives a `Result` (W125), and
   * `fetch()`, where `fetchJson()` and `fetchOk()` give one (W126).
   */
  readonly strictErrors?: boolean;
  /**
   * The text of each HTML file the app is mounted into: `[await readFile("index.html", "utf8")]`.
   * A `query()` may find an element of it, so without them a lookup that
   * nothing in the source matches is listed as unchecked instead of reported
   * (W124). Pass them even when {@link CheckOptions.readFile} finds the
   * `index.html`: this also says that there are no other pages. An app whose
   * page is `body()` needs none.
   */
  readonly pages?: readonly string[];
  /**
   * How sure an accessibility rule (`W2xx`) must be. `"strict"`, the default,
   * also reports what the source leaves open, such as a label that may be
   * `undefined`, so what passes is proven. `"proven"` reports only what the
   * source shows to be wrong.
   */
  readonly accessibility?: "strict" | "proven";
  /**
   * Also ask about what only a person can judge (W276 to W289): "click here"
   * links, a list whose buttons are all called "Delete", a name that is only
   * a symbol, words in another language, alt text worth a second look. These
   * are marked {@link CheckProblem.review}: show them, and don't fail on
   * them. Default `false`.
   */
  readonly review?: boolean;
}

/** One mistake found by {@link check}. */
export interface CheckProblem {
  /**
   * The mistake's code; see the errors page. A `W1xx` code is a correctness
   * mistake (W101–W106 are also reported by `fia/dev` at run time; W109–W111
   * enforce error-first `Result` handling); a `P3xx` code is a performance
   * mistake, reported only here.
   */
  readonly code: CheckCode;
  /**
   * It asks a person to look, rather than report a mistake: correct code may
   * have it, so a build shouldn't fail on it. Only with
   * {@link CheckOptions.review}.
   */
  readonly review?: true;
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
  /** Other code the problem is about: what stops the event, the element around it, the value that may be missing. */
  readonly related?: readonly CheckRelated[];
  /** Changes that settle it, the best one first. */
  readonly fixes?: readonly CheckFix[];
}

/** Code a {@link CheckProblem} is about, besides the place it is reported at. */
export interface CheckRelated {
  /** The file's absolute path. */
  readonly file: string;
  /** 1-based line. */
  readonly line: number;
  /** 1-based column. */
  readonly column: number;
  /** 1-based line where the code ends. */
  readonly endLine: number;
  /** 1-based column just past the end of the code. */
  readonly endColumn: number;
  /** What it has to do with the problem, e.g. `<form> is rendered here`. */
  readonly message: string;
}

/** What {@link checkProject} found, and how much of the project it saw. */
export interface CheckReport {
  /** The problems, in file and position order. */
  readonly problems: readonly CheckProblem[];
  /** The files it checked, by absolute path. */
  readonly files: readonly string[];
  /** The calls it couldn't follow, in file and position order: a mistake behind one of them isn't reported. */
  readonly unfollowed: readonly CheckUnfollowed[];
  /** The lookups nothing in the source matches, whose element may come from somewhere it doesn't show. */
  readonly lookups: readonly CheckLookup[];
  /** The packages whose component summary it used, or found and couldn't use. */
  readonly packages?: readonly CheckPackage[];
}

/** A `query()`, `queryAll()` or `closest()` that {@link checkProject} couldn't check. */
export interface CheckLookup {
  /** The file's absolute path. */
  readonly file: string;
  /** 1-based line. */
  readonly line: number;
  /** 1-based column. */
  readonly column: number;
  /** The selector, as it is written. */
  readonly selector: string;
  /**
   * Where the element may come from: `"html-file"`, an HTML file the app is
   * mounted into (see {@link CheckOptions.pages}); `"no-page"`, the page of an
   * app that uses this project; `"html"`, content set as HTML; `"element"`, an
   * element whose tag isn't fixed; `"external"`, code outside the project;
   * `"limit"`, components that nest too deep to follow. Or what isn't known
   * about the lookup itself: its `"selector"`, or the `"root"` it looks in.
   */
  readonly why: "html-file" | "no-page" | "html" | "element" | "external" | "limit" | "selector" | "root";
}

/** A call {@link checkProject} couldn't follow to what it renders. */
export interface CheckUnfollowed {
  /** The file's absolute path. */
  readonly file: string;
  /** 1-based line. */
  readonly line: number;
  /** 1-based column. */
  readonly column: number;
  /** What is called, as it is written: `Icon`. */
  readonly name: string;
  /**
   * `"unknown"`: the project's source doesn't show the function, such as a
   * component from a package. `"limit"`: the components around it nest too
   * deep, or render too much, so the check stopped here.
   */
  readonly why: "unknown" | "limit";
}

const RESULT_FILE = /(?:^|\/)core\/result\/result(?:\.d)?\.ts$/i;
const RESULT_ALIAS = new Set(["Result"]);
const RESULT_VARIANTS = new Set(["Ok", "Err"]);
/** The DOM's lookups, and Fia's function for each. `list`: it gives a list, empty when nothing matches. */
const NATIVE_LOOKUPS: ReadonlyMap<string, { readonly list?: boolean; readonly use: string }> = new Map([
  ["querySelector", { use: "query(selector)" }],
  ["querySelectorAll", { list: true, use: "queryAll(selector)" }],
  ["closest", { use: "Fia's closest(selector, element)" }],
  ["getElementById", { use: "query(\"#id\")" }],
  ["getElementsByClassName", { list: true, use: "queryAll(\".name\")" }],
  ["getElementsByTagName", { list: true, use: "queryAll(\"tag\")" }],
  ["getElementsByTagNameNS", { list: true, use: "queryAll(\"tag\")" }],
  ["getElementsByName", { list: true, use: "queryAll(\"[name=...]\")" }],
]);
const PROMISE_NAMES = new Set(["Promise", "PromiseLike"]);

// =============================================================================
// The check
// =============================================================================

/**
 * Check a TypeScript project for the Fia mistakes that type-check but
 * misbehave at run time, and return each one with its code, place and fix.
 *
 * Reported (each is also a `fia/dev` runtime warning; see the errors page):
 *
 * - **W101**: an effect created outside any owner, by `$e()` itself or by a function
 *   that is called: at the top level of a module, in the callback of a timer, a
 *   promise or an event, in a computed, or after an `await`. Outside the top
 *   level, one whose dispose function something keeps isn't reported.
 * - **W102**: a computed `$(() => ...)` that writes a signal or a store, itself
 *   or in a function it calls, and the same in the functions `Show`, `Each`,
 *   `Match` and `selector` run for their value.
 * - **W103**: an element or `Show`/`Each`/`Match` created with no parent, itself or by a
 *   function that is called: at the top level of a module (`head()` and `body()` are
 *   meant for the top level, so they aren't reported), in the callback of a timer
 *   (`setTimeout`, `setInterval`, `requestAnimationFrame`, `queueMicrotask`), a
 *   promise, an event or `onMount`, or after an `await`: rendering has ended by then.
 *   An element that code with a reference to it may place isn't reported.
 * - **W104**: a signal, computed or store property read once while rendering,
 *   where the page shows it or depends on it, directly (`p(count.value)`) or
 *   through variables, conditions, loops and functions
 *   (`const { name } = store; p(name)`, `if (open.value) p("open")`).
 * - **W106**: an effect that writes a signal or a store key it has read in the
 *   same run, itself, in a function it calls or in a callback that runs at once.
 * - **W113**: a `<head>`-only element (`title()`, `base()`, `meta()`, `link()`)
 *   called outside `head()`, directly or through helper functions (including
 *   across imported files), or illegal `head()`/`body()`/`html()` nesting.
 * - **W114**: invalid HTML5/SVG parent–child or ancestor–descendant nesting
 *   (e.g. `div()` inside `p()`, `tr()` directly inside `table()`, orphan
 *   `li()`/`td()`/`option()`, HTML inside `svg()`, SVG shapes outside `svg()`,
 *   nested `form()`/`a()`/`button()`, or misordered `summary()`/`source()`/`caption()`),
 *   including across imported helper functions.
 * - **W112**: a button on a page that nothing listens to.
 * - **W115**: a handler whose event can't start on its element or inside it.
 * - **W116**: a native listener that stops an event before Fia's handlers.
 * - **W117**: a handler that waits for events from a `Portal`.
 * - **W118**: `closest()` or `matches()` for something nothing rendered matches.
 * - **W119**: two click handlers on one button; **W120**: a button that also
 *   submits its form; **W121**: a `document` or `window` listener a component
 *   never removes.
 * - **W123**: `className.includes("main")`, which finds text and not a class,
 *   and `classList.contains("mian")`, which nothing adds, or a class the
 *   element always has there.
 * - **W124**: `query("dialog")` when nothing the project creates can match.
 * - **W125**: `querySelector()` and the DOM's other lookups, whose `null` is
 *   easy to miss: `query()` gives a `Result` (off with `strictErrors: false`).
 * - **W126**: `fetch()`, which gives a 500 as a normal answer: `fetchJson()`
 *   and `fetchOk()` give a `Result` (off with `strictErrors: false`).
 * - **W127**: `query("main")` when every `<main>` was removed before it runs, or
 *   isn't on the page yet, through calls, `await`, promises, frames and timers.
 * - **W128**: `remove()` on an element in its own children callback: it gets its
 *   place only once that has ended.
 * - **W129**: anything done with an element that was removed and never comes
 *   back: reading it, changing it, listening to it.
 * - **W223**: interactive control nested inside `<a>` or `<button>`, directly
 *   or through helper functions (including across imported files).
 * - **W210** and **W235**: headings that skip a level or come before the
 *   `h1`, and a second `h1`.
 *
 * From W112 on, the rules follow what components render: each call runs the
 * component on that call's arguments, so content passed as a callback
 * (`Card("Title", () => { ... })`) is checked where the component puts it.
 *
 * And the performance mistakes, which only this check reports:
 *
 * - **P301**: `delete` of a property the object's type declares, which makes
 *   V8 store the object as a slow dictionary.
 * - **P302**: a signal or store property read on every iteration of a loop
 *   (or array callback) in an effect or computed, though nothing the loop
 *   runs could write a signal: read it once before the loop.
 *
 * These report only what the source proves, so they never flag correct code;
 * `enableDiagnostics()` in `fia/dev` still catches the cases that only show at
 * run time. The accessibility rules ask for proof instead, unless
 * `accessibility` is `"proven"`:
 *
 * - **W201** to **W206**, **W211** and **W232**: an image, button, link,
 *   field, frame, heading, dialog or widget whose name is missing, or may be
 *   (`ariaLabel: user.nickname ?? ""`). What a component
 *   leaves to its caller is reported at the call that doesn't settle it.
 * - **W233**: an accessible name that leaves out the visible text.
 * - **W251**: alt text that repeats the text next to the image.
 * - **W213**, **W214**, **W217**, **W218**, **W225** and **W236** to **W243**:
 *   roles, ARIA attributes, ids, tables, media, links and landmarks.
 * - **W252**: a box that scrolls, with nothing in it a keyboard can get to.
 * - **W253**: a control that turns something on and off and doesn't say which it is.
 * - **W254**: ARIA that says the opposite of what the element is or does.
 * - **W255**: a control that is gone once it is pressed, and focus with it.
 * - **W256**: a dialog that opens without taking focus, or that Escape doesn't close.
 * - **W257**: a field and its error that don't point at each other.
 * - **W258**: a message that comes up and no screen reader reads out.
 * - **W259**: a handler that keeps Tab from leaving an element.
 * - **W260**: a timer that leaves the page, or takes a control away.
 * - **W261**: something that moves or changes by itself, and can't be paused.
 * - **W262**: a gesture that takes two fingers, with nothing else that does it.
 * - **W263**: a field that leaves the page or sends the form on focus or change.
 * - **W264**: a password that can't be pasted or filled in.
 * - **W265**: something shown on hover that Escape doesn't close, or that
 *   goes away when the pointer moves onto it.
 * - **W266**: content only `:hover` shows.
 * - **W267**: a field whose edges can't be seen.
 * - **W268**: a link in a line of text that only its color tells apart.
 * - **W269**: text sized by the window alone, which zooming doesn't make larger.
 * - **W270**: a box wider than a small screen.
 * - **W271**: a height that cuts off text when it takes more room.
 * - **W272**: an animation that flashes more than three times a second.
 * - **W273**: controls that show in another order than Tab goes through them.
 * - **W274**: a bar that stays on the screen, over what has focus.
 * - **W275**: something to press that is smaller than 24 by 24 pixels.
 * - **W207** to **W209**, **W227**, **W228**, **W231** and **W234**: the page's
 *   language, title, zoom, `main` and `h1`. For an app that calls `mount()`,
 *   `readFile` reads its `index.html`, which is checked with the app in it.
 * - **W215**, **W216**, **W220**, **W226** and **W229**: in strings of HTML and
 *   elements made with `document.createElement()`, what the types reject in
 *   Fia's own: roles and ARIA attributes that don't exist, a role without its
 *   state, a positive `tabindex`, sound that starts by itself, `marquee`.
 * - **W250**: content of a page that is certainly outside every landmark.
 * - **W219**, **W221** and **W244** to **W248**: what a mouse can do and a
 *   keyboard can't, from running each handler for every element its event can
 *   start on: event delegation passes.
 * - **W222** and **W224**: a focus outline or a contrast that CSS breaks: in
 *   a `style`, a `style()`, or a CSS file the project imports, which
 *   `readFile` reads.
 * - **W249**: words a quick fix wrote for you to replace, still there.
 * - **W122**: a `// @fia-allow W203: reason` comment, which allows one
 *   accessibility rule on the next line, without a reason or a problem.
 *
 * With `review: true` it also asks about what only a person can judge, marked
 * {@link CheckProblem.review}: a link that says only "click here" (**W276**),
 * controls with the same name (**W277**), a name that is only a symbol
 * (**W278**), words in another language (**W279**), alt text (**W280**), a
 * canvas, sound or video with no alternative (**W281**), text that only looks
 * like a heading or a list (**W282**), choices with no question (**W283**), a
 * field and a label that disagree (**W284**), a field browsers could fill in
 * (**W285**), instructions by color or place (**W286**), a Tab stop at plain
 * text (**W287**), a message gone in seconds (**W288**), and a title any page
 * could have (**W289**).
 *
 * @param options - The TypeScript API, its `SyntaxKind` enum, and the tsconfig to check
 * @returns The problems found, in file and position order
 *
 * @example
 * ```ts
 * import { API } from "typescript/unstable/async";
 * import { SyntaxKind } from "typescript/unstable/ast";
 * import { check, formatProblem } from "fia/analyzer";
 *
 * const api = new API({ cwd: "." });
 * const problems = await check({ api, SyntaxKind, project: "tsconfig.json" });
 * await api.close();
 * for (const problem of problems) console.error(formatProblem(problem));
 * ```
 * @example
 * ```ts
 * import { API } from "typescript/unstable/async";
 * import { SyntaxKind } from "typescript/unstable/ast";
 * import { check } from "fia/analyzer";
 *
 * const api = new API({ cwd: "." });
 * // Only the accessibility problems the source proves; leave out Result-style throws (W110, W111)
 * const proven = await check({ api, SyntaxKind, project: "tsconfig.json", accessibility: "proven", strictErrors: false });
 * await api.close();
 * console.log(`${proven.length} problems the source proves`);
 * ```
 */
export async function check(options: CheckOptions): Promise<CheckProblem[]> {
  return [...(await checkProject(options)).problems];
}

/**
 * Check a project like {@link check}, and say how much of it was checked: the
 * files, and the calls whose source or size kept it from seeing what they
 * render. No problems in a report means none in what it saw, so print that
 * part too, with {@link formatSummary}.
 *
 * It throws when the tsconfig has no files to check, as one with only
 * `references` has: finding nothing there would say nothing about the app.
 *
 * @param options - As for {@link check}
 * @returns The problems, the files checked and the calls it couldn't follow
 *
 * @example
 * ```ts
 * import { API } from "typescript/unstable/async";
 * import { SyntaxKind } from "typescript/unstable/ast";
 * import { checkProject, formatProblem, formatSummary } from "fia/analyzer";
 *
 * const api = new API({ cwd: "." });
 * const report = await checkProject({ api, SyntaxKind, project: "tsconfig.json" });
 * await api.close();
 * for (const problem of report.problems) console.error(formatProblem(problem));
 * console.log(formatSummary(report));
 * ```
 *
 * @example
 * ```ts
 * import { API } from "typescript/unstable/async";
 * import { SyntaxKind } from "typescript/unstable/ast";
 * import { checkProject } from "fia/analyzer";
 *
 * const api = new API({ cwd: "." });
 * // The HTML file the app is mounted into: lookups are compared with its elements too
 * const page = `<!doctype html><html lang="en"><body><div id="app"></div></body></html>`;
 * const report = await checkProject({ api, SyntaxKind, project: "tsconfig.json", pages: [page] });
 * await api.close();
 * for (const { selector, why } of report.lookups) console.log(`not checked: ${selector} (${why})`);
 * ```
 */
export async function checkProject(options: CheckOptions): Promise<CheckReport> {
  return inProject(options, async (project) => {
    const K = options.SyntaxKind;
    const { sources, files, styles, pages, packages } = await readProject(project, K, options);
    if (sources.length === 0) {
      throw new Error(`fia-analyzer: ${options.project} has no files to check${options.include !== undefined || options.exclude !== undefined ? " that `include` and `exclude` let through" : ""}, so nothing was checked. If it only lists \`references\`, check each project it refers to instead: project: "./app/tsconfig.json".`);
    }
    const interpreter = new Interpreter(K, files, styles);
    const rules = new TreeRules(interpreter, { strict: options.accessibility !== "proven", pages, review: options.review === true });
    const lookups = new Lookups(interpreter, rules, options.pages, pages.map((p) => p.tree.source));
    const problems: CheckProblem[] = [];
    for (const file of sources) problems.push(...(await checkSource(file, project, K, options.strictErrors !== false, files.get(file.fileName)!, rules, interpreter, lookups)));
    const shown = pages.filter((page) => options.exclude?.(page.tree.file.fileName) !== true);
    for (const page of shown) problems.push(...checkPage(page, rules));
    const order = new Map(sources.map((file, i) => [file.fileName, i]));
    const unfollowed = [...interpreter.unfollowed].flatMap(([call, { file: { file }, why }]): CheckUnfollowed[] => {
      if (!order.has(file.fileName)) return [];
      const at = file.getLineAndCharacterOfPosition(call.getStart(file));
      return [{ file: file.fileName, line: at.line + 1, column: at.character + 1, name: call.expression.getText(file), why }];
    });
    unfollowed.sort((a, b) => order.get(a.file)! - order.get(b.file)! || a.line - b.line || a.column - b.column);
    const unchecked = sources.flatMap((file) => lookups.check(files.get(file.fileName)!).unchecked.map(({ call, selector, why }): CheckLookup => {
      const at = file.getLineAndCharacterOfPosition(call.getStart(file));
      return { file: file.fileName, line: at.line + 1, column: at.character + 1, selector, why };
    }));
    return { problems, files: [...sources.map((file) => file.fileName), ...shown.map((page) => page.tree.file.fileName)], unfollowed, lookups: unchecked, packages };
  });
}

/** Open a tsconfig's project, and close it when `use` is done with it. */
async function inProject<T>({ api, project: config }: Pick<CheckOptions, "api" | "project">, use: (project: TsProject) => Promise<T>): Promise<T> {
  const snapshot = "createSnapshot" in api
    ? await api.createSnapshot({ openProjects: [config] })
    : await api.updateSnapshot({ openProject: config });
  try {
    // The snapshot holds every project the API has opened: pick this one. The others are
    // below the same directory, so of app/tsconfig.json and tsconfig.json the shorter path is the latter
    const wanted = "/" + config.replace(/^\.\//, "");
    const project = snapshot.getProjects()
      .filter((p) => p.configFileName === config || p.configFileName?.endsWith(wanted) === true)
      .sort((a, b) => a.configFileName!.length - b.configFileName!.length)[0];
    if (project === undefined) throw new Error(`fia-analyzer: TypeScript opened no project for ${config}`);
    return await use(project);
  } finally {
    await snapshot.dispose();
  }
}

/** What {@link summarizeComponents} needs: the compiler, the package's project, and what the package exports. */
export interface SummarizeOptions extends Pick<CheckOptions, "api" | "SyntaxKind" | "project"> {
  /** The package's folder, an absolute path: the summary goes there, next to its `package.json`. */
  readonly root: string;
  /** The TypeScript file of each entry point, by an absolute path: `{ ".": "/ui/src/index.ts", "./icons": "/ui/src/icons.ts" }`. */
  readonly entries: Readonly<Record<string, string>>;
  /** The version in the package's `package.json` or `jsr.json`; both, when they differ. An app that has another one installed doesn't use the summary. */
  readonly versions: readonly string[];
}

/** What {@link summarizeComponents} made. */
export interface ComponentSummary {
  /** The text of `fia-analyzer.components.json`. */
  readonly text: string;
  /** The functions and values it describes, by the name they are exported with, sorted. */
  readonly components: readonly string[];
}

/**
 * Describe the components a package exports, so that `fia-analyzer` can check
 * the calls to them in an app. An app sees only the package's declaration
 * files, which say what a component takes and not what it renders:
 * `PrimaryButton("")` type-checks, and is a button without a name.
 *
 * Write the text to `fia-analyzer.components.json` in the package's folder and
 * publish it with the package: the `fia-analyzer --components` command does
 * both steps. It holds the components' code without types and comments, with
 * what the compiler says about it, and no path outside the package.
 *
 * @param options - The TypeScript API, the package's tsconfig, and its entry points
 * @returns The summary's text, and what it describes
 *
 * @example
 * ```ts
 * import { API } from "typescript/unstable/async";
 * import { SyntaxKind } from "typescript/unstable/ast";
 * import { summarizeComponents } from "fia/analyzer";
 *
 * const api = new API({ cwd: "/ui" });
 * const { text, components } = await summarizeComponents({
 *   api, SyntaxKind, project: "tsconfig.json",
 *   root: "/ui", entries: { ".": "/ui/src/index.ts" }, versions: ["1.4.0"],
 * });
 * await api.close();
 * console.log(`${components.join(", ")}: ${text.length} bytes`);
 * ```
 *
 * @example
 * ```ts
 * import { API } from "typescript/unstable/async";
 * import { SyntaxKind } from "typescript/unstable/ast";
 * import { summarizeComponents, type CheckerFiles } from "fia/analyzer";
 *
 * // In a build script, for a package with two entry points
 * async function writeComponents(fs: CheckerFiles, root: string, version: string): Promise<void> {
 *   const api = new API({ cwd: root });
 *   const entries = { ".": `${root}/src/index.ts`, "./icons": `${root}/src/icons.ts` };
 *   const { text } = await summarizeComponents({ api, SyntaxKind, project: "tsconfig.json", root, entries, versions: [version] });
 *   await api.close();
 *   await fs.writeFile(`${root}/fia-analyzer.components.json`, text);
 * }
 * ```
 */
export async function summarizeComponents(options: SummarizeOptions): Promise<ComponentSummary> {
  const { SyntaxKind: K, root, entries, versions } = options;
  return inProject(options, async (project) => {
    const { files } = await readProject(project, K, {});
    const facts = new TypeFacts(project, K);
    const exports = new Map<string, ReadonlyMap<string, DeclRef | ForeignRef>>();
    for (const [entry, path] of Object.entries(entries)) {
      const file = files.get(path)?.file;
      if (file === undefined) throw new Error(`fia-analyzer: ${options.project} doesn't have ${path}, the file of the entry point "${entry}"`);
      const [module] = await project.checker.getSymbolAtLocation([file]);
      const symbols = module === undefined ? [] : await project.checker.getExportsOfModule(module);
      const names = new Map<string, DeclRef | ForeignRef>();
      for (const symbol of symbols) {
        const target = await targetOf(symbol, project, K);
        const ref = await facts.refOf(target);
        const from = ref === undefined ? facts.foreignOf(target) : undefined;
        // (another package's component, passed on: the app reads that package's own summary)
        const to = ref ?? (from !== undefined ? foreignRef(from, ".", "") : undefined);
        if (to !== undefined && (!("module" in to) || to.module !== "")) names.set(symbol.name, to);
      }
      exports.set(entry, names);
    }
    return { text: writeSummary({ K, root, versions, files, exports }), components: [...new Set([...exports.values()].flatMap((names) => [...names.keys()]))].sort() };
  });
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
  /** What to keep from one check to the next, so that a check after a keystroke is fast. */
  readonly cache?: CheckCache;
  /**
   * Reads a text file by its absolute path, for the CSS files the project
   * imports or links to and the `index.html` its app is mounted into:
   * `(file) => readFile(file, "utf8")`. It rejects for a file that isn't
   * there. Without it, the check knows only the CSS in `style` and `style()`
   * and no HTML file, and leaves out what those could change.
   */
  readonly readFile?: (fileName: string) => Promise<string>;
  /**
   * Enforce strict error-first style by reporting `throw` statements (W110)
   * and `try`/`catch` statements (W111), the DOM's own lookups (W125) and
   * `fetch()` (W126).
   * Default `true`; set to `false` to opt out.
   */
  readonly strictErrors?: boolean;
  /** As in {@link CheckOptions.pages}. */
  readonly pages?: readonly string[];
  /** As in {@link CheckOptions.accessibility}. */
  readonly accessibility?: "strict" | "proven";
  /** As in {@link CheckOptions.review}. */
  readonly review?: boolean;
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
 * ```ts
 * import { API } from "typescript/unstable/async";
 * import { SyntaxKind } from "typescript/unstable/ast";
 * import { checkFile, formatProblem } from "fia/analyzer";
 *
 * const api = new API({ cwd: "." });
 * const snapshot = await api.updateSnapshot({ openProject: "tsconfig.json" });
 * const project = snapshot.getProjects()[0]!;
 * for (const problem of await checkFile({ project, SyntaxKind, file: "/project/src/app.ts" })) console.error(formatProblem(problem));
 * await snapshot.dispose();
 * await api.close();
 * ```
 * @example
 * ```ts
 * import { API } from "typescript/unstable/async";
 * import { SyntaxKind } from "typescript/unstable/ast";
 * import { CheckCache, checkFile } from "fia/analyzer";
 *
 * const api = new API({ cwd: "." });
 * const snapshot = await api.updateSnapshot({ openProject: "tsconfig.json" });
 * const project = snapshot.getProjects()[0]!;
 * const cache = new CheckCache();
 * // the editor runs this on every change; the second check reuses what the first kept
 * const file = "/project/src/app.ts";
 * await checkFile({ project, SyntaxKind, file, cache });
 * const problems = await checkFile({ project, SyntaxKind, file, cache, accessibility: "proven" });
 * console.log(problems.map((p) => p.code).join(", "));
 * await snapshot.dispose();
 * await api.close();
 * ```
 */
export async function checkFile(options: CheckFileOptions): Promise<CheckProblem[]> {
  if (!defaultInclude(options.file)) return [];
  const file = await options.project.program.getSourceFile(options.file);
  if (file === undefined || file.isDeclarationFile) return [];
  const { project, SyntaxKind: K } = options;
  const { files, styles, pages } = await readProject(project, K, reads(options), options.cache !== undefined ? { cache: options.cache, file: file.fileName } : undefined);
  const tree = files.get(file.fileName);
  if (tree === undefined) return [];
  const interpreter = new Interpreter(K, files, styles);
  const rules = new TreeRules(interpreter, { strict: options.accessibility !== "proven", pages, review: options.review === true });
  return checkSource(file, project, K, options.strictErrors !== false, tree, rules, interpreter, new Lookups(interpreter, rules, options.pages, pages.map((p) => p.tree.source)));
}

/** What {@link explain} says about a piece of code. */
export interface CheckHover {
  /** 1-based line where the code it is about starts. */
  readonly line: number;
  /** 1-based column where it starts. */
  readonly column: number;
  /** 1-based line where it ends. */
  readonly endLine: number;
  /** 1-based column just past its end. */
  readonly endColumn: number;
  /** What to show, a line each, in Markdown. */
  readonly lines: readonly string[];
}

/**
 * What the check knows about the code at a position, for an editor's hover.
 * On an element's name: its role, its accessible name and where that comes
 * from. On a handler: which elements it hears the event from, which control
 * a keyboard reaches it with, and what stops the event on the way.
 *
 * @param options - As for {@link checkFile}, with the 1-based `line` and `column` to explain
 * @returns What to show, or undefined where there is nothing to say
 *
 * @example
 * ```ts
 * import { API } from "typescript/unstable/async";
 * import { SyntaxKind } from "typescript/unstable/ast";
 * import { explain } from "fia/analyzer";
 *
 * const api = new API({ cwd: "." });
 * const snapshot = await api.updateSnapshot({ openProject: "tsconfig.json" });
 * const project = snapshot.getProjects()[0]!;
 * const hover = await explain({ project, SyntaxKind, file: "/project/src/app.ts", line: 12, column: 6 });
 * console.log(hover?.lines.join("\n") ?? "nothing to say here");
 * // e.g. "Hears it from <ul>, and from <li> and <button> inside."
 * await snapshot.dispose();
 * await api.close();
 * ```
 * @example
 * ```ts
 * import { API } from "typescript/unstable/async";
 * import { SyntaxKind } from "typescript/unstable/ast";
 * import { CheckCache, explain } from "fia/analyzer";
 *
 * const api = new API({ cwd: "." });
 * const snapshot = await api.updateSnapshot({ openProject: "tsconfig.json" });
 * const project = snapshot.getProjects()[0]!;
 * const cache = new CheckCache();
 * // line and column are 1-based; the result is undefined where there is nothing to say
 * const hover = await explain({ project, SyntaxKind, file: "/project/src/app.ts", cache, line: 8, column: 3 });
 * for (const line of hover?.lines ?? []) console.log(line);
 * await snapshot.dispose();
 * await api.close();
 * ```
 */
export async function explain(options: CheckFileOptions & { readonly line: number; readonly column: number }): Promise<CheckHover | undefined> {
  const at = await openAt(options);
  if (at === undefined) return undefined;
  const { tree, offset, interpreter } = at;
  const said = explainAt(tree, offset, new TreeRules(interpreter), interpreter, options.SyntaxKind);
  if (said === undefined) return undefined;
  const { text: _, ...range } = editAt(tree.file, said.node.getStart(tree.file), said.node.end, "");
  return { ...range, lines: said.lines };
}

/** A class to suggest in a `classList` call; see {@link classNamesAt}. */
export interface CheckClassName {
  /** The class. */
  readonly name: string;
  /** Whether the element has it when the code gets there: every time, some of the time, or not. */
  readonly has: "yes" | "maybe" | "no";
}

/** What {@link classNamesAt} suggests, and the text it replaces: what is between the quotes. */
export interface CheckClassNames {
  /** 1-based line of the text. */
  readonly line: number;
  /** 1-based column where it starts. */
  readonly column: number;
  /** 1-based line where it ends. */
  readonly endLine: number;
  /** 1-based column just past its end. */
  readonly endColumn: number;
  /** The classes, by name. */
  readonly names: readonly CheckClassName[];
}

/**
 * The classes that make sense in the string at a position, when it is given to
 * a `classList` method: for `remove()` and `contains()` the ones the element
 * has by then, for `add()` the ones it was seen to have at another time and
 * doesn't have then. It follows what the code does before the call: `add()`,
 * `remove()`, `toggle()`, `replace()`, `className` and the `class` attribute.
 * This is what an editor suggests as you type.
 *
 * @param options - As for {@link checkFile}, with the 1-based `line` and `column` in the string
 * @returns The classes, or undefined when the position is in no such string, or nothing is known about the element
 *
 * @example
 * ```ts
 * import { API } from "typescript/unstable/async";
 * import { SyntaxKind } from "typescript/unstable/ast";
 * import { classNamesAt } from "fia/analyzer";
 *
 * const api = new API({ cwd: "." });
 * const snapshot = await api.updateSnapshot({ openProject: "tsconfig.json" });
 * const project = snapshot.getProjects()[0]!;
 * // main({ class: "old ninja" }, (el) => {
 * //   el.classList.add("bro");
 * //   el.classList.remove("ninja");
 * //   el.classList.contains("");   <- line 4, column 25
 * const found = await classNamesAt({ project, SyntaxKind, file: "/project/src/app.ts", line: 4, column: 25 });
 * console.log(found?.names.map((c) => c.name)); // ["bro", "old"]
 * await snapshot.dispose();
 * await api.close();
 * ```
 *
 * @example On a language server, for the completions of an editor
 * ```ts
 * import { CheckCache, classNamesAt, type CheckFileOptions } from "fia/analyzer";
 *
 * const cache = new CheckCache();
 * async function complete(at: Pick<CheckFileOptions, "project" | "SyntaxKind" | "file">, line: number, column: number) {
 *   const found = await classNamesAt({ ...at, cache, line, column });
 *   return found?.names.map(({ name, has }) => ({ label: name, detail: has === "maybe" ? "may be there" : "" })) ?? [];
 * }
 * ```
 */
export async function classNamesAt(options: CheckFileOptions & { readonly line: number; readonly column: number }): Promise<CheckClassNames | undefined> {
  const at = await openAt(options);
  if (at === undefined) return undefined;
  const found = suggestClasses(at.tree, at.offset, new TreeRules(at.interpreter), at.interpreter, options.SyntaxKind);
  if (found === undefined) return undefined;
  const { text: _, ...range } = editAt(at.tree.file, found.from, found.to, "");
  return { ...range, names: [...found.names].map(([name, has]) => ({ name, has })) };
}

/** Read the project a position is in, to run its code. */
async function openAt(options: CheckFileOptions & { readonly line: number; readonly column: number }): Promise<{ readonly tree: TreeFile; readonly offset: number; readonly interpreter: Interpreter } | undefined> {
  const { project, SyntaxKind: K } = options;
  const { files, styles } = await readProject(project, K, reads(options), options.cache !== undefined ? { cache: options.cache, file: undefined } : undefined);
  const tree = [...files.values()].find((f) => f.file.fileName === options.file);
  if (tree === undefined) return undefined;
  const lines = tree.source.split("\n");
  if (options.line > lines.length) return undefined;
  const offset = lines.slice(0, options.line - 1).reduce((sum, l) => sum + l.length + 1, 0) + options.column - 1;
  return { tree, offset, interpreter: new Interpreter(K, files, styles) };
}

/**
 * Format a problem the way compilers do, `file:line:column - error W104: message`,
 * so editors and terminals link to the place. The lines below it, if any, are
 * the other code it is about and the changes that settle it.
 *
 * @param problem - A problem from {@link check}
 * @param cwd - Print paths relative to this directory (default: absolute)
 * @param level - What to call it: `"warning"` for one that doesn't fail the check (default: `"error"`)
 * @returns One line of text, then one for each related place and each fix
 *
 * @example
 * ```ts
 * import { API } from "typescript/unstable/async";
 * import { SyntaxKind } from "typescript/unstable/ast";
 * import { check, formatProblem } from "fia/analyzer";
 *
 * const api = new API({ cwd: "." });
 * const problems = await check({ api, SyntaxKind, project: "tsconfig.json" });
 * await api.close();
 * for (const problem of problems) console.error(formatProblem(problem, "/project"));
 * ```
 * @example
 * ```ts
 * import { formatProblem, type CheckProblem } from "fia/analyzer";
 *
 * const problem: CheckProblem = {
 *   code: "W104",
 *   file: "/project/src/app.ts",
 *   line: 7,
 *   column: 5,
 *   endLine: 7,
 *   endColumn: 11,
 *   message: "[Fia W104] count.value is read once while rendering",
 *   fixes: [{ title: "Pass the signal itself: count", applicability: "safe", edits: [] }],
 * };
 * console.error(formatProblem(problem, "/project"));
 * // /project/src/app.ts:7:5 - error W104: [Fia W104] count.value is read once while rendering
 * //   fix: Pass the signal itself: count
 * ```
 */
export function formatProblem(problem: CheckProblem, cwd?: string, level: "error" | "warning" | "review" = problem.review === true ? "review" : "error"): string {
  const at = (p: { readonly file: string; readonly line: number; readonly column: number }): string =>
    `${cwd !== undefined && p.file.startsWith(cwd + "/") ? p.file.slice(cwd.length + 1) : p.file}:${p.line}:${p.column}`;
  return [
    `${at(problem)} - ${level} ${problem.code}: ${problem.message}`,
    ...(problem.related ?? []).map((r) => `  ${at(r)} - ${r.message}`),
    ...(problem.fixes ?? []).map((f) => `  ${f.applicability === "safe" ? "fix" : "possible fix"}: ${f.title}`),
  ].join("\n");
}

/**
 * Say how much a check covered, in a line for people to read after the
 * problems: how many files, how many problems, how many questions to review,
 * and what it couldn't follow.
 *
 * @param report - A report from {@link checkProject}
 * @param cwd - Print paths relative to this directory (default: absolute)
 * @returns One line of text, then up to two for each kind of call it couldn't follow
 *
 * @example
 * ```ts
 * import { API } from "typescript/unstable/async";
 * import { SyntaxKind } from "typescript/unstable/ast";
 * import { checkProject, formatSummary } from "fia/analyzer";
 *
 * const api = new API({ cwd: "." });
 * console.log(formatSummary(await checkProject({ api, SyntaxKind, project: "tsconfig.json" })));
 * // fia-analyzer: no problems in 14 files
 * //   not seen: the content of 2 calls the project's source doesn't show: Icon, Chart (first at src/App.ts:12:5)
 * await api.close();
 * ```
 *
 * @example
 * ```ts
 * import { formatSummary } from "fia/analyzer";
 *
 * // Paths in the summary are printed relative to the second argument
 * const report = { problems: [], files: ["/project/src/App.ts"], unfollowed: [], lookups: [] };
 * console.log(formatSummary(report, "/project")); // fia-analyzer: no problems in 1 file
 * ```
 */
export function formatSummary(report: CheckReport, cwd?: string): string {
  const count = (n: number, one: string, many = `${one}s`): string => `${n === 0 ? "no" : n} ${n === 1 ? one : many}`;
  const about = (why: CheckUnfollowed["why"], says: (calls: string) => string): string[] => {
    const calls = report.unfollowed.filter((u) => u.why === why);
    const [first] = calls;
    if (first === undefined) return [];
    const names = [...new Set(calls.map((u) => u.name))];
    const shown = names.slice(0, 5).join(", ") + (names.length > 5 ? ` and ${names.length - 5} more` : "");
    const file = cwd !== undefined && first.file.startsWith(cwd + "/") ? first.file.slice(cwd.length + 1) : first.file;
    return [`  not seen: ${says(count(calls.length, "call"))}: ${shown} (first at ${file}:${first.line}:${first.column})`];
  };
  const questions = report.problems.filter((p) => p.review === true).length;
  const missing = (): string[] => {
    const reasons = [...new Set(report.lookups.map((l) => l.why))];
    return reasons.map((why) => {
      const list = report.lookups.filter((l) => l.why === why);
      const first = list[0]!;
      const shown = [...new Set(list.map((l) => l.selector))];
      const file = cwd !== undefined && first.file.startsWith(cwd + "/") ? first.file.slice(cwd.length + 1) : first.file;
      return `  not checked: ${count(list.length, "lookup")} ${WHY_UNCHECKED[why]}: ${shown.slice(0, 5).join(", ")}${shown.length > 5 ? ` and ${shown.length - 5} more` : ""} (first at ${file}:${first.line}:${first.column})`;
    });
  };
  return [
    `fia-analyzer: ${count(report.problems.length - questions, "problem")} in ${count(report.files.length, "file")}${questions > 0 ? `, ${questions} to review` : ""}`,
    ...about("unknown", (calls) => `the content of ${calls} the project's source doesn't show`),
    ...missing(),
    ...(report.packages ?? []).flatMap((p) => (p.problem === undefined ? [] : [`  not used: the component summary of ${p.name}, which ${p.problem}`])),
    ...about("limit", (calls) => `the content of ${calls} inside components that nest too deep or render too much`),
  ].join("\n");
}

/**
 * Apply edits to a file's text: those of one {@link CheckFix}, or of several
 * fixes of the same file. An edit that overlaps one before it, or repeats it
 * (two fixes that import the same name), is left out.
 *
 * @param source - The file's text, as it was checked
 * @param edits - The edits, in any order
 * @returns The new text
 *
 * @example
 * ```ts
 * import { applyEdits, type CheckEdit } from "fia/analyzer";
 *
 * const source = "const greeting = 'hi';\n";
 * // replace 'hi' (columns 18 to 22, the end just past it) with "hello"
 * const edits: CheckEdit[] = [{ line: 1, column: 18, endLine: 1, endColumn: 22, text: '"hello"' }];
 * console.log(applyEdits(source, edits)); // const greeting = "hello";
 * ```
 * @example
 * ```ts
 * import { applyEdits, type CheckProblem } from "fia/analyzer";
 *
 * // Apply the safe fix of every problem in one file, given the file's text
 * function fixSafely(source: string, problems: readonly CheckProblem[]): string {
 *   const edits = problems.flatMap((p) => p.fixes?.find((f) => f.applicability === "safe")?.edits ?? []);
 *   return applyEdits(source, edits);
 * }
 * ```
 */
export function applyEdits(source: string, edits: readonly CheckEdit[]): string {
  const starts = [0];
  for (let i = source.indexOf("\n"); i !== -1; i = source.indexOf("\n", i + 1)) starts.push(i + 1);
  const offset = (line: number, column: number): number => (starts[line - 1] ?? source.length) + column - 1;
  const parts: string[] = [];
  let from = 0;
  const inserted = new Set<string>();
  for (const { start, end, text } of edits.map((e) => ({ start: offset(e.line, e.column), end: offset(e.endLine, e.endColumn), text: e.text })).sort((a, b) => a.start - b.start || a.end - b.end)) {
    if (start < from || (start === end && inserted.has(`${start} ${text}`))) continue;
    if (start === end) inserted.add(`${start} ${text}`);
    parts.push(source.slice(from, start), text);
    from = end;
  }
  return parts.join("") + source.slice(from);
}

const WHY_UNCHECKED: Readonly<Record<CheckLookup["why"], string>> = {
  "html-file": "for something nothing here renders, so it must be in the HTML file the app is mounted into (give that file in `pages`)",
  "no-page": "for something nothing here renders, as this project has no page of its own",
  html: "for something nothing here renders, which may be in content set as HTML",
  element: "for something nothing here renders, which may be an element whose tag isn't fixed",
  external: "for something nothing here renders, which code outside the project may add",
  limit: "for something that may be inside components that nest too deep or render too much",
  selector: "whose selector is known only at run time",
  root: "in an element the source doesn't show",
};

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

/** Only the option for reading CSS and HTML files: the ones to check are fixed. */
const reads = ({ readFile }: CheckFileOptions): Pick<CheckOptions, "readFile"> => (readFile !== undefined ? { readFile } : {});

/**
 * Read a project's files: the ones to check, and every file they refer to.
 * All of them come first, because whether a component is right can depend on
 * what calls it.
 */
async function readProject(project: TsProject, K: TsSyntaxKind, { include, exclude, readFile }: Pick<CheckOptions, "include" | "exclude" | "readFile">, cached?: { readonly cache: CheckCache; readonly file: string | undefined }): Promise<{ readonly sources: readonly TsSourceFile[]; readonly files: ReadonlyMap<string, TreeFile>; readonly styles: ReadonlyMap<string, FileStyles>; readonly pages: readonly PageFile[]; readonly packages: readonly CheckPackage[] }> {
  const fileNames = await project.program.getSourceFileNames();
  // Fia's own source (core/ and testing/) is wherever its reactivity module is (a checkout mapped with `paths` included)
  const fiaRoots = fileNames.flatMap((f) => {
    const base = /^(.*\/)core\/reactivity\/reactivity(?:\.d)?\.ts$/.exec(f)?.[1];
    return base !== undefined ? [`${base}core/`, `${base}testing/`] : [];
  });
  const wanted = fileNames.filter(include ?? ((f: string) => defaultInclude(f) && !fiaRoots.some((root) => f.startsWith(root)))).filter((f) => exclude?.(f) !== true);
  const facts = new TypeFacts(project, K, fiaRoots);
  // The file to check, if any, is always read again: the compiler takes questions about its own snapshot's nodes only
  const known = await cached?.cache.refresh(project, K, fileNames);
  const sources: TsSourceFile[] = [];
  const files = new Map<string, TreeFile>();
  const asked = new Set(wanted);
  const reads: ReadFile[] = [];
  for (let next = wanted; next.length > 0;) {
    const own = next === wanted;
    const read = await Promise.all(next.map(async (name) => {
      const before = name === cached?.file ? undefined : known?.get(name);
      if (before !== undefined) return { file: before.tree.file, ...before };
      const file = await project.program.getSourceFile(name);
      if (file === undefined || file.isDeclarationFile) return undefined;
      const read_ = await readTreeFile(file, project, K, facts);
      cached?.cache.keep(name, read_);
      return { file, ...read_ };
    }));
    const more = new Set<string>();
    for (const r of read) {
      if (r === undefined) continue;
      if (own) sources.push(r.file);
      files.set(r.file.fileName, r.tree);
      reads.push(r);
      for (const name of r.refFiles) if (!asked.has(name)) { asked.add(name); more.add(name); }
    }
    next = [...more];
  }
  const { pages, files: styled, read } = await readPages(reads, project.configFileName, readFile);
  for (const r of styled) files.set(r.tree.file.fileName, r.tree);
  const packages = readFile === undefined ? [] : await packagesOf(K, readFile, cached?.cache).link(files);
  // The CSS a package's components import is on the page as well
  const isPackaged = (name: string): boolean => files.get(name)?.packaged !== undefined;
  const withCss = [
    ...styled.map((r) => { const tree = files.get(r.tree.file.fileName)!; return { tree, dependsOn: [...r.dependsOn, ...tree.loads.files.filter(isPackaged)] }; }),
    ...[...files.values()].filter((tree) => tree.packaged !== undefined).map((tree) => ({ tree, dependsOn: tree.loads.files })),
  ];
  return { sources, files, styles: await readStylesheets(withCss, read, cached?.cache.sheets), pages, packages };
}

function packagesOf(K: TsSyntaxKind, readFile: ReadText, cache: CheckCache | undefined): Packages {
  const known = cache?.packages;
  if (known !== undefined) {
    known.refresh();
    return known;
  }
  const packages = new Packages(K, readFile);
  if (cache !== undefined) cache.packages = packages;
  return packages;
}

/** A node's place in its file, as problems give it. */
function rangeIn(node: TsNode, of: TsSourceFile): Omit<CheckRelated, "message"> {
  const start = of.getLineAndCharacterOfPosition(node.getStart(of));
  const end = of.getLineAndCharacterOfPosition(node.end);
  return { file: of.fileName, line: start.line + 1, column: start.character + 1, endLine: end.line + 1, endColumn: end.character + 1 };
}

const isReview = (code: string): boolean => (REVIEW as ReadonlySet<string>).has(code);
const asked = (code: string): { readonly review?: true } => (isReview(code) ? { review: true } : {});

/** The problems in the elements of an HTML file. `<!-- @fia-allow W231: reason -->` on the line above allows one. */
function checkPage(page: PageFile, rules: TreeRules): CheckProblem[] {
  const { file, source } = page.tree;
  const problems = rules.checkPage(page).map((f): CheckProblem => ({
    code: f.code, ...asked(f.code), ...rangeIn(f.node, file), message: fiaMessage(f.code, f.message),
    ...((f.related ?? []).length > 0 && { related: f.related!.map(({ spot, says }) => ({ ...rangeIn(spot.node, spot.file.file), message: says })) }),
  }));
  const lines = source.split("\n");
  lines.forEach((line, i) => {
    const m = /^(\s*)<!--\s*@fia-allow\b[ \t]*([^\s:]*):?[ \t]*(.*?)\s*-->\s*$/.exec(line);
    if (m === null) return;
    const [, indent = "", code = "", reason = ""] = m;
    let next = i + 1;
    while (next < lines.length && /^\s*(?:<!--.*-->\s*)?$/.test(lines[next]!)) next++;
    const own = problems.filter((p) => p.code === code && p.line === next + 1);
    const say = (message: string): void => { problems.push({ code: "W122", file: file.fileName, line: i + 1, column: indent.length + 1, endLine: i + 1, endColumn: line.trimEnd().length + 1, message: fiaMessage("W122", message) }); };
    if (!/^W2\d\d$/.test(code)) say(`@fia-allow names the accessibility rule it allows: <!-- @fia-allow W231: why this is accessible anyway -->. ${code === "" ? "This one names none." : `${code} can't be allowed: it is reported only when the code can't work.`}`);
    else if (reason === "") say(`@fia-allow ${code} gives no reason. Say why this is accessible anyway, so the next reader can check it: <!-- @fia-allow ${code}: the reason -->.`);
    else if (own.length > 0) for (const p of own) problems.splice(problems.indexOf(p), 1);
    else if (rules.strict && (rules.review || !isReview(code))) say(`Nothing here is reported as ${code}, so this @fia-allow does nothing. Remove it.`);
  });
  return problems.sort((a, b) => a.line - b.line || a.column - b.column);
}

function isFnKind(K: TsSyntaxKind, n: TsNode): boolean {
  return n.kind === K.ArrowFunction || n.kind === K.FunctionExpression || n.kind === K.FunctionDeclaration ||
    n.kind === K.MethodDeclaration || n.kind === K.Constructor || n.kind === K.GetAccessor ||
    n.kind === K.SetAccessor || n.kind === K.PropertyDeclaration;
}

async function checkSource(
  file: TsSourceFile,
  project: TsProject,
  K: TsSyntaxKind,
  strictErrors: boolean,
  tree: TreeFile,
  rules: TreeRules,
  interpreter: Interpreter,
  lookups: Lookups,
): Promise<CheckProblem[]> {
  const checker = project.checker;
  const isCall = (n: TsNode): n is CallNode => n.kind === K.CallExpression;
  const isAccess = (n: TsNode): n is AccessNode => n.kind === K.PropertyAccessExpression;
  const isBinary = (n: TsNode): n is BinaryNode => n.kind === K.BinaryExpression;
  const isUnary = (n: TsNode): n is UnaryNode => n.kind === K.PrefixUnaryExpression || n.kind === K.PostfixUnaryExpression;
  const isFunction = (n: TsNode): boolean => isFnKind(K, n);

  const isElement = (n: TsNode): n is ElementNode => n.kind === K.ElementAccessExpression;
  const isDelete = (n: TsNode): n is DeleteNode => n.kind === K.DeleteExpression;
  const isExprStmt = (n: TsNode): n is ExpressionWrapperNode => n.kind === K.ExpressionStatement;

  const problems: CheckProblem[] = [];
  const report = (code: CheckProblem["code"], node: TsNode, message: string, fixes: readonly CheckFix[] = [], about: PlacedFinding["related"] = []): void => {
    // A package's code is in its summary, where there is nothing to open
    const related = about.filter(({ spot }) => spot.file.packaged === undefined);
    problems.push({
      code, ...asked(code), ...rangeIn(node, file), message: fiaMessage(code, message),
      ...(related.length > 0 && { related: related.map(({ spot, says }) => ({ ...rangeIn(spot.node, spot.file.file), message: says })) }),
      ...(fixes.length > 0 && { fixes }),
    });
  };
  const sorted = (list: CheckProblem[]): CheckProblem[] => list.sort((a, b) => a.line - b.line || a.column - b.column);
  /**
   * The problems that stay once `// @fia-allow W203: reason` comments are
   * applied. One stands on its own line above the code, and is a problem
   * itself (W122) when it allows nothing.
   */
  const allowed = (): CheckProblem[] => {
    const lines = tree.source.split("\n");
    let offset = 0;
    lines.forEach((line, i) => {
      const m = /^(\s*)\/\/\s*@fia-allow\b[ \t]*([^\s:]*):?[ \t]*(.*)$/.exec(line);
      const at = offset;
      offset += line.length + 1;
      if (m === null || inText(at)) return;
      const code = m[2]!;
      const reason = m[3]!.trim();
      let next = i + 1;
      while (next < lines.length && /^\s*(?:\/\/.*)?$/.test(lines[next]!)) next++;
      const own = problems.filter((p) => p.code === code && p.line === next + 1);
      const say = (message: string, fixes: readonly CheckFix[] = []): void => {
        problems.push({ code: "W122", file: file.fileName, line: i + 1, column: m[1]!.length + 1, endLine: i + 1, endColumn: line.length + 1, message: fiaMessage("W122", message), ...(fixes.length > 0 && { fixes }) });
      };
      const remove: CheckFix = { title: "Remove this comment", applicability: "needs-input", edits: [editAt(file, at, Math.min(at + line.length + 1, file.end), "")] };
      if (!/^W2\d\d$/.test(code)) say(`@fia-allow names the accessibility rule it allows: // @fia-allow W203: why this is accessible anyway. ${code === "" ? "This one names none." : `${code} can't be allowed: it is reported only when the code can't work.`}`, [remove]);
      else if (reason.startsWith(FILLER.allow)) say(`@fia-allow ${code} still has the reason a quick fix wrote for you to replace. Say why this is accessible anyway, so the next reader can check it.`);
      else if (reason === "") say(`@fia-allow ${code} gives no reason. Say why this is accessible anyway, so the next reader can check it: // @fia-allow ${code}: the reason.`, [{ title: "Give a reason", applicability: "needs-input", edits: [editAt(file, at, at + line.length, `${m[1]!}// @fia-allow ${code}: ${FILLER.allow}`, FILLER.allow)] }]);
      else if (own.length > 0) for (const p of own) problems.splice(problems.indexOf(p), 1);
      else if (rules.strict && (rules.review || !isReview(code))) say(`Nothing here is reported as ${code}, so this @fia-allow does nothing. Remove it.`, [{ ...remove, applicability: "safe" }]);
    });
    return sorted(problems);
  };
  /** Whether a position is inside a string or template, where a comment is text. */
  const inText = (pos: number): boolean => {
    let found = false;
    const visit = (n: TsNode): void => {
      if (found || n.getStart(file) > pos || n.end <= pos) return;
      if (n.kind === K.NoSubstitutionTemplateLiteral || n.kind === K.TemplateExpression) found = true;
      else n.forEachChild(visit);
    };
    file.forEachChild(visit);
    return found;
  };
  const text = (node: TsNode): string => node.getText(file);
  const write = writerOf(tree, K);

  // 1. Every call, signal-shaped access, delete, discarded expression, and (in strict mode) throw/try
  const calls: CallNode[] = [];
  const accesses: { readonly node: TsNode; /** The signal expression, `count` in `count.value`. */ readonly target: TsNode }[] = [];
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
      // try/finally catches nothing: the failure goes on to the caller
      else if (node.kind === K.TryStatement && (node as TsNode & { readonly catchClause?: TsNode }).catchClause !== undefined) tries.push(node);
    }
    if (isCall(node)) {
      calls.push(node);
      if (node.arguments.length <= 1) {
        accesses.push({ node, target: node.expression });
      }
    } else if (isAccess(node) && node.name.getText(file) === "value") {
      accesses.push({ node, target: node.expression });
    }
    node.forEachChild(visit);
  };
  file.forEachChild(visit);

  // W110 / W111 (strictErrors): disallow throw and try/catch in app code
  const unreachable = await unreachableThrows(throws);
  for (const node of throws) {
    if (unreachable.has(node)) continue;
    report("W110", node, "`throw` is disallowed in error-first mode. Return `err(...)` as a `Result<T, E>` so callers handle the failure explicitly.", write.returned(node));
  }
  for (const node of tries) {
    report("W111", node, "`try`/`catch` is disallowed in error-first mode. Wrap throwing JS or Web APIs with `tryCatch(...)` or `tryAsync(...)` at the boundary.", write.caught(node));
  }

  // W125 (strictErrors): the DOM's own lookups
  if (strictErrors) {
    for (const [call, name] of tree.libOf) {
      const instead = NATIVE_LOOKUPS.get(name);
      if (instead === undefined) continue;
      report("W125", call, instead.list === true
        ? `${name}() gives an empty list for an element that is never created, and nothing says so. Use ${instead.use}: its selector decides the type of what it finds, and is checked against what this project renders.`
        : `${name}() gives null when it finds nothing, and nothing says so when what it looks for is never created. Use ${instead.use}: its Result has the element only once you have checked \`ok\`, and its selector is checked against what this project renders.`);
    }
  }

  // The symbol of each type, fetched once per type
  const typeSymbols = new Map<number, TsSymbol | undefined>();
  const symbolOf = async (type: TsType | undefined): Promise<TsSymbol | undefined> => {
    if (type === undefined) return undefined;
    if (!typeSymbols.has(type.id)) typeSymbols.set(type.id, await type.getSymbol());
    return typeSymbols.get(type.id);
  };

  // W126 (strictErrors): fetch() lets an error status through, and throws the rest
  const fetches = strictErrors ? [...tree.libOf].flatMap(([call, name]) => (name === "fetch" ? [call] : [])) : [];
  if (fetches.length > 0) {
    const urls = fetches.flatMap((call) => call.arguments.slice(0, 1));
    const [types, symbols] = urls.length > 0 ? await Promise.all([checker.getTypeAtLocation(urls), checker.getSymbolAtLocation(urls)]) : [[], []];
    // A service worker or a proxy hands on a request somebody else made, and its answer as it is
    const handedOn = async (url: TsNode, i: number): Promise<boolean> => {
      const type = types[i];
      // (Request, or what a server's own type adds to it: a URL has no method)
      if (url.kind === K.NewExpression || type === undefined || type.isIntrinsicType() || (await checker.getPropertyOfType(type, "method")) === undefined) return false;
      const made = (await symbols[i]?.declarations[0]?.resolve()) as (TsNode & { readonly initializer?: TsNode }) | undefined;
      return made?.kind !== K.VariableDeclaration || made.initializer?.kind !== K.NewExpression;
    };
    const passes = new Set((await Promise.all(urls.map(handedOn))).flatMap((yes, i) => (yes ? [urls[i]!] : [])));
    for (const call of fetches) {
      const [url] = call.arguments;
      if (url !== undefined && passes.has(url)) continue;
      report("W126", call, `fetch() gives an error status such as 404 or 500 as a normal answer, throws the other failures, and its json() can be anything. Use fetchJson(url, shape) for JSON, or fetchOk(url) for the rest: their Result has the answer only once you have checked \`ok\`, and says what failed.`);
    }
  }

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
        // `.ok` can be asked of a Result, or of a promise of one that is awaited: not of `false | Result<T, E>`
        const type = discardedTypes[i];
        const waits = node.parent?.kind === K.AwaitExpression && type?.isTypeReference() === true && PROMISE_NAMES.has((await symbolOf(type))?.name ?? "");
        const [value] = waits ? await checker.getTypeArguments(type) : [type];
        const plain = isResultSymbol(await value?.getAliasSymbol(), RESULT_ALIAS);
        report("W109", node, `The Result returned by ${text(node)} is discarded without checking \`ok\`. Assign it and handle \`!result.ok\`, or return it to the caller.`, plain ? write.handled(node) : []);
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
      report("P301", node, `${text(node)} removes a property its type declares, so V8 stops using the object's hidden class and stores it as a dictionary: every later read or write of ${text(object)}'s properties is slower. Assign undefined instead (under exactOptionalPropertyTypes, declare it ${name}?: T | undefined), copy it without the property (const { ${name}, ...rest } = ${text(object)}), or use a Map for keys that come and go.`, write.kept(node, (node as DeleteNode).expression));
    }
  }
  if (calls.length === 0) return allowed();

  // 2. What this file renders
  const { fia } = tree;
  const missing = lookups.check(tree).findings;
  // A closest() that finds nothing anywhere finds nothing from here either
  const said = new Set(missing.map((m) => m.node.parent));
  for (const { code, node, message, fixes, related } of [...rules.check(tree).filter((f) => f.code !== "W118" || !said.has(f.node)), ...missing, ...classTests(tree, interpreter, rules, lookups), ...lifeProblems(tree, interpreter)]) report(code, node, message, fixes, related);
  if (fia.size === 0) return allowed();

  // 3. Which accesses are on a writable signal (one batched request)
  const signalAccesses = accesses.filter((a) => !(isCall(a.node) && fia.has(a.node)));
  const types = await checker.getTypeAtLocation(signalAccesses.map((a) => a.target));
  const writable = new Set<TsNode>();
  for (let i = 0; i < signalAccesses.length; i++) {
    const symbol = await symbolOf(types[i]);
    if (symbol?.name === "WritableSignal" && FIA_FILE.test(symbol.declarations[0]?.path ?? "")) writable.add(signalAccesses[i]!.node);
  }
  // 4. The rules
  const atModuleScope = (node: TsNode): boolean => {
    for (let n = node.parent; n !== undefined; n = n.parent) if (isFunction(n)) return false;
    return true;
  };
  const order = new Order(interpreter, (access) => writable.has(access));
  /** An effect in an effect: what it writes may run both again. */
  const rewritten = new Set<TsNode>();

  for (const [call, kind] of fia) {
    if (kind === "mount") continue;
    const name = text(call.expression);
    if (kind === "effect") {
      for (const { node, message, fixes, related } of rerunsOf(order, interpreter, tree, call)) {
        if (rewritten.has(node)) continue;
        rewritten.add(node);
        report("W106", node, message, fixes, related);
      }
    } else if (kind !== "signal") {
      // (Portal has a parent of its own: the element it is given)
      if (kind !== "document" && kind !== "headOnly" && (tree.factoryOf.get(call) ?? name.split(".").pop()) !== "Portal" && atModuleScope(call)) {
        report("W103", call, `${name}() runs at the top level of the module, with no parent element, so it is appended to document.body. Create it inside a component passed to mount(), or inside a parent element's children callback.`, write.component(call));
      }
    }
  }

  await checkLoopReads();
  return allowed();

  /**
   * The throws the types prove never run: a variable in the throw, declared or
   * mentioned just before it, or taken by the function around it is a `never`.
   * `default: throw new Error(String(x))` is that once every case is handled,
   * and stops being it when a new one isn't.
   */
  async function unreachableThrows(nodes: readonly TsNode[]): Promise<ReadonlySet<TsNode>> {
    const names: { readonly of: TsNode; readonly name: TsNode }[] = [];
    for (const node of nodes) {
      const collect = (n: TsNode): void => {
        if (n.kind === K.Identifier) names.push({ of: node, name: n });
        else if (isAccess(n)) collect(n.expression);
        else if (!isFunction(n)) n.forEachChild(collect);
      };
      collect(node);
      // const missing: never = x; or x satisfies never; on the lines before it
      let before = true;
      node.parent?.forEachChild((n) => {
        if (n === node) before = false;
        else if (before && (n.kind === K.VariableStatement || n.kind === K.ExpressionStatement)) collect(n);
      });
      let fn = node.parent;
      while (fn !== undefined && !isFunction(fn)) fn = fn.parent;
      for (const p of (fn as Partial<FnNode> | undefined)?.parameters ?? []) if (p.name?.kind === K.Identifier) names.push({ of: node, name: p.name });
    }
    const found = new Set<TsNode>();
    if (names.length === 0) return found;
    const types = await checker.getTypeAtLocation(names.map((n) => n.name));
    names.forEach(({ of }, i) => {
      const type = types[i];
      if (type?.isIntrinsicType() === true && type.intrinsicName === "never") found.add(of);
    });
    return found;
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
    const isSignal = (symbol: TsSymbol | undefined): boolean => (symbol?.name === "Signal" || symbol?.name === "WritableSignal") && FIA_FILE.test(symbol.declarations[0]?.path ?? "");
    for (let i = 0; i < sources.length; i++) {
      const type = sourceTypes[i];
      if (isSignal(await symbolOf(type))) {
        reactive.set(sources[i]!, "signal");
        continue;
      }
      const alias = type === undefined ? undefined : await type.getAliasSymbol();
      if (alias?.name === "ReactiveStore" && FIA_FILE.test(alias.declarations[0]?.path ?? "")) reactive.set(sources[i]!, "store");
    }
    if (reactive.size === 0) return;

    // Whether a loop could write any signal: then a read in it may give another value each time
    const asked = [...new Set(regions.flatMap((r) => reactivityQuestions(K, tree, r.scope)))];
    const askedTypes = asked.length > 0 ? await checker.getTypeAtLocation(asked) : [];
    const kinds = new Map<TsNode, Reactivity>();
    for (let i = 0; i < asked.length; i++) {
      const type = askedTypes[i];
      const alias = await type?.getAliasSymbol();
      kinds.set(asked[i]!, type === undefined || (type.isIntrinsicType() && (type.intrinsicName === "any" || type.intrinsicName === "unknown")) ? "unknown"
        : isSignal(await symbolOf(type)) ? "signal"
        : alias !== undefined && FIA_FILE.test(alias.declarations[0]?.path ?? "") ? "store"
        : "plain");
    }
    const writers = new Map<TsNode, boolean>();
    const writesSignals = (scope: TsNode): boolean => {
      let known = writers.get(scope);
      if (known === undefined) writers.set(scope, (known = mayWriteSignals(interpreter, tree, scope, (n) => kinds.get(n) ?? "unknown")));
      return known;
    };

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

    /** Every read written like this one in a region, whether it runs each time or not. */
    const same = (region: Region, read: string): TsNode[] => {
      const found: TsNode[] = [];
      const walk = (n: TsNode): void => { if ((isAccess(n) || isCall(n)) && text(n) === read) found.push(n); else n.forEachChild(walk); };
      for (const part of region.parts) walk(part);
      return found;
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
        if (writesSignals(region.scope)) continue;
        done.add(name);
        const read_ = text(read.node);
        // Before the outermost loop that doesn't change it either, or it is still read in a loop
        const unchanged = (r: Region): boolean => !declaredIn(r.scope).has(root) && !writesIn(r.scope).some((w) => prefixes.includes(w) || w.startsWith(name + ".") || w.startsWith(name + "[") || w === name + "()") && !writesSignals(r.scope);
        const out = regions.find((r) => r.scope.getStart(file) <= region.scope.getStart(file) && region.scope.end <= r.scope.end && unchanged(r)) ?? region;
        if (kind === "signal") {
          const local = `${text(read.source).split(".").pop()}Value`;
          report("P302", read.node, `${read_} is read ${region.label}, inside ${region.where}, though nothing in ${region.noun} writes it. Each read runs Fia's dependency tracking again. Read it once ${region.before} and use the local inside: const ${local} = ${read_};`, write.hoisted(out.scope, same(out, read_), read_, local));
        } else {
          report("P302", read.node, `${name} is read ${region.label}, inside ${region.where}, though nothing in ${region.noun} writes it. Each read is a store Proxy trap plus Fia's dependency tracking. Read it once ${region.before} and use the local inside: const ${read.property} = ${name}; (reads through the local are still tracked).`, write.hoisted(out.scope, same(out, name), name, read.property!));
        }
      }
      reportedIn.set(region.scope, done);
    }
  }
}
