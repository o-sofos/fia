import type { Signal } from "../reactivity/reactivity";
import type { AssignableString } from "./elements";
import type { ClassText, WithClasses } from "./class-names";
import type { AttributeMethods, AttributeText, AttributesOf, DatasetOf, Stays, TypedAttributes } from "./element-attributes";

/**
 * The element type a factory returns: the real DOM element, narrowed by the
 * props it was created with.
 *
 * Soundness rules (each one is pinned by elements.types.test.ts):
 * - It is always assignable wherever its plain element is expected (`mount`,
 *   `appendChild`, `HTMLCanvasElement` variables, DOM APIs).
 * - A value given as a prop is where its property starts: code may write
 *   another (`el.title = "Saved"`), so it has its DOM type. Only the `id` and
 *   what a signal decides narrow the property ({@link Stays}).
 * - Those narrow it only when they describe what the DOM really holds: the key
 *   exists on the element, it is not an event handler, and its unwrapped value
 *   fits the DOM property type. An input's `min` stays `string` for a signal
 *   of numbers, because the DOM returns `"1"`. Attribute-only keys such as
 *   `aria-*` do not become properties, and an `ariaBusy` signal of booleans
 *   reads `"true"` or `"false"`, as the DOM has it.
 * - It has no member that is `any`, for any tag: see known-members.types.test.ts.
 * - What people or the browser change isn't narrowed ({@link Changing}): an
 *   input's `value`, whether a `<details>` is `open`, an `href` that reads back
 *   as an absolute URL.
 * - Classes narrow `className` and `classList`: see class-names.ts.
 * - Attributes and `dataset` read what the props wrote: see element-attributes.ts.
 * - `style` narrows only CSS properties given as strings, which the browser
 *   echoes back. Numbers are serialized (`360` → `"360px"`) and custom
 *   properties (`--x`) are not properties of `element.style`, so neither narrows.
 *   Narrowed style properties stay writable with any string.
 */
export type SmartElement<K extends keyof HTMLElementTagNameMap, P> = Omit<WithClasses<KnownElements[K], P>, AttributeMethods> &
  TypedAttributes<AttributesOf<P, KnownElements[K], NarrowedProps<KnownElements[K], P, K>> & ClassText<P>> &
  DatasetOf<P> &
  NarrowedProps<KnownElements[K], P, K> &
  StyleNarrowing<P>;

/**
 * The elements by tag, with only the members they are known to have. The DOM's
 * type for a form also gives any name an `any`, for the controls in it: `Omit`
 * would make every member that, and a misspelled one would compile.
 */
interface KnownElements extends Omit<HTMLElementTagNameMap, "form"> {
  form: { [M in keyof HTMLFormElement as string extends M ? never : M]: HTMLFormElement[M] };
}

/** The value a prop holds once a Signal is read. */
type Unwrap<V> = V extends Signal<infer U> ? U : V;

/** Text the children add to, and URLs that read back resolved against the page's. */
type Rewritten =
  | "textContent" | "innerText"
  | "href" | "src" | "action" | "formAction" | "cite" | "data" | "poster"
  // What the image or canvas measures now, and `class` under its other names
  | "width" | "height" | "className" | "classList";

/** State that people or the browser change, by tag. */
interface TagState {
  input: "value" | "checked" | "indeterminate";
  textarea: "value";
  select: "value";
  option: "selected";
  details: "open";
  dialog: "open";
  audio: "muted" | "volume" | "currentTime";
  video: "muted" | "volume" | "currentTime";
}

/** The properties that don't keep the value they were created with. */
type Changing<Tag> = Rewritten | (Tag extends keyof TagState ? TagState[Tag] : never);

/**
 * Values the DOM doesn't keep: `""` is short for one it spells out
 * (`crossOrigin: ""` reads `"anonymous"`), and `hidden: "until-found"` ends
 * when a search finds the element.
 */
type Replaced<K, V> = K extends "crossOrigin" | "preload" ? ("" extends V ? true : false)
  : K extends "hidden" ? ("until-found" extends V ? true : false)
  : false;

/** What a prop's property reads: an ARIA one gives its attribute's text, `"false"` for `ariaBusy: false`. */
type ReadsAs<K, V> = K extends `aria${string}` ? AttributeText<"aria-", V> : V;

/** A prop that stays narrows its DOM property only if the key exists there and the value fits it. */
type NarrowsProperty<El, K, V> = K extends "style"
  ? false
  : K extends keyof El
    ? [V] extends [(...args: never[]) => unknown]
      ? false
      : Replaced<K, V> extends true
        ? false
        : [V] extends [El[K]]
          ? true
          : false
    : false;

export type NarrowedProps<El, P, Tag = never> = {
  -readonly [K in keyof P as Stays<K, P[K]> extends false ? never : K extends Changing<Tag> ? never : NarrowsProperty<El, K, ReadsAs<K, Unwrap<P[K]>>> extends true ? K : never]: ReadsAs<K, Unwrap<P[K]>>;
};

/**
 * Style properties keep their literal for hover/autocomplete, but remain
 * assignable with any string. The branded string stops TypeScript from
 * collapsing the union to `string`.
 */
export type NarrowedStyle<S> = {
  -readonly [K in keyof S]: S[K] | AssignableString;
};

/** CSS properties given as strings, the only ones the DOM reads back unchanged. */
type StringStyleEntries<S> = {
  [K in keyof S & keyof CSSStyleDeclaration as Unwrap<S[K]> extends string ? K : never]: Unwrap<S[K]>;
};

type StyleNarrowing<P> = P extends { style: infer S }
  ? S extends object
    ? { style: CSSStyleDeclaration & NarrowedStyle<StringStyleEntries<S>> }
    : unknown
  : unknown;
