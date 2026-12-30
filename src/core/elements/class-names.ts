/**
 * The classes an element was created with, as types: which names its
 * `classList` suggests, and whether code may change them. Zero runtime.
 *
 * - A string, an array and an object are where the element starts: it is
 *   written once, and `classList` and `className` work as in the DOM. The
 *   names it was created with are suggested. `fia-analyzer` reports asking for
 *   one that nothing in the project gives it (W123), which no type can know.
 * - What a signal decides is the signal's: the next change would overwrite
 *   what `classList.add()` did, so that is an error, and only the names the
 *   signal can give can be asked for.
 * - A template keeps its pattern (`` `item-${i}` `` holds `item-1`, `item-2`, …)
 *   in a string, an array and a signal. TypeScript widens a computed key of an
 *   object to `string`, and then every name passes.
 */

import type { Signal } from "../reactivity/reactivity";

/** The names in a class string. Text known only at run time could hold any. */
type Words<S> = S extends string
  ? string extends S ? string
    : S extends `${infer Head} ${infer Rest}` ? Exclude<Head, ""> | Words<Rest>
    : Exclude<S, "">
  : never;

/** Every name a `class` value can produce. */
type NamesOf<V> =
  V extends Signal<infer U> ? NamesOf<U>
  : V extends string ? Words<V>
  : V extends readonly (infer Item)[] ? Words<Item>
  : V extends object ? Words<keyof V>
  : never;

type HasSignal<V> = true extends { [K in keyof V]: V[K] extends Signal<unknown> ? true : false }[keyof V] ? true : false;

/** Whether a signal writes the classes: again at each change, over what code did by hand. */
type BySignal<V> = true extends (
  V extends Signal<unknown> ? true
  : V extends string | readonly unknown[] ? false
  : V extends object ? HasSignal<V>
  : false
) ? true : false;

/** What the names to add and remove are when a signal decides them: text that says what to do instead. */
type SignalsOwn = `a signal decides these classes: change the signal${string}`;

/** Any name, with `Names` suggested. */
type Suggest<Names extends string> = Names | (string & {});

/** The `classList` for a `class` value whose names are known. */
type ClassListOf<V> = BySignal<V> extends true
  ? ClassList<NamesOf<V>, SignalsOwn>
  : ClassList<Suggest<NamesOf<V>>, Suggest<NamesOf<V>>>;

/** What `className` reads. */
type TextOf<V> =
  V extends Signal<infer U> ? TextOf<U>
  : V extends string ? V
  : V extends null | undefined ? ""
  : string;

/**
 * An element's `classList`, for the classes it was created with.
 *
 * `Names` are the ones to ask for, and `Switchable` the ones to add and remove
 * by hand: any, with the element's own suggested. When a signal decides the
 * classes, `Names` are only those it can give, and there are none to switch.
 *
 * @example
 * ```ts
 * div({ class: "card" }, (card) => {
 *   card.classList.add("open");
 *   card.classList.contains("open"); // true
 * });
 * ```
 */
export interface ClassList<Names extends string, Switchable extends string>
  extends Omit<DOMTokenList, "contains" | "add" | "remove" | "toggle" | "replace"> {
  /** Whether the element has a class now. */
  contains(token: Names): boolean;
  /** Add classes. When a signal decides the element's classes, change the signal instead. */
  add(...tokens: Switchable[]): void;
  /** Remove classes. When a signal decides the element's classes, change the signal instead. */
  remove(...tokens: Switchable[]): void;
  /** Add a class that isn't there, or remove it if it is. When a signal decides the element's classes, change the signal instead. */
  toggle(token: Switchable, force?: boolean): boolean;
  /** Put one class in the place of another. When a signal decides the element's classes, change the signal instead. */
  replace(token: Switchable, newToken: Switchable): boolean;
}

/** What the props say about classes, under any of their names; `never` when they say nothing. */
type ClassValue<P> =
  | (P extends { class: infer V } ? V : never)
  | (P extends { className: infer V } ? V : never)
  | (P extends { classList: infer V } ? V : never);

/**
 * The `class` attribute of an element: what a signal of strings can give, or
 * any text, since code may change the classes. An empty one isn't written.
 */
export type ClassText<P> = [ClassValue<P>] extends [never]
  ? unknown
  : { class: BySignal<ClassValue<P>> extends true ? (ClassValue<P> extends infer V ? FixedText<V> : never) : string | null };
type FixedText<V> =
  V extends Signal<infer U> ? FixedText<U>
  : V extends string ? (string extends V ? string | null : V extends "" ? null : V)
  : string | null;

/**
 * The DOM element `El` with the classes that the props `P` give it. Replaced,
 * not intersected: another signature of `contains()` could never reject a name.
 */
export type WithClasses<El, P> = [ClassValue<P>] extends [never]
  ? El
  : string extends NamesOf<ClassValue<P>>
    ? El
    : BySignal<ClassValue<P>> extends true
      ? Omit<El, "classList" | "className"> & { readonly className: TextOf<ClassValue<P>>; readonly classList: ClassListOf<ClassValue<P>> }
      : Omit<El, "classList"> & { readonly classList: ClassListOf<ClassValue<P>> };

/** The same for an SVG element, whose `className` is an animated string that keeps its DOM type. */
export type SVGWithClasses<El, P> = [ClassValue<P>] extends [never]
  ? El
  : string extends NamesOf<ClassValue<P>>
    ? El
    : Omit<El, "classList"> & { readonly classList: ClassListOf<ClassValue<P>> };
