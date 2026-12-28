/**
 * What people who don't see the page are told when it changes: the states of
 * controls, where focus goes, and messages that come up.
 *
 * Every handler is run with each value its signal may have before it, which
 * gives the value after it. Everything that reads the signal (an attribute, a
 * `Show`, a text) is worked out for both. So a button that opens and closes a
 * panel is one whose click turns the signal on and off, and it is right when
 * its `ariaExpanded` goes the same way.
 *
 * These rules report only what the source proves. A component that moves focus
 * somewhere, by whatever means, is taken to do it right.
 */

import { outOfRange } from "../a11y/aria-data";
import { focusable, present, startsOn, type Listener, type Place } from "./event-rules";
import { clicksFromKeyboard, globalKeys, scenario, type Handlers } from "./keyboard";
import { fixed, hidden, rolesOf, type Names } from "./names";
import { alternatives, lit, truthy, type Act, type Changed, type Interpreter, type PropValue, type RenderElement, type RenderNode, type TreeFile, type Value, type When } from "./render-tree";
import { current } from "./selectors";
import type { TsNode } from "./analyzer";
import type { Hint } from "./fixes";
import type { Finding } from "./tree-rules";

/** A signal or store property that a handler writes, and the values it may have. */
interface State extends Changed { readonly values: readonly Value[]; readonly write?: Act }

/** Whether something is there, or `undefined` when the source doesn't say; `used`: whether that depends on the state. */
interface Shown { readonly now: boolean | undefined; readonly used: boolean }

/** Attributes that tell a control's state. */
const TELLS = ["aria-expanded", "aria-pressed", "aria-checked", "aria-selected", "aria-current"] as const;
/** Those that say on or off, so they must change when the control does. */
const ON_OFF: ReadonlySet<string> = new Set(["aria-expanded", "aria-pressed", "aria-checked", "aria-selected"]);
/** Roles of controls that can be on or off. */
const SWITCHES = new Set(["button", "switch", "checkbox", "menuitemcheckbox", "menuitemradio", "tab", "link", "menuitem"]);
const DIALOGS = new Set(["dialog", "alertdialog"]);
const LIVE = new Set(["alert", "status", "log", "timer", "marquee"]);
/** Elements that only hold text. */
const TEXTUAL = new Set(["p", "span", "div", "strong", "em", "b", "i", "small", "output", "br"].map((t) => `html:${t}`));
/** Text the source doesn't fix, but that isn't empty. */
const SOME = "\u0001";
/** More values than this aren't tried. */
const MAX_VALUES = 8;
const MOVES_FOCUS = /focus|showModal|\.show(?:Popover)?\(/i;
/** Where the word focus doesn't mean moving it: handlers, CSS, and the names of what is declared. */
const NOT_MOVING = /\b(?:function|const)\s+\w+|\bonfocus\w*|:?focus-(?:visible|within)\b|:focus\b|\bfocus:/gi;

const isTag = (el: RenderElement, ...tags: readonly string[]): boolean => tags.some((t) => el.tag === `html:${t}`);
const same = (a: Changed, b: Changed): boolean => (a.key !== "" && a.key === b.key) || (a.on !== undefined && a.on.k !== "?" && a.on === b.on && a.prop === b.prop);
const wcag = (criterion: string): string => ` (WCAG ${criterion})`;
const blank = (v: Value): boolean => v.k === "lit" && (v.v === undefined || v.v === null || v.v === false || String(v.v).trim() === "");
/** What an ARIA attribute says: Fia writes `false` as "false", unlike for native attributes. */
const ariaText = (v: Value | undefined): string | undefined => { const now = v !== undefined ? current(v) : undefined; return now?.k === "lit" && now.v !== undefined && now.v !== null ? String(now.v).toLowerCase() : undefined; };
const listed = (when: RenderNode): When | undefined => (when.kind === "alt" || when.kind === "opt" ? when.when : undefined);

/** The values a state may have, one of each kind: on and off, some text and none. */
function valuesOf(type: Value): readonly Value[] | undefined {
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

/** Check the states, focus and announcements of one tree. */
export function states(places: readonly Place[], names: Names, interpreter: Interpreter, found: Finding[], handlers: Handlers): void {
  const placeOf = new Map(places.map((p) => [p.el, p]));
  const live = places.filter((p) => !p.ancestors.some((a) => a.tag === "html:template") && ![p.el, ...p.ancestors].some((a) => present(a, "inert") === true));
  const add = (code: Finding["code"], at: RenderElement, message: Finding["message"], more: Partial<Finding> = {}): void => { found.push({ code, at, with: undefined, message, ...more }); };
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

  const clicks = (p: Place): readonly Listener[] => handlers.listeners.filter((l) => l.place === p && l.type === "click" && l.known);

  /** The states a listener writes. */
  function written(l: Listener, start: Place): readonly State[] {
    const list: State[] = [];
    for (const a of handlers.run(l, start).acts) {
      if (a.kind !== "write" || a.on === undefined && a.key === "" || list.some((s) => same(s, a))) continue;
      const values = valuesOf(a.on?.k === "sig" ? a.on.of : interpreter.typeAt(a.file, a.node));
      if (values !== undefined) list.push({ on: a.on, prop: a.prop, key: a.key, values, write: a });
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

  // ── The rules ──────────────────────────────────────────────────────────────

  const everyState: State[] = [];
  const note = (s: State): void => { if (!everyState.some((o) => same(o, s))) everyState.push(s); };
  for (const l of handlers.listeners) for (const s of written(l, l.place)) note(s);
  // A signal that something else writes, passed as it is: Show(failed, ...), ariaInvalid: failed
  const passed = (v: Value, key: string): void => {
    const values = v.k === "sig" && v.writable ? valuesOf(v.of) : undefined;
    if (values !== undefined) note({ on: v, prop: "value", key, values });
  };
  for (const p of live) {
    for (const g of p.guards) { const w = listed(g.node); if (w !== undefined) passed(w.value, ""); }
    for (const a of ["aria-invalid", "hidden", "open"]) { const v = p.el.attrs.get(a); if (v !== undefined) passed(v.value, interpreter.origin(v.file, v.node, p.el.frame).key); }
  }

  for (const p of live) {
    if ([p.el, ...p.ancestors].some((e) => hidden(e) === true)) continue;
    control(p);
    disabled(p);
    conflict(p.el);
    vanishes(p);
    dialogs(p);
    field(p);
    late(p);
  }
  for (const l of handlers.listeners) messages(l);

  /** W253: a control that turns something on and off, and doesn't say which it is. */
  function control(p: Place): void {
    const { el } = p;
    if (el.open || el.escaped || isTag(el, "input", "summary", "select", "option") || !rolesOf(el).some((r) => SWITCHES.has(r))) return;
    for (const l of clicks(p)) {
      for (const s of written(l, p)) {
        const [off, on] = s.values;
        if (s.values.length !== 2 || off?.k !== "lit" || on?.k !== "lit" || off.v !== false || on.v !== true || reads(p, s)) continue;
        const [then, back] = [after(l, p, s, off), after(l, p, s, on)];
        if (then?.k !== "lit" || back?.k !== "lit" || then.v !== true || back.v !== false) continue;
        if (toggle(p, s, off, on)) return;
      }
    }
  }

  function toggle(p: Place, s: State, off: Value, on: Value): boolean {
    const { el } = p;
    const outside = regions(s).filter((r) => r.el !== el && !r.ancestors.includes(el) && !p.ancestors.includes(r.el));
    const opened = outside.filter((r) => shown(r, s, off).now === false && shown(r, s, on).now === true);
    const closed = outside.filter((r) => shown(r, s, on).now === false && shown(r, s, off).now === true);
    const ref = refOf(s, el);
    let stuck: { readonly attr: string; readonly value: string } | undefined;
    for (const attr of TELLS) {
      const prop = el.attrs.get(attr);
      if (prop === undefined || (prop.value.k === "lit" && ariaText(prop.value) === undefined)) continue;
      const [a, b] = [when(prop, el, s, off), when(prop, el, s, on)];
      if (a.value.k !== "lit" || b.value.k !== "lit") return false; // it may tell
      if (!a.used && !b.used && (!ON_OFF.has(attr) || prop.value.k !== "lit")) return false;
      const [x, y] = [String(a.value.v), String(b.value.v)];
      if (x === y) { if (ON_OFF.has(attr)) stuck = { attr, value: x }; continue; }
      const region = attr === "aria-expanded" ? pointedAt(p, outside) ?? (opened.length + closed.length === 1 ? opened[0] ?? closed[0] : undefined) : undefined;
      const open = region !== undefined ? [shown(region, s, off).now, shown(region, s, on).now] : [];
      if (region === undefined || open[0] === undefined || open[1] === undefined || open[0] === open[1] || open[0] === (x === "true")) return false;
      add("W253", el, (say) => `The ariaExpanded of ${say(el)} is the wrong way round: it is "${x === "true" ? "true" : "false"}" while ${say(region.el)} is ${open[0] === true ? "shown" : "hidden"}, so screen readers say the opposite of what is there. Turn it round${ref !== undefined ? `: ariaExpanded: ${open[1] === true ? ref.is : ref.not}` : ""}.${wcag("4.1.2")}`, {
        with: region.el, attr, hints: ref !== undefined ? [{ kind: "set", attr, value: open[1] === true ? ref.is : ref.not, title: "Turn it round" }] : [],
      });
      return true;
    }
    if (stuck !== undefined) {
      const { attr, value } = stuck;
      const prop = `aria${attr.slice(5, 6).toUpperCase()}${attr.slice(6)}`;
      add("W253", el, (say) => `The ${prop} of ${say(el)} is always ${JSON.stringify(value)}, but a click turns it on and off, so screen readers never hear the change. Give it the state: ${prop}: ${ref === undefined ? "open" : opened.length === 0 && closed.length > 0 ? ref.not : ref.is}.${wcag("4.1.2")}`, {
        attr, hints: ref !== undefined ? [{ kind: "set", attr, value: opened.length === 0 && closed.length > 0 ? ref.not : ref.is }] : [],
      });
      return true;
    }
    if (TELLS.some((t) => el.attrs.has(t)) || namedBy(p, s) || live.some((r) => r.el !== el && announced(r) && (reads(r, s) || differs(textOf(r.el), r.el, s) !== false))) return false;
    if (el.attrs.has("role") && !rolesOf(el).includes("button")) return false; // W216 asks for its state
    const hint = (attr: string, value: string | undefined): readonly Hint[] => (value !== undefined ? [{ kind: "tell", attr, value }] : []);
    if (outside.some((r) => [r, ...r.inside].some((i) => rolesOf(i.el).some((x) => DIALOGS.has(x) || x === "tooltip")))) return false;
    if (opened.length > 0 && closed.length > 0) return false; // it swaps two views: its name says which comes next, or doesn't
    const region = opened[0] ?? closed[0];
    if (region !== undefined) {
      const value = opened.length > 0 ? ref?.is : ref?.not;
      add("W253", el, (say) => `${say(el)} shows and hides ${say(region.el)}, but nothing tells screen readers which it is now. Add ariaExpanded: ${value ?? "open"} (or ariaPressed, when it is a setting that is on or off).${wcag("4.1.2")}`, { with: region.el, hints: hint("aria-expanded", value) });
      return true;
    }
    const look = [...el.attrs].some(([a, v]) => (a === "class" || a === "style" || a.startsWith("data-")) && differs(v, el, s) === true);
    const drawn = p.inside.some((i) => reads(i, s) || [...i.el.attrs.values()].some((v) => differs(v, i.el, s) === true));
    if (!look && !drawn) return false;
    add("W253", el, (say) => `Only the look of ${say(el)} says whether it is on, which screen readers can't tell. Add ariaPressed: ${ref?.is ?? "on"} (or ariaExpanded, when it opens something).${wcag("4.1.2")}`, { hints: hint("aria-pressed", ref?.is) });
    return true;
  }

  /** The element a control's `aria-controls` points at. */
  function pointedAt(p: Place, among: readonly Place[]): Place | undefined {
    return names.targets(p.el, "aria-controls").map((t) => t.place).find((t) => t !== undefined && among.includes(t));
  }

  /** Whether a control's name says its state: "Show filters" and "Hide filters". */
  function namedBy(p: Place, s: State): boolean {
    const own = [p, ...p.inside].filter((i) => hidden(i.el) !== true);
    return own.some((i) => {
      const said = [textOf(i.el), ...["aria-label", "aria-labelledby", "aria-describedby", "title", "alt"].map((a) => i.el.attrs.get(a))];
      return said.some((v) => differs(v, i.el, s) !== false) || (i !== p && reads(i, s) && said.some((v) => v !== undefined && !blank(current(v.value))));
    });
  }

  /** How to pass a state to a prop of `el`, and its opposite, as the handler writes it: `open`, `$(() => !open.value)`. */
  function refOf(s: State, el: RenderElement): { readonly is: string; readonly not: string } | undefined {
    if (s.write === undefined || s.write.file !== el.file || outermost(s.write.node, s.write.file) !== outermost(el.call, el.file)) return undefined;
    const text = /^[\w$.]+/.exec(s.write.node.getText(s.write.file.file))?.[0];
    if (text === undefined) return undefined;
    if (s.on?.k !== "sig") return { is: `$(() => ${text})`, not: `$(() => !${text})` };
    const signal = text.replace(/\.value$/, "");
    return { is: signal, not: `$(() => !${signal}.value)` };
  }

  /** W254: `ariaDisabled`, on something that still works. */
  function disabled(p: Place): void {
    const { el } = p;
    if (!el.attrs.has("aria-disabled") || el.open || el.escaped) return;
    const prop = el.attrs.get("aria-disabled")!;
    const says = (v: Value): boolean | undefined => (v.k === "lit" ? String(v.v) === "true" : undefined);
    for (const l of clicks(p)) {
      if (startsOn("click", el) === false) continue;
      const acts = (given?: { readonly s: State; readonly value: Value }): readonly Act[] => (given === undefined ? handlers.run(l, p).acts
        : l.handlers.flatMap((h) => interpreter.play(h, scenario(l.type, p, p, undefined), el.frame, { ...given.s, value: given.value }).acts)).filter((a) => a.kind === "write" || a.kind === "call");
      const always = says(current(prop.value)) === true;
      // One that is off at times: its click must do something else then, or nothing
      const ignores = !always && everyState.some((s) => {
        const each = s.values.map((v) => ({ v, off: says(when(prop, el, s, v).value), used: when(prop, el, s, v).used }));
        const off = each.find((e) => e.used && e.off === true);
        const on = each.find((e) => e.used && e.off === false);
        if (off === undefined || on === undefined) return false;
        const [a, b] = [acts({ s, value: off.v }), acts({ s, value: on.v })];
        return a.length > 0 && a.length === b.length && a.every((x, i) => x.kind === "write" && x.key !== "" && x.key === b[i]!.key && !x.optional);
      });
      if (always ? acts().every((a) => a.optional) : !ignores) continue;
      add("W254", el, (say) => `${say(el)} says it is disabled (ariaDisabled), but a click still does what it does: the attribute changes only what screen readers say. Return early in the handler, or use disabled, which stops clicks.${wcag("4.1.2")}`, { spot: l.spot });
      return;
    }
  }

  /** W254: a native attribute and its ARIA twin that disagree. W215: a value outside its range. */
  function conflict(el: RenderElement): void {
    for (const name of ["required", "disabled", "readonly"]) {
      const aria = ariaText(el.attrs.get(`aria-${name}`)?.value);
      if (aria !== "false" || present(el, name) !== true) continue;
      const prop = name === "readonly" ? "readOnly" : name;
      add("W254", el, (say) => `${say(el)} has ${prop} and ${`aria${name[0]!.toUpperCase()}${name.slice(1)}`}: "false", which say the opposite, so screen readers disagree about it. Remove the ARIA attribute: ${prop} says it already.${wcag("4.1.2")}`, { attr: `aria-${name}`, moot: true, hints: [{ kind: "drop", attr: `aria-${name}` }] });
    }
    const out = outOfRange((name) => fixed(el, name), rolesOf(el)[0] ?? "");
    if (out !== undefined) add("W215", el, (say) => `${say(el)} has ${out}.${wcag("4.1.2")}`);
  }

  /** W255: a control that is gone once it is pressed, and focus with it. */
  function vanishes(p: Place): void {
    const { el } = p;
    if (clicksFromKeyboard(el) === false || [el, ...p.ancestors].some((a) => isTag(a, "dialog") || rolesOf(a).some((r) => DIALOGS.has(r)))) return;
    for (const l of clicks(p)) {
      if (l.handlers.some((h) => interpreter.play(h, scenario("click", p, p, undefined), el.frame).acts.some((a) => a.kind === "focus"))) continue;
      for (const s of written(l, p)) {
        if (!reads(p, s)) continue;
        const from = s.values.find((v) => {
          if (shown(p, s, v).now !== true) return false;
          const to = after(l, p, s, v);
          return to !== undefined && shown(p, s, to).now === false;
        });
        if (from === undefined || movesFocus(p, ...regions(s))) continue;
        add("W255", el, (say) => `${say(el)} is gone once it is pressed, and focus with it, so people who use a keyboard or a screen reader lose their place. Call focus() on what takes its place: the field that comes up, or its heading with tabIndex: -1.${wcag("2.4.3")}`, { spot: l.spot });
        return;
      }
    }
  }

  /** W256: a dialog that opens without what `showModal()` does. */
  function dialogs(p: Place): void {
    const { el } = p;
    if (el.open || el.escaped) return;
    if (isTag(el, "dialog")) {
      const prop = el.attrs.get("open");
      if (prop === undefined || movesFocus(p) || !everyState.some((s) => differs(prop, el, s) === true)) return;
      add("W256", el, (say) => `${say(el)} is opened with its open attribute, so focus stays behind it, Escape doesn't close it, and the page around it can still be used. Call showModal() on it in the handler that opens it, and close() to close it.${wcag("2.4.3")}`, { attr: "open" });
      return;
    }
    if (!el.attrs.has("role") || !rolesOf(el).every((r) => DIALOGS.has(r)) || fixed(el, "aria-modal") !== "true") return;
    const focus = movesFocus(p) || [p, ...p.inside].some((i) => present(i.el, "autofocus") !== false);
    const escape = escapes(p);
    if ((focus && escape !== false) || (!focus && !p.known)) return;
    const lacks = [...(focus ? [] : ["focus doesn't move into it"]), ...(escape === false ? ["Escape doesn't close it"] : [])].join(" and ");
    add("W256", el, (say) => `${say(el)} says it is a modal dialog, but ${lacks}. Use dialog() and open it with showModal(), which does both and gives focus back when it closes.${wcag("2.4.3")}`, { fromCaller: !p.onPage && !focus });
  }

  /** Whether Escape does something in a dialog, or anywhere; undefined when a handler can't be followed. */
  function escapes(p: Place): boolean | undefined {
    let open = false;
    const around = [p, ...p.ancestors.map((a) => placeOf.get(a)!), ...p.inside];
    for (const l of handlers.listeners) {
      if (!/^key/.test(l.type) || !around.includes(l.place)) continue;
      const t = handlers.run(l, l.place, "Escape");
      if (t.acts.length > 0) return true;
      if (t.lost || !l.known) open = true;
    }
    const page = [...interpreter.pageListeners.flatMap((l) => (/^key/.test(l.type) ? l.handlers.map((handler) => ({ type: l.type, handler, frame: l.frame })) : [])), ...globalKeys(interpreter).map((g) => ({ ...g, frame: undefined }))];
    for (const { type, handler, frame } of page) {
      const t = interpreter.play(handler, scenario(type, "page", undefined, "Escape"), frame);
      if (t.acts.length > 0) return true;
      if (t.lost) open = true;
    }
    return open ? undefined : false;
  }

  /** W257: a field that is wrong, and its error, that don't know of each other. */
  function field(p: Place): void {
    const { el } = p;
    if (!isTag(el, "input", "select", "textarea") || el.open || el.escaped) return;
    const invalid = el.attrs.get("aria-invalid");
    const links = ["aria-describedby", "aria-errormessage"].filter((a) => el.attrs.has(a) && present(el, a) !== false);
    if (invalid !== undefined && links.length === 0) {
      for (const s of everyState) {
        if (differs(invalid, el, s) !== true || live.some((o) => o !== p && differs(o.el.attrs.get("aria-invalid"), o.el, s) !== false)) continue;
        const says = (v: Value): boolean | undefined => { const now = when(invalid, el, s, v).value; return now.k === "lit" ? String(now.v) === "true" : undefined; };
        // Its error is there only while it is wrong
        const error = regions(s).find((r) => textual(r) && !r.ancestors.some((a) => isTag(a, "label")) &&
          s.values.some((v) => shown(r, s, v).now === true && says(v) === true) && s.values.every((v) => shown(r, s, v).now === false || says(v) === true));
        if (error === undefined) continue;
        add("W257", el, (say) => `${say(el)} says it is wrong, but not why: nothing links it to ${say(error.el)}, so people who come back to it don't hear the error. Give the error an id, and point ariaDescribedBy at it.${wcag("3.3.1")}`, { with: error.el });
        return;
      }
    }
    if (invalid !== undefined || movesFocus(p) || /setCustomValidity|ariaInvalid/.test(outermost(el.call, el.file))) return;
    for (const attr of links) {
      for (const { place: error } of names.targets(el, attr)) {
        if (error === undefined || !(rolesOf(error.el).includes("alert") || fixed(error.el, "aria-live") === "assertive")) continue;
        add("W257", el, (say) => `${say(error.el)} is the error of ${say(el)}, but the field never says it is wrong. Add ariaInvalid, true while the error is there.${wcag("3.3.1")}`, { with: error.el });
        return;
      }
    }
  }

  /** Whether an element is a message: text, and nothing to use. */
  function textual(p: Place): boolean {
    const all = [p, ...p.inside];
    return p.holes.length === 0 && all.length <= 6 && all.every((i) => TEXTUAL.has(i.el.tag) && focusable(i.el) === false && !i.el.attrs.has("innerhtml")) &&
      all.some((i) => { const t = textOf(i.el); return t !== undefined && !blank(current(t.value)); }) && !p.inside.some((i) => i.guards.slice(p.guards.length).some((g) => g.node.kind === "repeat"));
  }

  /** W258: a `status` that comes with its text already in it. */
  function late(p: Place): void {
    const { el } = p;
    if (!announces(el) || el.open || rolesOf(el).includes("alert") || fixed(el, "aria-live") === "assertive" || p.ancestors.some(announces)) return;
    const guard = p.guards[p.guards.length - 1];
    if (guard === undefined || listed(guard.node) === undefined) return;
    // Alone in its Show: a status that is part of a view comes with the view
    const beside = guard.node.kind === "alt" ? guard.node.branches[guard.branch]! : guard.node.kind === "opt" ? guard.node.body : [];
    if (beside.length !== 1 || beside[0] !== el) return;
    if (![p, ...p.inside].some((i) => i.guards.length === p.guards.length && textOf(i.el)?.value.k === "lit" && !blank(textOf(i.el)!.value))) return;
    add("W258", el, (say) => `${say(el)} is added together with its text, and screen readers read out only changes to a status that is there already. Render it always, and put the Show inside it: div({ role: "status" }, () => { Show(...); }).${wcag("4.1.3")}`);
  }

  /** W258: a message that comes up after a form is sent, or something has loaded, and nothing reads out. */
  function messages(l: Listener): void {
    if (l.type !== "click" && l.type !== "submit") return;
    if (l.place.ancestors.some((a) => a.tag === "html:template")) return;
    for (const act of handlers.run(l, l.place).acts) {
      if (act.kind !== "write" || (l.type !== "submit" && !comesLater(act.node))) continue;
      const s = written(l, l.place).find((o) => same(o, act));
      if (s === undefined) continue;
      const to = act.value === undefined ? undefined : valueLike(act.value, s);
      const filled = live.filter((r) => { const t = textOf(r.el); return !reads(r, s) && t !== undefined && when(t, r.el, s, s.values[0]!).used; });
      for (const r of [...regions(s), ...filled]) {
        if (!textual(r) || announced(r) || !s.values.some((v) => there(r, s, v) === false)) continue;
        if (to !== undefined ? there(r, s, to) !== true : !s.values.some((v) => there(r, s, v) === true)) continue;
        if (found.some((f) => f.code === "W258" && f.at === r.el) || movesFocus(r, l.place)) continue;
        add("W258", r.el, (say) => `${say(r.el)} comes up ${l.type === "submit" ? "when the form is sent" : "a while after the click"}, and nothing tells people who can't see it. ${regions(s).includes(r) ? `Put the Show in an element that is always there and is read out: div({ role: "${l.type === "submit" ? "alert" : "status"}" }, () => { Show(...); })` : `Add role: "${l.type === "submit" ? "alert" : "status"}", which has its changes read out`}.${wcag("4.1.3")}`, { with: l.place.el, fromCaller: !r.onPage && r.ancestors.length === 0 && r.el.frame !== undefined });
      }
    }
  }

  /** Whether a message is there: shown, and not empty. */
  function there(p: Place, s: State, value: Value): boolean | undefined {
    const at = shown(p, s, value);
    if (at.now !== true || at.used) return at.now;
    const text = when(textOf(p.el), p.el, s, value);
    return text.value.k === "lit" ? !blank(text.value) : undefined;
  }

  /** One of a state's values that is like what is written to it. */
  function valueLike(v: Value, s: State): Value | undefined {
    if (v.k === "lit") return v;
    return v.k === "str" ? lit(SOME) : v.k === "obj" || v.k === "arr" ? v : s.values.find((x) => x.k === v.k);
  }

  /** Whether code runs after something was waited for: a promise's or timer's callback, or after an `await`. */
  function comesLater(node: TsNode): boolean {
    const { K } = interpreter;
    for (let n: TsNode | undefined = node; n !== undefined; n = n.parent) {
      if (!interpreter.isFunction(n)) continue;
      const call = n.parent as (TsNode & { readonly expression?: TsNode }) | undefined;
      const file = fileOf(node);
      if (file === undefined) return false;
      if (interpreter.isArgument(n) && call?.expression !== undefined && /(?:^|\.)(?:then|catch|finally|setTimeout)$/.test(call.expression.getText(file.file))) return true;
      let waits = false;
      // The whole assignment: result.value = await load()
      const statement = node.parent?.kind === K.BinaryExpression ? node.parent : node;
      const visit = (c: TsNode): void => {
        if (waits || (c !== n && interpreter.isFunction(c))) return;
        if (c.kind === K.AwaitExpression && c.end <= statement.end) waits = true;
        else c.forEachChild(visit);
      };
      visit(n);
      if (waits) return true;
    }
    return false;
  }
  /** The file a node of a handler is in. */
  function fileOf(node: TsNode): TreeFile | undefined {
    let top = node;
    while (top.parent !== undefined) top = top.parent;
    return [...interpreter.files.values()].find((f) => (f.file as TsNode) === top);
  }
}
