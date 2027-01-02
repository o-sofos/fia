/**
 * CSS selectors against the render tree: whether an element a component
 * renders matches one, as far as the source says.
 */

import { truthy, type Value } from "./render-tree";
// (not from render-tree.ts, which imports this file in turn)
import { ANY_NUMBER, ANY_TEXT } from "./unknown-text";

/** What a selector asks about an element: one the source renders, or one in an HTML file. */
export interface Described {
  readonly tag: string;
  readonly attrs: ReadonlyMap<string, { readonly value: Value }>;
  readonly open: boolean;
  readonly escaped: boolean;
}
/** Whether code changes something of an element after it is created: a class, an id, an attribute. */
export type Changed = (what: "class" | "id" | "attribute", name: string) => boolean;

/** `\31 a` and `\:` in a name, as the characters they stand for. */
const unescaped = (name: string): string => name.replace(/\\(?:([0-9a-f]{1,6})\s?|(.))/gi, (_, hex: string | undefined, char: string) => (hex !== undefined ? String.fromCodePoint(parseInt(hex, 16) || 0xfffd) : char));

const HOLE = new RegExp(`[${ANY_TEXT}${ANY_NUMBER}]`);
/** Whether one text can have both forms; see `form` of a string's {@link Value}. */
export function meet(a: string, b: string): boolean {
  if (!HOLE.test(a) && !HOLE.test(b)) return a === b;
  const seen = new Map<number, boolean>();
  const takes = (hole: string, c: string): boolean => hole === ANY_TEXT || c === ANY_NUMBER || c === ANY_TEXT || /[\d.e+-]/.test(c);
  const go = (i: number, j: number): boolean => {
    if (i === a.length && j === b.length) return true;
    const key = i * (b.length + 1) + j;
    const known = seen.get(key);
    if (known !== undefined) return known;
    const [x, y] = [a[i], b[j]];
    const found = (x !== undefined && HOLE.test(x) && (go(i + 1, j) || (y !== undefined && takes(x, y) && go(i, j + 1)))) ||
      (y !== undefined && HOLE.test(y) && (go(i, j + 1) || (x !== undefined && takes(y, x) && go(i + 1, j)))) ||
      (x !== undefined && x === y && go(i + 1, j + 1));
    seen.set(key, found);
    return found;
  };
  return go(0, 0);
}

export interface AttributeTest { readonly name: string; readonly op: string; readonly value: string | undefined }
export interface Compound {
  readonly tag: string | undefined;
  readonly id: string | undefined;
  readonly classes: readonly string[];
  readonly attributes: readonly AttributeTest[];
  /** Its pseudo-classes and pseudo-elements, as written: a match isn't certain unless a {@link PseudoTest} answers them. */
  readonly pseudos: readonly string[];
}
/** One selector of a list: compounds from right to left, each with the combinator on its left. */
export interface Complex { readonly compounds: readonly { readonly compound: Compound; readonly combinator: string | undefined }[] }

/** A parsed selector list. */
export interface Selector { readonly text: string; readonly list: readonly Complex[] }

/** A name; the space after `\31 ` ends the escape and belongs to it. */
const IDENT = "(?:[\\w-]|[^\\x00-\\x7f]|\\\\[0-9a-fA-F]{1,6}\\s?|\\\\.)+";
const PART = new RegExp(`^(?:(\\*)|(${IDENT})|#(${IDENT})|\\.(${IDENT})|\\[\\s*([\\w:-]+)\\s*(?:([~|^$*]?=)\\s*(?:"([^"]*)"|'([^']*)'|([^\\]\\s]+))\\s*(?:[is]\\s*)?)?\\]|(::?[\\w-]+(?:\\([^()]*(?:\\([^()]*\\)[^()]*)*\\))?))`);

/** Parse a selector, or undefined when it isn't one this reads. */
export function parseSelector(text: string): Selector | undefined {
  const list: Complex[] = [];
  let compounds: { compound: Compound; combinator: string | undefined }[] = [];
  let combinator: string | undefined;
  let rest = text.trim();
  if (rest === "") return undefined;
  while (rest !== "") {
    let tag: string | undefined;
    let id: string | undefined;
    const classes: string[] = [];
    const attributes: AttributeTest[] = [];
    const pseudos: string[] = [];
    let parts = 0;
    for (let m = PART.exec(rest); m !== null; m = PART.exec(rest)) {
      if (m[2] !== undefined) {
        if (parts > 0) return undefined;
        tag = unescaped(m[2]).toLowerCase();
      } else if (m[3] !== undefined) id = unescaped(m[3]);
      else if (m[4] !== undefined) classes.push(unescaped(m[4]));
      else if (m[5] !== undefined) attributes.push({ name: m[5].toLowerCase(), op: m[6] ?? "", value: m[7] ?? m[8] ?? m[9] });
      else if (m[10] !== undefined) pseudos.push(m[10]);
      parts++;
      rest = rest.slice(m[0].length);
    }
    if (parts === 0) return undefined;
    compounds.unshift({ compound: { tag, id, classes, attributes, pseudos }, combinator });
    const next = /^\s*([,>+~]|\s)\s*/.exec(rest);
    if (next === null) {
      if (rest !== "") return undefined;
      break;
    }
    rest = rest.slice(next[0].length);
    if (next[1] === ",") {
      list.push({ compounds });
      compounds = [];
      combinator = undefined;
      if (rest === "") return undefined;
    } else {
      combinator = next[1]!.trim() === "" ? " " : next[1];
      if (rest === "") return undefined;
    }
  }
  list.push({ compounds });
  return { text, list };
}

/** Yes, no, or undefined when the source doesn't say. */
export type Certainty = boolean | undefined;
/** Answers a pseudo-class (`:hover`, `:not(.a)`) for an element; `around` are the elements around it. */
export type PseudoTest<E extends Described> = (pseudo: string, el: E, around: readonly E[]) => Certainty;
export const all = (tests: readonly Certainty[]): Certainty => (tests.includes(false) ? false : tests.includes(undefined) ? undefined : true);
export const anyOf = (tests: readonly Certainty[]): Certainty => (tests.includes(true) ? true : tests.includes(undefined) ? undefined : false);

/** Any text that may hold a space, and so more than one name. */
export const LOOSE = new RegExp(`(?<![-_:])${ANY_TEXT}(?![-_:])`);
/** Whether two texts, or forms of one, are the same: undefined when they may be. */
const same = (a: string, b: string): Certainty => (a === b && !HOLE.test(a) ? true : meet(a, b) ? undefined : false);
const certainly = anyOf;

/** The value of a signal, or the value itself. */
export function current(v: Value): Value { return v.k === "sig" ? v.of : v; }

function hasClass(v: Value, name: string): Certainty {
  const value = current(v);
  switch (value.k) {
    case "lit": return typeof value.v === "string" && certainly(value.v.split(/\s+/).map((word) => same(word, name)));
    // class: `item-${id}`: text after a - is part of the name; in `card${extra}` it may be " wide"
    case "str": return value.form === undefined ? undefined : certainly(value.form.split(/\s+/).map((word) => (LOOSE.test(word) ? undefined : same(word, name))));
    case "one": {
      const each = value.of.map((a) => hasClass(a, name));
      return each.every((x) => x === true) ? true : each.every((x) => x === false) ? false : undefined;
    }
    case "bool": return false;
    // class: ["card", wide && "wide"]: which items there are isn't tracked
    case "arr": return hasClass(value.item, name) === false ? false : undefined;
    // class: { active: isActive }
    case "obj": {
      for (const [key, p] of value.props) {
        const named = certainly(key.split(/\s+/).map((word) => same(word, name)));
        if (named === false) continue;
        return named === true ? truthy(current(p.value)) : undefined;
      }
      return value.open ? undefined : false;
    }
    default: return undefined;
  }
}

/** Attributes whose `true` and `false` Fia writes out. */
const SPELLED = /^(?:aria-.*|draggable|spellcheck)$/;

function matchesAttribute(v: Value, test: AttributeTest): Certainty {
  const value = current(v);
  if (value.k === "one") {
    const each = value.of.map((a) => matchesAttribute(a, test));
    return each.every((x) => x === true) ? true : each.every((x) => x === false) ? false : undefined;
  }
  if (value.k !== "lit" && test.op === "") return value.k === "str" || value.k === "num" ? true : undefined;
  if (value.k !== "lit" && (value.k !== "str" || value.form === undefined)) return undefined;
  const spelled = SPELLED.test(test.name);
  if (value.k === "lit" && (value.v === undefined || value.v === null || (value.v === false && !spelled))) return false;
  if (test.op === "") return true;
  const actual = value.k === "str" ? value.form! : value.v === true && !spelled ? "" : String(value.v);
  const wanted = test.value ?? "";
  if (HOLE.test(actual) || HOLE.test(wanted)) {
    const fits = (form: string): Certainty => (meet(actual, form) ? undefined : false);
    switch (test.op) {
      case "=": return same(actual, wanted);
      case "^=": return fits(wanted + ANY_TEXT);
      case "$=": return fits(ANY_TEXT + wanted);
      case "*=": return fits(ANY_TEXT + wanted + ANY_TEXT);
      case "|=": return fits(wanted) === undefined ? undefined : fits(`${wanted}-${ANY_TEXT}`);
      default: return undefined;
    }
  }
  switch (test.op) {
    case "=": return actual === wanted;
    case "^=": return wanted !== "" && actual.startsWith(wanted);
    case "$=": return wanted !== "" && actual.endsWith(wanted);
    case "*=": return wanted !== "" && actual.includes(wanted);
    case "~=": return actual.split(/\s+/).includes(wanted);
    case "|=": return actual === wanted || actual.startsWith(`${wanted}-`);
    default: return undefined;
  }
}

function matchesCompound<E extends Described>(el: E, c: Compound, around: readonly E[], pseudo: PseudoTest<E> | undefined, changed: Changed | undefined): Certainty {
  // `changed` knows what all code changes, so it doesn't matter who has the element
  const escaped = changed === undefined && el.escaped;
  const missing: Certainty = el.open || escaped ? undefined : false;
  // SVG props write their attributes in several ways: strokeWidth, viewBox
  const spellings = el.tag.startsWith("svg:") && c.attributes.some((a) => /-/.test(a.name) && !/^(?:aria|data)-/.test(a.name));
  if (spellings) return undefined;
  const attr = (name: string, test: (v: Value) => Certainty): Certainty => {
    const p = el.attrs.get(name);
    return p === undefined ? missing : escaped ? undefined : test(p.value);
  };
  const tests: Certainty[] = [];
  /** What code changes later isn't as it was created. */
  const later = (now: Certainty, what: Parameters<Changed>[0], name: string): Certainty => (now !== undefined && changed?.(what, name) === true ? undefined : now);
  if (c.tag !== undefined) tests.push(same(el.tag.slice(el.tag.indexOf(":") + 1).toLowerCase(), c.tag));
  const { id } = c;
  if (id !== undefined) tests.push(later(attr("id", (v) => matchesAttribute(v, { name: "id", op: "=", value: id })), "id", id));
  for (const name of c.classes) tests.push(later(attr("class", (v) => hasClass(v, name)), "class", name));
  for (const test of c.attributes) tests.push(later(attr(test.name, (v) => matchesAttribute(v, test)), "attribute", test.name));
  for (const p of c.pseudos) tests.push(pseudo?.(p, el, around));
  return all(tests);
}

/**
 * Whether `el` matches a selector. `ancestors` are the elements around it,
 * nearest first; `whole` says whether nothing is outside the last of them.
 * What `changed` says code changes later is never certain.
 */
export function matches<E extends Described>(el: E, ancestors: readonly E[], selector: Selector, whole: boolean, pseudo?: PseudoTest<E>, changed?: Changed): Certainty {
  return anyOf(selector.list.map((one) => matchesOne(el, ancestors, one, whole, pseudo, changed)));
}

/** Whether `el` matches one selector of a list. */
export function matchesOne<E extends Described>(el: E, ancestors: readonly E[], { compounds }: Complex, whole: boolean, pseudo?: PseudoTest<E>, changed?: Changed): Certainty {
  const own = matchesCompound(el, compounds[0]!.compound, ancestors, pseudo, changed);
  if (own === false || compounds.length === 1) return own;
  // The rest is about the elements around it: any of them may be the one it means
  const around = (i: number, from: number): Certainty => {
    if (i === compounds.length) return true;
    const { combinator } = compounds[i - 1]!;
    if (combinator === "+" || combinator === "~") return undefined;
    const reachable = combinator === ">" ? ancestors.slice(from, from + 1) : ancestors.slice(from);
    const found = anyOf(reachable.map((a, n) => all([matchesCompound(a, compounds[i]!.compound, ancestors.slice(from + n + 1), pseudo, changed), around(i + 1, from + n + 1)])));
    return found === false && !whole && !(combinator === ">" && reachable.length > 0) ? undefined : found;
  };
  return all([own, around(1, 0)]);
}

/** Whether `el.closest(selector)` finds something. */
export function closest(el: Described, ancestors: readonly Described[], selector: Selector, whole: boolean): Certainty {
  const found = anyOf([el, ...ancestors].map((e, i) => matches(e, ancestors.slice(i), selector, whole)));
  return found === false && !whole ? undefined : found;
}

/** Whether a selector could mean the page itself, which `mount()` renders into. */
export function mayMeanPage(selector: Selector): boolean {
  return selector.list.some(({ compounds }) => {
    const { tag, id, classes, attributes } = compounds[0]!.compound;
    return id !== undefined || tag === "html" || tag === "body" || tag === "main" || (tag === undefined && classes.length === 0 && attributes.length === 0);
  });
}
