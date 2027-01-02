/**
 * What the interpreter notes about when elements come to the page and leave it:
 * each element made, removed, put somewhere and looked for, in the order the
 * code runs. presence.ts works out from these steps whether an element can be
 * there when something looks for it.
 *
 * The interpreter runs a callback where it is given to `setTimeout()`, not when
 * the timer ends. So each step says which {@link Task} it belongs to, and the
 * task says what started it.
 */

import type { TsNode } from "./analyzer";
import { matches, parseSelector } from "./selectors";
import { alternatives, type CallNode, type Closure, type FnNode, type Frame, type RenderDetached, type RenderElement, type TreeFile, type Value } from "./render-tree";

/** Code that may not run, or not to its end, each time the code around it does: a branch, a loop, what follows a possible `return`. */
export type Part = object;
/** The parts some code is in, from the outside in. */
export type Path = readonly Part[];

/**
 * A stretch of code that runs without anything else running in between, but for
 * what it calls.
 *
 * - `sync`: what a module, or a function run by itself, does at once
 * - `microtask`, `frame`, `timer`: the callback of `queueMicrotask()`,
 *   `requestAnimationFrame()`, `setTimeout()` or `setInterval()`
 * - `promise`: the callback of `then()`, `catch()` or `finally()`
 * - `await`: the rest of a function after an `await`
 * - `mount`: an `onMount` callback
 * - `event`: a handler. The code that starts an event runs it at once
 * - `unknown`: a callback given to code that may run it at once, later or never
 */
export type TaskKind = "sync" | "microtask" | "frame" | "timer" | "promise" | "await" | "mount" | "event" | "unknown";

/** Some code, as a whole: when it has ended, all it does every time has happened. */
export interface End { readonly task: Task; readonly path: Path }

export interface Task {
  readonly kind: TaskKind;
  /** What started it; undefined for the code a root begins with. */
  readonly from: Task | undefined;
  /** The step it was started before, and the parts that code is in. */
  readonly at: number;
  readonly path: Path;
  /** The parts its own code is in. */
  base: Path;
  /** Whether it runs for certain once it is started: nothing keeps the id of its timer, to clear it. */
  readonly sure: boolean;
  /** The milliseconds of a timer, when the source fixes them. */
  readonly delay: number | undefined;
  /** What has ended before it runs: the function an `await` waits for, the callback `then()` follows. */
  readonly after: readonly End[];
}

/** Something that is on the page, or leaves it, as a whole: an element, or what `mount()` renders. */
export type Holder = RenderElement | RenderDetached;

/** When something happens. */
export interface Moment {
  readonly root: Root;
  /** Which step of its root it is. */
  readonly i: number;
  readonly task: Task;
  readonly path: Path;
  /**
   * What may run again, or later than where it is written: the round of a loop,
   * an effect, what `Show` holds, a handler. Undefined for code that runs once.
   */
  readonly scope: object | undefined;
}

/**
 * - `remove`: takes `el` from the page; without `el`, what `found` looked for
 * - `void`: would, but `el` has no parent yet: its own children are being made
 * - `acts`: may take an element away, or put something next to one, that isn't known or may have its place
 * - `empty`: takes away all there is in `el`
 * - `insert`: puts `els` somewhere; `unknown`: and perhaps any other element
 * - `hand`: gives `els` to code the source doesn't show; `unknown`: or others
 * - `stir`: other code may run here, before the next line
 * - `look`: looks for an element, in `from`
 * - `mention`: names an element
 */
export interface Step extends Moment {
  readonly does: "remove" | "void" | "acts" | "empty" | "insert" | "hand" | "stir" | "look" | "mention";
  readonly node: TsNode;
  readonly file: TreeFile;
  readonly el?: Holder | undefined;
  readonly els?: readonly RenderElement[];
  readonly unknown?: boolean;
  /** The selector of the element that is removed. */
  readonly found?: string | undefined;
  readonly into?: RenderElement | undefined;
  readonly from?: Value | undefined;
  readonly frame?: Frame | undefined;
}

/** When an element was made, and when it got its place. */
export interface Birth {
  readonly el: Holder;
  readonly call: CallNode;
  readonly file: TreeFile;
  /** What its place is in; undefined when nothing here says. */
  readonly parent: Holder | undefined;
  /** Whether it goes to another place than the page's end, or the element around the code: into a `Portal`, or nowhere. */
  readonly apart: boolean;
  readonly born: Moment;
  /** When it was put in its parent, which Fia does once its children are made. Undefined for one made with `createElement()`. */
  done: Moment | undefined;
  /** Whether it is the page's own: `body()` at the top level. */
  readonly page: boolean;
}

/** One run of the interpreter: a module's own statements, or a function by itself. */
export interface Root {
  readonly file: TreeFile;
  /** Undefined for a module. */
  readonly fn: FnNode | undefined;
  readonly steps: Step[];
  readonly births: Map<Holder, Birth>;
  readonly task: Task;
  /** Whether its handlers were run too. */
  followed: boolean;
  /** The functions it gives to code that may run them whenever it wants. */
  readonly handed: Set<TsNode>;
  /** The calls that handlers reach which aren't followed: those of what a handler makes. */
  readonly reached: Set<TsNode>;
}

/** An element whose children are being made, or a border that what is outside doesn't reach over. */
interface Making {
  readonly holder: Holder | undefined;
  /** Whether what is made in here isn't put in the element around it. */
  readonly apart: boolean;
  /** Whether this may run again, when the elements around it have their place. */
  readonly again: boolean;
  readonly task: Task;
  readonly page: boolean;
}

/** DOM methods that put nodes somewhere, and which of their arguments those are. */
export const PUTS: ReadonlyMap<string, readonly [from: number, to?: number]> = new Map([
  ["append", [0]], ["prepend", [0]], ["before", [0]], ["after", [0]], ["replaceWith", [0]], ["replaceChildren", [0]],
  ["appendChild", [0, 1]], ["insertBefore", [0, 1]], ["replaceChild", [0, 1]], ["moveBefore", [0, 1]], ["insertNode", [0, 1]], ["surroundContents", [0, 1]], ["insertAdjacentElement", [1, 2]],
]);
/** Methods that take an element away, or put something next to it. */
const ACTS: ReadonlySet<string> = new Set(["remove", "removeChild", "replaceWith", "replaceChild", "before", "after"]);
/** Methods that change what is in an element in a way the steps don't show. */
const REBUILDS = /^(?:insertAdjacentHTML|setHTML(?:Unsafe)?|insertRow|insertCell|create(?:THead|TFoot|TBody|Caption)|delete(?:Row|Cell|THead|TFoot|Caption)|write(?:ln)?|extractContents|deleteContents|execCommand)$/;
const COPIES: ReadonlySet<string> = new Set(["cloneNode", "cloneContents"]);
/** Methods that make a node nobody else has. */
const MAKES = /^(?:create(?:Element|ElementNS|TextNode|Comment)|cloneNode)$/;

/** Lists longer than this are gone through once, as any list is. */
const MAX_EACH = 16;

/** The element a value is, when the source says which: one the code made, or one a lookup in such an element finds. */
export function elementIn(v: Value): RenderElement | undefined {
  return v.k === "el" ? v.el : v.k === "dom" && v.list !== true ? v.is : undefined;
}

const NOWHERE: Task = { kind: "sync", from: undefined, at: 0, path: [], base: [], sure: true, delay: undefined, after: [] };

/** Keeps the steps while the interpreter runs. */
export class Presence {
  readonly roots: Root[] = [];
  /** Elements read from a variable or a property that may hold another one by then. */
  readonly doubtful = new WeakSet<Holder>();
  /** The variables that hold an element. */
  readonly names = new Map<Holder, Map<TsNode, TreeFile>>();
  /**
   * What ran where nothing says when it does: the calls that make elements,
   * look for them or put them somewhere, each with the functions that were run
   * by themselves for it. Undefined: in a way that isn't known.
   */
  private readonly loose = new Map<TsNode, Set<TsNode | undefined>>();
  private reaching: Set<TsNode> | undefined;
  /** The function that runs by itself. */
  alone: TsNode | undefined;
  /** What code copies with `cloneNode()`: the call that makes the element, unless that isn't known, and the file that copies it. */
  readonly copied: { readonly call: CallNode | undefined; readonly file: TreeFile }[] = [];
  /** The handlers that were run as part of a run. */
  readonly followed = new Set<TsNode>();
  /** The calls that put nothing but texts and new nodes somewhere. */
  readonly plain = new Set<TsNode>();
  /** Whether steps are kept. `loose`: only which code ran. */
  mode: "off" | "on" | "loose" = "off";
  /** Whether the next run is one to keep. */
  keeping = false;

  task: Task = NOWHERE;
  path: Path = [];
  scope: object | undefined;
  private root: Root | undefined;
  private making: readonly Making[] = [];
  /** Elements that code put somewhere, or may have, while their children were being made. */
  private readonly put = new WeakSet<Holder>();
  /** What has ended when a promise a call gives is settled. */
  private readonly ends = new WeakMap<TsNode, readonly End[]>();

  private loosens(node: TsNode, by: TsNode | undefined): void {
    if (this.reaching !== undefined) { this.reaching.add(node); return; }
    const all = this.loose.get(node);
    if (all === undefined) this.loose.set(node, new Set([by]));
    else all.add(by);
  }
  /** Run `body`, a handler that isn't followed, only to see which calls it reaches. */
  reaches(root: Root, body: () => void): void {
    this.reaching = root.reached;
    this.mode = "loose";
    body();
    this.mode = "off";
    this.reaching = undefined;
  }
  /** Whether a call ran when nothing says when it does. */
  isLoose(node: TsNode): boolean {
    const by = this.loose.get(node);
    return by !== undefined && [...by].some((fn) => fn === undefined || !this.followed.has(fn));
  }
  /** Run `body` only to see which code runs: `fn` by itself. */
  loosely<T>(fn: TsNode | undefined, body: () => T): T {
    this.mode = "loose";
    this.alone = fn;
    const result = body();
    this.mode = "off";
    return result;
  }

  // ── What a lookup in an element finds ──────────────────────────────────────

  /** The lists `queryAll()` gave, by their items: what runs when it did, before anything else, has them as they were. */
  private readonly answers = new WeakMap<readonly Value[], Task>();
  lists(items: readonly Value[]): void { this.answers.set(items, this.task); }
  /** A list gets other items, or another order. */
  reorders(v: Value): void { for (const a of alternatives(v)) if (a.k === "arr" && a.items !== undefined) this.answers.delete(a.items); }
  /** Whether a value is what `query()` or `queryAll()` gives, with the elements it found. */
  isAnswer(v: Value): boolean {
    const value = v.k === "obj" ? v.props.get("value")?.value : v;
    return value !== undefined && (value.k === "arr" ? value.items !== undefined && this.answers.has(value.items) : value.k === "dom" && value.is !== undefined);
  }
  /** The elements in a list, in order, when it is known to hold these and no others. `written`: it is written where it is used. */
  each(v: Value, written = false): readonly Value[] | undefined {
    if (v.k !== "arr" || v.items === undefined || v.items.length > MAX_EACH || !v.items.every((i) => elementIn(i) !== undefined)) return undefined;
    return written || this.answers.get(v.items) === this.task ? v.items : undefined;
  }

  /**
   * What a lookup in `from` finds now, in the order of the page. Undefined
   * when the source doesn't say: then something in it may be there or not, or
   * comes from code that isn't followed.
   */
  found(from: Value | undefined, text: string | undefined): readonly RenderElement[] | undefined {
    const { root } = this;
    const selector = text === undefined ? undefined : parseSelector(text);
    if (root === undefined || this.mode !== "on" || from === undefined || selector === undefined) return undefined;
    const top = elementIn(from);
    const around = top === undefined || this.doubtful.has(top) ? undefined : root.births.get(top);
    if (around === undefined) return undefined;
    /** Whether something happened for certain, once, before this. */
    const isSure = (m: Moment): boolean => m.scope === this.scope && m.path.length <= this.path.length && m.path.every((p, i) => p === this.path[i]);
    if (around.born.task !== this.task || !isSure(around.born)) return undefined;

    const gone = new Set<Holder>();
    /** The elements around one, up to `from`; undefined when it isn't in there, or not yet. */
    const inside = (b: Birth): readonly RenderElement[] | undefined => {
      const list: RenderElement[] = [];
      for (let at: Birth | undefined = b; at !== undefined; at = at.parent === undefined ? undefined : root.births.get(at.parent)) {
        if (at !== b && at.el.kind === "element") list.push(at.el);
        if (at === around) return at === b ? undefined : list;
        if (at.done === undefined || at.el.kind !== "element" || gone.has(at.el)) return undefined;
      }
      return undefined;
    };
    for (const s of root.steps.slice(around.born.i)) {
      if (s.task !== this.task) {
        // (what waits for this code to end hasn't run yet)
        if (s.task.kind === "event" || s.task.kind === "unknown") return undefined;
        continue;
      }
      if (s.does === "mention" || s.does === "look" || s.does === "void") continue;
      if (s.does !== "remove" || s.el === undefined || this.doubtful.has(s.el) || !isSure(s)) return undefined;
      gone.add(s.el);
    }
    const isSet = (el: RenderElement): boolean => el.open || el.attrs.has("innerhtml");
    if (isSet(top!)) return undefined;
    const found: RenderElement[] = [];
    for (const b of root.births.values()) {
      if (b.born.i < around.born.i || b.born.task !== this.task || b.el.kind !== "element") continue;
      const ancestors = inside(b);
      if (ancestors === undefined) continue;
      if (isSet(b.el)) return undefined;
      const is = matches(b.el, ancestors, selector, false);
      if (is === false) continue;
      if (is === undefined || !isSure(b.born)) return undefined;
      found.push(b.el);
    }
    return found;
  }

  // ── Runs ───────────────────────────────────────────────────────────────────

  /** Start a run. Every `begin()` has an `end()`. */
  begin(file: TreeFile, fn: FnNode | undefined): Root {
    this.task = { ...NOWHERE };
    this.path = [];
    this.scope = undefined;
    this.making = [];
    const root: Root = { file, fn, steps: [], births: new Map(), task: this.task, followed: false, handed: new Set(), reached: new Set() };
    this.roots.push(root);
    this.root = root;
    this.mode = "on";
    return root;
  }
  end(): void {
    this.root = undefined;
    this.mode = "off";
  }

  /** Go on with a run, for a handler of one of its elements. */
  resume(root: Root, birth: Birth, body: () => void): void {
    const { born } = birth;
    this.root = root;
    this.mode = "on";
    this.making = [];
    this.path = born.path;
    this.task = born.task;
    this.scope = born.scope;
    const task: Task = { kind: "event", from: born.task, at: born.i, path: born.path, base: born.path, sure: false, delay: undefined, after: [] };
    this.during(task, body);
    this.end();
  }

  /** Run `body` without keeping steps: what it gives is known from another run. */
  quietly<T>(body: () => T): T {
    const { mode } = this;
    this.mode = "off";
    const result = body();
    this.mode = mode;
    return result;
  }

  // ── Where code is ──────────────────────────────────────────────────────────

  /** Run `body` as a part of what runs now. `again`: it may run more than once, or later. */
  inPart<T>(body: () => T, again = false): T {
    const { path, scope } = this;
    this.path = [...path, {}];
    if (again) this.scope = {};
    const result = body();
    this.path = path;
    this.scope = scope;
    return result;
  }
  /** Run `body` as code that may run again. */
  again<T>(body: () => T, apart = false): T {
    const { scope } = this;
    this.scope = {};
    const result = this.under({ holder: undefined, apart, again: true, page: false }, body);
    this.scope = scope;
    return result;
  }
  /** Run `body` as what renders into another place, `holder` when that is known. */
  elsewhere<T>(holder: RenderDetached | undefined, body: () => T): T {
    return this.under({ holder, apart: true, again: false, page: false }, body);
  }
  private under<T>(making: Omit<Making, "task">, body: () => T): T {
    const before = this.making;
    this.making = [...before, { ...making, task: this.task }];
    const result = body();
    this.making = before;
    return result;
  }

  /** A task that what runs now starts. */
  starts(kind: TaskKind, sure: boolean, delay?: number, after: readonly End[] = []): Task {
    return { kind, from: this.task, at: this.root?.steps.length ?? 0, path: this.path, base: this.path, sure, delay, after };
  }
  /** Run `body` as what a task does. */
  during<T>(task: Task, body: () => T): T {
    const { task: before, scope, making } = this;
    task.base = this.path;
    this.task = task;
    this.making = [];
    // (a handler runs for each event, and a callback nobody knows as often as it is called)
    if (task.kind === "event" || task.kind === "unknown") this.scope = {};
    const result = body();
    this.task = before;
    this.scope = scope;
    this.making = making;
    return result;
  }

  /** The code of the task that runs now begins here. */
  enters(): void { this.task.base = this.path; }

  /** The function goes on after an `await`. `of`: what it waits for. */
  waits(of: readonly TsNode[]): void {
    this.task = this.starts("await", true, undefined, of.flatMap((n) => this.ends.get(n) ?? []));
  }
  /** After code that may have waited, or not: what follows runs either at once or later. */
  mayHaveWaited(before: Task): void {
    this.task = before;
    const task = this.starts("await", true);
    this.task = { ...task, path: [...task.path, {}] };
  }
  /** Note what has ended when the promise `call` gives is settled. */
  settles(call: TsNode, ends: readonly End[]): void { this.ends.set(call, ends); }
  endOf(call: TsNode): readonly End[] { return this.ends.get(call) ?? []; }

  // ── What happens ───────────────────────────────────────────────────────────

  private now(root: Root): Moment { return { root, i: root.steps.length, task: this.task, path: this.path, scope: this.scope }; }
  private note(step: Omit<Step, keyof Moment>): void {
    const { root } = this;
    if (root !== undefined && this.mode === "on") root.steps.push({ ...this.now(root), ...step });
  }

  /** An element is made, and its children are, by `body`. */
  makes<T>(el: RenderElement, document: boolean, body: () => T): T {
    if (this.mode === "loose") this.loosens(el.call, this.alone);
    const birth = this.born(el, el.call, el.file, document && this.making.every((m) => m.page));
    const result = this.under({ holder: el, apart: false, again: false, page: birth?.page === true }, body);
    if (birth !== undefined && this.root !== undefined) {
      birth.done = this.now(this.root);
      // (so that what comes next has a later number)
      this.note({ does: "mention", node: el.call, file: el.file, el });
    }
    return result;
  }
  born(el: Holder, call: CallNode, file: TreeFile, page = false): Birth | undefined {
    const { root } = this;
    if (root === undefined || this.mode !== "on") return undefined;
    let parent: Holder | undefined;
    let apart = false;
    for (let i = this.making.length - 1; i >= 0; i--) {
      const m = this.making[i]!;
      // (after an `await`, the element whose callback it is in isn't the one being filled any more)
      if (m.task !== this.task) break;
      parent = m.holder;
      apart = m.apart && parent === undefined;
      if (parent !== undefined || apart) break;
    }
    const birth: Birth = { el, call, file, parent, apart, born: this.now(root), done: undefined, page };
    root.births.set(el, birth);
    return birth;
  }
  /** A handler makes an element with `createElement()`, which isn't followed. */
  makesUnseen(call: CallNode): void { this.loosens(call, undefined); }
  /** What `document.createElement()` makes has no parent until it is put somewhere. */
  created(el: RenderElement): void {
    if (this.mode === "loose") this.loosens(el.call, this.alone);
    const birth = this.elsewhere(undefined, () => this.born(el, el.call, el.file));
    if (birth !== undefined) this.note({ does: "mention", node: el.call, file: el.file, el });
  }

  /** Where the making of an element is: `yes` when it is certainly going on, `maybe` when this may also run after it. */
  private isMade(el: Holder): "yes" | "maybe" | "no" {
    let sure = true;
    for (let i = this.making.length - 1; i >= 0; i--) {
      const m = this.making[i]!;
      if (m.task !== this.task) return "no";
      if (m.holder === el) return m.page ? "no" : sure && !this.put.has(el) ? "yes" : "maybe";
      if (m.again) sure = false;
    }
    return "no";
  }

  /** An element leaves its place. */
  removes(el: Holder | undefined, node: TsNode, file: TreeFile, frame: Frame | undefined, found?: string): void {
    if (this.mode !== "on") return;
    const made = el === undefined ? "no" : this.isMade(el);
    this.note({ does: made === "yes" ? "void" : made === "maybe" ? "acts" : "remove", node, file, el, found, frame });
  }
  stirs(node: TsNode, file: TreeFile): void { this.note({ does: "stir", node, file }); }
  empties(el: RenderElement, node: TsNode, file: TreeFile): void { this.note({ does: "empty", node, file, el }); }
  looks(call: CallNode, file: TreeFile, from: Value | undefined): void {
    if (this.mode === "loose") this.loosens(call, this.alone);
    this.note({ does: "look", node: call, file, from });
  }
  mentions(v: Value, id: TsNode, file: TreeFile, mayDiffer: boolean): void {
    for (const a of alternatives(v)) {
      const el = elementIn(a);
      if (el === undefined) continue;
      if (mayDiffer) this.doubtful.add(el);
      this.note({ does: "mention", node: id, file, el });
    }
  }
  /** A variable gets an element. */
  holds(v: Value, decl: TsNode, file: TreeFile): void {
    if (this.mode !== "on") return;
    for (const a of alternatives(v)) {
      const el = elementIn(a);
      if (el === undefined) continue;
      const names = this.names.get(el);
      if (names === undefined) this.names.set(el, new Map([[decl, file]]));
      else names.set(decl, file);
    }
  }

  /** Values go to code the source doesn't show, which may do anything with them, whenever it wants. */
  hands(values: readonly Value[], node: TsNode, file: TreeFile): void {
    const els: RenderElement[] = [];
    const seen = new Set<Value>();
    let unknown = false;
    const into = (v: Value): void => {
      if (seen.has(v)) return;
      seen.add(v);
      const el = elementIn(v);
      if (el !== undefined) { els.push(el); if (this.doubtful.has(el)) unknown = true; }
      else if (v.k === "fn") this.handsFunction(v.fn);
      else if (v.k === "one") v.of.forEach(into);
      else if (v.k === "arr") { into(v.item); v.items?.forEach(into); this.reorders(v); }
      else if (v.k === "obj") for (const p of v.props.values()) into(p.value);
    };
    values.forEach(into);
    if (els.length > 0) this.note({ does: "hand", node, file, els, unknown });
    for (const el of els) this.put.add(el);
  }
  handsFunction(fn: Closure): void { this.root?.handed.add(fn.node); }

  /** A method of the DOM runs. */
  calls(call: CallNode, name: string, receiver: Value | undefined, args: readonly Value[], file: TreeFile, frame: Frame | undefined): void {
    const puts = PUTS.get(name);
    if (COPIES.has(name)) for (const a of receiver === undefined ? [undefined] : alternatives(receiver)) this.copied.push({ call: a?.k === "el" && !this.doubtful.has(a.el) ? a.el.call : undefined, file });
    if (this.mode === "loose") {
      if (puts !== undefined) this.loosens(call, this.alone);
      if (this.reaching !== undefined && ACTS.has(name)) {
        this.reaching.add(call);
        for (let f = frame; f !== undefined; f = f.parent) this.reaching.add(f.call);
      }
      return;
    }
    if (this.mode !== "on") return;
    const on = receiver === undefined ? undefined : elementIn(receiver);
    const [first, second] = args.map(elementIn);
    if (REBUILDS.test(name)) this.note({ does: "acts", node: call, file, frame });
    if ((name === "remove" && call.arguments.length === 0) || name === "replaceWith") {
      if (on !== undefined) this.removes(on, call, file, frame);
      else if (receiver?.k === "dom" && receiver.from === "query" && receiver.list !== true && receiver.selector !== undefined) this.removes(undefined, call, file, frame, receiver.selector);
      else this.note({ does: "acts", node: call, file, frame });
    } else if (name === "before" || name === "after") this.note({ does: on !== undefined && this.isMade(on) === "yes" ? "void" : "acts", node: call, file, el: on, frame });
    else if (name === "removeChild" && first !== undefined) this.removes(first, call, file, frame);
    else if (name === "replaceChild" && second !== undefined) this.removes(second, call, file, frame);
    else if (name === "removeChild" || name === "replaceChild") this.note({ does: "acts", node: call, file, frame });
    else if (name === "replaceChildren" && on !== undefined) this.empties(on, call, file);
    if (puts === undefined) return;
    const els: RenderElement[] = [];
    let unknown = false;
    const into = (v: Value): void => {
      const el = elementIn(v);
      if (el !== undefined) { els.push(el); if (this.doubtful.has(el)) unknown = true; }
      else if (v.k === "one") v.of.forEach(into);
      else if (v.k === "arr") into(v.item);
      else if (v.k !== "lit" && v.k !== "str" && v.k !== "num" && v.k !== "bool") unknown = true;
    };
    const [from, to] = puts;
    call.arguments.forEach((arg, i) => { if (i >= from && (to === undefined || i < to) && !isFresh(arg, file)) into(args[i] ?? { k: "?" }); });
    if (els.length > 0 || unknown) this.note({ does: "insert", node: call, file, els, unknown, into: BESIDE.has(name) ? undefined : on });
    for (const el of els) this.put.add(el);
    if (unknown) for (const { holder } of this.making) if (holder !== undefined) this.put.add(holder);
    else this.plain.add(call);
  }
}
const BESIDE: ReadonlySet<string> = new Set(["before", "after", "replaceWith", "insertNode", "surroundContents"]);

/** Whether an argument, as written, makes a node of its own: `document.createTextNode("x")`. (One that `createElement()` makes is known by its value.) */
export function isFresh(arg: TsNode, file: TreeFile): boolean {
  const name = file.libOf.get(arg as CallNode);
  return name !== undefined && MAKES.test(name) && !/^createElement/.test(name);
}
