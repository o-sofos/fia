/**
 * What a signal decides on a page: which elements are there, what they say,
 * and what handlers turn it into. The rules about states (`state.ts`) and
 * about time and movement (`limits.ts`) are written with it.
 */

import { present, type Listener, type Place } from "./event-rules";
import { scenario, type Handlers } from "./keyboard";
import { fixed, rolesOf } from "./names";
import { alternatives, lit, truthy, type Act, type Changed, type Interpreter, type PropValue, type RenderElement, type RenderNode, type TreeFile, type Value, type When } from "./render-tree";
import { current } from "./selectors";
import type { TsNode } from "./analyzer";

/** A signal or store property that a handler writes, and the values it may have. */
export interface State extends Changed { readonly values: readonly Value[]; readonly write?: Act }

/** Whether something is there, or `undefined` when the source doesn't say; `used`: whether that depends on the state. */
export interface Shown { readonly now: boolean | undefined; readonly used: boolean }

const LIVE = new Set(["alert", "status", "log", "timer", "marquee"]);
/** Text the source doesn't fix, but that isn't empty. */
export const SOME = "\u0001";
/** More values than this aren't tried. */
const MAX_VALUES = 8;
const MOVES_FOCUS = /focus|showModal|\.show(?:Popover)?\(/i;
/** Where the word focus doesn't mean moving it: handlers, CSS, and the names of what is declared. */
const NOT_MOVING = /\b(?:function|const)\s+\w+|\bonfocus\w*|:?focus-(?:visible|within)\b|:focus\b|\bfocus:/gi;

export const same = (a: Changed, b: Changed): boolean => (a.key !== "" && a.key === b.key) || (a.on !== undefined && a.on.k !== "?" && a.on === b.on && a.prop === b.prop);
export const listed = (when: RenderNode): When | undefined => (when.kind === "alt" || when.kind === "opt" ? when.when : undefined);

/** The values a state may have, one of each kind: on and off, some text and none. */
export function valuesOf(type: Value): readonly Value[] | undefined {
  const values = alternatives(type).flatMap((a): readonly (Value | undefined)[] => {
    switch (a.k) {
      case "lit": return [a];
      case "bool": return [lit(false), lit(true)];
      case "str": return [lit(""), lit(SOME)];
      case "num": return [lit(0), lit(1)];
      case "obj": case "el": case "arr": return [a];
      case "?": return a.is === "obj" ? [{ k: "obj", props: new Map(), open: true }] : [undefined];
      default: return [undefined];
    }
  });
  const known = values.filter((v) => v !== undefined);
  return known.length === values.length && known.length > 1 && known.length <= MAX_VALUES ? known : undefined;
}

/** The model of one tree. */
export type StateModel = ReturnType<typeof stateModel>;

/** Work out what states decide on one tree. */
export function stateModel(places: readonly Place[], interpreter: Interpreter, handlers: Handlers) {
  const placeOf = new Map(places.map((p) => [p.el, p]));
  const live = places.filter((p) => !p.ancestors.some((a) => a.tag === "html:template") && ![p.el, ...p.ancestors].some((a) => present(a, "inert") === true));
  const parent = (p: Place): Place | undefined => (p.ancestors[0] !== undefined ? placeOf.get(p.ancestors[0]) : undefined);

  // ── What a state decides ───────────────────────────────────────────────────

  const known = new Map<string, Map<object, Shown>>();
  let count = 0;
  const numbers = new WeakMap<object, number>();
  const numberOf = (o: object): number => { let n = numbers.get(o); if (n === undefined) numbers.set(o, (n = ++count)); return n; };
  /** What was worked out for a state with a value; states are the same one by key. */
  const memo = (s: State, value: Value, about: object, work: () => Shown): Shown => {
    const id = `${s.key !== "" ? s.key : `${numberOf(s.on ?? s)}.${s.prop}`}|${value.k === "lit" ? `${typeof value.v}:${String(value.v)}` : numberOf(value)}`;
    let of = known.get(id);
    if (of === undefined) known.set(id, (of = new Map()));
    let shown = of.get(about);
    if (shown === undefined) of.set(about, (shown = work()));
    return shown;
  };

  const when = (p: PropValue | undefined, el: RenderElement, s: State, value: Value): { readonly value: Value; readonly used: boolean } =>
    (p === undefined ? { value: lit(undefined), used: false } : interpreter.valueWhen(p.value, p, el.frame, { ...s, value }));

  /** Whether a branch of a `Show` or `Match` is there. */
  function branch(node: RenderNode, index: number, w: When, s: State, value: Value): Shown {
    const r = interpreter.valueWhen(w.value, undefined, w.frame, { ...s, value });
    if (!r.used) return { now: undefined, used: false };
    const is = node.kind === "opt" ? w.is[0] : w.is[index];
    if (typeof is === "boolean") { const t = truthy(r.value); return { now: t === undefined ? undefined : t === is, used: true }; }
    if (r.value.k !== "lit" || r.value.v === SOME) return { now: undefined, used: true };
    const now = String(r.value.v);
    return { now: is === "_" ? !w.is.includes(now) : now === is, used: true };
  }

  /** Whether an element itself is kept from everyone, by `hidden` or `display: none`. */
  function veil(el: RenderElement, s: State, value: Value): Shown {
    return memo(s, value, el, () => {
      const by = when(el.attrs.get("hidden"), el, s, value);
      const style = el.attrs.get("style");
      const display = style !== undefined ? alternatives(current(style.value)).flatMap((a) => (a.k === "obj" && a.props.has("display") ? [when(a.props.get("display"), el, s, value)] : [])) : [];
      if (!by.used && !display.some((d) => d.used)) return { now: true, used: false };
      const off = [...(by.used ? [truthy(by.value)] : []), ...display.filter((d) => d.used).map((d) => (d.value.k === "lit" ? d.value.v === "none" : undefined))];
      return { now: off.includes(true) ? false : off.includes(undefined) ? undefined : true, used: true };
    });
  }

  /** Whether an element is on the page, and shown, when a state has a value: what else decides it is left out. */
  function shown(p: Place, s: State, value: Value): Shown {
    let used = false;
    let now: boolean | undefined = true;
    const count = (r: Shown): void => {
      if (!r.used) return;
      used = true;
      if (r.now === false) now = false;
      else if (r.now === undefined && now === true) now = undefined;
    };
    for (const g of p.guards) {
      const w = listed(g.node);
      if (w !== undefined) count(memo(s, value, g, () => branch(g.node, g.branch, w, s, value)));
    }
    for (const el of [p.el, ...p.ancestors]) count(veil(el, s, value));
    return { now, used };
  }

  const reads = (p: Place, s: State): boolean => shown(p, s, s.values[0]!).used;
  const decided = new Map<string, readonly Place[]>();
  /** The outermost elements a state shows and hides. */
  function regions(s: State): readonly Place[] {
    const known = s.key !== "" ? decided.get(s.key) : undefined;
    if (known !== undefined) return known;
    const list = live.filter((p) => {
      if (!reads(p, s)) return false;
      const outer = parent(p);
      return outer === undefined || s.values.some((v) => shown(p, s, v).now !== shown(outer, s, v).now) || !reads(outer, s);
    }).filter((p, _, all) => !all.some((q) => p.ancestors.includes(q.el)));
    if (s.key !== "") decided.set(s.key, list);
    return list;
  }

  /** Whether a value is another one in one state than in the other; undefined when it may be. */
  function differs(p: PropValue | undefined, el: RenderElement, s: State): boolean | undefined {
    if (p === undefined) return false;
    let unsure = false;
    for (const part of parts(p)) {
      const each = s.values.map((v) => when(part, el, s, v));
      if (!each.some((r) => r.used)) continue;
      const first = each[0]!.value;
      if (each.some((r) => r.value.k !== "lit" || first.k !== "lit")) unsure = true;
      else if (each.some((r) => r.value.k === "lit" && first.k === "lit" && r.value.v !== first.v)) return true;
    }
    return unsure ? undefined : false;
  }

  /** A value, and those in it: `class: { on: open }`. */
  function parts(p: PropValue): readonly PropValue[] {
    return alternatives(p.value).flatMap((a) => (a.k === "obj" ? [...a.props.values()].flatMap(parts) : a.k === "arr" ? alternatives(a.item).map((value) => ({ ...p, value })) : [{ ...p, value: a }]));
  }

  // ── What handlers do ───────────────────────────────────────────────────────

  /** The state a handler writes, when its values are few. */
  function stateOf(a: Act): State | undefined {
    if (a.kind !== "write" || (a.on === undefined && a.key === "")) return undefined;
    const values = valuesOf(a.on?.k === "sig" ? a.on.of : interpreter.typeAt(a.file, a.node));
    return values !== undefined ? { on: a.on, prop: a.prop, key: a.key, values, write: a } : undefined;
  }

  /** The states a listener writes. */
  function written(l: Listener, start: Place): readonly State[] {
    const list: State[] = [];
    for (const a of handlers.run(l, start).acts) {
      const s = list.some((o) => same(o, a)) ? undefined : stateOf(a);
      if (s !== undefined) list.push(s);
    }
    return list;
  }

  /** What a state is after a listener ran, when it was `from` before; undefined when the source doesn't say. */
  function after(l: Listener, start: Place, s: State, from: Value): Value | undefined {
    const acts = l.handlers.flatMap((h) => interpreter.play(h, scenario(l.type, start, l.place, undefined), l.place.el.frame, { ...s, value: from }).acts).filter((a) => a.kind === "write" && same(a, s));
    if (acts.length === 0) return from;
    const [first] = acts;
    return acts.every((a) => a.value?.k === "lit" && first!.value?.k === "lit" && a.value.v === first!.value.v) ? first!.value : undefined;
  }

  /** Whether the code around an element, or in its component, moves focus. */
  function movesFocus(...of: readonly Place[]): boolean {
    return of.some(({ el }) => [{ node: el.call as TsNode, file: el.file }, ...framesOf(el)].some(({ node, file }) => MOVES_FOCUS.test(outermost(node, file).replace(NOT_MOVING, ""))));
  }
  function framesOf(el: RenderElement): readonly { readonly node: TsNode; readonly file: TreeFile }[] {
    const list: { node: TsNode; file: TreeFile }[] = [];
    for (let f = el.frame; f !== undefined; f = f.parent) list.push({ node: f.fn, file: f.fnFile }, { node: f.call, file: f.file });
    return list;
  }
  const texts = new Map<TsNode, string>();
  /** The text of the outermost function a node is in: its component. */
  function outermost(node: TsNode, file: TreeFile): string {
    let fn: TsNode | undefined;
    for (let n: TsNode | undefined = node; n !== undefined; n = n.parent) if (interpreter.isFunction(n)) fn = n;
    if (fn === undefined) return file.source;
    let text = texts.get(fn);
    if (text === undefined) texts.set(fn, (text = fn.getText(file.file)));
    return text;
  }

  /** Whether screen readers read an element's changes out. */
  function announces(el: RenderElement): boolean {
    const polite = fixed(el, "aria-live");
    if (polite !== undefined) return polite !== "off";
    return el.attrs.has("aria-live") || rolesOf(el).some((r) => LIVE.has(r));
  }
  const announced = (p: Place): boolean => [p.el, ...p.ancestors, ...p.inside.map((i) => i.el)].some(announces);

  /** The text an element has of its own. */
  const textOf = (el: RenderElement): PropValue | undefined => el.text ?? el.attrs.get("textcontent") ?? el.attrs.get("innertext");

  return { placeOf, live, when, shown, reads, regions, differs, stateOf, written, after, outermost, movesFocus, announces, announced, textOf };
}
