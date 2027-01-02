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
import { actingGetters, type ActingGetters } from "./getters";
import { MAX_HOLES, MarkupSpot, buildMarkup, decode, holeAt, parseMarkup, textNode, type MarkupHole } from "./markup";
import type { QualTag } from "./nesting";
import { elementIn, Presence, type Birth, type End, type Root } from "./presence-steps";
import type { Spot } from "./tree-rules";
import { ANY_NUMBER, ANY_TEXT } from "./unknown-text";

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
export interface BinaryNode extends TsNode { readonly left: TsNode; readonly operatorToken: TsNode; readonly right: TsNode }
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
export interface BindingNode extends TsNode { readonly name?: TsNode; readonly initializer?: TsNode; readonly propertyName?: TsNode; readonly dotDotDotToken?: TsNode }
export interface PatternNode extends TsNode { readonly elements: readonly BindingNode[] }
/** Any function: it has parameters and, unless it is an overload, a body. */
export interface FnNode extends TsNode { readonly parameters: readonly BindingNode[]; readonly body?: TsNode; readonly name?: TsNode; readonly asteriskToken?: TsNode }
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

/**
 * A signal or a store property read where nothing reads it again: while
 * rendering, outside effects, computeds and `untrack()`. What is made from it
 * keeps the value it had then.
 */
export interface Read {
  /** The read: `count.value`, `count()`, `store.name`, or `name` in `const { name } = store`. */
  readonly node: TsNode;
  readonly file: TreeFile;
  /** The component calls it was reached through, innermost first. */
  readonly frame: Frame | undefined;
  /** `signal`: the signal can be passed on instead. */
  readonly of: "signal" | "store";
}

/** What can change in a store. */
interface Store {
  /** Every key: `$(Mut(object))`, a list. */
  readonly all: boolean;
  readonly keys: ReadonlySet<string>;
  /** The objects in it that have keys of their own that can change. */
  readonly nested: ReadonlyMap<string, Store>;
  /** Whether it is an object in a list that can change: each of its keys can be written. */
  readonly item?: boolean;
}

/** What is known about any value, besides what it is. */
interface Known {
  /** What it was made from that may have changed since. */
  readonly reads?: readonly Read[];
  /** It is a store, or an object in one: reading from it gives what is there now. */
  readonly store?: Store;
  /** It is wrapped in `Mut()`. */
  readonly mut?: boolean;
  /** The value without `reads`, to compare by identity. */
  readonly raw?: Value;
  /** The computed that made this signal or store while it ran: nothing else has it. */
  readonly own?: Computing;
  /** Which signal or store it is: another one has another number. Without one, it may be any. */
  readonly id?: number;
}

/** What the source says about a value. */
export type Value = Known & (
  /** Exactly this primitive. `key`: it is the key a keyboard event is about. */
  | { readonly k: "lit"; readonly v: string | number | boolean | null | undefined; readonly key?: boolean }
  /** Some string, number or boolean the source doesn't fix. `form`: the parts of a string it does; see {@link ANY_TEXT}. */
  | { readonly k: "str"; readonly key?: boolean; readonly form?: string; /** The attribute it was read from. */ readonly made?: { readonly node: TsNode; readonly file: TreeFile; readonly frame: Frame | undefined } } | { readonly k: "num" } | { readonly k: "bool" }
  | { readonly k: "fn"; readonly fn: Closure }
  /** An object literal; `open` when a spread or a computed key may add properties. */
  | { readonly k: "obj"; readonly props: ReadonlyMap<string, PropValue>; readonly open: boolean }
  /** An array; each item is one of `item`'s values. `single`: it has one item at most. `items`: each of them, when the source spells them out. */
  | { readonly k: "arr"; readonly item: Value; readonly single?: boolean; readonly items?: readonly Value[] }
  /** A signal of a value. `by`: the function that computes it, and its `$()` call. `changes`: whether it ever does, when the source says so. */
  | { readonly k: "sig"; readonly of: Value; readonly writable: boolean; readonly by?: { readonly fn: Closure; readonly call: CallNode }; readonly changes?: boolean }
  /** An element the page renders. */
  | { readonly k: "el"; readonly el: RenderElement }
  /** The event a handler is running with. */
  | { readonly k: "event" }
  /** An element the DOM gives: the event's target, or what `closest(selector)` or `query(selector)` finds. `at`: which one, in a {@link Scenario}. `list`: its `classList`. `is`: the element it is, when the source says so ({@link Presence.found}). */
  | { readonly k: "dom"; readonly from: "target" | "currentTarget" | "related" | "closest" | "query"; readonly selector: string | undefined; readonly at?: Spotted; readonly list?: boolean; readonly is?: RenderElement }
  /** A function Fia passes to a callback. */
  | { readonly k: "host"; readonly name: "onMount" }
  /** One of several values. */
  | { readonly k: "one"; readonly of: readonly Value[] }
  /** Unknown; `is` says whether its type is a function or another object. `unmounts`: it is the function `mount()` returned for this. */
  | { readonly k: "?"; readonly is?: "fn" | "obj"; readonly unmounts?: RenderDetached }
);

export const UNKNOWN: Value = { k: "?" };
export const UNDEFINED: Value = { k: "lit", v: undefined };
const STRING: Value = { k: "str" };
const NUMBER: Value = { k: "num" };
const BOOLEAN: Value = { k: "bool" };
export const lit = (v: string | number | boolean | null | undefined): Value => ({ k: "lit", v });

export { ANY_NUMBER, ANY_TEXT };
/** A string made of more unknown parts than this has no `form`, so that text a component adds to at each level ends. */
const MAX_PARTS = 3;
/** A template of a few known values each is each of the texts, up to this many. */
const MAX_TEXTS = 16;

/** The text of some values one after another, as far as the source fixes it, made from what they were. */
function joined(parts: readonly Value[]): Value {
  let texts = [""];
  for (const part of parts) {
    const each = alternatives(part);
    const known = each.every((a) => a.k === "lit") && texts.length * each.length <= MAX_TEXTS;
    const next = known ? each.map((a) => String((a as Extract<Value, { k: "lit" }>).v)) : [part.k === "num" ? ANY_NUMBER : part.k === "str" ? part.form ?? ANY_TEXT : ANY_TEXT];
    texts = texts.flatMap((t) => next.map((n) => t + n));
  }
  const text = oneOf(texts.map((t): Value => {
    const holes = t.split(/[\uE000\uE001]/).length - 1;
    return holes === 0 ? lit(t) : holes > MAX_PARTS || t === ANY_TEXT ? STRING : { k: "str", form: t };
  }));
  return madeFrom(text, parts.reduce((all, part) => readsAnd(all, readsOf(part)), NO_READS));
}

/** One of `values`, flattened, without repeats. */
export function oneOf(values: readonly Value[]): Value {
  const each = values.flatMap(alternatives);
  // Any string is every form of one
  const anyText = each.find((v) => v.k === "str" && v.form === undefined);
  const flat: Value[] = [];
  for (const v of each) {
    const x = v.k === "str" && anyText !== undefined ? madeFrom(anyText, v.reads ?? NO_READS) : v;
    const same = flat.findIndex((y) => y === x || (x.k === "lit" && y.k === "lit" && Object.is(x.v, y.v)) || (x.k === "str" && y.k === "str" && x.form === y.form) || (x.k === y.k && (x.k === "num" || x.k === "bool")));
    if (same === -1) flat.push(x);
    else if (x.reads !== undefined) flat[same] = madeFrom(flat[same]!, x.reads);
  }
  return flat.length === 1 ? flat[0]! : flat.length === 0 ? UNKNOWN : { k: "one", of: flat };
}

/** The values `v` may be, each on its own. */
export function alternatives(v: Value): readonly Value[] {
  return v.k === "one" ? v.of : [v];
}

/** The texts of the classes a `class` value gives, one for each way it may turn out; undefined when the source leaves it open. */
export function classTexts(v: Value | undefined): readonly string[] | undefined {
  if (v === undefined) return [""];
  const texts = new Set<string>();
  /** Every way to take one of each. */
  const each = (parts: readonly (readonly string[] | undefined)[]): readonly string[] | undefined =>
    parts.reduce<readonly string[] | undefined>((all, part) => {
      if (all === undefined || part === undefined || all.length * part.length > MAX_TEXTS) return undefined;
      return all.flatMap((a) => part.map((p) => `${a} ${p}`));
    }, [""]);
  for (const a of alternatives(v)) {
    const some = a.k === "lit" ? [typeof a.v === "string" ? a.v : ""]
      : a.k === "bool" ? [""] // `shown && "wide"`: a boolean gives no class
      : a.k === "str" && a.form !== undefined && !a.form.includes(ANY_TEXT) ? [a.form]
      : a.k === "arr" && a.items !== undefined ? each(a.items.map(classTexts))
      : a.k === "obj" && !a.open ? each([...a.props].map(([name, { value }]) => {
        if (alternatives(value).some((x) => x.k === "sig")) return undefined;
        const on = truthy(value);
        return on === undefined ? [name, ""] : [on ? name : ""];
      })) : undefined;
    if (some === undefined) return undefined;
    for (const text of some) texts.add(classWords(text).join(" "));
  }
  return texts.size > MAX_TEXTS ? undefined : [...texts];
}
/** The classes in a text, each once. */
export const classWords = (text: string): string[] => [...new Set(text.split(/\s+/).filter((w) => w !== ""))];

const NO_READS: readonly Read[] = [];
/** Reads kept for one value: enough to report, and it bounds what a loop of helpers adds up. */
const MAX_READS = 12;

/** `a` and what `b` adds to it. */
function readsAnd(a: readonly Read[], b: readonly Read[]): readonly Read[] {
  const more = b.filter((r) => !a.some((x) => x.node === r.node && x.frame === r.frame));
  return more.length === 0 ? a : [...a, ...more].slice(0, MAX_READS);
}
/** What variables may have been made from, after one of two things happened. */
function eitherLets(a: ReadonlyMap<TsNode, readonly Read[]>, b: ReadonlyMap<TsNode, readonly Read[]>): ReadonlyMap<TsNode, readonly Read[]> {
  if (a === b) return a;
  const all = new Map(a);
  for (const [decl, reads] of b) all.set(decl, readsAnd(all.get(decl) ?? NO_READS, reads));
  return all;
}

/** What `v` itself was made from. */
export function readsOf(v: Value): readonly Read[] {
  return v.k === "one" ? v.of.reduce<readonly Read[]>((all, a) => readsAnd(all, a.reads ?? NO_READS), NO_READS) : v.reads ?? NO_READS;
}

/** What `v` and everything in it was made from: the properties of an object, the items of an array. */
function readsIn(v: Value): readonly Read[] {
  const own = readsOf(v);
  if (v.k === "one") return v.of.reduce((all, a) => readsAnd(all, readsIn(a)), own);
  if (v.k === "arr") return readsAnd(own, readsIn(v.item));
  if (v.k === "obj") return [...v.props.values()].reduce((all, p) => readsAnd(all, readsIn(p.value)), own);
  return own;
}

/** `v`, made from `reads` too. */
function madeFrom(v: Value, reads: readonly Read[]): Value {
  if (reads.length === 0) return v;
  if (v.k === "one") return oneOf(v.of.map((a) => madeFrom(a, reads)));
  const all = readsAnd(v.reads ?? NO_READS, reads);
  return all === v.reads ? v : { ...v, reads: all, raw: v.raw ?? v };
}

/** `v`, which may be another signal by the time it is read. */
function unnamed(v: Value): Value {
  if (v.id === undefined) return v;
  const { id: _, raw: __, ...rest } = v;
  return rest;
}

/** `v` alone, whatever it was made from. */
function fresh(v: Value): Value {
  if (v.k === "one") return oneOf(v.of.map(fresh));
  return v.reads === undefined ? v : v.raw ?? { ...v, reads: NO_READS };
}

/** `to`, known to be what `from` is. */
function knownAs(to: Value, from: Value): Value {
  const v = from.store === undefined ? madeFrom(to, readsOf(from)) : inStore(madeFrom(to, readsOf(from)), () => from.store!);
  const owned = from.own === undefined ? v : ownedBy(v, from.own);
  return from.mut === true ? { ...owned, mut: true, raw: owned.raw ?? owned } : owned;
}

/** `v`, made by a computed while it ran, or part of something it made. */
function ownedBy(v: Value, own: Computing): Value {
  if (v.k === "one") return { k: "one", of: v.of.map((a) => ownedBy(a, own)) };
  return v.k === "sig" || v.store !== undefined ? { ...v, own, raw: v.raw ?? v } : v;
}

/** `v`, read from a store: the objects it may be are stores too. */
function inStore(v: Value, of: (object: Value) => Store): Value {
  const held = alternatives(v).map((a): Value => (a.k === "?" || a.k === "arr" || a.k === "obj" ? { ...a, store: of(a), raw: a.raw ?? a } : a));
  return held.length === 1 ? held[0]! : { k: "one", of: held };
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
  /** What its arguments were made from, and won't follow. */
  readonly uses: readonly Use[];
  /** What had certainly left the page when this was created: a `mount()` that was unmounted, an element after `remove()`. */
  readonly gone?: Gone;
}

/** Where something read once ends up: an argument, a condition, a list. */
export interface Use {
  readonly read: Read;
  /** The expression made from it. */
  readonly node: TsNode;
  readonly file: TreeFile;
  readonly frame: Frame | undefined;
  /** What it decides: what an element or a control-flow call gets, whether content is there, or how often. */
  readonly as: "argument" | "condition" | "list";
}

/** A function Fia runs for its value, whenever what it read has changed: a computed's, or the one given to `Show`, `Each`, `Match` or `selector`. */
export interface Computing {
  /** The call it is given to. */
  readonly call: CallNode;
  readonly file: TreeFile;
  readonly fn: Closure;
  /** The component calls that call was reached through, innermost first. */
  readonly frame: Frame | undefined;
}

/** A write to a signal or a store while a {@link Computing} runs. */
export interface Impure {
  readonly in: Computing;
  /** The write: `count.value`, `count(1)`, `store.name`, `store.rows.push(row)`. */
  readonly node: TsNode;
  /** What it writes: `count`, `store.name`, `store.rows`. */
  readonly what: TsNode;
  readonly file: TreeFile;
  readonly frame: Frame | undefined;
}

/**
 * What the code that runs certainly doesn't have: an owner, to dispose the
 * effects it creates, or a parent, for its elements to go into.
 */
export interface Missing {
  readonly what: "owner" | "parent";
  /** It is the top level of a module, the function of a computed, the rest of a function after an `await`, or a callback of a timer, a promise, an event or `onMount`. */
  readonly why: "module" | "computed" | "await" | "timer" | "handler" | "mount";
  /** The function where it is given to what runs it, or the `await`; undefined for a module. */
  readonly at: Spot | undefined;
  /** The calls that lead to that, innermost first, */
  readonly around: Frame | undefined;
  /** and the last of them that the ones made in this code follow on. */
  readonly base: Frame | undefined;
  /** What the code around it doesn't have. */
  readonly outer: readonly Missing[];
}

/** Code that has both, or gets them from its caller. */
const NOTHING: readonly Missing[] = [];
const both = (a: readonly Missing[], b: readonly Missing[]): readonly Missing[] => (a === b || b.length === 0 ? a : [...a, ...b.filter((u) => !a.includes(u))]);

/** An effect created without an owner, or an element or control flow without a parent. */
export interface Stray {
  readonly in: Missing;
  readonly node: CallNode;
  readonly file: TreeFile;
  readonly frame: Frame | undefined;
  /** The element, when it is one: code that has a reference to it may place it. */
  readonly el?: RenderElement;
}

/** A function given to `addEventListener()` on something other than an element Fia made. */
interface Heard { readonly handler: Closure; readonly at: Spot; readonly frame: Frame | undefined }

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

/** A `classList` call the interpreter ran. */
export interface ClassStep {
  /** The call, or the assignment. */
  readonly call: TsNode;
  /**
   * The `classList` method, `set` for `className` and the `class` attribute, or
   * `stir`: here other code may run before the next line, since a signal or a
   * store is written (effects, what a `Show` holds), an event is started (its
   * handlers), code is called that isn't shown, or something is awaited. It has
   * no element.
   */
  readonly method: string;
  /** For `set`: the value it gives. */
  readonly to?: Value;
  /** The classes given to it; undefined for one the source doesn't fix. */
  readonly names: readonly (string | undefined)[];
  /** What the second argument of `toggle()` asks for: `flip` without one, undefined when the source doesn't say. */
  readonly force: boolean | "flip" | undefined;
  /** Undefined for `e.currentTarget`, the element a handler is on, and for one the interpreter doesn't know. */
  readonly el: RenderElement | undefined;
  readonly current: boolean;
  /** For an element the DOM gave: the selector it was looked for with. */
  readonly selector: string | undefined;
  /** The element's `class` when it ran. */
  readonly before: Value | undefined;
  /** Whether it runs after rendering: in a handler, a timer or `onMount`. */
  readonly late: boolean;
  /** Whether nothing but the code before it in this run can have changed the classes: it renders the element, and runs once for it. */
  readonly settled: boolean;
  /** Whether the element had been handed to code that isn't followed. */
  readonly escaped: boolean;
  /** Which run it is in: a render, or one of a handler. */
  readonly run: number;
  /** A number that grows with each element made: what it was at this step, and when the element was made. A step before that can't have changed it. */
  readonly clock: number;
  readonly born: number | undefined;
  /** Whether it is in a loop or a callback that runs many times: what is written after it may have run before it. */
  readonly repeats: boolean;
}

/** What a handler does with its event; see {@link Interpreter.trace}. */
export interface HandlerStep {
  /** `ask`: tests an element with `closest()` or `matches()`. `lost`: hands the event to code that can't be followed. */
  readonly does: "preventDefault" | "stopPropagation" | "stopImmediatePropagation" | "ask" | "lost";
  /** For `ask`: which method, on which element, with which selector (undefined when it isn't fixed). */
  readonly method?: "closest" | "matches";
  readonly on?: "target" | "currentTarget" | "related" | "closest" | "query";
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

/** Exactly one of several branches: `if`/`else`, `Match`, `Show` with `else`, `Catch`. */
export interface RenderBranches { readonly kind: "alt"; readonly branches: readonly (readonly RenderNode[])[]; /** Whether it is a `Catch`: the second branch is there only when the first has failed. */ readonly caught?: boolean; readonly on?: readonly Use[]; readonly when?: When }
/** Content that may not be there: an `if` without `else`, `Show` with one branch. */
export interface RenderOptional { readonly kind: "opt"; readonly body: readonly RenderNode[]; /** What was read once to decide it. */ readonly on?: readonly Use[]; readonly when?: When }
/** Content rendered any number of times: `Each`, `.map()`, a loop. */
export interface RenderRepeat { readonly kind: "repeat"; readonly body: readonly RenderNode[]; /** Whether it is once at most: its list has one item. */ readonly single?: boolean; readonly on?: readonly Use[] }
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

/** Something a package exports. */
export interface ForeignRef {
  /** The module it is imported from, as written: `@acme/ui/icons`. Only the package's name when a file of the project passed it on. */
  readonly module: string;
  /** The name it has there, or `default`; empty when that isn't known. */
  readonly exported: string;
  /** The name it is declared with. */
  readonly name: string;
  /** The file that declares it. A package's summary leaves it out: it is where the package's author has it. */
  readonly path?: string;
}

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

/** A listener a component, or a file's top level, adds to `document` or `window`. */
export interface PageListener {
  readonly type: string;
  readonly handlers: readonly Closure[];
  readonly frame: Frame | undefined;
  /** The branches it is added in, from the outside in. */
  readonly within: readonly (readonly RenderNode[])[];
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
  /** The folder of the package it comes from, when it was read from the package's summary: its places are nowhere a reader can look. */
  readonly packaged?: string;
  /** What it uses from packages: by an imported name's node, or by the call for `ui.Button()`. */
  readonly foreign: ReadonlyMap<TsNode, ForeignRef>;
  /** Calls, constructors and template tags from outside the project, such as a package's: what they put on the page isn't known. */
  readonly external: ReadonlySet<TsNode>;
  /** Where it reads a property that is declared as a getter, and the file that declares it. */
  readonly getters: ReadonlyMap<TsNode, string>;
  /** Tags of the element functions used as a value (`[h2, h3]`, `wrap(span)`) or called by a name that stands for several (`tags[level]()`): what calls them isn't known. */
  readonly passed: ReadonlySet<QualTag>;
  /** Whether it sets `document.title`. */
  readonly setsTitle: boolean;
  /** Where it makes elements without Fia: `document.createElement()`, `insertAdjacentHTML()`, the `box.innerHTML` that is assigned. */
  readonly made: readonly TsNode[];
  /** The CSS files it imports or links to, as written. */
  readonly css: readonly { readonly specifier: string }[];
  /** The file's functions and variables, by {@link declKey}. */
  readonly decls: ReadonlyMap<string, TsNode>;
  /** What its imports load. */
  readonly loads: Loads;
}

/** The files a file's imports load with it. */
export interface Loads {
  /** The files its imports name, those imported for their types too. */
  readonly files: readonly string[];
  /** Relative imports the compiler has no module for: a stylesheet, or a file that imports and exports nothing. */
  readonly unresolved: readonly string[];
  /** Whether it also imports by a name worked out at run time. */
  readonly computed: boolean;
}

/** A declaration's position in its file, as a key. */
export function declKey(file: TsSourceFile, node: TsNode): string {
  return `${node.getStart(file)}:${node.end}`;
}

/** Variables and parameters of one running function, on top of the scope it was created in. */
export class Env {
  private readonly values = new Map<TsNode, Value>();
  readonly parent: Env | undefined;
  /** Whether it stands for the variables of any number of runs: those of a `map()` callback. */
  readonly many: boolean;
  constructor(parent: Env | undefined, many = false) { this.parent = parent; this.many = many; }
  get(decl: TsNode): Value | undefined {
    for (let env: Env | undefined = this; env !== undefined; env = env.parent) {
      const v = env.values.get(decl);
      if (v !== undefined) return v;
    }
    return undefined;
  }
  set(decl: TsNode, value: Value): void { this.values.set(decl, value); }
  /** The scope that has a variable: this one, or one around it. */
  holder(decl: TsNode): Env | undefined {
    for (let env: Env | undefined = this; env !== undefined; env = env.parent) if (env.values.has(decl)) return env;
    return undefined;
  }
  /** The variables of this scope alone. */
  own(): Iterable<[TsNode, Value]> { return this.values; }
}

/** HTML attribute name of a prop: `ariaLabel` → `aria-label`, `className` → `class`. */
export function attrName(prop: string): string {
  if (prop === "className" || prop === "classList") return "class";
  if (prop === "htmlFor") return "for";
  if (prop === "httpEquiv") return "http-equiv";
  if (prop === "acceptCharset") return "accept-charset";
  if (/^aria[A-Z]/.test(prop)) return `aria-${prop.slice(4).toLowerCase()}`;
  return prop.toLowerCase();
}

/** Nodes one root may render, and calls it may run through, before the rest is left opaque. */
const MAX_NODES = 20_000;
const MAX_DEPTH = 128;
/** How many calls, and nodes, {@link Interpreter.silent} follows before it takes a function that calls itself to render something. */
const MAX_SILENT = 8;
const MAX_SILENT_NODES = 2_000;

/** Array, Set and Map methods that call their callback once per item, at once. */
export const ITERATING: ReadonlySet<string> = new Set(["forEach", "map", "flatMap", "filter", "reduce", "reduceRight", "some", "every", "find", "findIndex", "findLast", "findLastIndex", "from"]);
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
/** Fia functions that look for elements. */
export const LOOKUPS: ReadonlySet<string> = new Set(["query", "queryAll", "closest"]);
/** Fia functions that send a request, as `fetch()` does. */
const REQUESTS: ReadonlySet<string> = new Set(["fetchOk", "fetchJson"]);
/** How many ways to call one lookup are kept: after that, it is one with an unknown selector. */
const MAX_LOOKUPS = 64;
/** How many calls {@link Interpreter.renderCuts} follows. */
const MAX_CUTS = 256;
/** DOM methods that run an event's handlers before they return. */
export const STARTS_EVENTS: ReadonlySet<string> = new Set(["click", "focus", "blur", "dispatchEvent", "requestSubmit", "reset", "showModal", "showPopover", "hidePopover", "togglePopover"]);
/** Classes of the JavaScript and DOM libraries that run no other code when they are made. */
export const PLAIN_CLASSES: ReadonlySet<string> = new Set(["AbortController", "Array", "Blob", "Date", "Error", "FormData", "Headers", "Map", "RegExp", "Set", "TypeError", "URL", "URLSearchParams", "WeakMap", "WeakSet"]);
/** Functions of the JavaScript library that read every property of an object they are given. */
const READS_ALL: ReadonlySet<string> = new Set(["values", "entries", "stringify", "structuredClone"]);
/** Methods that change a `classList`. */
export const CLASS_CHANGES: ReadonlySet<string> = new Set(["add", "remove", "toggle", "replace"]);
/** Methods that look for text in `className`, or for a class in `classList`. */
export const CLASS_TESTS: ReadonlySet<string> = new Set(["includes", "indexOf", "match", "contains"]);
/** Fia functions that run their callback at once, in the current parent, */
export const INLINE: ReadonlySet<string> = new Set(["fragment", "batch", "untrack", "root", "runWithOwner", "tryCatch"]);
/** and of these, the ones that run it outside the effect or computed around them. */
export const UNTRACKED: ReadonlySet<string> = new Set(["untrack", "root"]);

/** Functions and methods of the JavaScript and DOM libraries that change something people can notice. */
const LIBRARY_ACTS = new Set((
  "click close show showModal requestClose open togglePopover showPopover hidePopover scrollIntoView scrollTo scrollBy scroll submit requestSubmit reset play pause load print " +
  "append appendChild prepend insertBefore replaceChildren replaceChild replaceWith before after remove insertAdjacentElement insertAdjacentHTML insertAdjacentText setAttribute removeAttribute toggleAttribute " +
  "pushState replaceState back forward go assign replace reload navigate fetch send sendBeacon postMessage write writeText alert confirm prompt dispatchEvent requestFullscreen exitFullscreen execCommand " +
  "push pop shift unshift splice sort reverse fill copyWithin set add delete clear setItem removeItem abort"
).split(" "));
/** Array methods that change the array. */
export const MUTATORS: ReadonlySet<string> = new Set(["push", "pop", "shift", "unshift", "splice", "sort", "reverse", "fill", "copyWithin"]);
/** Methods of a list that call a function with each item and its index, to the last one. */
const INDEXED: ReadonlySet<string> = new Set(["forEach", "map", "flatMap", "filter"]);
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
interface BranchEnd { looks: ReadonlyMap<Growing, Look>; taken: ReadonlySet<RenderElement>; /** What it returned, when it ended the function. */ returned: readonly Value[] | undefined; /** When it ended the function or the round of a loop: elements made before this outlive it. */ since: number }
/** Code of which one branch runs: each starts with the elements as they were before. */
interface Fork {
  readonly at: number;
  /** The elements changed since, as they were before. */
  readonly before: Map<Growing, Look>;
  /** The elements the branch that runs now put somewhere. */
  taken: Set<RenderElement>;
  readonly ends: BranchEnd[];
  /** Whether a branch waits for something, so that what follows may run later. */
  waits?: boolean;
}
/** Which loop or `if` a node stands for in an element's children, and at which end it was added. */
interface Mark { readonly course: Course; readonly first: boolean }
/** How a path leaves the statements it is in. */
type Way = "return" | "throw" | "break" | "continue" | "label";
/** The ways that end the function, */
const RETURNS: readonly Way[] = ["return", "throw", "label"];
/** and those that end the loop around them: not `continue`, which is what the end of its body does too. */
const EXITS: readonly Way[] = [...RETURNS, "break"];

/** What running some statements came to. */
interface Completion {
  readonly returns: Value[];
  ends: boolean;
  mayEnd: boolean;
  /** Every way some path in it leaves the statements around it. */
  ways: ReadonlySet<Way>;
  /** What was read once to decide whether what follows it runs, */
  when: readonly Use[];
  /** whether the function ends, */
  stops: readonly Use[];
  /** and whether the loop around it does. */
  exits: readonly Use[];
}
const FALLS: Completion = { returns: [], ends: false, mayEnd: false, ways: new Set(), when: [], stops: [], exits: [] };
const leavesBy = (c: Completion, ways: readonly Way[]): boolean => ways.some((w) => c.ways.has(w));
/** Whether every path leaves the same way. */
const alike = (ways: ReadonlySet<Way>): boolean => ways.size === 1 && !ways.has("label");
/** Whether every path ends the loop, and nothing else. */
const allExit = (ways: ReadonlySet<Way>): boolean => alike(ways) ? !ways.has("continue") : [...ways].every((w) => w === "return" || w === "break");

/**
 * What runs code that reads a signal. `render`: nothing runs it again.
 * `effect` and `computed` do when the signal changes. `quiet`: reading once is
 * the point: `untrack()`, an event handler, a timer, `onMount`.
 */
export type Mode = "render" | "effect" | "computed" | "quiet";

/** Runs components on what the source says about their values. */
export class Interpreter {
  /** Element calls reached so far, in any run. */
  readonly visited = new Set<TsNode>();
  /** Functions run so far. */
  readonly executed = new Set<TsNode>();
  /** Calls whose content some run couldn't see: cut off by a limit, or to a function the project's source doesn't show. */
  readonly unfollowed = new Map<CallNode, { readonly file: TreeFile; readonly why: "unknown" | "limit" }>();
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
  private born = new Map<RenderElement, { readonly at: number; readonly course: Course | undefined; readonly among: RenderNode[] | undefined; readonly within: object | undefined }>();
  /** The element each element made without Fia was put in. */
  private readonly holder = new WeakMap<RenderElement, RenderElement>();
  /** The elements that code put in another element: they have a place, wherever they were created. */
  readonly placed = new WeakSet<RenderElement>();
  /** The nodes that stand for a loop or an `if` that adds to an element. */
  private readonly marks = new WeakMap<RenderNode, Mark>();
  private forks: Fork[] = [];
  /** Texts in markup that may be markup themselves. */
  private readonly unread = new WeakSet<RenderNode>();
  /** Counts the elements made and the forks begun, to tell which came first. */
  private clock = 0;
  /** When the function that runs, the round of its loop, and the innermost loop or `switch` began. */
  private began = { fn: 0, loop: 0, cut: 0 };
  /** The elements made without Fia that nothing has put on the page yet. */
  private readonly loose = new Set<RenderElement>();
  /** Whether an `onMount` callback is running. */
  private late = false;
  /** The calls cut off because their function was running, by the node that stands for them; without those known to render something. */
  private readonly selfCalls = new WeakMap<RenderNode, SelfCall>();
  /** Every call that was cut off because its function was already running. */
  private readonly cuts = new WeakMap<RenderNode, SelfCall>();
  /** Whether {@link silent} is running functions again: only what they render counts. */
  private settling = false;
  /** Whether what a component creates when it calls itself after rendering is being worked out: once is enough. */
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
  private mode: Mode = "render";
  /** What decides whether the code of the running function that runs now runs, read once. */
  private under: readonly Read[] = NO_READS;
  /** What variables that can be assigned were last made from. */
  private lets: ReadonlyMap<TsNode, readonly Read[]> = new Map();
  /** Whether the computed that runs now has read something that changes; undefined when the source doesn't say. */
  private follows: boolean | undefined = false;
  /** What the last {@link test} read once, when the source doesn't say how it ends. */
  private asked: readonly Read[] = NO_READS;
  /** The function that runs now for its value; undefined in what it runs untracked, or later. */
  private computing: Computing | undefined;
  /** The writes made while such a function ran, since this was last emptied. */
  readonly impure: Impure[] = [];
  /** What the code that runs now may not have: after `if (stale) await load();` that is what the `await` ended, and what was missing before it. */
  private missing: readonly Missing[] = NOTHING;
  /** Whether something was missing around what runs now, up to the page or `mount()` it is part of. */
  private astray = false;
  /** What was created without an owner or a parent, since this was last emptied. */
  readonly strays: Stray[] = [];
  /** Whether a function is run only to see if it renders something. */
  private rerun = false;
  /** The elements that a function run by itself returns: its caller may place them. */
  readonly returned = new Set<RenderElement>();
  /** The listeners added to anything but an element, since this was last emptied. */
  readonly heard: Heard[] = [];
  /** How many signals and stores were made so far. */
  private made = 0;
  /** Whether what runs now stands for any number of runs, so that a signal it makes stands for many. */
  private many = false;
  /** The calls whose function was run for its value, since this was last emptied. */
  readonly computed = new Set<CallNode>();
  /** Listeners on `document` and `window` added while rendering the last root. */
  readonly pageListeners: PageListener[] = [];
  /** The branches of `Show`, `Match` and `if` being run, from the outside in. */
  private branches: readonly (readonly RenderNode[])[] = [];
  /** The branches of which only one is there at a time, for each of them. */
  private readonly others = new WeakMap<readonly RenderNode[], readonly (readonly RenderNode[])[]>();

  /** Timers started while rendering the last root. */
  readonly timers: Timer[] = [];
  /** The timer whose callback runs now, while a handler is run. */
  private waiting: Timer | undefined;

  /** The handlers run with an event, where they are written. */
  readonly traced = new Set<TsNode>();
  /** The arguments each `query()`, `queryAll()` and `closest()` was seen to be called with. */
  readonly lookups = new Map<CallNode, readonly { readonly selector: Value; readonly from: Value | undefined }[]>();
  /** The elements whose `className` a call was seen to look for text in, or whose `classList` for a class. */
  readonly classTests = new Map<CallNode, Value>();
  /** The `classList` calls and other changes of a `class` that ran, in order (class-names-at.ts). */
  readonly classSteps: ClassStep[] = [];
  /** Whether what runs now is code as the app runs it: a handler run by itself says nothing about its elements. */
  noting = true;
  /** The getters of the project that do something, once a read asks. */
  private getters: ActingGetters | undefined;
  /** The `class` of the elements that code running after rendering changes, as rendering leaves it. */
  private readonly renderedClass = new WeakMap<RenderElement, Value | undefined>();
  /** When elements come to the page and leave it (presence.ts). */
  readonly presence = new Presence();
  /** When the last async function that ran has ended. */
  private finished: End | undefined;
  /** The names of variables that are assigned, by file, and of properties, in the whole project. */
  private readonly reassigned = new Map<TreeFile, ReadonlySet<string>>();
  private rewritten: ReadonlySet<string> | undefined;
  /** Counts the runs, for {@link ClassStep.run}. */
  private runs = 0;
  /** The content Fia owns that runs now: a branch of `Show`, an item of `Each`. It may run again, or later. */
  private owned: object | undefined;

  constructor(K: TsSyntaxKind, files: ReadonlyMap<string, TreeFile>, styles: ReadonlyMap<string, FileStyles> = new Map()) {
    this.K = K;
    this.files = files;
    this.styles = styles;
  }

  /** What `fn` renders when called with arguments nothing is known about but their types. */
  renderFunction(file: TreeFile, fn: FnNode, mode: Mode = "render"): RenderNode[] {
    const out: RenderNode[] = [];
    this.reset();
    this.born = new Map();
    this.loose.clear();
    this.mode = mode;
    this.pageListeners.length = 0;
    this.timers.length = 0;
    const env = new Env(undefined);
    const keep = this.presence.keeping;
    if (keep) this.presence.begin(file, fn);
    for (const p of fn.parameters) this.bindUnknown(file, p, env);
    this.hands(this.runBody({ file, node: fn, env: undefined }, env, out));
    if (keep) this.presence.end();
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
    this.missing = (["owner", "parent"] as const).map((what) => ({ what, why: "module", at: undefined, around: undefined, base: undefined, outer: NOTHING }));
    const statements: TsNode[] = [];
    file.file.forEachChild((n) => { statements.push(n); });
    const keep = this.presence.keeping;
    if (keep) this.presence.begin(file, undefined);
    this.runStatements(file, statements, new Env(undefined), out);
    if (keep) this.presence.end();
    this.templates(out);
    return out;
  }

  /**
   * What the calls in `trees` that were cut off render: a tree in a tree in a
   * tree, each with its own arguments. Every call is followed once for the
   * arguments it gets; undefined when they never repeat. Adds the functions it
   * runs to `ran`.
   */
  renderCuts(trees: readonly (readonly RenderNode[])[], ran: Set<TsNode>): RenderNode[][] | undefined {
    const found: RenderNode[][] = [];
    const done: SelfCall[] = [];
    const todo: SelfCall[] = [];
    const collect = (nodes: readonly RenderNode[]): void => {
      for (const n of nodes) {
        if (n.kind === "opaque") { const cut = this.cuts.get(n); if (cut !== undefined) todo.push(cut); }
        else if (n.kind === "alt") n.branches.forEach(collect);
        else collect(n.kind === "element" ? n.children : n.body);
      }
    };
    trees.forEach(collect);
    for (const next of todo) {
      if (done.some((d) => this.sameCall(d, next))) continue;
      if (done.length >= MAX_CUTS) return undefined;
      done.push(next);
      const body: RenderNode[] = [];
      this.reset();
      this.born = new Map();
      this.loose.clear();
      this.frame = { call: next.call, file: next.file, fn: next.fn.node, fnFile: next.fn.file, name: next.name, direct: next.direct, parent: undefined };
      this.run(next.fn, next.args, body);
      for (const fn of this.executed) ran.add(fn);
      found.push(body);
      collect(body);
    }
    return found;
  }

  private reset(): void {
    this.budget = MAX_NODES;
    this.runs++;
    this.owned = undefined;
    this.frame = undefined;
    this.depth = 0;
    this.sure = true;
    this.course = undefined;
    this.branches = [];
    this.forks = [];
    this.optional = false;
    this.repeating = false;
    this.gone = new Set();
    this.mode = "render";
    this.under = NO_READS;
    this.lets = new Map();
    this.follows = false;
    this.computing = undefined;
    this.missing = NOTHING;
    this.astray = false;
    this.many = false;
  }

  /** Run a handler with an event, and list what it does with it. What it renders is left out. */
  trace(handler: Closure): HandlerStep[] {
    return this.play(handler, undefined, undefined).steps;
  }

  /**
   * Go on with a run of a module or a function, for what a handler of an element
   * in it does; without `birth`, only to see which calls the handler reaches.
   * Only {@link presence} hears of it: the other rules run the handlers themselves.
   */
  follow(root: Root, birth: Birth | undefined, handler: Closure): void {
    const { classSteps: { length } } = this;
    const kept = [this.lookups, this.classTests, this.unfollowed].map((map: Map<CallNode, unknown>) => [map, [...map]] as const);
    const traced = this.traced.has(handler.node);
    if (birth === undefined) this.presence.reaches(root, () => this.trace(handler));
    else this.presence.resume(root, birth, () => this.trace(handler));
    if (!traced) this.traced.delete(handler.node);
    for (const [map, before] of kept) { map.clear(); for (const [call, seen] of before) map.set(call, seen); }
    this.classSteps.length = length;
  }

  /** Run a handler with the event a scenario describes, or with any. `frame`: the component run its element is in. `given`: what a signal is before it. */
  play(handler: Closure, scenario: Scenario | undefined, frame: Frame | undefined, given?: Given): Trace {
    this.traced.add(handler.node);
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
    this.mode = "quiet";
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

  /**
   * Run an event handler for the effects and elements it creates, also those
   * in the callbacks of its timers. Nothing else it does counts. `frame`: the calls
   * that led to where it is given.
   */
  runHandler(handler: Closure, at: Spot, frame: Frame | undefined): void {
    const kept = [this.visited, this.executed, this.traced, this.computed].map((set: Set<TsNode>) => [set, [...set]] as const);
    const lookups = [...this.lookups];
    const classTests = [...this.classTests];
    const unfollowed = [...this.unfollowed];
    const writes = this.impure.length;
    this.reset();
    this.mode = "quiet";
    this.missing = (["owner", "parent"] as const).map((what) => ({ what, why: "handler", at, around: frame, base: undefined, outer: NOTHING }));
    this.sure = false;
    this.settling = true;
    this.undone(() => this.run(handler, [{ k: "event" }], []));
    this.settling = false;
    this.impure.length = writes;
    for (const [set, before] of kept) { set.clear(); for (const n of before) set.add(n); }
    this.lookups.clear();
    for (const [call, seen] of lookups) this.lookups.set(call, seen);
    this.classTests.clear();
    for (const [call, seen] of classTests) this.classTests.set(call, seen);
    this.unfollowed.clear();
    for (const [call, seen] of unfollowed) this.unfollowed.set(call, seen);
  }

  /** Run the function given to `$()` in code that nothing runs: a computed made in an event handler, or a class. */
  runComputed(file: TreeFile, call: CallNode): void {
    this.reset();
    this.undone(() => this.eval(file, call, new Env(undefined), []));
  }

  /** The function an expression outside any running component is, if it is one. */
  handlerAt(file: TreeFile, node: TsNode): readonly Closure[] {
    this.reset();
    return alternatives(this.eval(file, node, new Env(undefined), [])).flatMap((v) => (v.k === "fn" ? [v.fn] : []));
  }

  /** Run `body` as something that may not happen, or happens any number of times. */
  private maybe<T>(body: () => T, repeat = false, branch = false): T {
    const { sure, lets, presence } = this;
    const { task } = presence;
    this.sure = false;
    const result = this.within(repeat, () => this.apart(body), branch);
    this.sure = sure;
    if (!branch && presence.task !== task) presence.mayHaveWaited(task);
    // What the branches of an `if` come to is put together where it ends
    if (!branch) this.lets = eitherLets(lets, this.lets);
    return result;
  }

  /** Run `body` as code of its own inside what runs now. */
  private within<T>(repeat: boolean, body: () => T, branch = false): T {
    const { course } = this;
    this.course = { repeat, branch, around: course };
    const result = this.presence.inPart(body);
    this.course = course;
    return result;
  }

  // ── Branches ───────────────────────────────────────────────────────────────

  /** Run `body` as what renders the branch `nodes`. */
  private inBranch<T>(nodes: readonly RenderNode[], body: () => T): T {
    const { branches } = this;
    this.branches = [...branches, nodes];
    const result = body();
    this.branches = branches;
    return result;
  }

  /** Note that only one of these is there at a time. */
  private exclusive(branches: readonly (readonly RenderNode[])[]): void {
    for (const b of branches) this.others.set(b, branches);
  }

  /** Whether a listener is never there with what is in the branch `nodes`: it is added in another branch of the same `Show`, `Match` or `if`. */
  isApart(listener: Pick<PageListener, "within">, nodes: readonly RenderNode[]): boolean {
    const others = this.others.get(nodes);
    return others !== undefined && !listener.within.includes(nodes) && listener.within.some((w) => others.includes(w));
  }

  /** Run code of which one branch runs, and leave the elements it changes as either branch may leave them. */
  private either<T>(bodies: readonly (() => T)[]): T[] {
    const fork = this.fork();
    const { lets, missing } = this;
    let after: ReadonlyMap<TsNode, readonly Read[]> | undefined;
    let waited: readonly Missing[] | undefined;
    const results = bodies.map((body) => {
      this.lets = lets;
      this.missing = missing;
      const result = this.branch(fork, body);
      waited = waited === undefined ? this.missing : both(waited, this.missing);
      after = after === undefined ? this.lets : eitherLets(after, this.lets);
      return result;
    });
    this.lets = after ?? lets;
    this.missing = waited ?? missing;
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
    const { task } = this.presence;
    const result = this.maybe(body, false, true);
    if (this.presence.task !== task) fork.waits = true;
    this.presence.task = task;
    this.forks.pop();
    const end: BranchEnd = { looks: new Map([...fork.before.keys()].map((el) => [el, this.look(el)])), taken: fork.taken, returned: undefined, since: 0 };
    if (after !== undefined) fork.ends[after] = end;
    else fork.ends.push(end);
    for (const [el, look] of fork.before) this.restore(el, look);
    for (const el of fork.taken) this.loose.add(el);
    return result;
  }

  /** Note that the last branch, or the one numbered `at`, left early, in the ways it did. */
  private leaves(fork: Fork, done: Completion, at = fork.ends.length - 1): void {
    const { fn, loop, cut } = this.began;
    const end = fork.ends[at]!;
    end.returned = done.returns;
    end.since = Math.max(fn, ...[...done.ways].map((w) => (w === "break" || w === "label" ? cut : w === "continue" ? loop : fn)));
  }

  /** Put together what the branches of a fork did. */
  private join(fork: Fork): void {
    const { ends, before } = fork;
    if (fork.waits === true) this.presence.mayHaveWaited(this.presence.task);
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
      /** Whether an element that is nowhere yet is still there after a branch left early: it, or what it is in, was made before what the branch left. */
      const outlives = (end: BranchEnd): boolean => {
        for (let at: RenderElement | undefined = el, deep = 0; at !== undefined && deep < 100; at = this.holder.get(at), deep++) {
          if (this.loose.has(at)) return (this.born.get(at)?.at ?? 0) < end.since;
        }
        return true;
      };
      const seen = ends.filter(placed);
      // One that made it and dropped it says nothing about the one on the page
      const count = seen.length > 0 ? seen : ends.filter((e) => e.returned === undefined || outlives(e));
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
      // b.textContent = "On" in one branch, b.innerHTML = "<b>Off</b>" in the other: each keeps its own.
      // A text from before the branches is the same one in each
      const nodes = new Map([...new Set(texts)].flatMap((t) => (t === undefined ? [] : [[t, this.textAt(t, el.frame)] as const])));
      return { attrs, text: undefined, children: this.joinedNodes(looks.map((l) => (l.text === undefined ? l.children : this.withText(l.children, nodes.get(l.text)!)))) };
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
    let parts = lists.map((l) => l.slice(start, l.length - end));
    // What the loop that still runs adds stays at its end of the element, where the rest of its body adds more
    const ownPart = (first: boolean): RenderNode[] => {
      const at = (p: readonly RenderNode[]): RenderNode | undefined => (first ? p[0] : p[p.length - 1]);
      const mark = parts.map((p) => { const n = at(p); return n !== undefined ? this.marks.get(n) : undefined; }).find((m) => m !== undefined && m.first === first && this.isIn(m.course));
      if (mark === undefined || (first ? start : end) > 0) return [];
      const bodies = parts.map((p) => (this.isMarked(at(p), mark) ? (at(p) as RenderRepeat).body : []));
      parts = parts.map((p) => (!this.isMarked(at(p), mark) ? p : first ? p.slice(1) : p.slice(0, -1)));
      return [this.marked(mark, this.joinedNodes(bodies))];
    };
    const before = ownPart(true);
    const after = ownPart(false);
    const middle: RenderNode[] = [];
    const given = parts.filter((p) => p.length > 0);
    const mark = given.length > 0 ? this.marks.get(given[0]![0]!) : undefined;
    // Each branch added to what the same loop adds
    if (mark !== undefined && given.every((p) => p.length === 1 && this.isMarked(p[0], mark))) middle.push(this.marked(mark, this.joinedNodes(parts.map((p) => (p[0] as Partial<RenderRepeat> | undefined)?.body ?? []))));
    else this.pushBranches(middle, parts);
    return [...one!.slice(0, start), ...before, ...middle, ...after, ...one!.slice(one!.length - end)];
  }

  /** An element's children with the text it had before them: after what loops have since added at the start. */
  private withText(children: readonly RenderNode[], text: RenderNode): readonly RenderNode[] {
    const at = children.findLastIndex((n) => this.marks.get(n)?.first === true) + 1;
    return [...children.slice(0, at), text, ...children.slice(at)];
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

  /** Whether what runs now is in this loop or `if`. */
  private isIn(course: Course): boolean {
    for (let at = this.course; at !== undefined; at = at.around) if (at === course) return true;
    return false;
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

  /** Run `body`, and leave the elements made without Fia as they were before it. */
  private undone<T>(body: () => T): T { return this.branch(this.fork(), body); }

  /** Run `body` as something that runs any number of times. */
  private often<T>(body: () => T): T {
    const { many, presence } = this;
    const { scope } = presence;
    this.many = true;
    presence.scope = {};
    const result = body();
    this.many = many;
    presence.scope = scope;
    return result;
  }

  // ── What was read once ─────────────────────────────────────────────────────

  /** Run `body` as what one or the other outcome of a condition leads to. */
  private when<T>(asked: readonly Read[], body: () => T): T {
    const { under } = this;
    this.under = readsAnd(under, asked);
    const result = body();
    this.under = under;
    return result;
  }

  /** Run `body` in another mode, for the value of `computing` or of nothing. */
  private as<T>(mode: Mode, body: () => T, computing?: Computing): T {
    const before = this.mode;
    const around = this.computing;
    this.mode = mode;
    this.computing = computing;
    const result = body();
    this.mode = before;
    this.computing = around;
    return result;
  }

  /** Run a function Fia runs for its value: a computed owns nothing. */
  private compute(mode: Mode, fn: Closure, call: CallNode, file: TreeFile, inline = false): Value {
    if (this.tracing === undefined) this.computed.add(call);
    return this.lacking(inline ? this.missing : [...this.only("parent"), ...this.without("computed", call.arguments[0] ?? call, file, ["owner"])], () => this.presence.again(() => this.presence.inPart(() => this.as(mode, () => this.guarded(fn, [], call, file, [], undefined), { call, file, fn, frame: this.frame })), true));
  }

  /** Run `body` as code that may not have what is given. */
  private lacking<T>(missing: readonly Missing[], body: () => T, content = false): T {
    const { missing: before, astray } = this;
    this.astray = !content && (astray || before.length > 0);
    this.missing = missing;
    const result = body();
    this.missing = before;
    this.astray = astray;
    return result;
  }

  /** What code that starts here, for `node`, doesn't have. */
  private without(why: Missing["why"], node: TsNode, file: TreeFile, what: readonly Missing["what"][] = ["owner", "parent"]): readonly Missing[] {
    return what.map((w) => ({ what: w, why, at: { node, file }, around: this.frame, base: this.frame, outer: this.missing }));
  }

  /** What is missing now, of one kind. */
  private only(what: Missing["what"]): readonly Missing[] {
    return this.missing.filter((m) => m.what === what);
  }

  /** Note that something was created which needs an owner or a parent. */
  private needs(what: Missing["what"], node: CallNode, file: TreeFile, el?: RenderElement): void {
    if (this.missing.length === 0 || this.tracing !== undefined || this.rerun) return;
    for (const m of this.only(what)) this.strays.push({ in: m, node, file, frame: this.frame, ...(el !== undefined ? { el } : {}) });
  }

  /** What a function run by itself returns goes to its caller. */
  private hands(v: Value, seen = new Set<Value>()): void {
    if (seen.has(v)) return;
    seen.add(v);
    if (v.k === "el") this.returned.add(v.el);
    else if (v.k === "one") for (const a of v.of) this.hands(a, seen);
    else if (v.k === "arr") this.hands(v.item, seen);
    else if (v.k === "obj") for (const p of v.props.values()) this.hands(p.value, seen);
  }

  /** Run content that Fia owns: a branch of `Show` or `Catch`, an item of `Each`. */
  private inside<T>(body: () => T): T {
    const { owned } = this;
    this.owned = {};
    const result = this.lacking(NOTHING, () => this.as(this.content, () => this.presence.again(body)));
    this.owned = owned;
    return result;
  }

  /** The mode of content Fia renders untracked: a branch of `Show`, an item of `Each`. */
  private get content(): Mode { return this.mode === "quiet" ? "quiet" : "render"; }

  /** Where `reads` end up. */
  private uses(reads: readonly Read[], as: Use["as"], node: TsNode, file: TreeFile): readonly Use[] {
    return reads.map((read) => ({ read, node, file, frame: this.frame, as }));
  }

  /** Where what an argument was made from ends up: each property of an object on its own. */
  private usesIn(v: Value, node: TsNode, file: TreeFile, as: Use["as"] = "argument"): readonly Use[] {
    const own = this.uses(readsOf(v), as, node, file);
    switch (v.k) {
      case "one": return v.of.reduce<readonly Use[]>((all, a) => [...all, ...this.usesIn(a, node, file, as).filter((u) => !all.some((x) => x.read.node === u.read.node))], []);
      case "arr": return [...own, ...this.usesIn(v.item, node, file, as)];
      case "obj": return [...own, ...[...v.props.values()].flatMap((p) => this.usesIn(p.value, p.node, p.file, as))];
      // What a computed got from outside it: $(() => `n ${now}`)
      case "sig": return [...own, ...this.usesIn(v.of, node, file, as)];
      case "el": case "fn": return [];
      default: return own;
    }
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
    const v = this.eval(file, node, env, out);
    const result = truthy(v);
    if (result === undefined && this.switches > before) this.optional = true;
    this.asked = result === undefined ? readsOf(v) : NO_READS;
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
    if (body.kind !== this.K.Block) return this.lacking(this.missing, () => this.eval(fn.file, body, env, out));
    const run = (): Completion => this.beginning(["fn", "loop", "cut"], () => this.runStatements(fn.file, (body as BlockNode).statements, env, out));
    // What an async function does after an await comes later than what follows the call
    const { presence } = this;
    const { task, path } = presence;
    const waits = this.isAsync(fn);
    // (what a generator does waits for who goes through it)
    const lazy = fn.node.asteriskToken !== undefined;
    const done = this.lacking(this.missing, () => (waits ? this.apart(run) : lazy ? presence.inPart(run, true) : run()));
    this.finished = waits && !lazy ? { task: presence.task, path } : undefined;
    presence.task = task;
    if (done.returns.length === 0) return UNDEFINED;
    return oneOf(done.ends ? done.returns : [...done.returns, UNDEFINED]);
  }

  /** Run the body of a function, a loop or a `switch`, noting when it began. */
  private beginning<T>(what: readonly (keyof Interpreter["began"])[], body: () => T): T {
    const { began } = this;
    const now = ++this.clock;
    this.began = { ...began };
    for (const w of what) this.began[w] = now;
    const result = body();
    this.began = began;
    return result;
  }

  private isAsync(fn: Closure): boolean {
    return /^(?:(?:export|default|static|public|private|protected|override)\s+)*async\b/.test(fn.node.getText(fn.file.file));
  }

  private runStatements(file: TreeFile, statements: readonly TsNode[], env: Env, out: RenderNode[]): Completion {
    const K = this.K;
    const ways = new Set<Way>();
    const done: Completion = { ...FALLS, returns: [], ways };
    let into = out;
    const { sure, course, presence } = this;
    const { path } = presence;
    /** Some paths leave here in these ways; whether they get here is decided by what came before. */
    const leave = (by: Iterable<Way>): void => {
      const all = [...by];
      if (all.some((w) => RETURNS.includes(w))) done.stops = [...done.stops, ...done.when];
      if (all.some((w) => EXITS.includes(w))) done.exits = [...done.exits, ...done.when];
      for (const w of all) ways.add(w);
    };
    const absorb = (inner: Completion): void => {
      leave(inner.ways);
      done.stops = [...done.stops, ...inner.stops];
      done.exits = [...done.exits, ...inner.exits];
      done.returns.push(...inner.returns);
      if (inner.ends) done.ends = true;
      else if (inner.mayEnd) {
        // An inner branch may have returned: what follows may not run
        done.mayEnd = true;
        done.when = [...done.when, ...inner.when];
        this.sure = false;
        this.course = { repeat: false, branch: false, around: this.course };
        presence.path = [...presence.path, {}];
        const rest: RenderNode[] = [];
        into.push({ kind: "opt", body: rest, on: inner.when });
        into = rest;
        this.under = readsAnd(this.under, inner.when.map((u) => u.read));
      }
    };
    const { gone, under } = this;
    const finish = (): Completion => {
      // if (many.value) return; return; : both ways it goes the same
      if (done.ends && alike(ways)) done.stops = [];
      if (done.ends && allExit(ways)) done.exits = [];
      this.sure = sure;
      this.course = course;
      presence.path = path;
      this.under = under;
      if (done.mayEnd) this.gone = gone;
      return done;
    };
    for (let i = 0; i < statements.length; i++) {
      const s = statements[i]!;
      if (s.kind === K.IfStatement) {
        const n = s as IfNode;
        const test = this.test(file, n.expression, env, into);
        const fork = this.fork();
        const { asked, lets, missing } = this;
        const on = this.uses(asked, "condition", n.expression, file);
        const branch = (stmt: TsNode | undefined): { nodes: RenderNode[]; done: Completion } => {
          const nodes: RenderNode[] = [];
          const inner = this.branch(fork, (): Completion => (stmt === undefined ? FALLS : this.when(asked, () => this.inBranch(nodes, () => this.runStatements(file, [stmt], env, nodes)))));
          if (inner.ends) this.leaves(fork, inner);
          return { nodes, done: inner };
        };
        if (test !== undefined) {
          const taken = test ? n.thenStatement : n.elseStatement;
          if (taken !== undefined) absorb(this.runStatements(file, [taken], env, into));
          if (done.ends) return finish();
          continue;
        }
        const a = branch(n.thenStatement);
        const afterA = this.lets;
        const missingA = this.missing;
        this.lets = lets;
        this.missing = missing;
        const b = branch(n.elseStatement);
        this.missing = a.done.ends ? this.missing : b.done.ends ? missingA : both(missingA, this.missing);
        this.lets = a.done.ends ? this.lets : b.done.ends ? afterA : eitherLets(afterA, this.lets);
        /** What `on` decides, when these are what its two sides come to. */
        const decided = (x: Completion, y: Completion): Pick<Completion, "stops" | "exits"> => {
          const both = new Set([...x.ways, ...y.ways]);
          const end = x.ends && y.ends;
          const matters = (ways: readonly Way[]): boolean => leavesBy(x, ways) || leavesBy(y, ways);
          return {
            stops: [...(matters(RETURNS) && !(end && alike(both)) ? on : []), ...x.stops, ...y.stops],
            exits: [...(matters(EXITS) && !(end && allExit(both)) ? on : []), ...x.exits, ...y.exits],
          };
        };
        if (a.done.ends !== b.done.ends) {
          // One side returned: the rest of the function belongs to the other
          const [ended, other] = a.done.ends ? [a, b] : [b, a];
          const at = a.done.ends ? 1 : 0;
          let nodes = other.nodes;
          if (other.done.mayEnd) {
            nodes = [];
            other.nodes.push({ kind: "opt", body: nodes, on: other.done.when });
          }
          const reached = other.done.when.map((u) => u.read);
          const go = (): Completion => this.when(readsAnd(asked, reached), () => this.runStatements(file, statements.slice(i + 1), env, nodes));
          const before = this.lets;
          const rest = this.branch(fork, () => this.inBranch(other.nodes, other.done.mayEnd ? () => this.within(false, go) : go), at);
          // The side that ended may go on after the loop or `switch` it left
          this.lets = eitherLets(before, this.lets);
          if (rest.ends) this.leaves(fork, rest, at);
          this.join(fork);
          this.exclusive([a.nodes, b.nodes]);
          this.pushBranches(into, [a.nodes, b.nodes], on);
          done.returns.push(...a.done.returns, ...b.done.returns, ...rest.returns);
          const through: Completion = {
            ...rest,
            ways: new Set([...other.done.ways, ...rest.ways]),
            stops: [...other.done.stops, ...(leavesBy(rest, RETURNS) ? other.done.when : []), ...rest.stops],
            exits: [...other.done.exits, ...(leavesBy(rest, EXITS) ? other.done.when : []), ...rest.exits],
          };
          const { stops, exits } = decided(ended.done, through);
          leave([...ended.done.ways, ...through.ways]);
          done.stops = [...done.stops, ...stops];
          done.exits = [...done.exits, ...exits];
          done.ends = rest.ends;
          done.mayEnd = true;
          done.when = [...done.when, ...on, ...other.done.when, ...rest.when];
          return finish();
        }
        this.join(fork);
        this.exclusive([a.nodes, b.nodes]);
        this.pushBranches(into, [a.nodes, b.nodes], on);
        absorb({
          returns: [...a.done.returns, ...b.done.returns], ends: a.done.ends && b.done.ends, mayEnd: a.done.mayEnd || b.done.mayEnd, ways: new Set([...a.done.ways, ...b.done.ways]),
          when: [...on, ...a.done.when, ...b.done.when], ...decided(a.done, b.done),
        });
      } else if (s.kind === K.Block) {
        absorb(this.runStatements(file, (s as BlockNode).statements, env, into));
      } else if (s.kind === K.ReturnStatement) {
        const value = (s as Partial<ExpressionHolder>).expression;
        done.returns.push(madeFrom(value !== undefined ? this.eval(file, value, env, into) : UNDEFINED, this.under));
        done.ends = true;
        leave(["return"]);
      } else if (s.kind === K.ThrowStatement || s.kind === K.BreakStatement || s.kind === K.ContinueStatement) {
        if (s.kind === K.ThrowStatement) this.eval(file, (s as ExpressionHolder).expression, env, into);
        done.ends = true;
        leave([s.kind === K.ThrowStatement ? "throw" : (s as TsNode & { readonly label?: TsNode }).label !== undefined ? "label" : s.kind === K.BreakStatement ? "break" : "continue"]);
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
            const inner = this.beginning(["cut"], () => this.runStatements(file, clauses.slice(from).flatMap((c) => c.statements), env, into));
            // A break ends the switch only
            const out = new Set([...inner.ways].filter((w) => w !== "break"));
            const ends = inner.ends && !inner.ways.has("break");
            absorb({ returns: inner.returns, ends, mayEnd: !ends && out.size > 0, ways: out, when: inner.stops, stops: inner.stops, exits: inner.stops });
          }
          if (done.ends) return finish();
          continue;
        }
        const branches: RenderNode[][] = [];
        let hasDefault = false;
        const fork = this.fork();
        const asked = cases.reduce((all, c) => (c === undefined ? all : readsAnd(all, readsOf(c))), readsOf(subject));
        const on = this.uses(asked, "condition", n.expression, file);
        const start = this.lets;
        let after = start;
        const { missing } = this;
        let waited: readonly Missing[] = NOTHING;
        let returns = false;
        const stops: Use[] = [];
        const left = new Set<Way>();
        for (const clause of clauses) {
          if (clause.expression === undefined) hasDefault = true;
          const nodes: RenderNode[] = [];
          this.lets = start;
          const inner = this.branch(fork, () => this.when(asked, () => this.beginning(["cut"], () => this.runStatements(file, clause.statements, env, nodes))));
          if (inner.ends && inner.returns.length > 0) this.leaves(fork, inner);
          after = eitherLets(after, this.lets);
          if (!inner.ends || inner.ways.has("break")) waited = both(waited, this.missing);
          this.missing = missing;
          done.returns.push(...inner.returns);
          for (const w of inner.ways) if (w !== "break") left.add(w);
          stops.push(...inner.stops);
          if (inner.returns.length > 0) returns = true;
          branches.push(nodes);
        }
        if (!hasDefault) {
          branches.push([]);
          this.branch(fork, () => undefined);
        }
        this.join(fork);
        this.lets = after;
        this.missing = hasDefault ? waited : both(missing, waited);
        this.pushBranches(into, branches, on);
        // A case may have returned: what follows runs in the others
        if (returns) {
          const decide = [...on, ...stops];
          absorb({ returns: [], ends: false, mayEnd: true, ways: left, when: decide, stops: decide, exits: decide });
        } else leave(left);
      } else if (s.kind === K.TryStatement) {
        const n = s as TryNode;
        const { missing } = this;
        const attempt = (): Completion => this.runStatements(file, [n.tryBlock], env, into);
        const tried = this.apart(() => (n.catchClause !== undefined ? presence.inPart(attempt) : attempt()));
        absorb(tried);
        if (n.catchClause !== undefined) {
          const nodes: RenderNode[] = [];
          const caught = n.catchClause.block;
          const through = tried.ends ? NOTHING : this.missing;
          this.missing = both(missing, this.missing);
          const inner = this.maybe(() => this.runStatements(file, [caught], env, nodes));
          this.missing = inner.ends ? through : both(through, this.missing);
          done.returns.push(...inner.returns);
          leave(inner.ways);
          done.stops = [...done.stops, ...inner.stops];
          done.exits = [...done.exits, ...inner.exits];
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
          } else {
            this.eval(file, n.initializer, env, into);
            // for (count.value of [1, 2]) ...
            if (n.kind !== K.ForStatement) this.changes(file, n.initializer, env);
          }
        }
        let single = false;
        let on: readonly Use[] = [];
        if (n.expression !== undefined) {
          const items = this.eval(file, n.expression, env, into);
          const each = n.kind === K.ForOfStatement ? this.eachOf(file, n, items) : undefined;
          if (each !== undefined) {
            const [d] = (n.initializer as ListNode).declarations;
            for (const item of each) {
              const round = new Env(env, this.many);
              this.bind(file, d!, item, round, into);
              this.runStatements(file, [n.statement], round, into);
            }
            continue;
          }
          on = this.uses(this.reach(items, undefined, n.expression, file), "list", n.expression, file);
          if (n.kind === K.ForOfStatement && /^for\s+await\b/.test(n.getText(file.file))) this.stirs(n, file);
          single = n.kind === K.ForOfStatement && items.k === "arr" && items.single === true;
          const list = n.initializer as Partial<ListNode> | undefined;
          const loopVar = n.kind === K.ForOfStatement ? list?.declarations?.[0] : undefined;
          if (loopVar !== undefined && items.k === "arr") this.bind(file, loopVar, madeFrom(this.itemOf(items, items.item), on.map((u) => u.read)), env, into);
          else if (loopVar?.name?.kind === K.Identifier && this.computing !== undefined) this.bind(file, loopVar, this.itemOf(items, env.get(loopVar) ?? UNKNOWN), env, into);
        }
        if (n.condition !== undefined) on = [...on, ...this.uses(readsOf(this.eval(file, n.condition, env, nodes)), "list", n.condition, file)];
        // for await (const line of lines) ...
        if (/^for\s+await\b/.test(n.getText(file.file))) { this.awaited(n, file); presence.waits([]); }
        // (the next round of a loop that waits runs later: the elements around it may have their place by then)
        const round = <T>(run: () => T): T => (this.watched && this.waitsIn(n, file) ? this.presence.again(run) : run());
        const body = (into: RenderNode[]): Completion => this.often(() => round(() => this.maybe(() => this.when(on.map((u) => u.read), () => this.beginning(["loop", "cut"], () => this.runStatements(file, [n.statement], env, into))), true)));
        const { missing } = this;
        const inner = body(nodes);
        // An await in one round comes before all of the next
        if (this.missing !== missing && (!inner.ends || inner.ways.has("continue"))) {
          const { settling } = this;
          this.settling = true;
          this.undone(() => body([]));
          this.settling = settling;
        }
        const always = !inner.ways.has("break") && !inner.ways.has("continue") && (n.kind === K.DoStatement || this.runsOnce(file, n));
        this.missing = always && !inner.ends ? this.missing : inner.ends && !inner.ways.has("break") && !inner.ways.has("continue") ? missing : both(missing, this.missing);
        done.returns.push(...inner.returns);
        // for (...) { p("x"); if (full.value) break; }
        this.push(into, { kind: "repeat", body: nodes, single, on: [...on, ...inner.exits] });
        const left = new Set([...inner.ways].filter((w) => w !== "break" && w !== "continue"));
        // Whether what follows the loop runs is up to what returns in it, not to what goes on with it
        const decide = [...on, ...inner.stops];
        if (inner.returns.length > 0) absorb({ returns: [], ends: false, mayEnd: true, ways: left, when: decide, stops: decide, exits: decide });
        else leave(left);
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

  /** The function goes on after an `await`, when whatever owned its start has finished. */
  private awaited(node: TsNode, file: TreeFile): void {
    // (an await that finds both the owner and the parent already gone from this function's own awaits changes nothing; an effect's body starts with an owner, though, so after its first await only the parent is gone)
    if (this.missing.length === 2 && this.missing.every((m) => m.why === "await" && m.base === this.frame) && this.only("owner").length > 0 && this.only("parent").length > 0) return;
    // (the top level of a module has neither before it either)
    let fn = node.parent;
    while (fn !== undefined && !this.isFunction(fn)) fn = fn.parent;
    if (fn !== undefined) this.missing = this.without("await", node, file);
  }

  /** Whether a list certainly has an item: `[1, 2]`. */
  hasItems(node: TsNode): boolean {
    const list = this.unwrap(node);
    return list.kind === this.K.ArrayLiteralExpression && (list as ArrayNode).elements.some((e) => e.kind !== this.K.SpreadElement);
  }

  /** The elements a `for`…`of` goes through, one after another, when the source says which they are and nothing in it leaves a round early. */
  private eachOf(file: TreeFile, n: LoopNode, items: Value): readonly Value[] | undefined {
    const { K } = this;
    if (!this.watched || n.initializer?.kind !== K.VariableDeclarationList || /^for\s+await\b/.test(n.getText(file.file))) return undefined;
    const each = this.presence.each(items, n.expression !== undefined && this.unwrap(n.expression).kind === K.ArrayLiteralExpression);
    const leaves = (s: TsNode): boolean => {
      if (s.kind === K.BreakStatement || s.kind === K.ContinueStatement || s.kind === K.ReturnStatement || s.kind === K.ThrowStatement || s.kind === K.AwaitExpression || /^yield\b/.test(s.getText(file.file))) return true;
      let found = false;
      s.forEachChild((c) => { found ||= leaves(c); });
      return found;
    };
    return each === undefined || leaves(n.statement) ? undefined : each;
  }

  /** Whether a loop certainly runs once: `for (let i = 0; i < 3; i++)`. */
  runsOnce(file: TreeFile, n: LoopNode): boolean {
    const { K } = this;
    if (n.kind === K.ForOfStatement) return n.expression !== undefined && this.hasItems(n.expression);
    const [first, ...more] = n.kind === K.ForStatement && n.initializer?.kind === K.VariableDeclarationList ? (n.initializer as ListNode).declarations : [];
    const { condition } = n;
    if (first?.name === undefined || first.initializer?.kind !== K.NumericLiteral || more.length > 0 || condition?.kind !== K.BinaryExpression) return false;
    const { left, operatorToken, right } = condition as BinaryNode;
    if (left.kind !== K.Identifier || right.kind !== K.NumericLiteral || left.getText(file.file) !== first.name.getText(file.file)) return false;
    const [from, to] = [Number(first.initializer.getText(file.file)), Number(right.getText(file.file))];
    const op = operatorToken.getText(file.file);
    return op === "<" ? from < to : op === "<=" ? from <= to : op === ">" ? from > to : op === ">=" && from >= to;
  }

  private isLoop(n: TsNode): boolean {
    const K = this.K;
    return n.kind === K.ForStatement || n.kind === K.ForInStatement || n.kind === K.ForOfStatement || n.kind === K.WhileStatement || n.kind === K.DoStatement;
  }

  private push(out: RenderNode[], node: RenderNode): void {
    if ((node.kind === "opt" || node.kind === "repeat") && node.body.length === 0) return;
    out.push(node);
  }

  /** `on`: what was read once to decide between them. `when`: what decides between them, given the one branch that renders something, or undefined when several do. */
  private pushBranches(out: RenderNode[], branches: readonly (readonly RenderNode[])[], on: readonly Use[] = [], when?: (only: number | undefined) => When): void {
    const full = branches.filter((b) => b.length > 0);
    if (full.length === 0) return;
    if (full.length === 1 && branches.length === 2) out.push({ kind: "opt", body: full[0]!, on, ...(when !== undefined ? { when: when(branches.indexOf(full[0]!)) } : {}) });
    else out.push({ kind: "alt", branches, on, ...(when !== undefined ? { when: when(undefined) } : {}) });
  }

  // ── Names ──────────────────────────────────────────────────────────────────

  private declare(file: TreeFile, list: ListNode, env: Env, out: RenderNode[]): void {
    const constant = this.isConst(file, list);
    for (const d of list.declarations) {
      const value = d.initializer !== undefined ? this.eval(file, d.initializer, env, out) : UNKNOWN;
      if (constant) this.bind(file, d, value, env, out);
      else {
        this.bindUnknown(file, d, env, value);
        this.assigned(d, value, false);
      }
    }
  }

  /** A variable gets a value; `adds`: made from the one it had too. */
  private assigned(decl: TsNode, value: Value, adds: boolean): void {
    // An object in a store shows what is there now, whichever variable holds it
    const reads = value.store !== undefined ? NO_READS : readsAnd(readsOf(value), this.under);
    const before = this.lets.get(decl) ?? NO_READS;
    if (reads.length === 0 && (adds || before.length === 0)) return;
    this.lets = new Map(this.lets).set(decl, adds ? readsAnd(before, reads) : reads);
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
      if (this.watched) this.presence.holds(v, d, file);
      return;
    }
    const taken = new Set<string>();
    for (const el of (name as PatternNode).elements) {
      if (el.name === undefined) continue;
      if (name.kind === K.ObjectBindingPattern) {
        const key = this.propertyKey(file, el.propertyName ?? el.name);
        if (el.dotDotDotToken !== undefined) {
          this.stirsCopying(this.rest(v, taken), el, file);
          this.bind(file, el, madeFrom(this.rest(v, taken), this.reach(v, undefined, el, file)), env, out);
          continue;
        }
        if (key !== undefined) taken.add(key);
        this.stirsReading(v, key, el, file);
        this.bind(file, el, this.access(v, key, key === undefined ? UNKNOWN : this.property(v, key), el, file), env, out);
      } else {
        const i = (name as PatternNode).elements.indexOf(el);
        const item = el.dotDotDotToken !== undefined ? UNKNOWN : v.k === "arr" ? v.items !== undefined ? v.items[i] ?? UNDEFINED : v.item : v.k === "obj" && v.props.has("length") ? this.property(v, String(i)) : UNKNOWN;
        this.bind(file, el, this.access(v, undefined, item, el, file), env, out);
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
    const typed = file.types.get(node);
    return typed === undefined ? v : knownAs(typed, v);
  }

  /** Bind a declaration to what its type says: parameters of a component run on its own, `let`. */
  private bindUnknown(file: TreeFile, d: BindingNode, env: Env, value?: Value): void {
    const name = d.name;
    if (name === undefined) return;
    if (name.kind === this.K.Identifier) {
      // A signal or function held by `let` is still one; other values may change
      const kept = value !== undefined && (value.k === "sig" || value.k === "el" || (this.watched && this.presence.isAnswer(value) && !this.assignedIn(file).has(name.getText(file.file)))) ? value : undefined;
      if (kept !== undefined && this.watched) this.presence.holds(kept, d, file);
      env.set(d, (kept !== undefined ? unnamed(kept) : undefined) ?? file.types.get(name) ?? UNKNOWN);
      return;
    }
    for (const el of (name as PatternNode).elements) {
      if (name.kind === this.K.ObjectBindingPattern && el.name !== undefined) this.stirsReading(UNKNOWN, this.propertyKey(file, el.propertyName ?? el.name), el, file);
      this.bindUnknown(file, el, env);
    }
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
    if ((v.k === "el" || v.k === "one" || v.k === "dom") && this.watched) this.presence.mentions(v, id, file, this.assignedIn(file).has(id.getText(file.file)));
    if (this.tracing !== undefined && isSwitch(v)) this.switches++;
    return v;
  }

  private readName(file: TreeFile, id: TsNode, env: Env): Value {
    const name = id.getText(file.file);
    if (name === "undefined") return UNDEFINED;
    const decl = this.declarationOf(file, id);
    if (decl === undefined) return file.types.get(id) ?? UNKNOWN;
    const made = this.lets.get(decl);
    const local = env.get(decl);
    if (local !== undefined) return made !== undefined ? madeFrom(local, made) : local;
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
      const { frame, tracing, given, mode, under, follows, computing, many, missing } = this;
      // (what its own module's run says)
      this.missing = NOTHING;
      this.many = false;
      this.tracing = undefined;
      this.given = undefined;
      this.computing = undefined;
      this.frame = undefined;
      this.mode = "render";
      this.under = NO_READS;
      const { initializer } = d;
      value = this.presence.quietly(() => this.eval(file, initializer, new Env(undefined), []));
      this.frame = frame;
      this.tracing = tracing;
      this.given = given;
      this.mode = mode;
      this.under = under;
      this.follows = follows;
      this.computing = computing;
      this.many = many;
      this.missing = missing;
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
        return this.eval(file, (node as ExpressionHolder).expression, env, out);
      case K.AwaitExpression: {
        const v = this.eval(file, (node as ExpressionHolder).expression, env, out);
        this.awaited(node, file);
        this.presence.waits(this.awaitedCalls(file, (node as ExpressionHolder).expression));
        this.stirs(node, file);
        return v;
      }
      case K.NonNullExpression: {
        const v = this.eval(file, (node as ExpressionHolder).expression, env, out);
        return oneOf(alternatives(v).filter((a) => !(a.k === "lit" && (a.v === undefined || a.v === null))));
      }
      case K.VoidExpression:
        this.eval(file, (node as ExpressionHolder).expression, env, out);
        return UNDEFINED;
      case K.TemplateExpression: {
        const t = node as TemplateNode;
        return joined([lit(t.head.text), ...t.templateSpans.flatMap((span) => [this.eval(file, span.expression, env, out), lit(span.literal.text)])]);
      }
      case K.ArrowFunction:
      case K.FunctionExpression:
        return { k: "fn", fn: { file, node: node as FnNode, env } };
      case K.ObjectLiteralExpression:
        return this.evalObject(file, node as ObjectNode, env, out);
      case K.ArrayLiteralExpression: {
        const { elements } = node as ArrayNode;
        const spreads = elements.some((e) => e.kind === K.SpreadElement);
        let reads = NO_READS;
        const items = elements.map((e) => {
          if (e.kind !== K.SpreadElement) return this.eval(file, e, env, out);
          const inner = this.eval(file, (e as ExpressionHolder).expression, env, out);
          reads = readsAnd(reads, this.reach(inner, undefined, e, file));
          return inner.k === "arr" ? inner.item : UNKNOWN;
        });
        return madeFrom({ k: "arr", single: elements.length < 2 && !spreads, item: oneOf(items), ...(spreads ? {} : { items }) }, reads);
      }
      case K.PropertyAccessExpression: {
        const a = node as AccessNode;
        const object = this.eval(file, a.expression, env, out);
        const name = a.name.getText(file.file);
        this.stirsReading(object, name, node, file);
        const v = this.assumed(object, name, file, node) ?? this.access(object, name, this.refine(file, node, this.property(object, name)), node, file);
        if ((v.k === "el" || v.k === "one" || v.k === "dom") && this.watched) this.presence.mentions(v, node, file, this.assignedProperties().has(name));
        if (this.tracing !== undefined && object.k !== "event" && object.k !== "dom" && object.k !== "el" && isSwitch(v) && !DOM_STATE.has(name)) this.switches++;
        return v;
      }
      case K.ElementAccessExpression: {
        const a = node as ElementAccessNode;
        const object = this.eval(file, a.expression, env, out);
        const key = this.eval(file, a.argumentExpression, env, out);
        if (key.k !== "num") this.stirsReading(object, key.k === "lit" ? String(key.v) : undefined, node, file);
        if (object.k === "obj" && (key.k === "str" || key.k === "lit") && key.key === true) {
          // { ArrowUp: up, ArrowDown: down }[e.key]
          for (const name of object.props.keys()) this.tracing?.keys.add(name);
          if (key.k === "str" && !object.open) return oneOf([...[...object.props.values()].map((p) => p.value), UNDEFINED]);
        }
        const at = key.k === "lit" && typeof key.v === "number" && object.k === "arr" ? object.items?.[key.v] : undefined;
        const v = at ?? (key.k === "lit" && (typeof key.v === "string" || (typeof key.v === "number" && object.k === "obj")) ? this.property(object, String(key.v)) : object.k === "arr" ? oneOf([object.item, UNDEFINED]) : UNKNOWN);
        if (this.watched) this.presence.mentions(v, node, file, this.presence.each(object) === undefined);
        return madeFrom(this.access(object, key.k === "lit" ? String(key.v) : undefined, this.refine(file, node, v), node, file), readsOf(key));
      }
      case K.ConditionalExpression: {
        const c = node as ConditionalNode;
        const test = this.test(file, c.condition, env, out);
        if (test !== undefined) return this.eval(file, test ? c.whenTrue : c.whenFalse, env, out);
        const { asked } = this;
        const a: RenderNode[] = [];
        const b: RenderNode[] = [];
        const values = this.either([() => this.when(asked, () => this.inBranch(a, () => this.eval(file, c.whenTrue, env, a))), () => this.when(asked, () => this.inBranch(b, () => this.eval(file, c.whenFalse, env, b)))]);
        this.exclusive([a, b]);
        this.pushBranches(out, [a, b], this.uses(asked, "condition", c.condition, file));
        return madeFrom(oneOf(values), asked);
      }
      case K.BinaryExpression:
        return this.evalBinary(file, node as BinaryNode, env, out);
      case K.PrefixUnaryExpression:
      case K.PostfixUnaryExpression: {
        const u = node as UnaryNode;
        const v = this.eval(file, u.operand, env, out);
        if (u.operator === K.PlusPlusToken || u.operator === K.MinusMinusToken) {
          this.writes(file, u.operand, undefined, env);
          this.changes(file, u.operand, env);
        }
        if (u.operator === K.ExclamationToken) {
          const t = truthy(v);
          return t === undefined ? madeFrom(BOOLEAN, readsOf(v)) : lit(!t);
        }
        if (u.operator === K.MinusToken && v.k === "lit" && typeof v.v === "number") return madeFrom(lit(-v.v), readsOf(v));
        return madeFrom(NUMBER, readsOf(v));
      }
      case K.CallExpression:
        return this.evalCall(file, node as CallNode, env, out);
      case K.NewExpression: {
        const n = node as NewNode;
        const args = (n.arguments ?? []).map((arg) => this.eval(file, arg, env, out));
        const reads = args.reduce((all, a, i) => readsAnd(all, this.reach(a, undefined, n.arguments![i]!, file)), NO_READS);
        // new Set(["Enter", " "])
        const made = n.expression.getText(file.file);
        if (args[0]?.k === "arr" && made === "Set") return args[0];
        if (!PLAIN_CLASSES.has(made)) {
          this.stirs(node, file);
          if (this.watched) this.presence.hands(args, node, file);
        }
        return madeFrom(file.types.get(node) ?? { k: "?", is: "obj" }, reads);
      }
      case K.DeleteExpression:
        this.eval(file, (node as ExpressionHolder).expression, env, out);
        this.writes(file, (node as ExpressionHolder).expression, undefined, env);
        this.changes(file, (node as ExpressionHolder).expression, env);
        return BOOLEAN;
      default: {
        if (this.isFunction(node) || node.kind === K.ClassExpression) return UNKNOWN;
        let reads = NO_READS;
        node.forEachChild((c) => { reads = readsAnd(reads, readsOf(this.eval(file, c, env, out))); });
        if (node.kind === K.TaggedTemplateExpression) this.stirs(node, file);
        // What the type of a value is doesn't change
        return madeFrom(file.types.get(node) ?? UNKNOWN, node.kind === K.TypeOfExpression ? NO_READS : reads);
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
      const asked = readsOf(left);
      const always = op === K.QuestionQuestionToken ? alts.every(nullish) : truthy(left) === (op === K.AmpersandAmpersandToken);
      const body: RenderNode[] = [];
      const right = always ? this.eval(file, n.right, env, out) : this.either([() => UNDEFINED, () => this.when(asked, () => this.eval(file, n.right, env, body))])[1]!;
      if (always) return right;
      this.push(out, { kind: "opt", body, on: this.uses(asked, "condition", n.left, file) });
      return madeFrom(oneOf([...keep, right]), asked);
    }
    if (op === K.EqualsToken) {
      const value = this.eval(file, n.right, env, out);
      if (n.left.kind === K.PropertyAccessExpression || n.left.kind === K.ElementAccessExpression) this.assign(file, n.left, value, n.right, env, out);
      this.writes(file, n.left, value, env, n.right);
      this.changes(file, n.left, env);
      this.assignsName(file, n.left, value, false);
      // `saved = el` lets later code change it
      this.escape(value);
      if (value.k === "fn" && this.watched && !/\.on[a-z]+$/.test(n.left.getText(file.file))) this.presence.handsFunction(value.fn);
      return value;
    }
    if (op >= K.FirstCompoundAssignment && op <= K.LastCompoundAssignment) {
      const before = this.eval(file, n.left, env, out);
      const value = this.eval(file, n.right, env, out);
      this.writes(file, n.left, undefined, env);
      this.changes(file, n.left, env);
      this.assignsName(file, n.left, value, true);
      return madeFrom(file.types.get(n) ?? UNKNOWN, readsAnd(readsOf(before), readsOf(value)));
    }
    if (op === K.InstanceOfKeyword) return this.isInstance(this.eval(file, n.left, env, out), n.right.getText(file.file));
    const left = this.eval(file, n.left, env, out);
    const right = this.eval(file, n.right, env, out);
    const reads = readsAnd(readsOf(left), readsOf(right));
    if (op === K.PlusToken) {
      if (left.k === "lit" && right.k === "lit" && (typeof left.v === "string" || typeof right.v === "string")) return madeFrom(lit(String(left.v) + String(right.v)), reads);
      if (left.k === "lit" && right.k === "lit" && typeof left.v === "number" && typeof right.v === "number") return madeFrom(lit(left.v + right.v), reads);
      const stringy = (v: Value): boolean => v.k === "str" || (v.k === "lit" && typeof v.v === "string");
      return stringy(left) || stringy(right) ? joined([left, right]) : madeFrom(file.types.get(n) ?? UNKNOWN, reads);
    }
    if (op === K.EqualsEqualsEqualsToken || op === K.ExclamationEqualsEqualsToken || op === K.EqualsEqualsToken || op === K.ExclamationEqualsToken) {
      const equal = this.compares(left, right);
      return equal === undefined ? madeFrom(BOOLEAN, reads) : lit(equal === (op === K.EqualsEqualsEqualsToken || op === K.EqualsEqualsToken));
    }
    if (op === K.AsteriskToken && left.k === "lit" && right.k === "lit" && typeof left.v === "number" && typeof right.v === "number") return lit(left.v * right.v);
    if (op === K.CommaToken) return right;
    return madeFrom(file.types.get(n) ?? UNKNOWN, reads);
  }

  /** `name = value`, for a variable. */
  private assignsName(file: TreeFile, target: TsNode, value: Value, adds: boolean): void {
    const n = this.unwrap(target);
    const decl = n.kind === this.K.Identifier ? this.declarationOf(file, n) : undefined;
    if (decl !== undefined) this.assigned(decl, value, adds);
  }

  // ── What is read once ──────────────────────────────────────────────────────

  /** Note that a signal, or a store property that can change, is read. */
  private reading(node: TsNode, file: TreeFile, of: Read["of"]): readonly Read[] {
    if (this.mode === "computed") this.follows = true;
    return this.mode === "render" && this.tracing === undefined ? [{ node, file, frame: this.frame, of }] : NO_READS;
  }

  /** What reading `key` of `v` depends on; any of it when undefined. */
  private reach(v: Value, key: string | undefined, node: TsNode, file: TreeFile): readonly Read[] {
    if (v.k === "one") return v.of.reduce<readonly Read[]>((all, a) => readsAnd(all, this.reach(a, key, node, file)), NO_READS);
    if (v.k === "sig") {
      if (key !== "value") return v.reads ?? NO_READS;
      const stuck = readsAnd(v.reads ?? NO_READS, readsIn(v.of));
      if (v.writable || v.changes === true) return readsAnd(stuck, this.reading(node, file, "signal"));
      if (v.changes === undefined && this.mode === "computed" && this.follows === false) this.follows = undefined;
      return stuck;
    }
    const { store } = v;
    if (store === undefined) return v.reads ?? NO_READS;
    if (key === "$raw") return NO_READS;
    const changes = store.all || (key === undefined ? store.keys.size > 0 : store.keys.has(key));
    const now = changes ? this.reading(node, file, "store") : NO_READS;
    // Reading a store again gives what is in it by then: only rendering doesn't
    if (this.mode !== "render") return NO_READS;
    // rows.length: that is what goes stale, whether or not store.rows is replaced
    return readsAnd(now.length > 0 ? (v.reads ?? NO_READS).filter((r) => r.of !== "store") : v.reads ?? NO_READS, now);
  }

  /** `value`, read from `object`. */
  private access(object: Value, key: string | undefined, value: Value, node: TsNode, file: TreeFile): Value {
    const reads = this.reach(object, key, node, file);
    // The same in every object it may be: { text: `n ${count.value}`, kind: "x" }.kind
    if (value.k === "lit" && value.reads === undefined && alternatives(object).every((o) => o.k === "obj")) return value;
    const made = madeFrom(key === "value" && object.k === "sig" ? fresh(value) : value, reads);
    const stores = alternatives(object).flatMap((o) => (o.store !== undefined ? [o.store] : []));
    if (stores.length === 0 || key === "$raw") return made;
    const inner = (a: Value): Store => {
      const nested = key === undefined ? undefined : stores.map((s) => s.nested.get(key)).find((s) => s !== undefined);
      const all = a.k === "arr" && stores.some((s) => s.all || (key !== undefined && s.keys.has(key)));
      return nested ?? { all, keys: new Set(), nested: new Map(), ...(stores.some((s) => s.item) || inList ? { item: true } : {}) };
    };
    const inList = stores.some((s) => s.all);
    const held = inStore(made, inner);
    const own = alternatives(object).find((o) => o.own !== undefined)?.own;
    return own === undefined ? held : ownedBy(held, own);
  }

  /** `item`, one of the items of `list`, which a computed goes through: one in a store can be written there. */
  private itemOf(list: Value | undefined, item: Value): Value {
    if (this.computing === undefined || list?.store === undefined || !(list.store.all || list.store.item === true)) return item;
    const held = inStore(item, () => ({ all: false, keys: new Set(), nested: new Map(), item: true }));
    return list.own === undefined ? held : ownedBy(held, list.own);
  }

  /** A new list with items of `list`, of which only the type is known. */
  private copyOf(list: Value, typed: Value): Value {
    return typed.k === "arr" ? { ...typed, item: this.itemOf(list, typed.item) } : typed;
  }

  // ── What computeds write ───────────────────────────────────────────────────

  /** Note that `target` is assigned, if it is part of a signal or a store and a computed runs. */
  private changes(file: TreeFile, target: TsNode, env: Env): void {
    this.stirsBy(file, target, env);
    if (this.computing === undefined || this.tracing !== undefined) return;
    const K = this.K;
    const n = this.unwrap(target);
    // [count.value, store.name] = pair; ({ name: store.name = "none" } = user)
    if (n.kind === K.ArrayLiteralExpression) for (const e of (n as ArrayNode).elements) this.changes(file, e.kind === K.SpreadElement ? (e as ExpressionHolder).expression : e, env);
    else if (n.kind === K.ObjectLiteralExpression) {
      for (const p of (n as ObjectNode).properties) {
        const to = p.kind === K.PropertyAssignment ? p.initializer : p.kind === K.SpreadAssignment ? p.expression : undefined;
        if (to !== undefined) this.changes(file, to, env);
      }
    } else if (n.kind === K.BinaryExpression && (n as BinaryNode).operatorToken.kind === K.EqualsToken) this.changes(file, (n as BinaryNode).left, env);
    else if (n.kind === K.PropertyAccessExpression || n.kind === K.ElementAccessExpression) {
      const { expression } = n as ExpressionHolder;
      const object = this.eval(file, expression, env, []);
      const at = n.kind === K.ElementAccessExpression ? this.eval(file, (n as ElementAccessNode).argumentExpression, env, []) : undefined;
      const key = at === undefined ? (n as AccessNode).name.getText(file.file) : at.k === "lit" ? String(at.v) : undefined;
      this.changed(object, key, n, alternatives(object).some((o) => o.k === "sig") ? this.unwrap(expression) : n, file);
    }
  }

  /** Note a write to `key` of `object`, when that is certainly one to a signal or a store others can see. */
  private changed(object: Value, key: string | undefined, node: TsNode, what: TsNode, file: TreeFile): void {
    const { computing } = this;
    this.stirs(node, file);
    if (computing === undefined || this.tracing !== undefined || this.settling) return;
    const there = alternatives(object).filter((o) => !(o.k === "lit" && (o.v === undefined || o.v === null)));
    const isWritten = (o: Value): boolean => {
      if (o.own === computing) return false;
      if (o.k === "sig") return o.writable && key === "value";
      return o.store !== undefined && key !== "$raw" && (o.store.all || o.store.item === true || (key === undefined ? o.store.keys.size > 0 : o.store.keys.has(key)));
    };
    if (there.length > 0 && there.every(isWritten)) this.impure.push({ in: computing, node, what, file, frame: this.frame });
  }

  /** Note that a method of the JavaScript library changes a list or an object in a store. */
  private changedBy(name: string, call: CallNode, file: TreeFile, receiver: Value | undefined, args: readonly Value[]): void {
    if (STARTS_EVENTS.has(name) || name === "assign" || (MUTATORS.has(name) && (receiver === undefined || alternatives(receiver).some((a) => a.k === "sig" || a.k === "?" || a.store !== undefined)))) this.stirs(call, file);
    if (READS_ALL.has(name) && args[0] !== undefined) this.stirsCopying(args[0], call, file);
    if (this.computing === undefined) return;
    const callee = this.unwrap(call.expression);
    if (MUTATORS.has(name) && receiver !== undefined && callee.kind === this.K.PropertyAccessExpression) {
      if (alternatives(receiver).every((r) => r.k !== "sig" && (r.store === undefined || r.store.all || r.store.item === true))) this.changed(receiver, undefined, call, (callee as AccessNode).expression, file);
    } else if (name === "assign" && args[0] !== undefined && callee.getText(file.file) === "Object.assign") this.changed(args[0], undefined, call, call.arguments[0]!, file);
  }

  /** What can change in the store `$(initial, ...keys)` makes. */
  private storeOf(initial: Value | undefined, keys: readonly Value[], all: boolean): Store {
    const writable = new Set(keys.flatMap((k) => (k.k === "lit" ? [String(k.v)] : [])));
    const nested = new Map<string, Store>();
    if (initial?.k === "obj") {
      for (const [key, { value }] of initial.props) {
        const object = value.k === "obj" || value.k === "arr" || (value.k === "?" && value.is === "obj");
        if (object) nested.set(key, this.storeOf(value, [], value.mut === true || (value.k === "arr" && (all || writable.has(key)))));
        else if (value.mut === true) writable.add(key);
      }
    }
    return { all, keys: writable, nested };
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
    const of = elementIn(object);
    if (prop !== undefined && CONTENT_PROPS.has(prop) && of !== undefined && this.watched) {
      if (prop === "outerHTML" || prop === "outerText") this.presence.removes(of, left, file, this.frame);
      else if (prop !== "nodeValue") this.presence.empties(of, left, file);
    }
    if (prop !== undefined && CONTENT_PROPS.has(prop) && this.tracing === undefined && this.fill(file, left, prop, object, node, value, env, out)) return;
    if (prop === "className") this.noteFoundSet(object, node, value);
    // found[0] = other; found.length = 0
    this.presence.reorders(object);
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
    if (name === "class") this.noteClassSet(el, node, value);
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
    if (this.tracing !== undefined && this.watched) this.presence.makesUnseen(call);
    if (this.tracing !== undefined || of?.k !== "lit" || typeof of.v !== "string") return undefined;
    const svg = name === "createElementNS" && !(args[0]?.k === "lit" && /xhtml/.test(String(args[0].v)));
    if (svg && !(args[0]?.k === "lit" && /svg/.test(String(args[0].v)))) return undefined;
    const el: Growing = {
      kind: "element", tag: `${svg ? "svg" : "html"}:${svg ? of.v : of.v.toLowerCase()}`, call, file, frame: this.frame, attrs: new Map(), open: false, text: undefined, onclick: undefined,
      children: [], native: [], escaped: false, made: "dom", uses: [], ...(this.gone.size > 0 ? { gone: this.gone } : {}),
    };
    this.visited.add(call);
    this.bear(el);
    this.loose.add(el);
    if (this.watched) this.presence.created(el);
    return { k: "el", el };
  }

  private bear(el: RenderElement, among?: RenderNode[]): void { this.born.set(el, { at: ++this.clock, course: this.course, among, within: this.owned }); }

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
    this.place(nodes);
    const list = this.added(el.children, this.path(el), nodes, first);
    el.children.length = 0;
    for (const n of list) el.children.push(n);
  }

  private place(nodes: readonly RenderNode[]): void {
    for (const n of nodes) {
      if (n.kind === "element") this.placed.add(n);
      else if (n.kind === "alt") for (const b of n.branches) this.place(b);
      else if (n.kind !== "opaque") this.place(n.body);
    }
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
    for (const [i, a] of args.entries()) if (a.k === "fn") this.started(file, call, name, args, i, () => this.callback(a, [], call, file, []));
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
        this.stirsCopying(spread, p, file);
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
    return v.k === "lit" || v.k === "arr" || v.k === "obj" ? v : { k: "str", ...(v.k === "str" && v.form !== undefined ? { form: v.form } : {}), made: { node: p.node, file: p.file, frame: el.frame } };
  }

  // ── Calls ──────────────────────────────────────────────────────────────────

  /** Run a function with `args`, appending what it renders to `out`. */
  private run(fn: Closure, args: readonly Value[], out: RenderNode[]): Value {
    const env = new Env(fn.env, this.many);
    const { under } = this;
    this.under = NO_READS;
    fn.node.parameters.forEach((p, i) => {
      if (p.dotDotDotToken !== undefined) this.bind(fn.file, p, { k: "arr", item: oneOf(args.slice(i)) }, env, out);
      else this.bind(fn.file, p, args[i] ?? UNDEFINED, env, out);
    });
    const value = this.runBody(fn, env, out);
    this.under = under;
    return value;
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
    if (v.k === "?") {
      out.push({ kind: "opaque", call, file, frame: this.frame, why: "param" });
      this.stirs(call, file);
    }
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
    if (fn.node.body === undefined) {
      this.declared(fn, call, file, args[0], direct ? call.arguments[0] : undefined);
      if (this.watched) this.presence.hands(args, call, file);
      this.stirs(call, file);
    }
    if (name !== undefined && this.isRecursion(fn.node, call, this.frame)) {
      if (this.watched) this.presence.hands(args, call, file);
      const value = this.runAgain(fn, args, call, file, name, direct);
      this.stirs(call, file);
      const node: RenderOpaque = { kind: "opaque", call, file, frame: this.frame, why: "recursion" };
      const cut: SelfCall = { fn, args, call, file, name, direct };
      this.selfCalls.set(node, cut);
      this.cuts.set(node, cut);
      out.push(node);
      return value;
    }
    if (this.budget <= 0 || this.depth >= MAX_DEPTH) {
      out.push({ kind: "opaque", call, file, frame: this.frame, why: "budget" });
      if (!this.settling) this.lose(call, file, "limit");
      if (this.watched) this.presence.hands([{ k: "fn", fn }, ...args], call, file);
      this.stirs(call, file);
      if (this.follows === false) this.follows = undefined;
      return UNKNOWN;
    }
    const frame = this.frame;
    if (name !== undefined) this.frame = { call, file, fn: fn.node, fnFile: fn.file, name, direct, parent: frame };
    this.depth++;
    const start = out.length;
    this.finished = undefined;
    const value = this.run(fn, args, out);
    this.presence.settles(call, this.finished !== undefined && this.isAsync(fn) ? [this.finished] : []);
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
    const { frame, budget, sure, gone, rerun } = this;
    const outer = frame?.parent;
    const visited = new Set(this.visited);
    const executed = new Set(this.executed);
    const todo = cut.map((n) => this.selfCalls.get(n)!);
    const done = [ran];
    let result = true;
    this.settling = true;
    this.rerun = true;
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
    this.rerun = rerun;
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
      if (n.kind === "opaque") return this.selfCalls.has(n) && found.push(n) > 0;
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
      case "str": return b.k === "str" && a.form === b.form;
      case "num": case "bool": return a.k === b.k;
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
    const raw = (v: Value | undefined): Value | undefined => v?.raw ?? v;
    return x.size === y.size && [...x].every(([decl, value]) => raw(y.get(decl)) === raw(value));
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
   * Whether a call of `fn` is `fn` calling itself, also through others. In
   * card(() => { card(save); }) it isn't: the function that wrote the callback
   * makes the inner call, card() only runs it. So this goes from the call to
   * the function it is written in, and on to the call that led there: the one
   * that passed that function, when it was passed. `frame`: the calls that run.
   */
  isRecursion(fn: FnNode, call: TsNode, frame: Frame | undefined): boolean {
    if (!this.isRunning(fn, frame)) return false;
    let at: TsNode | undefined = call;
    for (let around = frame; at !== undefined;) {
      if (this.isWithin(at, fn)) return true;
      const by = this.frameOf(at, around);
      const from = by === undefined ? undefined : this.passedBy(by) ?? by;
      at = from?.call;
      around = from?.parent;
    }
    return false;
  }

  /** The run of the innermost function around `node` that is running, from `frame` outwards. */
  private frameOf(node: TsNode, frame: Frame | undefined): Frame | undefined {
    for (let n = node.parent; n !== undefined; n = n.parent) {
      if (!this.isFunction(n)) continue;
      for (let f = frame; f !== undefined; f = f.parent) if (f.fn === n) return f;
    }
    return undefined;
  }

  /** The call that passed the function `frame` runs, when that was a parameter: `children()`, `props.press()`. */
  private passedBy(frame: Frame): Frame | undefined {
    if (frame.call.kind !== this.K.CallExpression) return undefined;
    let callee = this.unwrap(frame.call.expression);
    while (callee.kind === this.K.PropertyAccessExpression) callee = this.unwrap((callee as AccessNode).expression);
    if (!this.isParameter(frame.file, callee)) return undefined;
    let owner = this.declarationOf(frame.file, callee)?.parent;
    while (owner !== undefined && !this.isFunction(owner)) owner = owner.parent;
    for (let f = frame.parent; f !== undefined; f = f.parent) if (f.fn === owner) return f;
    return undefined;
  }

  /**
   * Run a component its own timer calls: that call starts after rendering, so
   * what it creates has no parent even when the first call's elements had one.
   * One that calls itself while it renders stays cut off.
   */
  private runAgain(fn: Closure, args: readonly Value[], call: CallNode, file: TreeFile, name: string, direct: boolean): Value {
    const { frame } = this;
    const [late] = this.only("parent");
    if (late === undefined || this.repeating || this.budget <= 0 || this.depth >= MAX_DEPTH) return UNKNOWN;
    for (let f = frame; f !== undefined && f !== late.base; f = f.parent) if (f.fn === fn.node) return UNKNOWN;
    this.repeating = true;
    this.frame = { call, file, fn: fn.node, fnFile: fn.file, name, direct, parent: frame };
    this.depth++;
    const value = this.run(fn, args, []);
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
    if (kind === "document") {
      const given = args();
      return this.lacking(NOTHING, () => this.element(file, call, given, out), true);
    }
    if (kind === "element" || kind === "headOnly" || kind === "shared") return this.element(file, call, args(), out);
    if (kind === "control") return this.control(file, call, args(), out);
    if (kind === "mount") {
      const [component, into] = args();
      const body: RenderNode[] = [];
      const target = this.mountTarget(file, call, into);
      const selector = target === "body" ? "body" : into?.k === "lit" && typeof into.v === "string" ? into.v : into?.k === "dom" && into.from === "query" && into.list !== true ? into.selector : call.arguments[1] !== undefined ? this.selectorOf(file, call.arguments[1]) : undefined;
      const mounted: RenderDetached = { kind: "detached", call, file, via: "mount", frame: this.frame, body, ...(target !== undefined ? { target } : {}), ...(selector !== undefined ? { selector } : {}) };
      const birth = this.watched ? this.presence.born(mounted, call, file) : undefined;
      this.back(this.lacking(NOTHING, () => this.as("render", () => this.presence.elsewhere(mounted, () => this.callback(component, [], call, file, body))), true));
      if (birth !== undefined) birth.done = birth.born;
      out.push(mounted);
      return { k: "?", unmounts: mounted };
    }
    if (kind === "signal") return this.signal(file, call, args());
    if (kind === "effect") {
      const given = args();
      this.needs("owner", call, file);
      return this.lacking(this.only("parent"), () => this.presence.again(() => this.later(file, call, given, out), true));
    }

    const helper = file.helperOf.get(call);
    // (count() is a call of a signal, whose type is Fia's too)
    if (helper !== undefined && helper !== "Signal" && helper !== "WritableSignal") {
      const values = args();
      if (helper === "Mut") return { ...(values[0] ?? UNKNOWN), mut: true };
      if (REQUESTS.has(helper)) return this.library(file, call, "fetch", undefined, values, out, env);
      if (LOOKUPS.has(helper)) return madeFrom(this.lookUp(file, call, helper, values), this.givenBy(values, call, file));
      if (INLINE.has(helper)) {
        const fn = values.find((v) => v.k === "fn" || v.k === "one") ?? values.find((v) => v.k === "?");
        const mode = helper === "untrack" ? "quiet" : helper === "root" ? this.content : this.mode;
        const missing = helper === "root" || helper === "runWithOwner" ? this.only("parent") : this.missing;
        const run = (): Value => this.as(mode, () => this.callback(fn, helper === "root" ? [{ k: "?", is: "fn" }] : [], call, file, out), UNTRACKED.has(helper) ? undefined : this.computing);
        // (what tryCatch() runs may fail halfway)
        return this.lacking(missing, () => this.refine(file, call, helper === "tryCatch" ? this.presence.inPart(run) : run()));
      }
      // selector(() => selected.value) reads its source in a computed
      if (helper === "selector" && values[0]?.k === "fn") this.compute(this.mode === "quiet" ? "quiet" : "effect", values[0].fn, call, file);
      return madeFrom(file.types.get(call) ?? UNKNOWN, this.givenBy(values, call, file));
    }

    const callee = this.unwrap(call.expression);
    const receiver = callee.kind === K.PropertyAccessExpression ? this.eval(file, (callee as AccessNode).expression, env, out) : undefined;
    const lib = file.libOf.get(call);
    if (lib !== undefined) {
      if (CLASS_TESTS.has(lib) && this.scenario === undefined) this.noteClassTest(file, call, (callee as AccessNode).expression, env);
      return this.library(file, call, lib, receiver, args(), out, env);
    }
    if (receiver?.k === "sig" && (callee as AccessNode).name.getText(file.file) === "peek") return this.assumed(receiver, "value", file, (callee as AccessNode).expression) ?? fresh(receiver.of);
    const target = receiver !== undefined ? this.property(receiver, (callee as AccessNode).name.getText(file.file)) : this.eval(file, callee, env, out);
    if (target.k === "host") {
      const before = this.late;
      this.late = true;
      const given = args();
      const v = this.lacking([...this.only("owner"), ...this.without("mount", call.arguments[0] ?? call, file, ["parent"])], () => this.presence.during(this.presence.starts("mount", false), () => this.later(file, call, given, out)));
      this.late = before;
      return v;
    }
    if (target.k === "?" && target.unmounts !== undefined) {
      this.remove(target.unmounts);
      if (this.watched) this.presence.removes(target.unmounts, call, file, this.frame);
    }
    // Calling a signal reads it
    if (target.k === "sig") {
      if (call.arguments.length === 0) return this.assumed(target, "value", file, callee) ?? madeFrom(fresh(target.of), this.reach(target, "value", call, file));
      const [value] = args();
      this.act("write", call, file, this.origin(file, callee, this.frame), target, "value", value, call.arguments[0]);
      this.changed(target, "value", call, callee, file);
      return UNDEFINED;
    }

    // props.count(1), when nothing says which signal it is
    if (helper === "WritableSignal" && call.arguments.length === 1) this.changed(alternatives(target).every((t) => t.k === "sig") ? target : { k: "sig", of: UNKNOWN, writable: true }, "value", call, callee, file);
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
    const result = madeFrom(file.types.get(call) ?? UNKNOWN, this.givenBy(values, call, file));
    // It may read anything, and write any signal
    if (this.follows === false) this.follows = undefined;
    this.stirs(call, file);
    if (this.watched) this.presence.hands(values, call, file);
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
    if (mayRender) {
      const why = this.isParameter(file, callee) ? "param" : "external";
      this.push(out, { kind: "opaque", call, file, frame: this.frame, why });
      // (a module import() loads is checked by itself)
      if (why === "external" && this.tracing === undefined && name !== "import") this.lose(call, file, "unknown");
    }
    return result;
  }

  /** Note a call whose content isn't seen. In a package's code, it is the project's call that led there that shows less than it renders. */
  private lose(call: CallNode, file: TreeFile, why: "unknown" | "limit"): void {
    let at: { readonly call: CallNode; readonly file: TreeFile } = { call, file };
    for (let f = this.frame; at.file.packaged !== undefined && f !== undefined; f = f.parent) at = f;
    if (why === "limit" || !this.unfollowed.has(at.call)) this.unfollowed.set(at.call, { file: at.file, why });
  }

  /** What the arguments of a call to code that isn't shown were made from, and so what it returns. */
  private givenBy(values: readonly Value[], call: CallNode, file: TreeFile): readonly Read[] {
    return values.reduce((all, v, i) => (v.k === "fn" ? all : readsAnd(all, readsAnd(this.reach(v, undefined, call.arguments[i] ?? call, file), readsIn(v)))), NO_READS);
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
  isParameter(file: TreeFile, callee: TsNode): boolean {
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
      const before = this.follows;
      this.follows = false;
      const of = this.compute("computed", first.fn, call, file);
      const { follows } = this;
      this.follows = before;
      return { k: "sig", of: of.k === "?" && typed?.k === "sig" ? knownAs(typed.of, of) : of, writable: false, by: { fn: first.fn, call }, ...(follows !== undefined ? { changes: follows } : {}) };
    }
    const own = { ...(this.computing !== undefined && { own: this.computing }), ...(!this.many && { id: ++this.made }) };
    // A signal is its own value, even when others have its type
    if (typed?.k === "sig") return typed.writable || first === undefined ? { ...typed, ...own } : { ...typed, of: first, changes: false };
    if (typed?.k === "?") return { ...typed, store: this.storeOf(first, args.slice(1), first?.mut === true), ...own };
    return typed ?? UNKNOWN;
  }

  private step(call: CallNode, file: TreeFile, step: Omit<HandlerStep, "call" | "file" | "sure">): void {
    this.tracing?.steps.push({ ...step, call, file, sure: this.sure });
  }

  /** A callback that runs after rendering: an effect's, or `onMount`'s. What it creates isn't in the element around it. */
  private later(file: TreeFile, call: CallNode, args: readonly Value[], out: RenderNode[]): Value {
    const body: RenderNode[] = [];
    this.as(this.mode === "quiet" || this.late ? "quiet" : "effect", () => this.callback(args[0]?.k === "fn" ? args[0] : undefined, [], call, file, body));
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
    const { late } = this;
    this.late = true;
    for (const [i, fn] of args.slice(0, count).entries()) {
      const value = this.lacking(this.without("timer", call.arguments[i] ?? call, file), () => this.as("quiet", () => this.started(file, call, name, args, i, () => this.maybe(() => { this.presence.enters(); return this.callback(fn, passed, call, file, body); }))));
      // load().then(() => div()) hands its element on, to code that may place it
      if (!this.isDiscarded(file, call)) this.escape(value);
    }
    this.late = late;
    if (body.length > 0) out.push({ kind: "detached", call, file, via: "deferred", frame: this.frame, body });
  }

  /** Run a callback of the JavaScript or DOM library as what it is: a timer's, a promise's, or one that runs nobody knows when. */
  private started<T>(file: TreeFile, call: CallNode, name: string, args: readonly Value[], i: number, body: () => T): T {
    const { presence } = this;
    const kept = !this.isDiscarded(file, call);
    const on = this.unwrap(call.expression);
    const before = on.kind === this.K.PropertyAccessExpression ? presence.endOf(this.unwrap((on as AccessNode).expression)) : [];
    const delay = args[1] === undefined ? 0 : args[1].k === "lit" && typeof args[1].v === "number" ? args[1].v : undefined;
    const task = name === "queueMicrotask" ? presence.starts("microtask", true)
      : name === "requestAnimationFrame" ? presence.starts("frame", !kept)
      : name === "setTimeout" || name === "setInterval" ? presence.starts("timer", !kept, delay)
      : DEFERRING.has(name) ? presence.starts("promise", false, undefined, name === "then" && i === 0 ? before : [])
      : presence.starts("unknown", false);
    const result = presence.during(task, () => { presence.settles(call, []); return body(); });
    const end: End = { task, path: task.base };
    presence.settles(call, name === "finally" || (name === "then" && args.length === 1) ? [end, ...presence.endOf(call), ...before] : []);
    return result;
  }

  /** Whether there is an `await` in some code itself, leaving out the functions in it. */
  private waitsIn(node: TsNode, file: TreeFile): boolean {
    if (!/\bawait\b/.test(node.getText(file.file))) return false;
    let found = false;
    const visit = (n: TsNode): void => {
      if (found || this.isFunction(n)) return;
      if (n.kind === this.K.AwaitExpression || (n.kind === this.K.ForOfStatement && /^for\s+await\b/.test(n.getText(file.file)))) found = true;
      else n.forEachChild(visit);
    };
    visit(node);
    return found;
  }

  /** The calls whose promises an `await` waits for: `await hide()`, `await Promise.all([hide(), show()])`. */
  private awaitedCalls(file: TreeFile, node: TsNode): readonly TsNode[] {
    const { K } = this;
    const n = this.unwrap(node);
    if (n.kind === K.Identifier) {
      const decl = this.declarationOf(file, n) as BindingNode | undefined;
      return decl?.kind === K.VariableDeclaration && decl.initializer !== undefined && decl.parent !== undefined && this.isConst(file, decl.parent) ? [this.unwrap(decl.initializer)] : [];
    }
    if (n.kind !== K.CallExpression) return [];
    const { arguments: [first], expression } = n as CallNode;
    const list = first !== undefined ? this.unwrap(first) : undefined;
    return expression.getText(file.file) === "Promise.all" && list?.kind === K.ArrayLiteralExpression ? (list as ArrayNode).elements.flatMap((e) => this.awaitedCalls(file, e)) : [n];
  }

  /** Whether steps are kept for what runs now (presence.ts): it is neither tried out nor run for one event only. */
  private get watched(): boolean { return this.presence.mode !== "off" && !this.settling && this.scenario === undefined; }

  /** The names of the variables a file assigns, after they were declared. */
  private assignedIn(file: TreeFile): ReadonlySet<string> {
    let names = this.reassigned.get(file);
    if (names === undefined) this.reassigned.set(file, (names = this.assignedNames(file, false)));
    return names;
  }
  /** The names of the properties the project assigns. */
  private assignedProperties(): ReadonlySet<string> {
    return (this.rewritten ??= new Set([...this.files.values()].flatMap((f) => [...this.assignedNames(f, true)])));
  }
  private assignedNames(file: TreeFile, properties: boolean): ReadonlySet<string> {
    const { K } = this;
    const names = new Set<string>();
    const target = (m: TsNode): void => {
      const n = this.unwrap(m);
      if (n.kind === K.Identifier) { if (!properties) names.add(n.getText(file.file)); }
      else if (n.kind === K.PropertyAccessExpression) { if (properties) names.add((n as AccessNode).name.getText(file.file)); }
      else if (n.kind === K.ElementAccessExpression) { if (properties && (n as ElementAccessNode).argumentExpression.kind === K.StringLiteral) names.add((n as ElementAccessNode).argumentExpression.getText(file.file).slice(1, -1)); }
      else n.forEachChild(target); // [a, b.c] = pair, ({ a, b: c.d } = saved)
    };
    const visit = (n: TsNode): void => {
      if (n.kind === K.BinaryExpression) {
        const { left, operatorToken: { kind } } = n as BinaryNode;
        if (kind === K.EqualsToken || (kind >= K.FirstCompoundAssignment && kind <= K.LastCompoundAssignment)) target(left);
      } else if ((n.kind === K.ForOfStatement || n.kind === K.ForInStatement) && (n as LoopNode).initializer?.kind !== K.VariableDeclarationList) target((n as LoopNode).initializer!);
      else if (properties && n.kind === K.CallExpression && file.libOf.get(n as CallNode) === "assign") {
        for (const a of (n as CallNode).arguments.slice(1)) if (a.kind === K.ObjectLiteralExpression) for (const p of (a as ObjectNode).properties) if (p.name !== undefined) names.add(p.name.getText(file.file));
      }
      n.forEachChild(visit);
    };
    file.file.forEachChild(visit);
    return names;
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
    // What it returns is made from what it is called on and with
    const object = this.unwrap(call.expression);
    const from = receiver === undefined ? NO_READS : this.reach(receiver, undefined, object.kind === this.K.PropertyAccessExpression ? (object as AccessNode).expression : call, file);
    return madeFrom(this.libraryCall(file, call, name, receiver, args, out, env, from), readsAnd(from, this.givenBy(args, call, file)));
  }

  private libraryCall(file: TreeFile, call: CallNode, name: string, receiver: Value | undefined, args: readonly Value[], out: RenderNode[], env: Env, reads: readonly Read[]): Value {
    this.libraryAct(file, call, name, receiver, args, env);
    this.changedBy(name, call, file, receiver, args);
    if (this.watched) {
      this.presence.calls(call, name, receiver, args, file, this.frame);
      // (what an element listens with runs for its events: presence.ts goes on with it)
      if (!DEFERRING.has(name) && !ITERATING.has(name) && !(name === "addEventListener" && receiver !== undefined && elementIn(receiver) !== undefined)) this.presence.hands(args.filter((a) => elementIn(a) === undefined), call, file);
      if (MUTATORS.has(name) && receiver !== undefined) this.presence.reorders(receiver);
    }
    if (name === "addEventListener" && this.tracing === undefined && args[1] !== undefined && file.globalListeners.some((g) => g.call === call)) {
      const [type, handler] = args;
      if (type?.k === "lit" && typeof type.v === "string" && !this.settling) this.pageListeners.push({ type: type.v, handlers: alternatives(handler).flatMap((a) => (a.k === "fn" ? [a.fn] : [])), frame: this.frame, within: this.branches });
    }
    if (name === "addEventListener" && this.tracing === undefined && args[1] !== undefined && (receiver === undefined || !alternatives(receiver).some((r) => r.k === "el"))) {
      for (const a of alternatives(args[1])) if (a.k === "fn") this.heard.push({ handler: a.fn, at: { node: call.arguments[1] ?? call, file }, frame: this.frame });
    }
    this.noteClassStep(file, call, name, args, env);
    if ((name === "setAttribute" || name === "removeAttribute") && receiver !== undefined && args[0]?.k === "lit" && String(args[0].v).toLowerCase() === "class") this.noteFoundSet(receiver, call, name === "setAttribute" ? args[1] ?? UNKNOWN : UNDEFINED);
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
          if (attribute === "class") this.noteClassSet(el, call, name === "setAttribute" ? handler! : UNDEFINED);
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
        return this.ask(file, call, name, on, args[0]);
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
        const each = this.watched && INDEXED.has(name) ? this.presence.each(list ?? UNKNOWN, this.unwrap((this.unwrap(call.expression) as AccessNode).expression).kind === this.K.ArrayLiteralExpression) : undefined;
        if (each !== undefined) {
          // Which elements these are is known: each has its turn
          const results = each.map((item, i) => this.callback(fn, [item, lit(i), list!], call, file, out));
          return name === "forEach" ? UNDEFINED : { k: "arr", item: name === "filter" ? list!.k === "arr" ? list!.item : UNKNOWN : oneOf(results) };
        }
        const over = name === "from" && args[0] !== undefined ? this.reach(args[0], undefined, call.arguments[0] ?? call, file) : reads;
        const item = madeFrom(this.itemOf(list, list?.k === "arr" ? list.item : UNKNOWN), over);
        const result = this.often(() => this.within(true, () => this.callback(fn, name.startsWith("reduce") ? [UNKNOWN, item, NUMBER] : [item, NUMBER], call, file, body)));
        const object = this.unwrap(call.expression);
        const listed = name === "from" ? call.arguments[0] : object.kind === this.K.PropertyAccessExpression ? (object as AccessNode).expression : undefined;
        this.push(out, { kind: "repeat", body, single: list?.k === "arr" && list.single === true, on: this.uses(over, "list", listed ?? call, file) });
        if (name === "map" || name === "flatMap" || name === "from") return { k: "arr", item: result };
        // A copy: what it holds doesn't follow the list
        if (name === "filter") return madeFrom(receiver?.k === "arr" ? { k: "arr", item: this.itemOf(receiver, receiver.item) } : receiver?.store !== undefined ? this.copyOf(receiver, file.types.get(call) ?? UNKNOWN) : fresh(receiver ?? UNKNOWN), readsOf(result));
        return madeFrom(file.types.get(call) ?? UNKNOWN, readsOf(result));
      }
    }
    return file.types.get(call) ?? UNKNOWN;
  }

  /** `box.classList.add("open")`: the classes the element then has, or that they aren't known. */
  private classes(el: Growing, name: string, args: readonly Value[], file: TreeFile, call: CallNode): void {
    if (!CLASS_CHANGES.has(name)) return;
    this.beforeLate(el, (before) => this.classesAfter(el, before, name, args));
    const value = this.classesAfter(el, el.attrs.get("class")?.value, name, args);
    if (value === undefined) return this.open(el, "class", call, file);
    this.change(el);
    (el.attrs as Map<string, PropValue>).set("class", { value, node: call.arguments[0] ?? call, file });
  }

  /** What a `classList` method makes of a `class`; undefined when that isn't known. */
  private classesAfter(el: Growing, before: Value | undefined, name: string, args: readonly Value[]): Value | undefined {
    const texts = this.isSure(el) ? classTexts(before) : undefined;
    const names = args.slice(0, name === "toggle" ? 1 : undefined).map((a) => (a.k === "lit" && typeof a.v === "string" ? a.v : undefined));
    // "item-2" may be the `item-${i}` it has
    const mayBe = (word: string): boolean => word.includes(ANY_NUMBER) && names.some((n) => n?.startsWith(word.slice(0, word.indexOf(ANY_NUMBER))));
    if (texts === undefined || !names.every((n) => n !== undefined) || texts.some((t) => classWords(t).some(mayBe))) return undefined;
    const after = texts.flatMap((text): string[] => {
      const has = classWords(text);
      const without = has.filter((w) => !names.includes(w));
      const [one = "", other = ""] = names;
      switch (name) {
        case "add": return [[...has, ...names].join(" ")];
        case "remove": return [without.join(" ")];
        case "replace": return [has.includes(one) ? has.map((w) => (w === one ? other : w)).join(" ") : text];
        default: {
          const force = args[1] === undefined || (args[1].k === "lit" && args[1].v === undefined) ? !has.includes(one) : truthy(args[1]);
          return [...(force !== false ? [[...has, one].join(" ")] : []), ...(force !== true ? [without.join(" ")] : [])];
        }
      }
    });
    return oneOf([...new Set(after.map((text) => classWords(text).join(" ")))].map((text): Value => (text.includes(ANY_NUMBER) ? { k: "str", form: text } : lit(text))));
  }

  /** Keep what a `classList` call finds, for {@link classSteps}. */
  private noteClassStep(file: TreeFile, call: CallNode, method: string, args: readonly Value[], env: Env): void {
    if (!this.noting || this.settling || this.scenario !== undefined || !(CLASS_CHANGES.has(method) || method === "contains")) return;
    const callee = this.unwrap(call.expression);
    const list = callee.kind === this.K.PropertyAccessExpression ? this.unwrap((callee as AccessNode).expression) : undefined;
    if (list?.kind !== this.K.PropertyAccessExpression || (list as AccessNode).name.getText(file.file) !== "classList") return;
    const holder = this.unwrap((list as AccessNode).expression);
    const names = args.slice(0, method === "toggle" ? 1 : undefined).map((a) => (a.k === "lit" && typeof a.v === "string" ? a.v : undefined));
    const force = args[1] === undefined ? "flip" : truthy(args[1]);
    // (what is around the element was evaluated already: only which one it is matters here)
    const holds = holder.kind === this.K.Identifier || holder.kind === this.K.PropertyAccessExpression ? this.eval(file, holder, env, []) : UNKNOWN;
    for (const on of alternatives(holds)) {
      const el = on.k === "el" ? on.el : undefined;
      this.classSteps.push({ call, method, names, force, ...this.classStep(el), current: on.k === "dom" && on.from === "currentTarget", selector: on.k === "dom" ? on.selector : undefined });
    }
  }

  /** What a {@link ClassStep} says about when it runs, and how it finds the element. */
  private classStep(el: RenderElement | undefined): Pick<ClassStep, "el" | "before" | "late" | "settled" | "escaped" | "run" | "clock" | "born" | "repeats"> {
    const late = this.late || this.tracing !== undefined;
    const born = el !== undefined ? this.born.get(el) : undefined;
    let repeats = false;
    for (let c = this.course; c !== undefined; c = c.around) repeats ||= c.repeat;
    const settled = !late && born !== undefined && this.mode === "render" && born.within === this.owned && this.isSure(el!) && !this.missing.some((m) => m.why === "await");
    return { el, before: el === undefined ? undefined : late ? this.classAfterRendering(el) : this.renderedClass.has(el) ? this.renderedClass.get(el) : el.attrs.get("class")?.value, late, settled, escaped: el?.escaped === true, run: this.runs, clock: this.clock, born: born?.at, repeats };
  }

  /**
   * Before an element's `class` changes. By code that runs after rendering:
   * keep how rendering left it. By rendering, after such code was read (a
   * timer's callback): `after` says what that becomes.
   */
  private beforeLate(el: Growing, after: (before: Value | undefined) => Value | undefined): void {
    // What is only tried out changes nothing yet: how it really runs comes after, or was seen
    if (this.settling) return;
    // (a function run by itself, as nothing in the project calls it or Fia calls it later, isn't part of rendering)
    const late = this.late || this.tracing !== undefined || !this.noting;
    // (the branches of an `if` aren't put together for it: in one, what the others leave isn't known)
    const born = this.born.get(el)?.at ?? 0;
    const inBranch = this.tracing === undefined && this.forks.some((f) => born < f.at);
    if (late && !this.renderedClass.has(el)) this.renderedClass.set(el, inBranch ? STRING : el.attrs.get("class")?.value);
    else if (!late && this.renderedClass.has(el)) this.renderedClass.set(el, this.forks.length > 0 ? STRING : after(this.renderedClass.get(el)) ?? STRING);
  }

  /** The `class` of an element when rendering has ended. */
  classAfterRendering(el: RenderElement): Value | undefined { return this.renderedClass.has(el) ? this.renderedClass.get(el) : el.attrs.get("class")?.value; }

  /** Keep that code gives an element other classes, for {@link classSteps}. */
  private noteClassSet(el: Growing, node: TsNode, to: Value): void {
    if (this.noting && !this.settling && this.scenario === undefined) this.classSteps.push({ call: node, method: "set", names: [], force: undefined, to, ...this.classStep(el), current: false, selector: undefined });
    this.beforeLate(el, () => (this.isSure(el) ? to : undefined));
  }

  /** The same for elements the DOM gave: which one it is isn't known, only how it was looked for. */
  private noteFoundSet(on: Value, node: TsNode, to: Value): void {
    if (!this.noting || this.settling || this.scenario !== undefined || !alternatives(on).every((a) => a.k === "dom")) return;
    for (const a of alternatives(on)) if (a.k === "dom") this.classSteps.push({ call: node, method: "set", names: [], force: undefined, to, ...this.classStep(undefined), current: a.from === "currentTarget", selector: a.selector });
  }

  /** Keep that other code may run here, before the next line, for {@link classSteps}. */
  private stirs(node: TsNode, file: TreeFile): void {
    if (this.watched) this.presence.stirs(node, file);
    if (this.noting && !this.settling && this.scenario === undefined) this.classSteps.push({ call: node, method: "stir", names: [], force: undefined, ...this.classStep(undefined), current: false, selector: undefined });
  }

  /** The same for reading `key` of an object, any of them when undefined, if that may run a getter that does something. */
  private stirsReading(object: Value, key: string | undefined, node: TsNode, file: TreeFile): void {
    if (!this.noting || this.settling || this.scenario !== undefined) return;
    const declared = file.getters.get(node);
    if (declared !== undefined && !this.files.has(declared)) return this.stirs(node, file);
    const { names, defined, unnamed } = (this.getters ??= actingGetters(this.files.values(), this.K));
    if (!unnamed && (key === undefined ? names.size === 0 : !names.has(key))) return;
    if (alternatives(object).some((a) => a.k === "?" || (a.k === "obj" && (a.open || (key === undefined ? defined.size > 0 : defined.has(key)) || this.hasAccessor(a, (name) => key === undefined || name === key))))) this.stirs(node, file);
  }

  /** The same for reading all an object has itself: `{ ...box }`, `Object.values(box)`. */
  private stirsCopying(object: Value, node: TsNode, file: TreeFile): void {
    if (!this.noting || this.settling || this.scenario !== undefined) return;
    const { copied, unnamed } = (this.getters ??= actingGetters(this.files.values(), this.K));
    if (!unnamed && copied.size === 0) return;
    if (alternatives(object).some((a) => a.k === "?" || (a.k === "obj" && (a.open || this.hasAccessor(a, (name) => copied.has(name)))))) this.stirs(node, file);
  }

  /** Whether an object literal has a getter (or a setter, which may come with one) of such a name. */
  private hasAccessor(object: Extract<Value, { k: "obj" }>, isIt: (name: string) => boolean): boolean {
    return [...object.props].some(([name, { node }]) => (node.kind === this.K.GetAccessor || node.kind === this.K.SetAccessor) && isIt(name));
  }

  /** The same for an assignment, unless it is to a variable or to a property of an element. */
  private stirsBy(file: TreeFile, target: TsNode, env: Env): void {
    if (!this.noting || this.settling || this.scenario !== undefined) return;
    const n = this.unwrap(target);
    if (n.kind === this.K.Identifier) return;
    const holder = n.kind === this.K.PropertyAccessExpression ? this.unwrap((n as AccessNode).expression) : undefined;
    const on = holder?.kind === this.K.Identifier || holder?.kind === this.K.PropertyAccessExpression ? this.eval(file, holder, env, []) : UNKNOWN;
    if (!alternatives(on).every((a) => a.k === "el" || a.k === "dom")) this.stirs(n, file);
  }

  /** Keep whose classes a call like `el.className.includes("card")` or `el.classList.contains("card")` reads. */
  private noteClassTest(file: TreeFile, call: CallNode, read: TsNode, env: Env): void {
    const names = this.unwrap(read);
    if (names.kind !== this.K.PropertyAccessExpression || (names as AccessNode).name.getText(file.file) !== (file.libOf.get(call) === "contains" ? "classList" : "className")) return;
    const on = this.eval(file, (names as AccessNode).expression, env, []);
    const before = this.classTests.get(call);
    this.classTests.set(call, before === undefined ? on : oneOf([before, on]));
  }

  /** What `closest()` or `matches()` answers for an element the DOM gave. */
  private ask(file: TreeFile, call: CallNode, method: "closest" | "matches", on: Extract<Value, { k: "dom" }>, wanted: Value | undefined): Value {
    const selector = wanted?.k === "lit" && typeof wanted.v === "string" ? wanted.v : undefined;
    this.step(call, file, { does: "ask", method, on: on.from, selector });
    if (this.scenario?.target === "page" && on.from === "target") return method === "matches" ? lit(false) : lit(null);
    if (on.at !== undefined && selector !== undefined && this.scenario !== undefined) {
      const hit = this.scenario.ask(on.at, method, selector);
      if (typeof hit === "object") {
        this.tracing?.found.push(hit.el);
        return { k: "dom", from: "closest", selector, at: hit };
      }
      if (hit !== undefined) return method === "matches" ? lit(hit) : lit(null);
    }
    return method === "matches" ? BOOLEAN : oneOf([{ k: "dom", from: "closest", selector }, lit(null)]);
  }

  /** Fia's `query()`, `queryAll()` or `closest()`: a `Result` with the element, or the elements. */
  private lookUp(file: TreeFile, call: CallNode, name: string, [selector = UNKNOWN, from]: readonly Value[]): Value {
    if (this.watched && name !== "closest") this.presence.looks(call, file, from);
    if (this.scenario === undefined) {
      const known = this.lookups.get(call) ?? [];
      if (known.length < MAX_LOOKUPS) {
        if (!known.some((k) => this.same(k.selector, selector) && (k.from === from || (k.from !== undefined && from !== undefined && this.same(k.from, from))))) this.lookups.set(call, [...known, { selector, from }]);
      } else if (known.length === MAX_LOOKUPS) this.lookups.set(call, [...known, { selector: UNKNOWN, from: UNKNOWN }]);
    }
    const result = (ok: Value, value: Value): Value => ({ k: "obj", open: true, props: new Map([["ok", { value: ok, node: call, file }], ["value", { value, node: call, file }]]) });
    const text = selector.k === "lit" && typeof selector.v === "string" ? selector.v : undefined;
    const found: Value = { k: "dom", from: "query", selector: text };
    const known = this.watched && name !== "closest" ? this.presence.found(from, text) : undefined;
    if (name === "queryAll") {
      if (known === undefined) return result(lit(true), { k: "arr", item: found });
      const items = known.map((is): Value => ({ ...found, is }));
      this.presence.lists(items);
      return result(lit(true), { k: "arr", item: found, items });
    }
    if (known?.[0] !== undefined) return result(lit(true), { ...found, is: known[0] });
    if (name === "closest" && from?.k === "dom") {
      const answer = this.ask(file, call, "closest", from, selector);
      return answer.k === "dom" ? result(lit(true), answer) : answer.k === "lit" ? result(lit(false), UNDEFINED) : result(BOOLEAN, { ...found, from: "closest" });
    }
    return result(BOOLEAN, name === "closest" ? { ...found, from: "closest" } : found);
  }

  /** The value of an expression outside any running component, as far as the source says. */
  valueAt(file: TreeFile, node: TsNode): Value {
    this.reset();
    return this.eval(file, node, new Env(undefined), []);
  }

  /** What a variable, a parameter or a name taken out of an object holds, outside any running component. */
  known(file: TreeFile, decl: TsNode): Value {
    this.reset();
    let root = decl;
    while (root.parent !== undefined && (root.kind === this.K.BindingElement || root.kind === this.K.ObjectBindingPattern || root.kind === this.K.ArrayBindingPattern)) root = root.parent;
    if (root === decl || root.kind !== this.K.VariableDeclaration) return this.staticValue(file, decl);
    // const { count, add } = useCounter()
    const env = new Env(undefined);
    this.bind(file, root, this.staticValue(file, root), env, []);
    return env.get(decl) ?? UNKNOWN;
  }

  /** `object[key]`, or any item of it: part of the store that `object` is part of. `node`: where it is read, for its type. */
  part(object: Value, key: string | undefined, file: TreeFile, node: TsNode): Value {
    this.reset();
    this.mode = "quiet";
    const at = object.k === "arr" && (key === undefined || /^\d+$/.test(key)) ? (key !== undefined ? object.items?.[Number(key)] : undefined) ?? object.item : key === undefined ? UNKNOWN : this.property(object, key);
    return this.access(object, key, this.refine(file, node, at), node, file);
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
      // Without what it was made from, which the call adds again: its `raw` is the text before this
      const from = receiver.raw ?? receiver;
      const cased = (text: string): string => (name === "toLowerCase" ? text.toLowerCase() : text.toUpperCase());
      return from.k === "lit" && typeof from.v === "string" ? { ...from, v: cased(from.v) } : from.k === "str" && from.form !== undefined ? { ...from, form: cased(from.form) } : from;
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
    const given = (as: Use["as"]): readonly Use[] => (args[0] !== undefined ? this.usesIn(args[0], call.arguments[0] ?? call, file, as) : []);
    if (helper === "Portal") {
      const body: RenderNode[] = [];
      this.lacking(this.only("owner"), () => this.as(this.content, () => this.presence.elsewhere(undefined, () => this.callback(args[1], [], call, file, body))));
      out.push({ kind: "detached", call, file, via: "Portal", frame: this.frame, body });
      return UNKNOWN;
    }
    this.needs("parent", call, file);
    if (helper === "Each") {
      const items = args[0]?.k === "fn" ? this.condition(args[0].fn, call, file, true) : args[0];
      const body: RenderNode[] = [];
      const list = items?.k === "sig" ? items.of : items;
      this.often(() => this.inside(() => this.callback(args[1], [list?.k === "arr" ? fresh(list.item) : UNKNOWN, NUMBER], call, file, body)));
      // Each(store.list, ...) follows the list in the store
      const on = [...given("list"), ...(args[0]?.k === "fn" && items !== undefined ? this.usesIn(items, call.arguments[0]!, file, "list") : [])].filter((u) => u.read.of !== "store" || !alternatives(args[0]!).some((a) => a.store !== undefined));
      this.push(out, { kind: "repeat", body, single: list?.k === "arr" && list.single === true, on });
      return UNDEFINED;
    }
    if (helper === "Catch") {
      const content: RenderNode[] = [];
      const fallback: RenderNode[] = [];
      this.inBranch(content, () => this.inside(() => this.callback(args[0], [], call, file, content)));
      this.inBranch(fallback, () => this.inside(() => this.callback(args[1], [UNKNOWN, UNKNOWN], call, file, fallback)));
      this.exclusive([content, fallback]);
      if (content.length + fallback.length > 0) out.push({ kind: "alt", branches: [content, fallback], caught: true });
      return UNDEFINED;
    }
    const last = args[2] ?? args[1];
    if (helper === "Match" && args[0]?.k === "fn") this.condition(args[0].fn, call, file);
    if (helper === "Show") {
      const when = args[0]?.k === "sig" ? args[0].of : args[0]?.k === "fn" ? this.condition(args[0].fn, call, file) : UNKNOWN;
      const passed = fresh(oneOf(alternatives(when).filter((a) => truthy(a) !== false)));
      const then: RenderNode[] = [];
      const otherwise: RenderNode[] = [];
      if (last?.k === "obj") {
        this.inBranch(then, () => this.inside(() => this.callback(last.props.get("then")?.value, [passed], call, file, then)));
        this.inBranch(otherwise, () => this.inside(() => this.callback(last.props.get("else")?.value, [fresh(when)], call, file, otherwise)));
        this.exclusive([then, otherwise]);
      } else this.inside(() => this.callback(last, [passed], call, file, then));
      const value = args[0];
      this.pushBranches(out, [then, otherwise], [...given("condition"), ...(args[0]?.k === "fn" ? this.usesIn(when, call.arguments[0]!, file, "condition") : [])], value !== undefined ? (branch) => ({ value, frame: this.frame, is: branch === undefined ? [true, false] : [branch === 0] }) : undefined);
      return UNDEFINED;
    }
    // Match: one case, always (its types make it exhaustive)
    const branches: RenderNode[][] = [];
    const values: Value[] = [];
    if (last?.k === "obj") {
      for (const p of last.props.values()) {
        const branch: RenderNode[] = [];
        values.push(p.value.k === "fn" || p.value.k === "one" ? this.inBranch(branch, () => this.inside(() => this.callback(p.value, [UNKNOWN], call, file, branch))) : p.value);
        branches.push(branch);
      }
      this.exclusive(branches);
    }
    if (branches.some((b) => b.length > 0)) out.push({ kind: "alt", branches, on: given("condition"), ...(args[0] !== undefined && last?.k === "obj" ? { when: { value: args[0], frame: this.frame, is: [...last.props.keys()] } } : {}) });
    return { k: "sig", of: oneOf(values), writable: false };
  }

  /** The function `Show` or `Each` runs again when what it reads changes: `Each` calls it first where it is itself, not in a computed. */
  private condition(fn: Closure, call: CallNode, file: TreeFile, inline = false): Value {
    return this.compute(this.mode === "quiet" ? "quiet" : "effect", fn, call, file, inline);
  }

  /** An element factory call, with its arguments read the way the factory reads them. */
  private element(file: TreeFile, call: CallNode, args: readonly Value[], out: RenderNode[]): Value {
    this.visited.add(call);
    const tag = file.tagOf.get(call);
    if (tag === undefined) {
      // A factory passed as a value, whose type doesn't fix the tag
      out.push({ kind: "opaque", call, file, frame: this.frame, why: "external" });
      this.stirs(call, file);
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
    const el: Growing = { kind: "element", tag, call, file, frame: this.frame, attrs, open, text: content, onclick, children: nodes, native: [], escaped: false, uses: args.flatMap((v, i) => this.usesIn(v, at(i), file)), ...(this.gone.size > 0 ? { gone: this.gone } : {}) };
    out.push(el);
    this.bear(el, out);
    const value: Value = { k: "el", el };
    this.needs("parent", call, file, el);
    const fill = (): void => { if (children !== undefined) this.lacking(this.only("owner"), () => this.callback(children, [value, { k: "host", name: "onMount" }], call, file, nodes)); };
    if (this.watched) this.presence.makes(el, file.fia.get(call) === "document", fill);
    else fill();
    return value;
  }
}

function text(n: TsNode, file: TreeFile): string {
  return n.getText(file.file);
}
