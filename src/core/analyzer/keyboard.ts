/**
 * Whether everything a pointer can do works from the keyboard too.
 *
 * Every handler is run once for each element its event can start on, and what
 * it changes is noted: a signal it writes, a function it calls. The same is
 * done for what a keyboard starts: Enter and Space on controls, key handlers,
 * focus, a submitted form. A change only a pointer can make is reported. So a
 * list that handles the clicks of its buttons is right, a card that opens on
 * click and has nothing but a Delete button inside isn't, and a backdrop that
 * closes a dialog is, because Escape does too.
 */

import { FOCUS_ROLES } from "../a11y/aria-data";
import { bubbles } from "./event-data";
import { deliver, focusable, listenersOf, present, startsOn, stopsOf, type Listener, type Place } from "./event-rules";
import { formatTag } from "./nesting";
import { hidden, rolesOf, type Names } from "./names";
import { alternatives, lit, type Act, type Closure, type HandlerStep, type Interpreter, type PageListener, type RenderElement, type Scenario, type Spotted, type Trace, type TreeFile, type Value } from "./render-tree";
import { closest, current, matches, parseSelector } from "./selectors";
import type { TsNode } from "./analyzer";
import type { Hint } from "./fixes";
import type { Finding } from "./tree-rules";

const POINTER = new Set(["click", "dblclick", "auxclick", "contextmenu", "mousedown", "mouseup", "pointerdown", "pointerup", "touchstart", "touchend"]);
const DOWN = new Set(["mousedown", "pointerdown", "touchstart"]);
/** Events that end a press, or leave it. */
const RELEASE = new Set(["mouseup", "pointerup", "touchend", "mouseleave", "mouseout", "pointerleave", "pointerout", "pointercancel", "touchcancel", "lostpointercapture"]);
const MOVE = new Set(["mousemove", "pointermove", "touchmove"]);
const HOVER = new Set(["mouseenter", "mouseover", "pointerenter", "pointerover", "mousemove", "pointermove"]);
const KEYS = new Set(["keydown", "keyup", "keypress"]);
/** Events a keyboard causes, without a click or a key handler. */
const FROM_KEYBOARD = new Set(["focus", "focusin", "blur", "focusout", "input", "beforeinput", "change", "submit", "reset", "close", "cancel", "toggle", "beforetoggle", "command", "select", "search"]);
/** Inputs that Enter or Space clicks. */
const CLICKED_INPUTS = new Set(["button", "submit", "reset", "checkbox", "radio", "image", "color", "file"]);

/** Roles whose items take focus one at a time, so arrow keys must move between them, and the keys that do. */
const WIDGET_KEYS: Readonly<Record<string, readonly (readonly string[])[]>> = {
  tablist: [["ArrowRight", "ArrowDown"], ["ArrowLeft", "ArrowUp"]],
  listbox: [["ArrowDown", "ArrowRight"], ["ArrowUp", "ArrowLeft"]],
  menu: [["ArrowDown"], ["ArrowUp"]],
  menubar: [["ArrowRight"], ["ArrowLeft"]],
  radiogroup: [["ArrowDown", "ArrowRight"], ["ArrowUp", "ArrowLeft"]],
  tree: [["ArrowDown"], ["ArrowUp"]],
  grid: [["ArrowDown"], ["ArrowUp"], ["ArrowRight"], ["ArrowLeft"]],
  treegrid: [["ArrowDown"], ["ArrowUp"]],
  slider: [["ArrowRight", "ArrowUp"], ["ArrowLeft", "ArrowDown"]],
  spinbutton: [["ArrowUp"], ["ArrowDown"]],
  combobox: [["ArrowDown"]],
};
/** Roles with a value that arrow keys change. */
const RANGES = new Set(["slider", "spinbutton"]);
/** Which keys use a control with this role; one of each list. */
const PRESS_KEYS: Readonly<Record<string, readonly (readonly string[])[]>> = {
  button: [["Enter"], [" "]], link: [["Enter"]], checkbox: [[" "]], switch: [[" "]], radio: [[" "]],
  menuitem: [["Enter", " "]], menuitemcheckbox: [["Enter", " "]], menuitemradio: [["Enter", " "]], option: [["Enter", " "]], treeitem: [["Enter", " "]], tab: [["Enter", " "]],
};
/** Roles inside a widget that moves focus itself, with `tabIndex: -1` on the rest. */
const ITEMS = new Set(["tab", "option", "menuitem", "menuitemcheckbox", "menuitemradio", "radio", "treeitem", "gridcell", "row"]);
/** Containers that start empty. */
const EMPTY = new Set(["ul", "ol", "menu", "dl", "table", "tbody", "thead", "tfoot", "tr", "select", "datalist"].map((t) => `html:${t}`));

const KEY_NAMES: Readonly<Record<string, string>> = { " ": "Space", ArrowDown: "Down", ArrowUp: "Up", ArrowLeft: "Left", ArrowRight: "Right" };
const keyName = (k: string): string => KEY_NAMES[k] ?? k;

const TOUCH = new Set(["touchstart", "touchmove", "touchend", "gesturestart", "gesturechange", "gestureend"]);
/** A change a keyboard can make: by which handler, and what else happens with it. */
interface Way {
  readonly start: Place | undefined;
  readonly by: Listener | undefined;
  readonly trace: Trace;
  /** The listener on `document` or `window` it is, for one that isn't on an element. */
  readonly page?: PageListener;
  /** What the other handlers of the same key press change. */
  readonly others: readonly { readonly by: Listener; readonly acts: readonly Act[] }[];
}

const article = (word: string): string => `${/^[aeio]/.test(word) ? "an" : "a"} ${word}`;
const isTag = (el: RenderElement, ...tags: readonly string[]): boolean => tags.some((t) => el.tag === `html:${t}`);

/** Whether Enter or Space on this element clicks it: undefined when the source doesn't say. */
export function clicksFromKeyboard(el: RenderElement): boolean | undefined {
  if (isTag(el, "input")) {
    const type = el.attrs.get("type")?.value;
    if (type === undefined) return el.open ? undefined : false;
    const each = alternatives(current(type)).map((t) => (t.k === "lit" ? CLICKED_INPUTS.has(String(t.v).toLowerCase()) : undefined));
    if (!each.every((x) => x === true)) return each.every((x) => x === false) ? false : undefined;
  } else if (!isTag(el, "a", "area", "button", "summary")) return false;
  return focusable(el) === false ? false : focusable(el);
}

const TOKEN = /\u0001([^\u0002]*)\u0002/g;

/** Whether two handlers may do it with the same thing. `call`: a call with a fixed value is about that value only. */
function agree(a: Act, b: Act): boolean {
  if (a.value === undefined || b.value === undefined) return true;
  const fixed = (v: Value): v is Extract<Value, { k: "lit" }> => v.k === "lit";
  const as = alternatives(a.value);
  const bs = alternatives(b.value);
  if (as.some((x) => fixed(x) && bs.some((y) => fixed(y) && x.v === y.v))) return true;
  const open = [as, bs].map((list) => list.some((v) => !fixed(v)));
  if (!open[0] && !open[1]) return false;
  if (open[0] !== open[1]) return a.kind !== "call";
  if (a.source === undefined || b.source === undefined || a.source === b.source) return true;
  // `row-${row.id}` and `tab-${tab.id}`, or an item of one list and of another
  const shape = (s: string): string => s.replace(TOKEN, "*");
  if (shape(a.source) !== shape(b.source) && shape(a.source) !== "*" && shape(b.source) !== "*") return false;
  const lists = [a.source, b.source].map((s) => [...s.matchAll(TOKEN)].map((m) => /^item of (.*?)(?:\.\w+)*$/.exec(m[1]!)?.[1]).filter((l) => l !== undefined));
  return lists[0]!.length === 0 || lists[1]!.length === 0 || lists[0]!.some((l) => lists[1]!.includes(l));
}

/** Whether two handlers change the same thing. */
function sameAct(a: Act, b: Act): boolean {
  const same = (a.key !== "" && a.key === b.key) || (a.on !== undefined && a.on === b.on && a.on.k !== "?" && a.prop === b.prop);
  return same && agree(a, b);
}

/** Runs the handlers of one tree for the elements and keys they may be used with. */
export class Handlers {
  readonly listeners: readonly Listener[];
  private readonly interpreter: Interpreter;
  private readonly placeOf = new Map<RenderElement, Place>();
  private readonly ids = new Map<RenderElement, number>();
  private readonly known = new Map<Listener, Map<string, Trace>>();
  private readonly stops;
  private readonly page: readonly PageListener[];
  private keys: readonly PageListener[] | undefined;

  constructor(places: readonly Place[], interpreter: Interpreter) {
    this.interpreter = interpreter;
    this.page = [...interpreter.pageListeners];
    this.listeners = listenersOf(places);
    for (const [i, p] of places.entries()) {
      this.placeOf.set(p.el, p);
      this.ids.set(p.el, i);
    }
    const steps = new Map<Listener, readonly HandlerStep[]>();
    this.stops = stopsOf((l) => {
      let s = steps.get(l);
      if (s === undefined) steps.set(l, (s = l.handlers.flatMap((h) => interpreter.trace(h))));
      return s;
    });
  }

  place(el: RenderElement): Place | undefined { return this.placeOf.get(el); }

  /** The key handlers on `document` and `window`: those that are added while it renders, and those a handler adds, like the one that opens a menu. */
  pageKeys(): readonly PageListener[] {
    if (this.keys !== undefined) return this.keys;
    const later = [...this.interpreter.files.values()].some((f) => f.globalListeners.some((g) => g.does === "add" && g.type !== undefined && KEYS.has(g.type)))
      ? this.listeners.flatMap((l) => this.run(l, l.place).listens.map((m): PageListener => ({ ...m, frame: l.place.el.frame, within: [] }))) : [];
    return (this.keys = [...this.page, ...later].filter((l) => KEYS.has(l.type)));
  }

  /** Whether a listener on the page can be there while an element is. */
  meets(listener: PageListener, place: Place): boolean {
    for (const { node, branch } of place.guards) {
      if (node.kind === "repeat") return true; // one item may have the listener, and another the element
      const nodes = node.kind === "alt" ? node.branches[branch] : node.kind === "opt" ? node.body : undefined;
      if (nodes !== undefined && this.interpreter.isApart(listener, nodes)) return false;
    }
    return true;
  }

  /** What Escape does in the key handlers on the page that can be there with an element. */
  pageEscape(place: Place): readonly Trace[] {
    return this.pageKeys().filter((l) => this.meets(l, place)).flatMap((l) => l.handlers.map((h) => this.interpreter.play(h, scenario(l.type, "page", undefined, "Escape"), l.frame)));
  }

  /** The elements an event can start on and reach a listener, by whether the source says so. */
  reach(l: Listener): readonly Place[] { return bubbles(l.type) ? [l.place, ...l.place.inside] : [l.place]; }

  /** The listeners that hear an event that starts on `start`. */
  hear(type: string, start: Place): readonly Listener[] {
    if (!this.listeners.some((l) => l.type === type)) return [];
    return [...deliver(type, start, this.listeners, this.stops).heard.keys()];
  }

  /** What a listener does when its event starts on `start`, with `key` pressed (any when undefined). */
  run(l: Listener, start: Place | "page", key?: string): Trace {
    let traces = this.known.get(l);
    if (traces === undefined) this.known.set(l, (traces = new Map()));
    const general = traces.get(`${key ?? "any"}|`);
    if (general !== undefined) return general;
    const id = `${key ?? "any"}|${start === "page" ? "page" : this.ids.get(start.el)}`;
    const known = traces.get(id);
    if (known !== undefined) return known;
    const trace = merge(l.handlers.map((h) => this.interpreter.play(h, scenario(l.type, start, l.place, key), l.place.el.frame)), l, this.interpreter);
    // One that never looks at the target does the same everywhere
    traces.set(trace.target ? id : `${key ?? "any"}|`, trace);
    return trace;
  }
}

/** The event a handler is run with. */
export function scenario(type: string, start: Place | "page", at: Place | undefined, key: string | undefined): Scenario {
  const spotted = (p: Place): Spotted => ({ el: p.el, ancestors: p.ancestors });
  const outermost = start !== "page" ? start.ancestors[start.ancestors.length - 1] ?? start.el : undefined;
  const whole = outermost !== undefined && isTag(outermost, "body", "html");
  return {
    type,
    ...(key !== undefined ? { key } : {}),
    target: start === "page" ? "page" : spotted(start),
    ...(at !== undefined ? { current: spotted(at) } : {}),
    ask: ({ el, ancestors }, method, text) => {
      const selector = parseSelector(text);
      if (selector === undefined) return undefined;
      if (method === "matches") return matches(el, ancestors, selector, whole);
      for (const [i, e] of [el, ...ancestors].entries()) {
        const hit = matches(e, ancestors.slice(i), selector, whole);
        if (hit === true) return { el: e, ancestors: ancestors.slice(i) };
        if (hit === undefined) return undefined;
      }
      return closest(el, ancestors, selector, whole) === false ? false : undefined;
    },
  };
}

/** What several handlers of one listener do, and what calling a handler the source doesn't show counts as. */
function merge(traces: readonly Trace[], l: Listener, interpreter: Interpreter): Trace {
  const [only] = traces;
  if (traces.length === 1 && l.known && only !== undefined) return only;
  const all: Trace = {
    steps: traces.flatMap((t) => t.steps), acts: traces.flatMap((t) => t.acts), keys: new Set(traces.flatMap((t) => [...t.keys])), found: traces.flatMap((t) => t.found),
    listens: traces.flatMap((t) => t.listens), target: traces.some((t) => t.target), raw: traces.some((t) => t.raw), coordinates: traces.some((t) => t.coordinates), lost: true,
  };
  if (l.known) { all.lost = traces.some((t) => t.lost); return all; }
  const { node, file } = l.spot;
  const from = interpreter.origin(file, node, l.place.el.frame);
  all.acts.push({ kind: "call", key: from.key, on: undefined, prop: "", value: undefined, source: undefined, node, file, fromCaller: from.fromCaller, optional: false, sure: true });
  return all;
}

const matter = (a: Act): boolean => a.kind !== "focus";

/** Whether an element is plain text, which a `button()` can hold as well. */
function plainText(el: RenderElement): boolean {
  return (el.tag === "html:span" || el.tag === "html:div") && !el.open && (el.text !== undefined || el.children.length > 0) && el.children.every((n) => n.kind === "element" && n.tag === "html:span" && plainText(n));
}
/** The first element in this one whose only argument is its text. */
function pressable(el: RenderElement): RenderElement | undefined {
  if (el.text !== undefined && el.call.arguments.length === 1 && el.tag.startsWith("html:") && !["html:button", "html:a", "html:label", "html:option"].includes(el.tag)) return el;
  for (const n of el.children) {
    const found = n.kind === "element" ? pressable(n) : undefined;
    if (found !== undefined) return found;
  }
  return undefined;
}

/** Check the pointer handlers and widgets of one tree. */
export function keyboard(places: readonly Place[], names: Names, interpreter: Interpreter, found: Finding[], handlers = new Handlers(places, interpreter)): void {
  const page = [...interpreter.pageListeners];
  const { listeners } = handlers;
  const veiled = (p: Place): boolean => [p.el, ...p.ancestors].some((e) => hidden(e) === true || present(e, "inert") === true || e.tag === "html:template");
  const live = places.filter((p) => !veiled(p));
  let movesFocus: boolean | undefined;

  const add = (code: Finding["code"], at: RenderElement, message: Finding["message"], more: Partial<Finding> = {}): void => { found.push({ code, at, with: undefined, message, ...more }); };

  /** Whether people get to it with Tab, or a widget moves focus to it. */
  function reachable(p: Place): boolean {
    if (veiled(p) || focusable(p.el) === false) return false;
    const tabindex = p.el.attrs.get("tabindex")?.value;
    if (tabindex?.k !== "lit" || Number(tabindex.v) >= 0) return true;
    if (rolesOf(p.el).some((r) => ITEMS.has(r))) return true;
    movesFocus ??= listeners.some((l) => handlers.run(l, l.place).acts.some((a) => a.kind === "focus")) || page.some((l) => l.handlers.some((h) => interpreter.play(h, undefined, l.frame).acts.some((a) => a.kind === "focus")));
    return movesFocus;
  }

  // ── What a keyboard can do ─────────────────────────────────────────────────

  let ways: readonly Way[] | undefined;
  function keyboardWays(): readonly Way[] {
    if (ways !== undefined) return ways;
    const all: Way[] = [];
    const press = (type: string, start: Place): void => {
      const heard = handlers.hear(type, start).map((l) => ({ by: l, trace: handlers.run(l, start) }));
      for (const h of heard) all.push({ start, by: h.by, trace: h.trace, others: heard.filter((o) => o !== h).map((o) => ({ by: o.by, acts: o.trace.acts })) });
    };
    const types = new Set(listeners.map((l) => l.type));
    for (const p of live) {
      if (!reachable(p)) continue;
      if (types.has("click") && clicksFromKeyboard(p.el) !== false) press("click", p);
      if (types.has("contextmenu")) press("contextmenu", p);
      for (const type of KEYS) if (types.has(type)) press(type, p);
    }
    for (const type of types) {
      if (!FROM_KEYBOARD.has(type)) continue;
      for (const p of live) if (startsOn(type, p.el) !== false) press(type, p);
    }
    for (const l of [...handlers.pageKeys(), ...page.filter((m) => FROM_KEYBOARD.has(m.type))]) {
      for (const h of l.handlers) all.push({ start: undefined, by: undefined, page: l, trace: interpreter.play(h, scenario(l.type, "page", undefined, undefined), l.frame), others: [] });
    }
    // A key handler that calls click() on something does what clicking it does
    const clicked = new Set(all.flatMap((w) => w.trace.acts).flatMap((a) => clickedBy(a) ?? []));
    for (const p of clicked) if (clicksFromKeyboard(p.el) === false || !reachable(p)) press("click", p);
    return (ways = all);
  }

  /** The element a handler clicks: `el.click()`. */
  function clickedBy(act: Act): Place | undefined {
    if (act.kind !== "call" || act.prop !== "click") return undefined;
    const el = act.on?.k === "el" ? act.on.el : act.on?.k === "dom" ? act.on.at?.el : undefined;
    return el !== undefined ? handlers.place(el) : undefined;
  }

  /** Whether a key makes the change `act` while `place` is there. */
  const makes = (way: Way, act: Act, place: Place): boolean => way.trace.acts.some((a) => sameAct(a, act)) && (way.page === undefined || handlers.meets(way.page, place));

  /** What the browser does for the keyboard by itself: Escape closes a dialog, Enter follows a link. */
  function native(act: Act): boolean {
    if (act.kind !== "call") return false;
    const el = act.on?.k === "el" ? act.on.el : act.on?.k === "dom" ? act.on.at?.el : undefined;
    if (act.prop === "close" || act.prop === "requestClose") return el === undefined || isTag(el, "dialog");
    if (act.prop === "hidePopover") return true;
    if (act.prop === "click") {
      if (el === undefined) return places.some((p) => clicksFromKeyboard(p.el) !== false && reachable(p));
      const at = handlers.place(el);
      return at !== undefined && clicksFromKeyboard(el) !== false && reachable(at);
    }
    return false;
  }

  /** Whether an element is on the page whenever another is. */
  const whenever = (p: Place, other: Place): boolean => p.guards.every((g) => other.guards.some((o) => o.node === g.node && o.branch === g.branch));

  /** The element a handler acts on, when it looks for one: what `closest()` found, or the item the event started in. */
  function subject(l: Listener, start: Place, trace: Trace): RenderElement | undefined {
    const hit = trace.found[trace.found.length - 1];
    if (hit !== undefined) return hit;
    if (!trace.raw) return undefined;
    // The part of the list or toolbar it is in
    const path = [start.el, ...start.ancestors];
    const at = path.indexOf(l.place.el);
    return at > 0 ? path[at - 1] : undefined;
  }

  type Miss = "none" | "with" | "item" | "sometimes";
  /** Whether a keyboard makes the change `act` too; why not, when it doesn't. */
  function missing(act: Act, l: Listener, start: Place, trace: Trace): Miss | undefined {
    if (native(act)) return undefined;
    let why: Miss = "none";
    const here = subject(l, start, trace);
    for (const way of keyboardWays()) {
      if (!makes(way, act, start)) continue;
      if (way.by !== l || way.start === undefined) return undefined;
      const from = way.start;
      if (from === start || start.ancestors.includes(from.el)) return undefined;
      // The same handler, for a key press on a control inside: it must mean the same thing
      if (here !== undefined && subject(l, from, way.trace) !== here) { if (why === "none") why = "item"; continue; }
      const extra = way.others.some((o) => o.by.place.ancestors.includes(l.place.el) && o.acts.some((a) => matter(a) && !trace.acts.some((t) => sameAct(t, a))));
      if (extra) { why = "with"; continue; }
      if (!whenever(from, start)) { if (why !== "with") why = "sometimes"; continue; }
      return undefined;
    }
    return why;
  }

  /** Whether an element shows something people would point at, itself. */
  function shows(p: Place): boolean {
    const { el } = p;
    if (el.text !== undefined && !(el.text.value.k === "lit" && String(el.text.value.v ?? "").trim() === "")) return true;
    if (el.attrs.has("textcontent") || el.attrs.has("innertext") || el.attrs.has("innerhtml")) return true;
    if (isTag(el, "img", "canvas", "video", "picture") || el.tag.startsWith("svg:")) return true;
    return el.children.length === 0 && el.tag.startsWith("html:") && !EMPTY.has(el.tag) && !isTag(el, "input", "select", "textarea", "br", "hr", "source", "track", "script", "style");
  }

  // ── The rules ──────────────────────────────────────────────────────────────

  const inTree = (l: Listener): boolean => !veiled(l.place);
  /** What the caller of a component could still add: a control inside, a handler around, a key elsewhere. */
  const settled = (l: Listener): Partial<Finding> => ({ spot: l.spot, fromCaller: !l.place.onPage || l.place.holes.some((h) => h.why === "param") });
  const wcag = (criterion: string): string => ` (WCAG ${criterion})`;

  /** Whether a press is the start of a drag: the element, or the page, follows the pointer. */
  function drags(l: Listener): boolean {
    return listeners.some((m) => m.place === l.place && MOVE.has(m.type)) || handlers.run(l, l.place).listens.some((m) => MOVE.has(m.type)) || page.some((m) => MOVE.has(m.type));
  }

  for (const l of listeners) {
    if (!inTree(l)) continue;
    if (POINTER.has(l.type)) {
      if (l.type !== "click" && l.type !== "dblclick" && l.type !== "auxclick" && l.type !== "contextmenu" && drags(l)) continue;
      if (!pointer(l) && DOWN.has(l.type)) down(l);
    } else if (HOVER.has(l.type)) hover(l);
  }
  drop();
  drag();
  pinch();
  roles();
  widgets();

  /** W219: a change a click makes and a keyboard can't. */
  function pointer(l: Listener): boolean {
    const { place } = l;
    const { el } = place;
    if (l.type === "click" && clicksFromKeyboard(el) !== false && reachable(place)) return false;
    if (startsOn(l.type, el) === false && place.inside.length === 0) return false; // W115's
    const inside = handlers.reach(l).filter((p) => p !== place && !veiled(p) && startsOn(l.type, p.el) !== false && handlers.hear(l.type, p).includes(l));
    let starts = inside.filter(shows);
    // Pressed looks: what goes on when the pointer goes down and off when it comes up
    const phase = DOWN.has(l.type) ? RELEASE : RELEASE.has(l.type) ? DOWN : undefined;
    const undone = phase === undefined ? [] : listeners.filter((m) => m.place === place && phase.has(m.type)).flatMap((m) => handlers.run(m, place).acts.filter((a) => a.kind === "write").map((a) => a.key));
    const counts = (a: Act): boolean => matter(a) && !undone.includes(a.key);
    const acts = (p: Place): readonly Act[] => handlers.run(l, p).acts.filter(counts);
    // The space around what is inside means something only when nothing inside does: a backdrop
    if (!inside.some((p) => acts(p).length > 0) && (shows(place) || inside.length > 0 || (place.holes.length === 0 && !EMPTY.has(el.tag)))) starts = [place];
    for (const start of starts) {
      const trace = handlers.run(l, start);
      for (const act of trace.acts) {
        if (!counts(act)) continue;
        const why = missing(act, l, start, trace);
        if (why === undefined) continue;
        report(l, start, trace, why);
        return true;
      }
    }
    if (starts.length === 0 && place.holes.length > 0 && !inside.some((p) => clicksFromKeyboard(p.el) !== false) && acts(place).some((a) => missing(a, l, place, handlers.run(l, place)) !== undefined)) {
      unseen(l);
      return true;
    }
    return false;
  }

  /** W219: whether there is a control inside is up to code the source doesn't show. */
  function unseen(l: Listener): void {
    add("W219", l.place.el, (say) => `Can't prove that a keyboard can do what the ${l.name} on ${say(l.place.el)} does: the source doesn't show everything inside it. Put a button() or a link in it, or handle the click on one.${wcag("2.1.1")}`, { ...settled(l), unproven: true });
  }

  function report(l: Listener, start: Place, trace: Trace, why: Miss): void {
    const { el } = l.place;
    if (why === "none" && l.type === "click" && l.place.holes.length > 0) { unseen(l); return; }
    const own = rolesOf(el).find((r) => PRESS_KEYS[r] !== undefined);
    const button = "Use button() for an action and a() for a link: they take focus, and Enter and Space click them";
    const item = subject(l, start, trace);
    // A press on a button is a click: on this event's own button, or on one put around the text people click
    const onclick = clicksFromKeyboard(el) !== false && el.attrs.has(`on${l.type}`) ? [{ kind: "event" as const, attr: `on${l.type}`, to: "onclick" }] : [];
    const press = (from: RenderElement): readonly Hint[] => { const text = pressable(from); const at = text !== undefined ? handlers.place(text) : undefined; return text !== undefined && at !== undefined && handlers.run(l, at).acts.length > 0 ? [{ kind: "press", el: text }] : []; };
    const more = { ...settled(l), unproven: why === "sometimes" };
    if (l.type === "dblclick" || l.type === "auxclick") {
      add("W219", el, (say) => `Only a mouse can do what the ${l.name} on ${say(el)} does: no key fires ${l.type}. Add a button() that does the same.${wcag("2.1.1")}`, { ...more, hints: onclick });
    } else if (l.type !== "click" && l.type !== "contextmenu") {
      add("W219", el, (say) => `Only a pointer can do what the ${l.name} on ${say(el)} does: Enter and Space fire click, not ${l.type}. Use onclick${clicksFromKeyboard(el) === false ? " on a button()" : ""}.${wcag("2.1.1")}`, { ...more, hints: onclick });
    } else if (why === "with") {
      add("W219", el, (say) => `The ${l.name} on ${say(el)} can't be used from the keyboard by itself: a key press on a control inside does something else as well. Add a control that does only this: a link or button around the title, for example.${wcag("2.1.1")}`, { ...more, hints: press(el) });
    } else if (why === "item") {
      add("W219", el, (say) => `The ${l.name} on ${say(el)} also handles clicks in ${say(item ?? start.el)}, which has nothing a keyboard can press. Put a button() or a link in it.${wcag("2.1.1")}`, { ...more, with: item ?? start.el, hints: plainText(item ?? start.el) ? [{ kind: "rename", el: item ?? start.el, to: "button" }] : press(item ?? start.el) });
    } else if (why === "sometimes") {
      add("W219", el, (say) => `Can't prove that a keyboard can always do what the ${l.name} on ${say(el)} does: the control for it isn't there every time ${say(start.el)} is. Render a button() or a link in each case.${wcag("2.1.1")}`, { ...more, with: start.el });
    } else if (own !== undefined && el.attrs.has("role")) {
      add("W219", el, (say) => `The ${l.name} on ${say(el)} works only with a mouse: role: "${own}" says it is ${article(own)}, but no key does the same. Add ${focusable(el) === false ? "tabIndex: 0 and " : ""}an onkeydown for ${PRESS_KEYS[own]!.map((k) => k.map(keyName).join(" or ")).join(" and ")}${ITEMS.has(own) && own !== "radio" ? "" : `, or use ${own === "link" ? "a()" : own === "checkbox" || own === "radio" ? `input({ type: "${own}" })` : "button()"}, which has them`}.${wcag("2.1.1")}`, { ...more, hints: own === "button" && plainText(el) ? [{ kind: "rename", el, to: "button", drop: "role" }] : [] });
    } else if (clicksFromKeyboard(el) !== false) {
      add("W219", el, (say) => `The ${l.name} on ${say(el)} works only with a mouse: tabIndex: -1 keeps it out of the tab order, and nothing moves focus to it. Remove the tabIndex.${wcag("2.1.1")}`, { ...more, hints: [{ kind: "drop", attr: "tabindex" }] });
    } else {
      add("W219", el, (say) => `The ${l.name} on ${say(el)} works only with a mouse: ${formatTag(el.tag)} can't take focus, and no control or key does the same. ${button}.${wcag("2.1.1")}`, { ...more, hints: [...(plainText(el) ? [{ kind: "rename" as const, el, to: "button" }] : []), ...press(el)] });
    }
  }

  /** W245: something that happens as soon as the pointer goes down can't be taken back. */
  function down(l: Listener): void {
    const { el } = l.place;
    const trace = handlers.run(l, l.place);
    const ends = [
      ...listeners.filter((m) => RELEASE.has(m.type) && (m.place === l.place || l.place.ancestors.includes(m.place.el))).map((m) => handlers.run(m, l.place)),
      ...[...trace.listens, ...page].filter((m) => RELEASE.has(m.type)).flatMap((m) => m.handlers.map((h) => interpreter.play(h, undefined, el.frame))),
    ];
    const act = trace.acts.find((a) => (a.kind === "write" || a.kind === "call") && !a.optional && !ends.some((t) => t.acts.some((b) => a.key !== "" && b.key === a.key)));
    if (act === undefined) return;
    add("W245", el, (say) => `${say(el)} acts as soon as it is pressed (${l.name}), so people who touch it by mistake can't slide off to cancel. Use onclick, which waits for the release. To keep focus where it is, call only preventDefault() here.${wcag("2.5.2")}`, { spot: l.spot, ...(l.how === "fia" || l.name.startsWith("on") ? { attr: `on${l.type}` } : {}) });
  }

  /** W244: something only hovering shows. */
  function hover(l: Listener): void {
    const { el } = l.place;
    const trace = handlers.run(l, l.place);
    if (trace.coordinates || (MOVE.has(l.type) && drags(l))) return;
    const act = trace.acts.find((a) => (a.kind === "write" || a.kind === "call") && !native(a) && !keyboardWays().some((w) => makes(w, a, l.place)));
    if (act === undefined) return;
    const twin = focusable(el) === false && !l.place.inside.some((p) => reachable(p)) ? "Do it from a button(), which people can also press" : `Do the same in on${focusable(el) === false ? "focusin" : "focus"}`;
    add("W244", el, (say) => `What the ${l.name} on ${say(el)} does happens only on hover, which a keyboard or a finger can't do. ${twin}.${wcag("2.1.1")}`, { ...settled(l), hints: twin.startsWith("Do the same") && el.attrs.has(`on${l.type}`) ? [{ kind: "also", attr: `on${l.type}`, on: focusable(el) === false ? "onfocusin" : "onfocus" }] : [] });
  }

  /** Whether a pointer that isn't dragged, or a keyboard, makes a change. */
  function withoutDrag(act: Act, place: Place): boolean {
    return native(act) || keyboardWays().some((w) => makes(w, act, place)) ||
      listeners.some((m) => m.type === "click" && handlers.reach(m).some((p) => handlers.run(m, p).acts.some((b) => sameAct(act, b))));
  }

  /** W262: two fingers are the only way to do it. */
  function pinch(): void {
    const done = new Set<RenderElement>();
    for (const l of listeners) {
      const { el } = l.place;
      if (!TOUCH.has(l.type) || !inTree(l) || done.has(el) || !l.known) continue;
      const { node, file } = l.spot;
      const one: Value = { k: "obj", open: false, props: new Map([["length", { value: lit(1), node, file }], ["0", { value: { k: "obj", open: true, props: new Map() }, node, file }]]) };
      const alone = l.handlers.map((h) => interpreter.play(h, { ...scenario(l.type, l.place, l.place, undefined), touches: one }, el.frame));
      if (!l.type.startsWith("gesture") && alone.some((t) => t.lost || t.acts.length > 0)) continue;
      const acts = handlers.run(l, l.place).acts.filter((a) => a.kind === "write" || a.kind === "call" || a.kind === "look");
      // What it keeps for itself between two moves, like the distance of the fingers, is no change
      if (acts.length === 0 || acts.some((a) => a.key !== "" && withoutDrag(a, l.place))) continue;
      done.add(el);
      add("W262", el, (say) => `Only two fingers can do what the ${l.name} on ${say(el)} does, which people who use one finger, a mouse or a head pointer can't. Add buttons that do the same: Zoom in and Zoom out.${wcag("2.5.1")}`, settled(l));
    }
  }

  /** W247: dropping is the only way to do it. */
  function drop(): void {
    for (const l of listeners) {
      if (l.type !== "drop" || !inTree(l)) continue;
      const act = handlers.run(l, l.place).acts.find((a) => (a.kind === "write" || a.kind === "call") && !withoutDrag(a, l.place));
      if (act !== undefined) add("W247", l.place.el, (say) => `Only dragging does what the ${l.name} on ${say(l.place.el)} does. Many people can't drag: add buttons that do the same (Move up, Move to…, or input({ type: "file" }) for files).${wcag("2.5.7")}`, { ...settled(l) });
    }
  }

  /** W247: following the pointer is the only way to do it. */
  function drag(): void {
    const done = new Set<RenderElement>();
    for (const l of listeners) {
      const { el } = l.place;
      // Drawing on a canvas is about the path the pointer takes
      if (!DOWN.has(l.type) || !inTree(l) || done.has(el) || isTag(el, "canvas") || !drags(l)) continue;
      const moves = [
        ...listeners.filter((m) => m.place === l.place && MOVE.has(m.type)).map((m) => handlers.run(m, m.place)),
        ...[...handlers.run(l, l.place).listens, ...page].filter((m) => MOVE.has(m.type)).flatMap((m) => m.handlers.map((h) => interpreter.play(h, undefined, el.frame))),
      ];
      const changes = moves.flatMap((t) => t.acts).filter((a) => a.kind === "write" || a.kind === "call" || a.kind === "look");
      if (changes.length === 0 || changes.some((a) => withoutDrag(a, l.place))) continue;
      done.add(el);
      add("W247", el, (say) => `Only dragging ${say(el)} does what it does. Many people can't drag, and a keyboard can't: add buttons or arrow keys that change the same value, or use input({ type: "range" }).${wcag("2.5.7")}`, { ...settled(l) });
    }
  }

  // ── Widgets ────────────────────────────────────────────────────────────────

  /** The elements that hold focus for `p` with `aria-activedescendant`: a composite around it, or a combobox for its popup. */
  function owners(p: Place): readonly Place[] {
    const around = [p.el, ...p.ancestors];
    return live.filter((o) => {
      if (!o.el.attrs.has("aria-activedescendant")) return false;
      if (around.includes(o.el)) return true;
      const refs = [...names.targets(o.el, "aria-controls"), ...names.targets(o.el, "aria-owns")];
      return refs.some((t) => t.place !== undefined && around.includes(t.place.el));
    });
  }

  /** W221: a control people can't get to. */
  function roles(): void {
    for (const p of live) {
      const { el } = p;
      const role = el.attrs.has("role") ? rolesOf(el).find((r) => FOCUS_ROLES.has(r)) : undefined;
      if (role === undefined) continue;
      const can = focusable(el);
      if (can === true || (can === undefined && !el.open) || present(el, "disabled") !== false || el.attrs.has("aria-disabled") || owners(p).length > 0) continue;
      if (found.some((f) => f.code === "W219" && f.at === el)) continue; // which says so too
      const item = ITEMS.has(role);
      add("W221", el, (say) => `${say(el)} has role: "${role}" but ${can === undefined ? "nothing proves that it can" : "can't"} take focus, so a keyboard never gets to it. ${item ? `Add tabIndex: 0 to the current one and tabIndex: -1 to the rest, and move focus with the arrow keys; or keep focus on the element around them and point its ariaActiveDescendant at the current one` : `Add tabIndex: 0, or use the native element`}.${wcag("2.1.1")}`, {
        unproven: can === undefined || !p.onPage, fromCaller: (item && !p.onPage) || el.open, ...(item ? {} : { attr: "tabindex" }),
      });
    }
  }

  /** W248 and W219: the keys a widget has, from the ARIA Authoring Practices. */
  function widgets(): void {
    const clicks = (a: Act): readonly Act[] => {
      const at = clickedBy(a);
      return at === undefined ? [] : handlers.hear("click", at).flatMap((l) => handlers.run(l, at).acts);
    };
    /** Whether a key does something, pressed on any of `starts`: undefined when a handler can't be followed. */
    const does = (key: string, starts: readonly Place[], wanted?: (a: Act) => boolean): boolean | undefined => {
      let open = false;
      for (const start of starts) {
        for (const type of KEYS) {
          for (const l of handlers.hear(type, start)) {
            const t = handlers.run(l, start, key);
            if (t.acts.some((a) => wanted === undefined || wanted(a) || clicks(a).some(wanted))) return true;
            if (t.lost) open = true;
          }
        }
      }
      for (const l of page) if (KEYS.has(l.type) && l.handlers.some((h) => interpreter.play(h, scenario(l.type, "page", undefined, key), l.frame).acts.some((a) => wanted?.(a) ?? true))) return true;
      return open ? undefined : false;
    };
    for (const p of live) {
      const { el } = p;
      if (!el.attrs.has("role")) continue;
      const [role] = rolesOf(el);
      if (role === undefined) continue;
      const wants = WIDGET_KEYS[role];
      if (wants !== undefined) {
        // Native controls have their keys: radio buttons, a select, a range
        if (isTag(el, "select") || (isTag(el, "input") && (role !== "combobox" || el.attrs.has("list")) && el.attrs.has("type"))) continue;
        if (role === "radiogroup" && p.inside.some((i) => isTag(i.el, "input"))) continue;
        const items = p.inside.filter((i) => rolesOf(i.el).some((r) => ITEMS.has(r)));
        if (!RANGES.has(role) && role !== "combobox" && items.length === 0 && p.holes.length === 0) continue; // W240's
        const starts = [p, ...p.inside, ...owners(p)].filter((s) => focusable(s.el) !== false);
        const results = wants.map((keys) => keys.map((k) => does(k, starts)));
        const lacks = wants.filter((_, i) => !results[i]!.includes(true));
        if (lacks.length === 0) continue;
        const unproven = p.holes.length > 0 || results.some((r) => r.includes(undefined));
        const list = lacks.map((keys) => keys.map(keyName).join(" or ")).join(lacks.some((k) => k.length > 1) ? ", and " : " and ");
        const effect = RANGES.has(role) ? "change its value" : role === "combobox" ? "move into its list" : "move between its items";
        add("W248", el, (say) => `${unproven ? `Can't prove that the arrow keys work in ${say(el)}` : `The arrow keys do nothing in ${say(el)}`}: people expect ${list} to ${effect} in ${article(role)}. Handle ${lacks.length > 1 ? "them" : "it"} in onkeydown${RANGES.has(role) ? `, or use input({ type: "${role === "slider" ? "range" : "number"}" }), which has them` : ""}. (ARIA Authoring Practices)`, {
          unproven, fromCaller: !p.onPage, hints: arrowsFor(wants, items),
        });
        continue;
      }
      // W219: role: "button" with a key handler for only one of its keys
      const keys = PRESS_KEYS[role];
      if (keys === undefined || clicksFromKeyboard(el) !== false || focusable(el) === false) continue;
      const own = listeners.filter((l) => l.place === p && l.type === "click");
      const acts = own.flatMap((l) => handlers.run(l, p).acts.filter(matter));
      const [act] = acts;
      const [l] = own;
      if (act === undefined || l === undefined || found.some((f) => f.code === "W219" && f.at === el)) continue;
      const lacks = keys.filter((k) => !k.some((key) => does(key, [p, ...owners(p)], (a) => sameAct(a, act)) !== false));
      if (lacks.length === 0) continue;
      add("W219", el, (say) => `${lacks.map((k) => k.map(keyName).join(" or ")).join(" and ")} ${lacks.length > 1 ? "do" : "does"} nothing on ${say(el)}, and people expect ${lacks.length > 1 ? "them" : "it"} to work on ${article(role)}. Handle ${keys.map((k) => k.map(keyName).join(" or ")).join(" and ")} in onkeydown, or use ${role === "link" ? "a()" : "button()"}, which has ${keys.length > 1 ? "both" : "it"}.${wcag("2.1.1")}`, { spot: l.spot, fromCaller: !p.onPage });
    }
  }
}

/** Arrow keys for a widget that moves focus between its items, when they all say what they are and can take it. */
function arrowsFor(wants: readonly (readonly string[])[], items: readonly Place[]): readonly Hint[] {
  const next = wants.find((keys) => keys.some((k) => k === "ArrowRight" || k === "ArrowDown"));
  const previous = wants.find((keys) => keys.some((k) => k === "ArrowLeft" || k === "ArrowUp"));
  const roles = new Set(items.map((i) => i.el.attrs.get("role")?.value).map((v) => (v?.k === "lit" ? v.v : undefined)));
  const [role] = roles;
  if (wants.length !== 2 || next === undefined || previous === undefined || roles.size !== 1 || typeof role !== "string" || items.some((i) => focusable(i.el) === false)) return [];
  return [{ kind: "arrows", role, next, previous }];
}

/** The key handlers a file adds to `document` and `window`. */
function globalKeys(interpreter: Interpreter, file: TreeFile): { readonly type: string; readonly handler: Closure; readonly call: TsNode }[] {
  return file.globalListeners.flatMap((g) => {
    const [, arg] = g.call.arguments;
    return g.does === "add" && g.type !== undefined && KEYS.has(g.type) && arg !== undefined ? interpreter.handlerAt(file, arg).map((handler) => ({ type: g.type!, handler, call: g.call })) : [];
  });
}

/** W246: a shortcut that is one character, for the whole page, that people can't turn off. */
export function singleKeys(file: TreeFile, interpreter: Interpreter): { readonly node: TsNode; readonly message: string; readonly handler: Closure; readonly key: string }[] {
  return globalKeys(interpreter, file).flatMap(({ type, handler, call }) => {
    const general = interpreter.play(handler, scenario(type, "page", undefined, undefined), undefined);
    for (const key of general.keys) {
      if ([...key].length !== 1 || key === " ") continue;
      const { acts } = interpreter.play(handler, scenario(type, "page", undefined, key), undefined);
      if (!acts.some((a) => !a.optional)) continue;
      return [{ node: call, handler, key, message: `The "${key}" key works everywhere on the page, so people who speak to their computer set it off by talking, and others by touching a key. Ask for Ctrl, Alt or ⌘ with it, or let people turn it off: if (shortcuts.value && e.key === "${key}"). (WCAG 2.1.4)` }];
    }
    return [];
  });
}

