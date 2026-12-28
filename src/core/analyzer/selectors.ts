/**
 * CSS selectors against the render tree: whether an element a component
 * renders matches one, as far as the source says.
 */

import { truthy, type RenderElement, type Value } from "./render-tree";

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

const IDENT = "(?:[\\w-]|[^\\x00-\\x7f]|\\\\.)+";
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
        tag = m[2].toLowerCase();
      } else if (m[3] !== undefined) id = m[3];
      else if (m[4] !== undefined) classes.push(m[4]);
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
export type PseudoTest = (pseudo: string, el: RenderElement, around: readonly RenderElement[]) => Certainty;
export const all = (tests: readonly Certainty[]): Certainty => (tests.includes(false) ? false : tests.includes(undefined) ? undefined : true);
export const anyOf = (tests: readonly Certainty[]): Certainty => (tests.includes(true) ? true : tests.includes(undefined) ? undefined : false);

/** The value of a signal, or the value itself. */
export function current(v: Value): Value { return v.k === "sig" ? v.of : v; }

function hasClass(v: Value, name: string): Certainty {
  const value = current(v);
  switch (value.k) {
    case "lit": return typeof value.v === "string" && value.v.split(/\s+/).includes(name);
    case "one": {
      const each = value.of.map((a) => hasClass(a, name));
      return each.every((x) => x === true) ? true : each.every((x) => x === false) ? false : undefined;
    }
    // class: ["card", wide && "wide"]: which items there are isn't tracked
    case "arr": return hasClass(value.item, name) === false ? false : undefined;
    // class: { active: isActive }
    case "obj": {
      for (const [key, p] of value.props) {
        if (!key.split(/\s+/).includes(name)) continue;
        const on = truthy(current(p.value));
        return on;
      }
      return value.open ? undefined : false;
    }
    default: return undefined;
  }
}

function matchesAttribute(v: Value, test: AttributeTest): Certainty {
  const value = current(v);
  if (value.k === "one") {
    const each = value.of.map((a) => matchesAttribute(a, test));
    return each.every((x) => x === true) ? true : each.every((x) => x === false) ? false : undefined;
  }
  if (value.k !== "lit") return test.op === "" && (value.k === "str" || value.k === "num") ? true : undefined;
  if (value.v === undefined || value.v === null || value.v === false) return false;
  if (test.op === "") return true;
  const actual = value.v === true ? "" : String(value.v);
  const wanted = test.value ?? "";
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

function matchesCompound(el: RenderElement, c: Compound, around: readonly RenderElement[], pseudo: PseudoTest | undefined): Certainty {
  const missing: Certainty = el.open || el.escaped ? undefined : false;
  const attr = (name: string, test: (v: Value) => Certainty): Certainty => {
    const p = el.attrs.get(name);
    return p === undefined ? missing : el.escaped ? undefined : test(p.value);
  };
  const tests: Certainty[] = [];
  if (c.tag !== undefined) tests.push(el.tag.slice(el.tag.indexOf(":") + 1).toLowerCase() === c.tag);
  const { id } = c;
  if (id !== undefined) tests.push(attr("id", (v) => matchesAttribute(v, { name: "id", op: "=", value: id })));
  for (const name of c.classes) tests.push(attr("class", (v) => hasClass(v, name)));
  for (const test of c.attributes) tests.push(attr(test.name, (v) => matchesAttribute(v, test)));
  for (const p of c.pseudos) tests.push(pseudo?.(p, el, around));
  return all(tests);
}

/**
 * Whether `el` matches a selector. `ancestors` are the elements around it,
 * nearest first; `whole` says whether nothing is outside the last of them.
 */
export function matches(el: RenderElement, ancestors: readonly RenderElement[], selector: Selector, whole: boolean, pseudo?: PseudoTest): Certainty {
  return anyOf(selector.list.map((one) => matchesOne(el, ancestors, one, whole, pseudo)));
}

/** Whether `el` matches one selector of a list. */
export function matchesOne(el: RenderElement, ancestors: readonly RenderElement[], { compounds }: Complex, whole: boolean, pseudo?: PseudoTest): Certainty {
  const own = matchesCompound(el, compounds[0]!.compound, ancestors, pseudo);
  if (own === false || compounds.length === 1) return own;
  // The rest is about the elements around it: any of them may be the one it means
  const around = (i: number, from: number): Certainty => {
    if (i === compounds.length) return true;
    const { combinator } = compounds[i - 1]!;
    if (combinator === "+" || combinator === "~") return undefined;
    const reachable = combinator === ">" ? ancestors.slice(from, from + 1) : ancestors.slice(from);
    const found = anyOf(reachable.map((a, n) => all([matchesCompound(a, compounds[i]!.compound, ancestors.slice(from + n + 1), pseudo), around(i + 1, from + n + 1)])));
    return found === false && !whole && !(combinator === ">" && reachable.length > 0) ? undefined : found;
  };
  return all([own, around(1, 0)]);
}

/** Whether `el.closest(selector)` finds something. */
export function closest(el: RenderElement, ancestors: readonly RenderElement[], selector: Selector, whole: boolean): Certainty {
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
