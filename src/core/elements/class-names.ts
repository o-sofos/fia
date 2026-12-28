/**
 * The classes an element was created with, as types: which names
 * `classList.contains()` may ask for, and which may be switched by hand.
 * Zero runtime.
 *
 * - A string is fixed: `class: "card big"` has `card` and `big`, for good.
 * - An array or an object is a set to switch: `class: ["card", "open"]`,
 *   `class: { card: true, open: false }`.
 * - What a signal decides is the signal's: the next change would overwrite
 *   what `classList.add()` did.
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

/** The names that code may add and remove: those of an array or object no signal decides. Otherwise text that says what to do instead. */
type SwitchableOf<V> =
  V extends Signal<unknown> ? BySignal
  : V extends string ? `to switch classes, pass class as an array or an object${string}`
  : V extends readonly (infer Item)[] ? Words<Item>
  : V extends object ? (HasSignal<V> extends true ? BySignal : Words<keyof V>)
  : never;
type BySignal = `a signal decides these classes: change the signal${string}`;

/** What `className` reads. */
type TextOf<V> =
  V extends Signal<infer U> ? TextOf<U>
  : V extends string ? V
  : V extends null | undefined ? ""
  : string;

/**
 * An element's `classList`, for the classes it was created with.
 *
 * `Names` are the ones it can have, so asking for another is an error.
 * `Switchable` are the ones to add and remove by hand: those of an array or an
 * object without signals in it.
 *
 * @example
 * ```ts
 * div({ class: { card: true, open: false } }, (card) => {
 *   card.classList.add("open");
 *   card.classList.contains("card");
 * });
 * ```
 */
export interface ClassList<Names extends string, Switchable extends string>
  extends Omit<DOMTokenList, "contains" | "add" | "remove" | "toggle" | "replace"> {
  /** Whether the element has a class now. Only the classes it was created with can be asked for. */
  contains(token: Names): boolean;
  /** Add classes. Declare them where the element is created: `class: { open: false }`. */
  add(...tokens: Switchable[]): void;
  /** Remove classes. Declare them where the element is created: `class: { open: true }`. */
  remove(...tokens: Switchable[]): void;
  /** Add a class that isn't there, or remove it if it is. Declare it where the element is created: `class: { open: false }`. */
  toggle(token: Switchable, force?: boolean): boolean;
  /** Put one class in the place of another. Declare both where the element is created. */
  replace(token: Switchable, newToken: Switchable): boolean;
}

/** What the props say about classes, under any of their names; `never` when they say nothing. */
type ClassValue<P> =
  | (P extends { class: infer V } ? V : never)
  | (P extends { className: infer V } ? V : never)
  | (P extends { classList: infer V } ? V : never);

/**
 * The `class` attribute of an element whose class is a string, or a signal of
 * strings. An empty one isn't written.
 */
export type ClassText<P> = [ClassValue<P>] extends [never]
  ? unknown
  : { class: ClassValue<P> extends infer V ? FixedText<V> : never };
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
    : Omit<El, "classList" | "className"> & {
      readonly className: TextOf<ClassValue<P>>;
      readonly classList: ClassList<NamesOf<ClassValue<P>>, SwitchableOf<ClassValue<P>>>;
    };

/** The same for an SVG element, whose `className` is an animated string that keeps its DOM type. */
export type SVGWithClasses<El, P> = [ClassValue<P>] extends [never]
  ? El
  : string extends NamesOf<ClassValue<P>>
    ? El
    : Omit<El, "classList"> & { readonly classList: ClassList<NamesOf<ClassValue<P>>, SwitchableOf<ClassValue<P>>> };
