/**
 * Whether an element can be on the page when code looks for it, or changes it.
 *
 * An element is on the page from where it is made to where it is removed. The
 * interpreter notes both, and every lookup, as {@link Step}s (presence-steps.ts).
 * Here they are put in order: what runs before what, through function calls,
 * `await`, promises, microtasks, frames, timers, `onMount` and handlers. Only
 * an order the specifications promise counts. From that:
 *
 * - W127: a lookup that always runs when nothing it looks for is there
 * - W128: `remove()` on an element that has no place yet, so it does nothing
 * - W129: anything done with an element that was removed, and that nothing puts back
 *
 * An element that may be made again, put back, or that code the source doesn't
 * show has, may be there at any time.
 */

import type { TsNode } from "./analyzer";
import { listenersOf, type Place } from "./event-rules";
import { formatTag } from "./nesting";
import { PUTS, elementIn, isFresh, type Birth, type End, type Holder, type Moment, type Path, type Presence, type Root, type Step, type Task } from "./presence-steps";
import { LOOKUPS, alternatives, type BinaryNode, type CallNode, type Frame, type Interpreter, type RenderElement, type TreeFile } from "./render-tree";
import type { PlacedFinding } from "./tree-rules";

interface AccessNode extends TsNode { readonly expression: TsNode; readonly name: TsNode }
interface NamedNode extends TsNode { readonly name?: TsNode; readonly initializer?: TsNode }
interface IfNode extends TsNode { readonly expression: TsNode; readonly thenStatement: TsNode }

// =============================================================================
// What runs before what
// =============================================================================

/** Whether code in `inner` is in all the parts of `outer`, so that what is in `outer` runs each time it does. */
const isIn = (outer: Path, inner: Path): boolean => outer.length <= inner.length && outer.every((p, i) => p === inner[i]);
/** Callbacks that wait until the code that runs now has ended. The code that starts an event runs its handlers at once. */
const waits = (task: Task): boolean => task.kind !== "event" && task.kind !== "unknown";
/** Callbacks that run before any timer, frame or event of the person using the page. */
const isMicro = (task: Task): boolean => task.kind === "microtask";
const endOf = (end: End, root: Root): Moment => ({ root, i: Infinity, task: end.task, path: end.path, scope: undefined });

/** Whether nothing that may run a handler at once comes between two steps. */
function isCalm(root: Root, from: number, to: number): boolean {
  for (let i = Math.max(0, from); i < Math.min(to, root.steps.length); i++) if (root.steps[i]!.does === "stir") return false;
  return true;
}

/**
 * Whether `a` comes before every run of `b`. `sure`: whether `a` has certainly
 * happened by then; otherwise, only that it isn't still to come (for an `a`
 * that runs once).
 */
export function precedes(a: Moment, b: Moment, sure: boolean): boolean {
  if (a.root !== b.root) return false;
  if (a.task === b.task) return a.i < b.i && (!sure || isIn(a.path, b.path));
  // What led to `b`, back to the code that `a` is in
  for (let { task, path } = b; task.from !== undefined; { path, from: task } = task) {
    if (task.after.some((end) => precedes(a, endOf(end, a.root), sure))) return true;
    if (a.task !== task.from) continue;
    if (sure && !isIn(a.path, task.path)) return false;
    if (a.i < task.at) return true;
    // The rest of that code runs first too, if this waits for it to end
    if (waits(task)) return task.kind !== "await" || isIn(task.path, path);
    return isCalm(a.root, task.at, a.i);
  }
  return besides(a, b, sure);
}

/** The tasks that led to this one, itself first. */
function leading(task: Task): Task[] {
  const all: Task[] = [];
  for (let t: Task | undefined = task; t !== undefined; t = t.from) all.push(t);
  return all;
}

/** Whether `a` comes before `b`, each in a callback that the same code starts. */
function besides(a: Moment, b: Moment, sure: boolean): boolean {
  const [ofA, ofB] = [leading(a.task), leading(b.task)];
  const common = ofA.find((t) => ofB.includes(t));
  if (common === undefined) return false;
  const from = ofA.slice(0, ofA.indexOf(common));
  const first = from[from.length - 1];
  const then = ofB[ofB.indexOf(common) - 1];
  if (first === undefined || then === undefined) return false;
  if (!isStartedFirst(first, then, a.root)) return false;
  // What the first callback starts runs before the other only if it is a microtask, and the other isn't
  const inner = from.slice(0, -1);
  if (inner.length > 0 && !(inner.every(isMicro) && !isMicro(then))) return false;
  return !sure || (first.sure && isIn(first.path, then.path) && isIn(a.path, a.task.base) && inner.every((t, i) => t.sure && isIn(t.path, from[i + 1]!.base)));
}

/** Whether of two callbacks the same code starts, one always runs first. */
function isStartedFirst(a: Task, b: Task, root: Root): boolean {
  if (isMicro(a)) {
    if (b.kind === "timer" || b.kind === "frame") return true;
    if (isMicro(b)) return a.at < b.at;
    return b.kind === "event" && isCalm(root, b.at, Infinity);
  }
  if (a.at >= b.at) return false;
  if (a.kind === "frame") return b.kind === "frame";
  return a.kind === "timer" && b.kind === "timer" && a.delay !== undefined && b.delay !== undefined && Math.max(0, a.delay) <= Math.max(0, b.delay);
}

// =============================================================================
// When an element is there
// =============================================================================

/** Why a lookup finds nothing: what it looks for is gone, or not there yet. */
export interface Away {
  readonly when: "gone" | "early";
  /** The element that isn't there: the one that is looked for, or one around it. */
  readonly holder: Birth;
  /** For one that is gone: what took it away. */
  readonly by: Step | undefined;
}

/** An element a lookup may find: the one rendered, or all that a call makes. */
export interface Sought { readonly el: RenderElement | undefined; readonly call: CallNode }

/** Something that takes an element away, and what it took. */
interface Removal extends Moment { readonly step: Step; readonly el: Holder }

const PAGE_TAGS = /^html:(?:html|head|body)$/;
const isPage = (b: Birth): boolean => b.page || (b.el.kind === "element" && PAGE_TAGS.test(b.el.tag));
const aloneIn = (el: RenderElement): Place => ({ el, ancestors: [], inside: [], elsewhere: [], known: false, holes: [], guards: [], onPage: false, mounted: undefined });

/** Works on the steps of some runs: those of the files a page loads together, or of one file. */
export class Timeline {
  private readonly interpreter: Interpreter;
  private readonly presence: Presence;
  private readonly roots: readonly Root[];
  private readonly files: ReadonlySet<TreeFile>;
  /** Whether it is about whole pages: then the code that nothing in them runs was run by itself ({@link Presence.loosely}). */
  private readonly whole: boolean;
  private readonly steps: readonly Step[];
  private readonly inserts: readonly Step[];
  /** Whether code that may put any element anywhere may run at any time. */
  private readonly anything: boolean;
  private readonly removalsOf = new Map<Holder, readonly Removal[]>();
  /** What a removal of a looked up element takes, when that can only be one. */
  private readonly only: ((selector: string) => CallNode | undefined) | undefined;

  constructor(interpreter: Interpreter, roots: readonly Root[], files: ReadonlySet<TreeFile>, only?: (selector: string) => CallNode | undefined) {
    this.interpreter = interpreter;
    this.presence = interpreter.presence;
    this.roots = roots;
    this.files = files;
    this.whole = only !== undefined;
    this.only = only;
    for (const root of roots) this.follow(root);
    this.steps = roots.flatMap((r) => r.steps);
    this.inserts = this.steps.filter((s) => s.does === "insert");
    this.anything = [...files].some((f) => this.putsUnseen(f));
  }

  /** Run the handlers of the elements a run made. */
  private follow(root: Root): void {
    if (root.followed) return;
    root.followed = true;
    const births = [...root.births.values()];
    const listeners = (b: Birth): ReturnType<typeof listenersOf> => (b.el.kind === "element" ? listenersOf([aloneIn(b.el)]) : []);
    for (const b of births) for (const l of listeners(b)) for (const h of l.handlers) {
      this.presence.followed.add(h.node);
      this.interpreter.follow(root, b, h);
    }
    // The handlers of what a handler makes aren't followed in turn
    for (const b of [...root.births.values()].slice(births.length)) for (const l of listeners(b)) for (const h of l.handlers) {
      root.handed.add(h.node);
      this.interpreter.follow(root, undefined, h);
    }
  }

  /** Whether a function around `node` was given to code that may run it at any time. */
  private isHanded(node: TsNode): boolean {
    for (let n: TsNode | undefined = node; n !== undefined; n = n.parent) if (this.roots.some((r) => r.handed.has(n!))) return true;
    return false;
  }
  /** Whether code may run in another way than the steps show. */
  private isLoose(node: TsNode): boolean { return (this.whole && this.presence.isLoose(node)) || this.roots.some((r) => r.reached.has(node)) || this.isHanded(node); }

  /** Whether a file puts elements somewhere in code that isn't seen to run, or that may run at any time. */
  private putsUnseen(file: TreeFile): boolean {
    const seen = new Set(this.inserts.map((s) => s.node));
    const ran = new Set(this.steps.map((s) => s.node));
    return [...file.libOf].some(([call, name]) => {
      const puts = PUTS.get(name);
      if (puts === undefined) return false;
      const own = call.arguments.slice(...puts).every((a) => this.isOwn(a, file));
      return !own && (this.isLoose(call) || (!seen.has(call) && !ran.has(call) && !this.ranWithout(call)));
    });
  }
  /** Whether a call that puts nothing that matters anywhere was run: its arguments were texts. */
  private ranWithout(call: TsNode): boolean { return this.presence.plain.has(call); }

  /** Whether an argument is a text or a node made for it: nobody else has it. */
  private isOwn(arg: TsNode, file: TreeFile): boolean {
    const { K } = this.interpreter;
    return arg.kind === K.StringLiteral || arg.kind === K.NoSubstitutionTemplateLiteral || arg.kind === K.TemplateExpression || isFresh(arg, file)
      || (arg.kind === K.CallExpression && (file.fia.get(arg as CallNode) === "element" || /^createElement/.test(file.libOf.get(arg as CallNode) ?? "")));
  }

  private birthOf(el: Holder | undefined): Birth | undefined {
    if (el === undefined) return undefined;
    for (const r of this.roots) { const b = r.births.get(el); if (b !== undefined) return b; }
    return undefined;
  }

  /** Whether a step is about this element: for one of another run, about one the same call makes. */
  private isOn(el: Holder, b: Birth, root: Root): boolean { return el === b.el || (root !== b.born.root && el.call === b.call); }
  private putsOf(b: Birth): readonly Step[] { return this.inserts.filter((s) => s.els!.some((e) => this.isOn(e, b, s.root))); }

  /** What an element is in, from the nearest outwards, itself first: as long as the source says that it stays there. */
  private around(birth: Birth): readonly Birth[] {
    const all: Birth[] = [];
    for (let b: Birth | undefined = birth; b !== undefined && !all.includes(b);) {
      all.push(b);
      if (this.anything || this.inserts.some((s) => s.unknown === true) || this.isGiven(b)) break;
      const puts = this.putsOf(b);
      const [put] = puts;
      // One made with createElement() is where it was put, if that was once
      if (b.done === undefined) b = puts.length === 1 && put!.scope === b.born.scope ? this.birthOf(put!.into) : undefined;
      else b = puts.length === 0 ? this.birthOf(b.parent) : undefined;
    }
    return all;
  }

  /** Whether code the source doesn't show has an element, and may put it anywhere. */
  private isGiven(b: Birth): boolean {
    return this.steps.some((s) => s.does === "hand" && (s.unknown === true || s.els!.some((e) => this.isOn(e, b, s.root))));
  }

  /** Whether code copies an element, or one it is in: a copy has the same tag, id and classes. */
  private isCopied(b: Birth): boolean {
    const copied = new Set(this.presence.copied.flatMap((c) => (this.files.has(c.file) ? [c.call] : [])));
    if (copied.size === 0) return false;
    if (copied.has(undefined)) return true;
    for (let at: Birth | undefined = b; at !== undefined; at = this.birthOf(at.parent)) if (copied.has(at.call) || at.done === undefined || this.putsOf(at).length > 0) return true;
    return this.anything || this.inserts.some((s) => s.unknown === true);
  }

  /** What certainly takes an element away, after which nothing puts it back. */
  removals(b: Birth): readonly Removal[] {
    let known = this.removalsOf.get(b.el);
    if (known === undefined) this.removalsOf.set(b.el, (known = this.removalsIn(b)));
    return known;
  }
  private removalsIn(b: Birth): readonly Removal[] {
    if (this.anything || this.presence.doubtful.has(b.el) || this.isGiven(b)) return [];
    const { root } = b.born;
    const found: Removal[] = [];
    const at = b.done ?? b.born;
    /** Whether something happens once for each time the element is made, before `r`. */
    const isBefore = (s: Moment, r: Moment): boolean => s.scope === b.born.scope && precedes(s, r, false);
    for (const s of root.steps) {
      let r: Moment = s;
      if (s.does === "remove" && s.el === undefined) {
        const when = b.born.scope === undefined && s.found !== undefined && this.only?.(s.found) === b.call && [...root.births.values()].filter((o) => o.call === b.call).length === 1 ? this.lookedUp(s, root) : undefined;
        if (when === undefined || !this.isThere(b, when)) continue;
        r = { ...s, path: when.path };
      } else if (s.does === "empty") {
        if (s.el === undefined || this.presence.doubtful.has(s.el) || !this.isChild(b, s.el)) continue;
      } else if (s.does !== "remove" || s.el !== b.el) continue;
      // One that is made again and again: each has to be removed where it is made
      if (b.born.scope !== undefined && s.scope !== b.born.scope) continue;
      if (!precedes(at, r, false)) continue;
      if (this.inserts.some((p) => (p.unknown === true || p.els!.some((e) => this.isOn(e, b, p.root))) && !isBefore(p, r) && !(p.node === s.node && !p.els!.includes(b.el as RenderElement) && p.unknown !== true))) continue;
      found.push({ ...r, step: s, el: b.el });
    }
    return found;
  }
  /** Whether an element has its place on the page by then, if it is made at all, and nothing moves it or what it is in. */
  private isThere(birth: Birth, when: Moment): boolean {
    for (let b: Birth | undefined = birth; b !== undefined; b = this.birthOf(b.parent)) {
      if (b.done === undefined || b.apart || b.el.kind !== "element" || this.isGiven(b) || this.putsOf(b).length > 0) return false;
      if (isPage(b)) return true;
      if (!precedes(b.done, when, false)) return false;
      if (b.parent === undefined) return true;
    }
    return false;
  }
  private isChild(b: Birth, of: Holder): boolean {
    const puts = this.putsOf(b);
    return b.done === undefined ? puts.length === 1 && puts[0]!.into === of : puts.length === 0 && b.parent === of;
  }

  /**
   * Where `found.value.remove()` looked for what it removes: in
   * `const found = query("main"); if (found.ok) found.value.remove();`, which
   * leaves no such element whether it was there or not.
   */
  private lookedUp(s: Step, root: Root): Moment | undefined {
    const { interpreter } = this;
    const { K } = interpreter;
    const call = s.node as CallNode;
    const value = call.expression.kind === K.PropertyAccessExpression ? (call.expression as AccessNode).expression : undefined;
    const held = value?.kind === K.PropertyAccessExpression ? (value as AccessNode).expression : undefined;
    if (held?.kind !== K.Identifier || call.parent?.kind !== K.ExpressionStatement) return undefined;
    const decl = interpreter.declarationOf(s.file, held) as NamedNode | undefined;
    const looks = root.steps.filter((l) => l.does === "look" && l.node === decl?.initializer && l.from === undefined);
    const [look] = looks;
    if (looks.length !== 1 || look!.scope !== s.scope || look!.task !== s.task) return undefined;
    let around = call.parent.parent;
    if (around?.kind === K.Block) around = around.parent;
    const guarded = around?.kind === K.IfStatement && (around as IfNode).expression.getText(s.file.file) === `${held.getText(s.file.file)}.ok`
      && interpreter.isWithin(s.node, (around as IfNode).thenStatement) && s.path.length === look!.path.length + 1 && isIn(look!.path, s.path);
    return guarded ? { ...s, i: look!.i, path: look!.path } : { ...s, i: look!.i };
  }

  /**
   * Why nothing `call` may find is there, whenever it runs: for each element,
   * one reason. Undefined when one may be, or when the source doesn't say.
   */
  away(call: CallNode, sought: readonly Sought[]): readonly Away[] | undefined {
    const looks = this.steps.filter((s) => s.does === "look" && s.node === call);
    if (looks.length === 0 || this.isLoose(call)) return undefined;
    const found = new Map<Holder, Away>();
    for (const { el, call: made } of sought) {
      if (this.isLoose(made)) return undefined;
      const own = this.birthOf(el);
      const births = own !== undefined ? [own] : this.roots.flatMap((r) => [...r.births.values()].filter((b) => b.call === made));
      // One that only other pages have isn't there, and isn't what this is about
      if (births.length === 0 && this.presence.roots.some((r) => [...r.births.values()].some((b) => b.call === made))) continue;
      if (births.length === 0) return undefined;
      if (births.some((b) => this.isCopied(b))) return undefined;
      for (const b of births) for (const look of looks) {
        const why = this.awayAt(b, look);
        if (why === undefined) return undefined;
        found.set(why.holder.el, why);
      }
    }
    return found.size > 0 ? [...found.values()] : undefined;
  }

  private awayAt(birth: Birth, look: Step): Away | undefined {
    const around = this.around(birth);
    const within = this.searched(look);
    if (within === undefined) return undefined;
    for (const [i, b] of around.entries()) {
      // A search in an element finds what is in it, wherever that element is
      if (within !== "page" && !around.slice(i + 1).some((a) => within.includes(a.el))) continue;
      for (const r of this.removals(b)) if (this.isAfter(look, b, r)) return { when: "gone", holder: b, by: r.step };
      if (this.isEarly(look, b)) return { when: "early", holder: b, by: undefined };
    }
    return undefined;
  }

  /** Where a lookup looks: undefined when the source doesn't say. */
  private searched(look: Step): "page" | readonly Holder[] | undefined {
    if (look.from === undefined) return "page";
    const from = (look.node as CallNode).arguments[1];
    if (from !== undefined && /^(?:(?:window|globalThis)\.)?document(?:\.(?:body|documentElement))?$/.test(from.getText(look.file.file))) return "page";
    const each = alternatives(look.from);
    const els = each.map(elementIn);
    return els.every((el) => el !== undefined && !this.presence.doubtful.has(el)) ? els.map((el) => el!) : undefined;
  }

  /** Whether a lookup never runs between an element being made and its removal. */
  private isAfter(look: Moment, b: Birth, r: Removal): boolean {
    if (precedes(r, look, true) && b.born.scope === undefined) return true;
    // Removed in the same stretch of code that makes it, and nothing else runs until then
    const { born } = b;
    if (r.task !== born.task || r.scope !== born.scope || !isIn(r.path, born.path) || r.i < born.i || !isCalm(born.root, born.i, r.i)) return false;
    return look.root !== born.root || look.task !== born.task || look.i < born.i || look.i > r.i;
  }

  /** Whether a lookup always runs before an element is put in its place. */
  private isEarly(look: Moment, b: Birth): boolean {
    if (look.scope !== undefined || b.el.kind !== "element" || isPage(b) || !precedes(look, b.done ?? b.born, false)) return false;
    return precedes(look, b.born, false) || !this.inserts.some((p) => p.root === look.root && p.i > b.born.i && p.i < look.i && (p.unknown === true || p.els!.includes(b.el as RenderElement)));
  }

  // ── What does nothing ──────────────────────────────────────────────────────

  /** W128: what would take an element from its place, or put something next to it, while it has none. */
  tooSoon(file: TreeFile): readonly PlacedFinding[] {
    const { interpreter } = this;
    const found = new Map<TsNode, PlacedFinding>();
    for (const s of this.steps) {
      if (s.does !== "void" || s.el?.kind !== "element" || this.presence.doubtful.has(s.el)) continue;
      const { el } = s;
      if (this.isPutInLoop(s, el)) continue;
      // hide(el) may be right elsewhere: then the call of it in the element's own children is the mistake
      const inPlace = interpreter.isWithin(s.node, el.call) || this.isCallbacksOwn(s);
      let at: { readonly node: TsNode; readonly file: TreeFile } | undefined = inPlace && this.isVoid(s, s.node) ? s : undefined;
      for (let f = s.frame; at === undefined && f !== undefined; f = f.parent) if (interpreter.isWithin(f.call, el.call) && this.isVoid(s, f.call)) at = { node: f.call, file: f.file };
      if (at?.file !== file || found.has(at.node)) continue;
      const tag = formatTag(el.tag);
      const name = methodOf(s);
      const does = name === "remove" ? "removes nothing" : name === "replaceWith" ? "replaces nothing" : "adds nothing";
      found.set(at.node, {
        code: "W128", node: at.node, fixes: [],
        message: `${tag} gets its place on the page only when its children are done, so in the browser ${name}() ${does} here, and ${tag} is shown all the same. (On a prerendered page it does work, on the server's ${tag}.) Call it after the ${tag} is made: on what the call returns, or in the onMount() its children callback is given.`,
        related: [{ spot: { node: el.call.expression, file: el.file }, says: `${tag} is made here` }],
      });
    }
    return [...found.values()];
  }

  /** Whether a step is in a loop, or in other code that runs again, and the element gets a place of its own somewhere: the next round may find it there. */
  private isPutInLoop(s: Step, el: RenderElement): boolean {
    const b = this.birthOf(el);
    return b === undefined || (s.scope !== b.born.scope && (this.isGiven(b) || this.inserts.some((p) => p.unknown === true || p.els!.some((e) => this.isOn(e, b, p.root)))));
  }

  /** Whether what a step does is in vain each time `by` runs: the step itself, or a call that leads to it. */
  private isVoid(s: Step, by: TsNode): boolean {
    const leads = (f: Frame | undefined): boolean => f !== undefined && (f.call === by || leads(f.parent));
    return !this.isLoose(by) && this.steps.every((o) => o.node !== s.node || o.does === "void" || o.does === "insert" || (by !== s.node && !leads(o.frame)));
  }
  /** Whether a step is about the element a callback is given where it is written: `Card((el) => { el.remove(); })`. */
  private isCallbacksOwn(s: Step): boolean {
    const { interpreter } = this;
    const { K } = interpreter;
    const { expression, arguments: args } = s.node as CallNode;
    const receiver = expression?.kind === K.PropertyAccessExpression ? (expression as AccessNode) : undefined;
    const name = receiver?.name.getText(s.file.file);
    const el = name === "removeChild" ? args[0] : name === "replaceChild" ? args[1] : receiver?.expression;
    const decl = el?.kind === K.Identifier ? interpreter.declarationOf(s.file, el) : undefined;
    return decl?.parent !== undefined && interpreter.isFunction(decl.parent) && interpreter.isArgument(decl.parent);
  }

  /** W129: what is done with an element after it was removed, by itself or with what it is in, when nothing puts it back. */
  unseen(file: TreeFile): readonly PlacedFinding[] {
    const mentions = Map.groupBy(this.steps.filter((s) => s.does === "mention" && s.file === file), (s) => s.node);
    const found: PlacedFinding[] = [];
    for (const [node, steps] of mentions) {
      const use = this.useOf(node, file);
      if ((use.as !== "change" && use.as !== "use") || this.isLoose(node)) continue;
      let why: Removal | undefined;
      let of: Holder | undefined;
      const all = steps.every((s) => {
        const b = this.birthOf(s.el);
        why = b === undefined ? undefined : this.goneBy(b, s);
        of = b?.el;
        return why !== undefined;
      });
      if (!all || why === undefined || why.el.kind !== "element" || of?.kind !== "element" || why.step.node === use.node) continue;
      const tag = formatTag(of.tag);
      const outer = formatTag(why.el.tag);
      found.push({
        code: "W129", node: use.node, fixes: [],
        message: `${tag} was removed before this${why.el === of ? "" : `, with the ${outer} it is in`}, and nothing puts it back, so ${adviceOn(use)}`,
        related: [{ spot: { node: why.step.node, file: why.step.file }, says: `${outer} is removed here` }],
      });
    }
    return found;
  }

  /** What took an element from the page for good before `s`: it was removed, or what it is in was. */
  private goneBy(b: Birth, s: Step): Removal | undefined {
    const around = this.around(b);
    for (const [i, a] of around.entries()) {
      // (one made again and again goes with what each round makes)
      if (a.born.scope !== b.born.scope) return undefined;
      const r = this.removals(a).find((o) => o.scope === a.born.scope && precedes(o, s, true));
      if (r !== undefined) return around.slice(0, i + 1).every((o) => this.isForgotten(o, r)) ? r : undefined;
    }
    return undefined;
  }

  private readonly forgotten = new Map<Step, Map<Holder, boolean>>();
  /** Whether nothing that is done with an element may put it back, or what is in it, where that isn't seen. */
  private isForgotten(b: Birth, r: Removal): boolean {
    let known = this.forgotten.get(r.step);
    if (known === undefined) this.forgotten.set(r.step, (known = new Map()));
    let is = known.get(b.el);
    if (is === undefined) known.set(b.el, (is = this.isForgottenAt(b, r)));
    return is;
  }
  private isForgottenAt(b: Birth, r: Removal): boolean {
    const { interpreter } = this;
    const { K } = interpreter;
    if (b.el.kind !== "element" || this.isLoose(b.call) || !this.isKept(b.el, b.file, b.call)) return false;
    const seen = new Map<TsNode, Step[]>();
    for (const s of this.steps) if (s.does === "mention" && s.el === b.el && s.node !== b.call) { const list = seen.get(s.node); if (list === undefined) seen.set(s.node, [s]); else list.push(s); }
    for (const [node, steps] of seen) {
      const { as } = this.useOf(node, steps[0]!.file);
      if (as === "leak" || (as === "give" && !this.isKept(b.el, steps[0]!.file, node))) return false;
      if (as === "read" && !steps.every((s) => s.scope === b.born.scope && precedes(s, r, false))) return false;
    }
    // Where the variables that hold it are named in code that isn't seen to run
    for (const [decl, file] of this.presence.names.get(b.el) ?? []) {
      const { name } = decl as NamedNode;
      if (name === undefined) return false;
      const text = name.getText(file.file);
      const statement = decl.parent?.parent;
      if (statement !== undefined && /^export\b/.test(statement.getText(file.file)) && decl.kind === K.VariableDeclaration) return false;
      if (new RegExp(`export\\s*\\{[^}]*(?<![\\w$])${text.replace(/\$/g, "\\$")}(?![\\w$])`).test(file.source)) return false;
      let hidden = false;
      const visit = (n: TsNode): void => {
        if (n.kind === K.Identifier && n !== name && !seen.has(n) && n.getText(file.file) === text && !this.isLabel(n) && interpreter.declarationOf(file, n) === decl) {
          const { as } = this.useOf(n, file);
          if (as !== "change" && as !== "use" && as !== "none") hidden = true;
        }
        n.forEachChild(visit);
      };
      file.file.forEachChild(visit);
      if (hidden) return false;
    }
    return true;
  }
  /** A name that isn't the variable: `x.main`, `{ main: 1 }`. */
  private isLabel(n: TsNode): boolean {
    const { K } = this.interpreter;
    const p = n.parent as (TsNode & { readonly name?: TsNode }) | undefined;
    return p !== undefined && p.name === n && (p.kind === K.PropertyAccessExpression || p.kind === K.PropertyAssignment);
  }

  /** Whether what an expression gives goes only where its uses are seen: a variable, or nowhere. */
  private isKept(el: RenderElement, file: TreeFile, node: TsNode): boolean {
    const { K } = this.interpreter;
    let at: TsNode = node;
    let inFile = file;
    for (let frame = el.frame, deep = 0; deep < 32; deep++) {
      while (at.parent?.kind === K.ParenthesizedExpression || at.parent?.kind === K.AwaitExpression) at = at.parent;
      const p = at.parent;
      if (p === undefined) return false;
      if (p.kind === K.ExpressionStatement || p.kind === K.VariableDeclaration) return true;
      if (p.kind === K.PropertyAccessExpression) return this.useOf(at, inFile).as !== "leak";
      if (p.kind !== K.ReturnStatement && p.kind !== K.ArrowFunction) return false;
      let fn: TsNode | undefined = p;
      while (fn !== undefined && !this.interpreter.isFunction(fn)) fn = fn.parent;
      if (fn === undefined) return false;
      // What a children callback gives goes nowhere; mount() puts it on the page once
      const by = fn.parent as CallNode | undefined;
      if (by?.kind === K.CallExpression && by.arguments?.includes(fn) && inFile.fia.has(by)) return inFile.fia.get(by) !== "signal";
      while (frame !== undefined && frame.fn !== fn) frame = frame.parent;
      if (frame === undefined) return false;
      at = frame.call;
      inFile = frame.file;
      frame = frame.parent;
    }
    return false;
  }

  /**
   * What the code does with an element it names: `change` what it shows, `use`
   * it in another way, `read` all of it or put it somewhere, `give` it to a
   * variable or a caller, `none`, or `leak` it to where it isn't followed.
   */
  private useOf(id: TsNode, file: TreeFile): Use {
    const { K } = this.interpreter;
    const is = (as: "read" | "give" | "none" | "leak"): Use => ({ as, node: id, name: "" });
    const use = (node: TsNode, name: string): Use => ({ as: "use", node, name });
    let at = id;
    while (at.parent?.kind === K.ParenthesizedExpression || at.parent?.kind === K.NonNullExpression) at = at.parent;
    const p = at.parent;
    if (p === undefined) return is("leak");
    /** Whether nothing gets what an expression gives. */
    const alone = (n: TsNode): boolean => n.parent?.kind === K.ExpressionStatement || n.parent?.kind === K.VoidExpression || n.parent?.kind === K.ArrowFunction;
    if (p.kind === K.ExpressionStatement || p.kind === K.VoidExpression || p.kind === K.TypeOfExpression) return is("none");
    // const { title } = box
    if (p.kind === K.VariableDeclaration && (p as NamedNode).name?.kind === K.ObjectBindingPattern) return use(id, "this");
    if (p.kind === K.VariableDeclaration || p.kind === K.ReturnStatement || p.kind === K.ArrowFunction) return is("give");
    if (p.kind === K.IfStatement || p.kind === K.PrefixUnaryExpression) return is("none");
    if (p.kind === K.BinaryExpression && /^(?:[=!]==?|instanceof)$/.test((p as BinaryNode).operatorToken.getText(file.file))) return is("none");
    // for (const el of [a, b]), [a, b].forEach(...): the variable that gets it is followed
    if (p.kind === K.ArrayLiteralExpression && this.isGoneThrough(p, file)) return is("none");
    if (p.kind === K.CallExpression && (p as CallNode).expression !== at) {
      const call = p as CallNode;
      // (a function of the project names it in turn)
      if (file.targets.has(call)) return is("none");
      const lib = file.libOf.get(call);
      const callee = call.expression.getText(file.file);
      if (lib === "removeChild" || /^console\b/.test(callee)) return is("none");
      if (LOOKUPS.has(file.helperOf.get(call) ?? "") || lib === "getComputedStyle") return use(call, `${callee}()`);
      return is(file.helperOf.has(call) || PUTS.has(lib ?? "") ? "read" : "leak");
    }
    if (p.kind === K.ElementAccessExpression && (p as AccessNode).expression === at) return use(p, "this");
    if (p.kind !== K.PropertyAccessExpression || (p as AccessNode).expression !== at) return is("leak");
    let member = p;
    let path = (p as AccessNode).name.getText(file.file);
    while (/^(?:classList|style|dataset)$/.test(path) && member.parent?.kind === K.PropertyAccessExpression && (member.parent as AccessNode).expression === member) {
      member = member.parent;
      path += `.${(member as AccessNode).name.getText(file.file)}`;
    }
    const by = member.parent;
    if (by?.kind === K.CallExpression && (by as CallNode).expression === member) {
      const call = by as CallNode;
      // (what shows a copy shows what was changed)
      if (path === "cloneNode") return is("read");
      if (CHANGING.test(path) && alone(call) && (!PUTS.has(path) || path === "replaceWith" || call.arguments.every((a) => this.isOwn(a, file)))) return { as: "change", node: call, name: path === "remove" ? path : `${path}()` };
      return use(call, `${path}()`);
    }
    if (by?.kind === K.BinaryExpression && (by as BinaryNode).left === member && (by as BinaryNode).operatorToken.kind === K.EqualsToken) {
      if (CHANGED.test(path) && alone(by)) return { as: "change", node: by, name: `this ${path.split(".")[0]}` };
      return use(by, path);
    }
    return use(member, path);
  }

  /** Whether a list is written only to go through it. */
  private isGoneThrough(list: TsNode, file: TreeFile): boolean {
    const { K } = this.interpreter;
    const p = list.parent;
    if (p?.kind === K.ForOfStatement) return true;
    return p?.kind === K.PropertyAccessExpression && (p as AccessNode).name.getText(file.file) === "forEach" && p.parent?.kind === K.CallExpression && (p.parent as CallNode).expression === p;
  }
}

/** What code does with an element: with which expression, and what that is called. */
interface Use { readonly as: "change" | "use" | "read" | "give" | "none" | "leak"; readonly node: TsNode; readonly name: string }

/** What a use of a removed element comes to, and what to do instead. */
function adviceOn({ as, name }: Use): string {
  if (name === "remove") return "remove() has nothing to remove. Leave it out.";
  if (as === "change") return `nobody sees what ${name} changes. Do it before the element is removed, or put the element back.`;
  if (name === "addEventListener()" || /^on[a-z]+$/.test(name)) return "nobody can use it, and there is nothing to listen for. Leave this out, or put the element back.";
  return `${name === "this" ? "this" : name} is about an element that isn't on the page. Do it before the element is removed, leave it out, or put the element back.`;
}

/** Methods that change what an element shows, and nothing else, */
const CHANGING = /^(?:append|prepend|appendChild|insertBefore|replaceChildren|insertAdjacentElement|insertAdjacentHTML|insertAdjacentText|remove|setAttribute|removeAttribute|toggleAttribute|classList\.(?:add|remove|toggle|replace)|style\.(?:setProperty|removeProperty))$/;
/** and properties that do. */
const CHANGED = /^(?:textContent|innerHTML|innerText|className|id|title|hidden|lang|dir|tabIndex|role|aria[A-Z]\w*|style\.\w+|dataset\.\w+)$/;

/** The name of the DOM method a step is a call of. */
function methodOf(s: Step): string {
  const callee = (s.node as CallNode).expression as Partial<AccessNode> | undefined;
  return callee?.name?.getText(s.file.file) ?? "remove";
}

/** W128 and W129 in one file. Call it after the file's trees were made ({@link TreeRules.check}). */
export function lifeProblems(file: TreeFile, interpreter: Interpreter): readonly PlacedFinding[] {
  const { presence } = interpreter;
  const roots = presence.roots.filter((r) => r.file === file);
  // Most files never take an element away
  const isOne = (s: Step): boolean => s.does === "remove" || s.does === "void" || s.does === "empty";
  const handles = [...file.libOf.values()].some((name) => REMOVES.test(name));
  if (!handles && !roots.some((r) => r.steps.some(isOne))) return [];
  const timeline = new Timeline(interpreter, roots, new Set([file]));
  return [...timeline.tooSoon(file), ...timeline.unseen(file)];
}
const REMOVES = /^(?:remove|removeChild|replaceWith|replaceChild|replaceChildren|before|after)$/;
