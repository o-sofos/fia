/**
 * What a page does without being asked, and what it doesn't let people do:
 * time limits, things that move by themselves, focus that can't leave, a
 * choice that leaves the page, a password that can't be pasted.
 *
 * Timers are followed like handlers: each one started while a component
 * renders is run, and so is each one a handler starts. These rules report only
 * what the source proves; a timer that something can stop is taken to be one
 * people can stop.
 */

import { focusable, present, type Listener, type Place } from "./event-rules";
import { globalKeys, scenario, type Handlers } from "./keyboard";
import { fixed, rolesOf } from "./names";
import { alternatives, type Act, type Closure, type Frame, type Interpreter, type RenderElement, type Timer, type Trace } from "./render-tree";
import { current } from "./selectors";
import { same, type State, type StateModel } from "./state-model";
import type { TsNode } from "./analyzer";
import type { Finding } from "./tree-rules";

/** Longer limits than this are no limits (WCAG 2.2.1). */
const TWENTY_HOURS = 72_000_000;
/** A redirect faster than this is one people don't see coming, or read anything before. */
const AT_ONCE = 1000;
/** A message gone sooner than this may not have been read. */
const SOON = 5000;
/** Changes further apart than this don't distract. */
const SELDOM = 30_000;
const OWN = "(?:(?:window|document|globalThis|self|top|parent)\\.)*";
const LEAVES_WRITE = new RegExp(`^${OWN}location(?:\\.(?:href|pathname|search))?$`);
const LEAVES_CALL = new RegExp(`^${OWN}(?:location\\.(?:assign|replace|reload)|history\\.(?:back|go|forward))$|^(?:window|globalThis|self)\\.open$`);
const FOCUS = new Set(["focus", "focusin"]);
const HOVER = new Set(["mouseenter", "mouseover", "pointerenter", "pointerover"]);
const LEAVE = new Set(["mouseleave", "mouseout", "pointerleave", "pointerout"]);
const SECRETS = new Set(["current-password", "one-time-code", "username"]);
/** Elements that say how far something is: that they change is what they are for. */
const GAUGES = new Set(["timer", "progressbar", "meter"]);
/** Roles of what comes up over the page. */
const OVERLAYS = new Set(["tooltip", "menu", "dialog", "listbox"]);
/** A signal read only to run a computed again: `(tick.value, ago(date))`. */
const ONLY_TICKS = /\bvoid\s|[\w.]+\.value\s*;|\(\s*[\w.]+(?:\.value|\(\))?\s*,\s*[^)]/;

const isTag = (el: RenderElement, ...tags: readonly string[]): boolean => tags.some((t) => el.tag === `html:${t}`);
const wcag = (criterion: string): string => ` (WCAG ${criterion})`;

/** How long, in words. */
function span(ms: number): string {
  const [n, unit] = ms >= 3_600_000 ? [ms / 3_600_000, "hour"] : ms >= 60_000 ? [ms / 60_000, "minute"] : [ms / 1000, "second"];
  const said = String(Math.round(n * 10) / 10);
  return `${said} ${unit}${said === "1" ? "" : "s"}`;
}

/** Check the time limits, movement and surprises of one tree. `asks`: also ask about messages that are gone soon (W288). */
export function limits(places: readonly Place[], interpreter: Interpreter, found: Finding[], handlers: Handlers, model: StateModel, asks = false): void {
  const { live, when, shown, reads, regions, differs, stateOf, written, after, outermost, textOf } = model;
  const { K } = interpreter;
  const { listeners } = handlers;
  const add = (code: Finding["code"], at: RenderElement, message: Finding["message"], more: Partial<Finding> = {}): void => { found.push({ code, at, with: undefined, message, ...more }); };
  // aria-hidden hides nothing from people who see the page
  const seen = (p: Place): boolean => ![p.el, ...p.ancestors].some((e) => present(e, "hidden") === true);
  const visible = live.filter(seen);
  const settled = (l: Listener): Partial<Finding> => ({ spot: l.spot, fromCaller: !l.known });
  // The interpreter empties its list for the next root
  const timers = [...interpreter.timers];

  // ── Timers ─────────────────────────────────────────────────────────────────

  /** What a timer started while rendering does. */
  function started(t: Timer): readonly Act[] {
    return t.handlers.flatMap((h) => interpreter.play(h, undefined, t.frame).acts).map((a) => (a.after !== undefined ? a : { ...a, after: t }));
  }

  /** An element to report a timer at: one its own component renders, when there is one. */
  function near(t: Timer): RenderElement | undefined {
    for (let f: Frame | undefined = t.frame; ; f = f?.parent) {
      const at = places.find((p) => p.el.frame === f && (f !== t.frame || p.el.file === t.file)) ?? places.find((p) => p.el.frame === f);
      if (at !== undefined || f === undefined) return at?.el ?? places[0]?.el;
    }
  }
  const spotOf = (t: Timer): Partial<Finding> => ({ spot: { node: t.call.expression, file: t.file }, related: [{ spot: { node: t.call.expression, file: t.file }, says: "this is the timer" }] });

  /** Whether some code can stop a timer, apart from the cleanup of its component. */
  function stoppable(t: Timer): boolean {
    let n: TsNode = t.call;
    while (n.parent !== undefined && (n.parent.kind === K.ParenthesizedExpression || n.parent.kind === K.AsExpression || n.parent.kind === K.NonNullExpression)) n = n.parent;
    const { parent } = n;
    if (parent === undefined || parent.kind === K.ExpressionStatement || parent.kind === K.VoidExpression) return false;
    // Passed on or returned, by `() => setTimeout(...)` too: who gets it may stop it
    if (parent.kind !== K.VariableDeclaration && parent.kind !== K.BinaryExpression) return true;
    const name = /([\w$]+)(?:\.value)?\s*(?::[^=]+)?=[^=]*$/.exec(t.file.source.slice(parent.getStart(t.file.file), n.getStart(t.file.file)))?.[1];
    if (name === undefined) return true;
    let stops = false;
    const uses = new RegExp(`(?<![\\w$])${name.replace(/\$/g, "\\$")}(?![\\w$])`);
    const visit = (c: TsNode): void => {
      if (stops) return;
      if (c.kind === K.CallExpression) {
        const said = c.getText(t.file.file);
        if (/^onCleanup\s*\(/.test(said)) return;
        // clearTimeout(timer), and stop(timer), which may do that
        if (c !== t.call && uses.test(said.slice(said.indexOf("("))) && !/=>|\bfunction\b/.test(said)) { stops = true; return; }
      }
      // return timer; { timer }
      if ((c.kind === K.ReturnStatement || c.kind === K.ShorthandPropertyAssignment) && uses.test(c.getText(t.file.file)) && !/=>|\bfunction\b/.test(c.getText(t.file.file))) { stops = true; return; }
      c.forEachChild(visit);
    };
    // A variable of its own function is known only there
    let scope: TsNode = parent;
    if (parent.kind === K.VariableDeclaration) while (scope.parent !== undefined && !interpreter.isFunction(scope)) scope = scope.parent;
    visit(parent.kind === K.VariableDeclaration ? scope : t.file.file);
    return stops;
  }

  /** Whether a handler's act leaves the page. A name the file declares itself is another key: `location` in `Map({ location })`. */
  function goes(a: Act): boolean {
    const key = a.key.replace(/[\u0001\u0002]/g, "");
    if (a.kind === "write") return LEAVES_WRITE.test(key);
    return a.kind === "call" && (LEAVES_CALL.test(key) || (key === ".open" && a.node.getText(a.file.file).startsWith("open")));
  }

  /** W260: the page goes away after a while, whether people are done or not. */
  function leaves(t: Timer): void {
    if (!t.sure || t.delay === undefined || t.delay >= TWENTY_HOURS) return;
    const acts = started(t);
    const act = acts.find((a) => goes(a) && !a.optional);
    if (act === undefined) return;
    // left.value--; if (left.value === 0) location.href = "/": a countdown gets there
    if (!act.sure && !(t.name === "setInterval" && acts.some((a) => a.sure && !a.optional && a.kind === "write" && !goes(a)))) return;
    if ((t.name === "setTimeout" && t.delay < AT_ONCE) || stoppable(t)) return;
    const at = near(t);
    if (at === undefined) return;
    const long = act.sure ? ` after ${span(t.delay)}` : " by itself after a while";
    add("W260", at, () => `A timer leaves or reloads the page${long}, whether people are done or not, and some need far longer to read or fill something in. Let them choose when to go, or ask first: show a dialog with a button that stops the timer (clearTimeout), at least 20 seconds before.${wcag("2.2.1")}`, spotOf(t));
  }

  /** W260: something to press, that a timer takes away. */
  function takesAway(acts: readonly Act[], from: Place | undefined): void {
    for (const act of acts) {
      const t = act.after;
      if (t === undefined || t.name !== "setTimeout" || t.delay === undefined || t.delay < AT_ONCE || t.delay >= TWENTY_HOURS || !act.sure || act.optional || act.value?.k !== "lit") continue;
      const s = stateOf(act);
      if (s === undefined || stoppable(t)) continue;
      const to = act.value;
      const going = regions(s).filter((r) => seen(r) && shown(r, s, to).now === false && s.values.some((v) => shown(r, s, v).now === true));
      const controlOf = (r: Place): Place | undefined => [r, ...r.inside].find((p) => focusable(p.el) === true && usable(p, s));
      for (const r of going) {
        const control = controlOf(r);
        if (control === undefined || found.some((f) => f.code === "W260" && f.at === r.el)) continue;
        add("W260", r.el, (say) => `${say(r.el)} is gone after ${span(t.delay!)}${control === r ? "" : `, and ${say(control.el)} with it`}, before some people get to it. Leave it until people close it, or stop the timer (clearTimeout) while it has focus or the pointer.${wcag("2.2.1")}`, { with: from?.el ?? control.el, spot: { node: t.call.expression, file: t.file } });
      }
      if (asks && t.delay < SOON && !going.some((r) => controlOf(r) !== undefined)) message(going, t);
    }
  }

  /** W288: a message that is gone before everyone has read it. A control that says "Copied" for a while is another thing. */
  function message(going: readonly Place[], t: Timer): void {
    const r = going.find((p) => (p.el.text !== undefined || p.inside.length > 0) && !p.ancestors.some((a) => rolesOf(a).some((role) => role === "button" || role === "link")));
    if (r === undefined || found.some((f) => f.code === "W288" && f.at === r.el)) return;
    add("W288", r.el, (say) => `${say(r.el)} is gone after ${span(t.delay!)}. People who read slowly, or see only a part of the screen at a time, may miss it. Does it matter if they do? If so, leave it until people close it, or until the next one.${wcag("2.2.1")}`, { spot: { node: t.call.expression, file: t.file } });
  }

  /** Whether a control does more than close what it is in. */
  function usable(p: Place, s: State): boolean {
    if (isTag(p.el, "a", "input", "select", "textarea")) return true;
    const own = listeners.filter((l) => l.type === "click" && [p.el, ...p.ancestors].includes(l.place.el));
    return own.some((l) => !l.known || handlers.run(l, p).acts.some((a) => a.kind !== "focus" && !same(a, s)));
  }

  /** W261: a timer that keeps changing what people see. */
  function moves(t: Timer): void {
    if (!t.sure || t.delay === undefined || t.delay <= 0 || t.delay > SELDOM) return;
    for (const act of started(t)) {
      if (act.kind !== "write" || act.after !== t || !act.sure || act.optional) continue;
      const s = stateOf(act);
      if (s === undefined) continue;
      const blinks = s.values.length === 2 && s.values.every((v) => v.k === "lit" && typeof v.v === "boolean");
      if (!blinks && t.delay <= AT_ONCE) continue; // a clock, a stopwatch
      if (!goesOn(act, s)) continue;
      const at = visible.find((p) => shows(p, s));
      if (at === undefined || stoppable(t)) continue;
      add("W261", at.el, (say) => `${say(at.el)} changes every ${span(t.delay!)} by itself, and nothing stops it, so people who read slowly or are easily distracted can't use the page. Add a button that pauses it: if (!paused.value) in the timer, or clearInterval() in its handler.${wcag("2.2.2")}`, spotOf(t));
      return;
    }
  }

  /** Whether a write makes the next value from the last one: `index.value = (index.value + 1) % n`, `index.value++`, `on.value = !on.value`. */
  function goesOn(act: Act, s: State): boolean {
    let n = act.node;
    while (n.parent !== undefined && (n.parent.kind === K.ParenthesizedExpression || n.parent.kind === K.NonNullExpression)) n = n.parent;
    const target = act.node.getText(act.file.file);
    const said = (n.parent ?? n).getText(act.file.file);
    if (/--|-=/.test(said)) return false; // it counts down to something
    if (/\+\+|\+=/.test(said)) return true;
    const name = target.replace(/\(.*$/s, "").replace(/\.value$/, "");
    const from = n.kind === K.CallExpression ? target.slice(target.indexOf("(")) : said.slice(target.length);
    if (!from.includes(name)) return false;
    return !/-\s*1\b/.test(from) || from.includes("%") || s.values.every((v) => v.k === "lit" && typeof v.v === "boolean");
  }

  /** Whether people see a state change in an element, other than in one that is there to say how far something is. */
  function shows(p: Place, s: State): boolean {
    if ([p.el, ...p.ancestors].some((e) => isTag(e, "progress", "meter") || rolesOf(e).some((r) => GAUGES.has(r)))) return false;
    if (reads(p, s) && s.values.some((v) => shown(p, s, v).now !== shown(p, s, s.values[0]!).now)) return true;
    const props = [textOf(p.el), ...["class", "style", "src", "value"].map((a) => p.el.attrs.get(a))];
    return props.some((v) => {
      if (v === undefined || !s.values.some((x) => when(v, p.el, s, x).used) && differs(v, p.el, s) === false) return false;
      return differs(v, p.el, s) !== false && !(v.value.k === "sig" && v.value.by !== undefined && ONLY_TICKS.test(v.value.by.fn.node.getText(v.value.by.fn.file.file).replace(/^\s*\(\)\s*=>/, "")));
    });
  }

  /** W261: a video that starts by itself and never ends. */
  function video(p: Place): void {
    const { el } = p;
    if (!isTag(el, "video") || el.open || el.escaped || present(el, "autoplay") !== true || present(el, "loop") !== true || present(el, "controls") !== false) return;
    if (/\bpause\s*\(|\.controls\b/.test(outermost(el.call, el.file))) return;
    add("W261", el, (say) => `${say(el)} starts by itself, plays in a loop, and has nothing to stop it, so it keeps distracting people who try to read. Add controls: true, or a button that calls pause() on it.${wcag("2.2.2")}`, { attr: "controls", hints: el.attrs.has("aria-hidden") ? [] : [{ kind: "tell", attr: "controls", value: "true" }] });
  }

  // ── Handlers ───────────────────────────────────────────────────────────────

  /** W259: Tab does something else here, and there is no other way out. */
  function trap(l: Listener): void {
    if (!l.known || l.handlers.some((h) => /shiftKey|focus/i.test(h.node.getText(h.file.file)))) return;
    for (const start of handlers.reach(l)) {
      if (!visible.includes(start) || focusable(start.el) !== true) continue;
      if (!handlers.hear("keydown", start).includes(l)) continue;
      const tab = handlers.run(l, start, "Tab");
      if (tab.lost || !tab.steps.some((s) => s.does === "preventDefault" && s.sure) || tab.acts.some((a) => a.optional || mayMove(a))) continue;
      if (wayOut(start)) continue;
      add("W259", l.place.el, (say) => `Tab doesn't leave ${say(start.el)}: the ${l.name} stops it, so people who use a keyboard are stuck there. Leave Tab alone, or let Escape turn this off, and say so next to it.${wcag("2.1.2")}`, { ...settled(l), with: start.el === l.place.el ? undefined : start.el });
      return;
    }
  }
  /** Whether an act may move focus: it does, or it runs code the source doesn't show. */
  const mayMove = (a: Act): boolean => a.kind === "focus" || a.fromCaller || (a.kind === "call" && (a.key.startsWith("declared ") || /^(?:focus|blur|show|close|click|select|dispatchEvent)/.test(a.prop)));

  /** Whether Escape does something for an element, or may. */
  function wayOut(p: Place): boolean {
    const does = (t: Trace): boolean => t.lost || t.acts.length > 0;
    return handlers.hear("keydown", p).some((l) => !l.known || l.handlers.some((h) => /Escape|\bEsc\b/.test(h.node.getText(h.file.file)))) ||
      ["keyup", "keydown"].some((type) => handlers.hear(type, p).some((l) => l.place !== p && does(handlers.run(l, p, "Escape")))) || pageEscape().some(does);
  }
  const escape = (type: string, handler: Closure, frame: Frame | undefined): Trace => interpreter.play(handler, scenario(type, "page", undefined, "Escape"), frame);
  let page: readonly Trace[] | undefined;
  /** What Escape does in the handlers this tree adds to the page. */
  function pageEscape(): readonly Trace[] {
    return (page ??= interpreter.pageListeners.flatMap((l) => (/^key/.test(l.type) ? l.handlers.map((h) => escape(l.type, h, l.frame)) : [])));
  }
  let elsewhere: readonly Trace[] | undefined;
  /** What it does in those of the whole project. */
  function projectEscape(): readonly Trace[] {
    return (elsewhere ??= globalKeys(interpreter).map(({ type, handler }) => escape(type, handler, undefined)));
  }

  /** W263: a field that leaves the page, or sends the form, when it only gets focus or a value. */
  function surprise(l: Listener): void {
    const focus = FOCUS.has(l.type);
    for (const start of handlers.reach(l)) {
      const { el } = start;
      if (!visible.includes(start) || focusable(el) === false || !handlers.hear(l.type, start).includes(l)) continue;
      if (!focus && (!isTag(el, "input", "select", "textarea") || fixed(el, "type")?.toLowerCase() === "file")) continue;
      if (el.attrs.has("aria-describedby")) continue; // it may say so
      const act = handlers.run(l, start).acts.find((a) => !a.optional && (goes(a) || sends(a, start)));
      if (act === undefined) continue;
      const what = goes(act) ? "leaves the page" : "sends the form";
      const how = focus ? "gets focus" : isTag(el, "select") ? "has another choice" : "changes";
      add("W263", l.place.el, (say) => `${say(el)} ${what} as soon as it ${how}, ${focus ? "so nobody can Tab past it" : "which people who use a keyboard or a screen reader set off while they look at what there is"}. Do it from a button() next to it.${wcag(focus ? "3.2.1" : "3.2.2")}`, { ...settled(l), with: el === l.place.el ? undefined : el });
      return;
    }
  }

  /** Whether an act sends the form around an element to a server, which loads another page. */
  function sends(a: Act, start: Place): boolean {
    if (a.kind !== "call" || (a.prop !== "submit" && a.prop !== "requestSubmit")) return false;
    const form = start.ancestors.find((e) => isTag(e, "form"));
    const at = form !== undefined ? handlers.place(form) : undefined;
    if (at === undefined || form!.open || form!.escaped || present(form!, "target") !== false || fixed(form!, "method") === "dialog") return false;
    if (a.prop === "submit") return true; // which no handler hears
    if (interpreter.pageListeners.some((l) => l.type === "submit")) return false;
    return !handlers.hear("submit", at).some((l) => { const t = handlers.run(l, at); return !l.known || t.lost || t.steps.some((s) => s.does === "preventDefault"); });
  }

  /** W264: a password people have to type from memory. */
  function password(p: Place): void {
    const { el } = p;
    if (!isTag(el, "input")) return;
    const type = el.attrs.get("type");
    const secret = type !== undefined && alternatives(current(type.value)).some((t) => t.k === "lit" && String(t.v).toLowerCase() === "password");
    const fill = fixed(el, "autocomplete")?.trim().toLowerCase();
    if (secret && fill === "off") {
      add("W264", el, (say) => `${say(el)} has autocomplete: "off", which asks browsers and password managers not to fill it in, so people have to remember and type the password. Use "current-password", or "new-password" where people choose one.${wcag("3.3.8")}`, { attr: "autocomplete", hints: [{ kind: "set", attr: "autocomplete", value: '"current-password"' }, { kind: "set", attr: "autocomplete", value: '"new-password"' }] });
    }
    if ((!secret && !(fill !== undefined && fill.split(/\s+/).some((t) => SECRETS.has(t)))) || fill === "new-password") return;
    for (const l of handlers.hear("paste", p)) {
      const t = handlers.run(l, p);
      if (!l.known || t.lost || !t.steps.some((s) => s.does === "preventDefault" && s.sure) || t.acts.some((a) => a.kind === "write" && a.value !== undefined && a.value.k !== "lit" || a.kind === "call" && !/^(?:alert|play)$/.test(a.prop))) continue;
      add("W264", l.place.el, (say) => `Nothing can be pasted into ${say(el)}: the ${l.name} stops it, so people have to remember and type what a password manager would fill in. Remove the handler.${wcag("3.3.8")}`, { spot: l.spot, with: el === l.place.el ? undefined : el });
      return;
    }
  }

  /** W265: something hovering shows, that people can't close or get to. */
  function hover(l: Listener): void {
    const { place } = l;
    if (!l.known) return;
    for (const s of written(l, place)) {
      const closed = s.values.find((v) => { const to = after(l, place, s, v); return to !== undefined && regions(s).some((r) => shown(r, s, v).now === false && shown(r, s, to).now === true); });
      if (closed === undefined) continue;
      const to = after(l, place, s, closed)!;
      const over = regions(s).find((r) => shown(r, s, closed).now === false && shown(r, s, to).now === true && overlays(r, place));
      if (over === undefined || [over, ...over.inside].some((p) => p.el.attrs.has("popover"))) continue;
      const stuck = !closes(s);
      const slips = !place.inside.includes(over) && over !== place && leaving(place, s) && !listeners.some((m) => (HOVER.has(m.type) || LEAVE.has(m.type)) && (m.place === over || over.ancestors.includes(m.place.el)));
      if (!stuck && !slips) continue;
      const lacks = [...(stuck ? ["Escape doesn't close it, so people who zoom in can't get at what is under it"] : []), ...(slips ? ["it goes away when the pointer moves onto it"] : [])].join(", and ");
      const fix = [...(stuck ? ["Close it on Escape too, in an onkeydown"] : []), ...(slips ? [`${stuck ? "keep" : "Keep"} it open while the pointer is over it`] : [])].join(", and ");
      add("W265", over.el, (say) => `${say(over.el)} comes up on hover, but ${lacks}. ${fix}; or use popover: "auto", which Escape closes.${wcag("1.4.13")}`, { with: place.el });
      return;
    }
  }

  /** Whether something comes up over the page, rather than in a place kept for it. */
  function overlays(r: Place, trigger: Place): boolean {
    if (rolesOf(r.el).some((x) => OVERLAYS.has(x)) || trigger.el.attrs.has("aria-haspopup")) return true;
    const style = r.el.attrs.get("style");
    return style !== undefined && alternatives(current(style.value)).some((a) => { const v = a.k === "obj" ? a.props.get("position")?.value : undefined; return v?.k === "lit" && (v.v === "absolute" || v.v === "fixed"); });
  }

  /** Whether Escape closes what a state shows, or may: a handler that can't be followed counts. */
  function closes(s: State): boolean {
    const may = (t: Trace): boolean => t.lost || t.acts.some((a) => same(a, s) || a.kind === "call");
    return listeners.some((l) => /^key/.test(l.type) && (!l.known || may(handlers.run(l, l.place, "Escape")))) || pageEscape().some(may) ||
      projectEscape().some((t) => t.acts.some((a) => same(a, s)));
  }

  /** Whether the pointer leaving an element closes what it opened, at once. */
  function leaving(place: Place, s: State): boolean {
    return listeners.some((l) => l.place === place && LEAVE.has(l.type) && l.known && handlers.run(l, place).acts.some((a) => same(a, s) && a.after === undefined && a.sure && !a.optional));
  }

  for (const p of visible) {
    video(p);
    password(p);
  }
  for (const l of listeners) {
    if (!visible.includes(l.place)) continue;
    if (l.type === "keydown") trap(l);
    if (FOCUS.has(l.type) || l.type === "change" || l.type === "input") surprise(l);
    if (l.type === "click") takesAway(handlers.run(l, l.place).acts, l.place);
    if (HOVER.has(l.type)) hover(l);
  }
  for (const t of timers) {
    if (t.file.file.isDeclarationFile === true) continue;
    leaves(t);
    if (t.name === "setInterval") moves(t);
    else takesAway(started(t), undefined);
  }
}
