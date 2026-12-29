/**
 * The accessibility rules about how a page looks: contrast, focus outlines,
 * sizes, movement, and what only a pointer or only part of the screen shows.
 *
 * They ask the {@link Cascade} what CSS says of the elements a component
 * renders, and say nothing when it can't tell: an element with a class no
 * stylesheet here mentions, for example. A mistake in a rule is reported once
 * in each file, at the first element that has it.
 */

import { drawsNoOutline } from "../a11y/aria-data";
import { blend, hex, luminance, parseColor, ratio, type RGBA } from "../a11y/color";
import type { Cascade, State } from "./cascade";
import { milliseconds, parts, pixels, type CssRule, type Keyframes, type Window } from "./css";
import { focusable, present, usual, type Place } from "./event-rules";
import { fixed, rolesOf } from "./names";
import { alternatives, type RenderElement, type RenderNode, type Value } from "./render-tree";
import { current } from "./selectors";
import type { Finding } from "./tree-rules";

/** A window on a desk, and the smallest one a page must fit in (WCAG 1.4.10). */
const WIDE: Window = { width: 1280, height: 800, dark: false };
const DARK: Window = { ...WIDE, dark: true };
const NARROW: Window = { width: 320, height: 640, dark: false };
const SMALLEST_TARGET = 24;

/** Inputs that show a caret when they have focus, with or without an outline. */
const NO_CARET = new Set(["button", "checkbox", "color", "file", "image", "radio", "range", "reset", "submit"]);
/** Inputs that aren't a box to type in. */
const NO_BOX = new Set([...NO_CARET, "hidden"]);
/** What a rule for `:focus` can show instead of an outline. */
const SHOWS_FOCUS = /(?:^|[;\s])(?:box-shadow|border|border-color|border-style|background|background-color|text-decoration)\s*:/;
/** What can look different on an element that has focus. */
const LOOKS = ["box-shadow", "background-color", "background-image", "border-color", "border-style", "border-width", "border-bottom-color", "border-bottom-style", "border-bottom-width", "color", "text-decoration-line", "transform", "filter", "opacity"] as const;
/** Elements that are wide by nature, and may scroll on their own (WCAG 1.4.10). */
const TWO_WAY = new Set(["img", "video", "canvas", "iframe", "table", "thead", "tbody", "tfoot", "tr", "td", "th", "col", "colgroup", "pre", "code", "object", "embed", "picture", "source"]);
/** Roles of what moves to say that something is going on. */
const BUSY = new Set(["progressbar", "status", "alert", "timer", "meter"]);
const OVERLAYS = new Set(["dialog", "alertdialog", "menu", "listbox", "tooltip"]);
const HIDES = ["display", "visibility", "opacity"] as const;
const VIEWPORT_UNIT = /(?:^|[^\w.-])-?(?:\d+\.?\d*|\.\d+)(?:[sld]?v(?:w|h|i|b|min|max))\b/;
const OTHER_UNIT = /(?:\d)(?:px|r?em|pt|pc|ch|ex|lh|rlh|cm|mm|in|%)/;

const isTag = (el: RenderElement, ...tags: readonly string[]): boolean => tags.some((t) => el.tag === `html:${t}`);
const isHtml = (el: RenderElement): boolean => el.tag.startsWith("html:");
const tagOf = (el: RenderElement): string => el.tag.slice(el.tag.indexOf(":") + 1);
/** Whether a text shows something, at least at times. */
const says = (v: Value | undefined): boolean => v !== undefined && alternatives(current(v)).some((a) => a.k !== "lit" || (a.v !== undefined && a.v !== null && a.v !== false && String(a.v).trim() !== ""));
const hasText = (el: RenderElement): boolean => says(el.text?.value) || says(el.attrs.get("textcontent")?.value);
const round = (n: number): string => String(Math.round(n * 10) / 10);

/** Check how the elements of one tree look. */
export function look(places: readonly Place[], css: Cascade, found: Finding[], elsewhere: (text: RegExp) => boolean): void {
  const live = places.filter((p) => !p.ancestors.some((a) => a.tag === "html:template"));
  const seen = live.filter((p) => isHtml(p.el) && ![p.el, ...p.ancestors].some((e) => present(e, "hidden") === true));
  const gone = new Map<Place, boolean | undefined>();
  /** Whether CSS certainly hides an element on a wide window. */
  const hiddenByCss = (p: Place): boolean => {
    if (!gone.has(p)) gone.set(p, css.gone(p, WIDE));
    return gone.get(p) === true;
  };
  const add = (code: Finding["code"], el: RenderElement, message: Finding["message"], more: Partial<Finding> = {}): void => { found.push({ code, at: el, with: undefined, message, ...more }); };
  /** What a finding owes to a rule: it is reported once. */
  const once = (...rules: readonly (CssRule | undefined)[]): Partial<Finding> => {
    const named = rules.filter((r) => r !== undefined);
    return named.length === 0 ? {} : { once: named.map((r) => `${r.where} ${r.selector}`).join("; ") };
  };
  /** Where a value comes from, for a message: ` (".note" in style.css, line 3)`. */
  const source = (by: CssRule | undefined): string => (by === undefined ? "" : ` (${quoted(by)})`);
  const quoted = (by: CssRule): string => `${by.selector.length > 60 ? `${by.selector.slice(0, 57)}...` : by.selector} in ${by.where}`;
  /** One value a property certainly has, as text. */
  const one = (p: Place, name: string, window = WIDE, state: State = "rest"): { readonly value: string; readonly by: CssRule | undefined } | "none" | undefined => {
    const a = css.of(p, name, window, state);
    return a.is === "none" ? "none" : a.is === "set" && a.values.length === 1 && a.values[0] !== "" && a.values[0] !== "?" ? { value: a.values[0]!, by: a.by } : undefined;
  };
  const value = (p: Place, name: string, window = WIDE): string | undefined => { const a = one(p, name, window); return typeof a === "object" ? a.value : a; };
  const length = (p: Place, name: string, window = WIDE): number | undefined => {
    const v = value(p, name, window);
    if (v === undefined || v === "none") return undefined;
    return pixels(v) ?? (/rem$/.test(v) ? pixels(v, undefined, 16) : /em$/.test(v) ? pixels(v, css.fontSize(p, window)) : undefined);
  };
  const tabbable = (p: Place): boolean => focusable(p.el) === true && fixed(p.el, "tabindex")?.startsWith("-") !== true;
  /** Whether CSS or elements that aren't here could still change what this says. */
  const open = (p: Place): boolean => !css.complete || !p.onPage;
  const windows = css.schemes ? [WIDE, DARK] : [WIDE];

  for (const p of seen) {
    if (!hiddenByCss(p)) {
      contrast(p);
      placeholder(p);
      outline(p);
      scrolls(p);
      boundary(p);
      linkInText(p);
      viewportText(p);
      fixedWidth(p);
      cutOff(p);
      moves(p);
      order(p);
      bar(p);
      target(p);
    }
    onlyHover(p);
  }
  for (const { el } of live) if (isTag(el, "style")) removedOutline(el);

  // ── Colors ────────────────────────────────────────────────────────────────

  /** W224: text that is hard to read. */
  function contrast(place: Place): void {
    const { el } = place;
    if (!hasText(el) || present(el, "disabled") !== false) return;
    for (const window of windows) for (const state of ["rest", "hover"] as const) {
      const text = css.inherited(place, "color", window, state);
      const behind = css.ground(place, window, state);
      if (behind === undefined || text.is === "unknown") continue;
      // Text nothing colors is black on the page's white
      if (text.is === "none" && (!css.known || window.dark || css.dark)) continue;
      const colors = text.is === "none" ? [parseColor("black")] : css.colors(text);
      // Two colors that both change may never meet
      if (colors.length > 1 && behind.each.length > 1) continue;
      const size = css.fontSize(place, window);
      const bold = css.bold(place, window);
      // Large text needs 3:1, and its size may not be known
      const min = size !== undefined && (size < 18.66 || (size < 24 && bold === false)) ? 4.5 : 3;
      let worst: { readonly r: number; readonly top: RGBA; readonly under: RGBA } | undefined;
      for (const top of colors) for (const under of behind.each) {
        if (top === undefined || under === undefined || under[3] < 1) continue;
        const shown = blend(top, under);
        const r = ratio(shown, under);
        if (r < min && (worst === undefined || r < worst.r)) worst = { r, top: shown, under };
      }
      if (worst === undefined) continue;
      const { r, top, under } = worst;
      const by = text.is === "set" ? text.by : undefined;
      const inPlace = (e: RenderElement | undefined): e is RenderElement => e !== undefined && e !== el && place.ancestors.includes(e);
      const other = inPlace(behind.from) ? behind.from : inPlace(text.from) ? text.from : undefined;
      const times = colors.length > 1 || behind.each.length > 1 ? " at times" : state === "hover" ? " when the pointer is on it" : window.dark ? " in dark mode" : "";
      const own = text.from === el && by === undefined && colors.length === 1;
      add("W224", el, (say) => `${say(el)} shows ${hex(top)}${source(by)} on ${hex(under)}${source(behind.by)}${times}${other === undefined ? "" : `, the ${other === behind.from ? "background" : "color"} of ${say(other)}`}${behind.from === undefined ? ", the page's own background" : ""}, a contrast of ${r.toFixed(2)}:1. Text needs at least 4.5:1, or 3:1 when it is large. Darken the text or lighten the background, or the reverse. (WCAG 1.4.3)`, {
        // A rule is what to change, wherever the element with the color is
        with: (other === behind.from ? behind.by : by) === undefined ? other : undefined, unproven: (behind.from !== el || text.from !== el || by !== undefined || behind.by !== undefined) && open(place), fromCaller: text.outside || behind.outside,
        hints: own ? [{ kind: "color", value: readable(top, under) }] : [], ...once(by, behind.by),
      });
      return;
    }
  }

  /** The background of a field: its own, or the white browsers give it. */
  function fieldColor(place: Place, window: Window): { readonly color: RGBA; readonly by: CssRule | undefined } | undefined {
    const own = css.of(place, "background-color", window);
    const image = css.of(place, "background-image", window);
    if (own.is === "unknown" || image.is === "unknown" || (image.is === "set" && image.values.some((v) => v !== "none"))) return undefined;
    if (own.is === "none") return window.dark || !css.complete || css.dark || elsewhere(/colorScheme/) ? undefined : { color: [255, 255, 255, 1], by: undefined };
    const [color, more] = css.colors(own);
    if (color === undefined || more !== undefined) return undefined;
    if (color[3] === 1) return { color, by: own.by };
    const behind = css.ground(place, window);
    return behind?.each.length === 1 && behind.each[0] !== undefined ? { color: behind.each[0], by: own.by ?? behind.by } : undefined;
  }

  /** W224: a placeholder that is hard to read. */
  function placeholder(place: Place): void {
    const { el } = place;
    if (!isTag(el, "input", "textarea") || !says(el.attrs.get("placeholder")?.value) || present(el, "disabled") !== false) return;
    for (const window of windows) {
      const a = css.of(place, "color", window, "rest", "placeholder");
      const faint = css.of(place, "opacity", window, "rest", "placeholder");
      if (a.is !== "set" || faint.is === "unknown" || (faint.is === "set" && faint.values[0] !== "1")) continue;
      const [top] = css.colors(a);
      const under = fieldColor(place, window);
      if (top === undefined || under === undefined) continue;
      const shown = blend(top, under.color);
      const r = ratio(shown, under.color);
      if (r >= 4.5) continue;
      add("W224", el, (say) => `The placeholder of ${say(el)} is ${hex(shown)}${source(a.by)} on ${hex(under.color)}${source(under.by)}${window.dark ? " in dark mode" : ""}, a contrast of ${r.toFixed(2)}:1. It is text people read, so it needs at least 4.5:1: #767676 is the lightest gray on white. (WCAG 1.4.3)`, { unproven: true, ...once(a.by, under.by) });
      return;
    }
  }

  /** W267: a field nobody can see the edges of. */
  function boundary(place: Place): void {
    const { el } = place;
    if (!isTag(el, "input", "textarea", "select") || (isTag(el, "input") && NO_BOX.has(fixed(el, "type")?.toLowerCase() ?? "text")) || present(el, "disabled") !== false) return;
    if (css.of(place, "box-shadow", WIDE).is !== "none" || css.of(place, "outline-style", WIDE).is !== "none" || css.of(place, "appearance", WIDE).is === "unknown") return;
    for (const side of ["top", "right", "bottom", "left"]) if (css.of(place, `border-${side}-color`, WIDE).is !== "none" || css.of(place, `border-${side}-style`, WIDE).is !== "none") return;
    const style = one(place, "border-style");
    const width = one(place, "border-width");
    const color = one(place, "border-color");
    if (style === undefined || width === undefined || color === undefined) return;
    const bare = (style !== "none" && style.value === "none") || (width !== "none" && pixels(width.value) === 0);
    // The browser's own border is dark enough
    if (!bare && color === "none") return;
    const inside = fieldColor(place, WIDE);
    const line = bare || color === "none" ? undefined : parseColor(color.value);
    if (inside === undefined || (!bare && line === undefined)) return;
    const around = place.ancestors.length > 0 ? css.ground({ ...place, el: place.ancestors[0]!, ancestors: place.ancestors.slice(1) }, WIDE) : undefined;
    const outside = around?.each.length === 1 ? around.each[0] : undefined;
    const shown = line === undefined ? undefined : blend(line, inside.color);
    const edge = shown === undefined ? 1 : ratio(shown, inside.color);
    const best = Math.max(edge, outside === undefined ? 1 : ratio(inside.color, outside), outside === undefined || shown === undefined ? 1 : ratio(shown, outside));
    // Without a border it takes both colors to know
    if (best >= 3 || (outside === undefined && (bare || place.onPage))) return;
    const by = bare ? (style !== "none" && style.value === "none" ? style.by : width === "none" ? undefined : width.by) : color === "none" ? undefined : color.by;
    add("W267", el, (say) => `${bare ? `${say(el)} has no border${source(by)}, and its background, ${hex(inside.color)}${source(inside.by)}, is` : `The border of ${say(el)} is ${hex(shown!)}${source(by)} on ${hex(inside.color)}${source(inside.by)}, `}${bare ? ` ${best.toFixed(2)}:1 against what is around it` : `a contrast of ${best.toFixed(2)}:1`}, so people with low vision can't see where to type. The edge of a field needs at least 3:1: #949494 is the lightest gray on white. (WCAG 1.4.11)`, { unproven: true, fromCaller: outside === undefined, ...once(by) });
  }

  /** W268: a link among text that only its color tells apart. */
  function linkInText(place: Place): void {
    const { el } = place;
    if (!isTag(el, "a") || present(el, "href") !== true || !hasText(el) || place.ancestors.some((a) => isTag(a, "nav") || rolesOf(a).includes("navigation"))) return;
    const parent = place.ancestors[0];
    const words = (nodes: readonly RenderNode[]): boolean => nodes.some((n) => n.kind === "element" && n !== el && isTag(n, "span", "em", "strong", "b", "i", "small", "code") && hasText(n) && n.onclick === undefined);
    if (parent === undefined || !isTag(parent, "p", "li", "dd", "td", "blockquote", "figcaption", "span", "label") || !(words(parent.children) || hasText(parent))) return;
    const line = one(place, "text-decoration-line");
    if (typeof line !== "object" || !/\bnone\b/.test(line.value)) return;
    // Anything else about it that differs tells it apart
    for (const name of ["border-style", "border-bottom-style", "border-width", "border-bottom-width", "background-color", "background-image", "box-shadow", "font-weight", "font-style", "outline-style"]) if (css.of(place, name, WIDE).is !== "none") return;
    const up: Place = { ...place, el: parent, ancestors: place.ancestors.slice(1) };
    const link = css.inherited(place, "color", WIDE);
    const text = css.inherited(up, "color", WIDE);
    if (link.is !== "set" || text.is === "unknown" || (text.is === "none" && (text.outside || !css.known))) return;
    const [a] = css.colors(link);
    const b = text.is === "none" ? parseColor("black") : css.colors(text)[0];
    if (a === undefined || b === undefined || a[3] < 1 || b[3] < 1) return;
    const r = ratio(a, b);
    if (r >= 3) return;
    add("W268", el, (say) => `${say(el)} is a link in a line of text with no underline${source(line.by)}, and its color, ${hex(a)}, is ${r.toFixed(2)}:1 against the ${hex(b)} of the text, so people who don't see colors well can't tell it is a link. Keep the underline, or make the colors differ by 3:1 and show the underline on :hover and :focus-visible. (WCAG 1.4.1)`, {
      with: parent, unproven: true, fromCaller: text.outside, ...once(line.by), hints: line.by === undefined ? [{ kind: "unstyle", property: ["textDecoration", "textDecorationLine"].find((n) => styleHas(el, n)) ?? "textDecoration" }] : [],
    });
  }

  // ── Focus ─────────────────────────────────────────────────────────────────

  /** W222: rules in a `style()` that take the outline of what has focus. */
  function removedOutline(el: RenderElement): void {
    const said = current(el.text?.value ?? { k: "?" });
    if (said.k !== "lit" || typeof said.v !== "string") return;
    for (const [, selector, body] of said.v.matchAll(/([^{}]*:focus(?!-within)[^{}]*)\{([^{}]*)\}/g)) {
      if (/:not\(:focus-visible\)/.test(selector!) || !/(?:^|[;\s])outline(?:-style|-width)?\s*:\s*(?:none|0(?:px)?)\s*(?:;|!|$)/.test(body!)) continue;
      if (SHOWS_FOCUS.test(body!)) continue;
      add("W222", el, () => `The rule "${selector!.trim().replace(/\s+/g, " ")}" removes the focus outline and puts nothing in its place, so people who use a keyboard can't see where they are. Keep the outline, or give :focus-visible another one. (WCAG 2.4.7)`);
      return;
    }
  }

  /** W222: a control that looks the same with focus and without. */
  function outline(place: Place): void {
    const { el } = place;
    if (!tabbable(place) || isTag(el, "textarea", "iframe") || (isTag(el, "input") && !NO_CARET.has(fixed(el, "type")?.toLowerCase() ?? "text"))) return; // the caret shows it
    if (["onfocus", "onfocusin"].some((h) => el.attrs.has(h)) || el.native.length > 0) return;
    const name = ["outline-style", "outline-width"].find((n) => { const a = css.of(place, n, WIDE, "focus"); return a.is === "set" && a.values.every((v) => v !== "" && drawsNoOutline(v)); });
    if (name === undefined) return;
    const answer = css.of(place, name, WIDE, "focus");
    const by = answer.is === "set" ? answer.by : undefined;
    // Said at the style() already
    if (by?.where === "style()" && /:focus(?!-within)/.test(by.selector)) return;
    // Its own style can have a look that never changes, but is there: a ring, say
    if (by === undefined && css.of(place, "box-shadow", WIDE).is === "set") return;
    for (const property of LOOKS) {
      const with_ = css.of(place, property, WIDE, "focus");
      const without = css.of(place, property, WIDE);
      if (with_.is === "unknown" ? css.complete && by !== undefined : JSON.stringify([with_.is, with_.is === "set" && with_.values]) !== JSON.stringify([without.is, without.is === "set" && without.values])) return;
    }
    const focus = (p: string): boolean | undefined => (/^:focus(?:-visible|-within)?$/.test(p) ? true : undefined);
    if (["before", "after"].some((part) => LOOKS.some((n) => css.rulesFor(place, [n, "content", "transform", "opacity", "outline-style"], focus, part).some((r) => /:focus/.test(r.rule.selector))))) return;
    if (/:focus-within/.test(css.text) && place.ancestors.some((a, i) => css.rulesFor({ ...place, el: a, ancestors: place.ancestors.slice(i + 1) }, [...LOOKS, "outline-style"], focus).some((r) => /:focus-within/.test(r.rule.selector)))) return;
    if (by === undefined) {
      const property = ["outline", "outlineStyle", "outlineWidth"].find((n) => styleHas(el, n)) ?? "outline";
      const v = JSON.stringify(styleValue(el, property) ?? "none");
      add("W222", el, (say) => `${say(el)} has ${property}: ${v} in its style, which also beats the outline a :focus-visible rule in your CSS gives it, so people who use a keyboard may not see where they are. Remove it, or hide the outline in CSS and give :focus-visible another one. (WCAG 2.4.7)`, { unproven: true, hints: [{ kind: "unstyle", property }] });
      return;
    }
    add("W222", el, (say) => `${say(el)} looks the same with focus and without: ${quoted(by)} removes the outline, and nothing here for :focus-visible puts another in its place, so people who use a keyboard can't see where they are. Remove outline: none, or add an outline with :focus-visible. (WCAG 2.4.7)`, { unproven: open(place), ...once(by) });
  }

  /** W252: a box that scrolls, with nothing in it a keyboard can get to. */
  function scrolls(place: Place): void {
    const { el } = place;
    if (isTag(el, "body", "html", "textarea", "select", "iframe") || focusable(el) !== false || !place.known) return;
    const over = css.of(place, "overflow-y", WIDE);
    if (over.is !== "set" || !over.values.every((v) => /^(?:auto|scroll)$/.test(v))) return;
    const size = ["height", "max-height"].map((n) => css.of(place, n, WIDE)).find((a) => a.is === "set" && a.values.some((v) => !/^(?:|auto|none|(?:min|max|fit)-content|\?)$/.test(v)));
    // A box in a stylesheet may be as tall as the page, which scrolls anyway
    if (size?.is !== "set" || ((size.by ?? over.by) !== undefined && size.values.some((v) => pixels(v, 16, 16) === undefined))) return;
    if (place.inside.some((p) => focusable(p.el) !== false) || !(place.inside.length > 0 || hasText(el))) return;
    add("W252", el, (say) => `Can't prove that a keyboard can scroll ${say(el)}${source(over.by)}: nothing in it takes focus, and not every browser lets people get to a box that scrolls. Let it take focus and give it a name: tabIndex: 0, role: "group", ariaLabel: "Order history". (WCAG 2.1.1)`, { unproven: true });
  }

  /** W266: content only `:hover` shows. */
  function onlyHover(place: Place): void {
    const { el } = place;
    if ([el, ...place.ancestors].some((e) => e.escaped) || fixed(el, "aria-hidden") === "true") return;
    const reached = [place, ...place.inside].some((p) => focusable(p.el) === true);
    if (!reached && !(hasText(el) || place.inside.some((p) => hasText(p.el)))) return;
    for (const name of HIDES) {
      const now = one(place, name);
      if (typeof now !== "object" || !hides(name, now.value)) continue;
      const pointer = (p: string): boolean | undefined => (p === ":hover" ? true : undefined);
      const shows = css.rulesFor(place, [name], pointer).filter((r) => /:hover/.test(r.rule.selector) && !hides(name, r.value) && r.rule.selectors.length > 0);
      // Shown some other way too: focus, a checkbox, an open menu, a class a script adds
      const others = css.rulesFor(place, HIDES, (p) => (/^:(?:hover|not|is|where|disabled|root|(?:[a-z]+-)?link)\b/.test(p) || p.startsWith("::") ? undefined : true));
      if (shows.length === 0 || others.some((r) => r.rule.selectors.some((s) => s.complex.compounds.some((c) => c.compound.pseudos.length > 0)) && !hides(r.name, r.value) && /:(?!hover)/.test(r.rule.selector))) return;
      const { rule } = shows[0]!;
      add("W266", el, (say) => `Only a pointer shows ${say(el)}: ${quoted(rule)} does it on :hover, and nothing does it for a keyboard. ${name === "opacity" && reached ? "Tab still gets to what is in it, which nobody then sees. Show it on :focus-within too." : "Show it on :focus-within too, with something in it or around it that takes focus, or open it with a button."} (WCAG 2.1.1)`, { unproven: open(place), ...once(rule) });
      return;
    }
  }

  // ── Sizes ─────────────────────────────────────────────────────────────────

  /** W269: text that zooming in doesn't make larger. */
  function viewportText(place: Place): void {
    const { el } = place;
    const size = one(place, "font-size");
    if (typeof size !== "object" || !VIEWPORT_UNIT.test(size.value) || OTHER_UNIT.test(size.value) || !(hasText(el) || place.inside.some((p) => hasText(p.el)))) return;
    add("W269", el, (say) => `The text in ${say(el)} has the size ${size.value}${source(size.by)}, which depends on the window alone, so it stays as small when people zoom in. Add a part that grows: font-size: calc(1rem + ${size.value.length < 10 ? size.value : "1vw"}). (WCAG 1.4.4)`, once(size.by));
  }

  /** W270: a box wider than a small screen, or than the page of someone who zooms in. */
  function fixedWidth(place: Place): void {
    const { el } = place;
    if (TWO_WAY.has(tagOf(el)) || place.ancestors.some((a) => isTag(a, "table", "pre")) || !(hasText(el) || place.inside.length > 0 || isTag(el, "input", "select", "textarea"))) return;
    if (hiddenAt(place, NARROW)) return;
    for (const name of ["min-width", "width"] as const) {
      const set = one(place, name, NARROW);
      const wide = length(place, name, NARROW);
      if (typeof set !== "object" || wide === undefined || wide <= NARROW.width) continue;
      if (name === "width") {
        const most = value(place, "max-width", NARROW);
        if (most !== "none") return;
      }
      const position = value(place, "position", NARROW);
      if (position === undefined || position === "absolute" || position === "fixed") return;
      // A box around it that scrolls or cuts it off, or a row it shrinks in
      for (const [i, a] of place.ancestors.entries()) {
        const at: Place = { ...place, el: a, ancestors: place.ancestors.slice(i + 1) };
        const over = value(at, "overflow-x", NARROW);
        if (over !== "none" && over !== "visible" && !isTag(a, "body", "html")) return;
        if (i === 0 && name === "width" && !["none", "block"].includes(value(at, "display", NARROW) ?? "?") && value(place, "flex-shrink", NARROW) !== "0") return;
      }
      add("W270", el, (say) => `${say(el)} is ${round(wide)} pixels wide on every screen${source(set.by)}. On a phone, and for everyone who zooms in to 400%, a page is ${NARROW.width} pixels wide, so people must scroll sideways to read each line. ${name === "width" ? `Let it shrink: max-width: ${set.value} in place of width.` : `Set that ${name} only where there is room, in @media (min-width: ${round(wide)}px).`} (WCAG 1.4.10)`, { unproven: open(place), fromCaller: !place.onPage, ...once(set.by) });
      return;
    }
  }

  /** W271: text that is cut off once it takes more room. */
  function cutOff(place: Place): void {
    const { el } = place;
    const text = fixed(el, "textcontent") ?? (el.text !== undefined ? literal(el.text.value) : undefined);
    if (text === undefined || isTag(el, "input", "select", "textarea", "option")) return;
    const over = one(place, "overflow-y");
    if (typeof over !== "object" || !/^(?:hidden|clip)$/.test(over.value)) return;
    const name = ["height", "max-height"].find((n) => length(place, n) !== undefined);
    const room = name !== undefined ? length(place, name)! : 0;
    // Nearly none hides it from view on purpose; one line ends in an ellipsis
    if (room < 8 || value(place, "white-space") !== "none" || value(place, "-webkit-line-clamp") !== "none" || value(place, "line-clamp") !== "none") return;
    const size = css.fontSize(place, WIDE) ?? (css.of(place, "font-size", WIDE).is === "none" ? 16 : undefined);
    if (size === undefined) return;
    const wide = Math.min(NARROW.width, length(place, "width") ?? NARROW.width);
    // With the spacing people may set (0.12em between letters, lines of 1.5), a letter takes some 0.6em
    const lines = Math.ceil((text.trim().length * size * 0.6) / wide);
    const needs = lines * size * 1.5;
    if (needs <= room) return;
    const by = one(place, name!);
    add("W271", el, (say) => `${say(el)} is ${round(room)} pixels high${typeof by === "object" ? source(by.by) : ""} and hides what doesn't fit. On a small screen, with the text spacing people may choose, this text takes about ${round(needs)}, so the rest is gone. Use min-height, or let it grow. (WCAG 1.4.12)`, { unproven: true, ...(typeof by === "object" ? once(by.by) : {}) });
  }

  /** W275: something to press that is too small to hit. */
  function target(place: Place): void {
    const { el } = place;
    const roles = rolesOf(el);
    if (!tabbable(place) || !roles.some((r) => ["button", "link", "checkbox", "radio", "switch", "tab", "menuitem", "option"].includes(r))) return;
    // The label is part of what people press
    if (place.ancestors.some((a) => isTag(a, "label")) || (isTag(el, "input") && el.attrs.has("id"))) return;
    if (css.rulesFor(place, ["position", "inset", "top"], () => undefined, "before").length + css.rulesFor(place, ["position", "inset", "top"], () => undefined, "after").length > 0) return;
    const display = value(place, "display");
    // The size of an element in a line of text is that of its text
    if (display === undefined || /^inline$/.test(display) || (display === "none" && !isTag(el, "button", "input", "select", "summary"))) return;
    const transform = value(place, "transform");
    if (transform !== "none" || value(place, "scale") !== "none" || value(place, "zoom") !== "none") return;
    const boxed = value(place, "box-sizing") ?? "?";
    const whole = boxed === "border-box" || (boxed === "none" && isTag(el, "button", "select")) || (boxed === "none" && isTag(el, "input") && NO_CARET.has(fixed(el, "type") ?? "text"));
    if (boxed === "?") return;
    const outer = (name: "width" | "height"): number | undefined => {
      const size = length(place, name);
      if (size === undefined || value(place, `min-${name}`) !== "none") return undefined;
      if (whole) return size;
      const sides = name === "width" ? ["left", "right"] : ["top", "bottom"];
      const extra = [...sides.map((s) => `padding-${s}`), "border-width", "border-width"].map((n) => (value(place, n) === "none" ? 0 : length(place, n)));
      return extra.some((x) => x === undefined) ? undefined : size + extra.reduce<number>((a, b) => a + b!, 0);
    };
    const [w, h] = [outer("width"), outer("height")];
    const least = Math.min(w ?? Infinity, h ?? Infinity);
    if (least >= SMALLEST_TARGET) return;
    // Room around it makes up for its size
    const missing = SMALLEST_TARGET - least;
    if (["top", "right", "bottom", "left"].every((s) => (length(place, `margin-${s}`) ?? 0) >= missing / 2)) return;
    const [parent] = place.ancestors;
    const up: Place | undefined = parent !== undefined ? { ...place, el: parent, ancestors: place.ancestors.slice(1) } : undefined;
    if (up !== undefined && Math.min(length(up, "row-gap") ?? 0, length(up, "column-gap") ?? 0) >= missing) return;
    const others = seen.filter((p) => p !== place && focusable(p.el) !== false && !place.ancestors.includes(p.el) && !hiddenByCss(p));
    if (others.length === 0 && place.onPage) return;
    const by = one(place, w === least ? "width" : "height");
    const rule = typeof by === "object" ? by.by : undefined;
    add("W275", el, (say) => `${say(el)} is ${w !== undefined ? `${round(w)} pixels wide` : ""}${w !== undefined && h !== undefined ? " and " : ""}${h !== undefined ? `${round(h)} pixels high` : ""}${source(rule)}, so it is hard to hit with a finger or a shaking hand. Make it at least 24 by 24 (padding counts), or leave that much room around it. (WCAG 2.5.8)`, { unproven: true, fromCaller: !place.onPage && others.length === 0, ...once(rule) });
  }

  // ── Movement ──────────────────────────────────────────────────────────────

  /** W261 and W272: an animation that never ends, and one that flashes. */
  function moves(place: Place): void {
    const { el } = place;
    const said = one(place, "animation");
    const longhand = (name: string): string | undefined => { const v = value(place, `animation-${name}`); return v === "none" ? undefined : v; };
    const list = typeof said === "object" ? parts(said.value, /,/) : longhand("name") !== undefined ? [""] : [];
    if (said === undefined) return;
    for (const text of list) {
      const words = parts(text);
      const frames = [longhand("name"), ...words].flatMap((n) => { const k = n !== undefined ? css.keyframes.get(n.replace(/["']/g, "")) : undefined; return k !== undefined ? [k] : []; })[0];
      if (frames === undefined) continue;
      const time = longhand("duration") ?? words.find((w) => milliseconds(w) !== undefined);
      const duration = time !== undefined ? milliseconds(time) : undefined;
      const count = longhand("iteration-count") ?? words.find((w) => w === "infinite" || /^[\d.]+$/.test(w)) ?? "1";
      const times = count === "infinite" ? Infinity : Number(count);
      const alternate = [longhand("direction"), ...words].some((w) => w?.startsWith("alternate") === true);
      if (duration === undefined || duration <= 0 || Number.isNaN(times) || value(place, "animation-play-state") === "paused" || words.includes("paused")) continue;
      const by = typeof said === "object" ? said.by : (one(place, "animation-name") as { readonly by: CssRule | undefined }).by;
      const each = flashes(place, frames, alternate);
      const perSecond = each / ((alternate ? 2 * duration : duration) / 1000);
      if (perSecond > 3 && each * (alternate ? times / 2 : times) > 3) {
        add("W272", el, (say) => `${say(el)} flashes ${round(perSecond)} times a second${source(by)}. More than three can give people seizures. Change it more slowly, or not at all. (WCAG 2.3.1)`, { unproven: true, ...once(by) });
        return;
      }
      if (times !== Infinity) continue;
      // What comes and goes says that something is going on
      if (usual(place.guards).length > 0 || [el, ...place.ancestors].some((e) => rolesOf(e).some((r) => BUSY.has(r)) || e.attrs.has("aria-busy"))) return;
      if (!hasText(el) && !place.inside.some((p) => hasText(p.el) || isTag(p.el, "img", "video"))) return;
      const stops = css.rulesFor(place, ["animation", "animation-name", "animation-play-state", "animation-iteration-count"], (p) => (p.startsWith("::") || /^:(?:not|is|where)\(/.test(p) ? undefined : true));
      if (stops.some((r) => /\b(?:none|paused|1)\b/.test(r.value) && r.rule !== by)) return;
      add("W261", el, (say) => `${say(el)} moves forever${source(by)}, and nothing stops it, so people who are distracted by it can't read the page. Let it end (animation-iteration-count: 3), add a button that pauses it, and turn it off in @media (prefers-reduced-motion: reduce). (WCAG 2.2.2)`, { unproven: true, ...once(by) });
      return;
    }
  }

  /** How often an element goes from dark to light and back, or the other way, each time its keyframes run. */
  function flashes(place: Place, { steps }: Keyframes, alternate: boolean): number {
    let most = 0;
    for (const name of ["background-color", "color", "opacity", "visibility"]) {
      const level = (v: string): number | undefined => {
        if (name === "opacity") return v.endsWith("%") ? Number.parseFloat(v) / 100 : Number(v);
        if (name === "visibility") return v === "hidden" ? 0 : 1;
        const c = parseColor(v);
        return c === undefined ? undefined : luminance(blend(c, [255, 255, 255, 1]));
      };
      const stops = steps.flatMap((s) => s.declarations.filter((d) => d.name === name).flatMap((d) => s.at.map((at) => ({ at, level: level(d.value) })))).sort((a, b) => a.at - b.at);
      if (stops.length === 0 || stops.some((s) => s.level === undefined)) continue;
      const own = name === "opacity" || name === "visibility" ? "none" : css.inherited(place, name, WIDE);
      const base = own === "none" ? 1 : own.is === "set" && own.values.length === 1 ? level(own.values[0]!) : undefined;
      if (base === undefined && (stops[0]!.at > 0 || stops[stops.length - 1]!.at < 100)) continue;
      const levels = [...(stops[0]!.at > 0 ? [base!] : []), ...stops.map((s) => s.level!), ...(stops[stops.length - 1]!.at < 100 ? [base!] : [])];
      const run = alternate ? [...levels, ...levels.slice(0, -1).reverse()] : [...levels, levels[0]!];
      let changes = 0;
      let turn = run[0]!;
      let way = 0;
      for (const l of run) {
        const by = l - turn;
        if (Math.abs(by) >= 0.1 && Math.min(l, turn) < 0.8 && Math.sign(by) !== way) { changes++; way = Math.sign(by); turn = l; }
        else if (Math.sign(by) === way) turn = l;
      }
      most = Math.max(most, Math.floor(changes / 2));
    }
    return most;
  }

  // ── Places ────────────────────────────────────────────────────────────────

  /** W273: controls that Tab goes through in another order than people see. */
  function order(place: Place): void {
    const { el } = place;
    // The elements right in it, when they are always there together
    const children = el.children.filter((n): n is RenderElement => n.kind === "element").map((n) => seen.find((p) => p.el === n)).filter((p) => p !== undefined && [p, ...p.inside].some(tabbable)) as Place[];
    if (children.length < 2) return;
    for (const window of [WIDE, NARROW]) {
      const display = value(place, "display", window);
      if (display === undefined || !/^(?:inline-)?(?:flex|grid)$/.test(display)) continue;
      const way = display.endsWith("flex") ? one(place, "flex-direction", window) : "none";
      if (way === undefined) continue;
      const orders = children.map((c) => value(c, "order", window)).map((o) => (o === "none" ? 0 : Number(o)));
      const back = way !== "none" && way.value.endsWith("-reverse");
      const moved = orders.some((o, i) => i > 0 && o < orders[i - 1]!);
      if (orders.some(Number.isNaN) || (!back && !moved)) continue;
      const by = way !== "none" && back ? way.by : children.map((c) => one(c, "order", window)).find((o) => typeof o === "object")?.by;
      add("W273", el, (say) => `${say(el)} shows its controls in another order than they are in${source(by)}: ${back ? `flex-direction: ${way.value}` : "order"} moves them on the screen, but Tab and screen readers keep to the source, so focus jumps back and forth. Write them in the order people see. (WCAG 2.4.3)`, { unproven: true, ...once(by) });
      return;
    }
  }

  /** W274: a bar that stays on the screen, over what has focus. */
  function bar(place: Place): void {
    const { el } = place;
    const position = one(place, "position");
    if (typeof position !== "object" || !/^(?:fixed|sticky|-webkit-sticky)$/.test(position.value) || !css.complete) return;
    if (usual(place.guards).length > 0 || isTag(el, "dialog") || el.attrs.has("popover") || [el, ...place.ancestors].some((e) => rolesOf(e).some((r) => OVERLAYS.has(r)))) return;
    const zero = (name: string): boolean => length(place, name) === 0;
    const side = zero("top") && !zero("bottom") ? "top" : zero("bottom") && !zero("top") ? "bottom" : undefined;
    const across = (zero("left") && zero("right")) || /^100(?:%|[sld]?vw)$/.test(value(place, "width") ?? "");
    if (side === undefined || !(across || isTag(el, "header", "footer") || rolesOf(el).some((r) => r === "banner" || r === "contentinfo") || (isTag(el, "nav") && position.value === "fixed"))) return;
    if (!hasText(el) && place.inside.length === 0) return;
    // It sticks to a box of its own that scrolls
    if (position.value !== "fixed" && place.ancestors.some((a, i) => { const o = value({ ...place, el: a, ancestors: place.ancestors.slice(i + 1) }, "overflow-y"); return o !== "none" && o !== "visible" && !isTag(a, "body", "html"); })) return;
    const at = seen.indexOf(place);
    const under = seen.find((p, i) => (side === "top" ? i > at : i < at) && tabbable(p) && !place.inside.includes(p) && !hiddenByCss(p));
    const room = /scroll-(?:padding|margin)|scroll(?:Padding|Margin)/;
    if (under === undefined || room.test(css.text) || elsewhere(room)) return;
    add("W274", el, (say) => `${say(el)} stays at the ${side} of the screen${source(position.by)}, and the page scrolls under it, so it can cover what has focus, such as ${say(under.el)}. Leave room for it when the browser scrolls: html { scroll-padding-${side}: ${heightOf(place)}; }. (WCAG 2.4.11)`, { with: under.el, unproven: true, ...once(position.by) });
  }
  function heightOf(place: Place): string { const h = value(place, "height"); return h === undefined || h === "none" || h === "auto" ? "5rem" : h; }

  function hiddenAt(place: Place, window: Window): boolean { return css.gone(place, window) === true; }
}

const hides = (name: string, value: string): boolean => (name === "display" ? value === "none" : name === "visibility" ? value === "hidden" || value === "collapse" : Number.parseFloat(value) === 0);
function literal(v: Value): string | undefined { const c = current(v); return c.k === "lit" && typeof c.v === "string" ? c.v : undefined; }
function styleValue(el: RenderElement, name: string): string | number | undefined {
  const style = el.attrs.get("style")?.value;
  const own = style?.k === "obj" ? style.props.get(name) : undefined;
  const v = own !== undefined ? alternatives(current(own.value))[0] : undefined;
  return v?.k === "lit" && (typeof v.v === "string" || typeof v.v === "number") ? String(v.v) : undefined;
}
function styleHas(el: RenderElement, name: string): boolean { const style = el.attrs.get("style")?.value; return style?.k === "obj" && style.props.has(name); }

/** A color as close to `top` as stands out on `under` by 4.5:1. */
function readable(top: RGBA, under: RGBA): string {
  // On a color in the middle only one of black and white is far enough
  const end: RGBA = ratio([0, 0, 0, 1], under) >= ratio([255, 255, 255, 1], under) ? [0, 0, 0, 1] : [255, 255, 255, 1];
  for (let step = 1; step < 20; step++) {
    const mixed = blend([end[0], end[1], end[2], step / 20], top);
    if (ratio(mixed, under) >= 4.6) return hex(mixed);
  }
  return hex(end);
}
