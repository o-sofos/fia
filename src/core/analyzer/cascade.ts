/**
 * What CSS says about the elements a component renders: the declaration that
 * wins for a property, from `style`, `style()` and the CSS files the app
 * imports, for an element at rest or in a state, in a window.
 *
 * An answer is what the source settles or nothing: a rule that may match, a
 * class no stylesheet here mentions, or a stylesheet that can't be read make
 * it unknown.
 */

import { blend, parseColor, type RGBA } from "../a11y/color";
import { argumentOf, longhands, matchesMedia, parseCss, parts, pixels, readStyleAttribute, type CssRule, type Keyframes, type RuleSelector, type Sheet, type Window } from "./css";
import { present, type Place } from "./event-rules";
import { alternatives, type RenderElement, type Value } from "./render-tree";
import { all, anyOf, current, matches, matchesOne, parseSelector, type Certainty, type PseudoTest } from "./selectors";

/** The CSS files that apply to a file's components. */
export interface FileStyles {
  /** Those every page with the file has, in order. */
  readonly sheets: readonly Sheet[];
  /** Those only some pages with it have. */
  readonly maybe: readonly Sheet[];
  /** Whether no page with it has CSS that wasn't read. */
  readonly complete: boolean;
}
export const NO_STYLES: FileStyles = { sheets: [], maybe: [], complete: true };

/** A state to look at an element in. */
export type State = "rest" | "hover" | "focus";

/** What a property is. */
export type Answer =
  /** One of these values; `""` for one the source doesn't fix. `by`: the rule that says so, or undefined for its `style`. */
  | { readonly is: "set"; readonly values: readonly string[]; readonly by: CssRule | undefined }
  /** Nothing sets it. */
  | { readonly is: "none" }
  | { readonly is: "unknown" };
const NONE: Answer = { is: "none" };
const OPEN: Answer = { is: "unknown" };

/** What a property is, or the element takes from those around it. */
export type Inherited = Answer & {
  /** The element that has it. */
  readonly from?: RenderElement;
  /** Whether elements the source doesn't show are between, and could change it. */
  readonly outside: boolean;
};

/** Whether a selector asks for a state: never, or in a way that is false at rest, or inside another (`:not(:hover)`). */
type When = "always" | "not at rest" | "depends";

interface Entry { readonly rule: CssRule; readonly selector: RuleSelector; readonly value: string; readonly important: boolean; readonly rank: number; readonly order: number; readonly maybe: boolean; readonly when: When }

/** Numbers of these aren't pixels. */
const UNITLESS = new Set(["opacity", "order", "z-index", "font-weight", "line-height", "flex", "flex-grow", "flex-shrink", "scale", "zoom", "animation-iteration-count", "-webkit-line-clamp", "line-clamp", "aspect-ratio", "tab-size", "column-count"]);
/** Elements that show the background of what is behind them. */
const SEE_THROUGH = new Set(["a", "abbr", "address", "article", "aside", "b", "blockquote", "body", "caption", "cite", "code", "dd", "details", "div", "dl", "dt", "em", "fieldset", "figcaption", "figure", "footer", "form", "h1", "h2", "h3", "h4", "h5", "h6", "header", "html", "i", "label", "legend", "li", "main", "nav", "ol", "p", "pre", "search", "section", "small", "span", "strong", "sub", "summary", "sup", "table", "tbody", "td", "tfoot", "th", "thead", "time", "tr", "ul"]);
/** Elements the browser gives a color of their own. */
const OWN_COLOR = new Set(["a", "button", "input", "select", "textarea", "mark", "option", "optgroup", "progress", "meter", "dialog"]);
const HEADING_SIZE: Readonly<Record<string, number>> = { h1: 2, h2: 1.5, h3: 1.17, h4: 1, h5: 0.83, h6: 0.67, small: 0.83, sub: 0.83, sup: 0.83 };
const FONT_SIZE: Readonly<Record<string, number>> = { "xx-small": 9, "x-small": 10, small: 13, medium: 16, large: 18, "x-large": 24, "xx-large": 32, "xxx-large": 48 };
/** What makes a background more than its color. */
const EFFECTS: readonly (readonly [property: string, harmless: RegExp])[] = [["opacity", /^(?:1|1\.0+|100%)$/], ["filter", /^none$/], ["mix-blend-mode", /^normal$/], ["background-image", /^none$/], ["backdrop-filter", /^none$/]];
const AT_REST_NOT = /^:(?:hover|active|focus|focus-visible|focus-within|target)$/;
const STATE = /:(?:hover|active|focus)/;
const FROM_PARENT = /^(?:inherit)$/;
const RESET = /^(?:initial|unset|revert|revert-layer)$/;

function whenOf(selector: RuleSelector): When {
  const pseudos = selector.complex.compounds.flatMap((c) => c.compound.pseudos);
  return pseudos.some((p) => AT_REST_NOT.test(p)) ? "not at rest" : pseudos.some((p) => STATE.test(p)) ? "depends" : "always";
}

const tagOf = (el: RenderElement): string => el.tag.slice(el.tag.indexOf(":") + 1);
const kebab = (name: string): string => (name.startsWith("--") ? name : name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`).replace(/^(?:webkit|moz|ms)-/, "-$&"));

/** The text of a `style()` given an object of rules; undefined when a part of it isn't in the source. */
function cssOf(v: Value): string | undefined {
  if (v.k !== "obj" || v.open) return undefined;
  let text = "";
  for (const [key, { value }] of v.props) {
    const inner = current(value);
    if (inner.k === "obj" && !inner.props.has("r") && !inner.props.has("l") && !inner.props.has("h")) {
      const nested = cssOf(inner);
      if (nested === undefined) return undefined;
      text += `${key} {${nested}} `;
    } else text += `${kebab(key)}: ${inner.k === "lit" && (typeof inner.v === "string" || typeof inner.v === "number") ? written(kebab(key), inner.v) : "?"}; `;
  }
  return text;
}
const written = (name: string, v: string | number): string => (typeof v === "number" && !UNITLESS.has(name) && !name.startsWith("--") ? `${v}px` : String(v));

/** Answers questions about the CSS of one render tree. */
export class Cascade {
  /** Whether nothing says there is CSS that wasn't read. */
  readonly complete: boolean;
  /** Whether the source shows CSS for the page, so what no rule sets is the browser's default. */
  readonly known: boolean;
  readonly keyframes = new Map<string, Keyframes>();
  /** All CSS that applies, as text. */
  readonly text: string;
  /** Whether some rule asks for a dark or light window. */
  readonly schemes: boolean;
  /** Whether the page says it can be dark, which changes the browser's own colors. */
  readonly dark: boolean;
  private readonly entries = new Map<string, Entry[]>();
  private readonly inline = new Map<RenderElement, ReadonlyMap<string, readonly string[]> | undefined>();
  private readonly rest = new Map<RuleSelector, Map<RenderElement, Certainty>>();
  private readonly when = new Map<RuleSelector, When>();
  private readonly elsewhere = new Map<RenderElement, boolean>();
  private readonly mentioned = new Map<string, boolean>();
  private readonly chains = new Map<RenderElement, readonly RenderElement[]>();
  private page: readonly [body: RenderElement, html: RenderElement] | undefined;

  constructor(places: readonly Place[], styles: FileStyles) {
    const own: Sheet[] = [];
    let complete = styles.complete;
    for (const { el } of places) {
      if (el.tag !== "html:style") continue;
      const said = el.text !== undefined ? alternatives(current(el.text.value)) : [];
      for (const v of said) {
        const text = v.k === "lit" ? String(v.v ?? "") : cssOf(v);
        if (text === undefined) complete = false;
        else own.push(parseCss(text, undefined, v.k === "obj" ? "style({ ... })" : undefined));
      }
      if (el.text === undefined && (el.open || el.escaped)) complete = false;
    }
    this.complete = complete;
    const sheets = [...styles.sheets, ...own];
    this.known = complete && (sheets.length > 0 || places.some((p) => p.el.tag === "html:html"));
    const layers = [...new Set(sheets.flatMap((s) => s.layers))];
    let order = 0;
    for (const [list, maybe] of [[sheets, false], [styles.maybe, true]] as const) for (const sheet of list) {
      for (const k of sheet.keyframes) this.keyframes.set(k.name, k);
      for (const rule of sheet.rules) {
        const rank = rule.layer === undefined ? layers.length : layers.indexOf(rule.layer);
        for (const selector of rule.selectors) this.when.set(selector, whenOf(selector));
        for (const d of rule.declarations) for (const selector of rule.selectors) {
          const key = `${selector.part}|${d.name}`;
          const list_ = this.entries.get(key) ?? [];
          this.entries.set(key, list_);
          // The layers count the other way round for !important
          list_.push({ rule, selector, value: d.value, important: d.important, rank: d.important ? -rank : rank, order: order++, maybe, when: this.when.get(selector)! });
        }
      }
    }
    for (const list of this.entries.values()) list.sort((a, b) => Number(b.important) - Number(a.important) || b.rank - a.rank || b.selector.weight - a.selector.weight || b.order - a.order);
    this.text = [...sheets, ...styles.maybe].map((s) => s.text).join("\n");
    this.dark = /color-scheme\s*:[^;}]*dark/.test(this.text);
    this.schemes = /prefers-color-scheme/.test(this.text) || (this.dark && this.text.includes("light-dark("));
  }

  /** The elements around one, with the page's own, which a component's source doesn't show. */
  around(place: Place): readonly RenderElement[] {
    const known = this.chains.get(place.el);
    if (known !== undefined) return known;
    const chain = [...place.ancestors];
    if (place.onPage || chain.some((a) => a.tag === "html:body")) for (const e of this.pageOf(place.el)) if (place.el.tag !== e.tag && place.el.tag !== "html:html" && !chain.some((a) => a.tag === e.tag)) chain.push(e);
    this.chains.set(place.el, chain);
    return chain;
  }
  private pageOf(el: RenderElement): readonly [RenderElement, RenderElement] {
    const make = (tag: "html:body" | "html:html"): RenderElement => ({ ...el, tag, attrs: new Map(), open: false, text: undefined, onclick: undefined, children: [], native: [], escaped: false });
    return (this.page ??= [make("html:body"), make("html:html")]);
  }

  /** The values an element's own `style` gives its properties; undefined when the source doesn't show it. */
  private styleOf(el: RenderElement): ReadonlyMap<string, readonly string[]> | undefined {
    if (this.inline.has(el)) return this.inline.get(el);
    const read = (): ReadonlyMap<string, readonly string[]> | undefined => {
      if (el.escaped) return undefined;
      const style = el.attrs.get("style")?.value;
      if (style === undefined) return el.open ? undefined : new Map();
      const found = new Map<string, readonly string[]>();
      const v = current(style);
      if (v.k === "lit") {
        for (const d of readStyleAttribute(typeof v.v === "string" ? v.v : "")) found.set(d.name, [d.value]);
        return found;
      }
      if (v.k !== "obj" || v.open) return undefined;
      for (const [key, p] of v.props) {
        const name = kebab(key);
        const each = alternatives(current(p.value)).map((a) => (a.k === "lit" ? (typeof a.v === "string" || typeof a.v === "number" ? longhands(name, written(name, a.v)) : []) : undefined));
        const names = new Set([...longhands(name, "?"), ...each.flatMap((e) => e ?? [])].map(([n]) => n));
        // Nothing set at times: what CSS says then shows
        for (const n of names) found.set(n, each.map((e) => e?.find(([m]) => m === n)?.[1] ?? ""));
      }
      return found;
    };
    const found = read();
    this.inline.set(el, found);
    return found;
  }

  /** Answers pseudo-classes for the element at the start of `chain` in a state. */
  private pseudo(chain: readonly RenderElement[], state: State): PseudoTest<RenderElement> {
    const test: PseudoTest<RenderElement> = (pseudo, el, around) => {
      const name = /^:[\w-]+/.exec(pseudo)?.[0];
      switch (name) {
        case ":hover": case ":active": return name === ":hover" && state === "hover" && chain.includes(el);
        case ":focus": case ":focus-visible": return state === "focus" && el === chain[0];
        case ":focus-within": return state === "focus" && chain.includes(el);
        case ":target": case ":target-within": case ":visited": case ":popover-open": case ":modal": case ":fullscreen": case ":host": case ":picture-in-picture": return false;
        case ":root": return el.tag === "html:html";
        case ":link": case ":any-link": return el.tag === "html:a" || el.tag === "html:area" ? present(el, "href") : false;
        case ":disabled": return present(el, "disabled");
        case ":enabled": { const off = present(el, "disabled"); return off === undefined ? undefined : !off && OWN_COLOR.has(tagOf(el)); }
        case ":required": return present(el, "required");
        case ":not": case ":is": case ":where": case ":matches": {
          const inner = parseSelector(argumentOf(pseudo) ?? "");
          if (inner === undefined) return undefined;
          const found = matches(el, around, inner, around.some((a) => a.tag === "html:html"), test);
          return name === ":not" ? (found === undefined ? undefined : !found) : found;
        }
        default: return undefined;
      }
    };
    return test;
  }

  private entryMatches(e: Entry, chain: readonly RenderElement[], state: State, window: Window | undefined): Certainty {
    // At rest nothing has the pointer or focus, shown here or not
    if (state === "rest" && e.when === "not at rest") return false;
    const el = chain[0]!;
    const find = (): Certainty => matchesOne(el, chain.slice(1), e.selector.complex, chain[chain.length - 1]!.tag === "html:html", this.pseudo(chain, state));
    let found: Certainty;
    // Without a state in the selector, the answer is the same in each
    if (state === "rest" || e.when === "always") {
      const known = this.rest.get(e.selector) ?? new Map<RenderElement, Certainty>();
      this.rest.set(e.selector, known);
      if (!known.has(el)) known.set(el, find());
      found = known.get(el);
    } else found = find();
    if (found === false || window === undefined) return found;
    if (e.rule.media.length === 0) return e.rule.unsure || e.maybe ? undefined : found;
    return all([found, ...e.rule.media.map((m) => matchesMedia(m, window)), ...(e.rule.unsure || e.maybe ? [undefined] : [])]);
  }

  /** What a property of the element at the start of `chain` is, from its own rules. */
  private find(chain: readonly RenderElement[], name: string, window: Window, state: State, part = ""): Answer {
    const el = chain[0]!;
    const own = part === "" ? this.styleOf(el) : new Map<string, readonly string[]>();
    const entries = this.entries.get(`${part}|${name}`) ?? [];
    const set = (e: Entry): Answer => ({ is: "set", values: [e.value], by: e.rule });
    for (const e of entries) {
      if (!e.important) break;
      const m = this.entryMatches(e, chain, state, window);
      if (m !== false) return m === true ? set(e) : OPEN;
    }
    if (own === undefined) return OPEN;
    const inline = own.get(name);
    if (inline !== undefined && inline.some((v) => v !== "")) return { is: "set", values: inline, by: undefined };
    if (inline !== undefined) return OPEN;
    for (const e of entries) {
      if (e.important) continue;
      const m = this.entryMatches(e, chain, state, window);
      if (m !== false) return m === true ? set(e) : OPEN;
    }
    return this.styledElsewhere(el) ? OPEN : NONE;
  }

  /** Whether an element may be styled by CSS that isn't here: it has a class no stylesheet mentions, or one the source doesn't fix. */
  private styledElsewhere(el: RenderElement): boolean {
    const own = el.attrs.get("class");
    if (own === undefined) return false;
    let known = this.elsewhere.get(el);
    if (known === undefined) {
      const names = classesIn(current(own.value));
      known = names === undefined || names.some((n) => !this.mentions(n));
      this.elsewhere.set(el, known);
    }
    return known;
  }
  private mentions(name: string): boolean {
    let known = this.mentioned.get(name);
    if (known === undefined) this.mentioned.set(name, known = new RegExp(`\\.${name.replace(/[^\w-]/g, "\\\\?\\$&")}(?![\\w-])`).test(this.text));
    return known;
  }

  /** What a property of an element is, with `var()`s filled in. `part`: of its pseudo-element. */
  of(place: Place, name: string, window: Window, state: State = "rest", part = ""): Answer {
    return this.filled([place.el, ...this.around(place)], this.find([place.el, ...this.around(place)], name, window, state, part), window, state);
  }

  /** What a property that is inherited is for an element. */
  inherited(place: Place, name: string, window: Window, state: State = "rest"): Inherited {
    return this.climb([place.el, ...this.around(place)], name, window, state);
  }
  private climb(chain: readonly RenderElement[], name: string, window: Window, state: State): Inherited {
    const whole = chain[chain.length - 1]!.tag === "html:html";
    for (let i = 0; i < chain.length; i++) {
      const a = this.filled(chain.slice(i), this.find(chain.slice(i), name, window, state), window, state);
      if (a.is === "unknown") return { ...a, outside: false };
      if (a.is === "set" && !a.values.every((v) => FROM_PARENT.test(v) || RESET.test(v))) return { ...a, from: chain[i]!, outside: false };
      if (i === 0 && a.is === "none" && name === "color" && OWN_COLOR.has(tagOf(chain[0]!))) return { ...OPEN, outside: false };
      if (i > 0 && a.is === "none" && name === "color" && OWN_COLOR.has(tagOf(chain[i]!))) return { ...OPEN, outside: false };
    }
    if (whole) return { ...NONE, outside: false };
    // What is around the component isn't here, but the page's own rules are
    for (const e of this.pageOf(chain[0]!)) {
      const page = e.tag === "html:body" ? this.page! : [this.page![1]];
      const a = this.filled(page, this.find(page, name, window, "rest"), window, "rest");
      if (a.is !== "none") return { ...a, from: e, outside: true };
    }
    return { ...NONE, outside: true };
  }

  /** Fill in the custom properties of a value. */
  private filled(chain: readonly RenderElement[], a: Answer, window: Window, state: State): Answer {
    if (a.is !== "set" || !a.values.some((v) => /var\(|light-dark\(/.test(v))) return a;
    const fill = (value: string, depth: number): string | undefined => {
      for (let m = /var\(/.exec(value); m !== null; m = /var\(/.exec(value)) {
        if (depth > 8) return undefined;
        let end = m.index + 4;
        for (let open = 1; end < value.length && open > 0; end++) open += value[end] === "(" ? 1 : value[end] === ")" ? -1 : 0;
        const inside = value.slice(m.index + 4, end - 1);
        const comma = inside.indexOf(",");
        const name = (comma === -1 ? inside : inside.slice(0, comma)).trim();
        const found = this.climb(chain, name, window, state);
        const text = found.is === "set" && found.values.length === 1 ? found.values[0]! : found.is === "none" && comma !== -1 && !this.sets(name) ? inside.slice(comma + 1).trim() : undefined;
        const now = text === undefined || text === "" ? undefined : fill(text, depth + 1);
        if (now === undefined) return undefined;
        value = value.slice(0, m.index) + now + value.slice(end);
      }
      return value;
    };
    // light-dark(#333, #eee): the first, unless the page follows a dark window
    const pick = (v: string): string => v.replace(/light-dark\(((?:[^()]|\([^()]*\))*)\)/g, (_, both: string) => parts(both, /,/)[window.dark && this.dark ? 1 : 0] ?? "?");
    const values = a.values.map((v) => pick(fill(v, 0) ?? ""));
    return values.every((v) => v === "") ? OPEN : { ...a, values };
  }
  private sets(name: string): boolean { return this.entries.has(`|${name}`); }

  /** The rules that set one of these properties on an element when their pseudo-classes hold as `holds` says, whatever the window. */
  rulesFor(place: Place, names: readonly string[], holds: (pseudo: string) => Certainty, part = ""): readonly { readonly rule: CssRule; readonly value: string; readonly name: string }[] {
    const [el, ...around] = [place.el, ...this.around(place)];
    const usual = this.pseudo([el!, ...around], "rest");
    const whole = around.some((a) => a.tag === "html:html");
    const test: PseudoTest<RenderElement> = (p, e, a) => {
      const inner = argumentOf(p);
      const now = holds(p);
      if (now !== undefined) return now;
      if (inner !== undefined && /^:(?:is|where|not)\(/.test(p)) {
        const selector = parseSelector(inner);
        const found = selector === undefined ? undefined : matches(e, a, selector, whole, test);
        return p.startsWith(":not") ? (found === undefined ? undefined : !found) : found;
      }
      return usual(p, e, a);
    };
    return names.flatMap((name) => (this.entries.get(`${part}|${name}`) ?? []).filter((e) => matchesOne(el!, around, e.selector.complex, whole, test) !== false).map((e) => ({ rule: e.rule, value: e.value, name })));
  }

  /** Whether an element isn't shown: `true` when it, or one around it, certainly has `display: none` or the like. */
  gone(place: Place, window: Window): Certainty {
    const chain = [place.el, ...this.around(place)];
    const tests = chain.map((_, i): Certainty => {
      const a = this.filled(chain.slice(i), this.find(chain.slice(i), "display", window, "rest"), window, "rest");
      return a.is === "unknown" ? undefined : a.is === "none" ? false : a.values.every((v) => v === "none") ? true : a.values.includes("none") || a.values.includes("") ? undefined : false;
    });
    const seen = this.inherited(place, "visibility", window);
    return anyOf([...tests, seen.is === "unknown" ? undefined : seen.is === "set" && seen.values.every((v) => v === "hidden" || v === "collapse")]);
  }

  /** The colors a property may be; undefined for one that can't be read. */
  colors(a: Answer): readonly (RGBA | undefined)[] { return a.is === "set" ? a.values.map((v) => (v === "" ? undefined : parseColor(v))) : [undefined]; }

  /** The font size of an element in pixels. */
  fontSize(place: Place, window: Window): number | undefined {
    const chain = [place.el, ...this.around(place)];
    const whole = chain[chain.length - 1]!.tag === "html:html";
    const root = (): number | undefined => {
      const a = this.climb([whole ? chain[chain.length - 1]! : this.pageOf(place.el)[1]], "font-size", window, "rest");
      return a.is === "none" ? 16 : a.is === "set" && a.values.length === 1 ? /%$/.test(a.values[0]!) ? Number.parseFloat(a.values[0]!) * 0.16 : FONT_SIZE[a.values[0]!] ?? pixels(a.values[0]!, 16, 16) : undefined;
    };
    const at = (i: number): number | undefined => {
      if (i >= chain.length) return whole && this.known ? 16 : undefined;
      const el = chain[i]!;
      const a = this.filled(chain.slice(i), this.find(chain.slice(i), "font-size", window, "rest"), window, "rest");
      if (a.is === "unknown") return undefined;
      if (a.is === "none" || a.values.every((v) => FROM_PARENT.test(v))) {
        if (["button", "input", "select", "textarea"].includes(tagOf(el))) return 13.333;
        const parent = at(i + 1);
        return parent === undefined ? undefined : parent * (HEADING_SIZE[tagOf(el)] ?? 1);
      }
      const sizes = a.values.map((v) => (FONT_SIZE[v] ?? (/^[\d.]+(?:%|em)$/.test(v) ? ((n) => (n === undefined ? undefined : n * Number.parseFloat(v) / (v.endsWith("%") ? 100 : 1)))(at(i + 1)) : /rem$/.test(v) ? pixels(v, undefined, root()) : pixels(v))));
      return sizes.some((s) => s === undefined) ? undefined : Math.min(...(sizes as number[]));
    };
    return at(0);
  }

  /** Whether an element's text is bold. */
  bold(place: Place, window: Window): Certainty {
    const a = this.inherited(place, "font-weight", window);
    if (a.is === "unknown") return undefined;
    if (a.is === "set") return anyOf(a.values.map((v) => (v === "" || v === "bolder" || v === "lighter" ? undefined : v === "bold" || Number(v) >= 700)));
    return /^(?:h[1-6]|b|strong|th)$/.test(tagOf(place.el)) ? true : a.outside ? undefined : false;
  }

  /**
   * The colors behind an element's content: its background, over those of the
   * elements around it when it lets them through. `from`: the element with the
   * last of them; undefined for the page's own white.
   */
  ground(place: Place, window: Window, state: State = "rest"): { readonly each: readonly (RGBA | undefined)[]; readonly from: RenderElement | undefined; readonly by: CssRule | undefined; readonly outside: boolean } | undefined {
    const chain = [place.el, ...this.around(place)];
    const whole = chain[chain.length - 1]!.tag === "html:html";
    const over: RGBA[] = [];
    const page = whole ? [] : [...this.pageOf(place.el)];
    for (const [i, el] of [...chain, ...page].entries()) {
      const rest = i < chain.length ? chain.slice(i) : page.slice(i - chain.length);
      const ask = (name: string): Answer => this.filled(rest, this.find(rest, name, window, state), window, state);
      for (const [name, harmless] of EFFECTS) {
        const a = ask(name);
        if (a.is === "unknown" || (a.is === "set" && !a.values.every((v) => harmless.test(v)))) return undefined;
      }
      const a = ask("background-color");
      if (a.is === "unknown") return undefined;
      const outside = i >= chain.length;
      if (a.is === "set" && !a.values.every((v) => RESET.test(v))) {
        const each = this.colors(a);
        if (each.length > 1 || each[0] === undefined || each[0][3] === 1) return { each: each.map((c) => (c === undefined ? undefined : over.reduceRight((under, top) => blend(top, under), c))), from: el, by: a.by, outside };
        if (each[0][3] > 0) over.push(each[0]);
      } else if (!el.tag.startsWith("html:") || !SEE_THROUGH.has(tagOf(el))) return undefined;
      // Out of its place, something else may be behind it
      const position = ask("position");
      if (position.is === "unknown" || (position.is === "set" && !position.values.every((p) => p === "static" || p === "relative"))) return undefined;
    }
    if (!this.known || window.dark || this.dark) return undefined;
    const white: RGBA = [255, 255, 255, 1];
    return { each: [over.reduceRight((under, top) => blend(top, under), white)], from: undefined, by: undefined, outside: !whole };
  }
}

/** The classes in a `class` value; undefined when the source doesn't fix them. */
function classesIn(v: Value): readonly string[] | undefined {
  const lists = (values: readonly Value[]): readonly string[] | undefined => {
    const each = values.map((x) => classesIn(current(x)));
    return each.some((e) => e === undefined) ? undefined : each.flatMap((e) => e!);
  };
  switch (v.k) {
    case "lit": return typeof v.v === "string" ? v.v.split(/\s+/).filter((n) => n !== "") : [];
    case "one": return lists(v.of);
    case "arr": return lists([v.item]);
    case "obj": return v.open ? undefined : [...v.props.keys()].flatMap((k) => k.split(/\s+/));
    default: return undefined;
  }
}
