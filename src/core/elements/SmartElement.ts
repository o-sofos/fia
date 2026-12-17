import type { Signal } from "../reactivity/reactivity";
import type { AssignableString } from "./elements";

/**
 * The element type a factory returns: the real DOM element, narrowed by the
 * props it was created with.
 *
 * Soundness rules (each one is pinned by elements.types.test.ts):
 * - It is always an intersection with the DOM type, so a SmartElement is
 *   assignable wherever its plain element is expected (`mount`, `appendChild`,
 *   `HTMLCanvasElement` variables, DOM APIs).
 * - A prop narrows a property only when it describes what the DOM really
 *   holds after creation: the key exists on the element, it is not an event
 *   handler, and its (signal-unwrapped) value fits the DOM property type.
 *   `input({ min: 1 }).min` stays `string`, because the DOM returns `"1"`.
 *   Attribute-only keys such as `class` or `aria-*` do not become properties.
 * - `style` narrows only CSS properties given as strings, which the browser
 *   echoes back. Numbers are serialized (`360` → `"360px"`) and custom
 *   properties (`--x`) are not properties of `element.style`, so neither narrows.
 *   Narrowed style properties stay writable with any string.
 */
export type SmartElement<K extends keyof HTMLElementTagNameMap, P> = HTMLElementTagNameMap[K] &
  NarrowedProps<HTMLElementTagNameMap[K], P> &
  StyleNarrowing<P>;

/** The value a prop holds once a Signal is read. */
type Unwrap<V> = V extends Signal<infer U> ? U : V;

/** A prop narrows its DOM property only if the key exists there and the value fits it. */
type NarrowsProperty<El, K, V> = K extends "style"
  ? false
  : K extends keyof El
    ? [V] extends [(...args: never[]) => unknown]
      ? false
      : [V] extends [El[K]]
        ? true
        : false
    : false;

export type NarrowedProps<El, P> = {
  -readonly [K in keyof P as NarrowsProperty<El, K, Unwrap<P[K]>> extends true ? K : never]: Unwrap<P[K]>;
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
