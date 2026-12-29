/**
 * Event handlers that can't work, found on the render tree.
 *
 * For every listener a component adds (`onclick`, `button("Save", save)`,
 * `addEventListener`) this works out whether it is attached, how the event
 * gets to it, and which rendered elements it can start on. Fia handles the
 * common events with one listener on `document`, so a native listener's
 * `stopPropagation()` silences every Fia handler inside its element.
 *
 * Only what the source proves is reported. An element with content or
 * attributes the source doesn't show proves nothing.
 */

import { ACTIVATION, BUBBLING_TWIN, DELEGATED, PRESS, bubbles, originOf } from "./event-data";
import { formatTag } from "./nesting";
import { alternatives, type CallNode, type Closure, type HandlerStep, type Interpreter, type RenderDetached, type RenderElement, type RenderNode, type RenderOpaque, type TreeFile, type Value } from "./render-tree";
import { closest, current, matches, mayMeanPage, parseSelector } from "./selectors";
import type { TsNode } from "./analyzer";
import type { Hint } from "./fixes";
import type { Finding, Spot } from "./tree-rules";

/** The file with Fia's one listener per event type. */
const FIA_DELEGATION = /(?:^|\/)core\/events\/events(?:\.d)?\.ts$/;

/** Yes, no, or undefined when the source doesn't say. */
type Certainty = boolean | undefined;

/** A branch, option or list an element is in, and which part of it. */
export interface Guard { readonly node: RenderNode; readonly branch: number }

/** An element in its place. */
export interface Place {
  readonly el: RenderElement;
  /** The elements around it in the document, nearest first. */
  readonly ancestors: readonly RenderElement[];
  /** Every element inside it in the document. */
  readonly inside: Place[];
  /** Elements its component renders somewhere else, with `Portal`. */
  readonly elsewhere: Place[];
  /** Whether the source shows everything inside it. */
  known: boolean;
  /** What is inside it that the source doesn't show. */
  readonly holes: RenderOpaque[];
  /** What it takes for it to be rendered, from the outside in. */
  readonly guards: readonly Guard[];
  /** Whether nothing the source doesn't show is around it: it is on a page. */
  readonly onPage: boolean;
  /** The `mount()` that rendered it. `portal`: into another element than its target, with `Portal`. */
  readonly mounted: Mounted | undefined;
}
interface Mounted { readonly by: RenderDetached; readonly portal: boolean }

/** A handler on an element. */
export interface Listener {
  readonly place: Place;
  readonly type: string;
  /** `fia`: called by Fia's listener on `document`. `native`: added to the element itself. */
  readonly how: "fia" | "native";
  /** Whether it is attached every time the element is rendered. */
  readonly sure: boolean;
  readonly handlers: readonly Closure[];
  /** Whether all it runs is in `handlers`. */
  readonly known: boolean;
  /** Whether it runs on the way in (`{ capture: true }`). */
  readonly capture: boolean;
  /** How it is written: `onclick`, `addEventListener("click")`. */
  readonly name: string;
  readonly spot: Spot;
}

/** What it takes for something to be rendered, when nothing fails: the content of a `Catch` is there. */
export const usual = (guards: readonly Guard[]): readonly Guard[] => guards.filter((g) => !(g.node.kind === "alt" && g.node.caught === true && g.branch === 0));

/** Whether what `guards` leads to is there whenever what `own` leads to is, when nothing fails that hasn't for `own`. */
export function thereWith(guards: readonly Guard[], own: readonly Guard[]): boolean {
  const failed = (g: Guard): boolean => own.some((o) => o.node === g.node && o.branch !== g.branch);
  return !guards.some(failed) && usual(guards).every((g) => own.some((o) => o.node === g.node && o.branch === g.branch));
}

/** Find every element's place. */
export function layOut(nodes: readonly RenderNode[]): Place[] {
  const places: Place[] = [];
  const go = (list: readonly RenderNode[], around: readonly Place[], hosts: readonly Place[], onPage: boolean, guards: readonly Guard[], mounted: Mounted | undefined): void => {
    for (const n of list) {
      if (n.kind === "alt") n.branches.forEach((b, branch) => { go(b, around, hosts, onPage, [...guards, { node: n, branch }], mounted); });
      else if (n.kind === "opt" || n.kind === "repeat") go(n.body, around, hosts, onPage, [...guards, { node: n, branch: 0 }], mounted);
      else if (n.kind === "detached" && n.onPage === true) go(n.body, around, hosts, true, guards, { by: n, portal: false });
      else if (n.kind === "detached") go(n.body, [], n.via === "Portal" ? [...around, ...hosts] : [], n.via === "mount", guards, n.via === "mount" ? { by: n, portal: false } : n.via === "Portal" && mounted !== undefined ? { by: mounted.by, portal: true } : undefined);
      else if (n.kind === "opaque") { if (n.why !== "recursion") for (const p of around) { p.known = false; p.holes.push(n); } }
      else {
        const place: Place = {
          el: n, ancestors: around.map((p) => p.el), inside: [], elsewhere: [], holes: [],
          known: !n.escaped && !n.attrs.has("innerhtml") && !n.attrs.has("outerhtml") && !n.open,
          onPage: onPage || n.tag === "html:body", guards, mounted,
        };
        places.push(place);
        for (const p of around) { p.inside.push(place); if (!place.known) p.known = false; }
        for (const p of hosts) p.elsewhere.push(place);
        go(n.children, [place, ...around], hosts, place.onPage, guards, mounted);
      }
    }
  };
  go(nodes, [], [], false, [], undefined);
  return places;
}

const isTag = (el: RenderElement, ...tags: readonly string[]): boolean => tags.some((t) => el.tag === `html:${t}`);

/** Whether an attribute is there: undefined when the source doesn't say. */
export function present(el: RenderElement, name: string): Certainty {
  const v = el.attrs.get(name)?.value;
  if (v === undefined) return el.open || el.escaped ? undefined : false;
  if (el.escaped) return undefined;
  const on = alternatives(current(v)).map((a) => (a.k === "lit" ? a.v !== undefined && a.v !== null && a.v !== false : a.k === "?" || a.k === "bool" ? undefined : true));
  return on.every((x) => x === true) ? true : on.every((x) => x === false) ? false : undefined;
}

/** Whether an element takes focus. */
export function focusable(el: RenderElement): Certainty {
  if (present(el, "tabindex") !== false || present(el, "contenteditable") !== false) return present(el, "tabindex") === true ? true : undefined;
  if (isTag(el, "a", "area")) return present(el, "href");
  if (isTag(el, "button", "select", "textarea", "input")) {
    const off = present(el, "disabled");
    if (off === true) return false;
    const type = el.attrs.get("type")?.value;
    if (isTag(el, "input") && type !== undefined && alternatives(current(type)).some((a) => a.k === "lit" && a.v === "hidden")) return current(type).k === "lit" ? false : undefined;
    return off === undefined ? undefined : true;
  }
  if (isTag(el, "summary", "iframe")) return true;
  if (isTag(el, "audio", "video")) return present(el, "controls");
  // The browser focuses these in some states; body has focus when nothing else does
  if (isTag(el, "dialog", "body", "html", "object", "embed", "details") || el.tag === "svg:a") return undefined;
  return false;
}

/** Whether an event of this type can start on `el` itself. */
export function startsOn(type: string, el: RenderElement): Certainty {
  if ((type === "click" || type === "dblclick") && isTag(el, "button", "input", "select", "textarea") && present(el, "disabled") === true) return false;
  switch (originOf(type)) {
    case undefined: return el.escaped ? undefined : true;
    case "focus": return focusable(el);
    case "field": return isTag(el, "input", "textarea", "select") || (present(el, "contenteditable") === false ? false : undefined);
    case "text": return isTag(el, "input", "textarea");
    case "form": return isTag(el, "form");
    case "media": return isTag(el, "audio", "video") || (type === "abort" ? undefined : false);
    case "resource": return isTag(el, "img", "iframe", "link", "script", "style", "object", "embed", "audio", "video", "source", "track", "input", "body") || el.tag.startsWith("svg:") ? true : false;
    case "toggle": return isTag(el, "details", "dialog") || (present(el, "popover") === false ? false : undefined);
    case "dialog": return isTag(el, "dialog");
    case "control": return isTag(el, "input", "textarea", "select", "button", "fieldset", "output", "object", "form");
  }
}

/** Whether `addEventListener`'s options ask for the capture phase. */
function capturing(options: Value | undefined): boolean {
  if (options === undefined) return false;
  const v = options.k === "obj" ? options.props.get("capture")?.value : options;
  return v?.k === "lit" && v.v === true;
}

/** The listeners on every element. */
export function listenersOf(places: readonly Place[]): Listener[] {
  const found: Listener[] = [];
  const add = (place: Place, type: string, how: Listener["how"], value: Value, sure: boolean, name: string, spot: Spot, capture = false): void => {
    const alts = alternatives(value);
    const handlers = alts.flatMap((a) => (a.k === "fn" ? [a.fn] : []));
    const other = alts.filter((a) => a.k !== "fn" && !(a.k === "lit" && !a.v));
    if (handlers.length === 0 && other.length === 0) return;
    found.push({ place, type, how, handlers, known: other.length === 0, sure: sure && handlers.length + other.length === alts.length && !other.some((a) => a.k === "?" && a.is === undefined), capture, name, spot });
  };
  for (const place of places) {
    const { el } = place;
    for (const [name, p] of el.attrs) {
      if (!name.startsWith("on") || name.length < 3) continue;
      if (name === "onclick" && el.onclick !== undefined) continue; // the shorthand replaces it
      const type = name.slice(2);
      add(place, type, el.tag.startsWith("html:") && DELEGATED.has(type) ? "fia" : "native", p.value, true, name, p);
    }
    if (el.onclick !== undefined) add(place, "click", "fia", el.onclick.value, true, "click handler", el.onclick);
    for (const n of [...el.native].sort((a, b) => Number(a.late) - Number(b.late))) {
      if (n.type.k === "lit" && typeof n.type.v === "string") add(place, n.type.v, "native", n.handler, n.sure, (n.call.arguments as readonly TsNode[] | undefined) === undefined ? `on${n.type.v}` : `addEventListener("${n.type.v}")`, { node: n.call, file: n.file }, capturing(n.options));
    }
  }
  return found;
}

/** What a handler does that decides who hears the event next. */
export type Stops = (l: Listener) => { readonly sure: HandlerStep | undefined; readonly may: boolean };

/** How handlers stop their events, from running them. */
export function stopsOf(does: (l: Listener) => readonly HandlerStep[]): Stops {
  return (l) => {
    const steps = does(l).filter((s) => s.does !== "ask" && s.does !== "preventDefault");
    const sure = l.sure && l.known && l.handlers.length === 1 ? steps.find((s) => s.sure && s.does !== "lost") : undefined;
    return { sure, may: steps.length > 0 || !l.known };
  };
}

/** Who hears an event, in order: `sure` when they always do. */
export interface Delivery {
  readonly heard: ReadonlyMap<Listener, boolean>;
  /** The handler step that ends the event's way for certain, if one does. */
  readonly ended: HandlerStep | undefined;
  readonly by: Listener | undefined;
}

/**
 * Follow an event of `type` from the element it starts on.
 *
 * Native listeners run first: capturing ones from the outside in, the rest
 * from the element outwards. Only an event that then gets to `document`
 * reaches Fia's handlers, which run from the element outwards again.
 */
export function deliver(type: string, start: Place, listeners: readonly Listener[], stops: Stops): Delivery {
  const heard = new Map<Listener, boolean>();
  const path = [start.el, ...start.ancestors];
  let sure = true;
  const at = (el: RenderElement, how: Listener["how"], capture: boolean): Omit<Delivery, "heard"> | undefined => {
    let end: Omit<Delivery, "heard"> | undefined;
    for (const l of listeners) {
      if (l.place.el !== el || l.type !== type || l.how !== how || l.capture !== capture) continue;
      heard.set(l, sure && l.sure);
      const stop = stops(l);
      if (stop.sure !== undefined && sure) {
        end ??= { ended: stop.sure, by: l };
        if (stop.sure.does === "stopImmediatePropagation") return end;
      } else if (stop.may) sure = false;
    }
    return end;
  };
  for (const el of [...path].reverse()) {
    const end = at(el, "native", true);
    if (end !== undefined) return { heard, ...end };
  }
  for (const el of bubbles(type) ? path : [start.el]) {
    const end = at(el, "native", false);
    if (end !== undefined) return { heard, ...end };
  }
  if (bubbles(type) && DELEGATED.has(type)) {
    for (const el of path) {
      const end = at(el, "fia", false);
      if (end !== undefined) return { heard, ...end };
    }
  }
  return { heard, ended: undefined, by: undefined };
}

const pagePresses = new WeakMap<Interpreter, boolean>();

/** Whether a listener on `document` somewhere in the project may handle any button's click; Fia's own only runs its handlers. */
function hearsPage(interpreter: Interpreter): boolean {
  let known = pagePresses.get(interpreter);
  if (known === undefined) {
    known = [...interpreter.files.values()].some((f) => f.globalListeners.some((g) => g.does === "add" && (g.type === undefined || PRESS.has(g.type))) && !FIA_DELEGATION.test(f.file.fileName));
    pagePresses.set(interpreter, known);
  }
  return known;
}

/** Check the listeners of one tree. */
export function events(places: readonly Place[], interpreter: Interpreter, found: Finding[]): void {
  const listeners = listenersOf(places);
  const steps = new Map<Closure, readonly HandlerStep[]>();
  const does = (l: Listener): readonly HandlerStep[] => l.handlers.flatMap((h) => {
    let s = steps.get(h);
    if (s === undefined) steps.set(h, (s = interpreter.trace(h)));
    return s;
  });
  const label = (l: Listener): string => (l.name === "click handler" ? "This click handler" : `This ${l.name}`);
  /** The places an event can start on and reach `l`. */
  const reach = (l: Listener): readonly Place[] => (bubbles(l.type) ? [l.place, ...l.place.inside] : [l.place]);

  for (const l of listeners) {
    const { el } = l.place;
    const from = reach(l).map((p) => startsOn(l.type, p.el));
    const none = from.every((x) => x === false) && (l.place.known || !bubbles(l.type)) && !el.escaped && !el.open;
    if (none) {
      // W117: only what a Portal renders somewhere else could start it
      const away = l.place.elsewhere.find((p) => startsOn(l.type, p.el) === true);
      if (bubbles(l.type) && away !== undefined) found.push(inPortal(l, away.el, label(l)));
      else found.push({ code: "W115", at: el, with: undefined, spot: l.spot, hints: [...(present(el, "disabled") === true ? [{ kind: "drop" as const, attr: "disabled" }] : []), ...unheard(l)], ...(l.place.inside.some((p) => startsOn(l.type, p.el) !== false) ? { attr: `on${l.type}` } : {}), message: () => `${label(l)} never runs: ${whyNever(l)}` });
      continue;
    }
    selectors(l);
  }

  // W116: a native listener stops the event before it gets to Fia's on document
  const stops = stopsOf(does);
  const blamed = new Set<TsNode>();
  for (const l of listeners) {
    if (l.how !== "fia") continue;
    const starts = reach(l).filter((p) => startsOn(l.type, p.el) !== false);
    if (starts.length === 0 || !l.place.known || l.place.el.escaped) continue;
    const deliveries = starts.map((p) => deliver(l.type, p, listeners, stops));
    if (deliveries.some((d) => d.heard.has(l))) continue;
    const { by, ended } = deliveries[0]!;
    if (by === undefined || ended === undefined || by.how !== "native" || blamed.has(ended.call)) continue;
    blamed.add(ended.call);
    const outer = by.place.el;
    found.push({
      code: "W116", at: outer, with: l.place.el, hints: by.name.startsWith("addEventListener") && !outer.tag.startsWith("svg:") ? [{ kind: "own", add: by.spot.node as CallNode, type: l.type }] : [], spot: { node: ended.call, file: ended.file, inHandler: true },
      message: (name) => `This stops every ${l.type} inside ${name(outer)} before Fia sees it, so the ${l.name === "click handler" ? "click handler" : l.name} on ${name(l.place.el)} never runs: Fia handles ${l.type} with one listener on document. ${outer.tag.startsWith("svg:") ? `Handlers on SVG elements are native listeners: put this one on an HTML element around the svg()` : `Use on${l.type} here instead of addEventListener`}, where stopPropagation() stops only Fia's handlers further out.`,
    });
  }

  for (const { el } of places) {
    // W119: button("Save", { onclick: a }, b) runs only b
    const prop = el.attrs.get("onclick");
    if (el.onclick !== undefined && prop !== undefined && alternatives(prop.value).every((a) => a.k === "fn" || (a.k === "?" && a.is === "fn"))) {
      found.push({ code: "W119", at: el, with: undefined, spot: prop, hints: [{ kind: "drop", attr: "onclick", why: "which never runs" }], message: (name) => `${name(el)} has two click handlers, and only the last argument runs: an element keeps one handler for each event. Call both from one function.` });
    }
  }
  submits();
  idle();

  /** W118: `closest(".x")` and `matches(".x")` that nothing rendered can answer. */
  function selectors(l: Listener): void {
    if (!l.known) return;
    for (const step of does(l)) {
      if (step.does !== "ask" || step.selector === undefined || (step.on !== "target" && step.on !== "currentTarget")) continue;
      const selector = parseSelector(step.selector);
      if (selector === undefined) continue;
      const starts = (step.on === "target" ? reach(l) : [l.place]).filter((p) => step.on === "currentTarget" || startsOn(l.type, p.el) !== false);
      if (step.on === "target" && !l.place.known) continue;
      // A shared handler may look for what another of its elements renders
      if (!interpreter.usedOnce(step.file, step.call, l.place.el.call)) continue;
      // and a component used twice may be inside what it looks for only once
      if (step.method === "closest" && l.place.el.frame !== undefined && !interpreter.usedOnce(l.place.el.file, l.place.el.call)) continue;
      if (step.method === "closest" && (!l.place.onPage || mayMeanPage(selector))) continue;
      const ask = step.method === "closest" ? closest : matches;
      if (!starts.every((p) => ask(p.el, p.ancestors, selector, p.onPage) === false)) continue;
      const away = l.place.elsewhere.find((p) => ask(p.el, p.ancestors, selector, true) === true);
      if (away !== undefined && bubbles(l.type) && step.on === "target") {
        found.push(inPortal(l, away.el, label(l)));
        continue;
      }
      // What it can start on and a selector for it, a control first
      const tags = [...new Set(starts.filter((p) => p !== l.place && p.el.tag.startsWith("html:")).map((p) => p.el.tag.slice(5)))].sort((a, b) => Number(b === "button" || b === "a") - Number(a === "button" || a === "a"));
      const other = tags.map((t) => parseSelector(t)).find((s) => s !== undefined && starts.some((p) => ask(p.el, p.ancestors, s, p.onPage) === true));
      found.push({
        code: "W118", at: l.place.el, with: undefined, hints: other !== undefined ? [{ kind: "selector", text: other.text }] : [], spot: { node: step.call, file: step.file, inHandler: true },
        message: (name) => `No element ${step.on === "target" ? `this ${l.type} can start on` : `with this handler`} matches "${selector.text}", so ${step.method}() always gives ${step.method === "closest" ? "null" : "false"}. ${name(l.place.el)} renders ${sample(starts)}: match one of those, or give the element you mean what the selector asks for.`,
      });
    }
  }

  /** W120: `button("Add", add)` in a form also submits it. */
  function submits(): void {
    for (const place of places) {
      const { el } = place;
      if (!isTag(el, "button") || present(el, "type") !== false || present(el, "disabled") === true || present(el, "popovertarget") !== false || present(el, "commandfor") !== false || present(el, "form") !== false) continue;
      const form = place.ancestors.find((a) => isTag(a, "form"));
      const own = listeners.filter((l) => l.place === place && l.type === "click");
      if (form === undefined || form.escaped || form.open || own.length === 0) continue;
      if (!own.every((l) => l.known) || own.some((l) => does(l).some((s) => s.does === "preventDefault" || s.does === "lost"))) continue;
      const around = places.find((p) => p.el === form)!;
      const heard = listeners.some((l) => l.type === "submit" && (l.place === around || around.ancestors.includes(l.place.el)));
      const other = around.inside.find((p) => p !== place && submitsForm(p));
      const leaves = !heard && present(form, "action") === false && present(form, "method") === false && place.ancestors.every((a) => !a.escaped);
      if (!leaves && other === undefined) continue;
      found.push({
        code: "W120", at: el, with: form,
        message: (name) => `${name(el)} runs its click handler and also submits the form: a button in a form submits it unless its type says otherwise. ${other !== undefined ? `${name(other.el)} is the form's submit button. ` : "Nothing handles the submit, so the page reloads. "}Add type: "button" (or type: "submit" if it should submit).`,
      });
    }
  }

  function submitsForm(p: Place): boolean {
    const type = p.el.attrs.get("type")?.value;
    const is = (v: string): boolean => type?.k === "lit" && type.v === v;
    if (isTag(p.el, "input")) return is("submit") || is("image");
    if (!isTag(p.el, "button")) return false;
    return is("submit") || (type === undefined && !p.el.open && !listeners.some((l) => l.place === p && l.type === "click"));
  }

  /** W112: a button on a page that nothing listens to. */
  function idle(): void {
    for (const place of places) {
      const { el } = place;
      if (!isTag(el, "button") || el.made === "markup" || !place.onPage || el.open || el.escaped || hearsPage(interpreter)) continue;
      if (place.ancestors.some((a) => a.escaped || a.open)) continue;
      if (["disabled", "hidden", "popovertarget", "commandfor", "command", "form", "inert", "id"].some((a) => present(el, a) !== false)) continue;
      if (place.ancestors.some((a) => present(a, "hidden") !== false || present(a, "inert") !== false)) continue;
      const form = place.ancestors.some((a) => isTag(a, "form"));
      const type = el.attrs.get("type")?.value;
      if (form && !(type?.k === "lit" && type.v === "button")) continue;
      if (listeners.some((l) => ACTIVATION.has(l.type) && (l.place === place || place.ancestors.includes(l.place.el)))) continue;
      found.push({ code: "W112", at: el, with: undefined, message: (name) => `${name(el)} has no handler, on itself or around it, and no form to submit, so clicking it does nothing. Pass a handler (button("Save", save)), or use text if it isn't a control.` });
    }
  }
}

/** Take away a handler that never runs, when it is a prop. */
const unheard = (l: Listener): readonly Hint[] => (l.name.startsWith("on") && l.place.el.attrs.has(l.name) ? [{ kind: "drop", attr: l.name, why: "which never runs" }] : []);

function inPortal(l: Listener, away: RenderElement, label: string): Finding {
  return {
    code: "W117", at: l.place.el, with: away, spot: l.spot, hints: unheard(l),
    message: (name) => `${label} waits for a ${l.type} from ${name(away)}, which a Portal renders somewhere else in the document: events go up through the DOM, not through components, so it never gets here. Put the handler inside the Portal.`,
  };
}

function whyNever(l: Listener): string {
  const { el } = l.place;
  const tag = formatTag(el.tag);
  const origin = originOf(l.type);
  const twin = BUBBLING_TWIN[l.type];
  if (l.type === "click" || l.type === "dblclick") return `a disabled ${tag} gets no clicks. Remove disabled, or bind it to a signal that turns it off.`;
  if (!bubbles(l.type) && l.place.inside.some((p) => startsOn(l.type, p.el) !== false)) {
    return `${l.type} doesn't bubble, and ${tag} can't be where it starts. ${twin !== undefined ? `Use on${twin}, which does bubble.` : `Put it on the element inside that it happens to.`}`;
  }
  switch (origin) {
    case "focus": return `${l.type} happens to the element that has focus, and ${bubbles(l.type) ? `nothing in this ${tag} can take it` : `${tag} can't take it`}. Put a control inside, or listen on the element people use.`;
    case "field": return `only fields (input, textarea, select) make ${l.type} events, and there are none in this ${tag}.`;
    case "form": return `only a form makes ${l.type} events, and there is none in this ${tag}. Put the handler on form().`;
    default: return `${tag} never makes ${l.type} events.`;
  }
}

/** The elements a listener covers, for a message: `<ul>, <li> and <button>`. */
function sample(places: readonly Place[]): string {
  const tags = [...new Set(places.map((p) => formatTag(p.el.tag)))];
  const shown = tags.slice(0, 4);
  return tags.length > shown.length ? `${shown.join(", ")} and more` : shown.length > 1 ? `${shown.slice(0, -1).join(", ")} and ${shown[shown.length - 1]}` : shown[0] ?? "nothing";
}

/**
 * W121: listeners a component adds to `document` or `window`, and never
 * removes. `renders`: whether the function around the call renders elements.
 */
export function leaks(file: TreeFile, outermost: (n: TsNode) => TsNode | undefined, renders: (fn: TsNode) => boolean): { readonly node: CallNode; readonly component: TsNode; readonly message: string }[] {
  const found: { node: CallNode; component: TsNode; message: string }[] = [];
  for (const add of file.globalListeners) {
    if (add.does !== "add" || add.ends) continue;
    const component = outermost(add.call);
    if (component === undefined || !renders(component)) continue;
    const removed = file.globalListeners.some((r) => r.does === "remove" && r.on === add.on && (r.type === undefined || add.type === undefined || r.type === add.type) && outermost(r.call) === component);
    if (removed) continue;
    const type = add.type !== undefined ? `"${add.type}"` : "type";
    found.push({ node: add.call, component, message: `This listener stays on ${add.on} after the component is removed, and one more is added each time it renders. Remove it with the component: onCleanup(() => ${add.on}.removeEventListener(${type}, handler)), or pass { signal } from an AbortController that onCleanup aborts.` });
  }
  return found;
}
