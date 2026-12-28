/**
 * What a component renders, worked out from its source.
 *
 * `fia-analyzer` runs components the way the browser would, on values it knows
 * instead of real ones: a small abstract interpreter over the TypeScript AST.
 * Each call to an element factory becomes a {@link RenderElement} with its
 * props, text and children; `if`, `Show` and `Match` become branches; `Each`
 * and `.map()` become repeats. A component is run again at every call site,
 * with that call's arguments, so `Card("Title", () => { ... })` puts the
 * callback's content where `Card` calls it.
 *
 * What the source doesn't say stays unknown: a value it can't work out is
 * `{ k: "?" }`, and a call that may render something it can't see leaves a
 * {@link RenderOpaque} node. Rules decide what to do with those.
 *
 * Everything asynchronous (types and symbols from the compiler) is read once
 * per file into {@link TreeFile}; running is synchronous.
 */

import type { TsNode, TsSourceFile, TsSyntaxKind } from "./analyzer";
import type { FileStyles } from "./cascade";
import { MAX_HOLES, MarkupSpot, buildMarkup, decode, holeAt, parseMarkup, textNode, type MarkupHole } from "./markup";
import type { QualTag } from "./nesting";

// =============================================================================
// AST shapes (structural, like the ones in analyzer.ts)
// =============================================================================

/** A call expression. */
export interface CallNode extends TsNode {
  readonly expression: TsNode;
  readonly arguments: readonly TsNode[];
  readonly questionDotToken?: TsNode;
}
interface ExpressionHolder extends TsNode { readonly expression: TsNode }
interface AccessNode extends TsNode { readonly expression: TsNode; readonly name: TsNode; readonly questionDotToken?: TsNode }
interface ElementAccessNode extends TsNode { readonly expression: TsNode; readonly argumentExpression: TsNode }
interface BinaryNode extends TsNode { readonly left: TsNode; readonly operatorToken: TsNode; readonly right: TsNode }
interface ConditionalNode extends TsNode { readonly condition: TsNode; readonly whenTrue: TsNode; readonly whenFalse: TsNode }
interface UnaryNode extends TsNode { readonly operand: TsNode; readonly operator: number }
interface IfNode extends TsNode { readonly expression: TsNode; readonly thenStatement: TsNode; readonly elseStatement?: TsNode }
interface BlockNode extends TsNode { readonly statements: readonly TsNode[] }
interface SwitchNode extends TsNode { readonly expression: TsNode; readonly caseBlock: { readonly clauses: readonly ClauseNode[] } }
interface ClauseNode extends TsNode { readonly expression?: TsNode; readonly statements: readonly TsNode[] }
interface LoopNode extends TsNode { readonly initializer?: TsNode; readonly condition?: TsNode; readonly incrementor?: TsNode; readonly expression?: TsNode; readonly statement: TsNode }
interface TryNode extends TsNode { readonly tryBlock: TsNode; readonly catchClause?: TsNode & { readonly block: TsNode }; readonly finallyBlock?: TsNode }
interface ListNode extends TsNode { readonly declarations: readonly BindingNode[] }
interface VariablesNode extends TsNode { readonly declarationList: ListNode }
/** A declaration that binds a name or a pattern: a variable, a parameter, a destructured element. */
interface BindingNode extends TsNode { readonly name?: TsNode; readonly initializer?: TsNode; readonly propertyName?: TsNode; readonly dotDotDotToken?: TsNode }
interface PatternNode extends TsNode { readonly elements: readonly BindingNode[] }
/** Any function: it has parameters and, unless it is an overload, a body. */
export interface FnNode extends TsNode { readonly parameters: readonly BindingNode[]; readonly body?: TsNode; readonly name?: TsNode }
interface TextNode extends TsNode { readonly text: string }
interface TemplateNode extends TsNode { readonly head: TextNode; readonly templateSpans: readonly (TsNode & { readonly expression: TsNode; readonly literal: TextNode })[] }
interface ObjectNode extends TsNode { readonly properties: readonly (BindingNode & { readonly expression?: TsNode })[] }
interface ArrayNode extends TsNode { readonly elements: readonly TsNode[] }
interface NewNode extends TsNode { readonly expression: TsNode; readonly arguments?: readonly TsNode[] }

// =============================================================================
// Values
// =============================================================================

/** A function together with the scope it was created in. */
export interface Closure {
  readonly file: TreeFile;
  readonly node: FnNode;
  readonly env: Env | undefined;
}

/** A property of an object the source spells out: its value, and where it is written. */
export interface PropValue {
  readonly value: Value;
  readonly node: TsNode;
  readonly file: TreeFile;
}

/** What the source says about a value. */
export type Value =
  /** Exactly this primitive. `key`: it is the key a keyboard event is about. */
  | { readonly k: "lit"; readonly v: string | number | boolean | null | undefined; readonly key?: boolean }
  /** Some string, number or boolean the source doesn't fix. */
  | { readonly k: "str"; readonly key?: boolean; /** The attribute it was read from. */ readonly made?: { readonly node: TsNode; readonly file: TreeFile; readonly frame: Frame | undefined } } | { readonly k: "num" } | { readonly k: "bool" }
  | { readonly k: "fn"; readonly fn: Closure }
  /** An object literal; `open` when a spread or a computed key may add properties. */
  | { readonly k: "obj"; readonly props: ReadonlyMap<string, PropValue>; readonly open: boolean }
  /** An array; each item is one of `items`' values. `single`: it has one item at most. */
  | { readonly k: "arr"; readonly item: Value; readonly single?: boolean }
  /** A signal of a value. `by`: the function that computes it, and its `$()` call. */
  | { readonly k: "sig"; readonly of: Value; readonly writable: boolean; readonly by?: { readonly fn: Closure; readonly call: CallNode } }
  /** An element the page renders. */
  | { readonly k: "el"; readonly el: RenderElement }
  /** The event a handler is running with. */
  | { readonly k: "event" }
  /** An element found from the event: its target, or what `closest(selector)` gives. `at`: which one, in a {@link Scenario}. `list`: its `classList`. */
  | { readonly k: "dom"; readonly from: "target" | "currentTarget" | "related" | "closest"; readonly selector: string | undefined; readonly at?: Spotted; readonly list?: boolean }
  /** A function Fia passes to a callback. */
  | { readonly k: "host"; readonly name: "onMount" }
  /** One of several values. */
  | { readonly k: "one"; readonly of: readonly Value[] }
  /** Unknown; `is` says whether its type is a function or another object. `unmounts`: it is the function `mount()` returned for this. */
  | { readonly k: "?"; readonly is?: "fn" | "obj"; readonly unmounts?: RenderDetached };

export const UNKNOWN: Value = { k: "?" };
export const UNDEFINED: Value = { k: "lit", v: undefined };
const STRING: Value = { k: "str" };
const NUMBER: Value = { k: "num" };
const BOOLEAN: Value = { k: "bool" };
export const lit = (v: string | number | boolean | null | undefined): Value => ({ k: "lit", v });

/** One of `values`, flattened, without repeats. */
export function oneOf(values: readonly Value[]): Value {
  const flat: Value[] = [];
  for (const v of values) {
    for (const x of v.k === "one" ? v.of : [v]) {
      if (!flat.some((y) => y === x || (x.k === "lit" && y.k === "lit" && Object.is(x.v, y.v)) || (x.k === y.k && (x.k === "str" || x.k === "num" || x.k === "bool")))) flat.push(x);
    }
  }
  return flat.length === 1 ? flat[0]! : flat.length === 0 ? UNKNOWN : { k: "one", of: flat };
}

/** The values `v` may be, each on its own. */
export function alternatives(v: Value): readonly Value[] {
  return v.k === "one" ? v.of : [v];
}

/** Whether `v` is truthy: undefined when the source doesn't say. */
export function truthy(v: Value): boolean | undefined {
  switch (v.k) {
    case "lit": return Boolean(v.v);
    case "fn": case "obj": case "arr": case "sig": case "el": case "event": case "dom": case "host": return true;
    case "one": {
      const all = new Set(v.of.map(truthy));
      return all.size === 1 ? [...all][0] : undefined;
    }
    default: return undefined;
  }
}

// =============================================================================
// The tree
// =============================================================================

/** A component call the interpreter went through to reach an element. */
export interface Frame {
  readonly call: CallNode;
  readonly file: TreeFile;
  /** The function it runs. */
  readonly fn: FnNode;
  readonly fnFile: TreeFile;
  /** The callee as written: `Card`, `Seo.tags`. */
  readonly name: string;
  /** Whether the call's arguments are the function's; false for a callback Fia calls with its own. */
  readonly direct: boolean;
  readonly parent: Frame | undefined;
}

/** One element a component renders. */
export interface RenderElement {
  readonly kind: "element";
  /** Its qualified tag, e.g. `html:button`. */
  readonly tag: QualTag;
  /** The factory call, and the file it is in. */
  readonly call: CallNode;
  readonly file: TreeFile;
  /** The component calls it was reached through, innermost first. */
  readonly frame: Frame | undefined;
  /** Its attributes and handlers, by HTML attribute name (`aria-label`, `class`, `onclick`). */
  readonly attrs: ReadonlyMap<string, PropValue>;
  /** Whether it may have more attributes than `attrs` (a spread the source doesn't resolve). */
  readonly open: boolean;
  /** Its text argument, if it has one. */
  readonly text: PropValue | undefined;
  /** The click handler passed as an argument: `button("Save", save)`. */
  readonly onclick: PropValue | undefined;
  readonly children: readonly RenderNode[];
  /** Listeners added to it with `addEventListener`. */
  readonly native: readonly NativeListener[];
  /** Whether code the interpreter can't follow has a reference to it, and may change it. */
  readonly escaped: boolean;
  /** Which code made it, when it isn't one of Fia's functions: `document.createElement()`, or markup in a string. `text`: it is text between elements of either. */
  readonly made?: "dom" | "markup" | "text";
  /** What had certainly left the page when this was created: a `mount()` that was unmounted, an element after `remove()`. */
  readonly gone?: Gone;
}

/** Content that has left the page. */
export type Gone = ReadonlySet<RenderDetached | RenderElement>;

/** An `addEventListener` call that ran while rendering, in `onMount` or in an effect. */
export interface NativeListener {
  readonly type: Value;
  readonly handler: Value;
  readonly options: Value | undefined;
  readonly call: CallNode;
  readonly file: TreeFile;
  readonly frame: Frame | undefined;
  /** Whether it is added every time the element is rendered. */
  readonly sure: boolean;
  /** Whether it is added in `onMount`, after those added while rendering. */
  readonly late: boolean;
}

/** What a handler does with its event; see {@link Interpreter.trace}. */
export interface HandlerStep {
  /** `ask`: tests an element with `closest()` or `matches()`. `lost`: hands the event to code that can't be followed. */
  readonly does: "preventDefault" | "stopPropagation" | "stopImmediatePropagation" | "ask" | "lost";
  /** For `ask`: which method, on which element, with which selector (undefined when it isn't fixed). */
  readonly method?: "closest" | "matches";
  readonly on?: "target" | "currentTarget" | "related" | "closest";
  readonly selector?: string | undefined;
  readonly call: CallNode;
  readonly file: TreeFile;
  /** Whether it happens on every run. */
  readonly sure: boolean;
}

/** An element with the elements around it, nearest first. */
export interface Spotted { readonly el: RenderElement; readonly ancestors: readonly RenderElement[] }

/** An event to run a handler with; see {@link Interpreter.play}. */
export interface Scenario {
  readonly type: string;
  /** The key pressed, with no modifier; any key when undefined. */
  readonly key?: string;
  /** The event's list of touches: an object with a `length`; not known when undefined. */
  readonly touches?: Value;
  /** The element the event starts on; `page`: none the project knows. */
  readonly target?: Spotted | "page";
  /** The element with the handler. */
  readonly current?: Spotted;
  /** Answer `closest()`: the element, `false` for none, undefined when the source doesn't say. Or `matches()`. */
  readonly ask: (at: Spotted, method: "closest" | "matches", selector: string) => Spotted | boolean | undefined;
}

/** Something a handler changes. */
export interface Act {
  /** `focus`: it moves focus. `look`: it only changes an element's style or class. `call`: code that isn't in the project, or that the caller passes. */
  readonly kind: "write" | "call" | "focus" | "look";
  /** What it changes or calls, comparable between handlers; see {@link Interpreter.origin}. */
  readonly key: string;
  /** The object it changes, when there is one, and which property. */
  readonly on: Value | undefined;
  readonly prop: string;
  /** What it writes, or calls it with. */
  readonly value: Value | undefined;
  /** What that is made of; see {@link Interpreter.origin}. */
  readonly source: string | undefined;
  readonly node: TsNode;
  readonly file: TreeFile;
  /** Whether it depends on what the component is called with. */
  readonly fromCaller: boolean;
  /** Whether a true-or-false state of the app decides if it happens. */
  readonly optional: boolean;
  /** Whether it happens on every run. */
  readonly sure: boolean;
  /** The timer the handler starts that does it, when one does. */
  readonly after?: Timer;
}

/** A call of `setTimeout()` or `setInterval()`. */
export interface Timer {
  readonly name: "setTimeout" | "setInterval";
  readonly call: CallNode;
  readonly file: TreeFile;
  readonly frame: Frame | undefined;
  readonly handlers: readonly Closure[];
  /** Milliseconds, when the source fixes them. */
  readonly delay: number | undefined;
  /** Whether it is started on every run. */
  readonly sure: boolean;
}

/** A signal, or a property of a store: what a handler's `write` changes. */
export type Changed = Pick<Act, "on" | "prop" | "key">;

/** A value to take a signal to have, while an expression or a handler runs. */
export interface Given extends Changed {
  readonly value: Value;
}

/** What {@link Interpreter.valueWhen} gives. */
export interface ValueWhen {
  readonly value: Value;
  /** Whether it reads the signal. */
  readonly used: boolean;
}

/** What decides which branch of a `Show` or `Match` is there. */
export interface When {
  readonly value: Value;
  readonly frame: Frame | undefined;
  /** For each branch: whether the value is truthy, or which one it is; `"_"` for any other. */
  readonly is: readonly (boolean | string)[];
}

/** What a handler does in a {@link Scenario}. */
export interface Trace {
  readonly steps: HandlerStep[];
  readonly acts: Act[];
  /** The keys it compares with. */
  readonly keys: Set<string>;
  /** The elements `closest()` found from the target, last one last. */
  readonly found: RenderElement[];
  /** Listeners it adds to `document`, `window` or an element. */
  readonly listens: { readonly type: string; readonly handlers: readonly Closure[] }[];
  /** Whether it looks at the event's target; `raw`: at its attributes or content, not only at which element it is. */
  target: boolean;
  raw: boolean;
  /** Whether it reads where the pointer is. */
  coordinates: boolean;
  /** Whether it hands the event to code that can't be followed. */
  lost: boolean;
}

/** Exactly one of several branches: `if`/`else`, `Match`, `Show` with `else`. */
export interface RenderBranches { readonly kind: "alt"; readonly branches: readonly (readonly RenderNode[])[]; readonly when?: When }
/** Content that may not be there: an `if` without `else`, `Show` with one branch. */
export interface RenderOptional { readonly kind: "opt"; readonly body: readonly RenderNode[]; readonly when?: When }
/** Content rendered any number of times: `Each`, `.map()`, a loop. */
export interface RenderRepeat { readonly kind: "repeat"; readonly body: readonly RenderNode[]; /** Whether it is once at most: its list has one item. */ readonly single?: boolean }
/**
 * Content rendered into another part of the document: `Portal`, `mount`, and
 * what an effect or `onMount` creates. `deferred`: what the callback of a
 * timer or a promise creates, after rendering ended, so with no parent at all.
 */
export interface RenderDetached { readonly kind: "detached"; readonly call: CallNode; readonly file: TreeFile; readonly via: "Portal" | "mount" | "later" | "deferred"; readonly frame: Frame | undefined; readonly body: readonly RenderNode[]; /** The element `mount` renders into, equal for the same one: `mount` clears it first. */ readonly target?: string | RenderElement; /** A selector for that element, when the source has one. */ readonly selector?: string; /** Whether it is where it renders: in the elements of its page. */ onPage?: boolean }
/** Something that may render content the source doesn't show. */
export interface RenderOpaque {
  readonly kind: "opaque";
  readonly call: CallNode;
  readonly file: TreeFile;
  readonly frame: Frame | undefined;
  /** `param`: a callback the caller passes. `recursion`, `budget`: cut off here. `external`: code outside the project. */
  readonly why: "param" | "recursion" | "budget" | "external";
  /** For a component that calls itself from a timer or a promise: what that call renders, with its own arguments. Only W103 needs it. */
  readonly again?: readonly RenderNode[];
}

/** A node of the render tree. */
export type RenderNode = RenderElement | RenderBranches | RenderOptional | RenderRepeat | RenderDetached | RenderOpaque;

// =============================================================================
// Files
// =============================================================================

/** Which of Fia's functions a call is; see `classify` in analyzer.ts. */
export type FiaCall = "element" | "headOnly" | "shared" | "document" | "control" | "effect" | "signal" | "mount";

/** A declaration in a project file, by position (nodes differ between requests). */
export interface DeclRef { readonly fileName: string; readonly key: string }

/** `document.addEventListener(...)` or `window.removeEventListener(...)`. */
export interface GlobalListener {
  readonly does: "add" | "remove";
  readonly on: string;
  /** The event; undefined when it isn't a literal. */
  readonly type: string | undefined;
  readonly call: CallNode;
  /** Whether it may end by itself: `{ once }`, `{ signal }`, or options the source doesn't show. */
  readonly ends: boolean;
}

/** What the interpreter needs to know about one source file. */
export interface TreeFile {
  readonly file: TsSourceFile;
  /** Its text. */
  readonly source: string;
  /** The calls to Fia's functions. */
  readonly fia: ReadonlyMap<CallNode, FiaCall>;
  /** The tag each element call creates, when its type says. */
  readonly tagOf: ReadonlyMap<CallNode, QualTag>;
  /** The factory interface each element call uses, e.g. `InteractiveElementFactory`. */
  readonly factoryOf: ReadonlyMap<CallNode, string>;
  /** Fia's other functions, by the name they have in Fia: `fragment`, `batch`, `Mut`. */
  readonly helperOf: ReadonlyMap<CallNode, string>;
  /** Calls to functions of the JavaScript and DOM libraries, which render nothing themselves. */
  readonly libOf: ReadonlyMap<CallNode, string>;
  /** Where a call's function is declared, when it is in the project. */
  readonly targets: ReadonlyMap<CallNode, DeclRef>;
  /** Where an imported name is declared, by the name's node in the import. */
  readonly imports: ReadonlyMap<TsNode, DeclRef>;
  /** What the types say about parameters, accesses and call results. */
  readonly types: ReadonlyMap<TsNode, Value>;
  /** Its calls that add or remove a listener on `document` or `window`. */
  readonly globalListeners: readonly GlobalListener[];
  /** Whether it sets `document.title`. */
  readonly setsTitle: boolean;
  /** Where it makes elements without Fia: `document.createElement()`, `insertAdjacentHTML()`, the `box.innerHTML` that is assigned. */
  readonly made: readonly TsNode[];
  /** The CSS files it imports or links to, as written. */
  readonly css: readonly { readonly specifier: string }[];
  /** The file's functions and variables, by {@link declKey}. */
  readonly decls: ReadonlyMap<string, TsNode>;
}

/** A declaration's position in its file, as a key. */
export function declKey(file: TsSourceFile, node: TsNode): string {
  return `${node.getStart(file)}:${node.end}`;
}

/** Variables and parameters of one running function, on top of the scope it was created in. */
export class Env {
  private readonly values = new Map<TsNode, Value>();
  readonly parent: Env | undefined;
  constructor(parent: Env | undefined) { this.parent = parent; }
  get(decl: TsNode): Value | undefined {
    for (let env: Env | undefined = this; env !== undefined; env = env.parent) {
      const v = env.values.get(decl);
      if (v !== undefined) return v;
    }
    return undefined;
  }
  set(decl: TsNode, value: Value): void { this.values.set(decl, value); }
  /** The variables of this scope alone. */
  own(): Iterable<[TsNode, Value]> { return this.values; }
}

/** HTML attribute name of a prop: `ariaLabel` → `aria-label`, `className` → `class`. */
export function attrName(prop: string): string {
  if (prop === "className") return "class";
  if (prop === "htmlFor") return "for";
  if (/^aria[A-Z]/.test(prop)) return `aria-${prop.slice(4).toLowerCase()}`;
  return prop.toLowerCase();
}

/** Nodes one root may render, and calls it may run through, before the rest is left opaque. */
const MAX_NODES = 20_000;
const MAX_DEPTH = 48;
/** How many calls, and nodes, {@link Interpreter.silent} follows before it takes a function that calls itself to render something. */
const MAX_SILENT = 8;
const MAX_SILENT_NODES = 2_000;

/** Array, Set and Map methods that call their callback once per item, at once. */
const ITERATING = new Set(["forEach", "map", "flatMap", "filter", "reduce", "reduceRight", "some", "every", "find", "findIndex", "findLast", "findLastIndex", "from"]);
/**
 * Functions and methods that always call their callbacks after the code that
 * called them has ended, with how many callbacks they take: by then the
 * element that code was rendering is no longer the parent.
 */
const DEFERRING: ReadonlyMap<string, number> = new Map([["setTimeout", 1], ["setInterval", 1], ["requestAnimationFrame", 1], ["queueMicrotask", 1], ["then", 2], ["catch", 1], ["finally", 1]]);
/** DOM methods that change an element's content, attributes or place. */
const CHANGES = new Set(["append", "appendChild", "prepend", "insertBefore", "replaceChildren", "replaceChild", "replaceWith", "before", "after", "remove", "insertAdjacentElement", "insertAdjacentHTML", "insertAdjacentText", "setAttribute", "removeAttribute", "toggleAttribute", "attachShadow", "setHTMLUnsafe", "setHTML"]);
/** The ones that put elements or text in an element, or next to it. */
const INSERTS = new Set(["append", "appendChild", "prepend", "insertBefore", "replaceChildren"]);
const BESIDE = new Set(["before", "after", "replaceWith", "replaceChild", "insertAdjacentElement"]);
/** The ones that read HTML. */
const PARSES = new Set(["insertAdjacentHTML", "setHTMLUnsafe", "setHTML"]);
/** Elements for `head`, which show nothing. */
const FOR_HEAD = new Set(["html:link", "html:meta", "html:script", "html:style", "html:title", "html:base"]);
/** Methods of an event that change what happens next. */
const EVENT_STEPS = new Set(["preventDefault", "stopPropagation", "stopImmediatePropagation"]);
/** Fia functions that run their callback at once, in the current parent. */
const INLINE = new Set(["fragment", "batch", "untrack", "root", "runWithOwner", "tryCatch"]);

/** Functions and methods of the JavaScript and DOM libraries that change something people can notice. */
const LIBRARY_ACTS = new Set((
  "click close show showModal requestClose open togglePopover showPopover hidePopover scrollIntoView scrollTo scrollBy scroll submit requestSubmit reset play pause load print " +
  "append appendChild prepend insertBefore replaceChildren replaceChild replaceWith before after remove insertAdjacentElement insertAdjacentHTML insertAdjacentText setAttribute removeAttribute toggleAttribute " +
  "pushState replaceState back forward go assign replace reload navigate fetch send sendBeacon postMessage write writeText alert confirm prompt dispatchEvent requestFullscreen exitFullscreen execCommand " +
  "push pop shift unshift splice sort reverse fill copyWithin set add delete clear setItem removeItem abort"
).split(" "));
/** Properties of an element that replace what is in it. */
const CONTENT_PROPS = new Set(["innerHTML", "outerHTML", "textContent", "innerText", "outerText", "nodeValue"]);
/** Properties people change by using an element; its attributes stay. */
const LIVE_PROPS = new Set(["value", "checked", "selected", "selectedIndex", "indeterminate", "scrollTop", "scrollLeft", "currentTime", "volume", "playbackRate", "returnValue", "defaultValue", "defaultChecked", "valueAsNumber", "valueAsDate", "selectionStart", "selectionEnd", "srcObject"]);
/** True-or-false properties of elements and events: the state of the page, not a setting of the app. */
const DOM_STATE = new Set(["open", "hidden", "disabled", "checked", "isContentEditable", "isConnected", "matches", "ok", "defaultPrevented"]);
const COORDINATES = /^(?:client|page|screen|offset|movement|layer)[XY]$|^[xy]$|^(?:changed|target)?[tT]ouches$/;
/** Interface names that aren't their element's tag. */
const INTERFACE_TAGS: Readonly<Record<string, readonly string[]>> = {
  anchor: ["a"], image: ["img"], paragraph: ["p"], ulist: ["ul"], olist: ["ol"], dlist: ["dl"], heading: ["h1", "h2", "h3", "h4", "h5", "h6"], tablerow: ["tr"],
  tablecell: ["td", "th"], tablesection: ["thead", "tbody", "tfoot"], tablecol: ["col", "colgroup"], tablecaption: ["caption"], quote: ["q", "blockquote"], mod: ["ins", "del"], media: ["audio", "video"],
};
const KEY_CODES: Readonly<Record<string, number>> = { Backspace: 8, Tab: 9, Enter: 13, Escape: 27, " ": 32, PageUp: 33, PageDown: 34, End: 35, Home: 36, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Delete: 46 };
const PUNCTUATION: Readonly<Record<string, string>> = { "/": "Slash", ".": "Period", ",": "Comma", ";": "Semicolon", "'": "Quote", "[": "BracketLeft", "]": "BracketRight", "\\": "Backslash", "-": "Minus", "=": "Equal", "`": "Backquote" };

/** `KeyboardEvent.code` for a key on a US keyboard. */
function codeOf(key: string): string {
  return key === " " ? "Space" : /^[a-z]$/i.test(key) ? `Key${key.toUpperCase()}` : /^\d$/.test(key) ? `Digit${key}` : PUNCTUATION[key] ?? key;
}

/** The key a handler means by `"KeyK"`, `"Space"` or `13`. */
function keyNamed(name: string | number): string {
  if (typeof name === "number") return Object.keys(KEY_CODES).find((k) => KEY_CODES[k] === name) ?? String.fromCharCode(name).toLowerCase();
  if (name === "Space" || name === "Spacebar") return " ";
  const m = /^(?:Key([A-Z])|Digit(\d))$/.exec(name);
  return m !== null ? (m[1]?.toLowerCase() ?? m[2]!) : Object.keys(PUNCTUATION).find((k) => PUNCTUATION[k] === name) ?? name;
}

/** The element a value is, when the source says which. */
function elementOf(v: Value): RenderElement | undefined { return v.k === "el" ? v.el : v.k === "dom" && v.list !== true ? v.at?.el : undefined; }

/** Whether a value is true or false, and the source doesn't say which: a setting may be. */
function isSwitch(v: Value): boolean {
  const alts = alternatives(v.k === "sig" ? v.of : v);
  return alts.length > 0 && alts.every((a) => a.k === "bool" || (a.k === "lit" && typeof a.v === "boolean")) && !(alts.length === 1 && alts[0]!.k === "lit");
}

/** A call that was cut off because its function was already running. */
interface SelfCall { readonly fn: Closure; readonly args: readonly Value[]; readonly call: CallNode; readonly file: TreeFile; readonly name: string; readonly direct: boolean }

/** What an expression is made of; see {@link Interpreter.origin}. */
export interface Origin {
  /** Its text, with tokens (between U+0001 and U+0002) for the parts the source doesn't fix. */
  readonly key: string;
  /** Whether it depends on what the component is called with. */
  readonly fromCaller: boolean;
  /** The properties of an object literal. */
  readonly props?: ReadonlyMap<string, () => Origin>;
}

interface Scope { readonly names: ReadonlyMap<string, TsNode> }
/** The parts of a {@link RenderElement} that later code adds to. */
interface Growing extends RenderElement { readonly native: NativeListener[]; readonly children: RenderNode[]; escaped: boolean; text: PropValue | undefined }
/** Code that runs at times, or many times, inside other code. A `branch` is one of several of which one runs: {@link Fork} puts together what each does. */
interface Course { readonly repeat: boolean; readonly branch: boolean; readonly around: Course | undefined }
/** What code can change about an element it made. */
interface Look { readonly children: readonly RenderNode[]; readonly text: PropValue | undefined; readonly attrs: ReadonlyMap<string, PropValue> }
/** What one branch left behind. */
interface BranchEnd { looks: ReadonlyMap<Growing, Look>; taken: ReadonlySet<RenderElement>; /** What it returned, when it ended the function. */ returned: readonly Value[] | undefined }
/** Code of which one branch runs: each starts with the elements as they were before. */
interface Fork {
  readonly at: number;
  /** The elements changed since, as they were before. */
  readonly before: Map<Growing, Look>;
  /** The elements the branch that runs now put somewhere. */
  taken: Set<RenderElement>;
  readonly ends: BranchEnd[];
}
/** Which loop or `if` a node stands for in an element's children, and at which end it was added. */
interface Mark { readonly course: Course; readonly first: boolean }
interface Completion { readonly returns: Value[]; ends: boolean; mayEnd: boolean }

/** Runs components on what the source says about their values. */
export class Interpreter {
  /** Element calls reached so far, in any run. */
  readonly visited = new Set<TsNode>();
  /** Functions run so far. */
  readonly executed = new Set<TsNode>();
  readonly K: TsSyntaxKind;
  readonly files: ReadonlyMap<string, TreeFile>;
  /** The CSS files that apply to each file's components. */
  readonly styles: ReadonlyMap<string, FileStyles>;
  private readonly scopes = new Map<TsNode, Scope>();
  private readonly statics = new Map<TsNode, Value>();
  private budget = MAX_NODES;
  private frame: Frame | undefined;
  private depth = 0;
  /** Whether what runs now runs every time. */
  private sure = true;
  /** Which code that may not run, or runs many times, runs now. */
  private course: Course | undefined;
  /** The elements created since the last root began, what ran then, and the nodes they were put among: only those may be changed. */
  private born = new Map<RenderElement, { readonly at: number; readonly course: Course | undefined; readonly among: RenderNode[] | undefined }>();
  /** The element each element made without Fia was put in. */
  private readonly holder = new WeakMap<RenderElement, RenderElement>();
  /** The nodes that stand for a loop or an `if` that adds to an element. */
  private readonly marks = new WeakMap<RenderNode, Mark>();
  private forks: Fork[] = [];
  /** Texts in markup that may be markup themselves. */
  private readonly unread = new WeakSet<RenderNode>();
  /** Counts the elements made and the forks begun, to tell which came first. */
  private clock = 0;
  /** The elements made without Fia that nothing has put on the page yet. */
  private readonly loose = new Set<RenderElement>();
  /** Whether an `onMount` callback is running. */
  private late = false;
  /** The calls cut off because their function was running, by the node that stands for them; without those known to render something. */
  private readonly selfCalls = new WeakMap<RenderNode, SelfCall>();
  /** Whether {@link silent} is running functions again: only what they render counts. */
  private settling = false;
  /** The frame the callback of a timer or a promise that runs now was given in; undefined outside one. */
  private timer: { readonly frame: Frame | undefined } | undefined;
  /** Whether what a component renders when its timer calls it again is being worked out: once is enough. */
  private repeating = false;
  /** What has certainly left the page by now. */
  private gone: Gone = new Set();
  /** What the handler being run does, and the event it runs with. */
  private tracing: Trace | undefined;
  private scenario: Scenario | undefined;
  /** What a signal is taken to be, and whether it was read. */
  private given: { readonly state: Changed; value: Value; used: boolean } | undefined;
  /** Functions the handler being run went through: their variables are its own. */
  private own = new Set<TsNode>();
  /** How often a true-or-false state of the app was read. */
  private switches = 0;
  /** Whether such a state decides if what runs now runs. */
  private optional = false;
  /** Listeners on `document` and `window` added while rendering the last root. */
  readonly pageListeners: { readonly type: string; readonly handlers: readonly Closure[]; readonly frame: Frame | undefined }[] = [];

  /** Timers started while rendering the last root. */
  readonly timers: Timer[] = [];
  /** The timer whose callback runs now, while a handler is run. */
  private waiting: Timer | undefined;

  constructor(K: TsSyntaxKind, files: ReadonlyMap<string, TreeFile>, styles: ReadonlyMap<string, FileStyles> = new Map()) {
    this.K = K;
    this.files = files;
    this.styles = styles;
  }

  /** What `fn` renders when called with arguments nothing is known about but their types. */
  renderFunction(file: TreeFile, fn: FnNode): RenderNode[] {
    const out: RenderNode[] = [];
    this.reset();
    this.born = new Map();
    this.loose.clear();
    this.pageListeners.length = 0;
    this.timers.length = 0;
    const env = new Env(undefined);
    for (const p of fn.parameters) this.bindUnknown(file, p, env);
    this.runBody({ file, node: fn, env: undefined }, env, out);
    this.templates(out);
    return out;
  }

  /** What the file's top-level statements render. */
  renderModule(file: TreeFile): RenderNode[] {
    const out: RenderNode[] = [];
    this.reset();
    this.born = new Map();
    this.loose.clear();
    this.pageListeners.length = 0;
    this.timers.length = 0;
    const statements: TsNode[] = [];
    file.file.forEachChild((n) => { statements.push(n); });
    this.runStatements(file, statements, new Env(undefined), out);
    this.templates(out);
    return out;
  }

  private reset(): void {
    this.budget = MAX_NODES;
    this.frame = undefined;
    this.depth = 0;
    this.sure = true;
    this.course = undefined;
    this.forks = [];
    this.optional = false;
    this.timer = undefined;
    this.repeating = false;
    this.gone = new Set();
  }

  /** Run a handler with an event, and list what it does with it. What it renders is left out. */
  trace(handler: Closure): HandlerStep[] {
    return this.play(handler, undefined, undefined).steps;
  }

  /** Run a handler with the event a scenario describes, or with any. `frame`: the component run its element is in. `given`: what a signal is before it. */
  play(handler: Closure, scenario: Scenario | undefined, frame: Frame | undefined, given?: Given): Trace {
    return this.aside(scenario, frame, given, () => {
      this.run(handler, [{ k: "event" }], []);
      if (handler.node.body === undefined) this.declared(handler, handler.node, handler.file, undefined, undefined);
    }).trace;
  }

  /** What a value is when a signal has the value `given` says. `at`: where it is written, when it may be the signal itself. */
  valueWhen(value: Value, at: { readonly node: TsNode; readonly file: TreeFile } | undefined, frame: Frame | undefined, given: Given): ValueWhen {
    let result = value;
    const { used } = this.aside({ type: "", ask: () => undefined }, frame, given, () => {
      if (value.k === "sig") result = this.assumed(value, "value", at?.file, at?.node) ?? value.of;
      else if (value.k === "fn") result = this.run(value.fn, [], []);
    });
    return { value: result, used };
  }

  /** The type of a place a handler writes to, as a value. */
  typeAt(file: TreeFile, node: TsNode): Value { return file.types.get(node) ?? UNKNOWN; }

  /** Run something apart from rendering, and note what it does. */
  private aside(scenario: Scenario | undefined, frame: Frame | undefined, given: Given | undefined, body: () => void): { readonly trace: Trace; readonly used: boolean } {
    const visited = new Set(this.visited);
    const executed = new Set(this.executed);
    const trace: Trace = { steps: [], acts: [], keys: new Set(), found: [], listens: [], target: false, raw: false, coordinates: false, lost: false };
    this.reset();
    this.tracing = trace;
    this.scenario = scenario;
    this.own = new Set();
    this.frame = frame;
    const assumed = given !== undefined ? { state: given, value: given.value, used: false } : undefined;
    this.given = assumed;
    body();
    this.given = undefined;
    this.frame = undefined;
    this.tracing = undefined;
    this.scenario = undefined;
    this.waiting = undefined;
    this.visited.clear();
    for (const v of visited) this.visited.add(v);
    this.executed.clear();
    for (const v of executed) this.executed.add(v);
    return { trace, used: assumed?.used === true };
  }

  /** What reading `object.prop` gives while a signal is taken to have a value: that value, or what is computed from it. */
  private assumed(object: Value, prop: string, file: TreeFile | undefined, node: TsNode | undefined): Value | undefined {
    const { given } = this;
    if (given === undefined) return undefined;
    const { state } = given;
    if (object.k === "sig" && prop !== "value") return undefined;
    if ((object.k === "sig" && object === state.on) || (state.key !== "" && file !== undefined && node !== undefined && (object.k === "sig" || prop === state.prop) && this.origin(file, node, this.frame).key === state.key)) {
      given.used = true;
      return given.value;
    }
    return object.k === "sig" && object.by !== undefined ? this.guarded(object.by.fn, [], object.by.call, object.by.fn.file, [], undefined) : undefined;
  }

  /** The function an expression outside any running component is, if it is one. */
  handlerAt(file: TreeFile, node: TsNode): readonly Closure[] {
    this.reset();
    return alternatives(this.eval(file, node, new Env(undefined), [])).flatMap((v) => (v.k === "fn" ? [v.fn] : []));
  }

  /** Run `body` as something that may not happen, or happens any number of times. */
  private maybe<T>(body: () => T, repeat = false, branch = false): T {
    const before = this.sure;
    this.sure = false;
    const result = this.within(repeat, () => this.apart(body), branch);
    this.sure = before;
    return result;
  }

  /** Run `body` as code of its own inside what runs now. */
  private within<T>(repeat: boolean, body: () => T, branch = false): T {
    const { course } = this;
    this.course = { repeat, branch, around: course };
    const result = body();
    this.course = course;
    return result;
  }

  // ── Branches ───────────────────────────────────────────────────────────────

  /** Run code of which one branch runs, and leave the elements it changes as either branch may leave them. */
  private either<T>(bodies: readonly (() => T)[]): T[] {
    const fork = this.fork();
    const results = bodies.map((body) => this.branch(fork, body));
    this.join(fork);
    return results;
  }

  private fork(): Fork { return { at: ++this.clock, before: new Map(), taken: new Set(), ends: [] }; }

  /** Run one branch, from the start or on from where the branch numbered `after` ended. */
  private branch<T>(fork: Fork, body: () => T, after?: number): T {
    const from = after !== undefined ? fork.ends[after] : undefined;
    if (from !== undefined) for (const [el, look] of from.looks) this.restore(el, look);
    fork.taken = new Set(from?.taken);
    for (const el of fork.taken) this.loose.delete(el);
    this.forks.push(fork);
    const result = this.maybe(body, false, true);
    this.forks.pop();
    const end: BranchEnd = { looks: new Map([...fork.before.keys()].map((el) => [el, this.look(el)])), taken: fork.taken, returned: undefined };
    if (after !== undefined) fork.ends[after] = end;
    else fork.ends.push(end);
    for (const [el, look] of fork.before) this.restore(el, look);
    for (const el of fork.taken) this.loose.add(el);
    return result;
  }

  /** Put together what the branches of a fork did. */
  private join(fork: Fork): void {
    const { ends, before } = fork;
    for (const el of before.keys()) {
      /** Whether a branch leaves an element where it can be seen: in something on the page, or returned. */
      const placed = (end: BranchEnd): boolean => {
        const returned = end.returned?.flatMap((v) => alternatives(v)) ?? [];
        for (let at: RenderElement | undefined = el, deep = 0; at !== undefined && deep < 100; at = this.holder.get(at), deep++) {
          const here = at;
          if (returned.some((v) => v.k === "el" && v.el === here)) return true;
          if (this.loose.has(here) && !end.taken.has(here)) return false;
        }
        return true;
      };
      const seen = ends.filter(placed);
      // One that made it and dropped it says nothing about the one on the page
      const count = seen.length > 0 ? seen : ends.filter((e) => e.returned === undefined);
      this.change(el);
      const looks = (count.length > 0 ? count : ends).map((e) => e.looks.get(el) ?? before.get(el)!);
      this.restore(el, this.joined(el, looks));
    }
    for (const { taken } of ends) for (const el of taken) {
      this.loose.delete(el);
      for (const outer of this.forks) outer.taken.add(el);
    }
  }

  private joined(el: Growing, looks: readonly Look[]): Look {
    const [one] = looks;
    if (looks.length === 1) return one!;
    const attrs = new Map<string, PropValue>();
    for (const name of new Set(looks.flatMap((l) => [...l.attrs.keys()]))) {
      const each = looks.map((l) => l.attrs.get(name));
      const last = each.findLast((v) => v !== undefined)!;
      attrs.set(name, each.every((v) => v === last) ? last : { ...last, value: oneOf(each.map((v) => v?.value ?? (el.open ? UNKNOWN : UNDEFINED))) });
    }
    const texts = looks.map((l) => l.text);
    const text = texts.findLast((t) => t !== undefined);
    if (text !== undefined && looks.some((l) => l.children.length !== one!.children.length || l.children.some((n, i) => n !== one!.children[i]))) {
      // b.textContent = "On" in one branch, b.innerHTML = "<b>Off</b>" in the other: each keeps its own
      return { attrs, text: undefined, children: this.joinedNodes(looks.map((l) => (l.text === undefined ? l.children : [this.textAt(l.text, el.frame), ...l.children]))) };
    }
    return {
      attrs, children: this.joinedNodes(looks.map((l) => l.children)),
      text: text === undefined || texts.every((t) => t === text) ? text : { ...text, value: oneOf(texts.map((t) => t?.value ?? lit(""))) },
    };
  }

  private joinedNodes(lists: readonly (readonly RenderNode[])[]): readonly RenderNode[] {
    const shortest = Math.min(...lists.map((l) => l.length));
    const [one] = lists;
    let start = 0;
    while (start < shortest && lists.every((l) => l[start] === one![start])) start++;
    let end = 0;
    while (end < shortest - start && lists.every((l) => l[l.length - 1 - end] === one![one!.length - 1 - end])) end++;
    const parts = lists.map((l) => l.slice(start, l.length - end));
    const middle: RenderNode[] = [];
    const given = parts.filter((p) => p.length > 0);
    const mark = given.length > 0 ? this.marks.get(given[0]![0]!) : undefined;
    // Each branch added to what the same loop adds
    if (mark !== undefined && given.every((p) => p.length === 1 && this.isMarked(p[0], mark))) middle.push(this.marked(mark, this.joinedNodes(parts.map((p) => (p[0] as Partial<RenderRepeat> | undefined)?.body ?? []))));
    else this.pushBranches(middle, parts);
    return [...one!.slice(0, start), ...middle, ...one!.slice(one!.length - end)];
  }

  /** A text among an element's children. */
  private textAt(text: PropValue, frame: Frame | undefined): RenderElement {
    const { node, file } = text;
    return textNode(text, { file, parent: node.parent, frame, position: (at) => at }, node.getStart(file.file), node.end);
  }

  private isMarked(n: RenderNode | undefined, mark: Mark): boolean {
    const own = n !== undefined ? this.marks.get(n) : undefined;
    return own !== undefined && own.course === mark.course && own.first === mark.first;
  }

  /** The node for what a loop or an `if` adds to an element. */
  private marked(mark: Mark, body: readonly RenderNode[]): RenderNode {
    const node: RenderNode = { kind: mark.course.repeat ? "repeat" : "opt", body };
    this.marks.set(node, mark);
    return node;
  }

  private look(el: Growing): Look { return { children: [...el.children], text: el.text, attrs: new Map(el.attrs) }; }

  private restore(el: Growing, look: Look): void {
    el.children.length = 0;
    for (const n of look.children) el.children.push(n);
    el.text = look.text;
    const attrs = el.attrs as Map<string, PropValue>;
    attrs.clear();
    for (const [name, value] of look.attrs) attrs.set(name, value);
  }

  /** Remember how an element is before it changes, for the branches that run now. */
  private change(el: Growing): void {
    const at = this.born.get(el)?.at;
    if (at === undefined || this.tracing !== undefined) return;
    for (const fork of this.forks) if (at < fork.at && !fork.before.has(el)) fork.before.set(el, this.look(el));
  }

  /** Run code that may not run, or not before what follows it: what it takes off the page is gone only for the rest of itself. */
  private apart<T>(body: () => T): T {
    const before = this.gone;
    const result = body();
    this.gone = before;
    return result;
  }

  /** Take something off the page. */
  private remove(what: RenderDetached | RenderElement): void {
    if (this.tracing === undefined) this.gone = new Set([...this.gone, what]);
  }

  /** An element may be put on the page again. */
  private back(v: Value): void {
    for (const a of alternatives(v)) if (a.k === "el" && this.gone.has(a.el)) this.gone = new Set([...this.gone].filter((g) => g !== a.el));
  }

  /** Whether a condition holds. When the source doesn't say, and a true-or-false state is part of it, what follows is optional. */
  private test(file: TreeFile, node: TsNode, env: Env, out: RenderNode[]): boolean | undefined {
    const before = this.switches;
    const result = truthy(this.eval(file, node, env, out));
    if (result === undefined && this.switches > before) this.optional = true;
    return result;
  }

  /** Mark the elements in `v` as known to code that can't be followed. */
  private escape(v: Value, seen = new Set<Value>()): void {
    if (seen.has(v) || this.scenario !== undefined) return;
    seen.add(v);
    if (v.k === "el") {
      (v.el as Growing).escaped = true;
      this.back(v);
    }
    else if (v.k === "one") for (const a of v.of) this.escape(a, seen);
    else if (v.k === "arr") this.escape(v.item, seen);
    else if (v.k === "obj") for (const p of v.props.values()) this.escape(p.value, seen);
  }

  isFunction(n: TsNode): n is FnNode {
    const K = this.K;
    return n.kind === K.ArrowFunction || n.kind === K.FunctionExpression || n.kind === K.FunctionDeclaration ||
      n.kind === K.MethodDeclaration || n.kind === K.Constructor || n.kind === K.GetAccessor || n.kind === K.SetAccessor;
  }

  /** Whether a function is written as an argument of a call: `div(() => { ... })`. */
  isArgument(fn: TsNode): boolean {
    const p = fn.parent;
    return p !== undefined && p.kind === this.K.CallExpression && (p as CallNode).arguments.includes(fn);
  }

  /**
   * Whether every function around `n` is used in one place: written where it
   * is passed, or named, not exported, and mentioned once. Functions that are
   * also around `beside` don't count.
   */
  usedOnce(file: TreeFile, n: TsNode, beside?: TsNode): boolean {
    for (let fn: TsNode | undefined = n; fn !== undefined; fn = fn.parent) {
      if (!this.isFunction(fn)) continue;
      if (beside !== undefined && this.isWithin(beside, fn)) return true;
      const holder = fn.parent;
      const name = fn.name ?? (holder?.kind === this.K.VariableDeclaration ? (holder as BindingNode).name : undefined);
      if (name === undefined || fn.kind === this.K.MethodDeclaration) continue;
      const word = name.getText(file.file);
      if ((file.source.match(new RegExp(`(?<![\\w$.])${word.replace(/\$/g, "\\$")}(?![\\w$])`, "g")) ?? []).length !== 2) return false;
      if (new RegExp(`export\\s+(?:default\\s+)?(?:async\\s+)?(?:function|const)\\s+${word.replace(/\$/g, "\\$")}(?![\\w$])`).test(file.source)) return false;
    }
    return true;
  }

  // ── Statements ─────────────────────────────────────────────────────────────

  private runBody(fn: Closure, env: Env, out: RenderNode[]): Value {
    this.executed.add(fn.node);
    if (this.tracing !== undefined) this.own.add(fn.node);
    const body = fn.node.body;
    if (body === undefined) return UNKNOWN;
    if (body.kind !== this.K.Block) return this.eval(fn.file, body, env, out);
    const run = (): Completion => this.runStatements(fn.file, (body as BlockNode).statements, env, out);
    // What an async function does after an await comes later than what follows the call
    const done = /^(?:(?:export|default|static|public|private|protected|override)\s+)*async\b/.test(fn.node.getText(fn.file.file)) ? this.apart(run) : run();
    if (done.returns.length === 0) return UNDEFINED;
    return oneOf(done.ends ? done.returns : [...done.returns, UNDEFINED]);
  }

  private runStatements(file: TreeFile, statements: readonly TsNode[], env: Env, out: RenderNode[]): Completion {
    const K = this.K;
    const done: Completion = { returns: [], ends: false, mayEnd: false };
    let into = out;
    const { sure, course } = this;
    const absorb = (inner: Completion): void => {
      done.returns.push(...inner.returns);
      if (inner.ends) done.ends = true;
      else if (inner.mayEnd) {
        // An inner branch may have returned: what follows may not run
        done.mayEnd = true;
        this.sure = false;
        this.course = { repeat: false, branch: false, around: this.course };
        const rest: RenderNode[] = [];
        into.push({ kind: "opt", body: rest });
        into = rest;
      }
    };
    const { gone } = this;
    const finish = (): Completion => {
      this.sure = sure;
      this.course = course;
      if (done.mayEnd) this.gone = gone;
      return done;
    };
    for (let i = 0; i < statements.length; i++) {
      const s = statements[i]!;
      if (s.kind === K.IfStatement) {
        const n = s as IfNode;
        const test = this.test(file, n.expression, env, into);
        const fork = this.fork();
        const branch = (stmt: TsNode | undefined): { nodes: RenderNode[]; done: Completion } => {
          const nodes: RenderNode[] = [];
          const inner = this.branch(fork, (): Completion => (stmt === undefined ? { returns: [], ends: false, mayEnd: false } : this.runStatements(file, [stmt], env, nodes)));
          if (inner.ends) fork.ends[fork.ends.length - 1]!.returned = inner.returns;
          return { nodes, done: inner };
        };
        if (test !== undefined) {
          const taken = test ? n.thenStatement : n.elseStatement;
          if (taken !== undefined) absorb(this.runStatements(file, [taken], env, into));
          if (done.ends) return finish();
          continue;
        }
        const a = branch(n.thenStatement);
        const b = branch(n.elseStatement);
        done.returns.push(...a.done.returns, ...b.done.returns);
        if (a.done.ends !== b.done.ends) {
          // One side returned: the rest of the function belongs to the other
          const other = a.done.ends ? 1 : 0;
          const rest = this.branch(fork, () => this.runStatements(file, statements.slice(i + 1), env, a.done.ends ? b.nodes : a.nodes), other);
          if (rest.ends) fork.ends[other]!.returned = rest.returns;
          this.join(fork);
          this.pushBranches(into, [a.nodes, b.nodes]);
          done.returns.push(...rest.returns);
          done.ends = rest.ends;
          done.mayEnd = true;
          return finish();
        }
        this.join(fork);
        this.pushBranches(into, [a.nodes, b.nodes]);
        absorb({ returns: [], ends: a.done.ends && b.done.ends, mayEnd: a.done.mayEnd || b.done.mayEnd });
      } else if (s.kind === K.Block) {
        absorb(this.runStatements(file, (s as BlockNode).statements, env, into));
      } else if (s.kind === K.ReturnStatement) {
        const value = (s as Partial<ExpressionHolder>).expression;
        done.returns.push(value !== undefined ? this.eval(file, value, env, into) : UNDEFINED);
        done.ends = true;
      } else if (s.kind === K.ThrowStatement || s.kind === K.BreakStatement || s.kind === K.ContinueStatement) {
        if (s.kind === K.ThrowStatement) this.eval(file, (s as ExpressionHolder).expression, env, into);
        done.ends = true;
      } else if (s.kind === K.VariableStatement) {
        this.declare(file, (s as VariablesNode).declarationList, env, into);
      } else if (s.kind === K.SwitchStatement) {
        const n = s as SwitchNode;
        const subject = this.eval(file, n.expression, env, into);
        const { clauses } = n.caseBlock;
        const cases = clauses.map((c) => (c.expression !== undefined ? this.eval(file, c.expression, env, into) : undefined));
        for (const c of cases) if (c !== undefined) this.compares(subject, c);
        if (subject.k === "lit" && cases.every((c) => c === undefined || c.k === "lit")) {
          // Only one case runs, with those it falls through to
          const hit = cases.findIndex((c) => c?.k === "lit" && c.v === subject.v);
          const from = hit !== -1 ? hit : cases.indexOf(undefined);
          if (from !== -1) {
            const inner = this.runStatements(file, clauses.slice(from).flatMap((c) => c.statements), env, into);
            absorb({ returns: inner.returns, ends: inner.returns.length > 0 && inner.ends, mayEnd: inner.mayEnd });
          }
          if (done.ends) return finish();
          continue;
        }
        const branches: RenderNode[][] = [];
        let hasDefault = false;
        const fork = this.fork();
        for (const clause of clauses) {
          if (clause.expression === undefined) hasDefault = true;
          const nodes: RenderNode[] = [];
          const inner = this.branch(fork, () => this.runStatements(file, clause.statements, env, nodes));
          if (inner.ends && inner.returns.length > 0) fork.ends[fork.ends.length - 1]!.returned = inner.returns;
          done.returns.push(...inner.returns);
          if (inner.returns.length > 0) done.mayEnd = true;
          branches.push(nodes);
        }
        if (!hasDefault) {
          branches.push([]);
          this.branch(fork, () => undefined);
        }
        this.join(fork);
        this.pushBranches(into, branches);
      } else if (s.kind === K.TryStatement) {
        const n = s as TryNode;
        absorb(this.apart(() => this.runStatements(file, [n.tryBlock], env, into)));
        if (n.catchClause !== undefined) {
          const nodes: RenderNode[] = [];
          const caught = n.catchClause.block;
          done.returns.push(...this.maybe(() => this.runStatements(file, [caught], env, nodes)).returns);
          this.push(into, { kind: "opt", body: nodes });
          done.ends = false;
        }
        if (n.finallyBlock !== undefined) absorb(this.runStatements(file, [n.finallyBlock], env, into));
      } else if (this.isLoop(s)) {
        const n = s as LoopNode;
        const nodes: RenderNode[] = [];
        if (n.initializer !== undefined) {
          if (n.initializer.kind === K.VariableDeclarationList) {
            const list = n.initializer as ListNode;
            if (n.kind === K.ForStatement) this.declare(file, list, env, into);
            else for (const d of list.declarations) this.bindUnknown(file, d, env);
          } else this.eval(file, n.initializer, env, into);
        }
        let single = false;
        if (n.expression !== undefined) {
          const items = this.eval(file, n.expression, env, into);
          single = n.kind === K.ForOfStatement && items.k === "arr" && items.single === true;
          const list = n.initializer as Partial<ListNode> | undefined;
          const loopVar = n.kind === K.ForOfStatement ? list?.declarations?.[0] : undefined;
          if (loopVar !== undefined && items.k === "arr") this.bind(file, loopVar, items.item, env, into);
        }
        if (n.condition !== undefined) this.eval(file, n.condition, env, nodes);
        const inner = this.maybe(() => this.runStatements(file, [n.statement], env, nodes), true);
        done.returns.push(...inner.returns);
        this.push(into, { kind: "repeat", body: nodes, single });
        if (inner.returns.length > 0) absorb({ returns: [], ends: false, mayEnd: true });
      } else if (this.isFunction(s) || s.kind === K.ClassDeclaration) {
        // Runs only when called
      } else if (s.kind === K.ExpressionStatement || s.kind === K.ExportAssignment) {
        this.eval(file, (s as ExpressionHolder).expression, env, into);
      } else if (s.kind === K.LabeledStatement) {
        absorb(this.runStatements(file, [(s as LoopNode).statement], env, into));
      }
      if (done.ends) return finish();
    }
    return finish();
  }

  private isLoop(n: TsNode): boolean {
    const K = this.K;
    return n.kind === K.ForStatement || n.kind === K.ForInStatement || n.kind === K.ForOfStatement || n.kind === K.WhileStatement || n.kind === K.DoStatement;
  }

  private push(out: RenderNode[], node: RenderNode): void {
    if ((node.kind === "opt" || node.kind === "repeat") && node.body.length === 0) return;
    out.push(node);
  }

  /** `when`: what decides between them, given the one branch that renders something, or undefined when several do. */
  private pushBranches(out: RenderNode[], branches: readonly (readonly RenderNode[])[], when?: (only: number | undefined) => When): void {
    const full = branches.filter((b) => b.length > 0);
    if (full.length === 0) return;
    if (full.length === 1 && branches.length === 2) out.push({ kind: "opt", body: full[0]!, ...(when !== undefined ? { when: when(branches.indexOf(full[0]!)) } : {}) });
    else out.push({ kind: "alt", branches, ...(when !== undefined ? { when: when(undefined) } : {}) });
  }

  // ── Names ──────────────────────────────────────────────────────────────────

  private declare(file: TreeFile, list: ListNode, env: Env, out: RenderNode[]): void {
    const constant = this.isConst(file, list);
    for (const d of list.declarations) {
      const value = d.initializer !== undefined ? this.eval(file, d.initializer, env, out) : UNKNOWN;
      if (constant) this.bind(file, d, value, env, out);
      else this.bindUnknown(file, d, env, value);
    }
  }

  private isConst(file: TreeFile, list: TsNode): boolean {
    return /^(?:const|using|await using)\b/.test(list.getText(file.file));
  }

  /** Bind a declaration's names to `value`, destructuring it. */
  private bind(file: TreeFile, d: BindingNode, value: Value, env: Env, out: RenderNode[]): void {
    const K = this.K;
    const name = d.name;
    if (name === undefined) return;
    let v = value;
    if (d.initializer !== undefined && d.kind !== K.VariableDeclaration) {
      // A default applies when the value is undefined
      const alts = alternatives(v);
      const missing = alts.filter((a) => a.k === "lit" && a.v === undefined).length;
      if (missing > 0) {
        const byDefault = this.eval(file, d.initializer, env, out);
        v = missing === alts.length ? byDefault : oneOf([...alts.filter((a) => !(a.k === "lit" && a.v === undefined)), byDefault]);
      }
    }
    if (name.kind === K.Identifier) {
      env.set(d, this.refine(file, name, v));
      return;
    }
    const taken = new Set<string>();
    for (const el of (name as PatternNode).elements) {
      if (el.name === undefined) continue;
      if (name.kind === K.ObjectBindingPattern) {
        const key = this.propertyKey(file, el.propertyName ?? el.name);
        if (el.dotDotDotToken !== undefined) {
          this.bind(file, el, this.rest(v, taken), env, out);
          continue;
        }
        if (key !== undefined) taken.add(key);
        this.bind(file, el, key === undefined ? UNKNOWN : this.property(v, key), env, out);
      } else {
        const i = (name as PatternNode).elements.indexOf(el);
        this.bind(file, el, el.dotDotDotToken !== undefined ? UNKNOWN : v.k === "arr" ? v.item : v.k === "obj" && v.props.has("length") ? this.property(v, String(i)) : UNKNOWN, env, out);
      }
    }
  }

  /** An object without the keys already destructured from it. */
  private rest(v: Value, taken: ReadonlySet<string>): Value {
    if (v.k !== "obj") return UNKNOWN;
    return { k: "obj", props: new Map([...v.props].filter(([key]) => !taken.has(key))), open: v.open };
  }

  /** What the type says, where the source gave no value. */
  private refine(file: TreeFile, node: TsNode, v: Value): Value {
    if (v.k !== "?" || v.unmounts !== undefined) return v;
    return file.types.get(node) ?? v;
  }

  /** Bind a declaration to what its type says: parameters of a component run on its own, `let`. */
  private bindUnknown(file: TreeFile, d: BindingNode, env: Env, value?: Value): void {
    const name = d.name;
    if (name === undefined) return;
    if (name.kind === this.K.Identifier) {
      // A signal or function held by `let` is still one; other values may change
      const kept = value !== undefined && (value.k === "sig" || value.k === "el") ? value : undefined;
      env.set(d, kept ?? file.types.get(name) ?? UNKNOWN);
      return;
    }
    for (const el of (name as PatternNode).elements) this.bindUnknown(file, el, env);
  }

  /** Names declared directly in a scope, by the node that opens it. */
  private scopeOf(file: TreeFile, node: TsNode): Scope {
    const existing = this.scopes.get(node);
    if (existing !== undefined) return existing;
    const K = this.K;
    const names = new Map<string, TsNode>();
    const add = (d: BindingNode): void => {
      if (d.name === undefined) return;
      if (d.name.kind === K.Identifier) names.set(d.name.getText(file.file), d);
      else if (d.name.kind === K.ObjectBindingPattern || d.name.kind === K.ArrayBindingPattern) for (const el of (d.name as PatternNode).elements) add(el);
    };
    const statement = (s: TsNode): void => {
      if (s.kind === K.VariableStatement) for (const d of (s as VariablesNode).declarationList.declarations) add(d);
      else if (s.kind === K.FunctionDeclaration || s.kind === K.ClassDeclaration) {
        const name = (s as BindingNode).name;
        if (name !== undefined) names.set(name.getText(file.file), s);
      } else if (s.kind === K.ImportDeclaration) {
        const imported = (n: TsNode): void => {
          if (n.kind === K.ImportSpecifier || n.kind === K.NamespaceImport || n.kind === K.ImportClause) {
            const name = (n as BindingNode).name;
            if (name !== undefined) names.set(name.getText(file.file), name);
          }
          n.forEachChild(imported);
        };
        s.forEachChild(imported);
      }
    };
    if (this.isFunction(node)) for (const p of node.parameters) add(p);
    else if (node.kind === K.Block) for (const s of (node as BlockNode).statements) statement(s);
    else if (this.isLoop(node)) {
      const init = (node as LoopNode).initializer;
      if (init?.kind === K.VariableDeclarationList) for (const d of (init as ListNode).declarations) add(d);
    } else if (node.kind === K.CatchClause) {
      const d = (node as TsNode & { readonly variableDeclaration?: BindingNode }).variableDeclaration;
      if (d !== undefined) add(d);
    } else if (node.kind === K.CaseBlock) {
      for (const clause of (node as TsNode & { readonly clauses: readonly ClauseNode[] }).clauses) for (const s of clause.statements) statement(s);
    } else if (node === file.file) node.forEachChild((s) => { statement(s); });
    const scope: Scope = { names };
    this.scopes.set(node, scope);
    return scope;
  }

  /** The declaration an identifier refers to in its file, or undefined for a global. */
  declarationOf(file: TreeFile, id: TsNode): TsNode | undefined {
    const name = id.getText(file.file);
    for (let n = id.parent; n !== undefined; n = n.parent) {
      const found = this.scopeOf(file, n).names.get(name);
      if (found !== undefined) return found;
    }
    return undefined;
  }

  private evalName(file: TreeFile, id: TsNode, env: Env): Value {
    const v = this.readName(file, id, env);
    if (this.tracing !== undefined && isSwitch(v)) this.switches++;
    return v;
  }

  private readName(file: TreeFile, id: TsNode, env: Env): Value {
    const name = id.getText(file.file);
    if (name === "undefined") return UNDEFINED;
    const decl = this.declarationOf(file, id);
    if (decl === undefined) return file.types.get(id) ?? UNKNOWN;
    const local = env.get(decl);
    if (local !== undefined) return local;
    if (this.isFunction(decl)) return { k: "fn", fn: { file, node: decl, env } };
    const imported = file.imports.get(decl);
    if (imported !== undefined) return this.evalRef(imported);
    return this.staticValue(file, decl);
  }

  /** A declaration in any project file, from its position. */
  private evalRef(ref: DeclRef): Value {
    const file = this.files.get(ref.fileName);
    const decl = file?.decls.get(ref.key);
    if (file === undefined || decl === undefined) return UNKNOWN;
    if (this.isFunction(decl)) return { k: "fn", fn: { file, node: decl, env: undefined } };
    return this.staticValue(file, decl);
  }

  /** The value of a `const` outside any running function, or what its type says. */
  private staticValue(file: TreeFile, decl: TsNode): Value {
    const known = this.statics.get(decl);
    if (known !== undefined) return known;
    this.statics.set(decl, UNKNOWN); // a cycle reads as unknown
    const d = decl as BindingNode;
    let value: Value = UNKNOWN;
    if (decl.kind === this.K.VariableDeclaration && d.initializer !== undefined && decl.parent !== undefined && this.isConst(file, decl.parent)) {
      const { frame, tracing, given } = this;
      this.tracing = undefined;
      this.given = undefined;
      value = this.eval(file, d.initializer, new Env(undefined), []);
      this.frame = frame;
      this.tracing = tracing;
      this.given = given;
    }
    if (value.k === "?" && d.name !== undefined) value = this.refine(file, d.name, value);
    this.statics.set(decl, value);
    return value;
  }

  // ── Expressions ────────────────────────────────────────────────────────────

  /** The value of an expression; what it renders is appended to `out`. */
  eval(file: TreeFile, node: TsNode, env: Env, out: RenderNode[]): Value {
    const K = this.K;
    switch (node.kind) {
      case K.StringLiteral:
      case K.NoSubstitutionTemplateLiteral:
        return lit((node as TextNode).text);
      case K.NumericLiteral:
        return lit(Number((node as TextNode).text));
      case K.TrueKeyword: return lit(true);
      case K.FalseKeyword: return lit(false);
      case K.NullKeyword: return lit(null);
      case K.Identifier:
        return this.evalName(file, node, env);
      case K.ParenthesizedExpression:
      case K.AsExpression:
      case K.SatisfiesExpression:
      case K.AwaitExpression:
        return this.eval(file, (node as ExpressionHolder).expression, env, out);
      case K.NonNullExpression: {
        const v = this.eval(file, (node as ExpressionHolder).expression, env, out);
        return oneOf(alternatives(v).filter((a) => !(a.k === "lit" && (a.v === undefined || a.v === null))));
      }
      case K.VoidExpression:
        this.eval(file, (node as ExpressionHolder).expression, env, out);
        return UNDEFINED;
      case K.TemplateExpression: {
        const t = node as TemplateNode;
        let text: string | undefined = t.head.text;
        for (const span of t.templateSpans) {
          const v = this.eval(file, span.expression, env, out);
          text = text !== undefined && v.k === "lit" ? text + String(v.v) + span.literal.text : undefined;
        }
        return text !== undefined ? lit(text) : STRING;
      }
      case K.ArrowFunction:
      case K.FunctionExpression:
        return { k: "fn", fn: { file, node: node as FnNode, env } };
      case K.ObjectLiteralExpression:
        return this.evalObject(file, node as ObjectNode, env, out);
      case K.ArrayLiteralExpression:
        return { k: "arr", single: (node as ArrayNode).elements.length < 2 && !(node as ArrayNode).elements.some((e) => e.kind === K.SpreadElement), item: oneOf((node as ArrayNode).elements.map((e) => {
          if (e.kind !== K.SpreadElement) return this.eval(file, e, env, out);
          const inner = this.eval(file, (e as ExpressionHolder).expression, env, out);
          return inner.k === "arr" ? inner.item : UNKNOWN;
        })) };
      case K.PropertyAccessExpression: {
        const a = node as AccessNode;
        const object = this.eval(file, a.expression, env, out);
        const name = a.name.getText(file.file);
        const v = this.assumed(object, name, file, node) ?? this.refine(file, node, this.property(object, name));
        if (this.tracing !== undefined && object.k !== "event" && object.k !== "dom" && object.k !== "el" && isSwitch(v) && !DOM_STATE.has(name)) this.switches++;
        return v;
      }
      case K.ElementAccessExpression: {
        const a = node as ElementAccessNode;
        const object = this.eval(file, a.expression, env, out);
        const key = this.eval(file, a.argumentExpression, env, out);
        if (object.k === "obj" && (key.k === "str" || key.k === "lit") && key.key === true) {
          // { ArrowUp: up, ArrowDown: down }[e.key]
          for (const name of object.props.keys()) this.tracing?.keys.add(name);
          if (key.k === "str" && !object.open) return oneOf([...[...object.props.values()].map((p) => p.value), UNDEFINED]);
        }
        const v = key.k === "lit" && (typeof key.v === "string" || (typeof key.v === "number" && object.k === "obj")) ? this.property(object, String(key.v)) : object.k === "arr" ? oneOf([object.item, UNDEFINED]) : UNKNOWN;
        return this.refine(file, node, v);
      }
      case K.ConditionalExpression: {
        const c = node as ConditionalNode;
        const test = this.test(file, c.condition, env, out);
        if (test !== undefined) return this.eval(file, test ? c.whenTrue : c.whenFalse, env, out);
        const a: RenderNode[] = [];
        const b: RenderNode[] = [];
        const value = oneOf(this.either([() => this.eval(file, c.whenTrue, env, a), () => this.eval(file, c.whenFalse, env, b)]));
        this.pushBranches(out, [a, b]);
        return value;
      }
      case K.BinaryExpression:
        return this.evalBinary(file, node as BinaryNode, env, out);
      case K.PrefixUnaryExpression:
      case K.PostfixUnaryExpression: {
        const u = node as UnaryNode;
        const v = this.eval(file, u.operand, env, out);
        if (u.operator === K.PlusPlusToken || u.operator === K.MinusMinusToken) this.writes(file, u.operand, undefined, env);
        if (u.operator === K.ExclamationToken) {
          const t = truthy(v);
          return t === undefined ? BOOLEAN : lit(!t);
        }
        if (u.operator === K.MinusToken && v.k === "lit" && typeof v.v === "number") return lit(-v.v);
        return NUMBER;
      }
      case K.CallExpression:
        return this.evalCall(file, node as CallNode, env, out);
      case K.NewExpression: {
        const n = node as NewNode;
        const args = (n.arguments ?? []).map((arg) => this.eval(file, arg, env, out));
        // new Set(["Enter", " "])
        if (args[0]?.k === "arr" && n.expression.getText(file.file) === "Set") return args[0];
        return file.types.get(node) ?? { k: "?", is: "obj" };
      }
      case K.DeleteExpression:
        this.eval(file, (node as ExpressionHolder).expression, env, out);
        this.writes(file, (node as ExpressionHolder).expression, undefined, env);
        return BOOLEAN;
      default: {
        if (this.isFunction(node) || node.kind === K.ClassExpression) return UNKNOWN;
        node.forEachChild((c) => { this.eval(file, c, env, out); });
        return file.types.get(node) ?? UNKNOWN;
      }
    }
  }

  private evalBinary(file: TreeFile, n: BinaryNode, env: Env, out: RenderNode[]): Value {
    const K = this.K;
    const op = n.operatorToken.kind;
    if (op === K.AmpersandAmpersandToken || op === K.BarBarToken || op === K.QuestionQuestionToken) {
      const before = this.switches;
      const left = this.eval(file, n.left, env, out);
      if (this.switches > before && truthy(left) === undefined && op !== K.QuestionQuestionToken) this.optional = true;
      const nullish = (a: Value): boolean => a.k === "lit" && (a.v === undefined || a.v === null);
      const alts = alternatives(left);
      /** The values of the left side that are the result, and whether the right side may run. */
      const keep = op === K.QuestionQuestionToken ? alts.filter((a) => !nullish(a))
        : alts.filter((a) => truthy(a) !== (op === K.AmpersandAmpersandToken));
      const never = op === K.QuestionQuestionToken ? !alts.some((a) => nullish(a) || a.k === "?") : truthy(left) === (op === K.BarBarToken);
      if (never) return left;
      const always = op === K.QuestionQuestionToken ? alts.every(nullish) : truthy(left) === (op === K.AmpersandAmpersandToken);
      const body: RenderNode[] = [];
      const right = always ? this.eval(file, n.right, env, out) : this.either([() => this.eval(file, n.right, env, body), () => UNDEFINED])[0]!;
      if (always) return right;
      this.push(out, { kind: "opt", body });
      return oneOf([...keep, right]);
    }
    if (op === K.EqualsToken) {
      const value = this.eval(file, n.right, env, out);
      if (n.left.kind === K.PropertyAccessExpression || n.left.kind === K.ElementAccessExpression) this.assign(file, n.left, value, n.right, env, out);
      this.writes(file, n.left, value, env, n.right);
      // `saved = el` lets later code change it
      this.escape(value);
      return value;
    }
    if (op >= K.FirstCompoundAssignment && op <= K.LastCompoundAssignment) {
      this.eval(file, n.left, env, out);
      this.eval(file, n.right, env, out);
      this.writes(file, n.left, undefined, env);
      return file.types.get(n) ?? UNKNOWN;
    }
    if (op === K.InstanceOfKeyword) return this.isInstance(this.eval(file, n.left, env, out), n.right.getText(file.file));
    const left = this.eval(file, n.left, env, out);
    const right = this.eval(file, n.right, env, out);
    if (op === K.PlusToken) {
      if (left.k === "lit" && right.k === "lit" && (typeof left.v === "string" || typeof right.v === "string")) return lit(String(left.v) + String(right.v));
      if (left.k === "lit" && right.k === "lit" && typeof left.v === "number" && typeof right.v === "number") return lit(left.v + right.v);
      const stringy = (v: Value): boolean => v.k === "str" || (v.k === "lit" && typeof v.v === "string");
      return stringy(left) || stringy(right) ? STRING : (file.types.get(n) ?? UNKNOWN);
    }
    if (op === K.EqualsEqualsEqualsToken || op === K.ExclamationEqualsEqualsToken || op === K.EqualsEqualsToken || op === K.ExclamationEqualsToken) {
      const equal = this.compares(left, right);
      return equal === undefined ? BOOLEAN : lit(equal === (op === K.EqualsEqualsEqualsToken || op === K.EqualsEqualsToken));
    }
    if (op === K.AsteriskToken && left.k === "lit" && right.k === "lit" && typeof left.v === "number" && typeof right.v === "number") return lit(left.v * right.v);
    if (op === K.CommaToken) return right;
    return file.types.get(n) ?? UNKNOWN;
  }

  /** Whether two values are the same one: undefined when the source doesn't say. */
  private compares(left: Value, right: Value): boolean | undefined {
    for (const [a, b] of [[left, right], [right, left]] as const) {
      if ((a.k !== "str" && a.k !== "lit") || a.key !== true) continue;
      for (const v of alternatives(b)) if (v.k === "lit" && (typeof v.v === "string" || typeof v.v === "number")) this.tracing?.keys.add(keyNamed(v.v));
    }
    const each = alternatives(left).flatMap((a) => alternatives(right).map((b): boolean | undefined => {
      if (a.k === "lit" && b.k === "lit") return a.v === b.v;
      const one = elementOf(a);
      const other = elementOf(b);
      if (one !== undefined && other !== undefined) return one === other;
      if (this.scenario?.target === "page" && ((a.k === "dom" && a.from === "target") || (b.k === "dom" && b.from === "target")) && (one ?? other) !== undefined) return false;
      const [thing, literal] = a.k === "lit" ? [b, a] : [a, b];
      if (literal.k === "lit" && (literal.v === null || literal.v === undefined) && truthy(thing) === true) return false;
      return undefined;
    }));
    return each.every((x) => x === each[0]) ? each[0] : undefined;
  }

  /** `value instanceof HTMLButtonElement`. */
  private isInstance(value: Value, name: string): Value {
    if (value.k === "lit") return lit(false);
    const el = elementOf(value);
    const general = /^(?:HTML)?Element$|^Node$|^EventTarget$/.test(name);
    if (el === undefined) return general && value.k === "dom" && this.scenario !== undefined && (value.at !== undefined || this.scenario.target === "page") ? lit(true) : BOOLEAN;
    const html = el.tag.startsWith("html:");
    if (general) return lit(name !== "HTMLElement" || html);
    if (name === "SVGElement") return lit(!html);
    const kind = /^HTML(\w+)Element$/.exec(name)?.[1]?.toLowerCase();
    if (kind === undefined) return BOOLEAN;
    const tag = el.tag.slice(5);
    const alias = INTERFACE_TAGS[kind];
    return lit(html && (alias !== undefined ? alias.includes(tag) : kind === tag));
  }

  // ── What handlers change ───────────────────────────────────────────────────

  /** `el.prop = value`: change what is known about the element. In a handler, it may have either value. */
  private assign(file: TreeFile, left: TsNode, value: Value, node: TsNode, env: Env, out: RenderNode[]): void {
    const holder = (left as ExpressionHolder).expression;
    const styled = this.memberOf(file, holder, "style", env);
    if (styled !== undefined) return this.open(styled, "style", node, file);
    const object = this.eval(file, holder, env, out);
    const prop = left.kind === this.K.PropertyAccessExpression ? (left as AccessNode).name.getText(file.file) : undefined;
    if (prop !== undefined && CONTENT_PROPS.has(prop) && this.tracing === undefined && this.fill(file, left, prop, object, node, value, env, out)) return;
    if (object.k !== "el" || prop === undefined) { this.escape(object); return; }
    const el = object.el as Growing;
    if (this.tracing !== undefined && this.scenario !== undefined) return;
    if (/^on[a-z]+$/.test(prop)) {
      const sure = this.sure && this.tracing === undefined;
      if (!this.settling && !el.native.some((l) => l.call === left)) el.native.push({ type: lit(prop.slice(2)), handler: value, options: undefined, call: left as CallNode, file, frame: this.frame, sure, late: this.late });
      return;
    }
    if (CONTENT_PROPS.has(prop)) { el.escaped = true; return; }
    if (LIVE_PROPS.has(prop)) return;
    const attrs = el.attrs as Map<string, PropValue>;
    const name = attrName(prop);
    this.change(el);
    const before = attrs.get(name)?.value ?? (el.open ? UNKNOWN : UNDEFINED);
    attrs.set(name, { value: this.isSure(el) ? value : oneOf([before, value]), node, file });
  }

  // ── Elements made without Fia ──────────────────────────────────────────────

  /** Whether what runs now runs every time for an element: always, in the same loop that made it, or in a branch whose {@link Fork} counts the others. */
  private isSure(el: RenderElement): boolean {
    if (this.tracing !== undefined) return false;
    if (this.settling) return false;
    const born = this.born.get(el);
    if (born === undefined) return this.sure;
    let at = this.course;
    while (at !== undefined && at !== born.course && at.branch) at = at.around;
    return at === born.course;
  }

  /** `box` in `box.style` and `box.classList`, when it is an element this run made. */
  private memberOf(file: TreeFile, node: TsNode, name: string, env: Env): Growing | undefined {
    const n = this.unwrap(node);
    if (this.tracing !== undefined || n.kind !== this.K.PropertyAccessExpression || (n as AccessNode).name.getText(file.file) !== name) return undefined;
    const of = this.unwrap((n as AccessNode).expression);
    if (of.kind !== this.K.Identifier) return undefined;
    const v = this.evalName(file, of, env);
    return v.k === "el" && this.born.has(v.el) ? v.el as Growing : undefined;
  }

  /** An attribute gets a value the source doesn't fix. */
  private open(el: Growing, attribute: string, node: TsNode, file: TreeFile): void {
    this.change(el);
    (el.attrs as Map<string, PropValue>).set(attribute, { value: attribute === "style" ? { k: "obj", props: new Map(), open: true } : STRING, node, file });
  }

  /** `document.createElement("img")`: an element that is on no page yet. */
  private create(file: TreeFile, call: CallNode, name: string, args: readonly Value[]): Value | undefined {
    const of = name === "createElementNS" ? args[1] : args[0];
    if (this.tracing !== undefined || of?.k !== "lit" || typeof of.v !== "string") return undefined;
    const svg = name === "createElementNS" && !(args[0]?.k === "lit" && /xhtml/.test(String(args[0].v)));
    if (svg && !(args[0]?.k === "lit" && /svg/.test(String(args[0].v)))) return undefined;
    const el: Growing = {
      kind: "element", tag: `${svg ? "svg" : "html"}:${svg ? of.v : of.v.toLowerCase()}`, call, file, frame: this.frame, attrs: new Map(), open: false, text: undefined, onclick: undefined,
      children: [], native: [], escaped: false, made: "dom", ...(this.gone.size > 0 ? { gone: this.gone } : {}),
    };
    this.visited.add(call);
    this.bear(el);
    this.loose.add(el);
    return { k: "el", el };
  }

  private bear(el: RenderElement, among?: RenderNode[]): void { this.born.set(el, { at: ++this.clock, course: this.course, among }); }

  /** Take an element from where it is, to put it somewhere else; false when it may be somewhere else already. */
  private take(el: RenderElement): boolean {
    if (this.loose.delete(el)) {
      for (const fork of this.forks) fork.taken.add(el);
      return true;
    }
    const born = this.born.get(el);
    const at = born?.among?.indexOf(el) ?? -1;
    if (at === -1 || born!.course !== this.course || !this.isSure(el)) return false;
    born!.among!.splice(at, 1);
    this.back({ k: "el", el });
    return true;
  }

  /** What a value puts on the page when it is appended; undefined for an element that is there already. */
  private nodesOf(v: Value, node: TsNode, call: TsNode, file: TreeFile): RenderNode[] | undefined {
    switch (v.k) {
      case "el": return this.take(v.el) ? [v.el] : undefined;
      case "lit": case "str": case "num":
        return v.k === "lit" && (v.v === undefined || v.v === null || v.v === "") ? [] : [this.textAt({ value: v, node, file }, this.frame)];
      case "one": {
        const each = v.of.map((a) => this.nodesOf(a, node, call, file));
        return each.some((n) => n === undefined) ? undefined : [{ kind: "alt", branches: each.map((n) => n!) }];
      }
      case "arr": {
        const body = this.nodesOf(v.item, node, call, file);
        return body === undefined || body.length === 0 ? body : [{ kind: "repeat", body, ...(v.single === true ? { single: true } : {}) }];
      }
      default: return [{ kind: "opaque", call: call as CallNode, file, frame: this.frame, why: "external" }];
    }
  }

  /** Put nodes in an element, as often as the code that does it runs for each time the element is made. */
  private give(el: Growing, nodes: readonly RenderNode[], first = false): void {
    if (nodes.length === 0) return;
    this.change(el);
    for (const n of nodes) if (n.kind === "element") this.holder.set(n, el);
    const list = this.added(el.children, this.path(el), nodes, first);
    el.children.length = 0;
    for (const n of list) el.children.push(n);
  }

  /** The loops and the `if`s that what runs now is in, and `el` isn't: from the outermost. */
  private path(el: RenderElement): readonly Course[] {
    const until = this.born.get(el)?.course;
    const path: Course[] = [];
    for (let at = this.course; at !== undefined && at !== until; at = at.around) if (!at.branch) path.unshift(at);
    return path;
  }

  /** `list` with nodes added at one end: what one loop adds stays together, since it does all of it each time. */
  private added(list: readonly RenderNode[], path: readonly Course[], nodes: readonly RenderNode[], first: boolean): readonly RenderNode[] {
    const [course, ...rest] = path;
    if (course === undefined) return first ? [...nodes, ...list] : [...list, ...nodes];
    const mark: Mark = { course, first };
    const at = first ? list[0] : list[list.length - 1];
    const joins = this.isMarked(at, mark);
    const node = this.marked(mark, this.added(joins ? (at as RenderRepeat).body : [], rest, nodes, first));
    const others = !joins ? list : first ? list.slice(1) : list.slice(0, -1);
    return first ? [node, ...others] : [...others, node];
  }

  /** Empty an element. Whether that certainly happens: otherwise, what is in it may still be. */
  private empty(el: Growing): boolean {
    this.change(el);
    const sure = this.isSure(el);
    const list = sure ? [] : this.emptied(el.children, this.path(el));
    el.children.length = 0;
    for (const n of list) el.children.push(n);
    if (sure) el.text = undefined;
    else if (el.text !== undefined) el.text = { ...el.text, value: oneOf([el.text.value, lit("")]) };
    if (sure) for (const name of ["innerhtml", "textcontent", "innertext"]) (el.attrs as Map<string, PropValue>).delete(name);
    return sure;
  }

  /** `list` when it may be empty, with what the loop that runs now adds still apart from the rest. */
  private emptied(list: readonly RenderNode[], [course]: readonly Course[]): readonly RenderNode[] {
    const out: RenderNode[] = [];
    let rest: RenderNode[] = [];
    const flush = (): void => {
      this.push(out, { kind: "opt", body: rest });
      rest = [];
    };
    for (const n of list) {
      const mark = this.marks.get(n);
      if (mark !== undefined && mark.course === course && mark.course.repeat) {
        flush();
        out.push(this.marked(mark, [{ kind: "opt", body: (n as RenderRepeat).body }]));
      } else rest.push(n);
    }
    flush();
    return out;
  }

  /** The one element of this run a value is. */
  private ownElement(v: Value | undefined): Growing | undefined { return v?.k === "el" && this.born.has(v.el) ? v.el as Growing : undefined; }

  /** What nodes get when nothing here says where on the page they go. */
  private somewhere(nodes: readonly RenderNode[], call: TsNode, file: TreeFile, out: RenderNode[]): void {
    const body = nodes.filter((n) => n.kind !== "opaque" && !(n.kind === "element" && (n.made === "text" || FOR_HEAD.has(n.tag))));
    if (body.length > 0) out.push({ kind: "detached", call: call as CallNode, file, via: "later", frame: this.frame, body });
  }

  /** `box.append(image, " and text")`. Whether all of it is known now. */
  private insert(file: TreeFile, call: CallNode, name: string, receiver: Value | undefined, args: readonly Value[], out: RenderNode[]): boolean {
    const into = BESIDE.has(name) ? undefined : this.ownElement(receiver);
    const given = name === "appendChild" || name === "insertBefore" || name === "replaceChild" ? args.slice(0, 1) : name === "insertAdjacentElement" ? args.slice(1) : args;
    // Fia's elements are on the page where they were created
    if (into === undefined && !given.some((v) => this.hasLoose(v))) return false;
    let whole = true;
    const nodes = given.flatMap((v, i): RenderNode[] => {
      const found = this.nodesOf(v, call.arguments[name === "insertAdjacentElement" ? i + 1 : i] ?? call, call, file);
      if (found !== undefined) return [...found];
      whole = false;
      this.escape(v);
      return [];
    });
    if (into === undefined) {
      if (!/\bhead\b/.test((this.unwrap(call.expression) as Partial<ExpressionHolder>).expression?.getText(file.file) ?? "")) this.somewhere(nodes, call, file, out);
      if (receiver?.k === "el") (receiver.el as Growing).escaped = true;
      return true;
    }
    if (name === "replaceChildren") this.empty(into);
    this.give(into, nodes, name === "prepend");
    if (!whole) into.escaped = true;
    return true;
  }
  private hasLoose(v: Value): boolean { return v.k === "el" ? this.loose.has(v.el) : v.k === "one" ? v.of.some((a) => this.hasLoose(a)) : v.k === "arr" && this.hasLoose(v.item); }

  /** `box.innerHTML = "<p>…</p>"`, `box.textContent = name`. Whether it is done. */
  private fill(file: TreeFile, left: TsNode, prop: string, object: Value, node: TsNode, value: Value, env: Env, out: RenderNode[]): boolean {
    if (prop === "nodeValue") return false;
    const el = this.ownElement(object);
    if (prop === "innerHTML" || prop === "outerHTML") {
      this.visited.add(left);
      const nodes = this.markup(file, node, env);
      if (el === undefined || prop === "outerHTML") { this.somewhere(nodes, left, file, out); return false; }
      this.empty(el);
      this.give(el, nodes);
      return true;
    }
    if (el === undefined || prop === "outerText") return false;
    if (value.k === "?" || value.k === "sig") return false;
    if (this.empty(el)) el.text = { value, node, file };
    else this.give(el, this.nodesOf(value, node, left, file) ?? []);
    return true;
  }

  /** A `<template>` nothing puts on the page itself: what is in it goes there as a copy. */
  private templates(out: RenderNode[]): void {
    for (const el of this.loose) if (el.tag === "html:template") this.somewhere(el.children, el.call, el.file, out);
  }

  /** The elements in a string of HTML. */
  private markup(file: TreeFile, node: TsNode, env: Env, depth = 0): readonly RenderNode[] {
    const K = this.K;
    const holes: MarkupHole[] = [];
    const parts: { readonly from: number; readonly text: string; readonly node: TsNode; readonly exact: number | undefined }[] = [];
    let text = "";
    const add = (said: string, at: TsNode, exact: number | undefined): void => {
      if (said === "") return;
      parts.push({ from: text.length, text: said, node: at, exact });
      text += said;
    };
    /** Where the text of a literal starts in the file, when it is written there as it is. */
    const written = (n: TsNode, said: string): number | undefined => {
      const at = file.source.indexOf(said, n.getStart(file.file));
      return at !== -1 && at <= n.getStart(file.file) + 1 ? at : undefined;
    };
    const hole = (value: Value, at: TsNode, content?: readonly RenderNode[]): void => {
      if (holes.length >= MAX_HOLES) return;
      add(holeAt(holes.length), at, undefined);
      const read = oneOf(alternatives(value).flatMap((a) => (a.k === "bool" ? [lit("true"), lit("false")] : a.k === "lit" && typeof a.v === "string" && a.v.includes("&") ? lit(decode(a.v)) : a)));
      holes.push({ value: read, node: at, ...(content !== undefined ? { content } : {}) });
    };
    const isMarkup = (nodes: readonly RenderNode[]): boolean => nodes.some((n) => n.kind !== "element" || n.made !== "text");
    const read = (m: TsNode, deep: number): void => {
      const n = this.unwrap(m);
      switch (n.kind) {
        case K.StringLiteral:
        case K.NoSubstitutionTemplateLiteral: {
          const said = (n as TextNode).text;
          return add(said, n, written(n, said));
        }
        case K.TemplateExpression: {
          const t = n as TemplateNode;
          add(t.head.text, n, written(t.head, t.head.text));
          for (const s of t.templateSpans) {
            read(s.expression, deep + 1);
            add(s.literal.text, n, written(s.literal, s.literal.text));
          }
          return;
        }
        case K.BinaryExpression:
          if ((n as BinaryNode).operatorToken.kind !== K.PlusToken) break;
          read((n as BinaryNode).left, deep + 1);
          read((n as BinaryNode).right, deep + 1);
          return;
        case K.ConditionalExpression: {
          const c = n as ConditionalNode;
          const test = truthy(this.eval(file, c.condition, env, []));
          if (test !== undefined) return read(test ? c.whenTrue : c.whenFalse, deep + 1);
          const branches = [c.whenTrue, c.whenFalse].map((b) => this.maybe(() => this.markup(file, b, env, depth + 1)));
          return hole(this.eval(file, n, env, []), n, branches.some(isMarkup) || !branches.flat().some((b) => this.unread.has(b)) ? [{ kind: "alt", branches }] : undefined);
        }
        case K.Identifier: {
          const decl = deep < 24 ? this.declarationOf(file, n) as BindingNode | undefined : undefined;
          if (decl?.kind === K.VariableDeclaration && decl.initializer !== undefined && decl.parent !== undefined && this.isConst(file, decl.parent) && decl.name?.kind === K.Identifier) return read(decl.initializer, deep + 1);
          break;
        }
        case K.CallExpression: {
          const found = depth < 8 ? this.markupOfCall(file, n as CallNode, env, depth) : undefined;
          if (found !== undefined && isMarkup(found)) return hole(STRING, n, found);
          break;
        }
      }
      const v = this.eval(file, n, env, []);
      if (v.k === "lit") add(v.v === undefined ? "undefined" : String(v.v), n, undefined);
      else hole(v, n);
    };
    read(node, 0);
    // box.innerHTML = render(text)
    const [only] = holes;
    if (text === holeAt(0) && only !== undefined && only.content === undefined && alternatives(only.value).some((a) => a.k !== "num" && (a.k !== "lit" || String(a.v).includes("<")))) {
      if (depth === 0) return [{ kind: "opaque", call: new MarkupSpot("innerHTML", node.getStart(file.file), node.end, node), file, frame: this.frame, why: "external" }];
      const said = this.textAt({ value: only.value, node: only.node, file }, this.frame);
      this.unread.add(said);
      return [said];
    }
    const position = (offset: number): number => {
      const part = parts.findLast((p) => p.from <= offset) ?? parts[0];
      if (part === undefined) return node.getStart(file.file);
      const inside = offset - part.from;
      return part.exact !== undefined ? part.exact + Math.min(inside, part.text.length) : inside > 0 ? part.node.end : part.node.getStart(file.file);
    };
    return buildMarkup(parseMarkup(text), { K, file, parent: node, frame: this.frame, holes, position });
  }

  /** The markup a call gives: `rows.map((r) => `<li>…</li>`).join("")`, or a function of the project that returns some. */
  private markupOfCall(file: TreeFile, call: CallNode, env: Env, depth: number): readonly RenderNode[] | undefined {
    const K = this.K;
    const callee = this.unwrap(call.expression);
    const returned = (fn: Closure, inner: Env): TsNode | undefined => {
      const { body } = fn.node;
      if (body === undefined || body.kind !== K.Block) return body;
      const { statements } = body as BlockNode;
      const last = statements[statements.length - 1];
      if (last?.kind !== K.ReturnStatement || statements.slice(0, -1).some((s) => s.kind !== K.VariableStatement)) return undefined;
      for (const s of statements.slice(0, -1)) this.declare(fn.file, (s as VariablesNode).declarationList, inner, []);
      return (last as Partial<ExpressionHolder>).expression;
    };
    const run = (fn: Closure, args: readonly Value[]): readonly RenderNode[] | undefined => {
      const inner = new Env(fn.env);
      fn.node.parameters.forEach((p, i) => { this.bind(fn.file, p, i < args.length ? args[i]! : UNKNOWN, inner, []); });
      const result = returned(fn, inner);
      return result === undefined ? undefined : this.markup(fn.file, result, inner, depth + 1);
    };
    if (callee.kind === K.PropertyAccessExpression && (callee as AccessNode).name.getText(file.file) === "join") {
      const list = this.unwrap((callee as AccessNode).expression);
      if (list.kind !== K.CallExpression) return undefined;
      const map = list as CallNode;
      const method = this.unwrap(map.expression);
      const [first] = map.arguments;
      if (method.kind !== K.PropertyAccessExpression || (method as AccessNode).name.getText(file.file) !== "map" || first === undefined) return undefined;
      const from = this.eval(file, (method as AccessNode).expression, env, []);
      const items = from.k === "sig" ? from.of : from;
      const fn = this.eval(file, first, env, []);
      if (fn.k !== "fn") return undefined;
      const body = this.maybe(() => run(fn.fn, [items.k === "arr" ? items.item : UNKNOWN, NUMBER]), true);
      return body === undefined || body.length === 0 ? body : [{ kind: "repeat", body, ...(items.k === "arr" && items.single === true ? { single: true } : {}) }];
    }
    if (file.fia.has(call) || file.libOf.has(call) || file.helperOf.has(call)) return undefined;
    const target = callee.kind === K.Identifier ? this.eval(file, callee, env, []) : UNKNOWN;
    const ref = file.targets.get(call);
    const fn = target.k === "fn" ? target : ref !== undefined ? this.evalRef(ref) : undefined;
    if (fn?.k !== "fn" || this.isRunning(fn.fn.node, this.frame)) return undefined;
    const args = call.arguments.map((a) => this.eval(file, a, env, []));
    const { frame } = this;
    this.frame = { call, file, fn: fn.fn.node, fnFile: fn.fn.file, name: callee.getText(file.file), direct: true, parent: frame };
    const found = run(fn.fn, args);
    this.frame = frame;
    return found;
  }

  /** Whether a name is a variable of the handler being run, made by it. */
  private isOwn(file: TreeFile, id: TsNode): boolean {
    let decl = this.declarationOf(file, id);
    if (decl === undefined) return false;
    let fn: TsNode | undefined = decl;
    while (fn !== undefined && !this.isFunction(fn)) fn = fn.parent;
    if (fn === undefined || !this.own.has(fn)) return false;
    while (decl !== undefined && (decl.kind === this.K.BindingElement || decl.kind === this.K.ObjectBindingPattern || decl.kind === this.K.ArrayBindingPattern)) decl = decl.parent;
    return decl?.kind === this.K.VariableDeclaration;
  }

  /** The name an access starts with: `a` in `a.b().c[0]`. */
  private rootOf(n: TsNode): TsNode {
    const K = this.K;
    let cur = this.unwrap(n);
    while (cur.kind === K.PropertyAccessExpression || cur.kind === K.ElementAccessExpression || cur.kind === K.CallExpression) cur = this.unwrap((cur as ExpressionHolder).expression);
    return cur;
  }

  private act(kind: Act["kind"], node: TsNode, file: TreeFile, target: Origin, on: Value | undefined, prop: string, value: Value | undefined, from?: TsNode): void {
    if (this.tracing === undefined) return;
    if (kind === "write" && this.given !== undefined && value !== undefined && this.sure && !this.optional && target.key !== "" && target.key === this.given.state.key) this.given.value = value;
    const made = value?.k === "str" ? value.made : undefined;
    const source = made !== undefined ? this.origin(made.file, made.node, made.frame).key : from !== undefined && from.kind !== this.K.SpreadElement ? this.origin(file, from, this.frame).key : undefined;
    this.tracing.acts.push({ kind, key: target.key, on, prop, value, source, node, file, fromCaller: target.fromCaller, optional: this.optional, sure: this.sure, ...(this.waiting !== undefined ? { after: this.waiting } : {}) });
  }

  /** Note a call of a function that is declared, but not shown: `declare function save(): void`. */
  private declared(fn: Closure, node: TsNode, file: TreeFile, value: Value | undefined, from: TsNode | undefined): void {
    this.act("call", node, file, { key: `declared ${fn.file.file.fileName}:${declKey(fn.file.file, fn.node)}`, fromCaller: false }, undefined, "", value, from);
  }

  /** Note that a handler changes `target`. */
  private writes(file: TreeFile, target: TsNode, value: Value | undefined, env: Env, from?: TsNode): void {
    if (this.tracing === undefined) return;
    const K = this.K;
    const n = this.unwrap(target);
    if (n.kind === K.ArrayLiteralExpression) {
      for (const e of (n as ArrayNode).elements) this.writes(file, e, undefined, env);
      return;
    }
    if (n.kind === K.Identifier) {
      if (!this.isOwn(file, n)) this.act("write", n, file, this.origin(file, n, this.frame), undefined, "", value, from);
      return;
    }
    if (n.kind !== K.PropertyAccessExpression && n.kind !== K.ElementAccessExpression) return;
    const root = this.rootOf(n);
    const start = root.kind === K.Identifier ? this.readName(file, root, env) : UNKNOWN;
    const parent = (n as ExpressionHolder).expression;
    if (root.kind === K.Identifier && this.isOwn(file, root) && this.isFresh(root, file)) return;
    const tracing = this.tracing;
    this.tracing = undefined;
    const on = this.eval(file, parent, env, []);
    this.tracing = tracing;
    if (start.k === "event" && on.k !== "dom") return; // e.dataTransfer.effectAllowed
    const prop = n.kind === K.PropertyAccessExpression ? (n as AccessNode).name.getText(file.file) : "[]";
    if (/\.style$/.test(parent.getText(file.file)) || ((on.k === "dom" || on.k === "el") && (prop === "className" || prop === "style"))) { this.act("look", n, file, this.origin(file, parent, this.frame), on, prop, value); return; }
    this.act("write", n, file, n.kind === K.PropertyAccessExpression ? this.origin(file, n, this.frame) : this.origin(file, parent, this.frame), on, prop, value, from);
  }

  /** Whether a variable holds something its own function made: `const next = []`. */
  private isFresh(id: TsNode, file: TreeFile): boolean {
    const K = this.K;
    const init = (this.declarationOf(file, id) as BindingNode | undefined)?.initializer;
    const n = init !== undefined ? this.unwrap(init) : undefined;
    return n !== undefined && (n.kind === K.ArrayLiteralExpression || n.kind === K.ObjectLiteralExpression || n.kind === K.NewExpression);
  }

  /** Note what a method of the JavaScript or DOM library changes, and follow the callbacks it runs later. */
  private libraryAct(file: TreeFile, call: CallNode, name: string, receiver: Value | undefined, args: readonly Value[], env: Env): void {
    const tracing = this.tracing;
    if (tracing === undefined) return;
    const K = this.K;
    if (name === "addEventListener") {
      const [type, handler] = args;
      if (type?.k === "lit" && typeof type.v === "string" && handler !== undefined) tracing.listens.push({ type: type.v, handlers: alternatives(handler).flatMap((a) => (a.k === "fn" ? [a.fn] : [])) });
      return;
    }
    if (name === "removeEventListener") return;
    const callee = this.unwrap(call.expression);
    const object = callee.kind === K.PropertyAccessExpression ? (callee as AccessNode).expression : undefined;
    const said = object?.getText(file.file) ?? "";
    if (/\.(?:classList|style)$/.test(said)) {
      if (!/^(?:contains|item|getPropertyValue)$/.test(name)) this.act("look", call, file, this.origin(file, object!, this.frame), receiver, name, undefined);
      return;
    }
    const root = object !== undefined ? this.rootOf(object) : undefined;
    const ours = root?.kind === K.Identifier && ((this.readName(file, root, env).k === "event" && receiver?.k !== "dom") || (this.isOwn(file, root) && this.isFresh(root, file)));
    if (name === "focus" || name === "blur" || name === "select") {
      this.act("focus", call, file, { key: "", fromCaller: false }, receiver, name, undefined);
    } else if (LIBRARY_ACTS.has(name) && !ours && !/^(?:console|Math|JSON|Object|Number|performance)$/.test(said)) {
      const at = object !== undefined ? this.origin(file, object, this.frame) : { key: "", fromCaller: false };
      this.act("call", call, file, { key: `${at.key}.${name}`, fromCaller: at.fromCaller }, receiver, name, args[0], call.arguments[0]);
    }
    if (ITERATING.has(name)) return;
    const { waiting } = this;
    this.waiting = this.timerOf(file, call, name, args) ?? waiting;
    for (const a of args) if (a.k === "fn") this.callback(a, [], call, file, []);
    this.waiting = waiting;
  }

  /** The timer a call starts, if it is one. */
  private timerOf(file: TreeFile, call: CallNode, name: string, args: readonly Value[]): Timer | undefined {
    if (name !== "setTimeout" && name !== "setInterval") return undefined;
    const [handler, delay] = args;
    return {
      name, call, file, frame: this.frame, sure: this.sure && !this.optional, handlers: handler !== undefined ? alternatives(handler).flatMap((a) => (a.k === "fn" ? [a.fn] : [])) : [],
      delay: delay === undefined ? 0 : delay.k === "lit" && typeof delay.v === "number" ? delay.v : undefined,
    };
  }

  private propertyKey(file: TreeFile, name: TsNode): string | undefined {
    const K = this.K;
    if (name.kind === K.Identifier) return name.getText(file.file);
    if (name.kind === K.StringLiteral || name.kind === K.NumericLiteral || name.kind === K.NoSubstitutionTemplateLiteral) return (name as TextNode).text;
    return undefined;
  }

  private evalObject(file: TreeFile, node: ObjectNode, env: Env, out: RenderNode[]): Value {
    const K = this.K;
    const props = new Map<string, PropValue>();
    let open = false;
    for (const p of node.properties) {
      if (p.kind === K.SpreadAssignment) {
        const spread = p.expression !== undefined ? this.eval(file, p.expression, env, out) : UNKNOWN;
        const alts = alternatives(spread).map((a) => (a.k === "lit" ? { k: "obj" as const, props: new Map<string, PropValue>(), open: false } : a));
        const known = alts.filter((a) => a.k === "obj");
        if (known.length < alts.length) {
          // It may replace anything written before it
          open = true;
          for (const [key, prior] of props) props.set(key, { ...prior, value: oneOf([prior.value, UNKNOWN]) });
        }
        const keys = new Set(known.flatMap((a) => [...a.props.keys()]));
        for (const key of keys) {
          const each = alts.map((a) => (a.k === "obj" ? a.props.get(key) : undefined));
          const first = each.find((x) => x !== undefined)!;
          const absent = props.get(key)?.value ?? UNDEFINED;
          props.set(key, { ...first, value: oneOf(each.map((x) => x?.value ?? absent)) });
        }
        if (known.some((a) => a.open)) open = true;
        continue;
      }
      const key = p.name !== undefined ? this.propertyKey(file, p.name) : undefined;
      if (key === undefined) {
        open = true;
        if (p.initializer !== undefined) this.eval(file, p.initializer, env, out);
        continue;
      }
      const value = p.kind === K.PropertyAssignment && p.initializer !== undefined ? this.eval(file, p.initializer, env, out)
        : p.kind === K.ShorthandPropertyAssignment ? this.evalName(file, p.name!, env)
        : p.kind === K.MethodDeclaration ? { k: "fn" as const, fn: { file, node: p as TsNode as FnNode, env } }
        : UNKNOWN;
      props.set(key, { value: value.k === "?" && p.initializer !== undefined ? this.refine(file, p.initializer, value) : value, node: p, file });
    }
    return { k: "obj", props, open };
  }

  /** `object.key`. */
  property(object: Value, key: string): Value {
    switch (object.k) {
      case "obj": {
        const p = object.props.get(key);
        return p?.value ?? (object.open ? UNKNOWN : UNDEFINED);
      }
      case "sig":
        if (key === "value" && this.tracing !== undefined && isSwitch(object)) this.switches++;
        return key === "value" ? object.of : UNKNOWN;
      case "lit": return key === "length" && typeof object.v === "string" ? lit(object.v.length) : UNKNOWN;
      case "dom": return this.domProperty(object, key);
      case "event":
        if (key === "target" || key === "srcElement") {
          if (this.tracing !== undefined) this.tracing.target = true;
          const at = this.scenario?.target;
          return { k: "dom", from: "target", selector: undefined, ...(at !== undefined && at !== "page" ? { at } : {}) };
        }
        if (key === "currentTarget") return { k: "dom", from: "currentTarget", selector: undefined, ...(this.scenario?.current !== undefined ? { at: this.scenario.current } : {}) };
        if (this.tracing !== undefined && COORDINATES.test(key)) this.tracing.coordinates = true;
        if (this.scenario !== undefined) {
          const { key: pressed, type } = this.scenario;
          if (key === "type") return lit(type);
          if (key === "key") return pressed !== undefined ? { k: "lit", v: pressed, key: true } : { k: "str", key: true };
          if (key === "code") return pressed !== undefined ? { k: "lit", v: codeOf(pressed), key: true } : { k: "str", key: true };
          if (key === "keyCode" || key === "which") return pressed !== undefined ? { k: "lit", v: KEY_CODES[pressed] ?? pressed.toUpperCase().charCodeAt(0), key: true } : { k: "str", key: true };
          if (/^(?:ctrl|meta|alt)Key$/.test(key)) return pressed !== undefined ? lit(false) : BOOLEAN;
          if (/^(?:repeat|isComposing|defaultPrevented)$/.test(key) && pressed !== undefined) return lit(false);
          if (key === "button") return lit(0);
          if ((key === "touches" || key === "targetTouches") && this.scenario.touches !== undefined) return this.scenario.touches;
        }
        if (key === "relatedTarget") return oneOf([{ k: "dom", from: "related", selector: undefined }, lit(null)]);
        return UNKNOWN;
      case "one": {
        const present = object.of.filter((o) => !(o.k === "lit" && (o.v === undefined || o.v === null)));
        const read = present.map((o) => this.property(o, key));
        return read.some((v) => v.k === "?") ? UNKNOWN : oneOf(present.length < object.of.length ? [...read, UNDEFINED] : read);
      }
      default: return UNKNOWN;
    }
  }

  /** A property of an element found from the event. */
  private domProperty(object: Extract<Value, { k: "dom" }>, key: string): Value {
    const page = this.scenario?.target === "page" && object.from === "target";
    if (key === "classList") return { ...object, list: true };
    if (key === "isContentEditable" && (page || object.at?.el.attrs.has("contenteditable") === false)) return lit(false);
    const at = object.at;
    if (page) return key === "tagName" || key === "nodeName" ? lit("BODY") : key === "localName" ? lit("body") : UNKNOWN;
    if (at === undefined) return UNKNOWN;
    const tag = at.el.tag.slice(at.el.tag.indexOf(":") + 1);
    if (key === "tagName" || key === "nodeName") return lit(at.el.tag.startsWith("html:") ? tag.toUpperCase() : tag);
    if (key === "localName") return lit(tag);
    if (key === "parentElement" || key === "parentNode") {
      const [parent] = at.ancestors;
      return parent !== undefined ? { ...object, from: "closest", at: { el: parent, ancestors: at.ancestors.slice(1) } } : UNKNOWN;
    }
    if (key === "form") {
      const i = at.ancestors.findIndex((a) => a.tag === "html:form");
      return i >= 0 ? { ...object, from: "closest", at: { el: at.ancestors[i]!, ancestors: at.ancestors.slice(i + 1) } } : UNKNOWN;
    }
    if (this.tracing !== undefined && object.from === "target" && key !== "className") this.tracing.raw = true;
    const open = at.el.open || at.el.escaped;
    if (key === "dataset") {
      const props = new Map([...at.el.attrs].filter(([n]) => n.startsWith("data-")).map(([n, p]) => [n.slice(5).replace(/-(\w)/g, (_, c: string) => c.toUpperCase()), { ...p, value: this.attribute(at.el, n) }] as const));
      return { k: "obj", props, open };
    }
    if (key !== "id" && key !== "className" && key !== "type" && key !== "name") return UNKNOWN;
    return at.el.attrs.has(attrName(key)) ? this.attribute(at.el, attrName(key)) : open ? STRING : lit("");
  }

  /** What reading an attribute gives. One the source doesn't fix keeps where it was written. */
  private attribute(el: RenderElement, name: string): Value {
    const p = el.attrs.get(name)!;
    const v = p.value.k === "sig" ? p.value.of : p.value;
    return v.k === "lit" || v.k === "arr" || v.k === "obj" ? v : { k: "str", made: { node: p.node, file: p.file, frame: el.frame } };
  }

  // ── Calls ──────────────────────────────────────────────────────────────────

  /** Run a function with `args`, appending what it renders to `out`. */
  private run(fn: Closure, args: readonly Value[], out: RenderNode[]): Value {
    const env = new Env(fn.env);
    fn.node.parameters.forEach((p, i) => {
      if (p.dotDotDotToken !== undefined) this.bind(fn.file, p, { k: "arr", item: oneOf(args.slice(i)) }, env, out);
      else this.bind(fn.file, p, args[i] ?? UNDEFINED, env, out);
    });
    return this.runBody(fn, env, out);
  }

  /** Run a callback Fia or a library calls: no component boundary, since it is written in place. */
  private callback(v: Value | undefined, args: readonly Value[], call: CallNode, file: TreeFile, out: RenderNode[]): Value {
    if (v === undefined) return UNDEFINED;
    if (v.k === "fn") {
      const name = this.isWithin(v.fn.node, call) ? undefined : v.fn.node.name?.getText(v.fn.file.file) ?? this.nameOf(v.fn);
      return this.apart(() => this.guarded(v.fn, args, call, file, out, name));
    }
    if (v.k === "one") {
      const branches: RenderNode[][] = [];
      const values = v.of.map((a) => { const b: RenderNode[] = []; branches.push(b); return this.callback(a.k === "lit" ? undefined : a, args, call, file, b); });
      this.pushBranches(out, branches);
      return oneOf(values);
    }
    if (v.k === "?") out.push({ kind: "opaque", call, file, frame: this.frame, why: "param" });
    return UNKNOWN;
  }

  private nameOf(fn: Closure): string {
    const d = fn.node.parent as BindingNode | undefined;
    return d?.name !== undefined && d.kind === this.K.VariableDeclaration ? d.name.getText(fn.file.file) : "children";
  }

  isWithin(node: TsNode, ancestor: TsNode): boolean {
    for (let n: TsNode | undefined = node; n !== undefined; n = n.parent) if (n === ancestor) return true;
    return false;
  }

  /** Run `fn` unless it is already running or the budget is spent. With a name, it is a component call. */
  private guarded(fn: Closure, args: readonly Value[], call: CallNode, file: TreeFile, out: RenderNode[], name: string | undefined, direct = false): Value {
    if (fn.node.body === undefined) this.declared(fn, call, file, args[0], direct ? call.arguments[0] : undefined);
    if (name !== undefined && this.isRunning(fn.node, this.frame)) {
      const again: RenderNode[] = [];
      const value = this.runAgain(fn, args, call, file, again, name, direct);
      const node: RenderOpaque = { kind: "opaque", call, file, frame: this.frame, why: "recursion", ...(onlyRecursion(again) ? {} : { again }) };
      this.selfCalls.set(node, { fn, args, call, file, name, direct });
      out.push(node);
      return value;
    }
    if (this.budget <= 0 || this.depth >= MAX_DEPTH) {
      out.push({ kind: "opaque", call, file, frame: this.frame, why: "budget" });
      return UNKNOWN;
    }
    const frame = this.frame;
    if (name !== undefined) this.frame = { call, file, fn: fn.node, fnFile: fn.file, name, direct, parent: frame };
    this.depth++;
    const start = out.length;
    const value = this.run(fn, args, out);
    if (name !== undefined && out.length > start && this.silent({ fn, args, call, file, name, direct }, out.slice(start))) out.length = start;
    this.depth--;
    this.frame = frame;
    return value;
  }

  /**
   * Whether a function that just ran, and rendered `nodes`, renders nothing:
   * there is nothing but calls to functions that were already running, and
   * those render nothing either with the arguments they get. Another argument
   * may take another branch, so each call is followed until its arguments
   * repeat. When that takes too long, it may render something.
   */
  private silent(ran: SelfCall, nodes: readonly RenderNode[]): boolean {
    if (this.settling || this.tracing !== undefined) return false;
    const cut: RenderNode[] = [];
    if (!this.selfCallsIn(nodes, cut)) return false;
    const { frame, budget, sure, gone } = this;
    const outer = frame?.parent;
    const visited = new Set(this.visited);
    const executed = new Set(this.executed);
    const todo = cut.map((n) => this.selfCalls.get(n)!);
    const done = [ran];
    let result = true;
    this.settling = true;
    this.sure = false;
    this.budget = Math.min(budget, MAX_SILENT_NODES);
    for (const next of todo) {
      if (done.some((d) => this.sameCall(d, next))) continue;
      // A function that still runs further out settles it when it ends
      if (this.isRunning(next.fn.node, outer)) { result = false; break; }
      const body: RenderNode[] = [];
      const more: RenderNode[] = [];
      if (done.length <= MAX_SILENT) {
        this.frame = { call: next.call, file: next.file, fn: next.fn.node, fnFile: next.fn.file, name: next.name, direct: next.direct, parent: outer };
        this.run(next.fn, next.args, body);
      }
      if (done.length > MAX_SILENT || !this.selfCallsIn(body, more)) {
        for (const n of cut) this.selfCalls.delete(n);
        result = false;
        break;
      }
      done.push(next);
      for (const n of more) todo.push(this.selfCalls.get(n)!);
    }
    this.settling = false;
    this.sure = sure;
    this.gone = gone;
    this.budget = budget;
    this.frame = frame;
    this.visited.clear();
    for (const v of visited) this.visited.add(v);
    this.executed.clear();
    for (const v of executed) this.executed.add(v);
    return result;
  }

  /** Whether `nodes` hold nothing but calls to running functions that may render nothing; adds them to `found`. */
  private selfCallsIn(nodes: readonly RenderNode[], found: RenderNode[]): boolean {
    return nodes.every((n) => {
      if (n.kind === "opaque") return n.again === undefined && this.selfCalls.has(n) && found.push(n) > 0;
      return n.kind === "alt" ? n.branches.every((b) => this.selfCallsIn(b, found)) : n.kind !== "element" && this.selfCallsIn(n.body, found);
    });
  }

  /** Whether two calls run the same function with the same arguments. */
  private sameCall(a: SelfCall, b: SelfCall): boolean {
    if (!this.sameClosure(a.fn, b.fn)) return false;
    for (let i = 0; i < Math.max(a.args.length, b.args.length); i++) if (!this.same(a.args[i] ?? UNDEFINED, b.args[i] ?? UNDEFINED)) return false;
    return true;
  }

  /** Whether two values are certainly the same to the code that gets them. */
  private same(a: Value, b: Value): boolean {
    if (a === b) return true;
    switch (a.k) {
      case "lit": return b.k === "lit" && Object.is(a.v, b.v);
      case "str": case "num": case "bool": return a.k === b.k;
      case "fn": return b.k === "fn" && this.sameClosure(a.fn, b.fn);
      case "obj": return b.k === "obj" && a.open === b.open && a.props.size === b.props.size && [...a.props].every(([key, p]) => { const q = b.props.get(key); return q !== undefined && this.same(p.value, q.value); });
      case "arr": return b.k === "arr" && a.single === b.single && this.same(a.item, b.item);
      case "sig": return b.k === "sig" && a.writable === b.writable && this.same(a.of, b.of);
      case "el": return b.k === "el" && a.el === b.el;
      case "host": return b.k === "host" && a.name === b.name;
      case "one": return b.k === "one" && a.of.length === b.of.length && a.of.every((v, i) => this.same(v, b.of[i]!));
      case "?": return b.k === "?" && a.is === b.is && a.unmounts === b.unmounts;
      default: return false;
    }
  }

  /** Whether two values are the same function, and the variables around it hold the same. A name gives a function the scope it is used in, so the scopes themselves may differ. */
  private sameClosure(a: Closure, b: Closure): boolean {
    if (a.node !== b.node) return false;
    if (a.env === b.env) return true;
    const around = (fn: Closure): Map<TsNode, Value> => {
      const seen = new Map<TsNode, Value>();
      for (let env = fn.env; env !== undefined; env = env.parent) for (const [decl, value] of env.own()) if (!seen.has(decl) && this.isAround(decl, fn.node)) seen.set(decl, value);
      return seen;
    };
    const [x, y] = [around(a), around(b)];
    return x.size === y.size && [...x].every(([decl, value]) => y.get(decl) === value);
  }

  /** Whether `decl` belongs to a function around `fn`. */
  private isAround(decl: TsNode, fn: FnNode): boolean {
    let owner = decl.parent;
    while (owner !== undefined && !this.isFunction(owner)) owner = owner.parent;
    return owner !== fn && (owner === undefined || this.isWithin(fn, owner));
  }

  private isRunning(fn: FnNode, frame: Frame | undefined): boolean {
    for (let f = frame; f !== undefined; f = f.parent) if (f.fn === fn) return true;
    return false;
  }

  /**
   * Run a component its own timer calls: that call starts after rendering, so
   * what it creates has no parent even when the first call's elements had one.
   * One that calls itself while it renders stays cut off.
   */
  private runAgain(fn: Closure, args: readonly Value[], call: CallNode, file: TreeFile, out: RenderNode[], name: string, direct: boolean): Value {
    const { timer, frame } = this;
    if (timer === undefined || this.repeating || this.budget <= 0 || this.depth >= MAX_DEPTH) return UNKNOWN;
    for (let f = frame; f !== undefined && f !== timer.frame; f = f.parent) if (f.fn === fn.node) return UNKNOWN;
    this.repeating = true;
    this.frame = { call, file, fn: fn.node, fnFile: fn.file, name, direct, parent: frame };
    this.depth++;
    const value = this.run(fn, args, out);
    this.depth--;
    this.frame = frame;
    this.repeating = false;
    return value;
  }

  /** The element a `mount()` renders into, equal for the same one; undefined when the source doesn't say which it is. */
  private mountTarget(file: TreeFile, call: CallNode, value: Value | undefined): string | RenderElement | undefined {
    const K = this.K;
    const [, arg] = call.arguments;
    if (arg === undefined) return "body";
    if (value?.k === "el") return value.el;
    if (value?.k === "lit") return value.v === undefined ? "body" : typeof value.v === "string" ? `selector ${value.v}` : undefined;
    const n = this.unwrap(arg);
    if (n.kind === K.PropertyAccessExpression) return n.getText(file.file) === "document.body" ? "body" : undefined;
    if (n.kind !== K.Identifier) return undefined;
    // `let` may hold another element by now
    const list = this.declarationOf(file, n)?.parent;
    return list?.kind === K.VariableDeclarationList && !this.isConst(file, list) ? undefined : `element ${this.origin(file, n, this.frame).key}`;
  }

  /** The selector for the element of the page an expression finds: `document.getElementById("app")!`, or a constant that holds it. */
  private selectorOf(file: TreeFile, node: TsNode, depth = 0): string | undefined {
    const K = this.K;
    const n = this.unwrap(node);
    if (n.kind === K.BinaryExpression) {
      // getElementById("app") ?? document.body
      const { left, operatorToken: { kind } } = n as BinaryNode;
      return kind === K.QuestionQuestionToken || kind === K.BarBarToken ? this.selectorOf(file, left, depth) : undefined;
    }
    if (n.kind === K.PropertyAccessExpression) return n.getText(file.file) === "document.body" ? "body" : undefined;
    if (n.kind === K.Identifier) {
      const decl = this.declarationOf(file, n) as BindingNode | undefined;
      return depth < 8 && decl?.kind === K.VariableDeclaration && decl.initializer !== undefined && decl.parent !== undefined && this.isConst(file, decl.parent) ? this.selectorOf(file, decl.initializer, depth + 1) : undefined;
    }
    if (n.kind !== K.CallExpression) return undefined;
    const call = n as CallNode;
    const callee = this.unwrap(call.expression);
    const [first] = call.arguments;
    if (callee.kind !== K.PropertyAccessExpression || (callee as AccessNode).expression.getText(file.file) !== "document" || first === undefined) return undefined;
    const said = this.unwrap(first);
    if (said.kind !== K.StringLiteral && said.kind !== K.NoSubstitutionTemplateLiteral) return undefined;
    const name = (callee as AccessNode).name.getText(file.file);
    return name === "querySelector" ? (said as TextNode).text : name === "getElementById" ? `#${(said as TextNode).text}` : undefined;
  }

  private evalCall(file: TreeFile, call: CallNode, env: Env, out: RenderNode[]): Value {
    const K = this.K;
    this.budget--;
    const kind = file.fia.get(call);
    const args = (): Value[] => call.arguments.map((a) => {
      if (a.kind === K.SpreadElement) {
        const spread = this.eval(file, (a as ExpressionHolder).expression, env, out);
        // list.append(...rows)
        if (file.libOf.has(call)) this.escape(spread);
        return UNKNOWN;
      }
      return this.refine(file, a, this.eval(file, a, env, out));
    });

    if (this.tracing !== undefined && (kind === "element" || kind === "control" || kind === "mount")) this.act("call", call, file, { key: `render ${declKey(file.file, call)}`, fromCaller: false }, undefined, "", undefined);
    if (kind === "element" || kind === "headOnly" || kind === "shared" || kind === "document") return this.element(file, call, args(), out);
    if (kind === "control") return this.control(file, call, args(), out);
    if (kind === "mount") {
      const [component, into] = args();
      const body: RenderNode[] = [];
      const target = this.mountTarget(file, call, into);
      const selector = target === "body" ? "body" : into?.k === "lit" && typeof into.v === "string" ? into.v : call.arguments[1] !== undefined ? this.selectorOf(file, call.arguments[1]) : undefined;
      const mounted: RenderDetached = { kind: "detached", call, file, via: "mount", frame: this.frame, body, ...(target !== undefined ? { target } : {}), ...(selector !== undefined ? { selector } : {}) };
      this.back(this.callback(component, [], call, file, body));
      out.push(mounted);
      return { k: "?", unmounts: mounted };
    }
    if (kind === "signal") return this.signal(file, call, args());
    if (kind === "effect") return this.later(file, call, args(), out);

    const helper = file.helperOf.get(call);
    if (helper !== undefined) {
      const values = args();
      if (helper === "Mut") return values[0] ?? UNKNOWN;
      if (INLINE.has(helper)) {
        const fn = values.find((v) => v.k === "fn" || v.k === "one") ?? values.find((v) => v.k === "?");
        return this.refine(file, call, this.callback(fn, helper === "root" ? [{ k: "?", is: "fn" }] : [], call, file, out));
      }
      return file.types.get(call) ?? UNKNOWN;
    }

    const callee = this.unwrap(call.expression);
    const receiver = callee.kind === K.PropertyAccessExpression ? this.eval(file, (callee as AccessNode).expression, env, out) : undefined;
    const lib = file.libOf.get(call);
    if (lib !== undefined) return this.library(file, call, lib, receiver, args(), out, env);
    if (receiver?.k === "sig" && (callee as AccessNode).name.getText(file.file) === "peek") return this.assumed(receiver, "value", file, (callee as AccessNode).expression) ?? receiver.of;
    const target = receiver !== undefined ? this.property(receiver, (callee as AccessNode).name.getText(file.file)) : this.eval(file, callee, env, out);
    if (target.k === "host") {
      const before = this.late;
      this.late = true;
      const v = this.later(file, call, args(), out);
      this.late = before;
      return v;
    }
    if (target.k === "?" && target.unmounts !== undefined) this.remove(target.unmounts);
    // Calling a signal reads it
    if (target.k === "sig") {
      if (call.arguments.length === 0) return this.assumed(target, "value", file, callee) ?? target.of;
      const [value] = args();
      this.act("write", call, file, this.origin(file, callee, this.frame), target, "value", value, call.arguments[0]);
      return UNDEFINED;
    }

    const name = callee.getText(file.file);
    const values = args();
    const optional = call.questionDotToken !== undefined || text(callee, file).includes("?.");
    const fns = alternatives(target).filter((v) => v.k === "fn");
    if (fns.length > 0) {
      const alts = alternatives(target);
      if (alts.length === 1) return this.refine(file, call, this.guarded(fns[0]!.fn, values, call, file, out, name, true));
      const branches: RenderNode[][] = [];
      const results: Value[] = [];
      for (const a of alts) {
        const branch: RenderNode[] = [];
        if (a.k === "fn") results.push(this.apart(() => this.guarded(a.fn, values, call, file, branch, name, true)));
        else if (a.k === "?") {
          branch.push({ kind: "opaque", call, file, frame: this.frame, why: "param" });
          this.act("call", call, file, this.origin(file, callee, this.frame), a, "", values[0], call.arguments[0]);
        }
        branches.push(branch);
      }
      this.pushBranches(out, branches);
      return oneOf(results);
    }
    if (optional && target.k === "lit") return UNDEFINED;
    const ref = file.targets.get(call);
    const declared = ref !== undefined ? this.evalRef(ref) : undefined;
    if (declared?.k === "fn") return this.refine(file, call, this.guarded(declared.fn, values, call, file, out, name, true));
    const result = file.types.get(call) ?? UNKNOWN;
    for (const v of values) this.escape(v);
    if (this.tracing !== undefined) {
      if (values.some((v) => alternatives(v).some((a) => a.k === "event"))) {
        this.step(call, file, { does: "lost" });
        this.tracing.lost = true;
      }
      if (values.some((v) => v.k === "dom" && v.from === "target")) this.tracing.raw = true;
      this.act("call", call, file, this.origin(file, callee, this.frame), target, "", values[0], call.arguments[0]);
    }
    // Something the project doesn't show ran. It rendered only if it returns nothing or a node
    const mayRender = alternatives(result).some((r) => (r.k === "lit" && r.v === undefined) || (r.k === "?" && r.is !== "fn"));
    if (mayRender) this.push(out, { kind: "opaque", call, file, frame: this.frame, why: this.isParameter(file, callee) ? "param" : "external" });
    return result;
  }

  private unwrap(n: TsNode): TsNode {
    const K = this.K;
    let cur = n;
    while (cur.kind === K.ParenthesizedExpression || cur.kind === K.NonNullExpression || cur.kind === K.AsExpression) cur = (cur as ExpressionHolder).expression;
    return cur;
  }

  // ── Where values come from ─────────────────────────────────────────────────

  private readonly frameKeys = new WeakMap<Frame, number>();
  private frameCount = 0;

  private frameKey(frame: Frame | undefined): number {
    if (frame === undefined) return 0;
    let key = this.frameKeys.get(frame);
    if (key === undefined) this.frameKeys.set(frame, (key = ++this.frameCount));
    return key;
  }

  /** The component call, from `frame` outwards, whose function `node` is written in. */
  frameAround(file: TreeFile, node: TsNode, frame: Frame | undefined): Frame | undefined {
    for (let f = frame; f !== undefined; f = f.parent) if (f.fnFile === file && this.isWithin(node, f.fn)) return f;
    return undefined;
  }

  /**
   * What an expression is made of, so two of them can be compared: text it
   * fixes as written, and for each other part a token that is equal only for
   * the same variable, parameter or call, in the same run of the component.
   * Parameters are followed to the arguments of the call. A signal and its
   * value have the same token.
   */
  origin(file: TreeFile, node: TsNode, frame: Frame | undefined, depth = 0): Origin {
    const K = this.K;
    const n = this.unwrap(node);
    const at = this.frameAround(file, n, frame);
    const token = (fromCaller = false): Origin => ({ key: `\u0001${file.file.fileName}:${declKey(file.file, n)}@${this.frameKey(at)}\u0002`, fromCaller });
    if (depth > 24) return token();
    const go = (m: TsNode, f: TreeFile = file, fr: Frame | undefined = at ?? frame): Origin => this.origin(f, m, fr, depth + 1);
    const join = (parts: readonly Origin[]): Origin => ({ key: parts.map((p) => p.key).join(""), fromCaller: parts.some((p) => p.fromCaller) });
    const plain = (key: string): Origin => ({ key, fromCaller: false });
    /** Any part of `m` that depends on the caller. */
    const depends = (m: TsNode): boolean => {
      let found = false;
      const visit = (c: TsNode): void => {
        if (found || this.isFunction(c) && c !== m) return;
        if (c.kind === K.Identifier && this.isReference(c)) found = go(c).fromCaller;
        else c.forEachChild(visit);
      };
      visit(m);
      return found;
    };
    switch (n.kind) {
      case K.StringLiteral:
      case K.NoSubstitutionTemplateLiteral:
      case K.NumericLiteral:
        return plain((n as TextNode).text);
      case K.TemplateExpression: {
        const t = n as TemplateNode;
        return join([plain(t.head.text), ...t.templateSpans.flatMap((s) => [go(s.expression), plain(s.literal.text)])]);
      }
      case K.BinaryExpression: {
        const b = n as BinaryNode;
        if (b.operatorToken.kind === K.PlusToken) return join([go(b.left), go(b.right)]);
        break;
      }
      case K.ObjectLiteralExpression: {
        const props = new Map<string, () => Origin>();
        for (const p of (n as ObjectNode).properties) {
          const key = p.name !== undefined ? this.propertyKey(file, p.name) : undefined;
          if (p.kind === K.SpreadAssignment || key === undefined) props.clear();
          else props.set(key, () => go(p));
        }
        return { ...token(depends(n)), props };
      }
      case K.PropertyAssignment: {
        const init = (n as BindingNode).initializer;
        return init !== undefined ? go(init) : token();
      }
      case K.ShorthandPropertyAssignment: return this.originOfName(file, (n as BindingNode).name!, at ?? frame, depth + 1);
      case K.PropertyAccessExpression: {
        const a = n as AccessNode;
        const name = a.name.getText(file.file);
        if (name === "value") return go(a.expression);
        return this.originOfProperty(go(a.expression), name);
      }
      case K.CallExpression: {
        const c = n as CallNode;
        const kind = file.fia.get(c);
        const helper = file.helperOf.get(c);
        const [first] = c.arguments;
        if (kind === "signal" && first !== undefined && this.isFunction(first) && first.body !== undefined && first.body.kind !== K.Block) return go(first.body);
        if (helper === "Mut") break;
        if (kind === undefined && helper === undefined && c.arguments.length === 0 && file.targets.get(c) === undefined && file.libOf.get(c) === undefined && c.expression.kind === K.Identifier) {
          // Calling a signal reads it
          const callee = go(c.expression);
          if (file.types.get(c.expression)?.k === "sig") return callee;
        }
        break;
      }
      case K.Identifier: return this.originOfName(file, n, at ?? frame, depth + 1);
    }
    return token(depends(n));
  }

  /** Whether an identifier names a value, rather than a property. */
  private isReference(id: TsNode): boolean {
    const p = id.parent;
    if (p?.kind === this.K.PropertyAccessExpression) return (p as AccessNode).name !== id;
    if (p?.kind === this.K.PropertyAssignment) return (p as BindingNode).name !== id;
    return true;
  }

  private originOfProperty(object: Origin, name: string): Origin {
    const found = object.props?.get(name);
    return found?.() ?? { key: `${object.key.slice(0, -1)}.${name}\u0002`, fromCaller: object.fromCaller };
  }

  private originOfName(file: TreeFile, id: TsNode, frame: Frame | undefined, depth: number): Origin {
    const K = this.K;
    const decl = this.declarationOf(file, id);
    if (decl === undefined) return { key: `\u0001${id.getText(file.file)}\u0002`, fromCaller: false };
    const at = this.frameAround(file, decl, frame);
    const token = (fromCaller = false): Origin => ({ key: `\u0001${file.file.fileName}:${declKey(file.file, decl)}@${this.frameKey(at)}\u0002`, fromCaller });
    if (depth > 24) return token();
    const imported = file.imports.get(decl);
    if (imported !== undefined) return { key: `\u0001${imported.fileName}:${imported.key}@0\u0002`, fromCaller: false };
    if (decl.kind === K.VariableDeclaration) {
      const d = decl as BindingNode;
      if (d.initializer === undefined || decl.parent === undefined || !this.isConst(file, decl.parent)) return token();
      const from = this.origin(file, d.initializer, at ?? frame, depth + 1);
      // What a call gives may differ each time, but the name always means the same one
      return from.key.startsWith("\u0001") && from.key.indexOf("\u0002") === from.key.length - 1 && this.unwrap(d.initializer).kind === K.CallExpression && file.fia.get(this.unwrap(d.initializer) as CallNode) !== "signal" ? { ...token(from.fromCaller), ...(from.props !== undefined ? { props: from.props } : {}) } : from;
    }
    // A parameter, or a name destructured from one
    const path: string[] = [];
    let d: TsNode | undefined = decl;
    while (d !== undefined && d.kind !== K.Parameter) {
      if (d.kind === K.BindingElement) {
        const el = d as BindingNode;
        const key = el.dotDotDotToken !== undefined || d.parent?.kind === K.ArrayBindingPattern ? undefined : this.propertyKey(file, el.propertyName ?? el.name!);
        if (key === undefined) return token(true);
        path.unshift(key);
      } else if (d.kind === K.VariableDeclaration) {
        const init = (d as BindingNode).initializer;
        if (init === undefined) return token();
        return path.reduce((o, key) => this.originOfProperty(o, key), this.origin(file, init, at ?? frame, depth + 1));
      }
      d = d.parent;
    }
    if (d === undefined) return token();
    const fn = d.parent as FnNode | undefined;
    if (fn === undefined || !this.isFunction(fn)) return token();
    const caller = at !== undefined && at.fn === fn ? at : undefined;
    if (caller === undefined || !caller.direct) {
      // A component run by itself; or a callback, which depends on what its call is given
      if (caller === undefined && !this.isArgument(fn)) return token(true);
      const call = caller?.call ?? (fn.parent as CallNode);
      const others = call.arguments.filter((a) => !this.isWithin(fn, a));
      // An item is the same one in every list of the same items: tabs, and their panels
      const list = d === fn.parameters[0] ? this.listOf(caller?.file ?? file, call) : undefined;
      if (list !== undefined) {
        const of = this.origin(caller?.file ?? file, list, caller?.parent ?? frame, depth + 1);
        return path.reduce((o, key) => this.originOfProperty(o, key), { key: `\u0001item of ${of.key.replace(/[\u0001\u0002]/g, "|")}\u0002`, fromCaller: of.fromCaller });
      }
      return token(others.some((a) => this.origin(caller?.file ?? file, a, caller?.parent ?? frame, depth + 1).fromCaller));
    }
    const arg = caller.call.arguments[fn.parameters.indexOf(d as BindingNode)];
    if (arg === undefined || arg.kind === K.SpreadElement) return token();
    return path.reduce((o, key) => this.originOfProperty(o, key), this.origin(caller.file, arg, caller.parent, depth + 1));
  }

  /** What `Each(list, item => ...)` or `list.map(item => ...)` goes through. */
  private listOf(file: TreeFile, call: CallNode): TsNode | undefined {
    const K = this.K;
    const { expression } = call;
    let list: TsNode | undefined;
    if (file.fia.get(call) === "control" && expression.getText(file.file).split(".").pop() === "Each") list = call.arguments[0];
    else if (expression.kind === K.PropertyAccessExpression && /^(?:map|forEach|flatMap)$/.test((expression as AccessNode).name.getText(file.file)) && file.libOf.get(call) !== undefined) list = (expression as AccessNode).expression;
    // Each(() => items, ...)
    while (list !== undefined && this.isFunction(list) && list.body !== undefined && list.body.kind !== K.Block) list = list.body;
    return list !== undefined && this.isFunction(list) ? undefined : list;
  }

  /** Whether a callee is a parameter of its function, or a property of one. */
  private isParameter(file: TreeFile, callee: TsNode): boolean {
    const K = this.K;
    let root = callee;
    while (root.kind === K.PropertyAccessExpression || root.kind === K.NonNullExpression) root = (root as ExpressionHolder).expression;
    if (root.kind !== K.Identifier) return false;
    let d = this.declarationOf(file, root);
    while (d !== undefined && (d.kind === K.BindingElement || d.kind === K.ObjectBindingPattern || d.kind === K.ArrayBindingPattern)) d = d.parent;
    return d?.kind === K.Parameter;
  }

  private signal(file: TreeFile, call: CallNode, args: readonly Value[]): Value {
    const typed = file.types.get(call);
    const [first] = args;
    if (first?.k === "fn") {
      // A computed: run it for its value; it renders nothing
      const of = this.guarded(first.fn, [], call, file, [], undefined);
      return { k: "sig", of: of.k === "?" && typed?.k === "sig" ? typed.of : of, writable: false, by: { fn: first.fn, call } };
    }
    // A signal is its own value, even when others have its type
    if (typed?.k === "sig") return typed.writable || first === undefined ? { ...typed } : { ...typed, of: first };
    if (typed?.k === "?") return { ...typed };
    return typed ?? UNKNOWN;
  }

  private step(call: CallNode, file: TreeFile, step: Omit<HandlerStep, "call" | "file" | "sure">): void {
    this.tracing?.steps.push({ ...step, call, file, sure: this.sure });
  }

  /** A callback that runs after rendering: an effect's, or `onMount`'s. What it creates isn't in the element around it. */
  private later(file: TreeFile, call: CallNode, args: readonly Value[], out: RenderNode[]): Value {
    const body: RenderNode[] = [];
    this.callback(args[0]?.k === "fn" ? args[0] : undefined, [], call, file, body);
    if (body.length > 0) out.push({ kind: "detached", call, file, via: "later", frame: this.frame, body });
    return file.types.get(call) ?? UNKNOWN;
  }

  /** The callbacks of a timer or a promise: they run after rendering, so what they create has no parent. */
  private deferred(file: TreeFile, call: CallNode, name: string, args: readonly Value[], out: RenderNode[]): void {
    const count = DEFERRING.get(name) ?? 0;
    const passed = name === "setTimeout" || name === "setInterval" ? args.slice(2) : name === "requestAnimationFrame" ? [NUMBER] : name === "then" || name === "catch" ? [UNKNOWN] : [];
    const started = this.settling ? undefined : this.timerOf(file, call, name, args);
    if (started !== undefined) this.timers.push(started);
    const body: RenderNode[] = [];
    const { late, timer } = this;
    this.late = true;
    this.timer = { frame: this.frame };
    for (const fn of args.slice(0, count)) {
      const value = this.maybe(() => this.callback(fn, passed, call, file, body));
      // load().then(() => div()) hands its element on, to code that may place it
      if (!this.isDiscarded(file, call)) this.escape(value);
    }
    this.late = late;
    this.timer = timer;
    if (body.length > 0) out.push({ kind: "detached", call, file, via: "deferred", frame: this.frame, body });
  }

  /** Whether nothing gets what a call returns: it is a statement, also when awaited or followed by `.catch()` or `.finally()`. */
  private isDiscarded(file: TreeFile, call: CallNode): boolean {
    const K = this.K;
    for (let n: TsNode = call, p = n.parent; p !== undefined; n = p, p = n.parent) {
      if (p.kind === K.ExpressionStatement) return true;
      if (p.kind === K.PropertyAccessExpression ? !/^(?:catch|finally)$/.test((p as AccessNode).name.getText(file.file))
        : p.kind === K.CallExpression ? (p as CallNode).expression !== n
        : p.kind !== K.AwaitExpression && p.kind !== K.VoidExpression && p.kind !== K.ParenthesizedExpression) return false;
    }
    return false;
  }

  /** A method of the JavaScript or DOM library: it renders only through a callback it calls at once, or once rendering has ended. */
  private library(file: TreeFile, call: CallNode, name: string, receiver: Value | undefined, args: readonly Value[], out: RenderNode[], env: Env): Value {
    this.libraryAct(file, call, name, receiver, args, env);
    if (name === "addEventListener" && this.tracing === undefined && args[1] !== undefined && file.globalListeners.some((g) => g.call === call)) {
      const [type, handler] = args;
      if (type?.k === "lit" && typeof type.v === "string" && !this.settling) this.pageListeners.push({ type: type.v, handlers: alternatives(handler).flatMap((a) => (a.k === "fn" ? [a.fn] : [])), frame: this.frame });
    }
    const known = this.libraryValue(name, receiver, args) ?? (name === "createElement" || name === "createElementNS" ? this.create(file, call, name, args) : name === "createTextNode" ? args[0] : undefined);
    if (known !== undefined) return known;
    if (this.tracing === undefined) {
      const callee = this.unwrap(call.expression);
      const holder = callee.kind === this.K.PropertyAccessExpression ? (callee as AccessNode).expression : undefined;
      const classes = holder !== undefined ? this.memberOf(file, holder, "classList", env) : undefined;
      if (classes !== undefined) this.classes(classes, name, args, file, call);
      const styled = holder !== undefined ? this.memberOf(file, holder, "style", env) : undefined;
      if (styled !== undefined) this.open(styled, "style", call, file);
      if ((INSERTS.has(name) || BESIDE.has(name)) && this.insert(file, call, name, receiver, args, out)) return name === "appendChild" || name === "insertBefore" ? args[0]! : UNDEFINED;
      if (PARSES.has(name)) {
        this.visited.add(call);
        const html = call.arguments[name === "insertAdjacentHTML" ? 1 : 0];
        const where = name === "insertAdjacentHTML" ? args[0]?.k === "lit" ? String(args[0].v).toLowerCase() : "" : "set";
        const nodes = html !== undefined ? this.markup(file, html, env) : [];
        const el = this.ownElement(receiver);
        if (el === undefined || !(where === "set" || where === "beforeend" || where === "afterbegin")) this.somewhere(nodes, call, file, out);
        else {
          if (where === "set") this.empty(el);
          this.give(el, nodes, where === "afterbegin");
          return UNDEFINED;
        }
      }
    }
    for (const on of receiver !== undefined ? alternatives(receiver) : []) {
      if (on.k === "el") {
        const el = on.el as Growing;
        const [type, handler, options] = args;
        if (this.scenario !== undefined) continue; // what it changes, it changed before
        if (name === "addEventListener" && type !== undefined && handler !== undefined) {
          // One a handler adds is there only later, and once however often this runs
          if (this.settling || (this.tracing !== undefined && el.native.some((l) => l.call === call))) continue;
          el.native.push({ type, handler, options, call, file, frame: this.frame, sure: this.sure && this.tracing === undefined && receiver?.k === "el", late: this.late });
        }
        else if ((name === "setAttribute" || name === "removeAttribute" || name === "toggleAttribute") && receiver?.k === "el" && this.tracing === undefined && type?.k === "lit" && typeof type.v === "string" && !type.v.startsWith("on") && (name !== "setAttribute" || handler !== undefined)) {
          const attrs = el.attrs as Map<string, PropValue>;
          const attribute = type.v.toLowerCase();
          this.change(el);
          const sure = this.isSure(el);
          const before = attrs.get(attribute)?.value ?? (el.open ? UNKNOWN : UNDEFINED);
          const value = name === "setAttribute" ? handler! : name === "removeAttribute" ? UNDEFINED : handler === undefined ? BOOLEAN : handler.k === "lit" ? lit(handler.v ? "" : undefined) : oneOf([lit(""), UNDEFINED]);
          if (name === "removeAttribute" && !el.open && (sure || !attrs.has(attribute))) attrs.delete(attribute);
          else attrs.set(attribute, { value: sure ? value : oneOf([before, value]), node: name === "setAttribute" ? call.arguments[1]! : call, file });
        } else if (CHANGES.has(name)) {
          el.escaped = true;
          if (name === "remove" && receiver?.k === "el") this.remove(el);
        }
      } else if (on.k === "event" && EVENT_STEPS.has(name)) this.step(call, file, { does: name as "preventDefault" });
      else if (on.k === "dom" && (name === "closest" || name === "matches")) {
        const selector = args[0]?.k === "lit" && typeof args[0].v === "string" ? args[0].v : undefined;
        this.step(call, file, { does: "ask", method: name, on: on.from, selector });
        if (this.scenario?.target === "page" && on.from === "target") return name === "matches" ? lit(false) : lit(null);
        if (on.at !== undefined && selector !== undefined && this.scenario !== undefined) {
          const hit = this.scenario.ask(on.at, name, selector);
          if (typeof hit === "object") {
            this.tracing?.found.push(hit.el);
            return { k: "dom", from: "closest", selector, at: hit };
          }
          if (hit !== undefined) return name === "matches" ? lit(hit) : lit(null);
        }
        return name === "matches" ? BOOLEAN : oneOf([{ k: "dom", from: "closest", selector }, lit(null)]);
      }
    }
    if (name !== "addEventListener") for (const a of args) this.escape(a);
    if (DEFERRING.has(name) && this.tracing === undefined) this.deferred(file, call, name, args, out);
    if (ITERATING.has(name)) {
      const fn = args.find((a) => a.k === "fn");
      if (fn !== undefined) {
        const body: RenderNode[] = [];
        const from = name === "from" ? args[0] : receiver;
        const list = from?.k === "sig" ? from.of : from;
        const item = list?.k === "arr" ? list.item : UNKNOWN;
        const result = this.within(true, () => this.callback(fn, name.startsWith("reduce") ? [UNKNOWN, item, NUMBER] : [item, NUMBER], call, file, body));
        this.push(out, { kind: "repeat", body, single: list?.k === "arr" && list.single === true });
        if (name === "map" || name === "flatMap" || name === "from") return { k: "arr", item: result };
        if (name === "filter") return receiver ?? UNKNOWN;
      }
    }
    return file.types.get(call) ?? UNKNOWN;
  }

  /** `box.classList.add("open")`. */
  private classes(el: Growing, name: string, args: readonly Value[], file: TreeFile, call: CallNode): void {
    if (name === "contains" || name === "item") return;
    const before = el.attrs.get("class");
    const added = args.map((a) => (a.k === "lit" && typeof a.v === "string" ? a.v : undefined));
    if (name !== "add" || added.includes(undefined) || !this.isSure(el) || (before !== undefined && before.value.k !== "lit")) return this.open(el, "class", call, file);
    const own = before?.value.k === "lit" && typeof before.value.v === "string" ? `${before.value.v} ` : "";
    this.change(el);
    (el.attrs as Map<string, PropValue>).set("class", { value: lit(own + added.join(" ")), node: call.arguments[0] ?? call, file });
  }

  /** What a method of the JavaScript or DOM library gives, for values the source fixes. */
  private libraryValue(name: string, receiver: Value | undefined, args: readonly Value[]): Value | undefined {
    const [arg] = args;
    if (receiver === undefined) return undefined;
    if (receiver.k === "arr" && arg !== undefined && (name === "includes" || name === "has")) {
      const items = alternatives(receiver.item);
      if (!items.every((i) => i.k === "lit")) return undefined;
      this.compares(arg, receiver.item);
      return arg.k === "lit" ? lit(items.some((i) => i.v === arg.v)) : BOOLEAN;
    }
    if ((receiver.k === "lit" || receiver.k === "str") && (name === "toLowerCase" || name === "toUpperCase")) {
      return receiver.k === "lit" && typeof receiver.v === "string" ? { ...receiver, v: name === "toLowerCase" ? receiver.v.toLowerCase() : receiver.v.toUpperCase() } : receiver;
    }
    if (receiver.k === "lit" && typeof receiver.v === "string" && arg?.k === "lit" && typeof arg.v === "string") {
      if (name === "startsWith") return lit(receiver.v.startsWith(arg.v));
      if (name === "endsWith") return lit(receiver.v.endsWith(arg.v));
      if (name === "includes") return lit(receiver.v.includes(arg.v));
    }
    if (receiver.k === "dom" && receiver.at !== undefined && arg?.k === "lit" && typeof arg.v === "string") {
      const { el } = receiver.at;
      const there = el.attrs.has(arg.v.toLowerCase());
      if (name === "getAttribute" && receiver.from === "target" && this.tracing !== undefined) this.tracing.raw = true;
      if (name === "getAttribute" && (there || !(el.open || el.escaped))) return there ? this.attribute(el, arg.v.toLowerCase()) : lit(null);
      if (name === "hasAttribute" && !there && !(el.open || el.escaped)) return lit(false);
    }
    // menu.contains(e.target)
    const target = arg !== undefined && arg.k === "dom" ? arg : undefined;
    if (receiver.k === "dom" && receiver.list === true && name === "contains" && arg?.k === "lit" && typeof arg.v === "string" && receiver.at !== undefined && this.scenario !== undefined) {
      const hit = this.scenario.ask(receiver.at, "matches", `.${arg.v}`);
      return typeof hit === "boolean" ? lit(hit) : BOOLEAN;
    }
    const outer = elementOf(receiver);
    if (name === "contains" && outer !== undefined && target !== undefined) {
      if (target.at !== undefined) return lit(target.at.el === outer || target.at.ancestors.includes(outer));
      if (this.scenario?.target === "page" && target.from === "target") return lit(false);
    }
    return undefined;
  }

  private control(file: TreeFile, call: CallNode, args: readonly Value[], out: RenderNode[]): Value {
    return this.within(/\bEach$/.test(file.factoryOf.get(call) ?? text(call.expression, file)), () => this.region(file, call, args, out));
  }
  private region(file: TreeFile, call: CallNode, args: readonly Value[], out: RenderNode[]): Value {
    const name = text(call.expression, file).split(".").pop();
    const helper = file.factoryOf.get(call) ?? name;
    if (helper === "Portal") {
      const body: RenderNode[] = [];
      this.callback(args[1], [], call, file, body);
      out.push({ kind: "detached", call, file, via: "Portal", frame: this.frame, body });
      return UNKNOWN;
    }
    if (helper === "Each") {
      const items = args[0]?.k === "fn" ? this.guarded(args[0].fn, [], call, file, [], undefined) : args[0];
      const body: RenderNode[] = [];
      const list = items?.k === "sig" ? items.of : items;
      this.callback(args[1], [list?.k === "arr" ? list.item : UNKNOWN, NUMBER], call, file, body);
      this.push(out, { kind: "repeat", body, single: list?.k === "arr" && list.single === true });
      return UNDEFINED;
    }
    const last = args[2] ?? args[1];
    if (helper === "Show") {
      const when = args[0]?.k === "sig" ? args[0].of : args[0]?.k === "fn" ? this.guarded(args[0].fn, [], call, file, [], undefined) : UNKNOWN;
      const passed = oneOf(alternatives(when).filter((a) => truthy(a) !== false));
      const then: RenderNode[] = [];
      const otherwise: RenderNode[] = [];
      if (last?.k === "obj") {
        this.callback(last.props.get("then")?.value, [passed], call, file, then);
        this.callback(last.props.get("else")?.value, [when], call, file, otherwise);
      } else this.callback(last, [passed], call, file, then);
      const value = args[0];
      this.pushBranches(out, [then, otherwise], value !== undefined ? (branch) => ({ value, frame: this.frame, is: branch === undefined ? [true, false] : [branch === 0] }) : undefined);
      return UNDEFINED;
    }
    // Match: one case, always (its types make it exhaustive)
    const branches: RenderNode[][] = [];
    const values: Value[] = [];
    if (last?.k === "obj") {
      for (const p of last.props.values()) {
        const branch: RenderNode[] = [];
        values.push(p.value.k === "fn" || p.value.k === "one" ? this.callback(p.value, [UNKNOWN], call, file, branch) : p.value);
        branches.push(branch);
      }
    }
    if (branches.some((b) => b.length > 0)) out.push({ kind: "alt", branches, ...(args[0] !== undefined && last?.k === "obj" ? { when: { value: args[0], frame: this.frame, is: [...last.props.keys()] } } : {}) });
    return { k: "sig", of: oneOf(values), writable: false };
  }

  /** An element factory call, with its arguments read the way the factory reads them. */
  private element(file: TreeFile, call: CallNode, args: readonly Value[], out: RenderNode[]): Value {
    this.visited.add(call);
    const tag = file.tagOf.get(call);
    if (tag === undefined) {
      // A factory passed as a value, whose type doesn't fix the tag
      out.push({ kind: "opaque", call, file, frame: this.frame, why: "external" });
      return UNKNOWN;
    }
    const factory = file.factoryOf.get(call) ?? "";
    const attrs = new Map<string, PropValue>();
    let open = false;
    let content: PropValue | undefined;
    let onclick: PropValue | undefined;
    let children: Value | undefined;
    const at = (i: number): TsNode => call.arguments[i] ?? call;
    const shape = (v: Value | undefined): "none" | "fn" | "props" | "text" | "?" => {
      if (v === undefined || (v.k === "lit" && v.v === undefined)) return "none";
      if (v.k === "fn" || (v.k === "?" && v.is === "fn")) return "fn";
      if (v.k === "obj" || (v.k === "?" && v.is === "obj")) return "props";
      if (v.k === "one") {
        const shapes = new Set(v.of.map((a) => shape(a)).filter((s) => s !== "none"));
        return shapes.size === 1 ? [...shapes][0]! : "?";
      }
      return v.k === "?" ? "?" : "text";
    };
    const props = (v: Value): void => {
      const alts = alternatives(v);
      const known = alts.filter((a) => a.k === "obj");
      if (alts.some((a) => a.k === "?") || known.some((a) => a.open)) open = true;
      const keys = new Set(known.flatMap((a) => [...a.props.keys()]));
      for (const key of keys) {
        const each = alts.map((a) => (a.k === "obj" ? a.props.get(key) : undefined));
        attrs.set(attrName(key), { ...each.find((x) => x !== undefined)!, value: oneOf(each.map((x) => x?.value ?? UNDEFINED)) });
      }
    };

    const [a, b, c] = args;
    const first = shape(a);
    if (factory === "AnchorElementFactory" || factory === "ImgElementFactory" || factory === "BaseElementFactory") {
      if (first === "text" || (first === "?" && args.length > 1)) {
        attrs.set(factory === "ImgElementFactory" ? "src" : "href", { value: a!, node: at(0), file });
        const second = shape(b);
        if (second === "props") props(b!);
        else if (second !== "none") {
          if (factory === "ImgElementFactory") attrs.set("alt", { value: b!, node: at(1), file });
          else content = { value: b!, node: at(1), file };
          if (c !== undefined) props(c);
        }
      } else if (first === "props" || first === "?") {
        props(a!);
        children = b;
      } else if (first === "fn") children = a;
    } else if (first === "fn") children = a;
    else if (factory === "StyleElementFactory" && a?.k === "obj" && [...a.props.values()].some((p) => p.value.k === "obj")) {
      // style({ ".card": { color: "red" } }): rules, not props
      content = { value: a, node: at(0), file };
      if (b !== undefined) props(b);
    } else if (first === "props") {
      props(a!);
      const second = shape(b);
      // svg text elements take their text after the props
      if (second === "text") content = { value: b!, node: at(1), file };
      else children = b;
    } else if (first !== "none") {
      if (first === "?" && factory === "ElementFactory") { open = true; children = b; }
      else {
        content = { value: a!, node: at(0), file };
        const second = shape(b);
        let fn = c;
        let fnAt = 2;
        if (second === "props") props(b!);
        else if (second === "fn" || second === "?") { fn = b; fnAt = 1; if (second === "?" && c !== undefined) { open = true; fn = c; fnAt = 2; } }
        if (fn !== undefined) {
          if (factory === "InteractiveElementFactory") onclick = { value: fn, node: at(fnAt), file };
          else children = fn;
        }
      }
    }

    const nodes: RenderNode[] = [];
    const el: Growing = { kind: "element", tag, call, file, frame: this.frame, attrs, open, text: content, onclick, children: nodes, native: [], escaped: false, ...(this.gone.size > 0 ? { gone: this.gone } : {}) };
    out.push(el);
    this.bear(el, out);
    const value: Value = { k: "el", el };
    if (children !== undefined) this.callback(children, [value, { k: "host", name: "onMount" }], call, file, nodes);
    return value;
  }
}

/** Whether nodes hold nothing but functions calling themselves. */
function onlyRecursion(nodes: readonly RenderNode[]): boolean {
  return nodes.every((n) => (n.kind === "opaque" ? n.why === "recursion" && n.again === undefined : n.kind === "alt" ? n.branches.every(onlyRecursion) : n.kind !== "element" && onlyRecursion(n.body)));
}

function text(n: TsNode, file: TreeFile): string {
  return n.getText(file.file);
}
