/**
 * Reads CSS: the rules of a stylesheet with their selectors and conditions,
 * its keyframes and imports, and what a media query says about a window.
 *
 * It reads what the rules about how a page looks need, and says when it can't
 * tell (`@supports`, `@container`) instead of guessing.
 */

import { parseColor } from "../a11y/color";
import { all, anyOf, parseSelector, type Certainty, type Complex, type Compound } from "./selectors";

/** A declaration, with shorthands taken apart: `margin: 0 4px` is four of them. */
export interface Declaration { readonly name: string; readonly value: string; readonly important: boolean }

/** One selector of a rule. */
export interface RuleSelector {
  readonly complex: Complex;
  /** Its specificity, as one number that compares. */
  readonly weight: number;
  /** The pseudo-element it styles, without colons; `""` for the element itself. */
  readonly part: string;
}

/** A style rule. */
export interface CssRule {
  /** Its selector as written, with the ones around a nested rule. */
  readonly selector: string;
  readonly selectors: readonly RuleSelector[];
  readonly declarations: readonly Declaration[];
  /** The media queries around it; all must match. */
  readonly media: readonly string[];
  /** Whether it has a condition that isn't read (`@supports`, `@container`), or a selector that isn't. */
  readonly unsure: boolean;
  /** Its cascade layer; undefined outside layers. */
  readonly layer: string | undefined;
  /** Where it is, for messages: `style.css, line 12`, or `style()`. */
  readonly where: string;
}

/** A `@keyframes` rule. */
export interface Keyframes {
  readonly name: string;
  readonly steps: readonly { readonly at: readonly number[]; readonly declarations: readonly Declaration[] }[];
}

/** A stylesheet. */
export interface Sheet {
  readonly rules: readonly CssRule[];
  readonly keyframes: readonly Keyframes[];
  /** The stylesheets it imports, as written. */
  readonly imports: readonly string[];
  /** The names of its layers, in order. */
  readonly layers: readonly string[];
  /** Its text without comments. */
  readonly text: string;
  /** Its text as it was read. */
  readonly source: string;
}

// =============================================================================
// Values
// =============================================================================

/** A value's parts at the top level: `0 calc(1px + 2px)` has two. */
export function parts(value: string, separator = /\s/): string[] {
  const found: string[] = [];
  let depth = 0;
  let part = "";
  let quote = "";
  for (const c of value) {
    if (quote !== "") { if (c === quote) quote = ""; }
    else if (c === '"' || c === "'") quote = c;
    else if (c === "(") depth++;
    else if (c === ")") depth--;
    if (depth === 0 && quote === "" && separator.test(c)) {
      if (part !== "") found.push(part);
      part = "";
    } else part += c;
  }
  if (part.trim() !== "") found.push(part);
  return found.map((p) => p.trim());
}

const SIDES = ["top", "right", "bottom", "left"] as const;
/** Properties with the same meaning in a page written left to right, top to bottom. */
const PHYSICAL: Readonly<Record<string, string>> = {
  "inline-size": "width", "block-size": "height", "min-inline-size": "min-width", "max-inline-size": "max-width", "min-block-size": "min-height", "max-block-size": "max-height",
  "margin-inline-start": "margin-left", "margin-inline-end": "margin-right", "margin-block-start": "margin-top", "margin-block-end": "margin-bottom",
  "padding-inline-start": "padding-left", "padding-inline-end": "padding-right", "padding-block-start": "padding-top", "padding-block-end": "padding-bottom",
  "inset-inline-start": "left", "inset-inline-end": "right", "inset-block-start": "top", "inset-block-end": "bottom",
  "overflow-block": "overflow-y", "overflow-inline": "overflow-x", "grid-gap": "gap", "word-wrap": "overflow-wrap",
};
const LINE_STYLE = /^(?:none|hidden|dotted|dashed|solid|double|groove|ridge|inset|outset|auto)$/;
const LINE_WIDTH = /^(?:[\d.]+[a-z]*|thin|medium|thick)$/;
/** What `background` holds besides a color. */
const NOT_A_COLOR = /^(?:none|(?:no-)?repeat(?:-[xy])?|space|round|scroll|fixed|local|center|top|right|bottom|left|cover|contain|auto|(?:border|padding|content)-box|text|-?[\d.]+(?:[a-z]+|%)?|\/)$/;

const four = (values: readonly string[]): readonly [string, string, string, string] => [values[0]!, values[1] ?? values[0]!, values[2] ?? values[0]!, values[3] ?? values[1] ?? values[0]!];

/** A declaration as the longhands the rules ask for; what they don't ask for stays as it is. */
export function longhands(property: string, written: string): readonly (readonly [name: string, value: string])[] {
  const name = property.startsWith("--") ? property : PHYSICAL[property.toLowerCase()] ?? property.toLowerCase();
  const value = written.trim();
  if (name.startsWith("--")) return [[name, value]];
  const list = parts(value);
  const one = list.length === 1;
  switch (name) {
    case "margin": case "padding": return four(list).map((v, i) => [`${name}-${SIDES[i]!}`, v]);
    case "margin-inline": case "padding-inline": case "inset-inline": case "margin-block": case "padding-block": case "inset-block": {
      const [kind, axis] = name.split("-") as [string, string];
      const [a, b] = axis === "inline" ? ["left", "right"] : ["top", "bottom"];
      const prefix = kind === "inset" ? "" : `${kind}-`;
      return [[prefix + a!, list[0]!], [prefix + b!, list[1] ?? list[0]!]];
    }
    case "inset": return four(list).map((v, i) => [SIDES[i]!, v]);
    case "overflow": return [["overflow-x", list[0]!], ["overflow-y", list[1] ?? list[0]!]];
    case "flex-flow": return [["flex-direction", list.find((v) => /^(?:row|column)/.test(v)) ?? (value.includes("var(") ? "?" : "row")]];
    case "flex": return [["flex-shrink", value === "none" ? "0" : list.length > 1 && /^[\d.]+$/.test(list[1]!) ? list[1]! : value.includes("var(") ? "?" : "1"], [name, value]];
    case "gap": return [["row-gap", list[0]!], ["column-gap", list[1] ?? list[0]!]];
    case "text-decoration": case "text-decoration-line": return [["text-decoration-line", value]];
    case "border": case "outline": case "border-top": case "border-right": case "border-bottom": case "border-left": {
      const known = one && value.includes("var(");
      const style = list.find((v) => LINE_STYLE.test(v));
      const width = list.find((v) => LINE_WIDTH.test(v));
      const color = list.find((v) => v !== style && v !== width);
      return [[`${name}-style`, known ? "?" : style ?? "none"], [`${name}-width`, known ? "?" : width ?? "medium"], [`${name}-color`, known ? "?" : color ?? "currentcolor"]];
    }
    case "background": {
      const colors = parts(value, /[\s,]/).filter((v) => !NOT_A_COLOR.test(v) && !/(?:gradient|url|image-set)\(/.test(v));
      const image = /(?:gradient|url|image-set|image)\(/.test(value);
      return [["background-image", image ? "?" : "none"], ["background-color", colors.length === 0 ? "transparent" : colors.length === 1 ? colors[0]! : "?"]];
    }
    case "font": {
      const size = /(?:^|\s)((?:[\d.]+(?:[a-z]+|%)|(?:xx?|xxx)-(?:small|large)|small|medium|large|smaller|larger|(?:calc|clamp|min|max|var)\(.*?\)))(?:\s*\/|\s)/.exec(value)?.[1] ?? "?";
      const weight = /(?:^|\s)(bold|bolder|lighter|[1-9]00)\s/.exec(value)?.[1] ?? "normal";
      return [["font-size", size], ["font-weight", weight]];
    }
    default: return [[name, value]];
  }
}

const UNITS: Readonly<Record<string, number>> = { px: 1, "": 0, pt: 4 / 3, pc: 16, in: 96, cm: 96 / 2.54, mm: 9.6 / 2.54, q: 2.4 / 2.54 };

/** A length in pixels; undefined when it depends on something not given (`%`, `calc()`, the window). */
export function pixels(value: string, em?: number, rem?: number): number | undefined {
  const m = /^(-?(?:\d+\.?\d*|\.\d+))([a-z]*)$/i.exec(value.trim());
  if (m === null) return undefined;
  const n = Number(m[1]);
  const unit = m[2]!.toLowerCase();
  if (unit === "") return n === 0 ? 0 : undefined;
  const by = unit === "em" ? em : unit === "rem" ? rem : UNITS[unit];
  return by === undefined ? undefined : n * by;
}

/** A time in milliseconds. */
export function milliseconds(value: string): number | undefined {
  const m = /^(\d+\.?\d*|\.\d+)(ms|s)$/i.exec(value.trim());
  return m === null ? undefined : Number(m[1]) * (m[2]!.toLowerCase() === "s" ? 1000 : 1);
}

/** Whether a value is a color this reads. */
export const isColor = (value: string): boolean => parseColor(value) !== undefined;

// =============================================================================
// Selectors
// =============================================================================

/** The pseudo-elements CSS 2 wrote with one colon. */
const OLD_PARTS = new Set([":before", ":after", ":first-line", ":first-letter"]);
const isPart = (pseudo: string): boolean => pseudo.startsWith("::") || OLD_PARTS.has(pseudo);

/** What is in the parentheses of a pseudo-class, as selectors. */
export const argumentOf = (pseudo: string): string | undefined => /^:[\w-]+\((.*)\)$/s.exec(pseudo)?.[1];

function weigh({ compounds }: Complex): number {
  let total = 0;
  for (const { compound: c } of compounds) {
    total += (c.id !== undefined ? 1_000_000 : 0) + (c.classes.length + c.attributes.length) * 1000 + (c.tag !== undefined ? 1 : 0);
    for (const p of c.pseudos) {
      const inner = argumentOf(p);
      if (isPart(p)) total += 1;
      else if (p.startsWith(":where(")) continue;
      else if (inner !== undefined && /^:(?:is|not|has|matches)\(/.test(p)) total += Math.max(0, ...(parseSelector(inner)?.list.map(weigh) ?? []));
      else total += 1000;
    }
  }
  return total;
}

/** A selector's rules-side facts; undefined when it isn't one this reads. */
function readSelectors(text: string): readonly RuleSelector[] | undefined {
  const parsed = parseSelector(text);
  return parsed?.list.map((complex) => {
    const subject = complex.compounds[0]!;
    const part = subject.compound.pseudos.filter(isPart).map((p) => p.replace(/^:+/, "")).join(" ");
    if (part === "") return { complex, weight: weigh(complex), part };
    // What it styles is a part of the element the rest of it matches
    const compound: Compound = { ...subject.compound, pseudos: subject.compound.pseudos.filter((p) => !isPart(p)) };
    return { complex: { compounds: [{ ...subject, compound }, ...complex.compounds.slice(1)] }, weight: weigh(complex), part };
  });
}

/** A nested rule's selector, from the one around it. */
function nest(inner: string, outer: string | undefined): string {
  if (outer === undefined) return inner.replaceAll("&", ":root");
  const around = parts(outer, /,/).length > 1 ? `:is(${outer})` : outer;
  return parts(inner, /,/).map((one) => (one.includes("&") ? one.replaceAll("&", around) : `${around} ${one}`)).join(", ");
}

// =============================================================================
// Stylesheets
// =============================================================================

interface Context {
  readonly around: string | undefined;
  readonly media: readonly string[];
  readonly unsure: boolean;
  readonly layer: string | undefined;
  /** Where declarations go: a rule's own. */
  readonly into: Declaration[] | undefined;
}

/** Read a declaration: `color: red !important`. */
function declarationsIn(text: string): readonly Declaration[] {
  const colon = text.indexOf(":");
  if (colon <= 0) return [];
  const name = text.slice(0, colon).trim();
  if (!/^-{0,2}[a-z_][\w-]*$/i.test(name)) return [];
  const raw = text.slice(colon + 1).trim();
  const value = raw.replace(/\s*!\s*important\s*$/i, "");
  return value === "" ? [] : longhands(name, value).map(([n, v]) => ({ name: n, value: v, important: value !== raw }));
}

/** The declarations of a `style` attribute. */
export const readStyleAttribute = (text: string): readonly Declaration[] => parts(text, /;/).flatMap(declarationsIn);

/** Read a stylesheet. `file` is its name, for messages; undefined for a `style()`, which `call` writes. */
export function parseCss(source: string, file?: string, call = "style()"): Sheet {
  // Comments become spaces, so places stay the same
  const text = source.replace(/\/\*[\s\S]*?(?:\*\/|$)/g, (c) => c.replace(/[^\n]/g, " "));
  const rules: (CssRule & { readonly declarations: Declaration[] })[] = [];
  const keyframes: Keyframes[] = [];
  const imports: string[] = [];
  const layers: string[] = [];
  const where = (at: number): string => (file === undefined ? call : `${file}, line ${text.slice(0, at).split("\n").length}`);

  /** The first `;`, `{` or `}` from `i` that isn't in a string or parentheses. */
  const next = (i: number, to: number): number => {
    let quote = "";
    let depth = 0;
    for (; i < to; i++) {
      const c = text[i]!;
      if (c === "\\") i++;
      else if (quote !== "") { if (c === quote) quote = ""; }
      else if (c === '"' || c === "'") quote = c;
      else if (c === "(" || c === "[") depth++;
      else if (c === ")" || c === "]") depth--;
      else if (depth <= 0 && (c === ";" || c === "{" || c === "}")) return i;
    }
    return to;
  };
  /** The `}` of the block that starts after `i`. */
  const close = (i: number, to: number): number => {
    for (let depth = 1; i < to; i++) {
      i = next(i, to);
      if (text[i] === "{") depth++;
      else if (text[i] === "}" && --depth === 0) return i;
    }
    return to;
  };
  const named = (layer: string, around: string | undefined): string => {
    const full = around === undefined ? layer : `${around}.${layer}`;
    if (!layers.includes(full)) layers.push(full);
    return full;
  };
  let nameless = 0;

  const rule = (selector: string, at: number, context: Context): Declaration[] => {
    const selectors = readSelectors(selector);
    const declarations: Declaration[] = [];
    rules.push({ selector: selector.replace(/\s+/g, " "), selectors: selectors ?? [], declarations, media: context.media, unsure: context.unsure, layer: context.layer, where: where(at) });
    return declarations;
  };

  const block = (from: number, to: number, context: Context): void => {
    for (let i = from; i < to;) {
      while (i < to && /[\s;]/.test(text[i]!)) i++;
      if (i >= to) return;
      const end = next(i, to);
      const said = text.slice(i, end).trim();
      if (end >= to || text[end] !== "{") {
        if (/^@import\b/i.test(said)) {
          const name = /^@import\s+(?:url\(\s*)?["']?([^"')\s]+)/i.exec(said)?.[1];
          if (name !== undefined) imports.push(name);
        } else if (/^@layer\b/i.test(said)) for (const l of parts(said.slice(6), /,/)) named(l, context.layer);
        else context.into?.push(...declarationsIn(said));
        i = end + 1;
        continue;
      }
      const inner = end + 1;
      const last = close(inner, to);
      const at = /^@([\w-]+)\s*(.*)$/s.exec(said);
      // What is right inside a condition in a rule is the rule's own
      const go = (more: Partial<Context>): void => {
        const now = { ...context, ...more };
        block(inner, last, now.around !== undefined ? { ...now, into: rule(now.around, i, now) } : now);
      };
      if (at === null) {
        const selector = nest(said, context.around);
        block(inner, last, { ...context, around: selector, into: rule(selector, i, context) });
      } else {
        const query = at[2]!.trim();
        switch (at[1]!.toLowerCase()) {
          case "media": go({ media: [...context.media, query] }); break;
          case "supports": case "container": case "scope": go({ unsure: true }); break;
          case "layer": go({ layer: named(query === "" ? `(${nameless++})` : query, context.layer) }); break;
          case "keyframes": case "-webkit-keyframes": keyframes.push({ name: query.replace(/["']/g, ""), steps: steps(inner, last) }); break;
        }
      }
      i = last + 1;
    }
  };
  const steps = (from: number, to: number): Keyframes["steps"] => {
    const found: { at: number[]; declarations: Declaration[] }[] = [];
    for (let i = from; i < to;) {
      const start = next(i, to);
      if (start >= to) break;
      const last = close(start + 1, to);
      const at = parts(text.slice(i, start).trim(), /,/).map((s) => (s === "from" ? 0 : s === "to" ? 100 : Number.parseFloat(s))).filter((n) => !Number.isNaN(n));
      const declarations: Declaration[] = [];
      block(start + 1, last, { around: undefined, media: [], unsure: false, layer: undefined, into: declarations });
      found.push({ at, declarations });
      i = last + 1;
    }
    return found;
  };

  block(0, text.length, { around: undefined, media: [], unsure: false, layer: undefined, into: undefined });
  return { rules: rules.filter((r) => r.declarations.length > 0), keyframes, imports, layers, text, source };
}

// =============================================================================
// Media queries
// =============================================================================

/** The window a page is looked at in. */
export interface Window { readonly width: number; readonly height: number; readonly dark: boolean }

/** Whether a media query matches a window someone reads the page in, with a mouse and no special settings. */
export function matchesMedia(query: string, window: Window): Certainty {
  return anyOf(parts(query, /,/).map((one) => condition(one.trim().toLowerCase(), window)));
}

function condition(text: string, window: Window): Certainty {
  const not = /^not\s+(.*)$/s.exec(text);
  if (not !== null) { const inner = condition(not[1]!, window); return inner === undefined ? undefined : !inner; }
  const and = text.split(/\s+and\s+(?![^(]*\))/);
  if (and.length > 1) return all(and.map((t) => condition(t.trim(), window)));
  const or = text.split(/\s+or\s+(?![^(]*\))/);
  if (or.length > 1) return anyOf(or.map((t) => condition(t.trim(), window)));
  const type = /^(?:only\s+)?(all|screen|print|speech|\w+)$/.exec(text)?.[1];
  if (type !== undefined) return type === "all" || type === "screen";
  if (!text.startsWith("(") || !text.endsWith(")")) return undefined;
  const inner = text.slice(1, -1).trim();
  if (inner.startsWith("(") || inner.startsWith("not ")) return condition(inner, window);
  const size = (axis: string): number => (axis === "width" ? window.width : window.height);
  const old = /^(?:(min|max)-)?(width|height)\s*:\s*(.+)$/.exec(inner);
  if (old !== null) {
    const than = pixels(old[3]!, 16, 16);
    return than === undefined ? undefined : old[1] === "min" ? size(old[2]!) >= than : old[1] === "max" ? size(old[2]!) <= than : size(old[2]!) === than;
  }
  const range = /^(?:([\d.]+[a-z]*)\s*([<>]=?)\s*)?(width|height)(?:\s*([<>]=?|=)\s*([\d.]+[a-z]*))?$/.exec(inner);
  if (range !== null) {
    const compare = (a: number, op: string, b: number | undefined): Certainty => (b === undefined ? undefined : op === "<" ? a < b : op === "<=" ? a <= b : op === ">" ? a > b : op === ">=" ? a >= b : a === b);
    const FLIP: Readonly<Record<string, string>> = { "<": ">", "<=": ">=", ">": "<", ">=": "<=" };
    const tests: Certainty[] = [];
    if (range[1] !== undefined) tests.push(compare(size(range[3]!), FLIP[range[2]!]!, pixels(range[1], 16, 16)));
    if (range[5] !== undefined) tests.push(compare(size(range[3]!), range[4]!, pixels(range[5], 16, 16)));
    return tests.length === 0 ? true : all(tests);
  }
  const feature = /^([\w-]+)(?:\s*:\s*(.+))?$/.exec(inner);
  switch (feature?.[1]) {
    case "prefers-color-scheme": return (feature[2] === "dark") === window.dark;
    case "prefers-reduced-motion": case "prefers-reduced-transparency": case "prefers-contrast": case "prefers-reduced-data": return feature[2] === "no-preference";
    case "forced-colors": case "inverted-colors": return feature[2] === "none";
    case "hover": case "any-hover": return feature[2] !== "none";
    case "pointer": case "any-pointer": return feature[2] === undefined || feature[2] === "fine";
    case "orientation": return (feature[2] === "landscape") === (window.width >= window.height);
    default: return undefined;
  }
}
