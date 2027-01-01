/**
 * The classes an element was created with, as types: whether code may change
 * them, and which names a signal can give. Zero runtime.
 *
 * - A string, an array and an object are where the element starts: it is
 *   written once, and `classList` and `className` work as in the DOM. Which
 *   classes it has later depends on what ran, which no type can know:
 *   `fia-analyzer` follows it, reports asking for one that it can't have there
 *   or always has (W123), and tells the editor which to suggest.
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

/** The `classList` for a `class` value. */
type ClassListOf<V> = BySignal<V> extends true ? SignalClassList<NamesOf<V>> : ClassList;

/** What `className` reads. */
type TextOf<V> =
  V extends Signal<infer U> ? TextOf<U>
  : V extends string ? V
  : V extends null | undefined ? ""
  : string;

/** What to pass instead of `add("")` or `add("a b")`, which throw in the browser. A pattern, so that editors don't suggest it as a class. */
type OneName = `a class name isn't empty and has no spaces: pass each one by itself${string}`;

/** One class name. */
type OneClass<N extends string> = N extends "" | `${string} ${string}` ? OneName : N;

/** The methods the interfaces below replace. */
type ClassMethods = "contains" | "add" | "remove" | "toggle" | "replace";

/**
 * The `classList` of an element whose classes code may change: it takes any
 * class name. Which ones the element has by then no type can follow, so none
 * are suggested here: the VS Code extension works them out (`classNamesAt()`
 * of `fia/analyzer`).
 *
 * @example
 * ```ts
 * div({ class: "card" }, (card) => {
 *   card.classList.add("open");
 *   card.classList.contains("open"); // true
 * });
 * ```
 */
export interface ClassList extends Omit<DOMTokenList, ClassMethods> {
  /** Whether the element has a class now. */
  contains<const N extends string>(token: N extends "" ? string : OneClass<N>): boolean;
  /** Add classes, each by itself: `add("card", "open")`. One that is there already stays. */
  add<const N extends string>(...tokens: OneClass<N>[]): void;
  /** Remove classes, each by itself. One that isn't there is no mistake. */
  remove<const N extends string>(...tokens: OneClass<N>[]): void;
  /** Add a class that isn't there, or remove it if it is. Gives whether it is there now. */
  toggle<const N extends string>(token: OneClass<N>, force?: boolean): boolean;
  /** Put one class in the place of another. Gives whether the first was there. */
  replace<const N extends string, const M extends string>(token: OneClass<N>, newToken: OneClass<M>): boolean;
}

/** What the names to add and remove are when a signal decides them: text that says what to do instead. */
type SignalsOwn = `a signal decides these classes: change the signal${string}`;

/** The `classList` of an element whose classes a signal decides: `Names` are the ones it can give. */
export interface SignalClassList<Names extends string> extends Omit<DOMTokenList, ClassMethods> {
  /** Whether the element has a class now. Only the ones the signal can give can be asked for. */
  contains(token: Names): boolean;
  /** Change the signal instead: it writes over what is added by hand. */
  add(...tokens: SignalsOwn[]): void;
  /** Change the signal instead: it writes over what is removed by hand. */
  remove(...tokens: SignalsOwn[]): void;
  /** Change the signal instead: it writes over what is changed by hand. */
  toggle(token: SignalsOwn, force?: boolean): boolean;
  /** Change the signal instead: it writes over what is changed by hand. */
  replace(token: SignalsOwn, newToken: SignalsOwn): boolean;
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
  : BySignal<ClassValue<P>> extends true
    ? string extends NamesOf<ClassValue<P>>
      ? El
      : Omit<El, "classList" | "className"> & { readonly className: TextOf<ClassValue<P>>; readonly classList: ClassListOf<ClassValue<P>> }
    : Omit<El, "classList"> & { readonly classList: ClassListOf<ClassValue<P>> };

/** The same for an SVG element, whose `className` is an animated string that keeps its DOM type. */
export type SVGWithClasses<El, P> = [ClassValue<P>] extends [never]
  ? El
  : [BySignal<ClassValue<P>>, string] extends [true, NamesOf<ClassValue<P>>]
    ? El
    : Omit<El, "classList"> & { readonly classList: ClassListOf<ClassValue<P>> };
