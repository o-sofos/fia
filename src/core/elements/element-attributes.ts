/**
 * The attributes an element was created with, as types: what `getAttribute()`
 * and `dataset` read, and what `setAttribute()` may not contradict. They follow
 * how `assignProp` (elements.ts) and `applySVGProps` (svg.ts) write props.
 * Zero runtime.
 */

import type { Signal } from "../reactivity/reactivity";

/** Props that differ from their attribute by more than case. */
interface RenamedProps {
  htmlFor: "for";
  httpEquiv: "http-equiv";
  acceptCharset: "accept-charset";
}

/**
 * Props that don't become an attribute with the text given: handlers, those
 * set as DOM properties, styles (serialized), classes (see class-names.ts)
 * and `open`, which people change.
 */
type NotAttributes =
  | `on${string}` | "style" | "class" | "className" | "classList" | "open"
  | "value" | "checked" | "selected" | "muted" | "currentTime" | "volume" | "indeterminate"
  | "defaultValue" | "defaultChecked" | "textContent" | "innerText";

/** The name of an HTML prop's attribute: `tabIndex` → `tabindex`, `ariaLabel` → `aria-label`. */
type AttributeName<K> =
  K extends NotAttributes ? never
  : K extends keyof RenamedProps ? RenamedProps[K]
  : K extends `aria-${string}` | `data-${string}` ? K
  : K extends `aria${infer Rest}` ? `aria-${Lowercase<Rest>}`
  : K extends string ? Lowercase<K>
  : never;

/** Attributes that spell out a boolean; on every other one, `true` is `""` and `false` is no attribute. */
type SpelledBoolean = `aria-${string}` | "draggable" | "spellcheck";

/** The text of an attribute; `null` when there is none. */
export type AttributeText<Name, V> =
  V extends Signal<infer U> ? AttributeText<Name, U>
  // The browser takes it off when a search finds the element
  : V extends "until-found" ? string | null
  : V extends string ? V
  : V extends number ? `${V}`
  : V extends boolean ? (Name extends SpelledBoolean ? `${V}` : V extends true ? "" : null)
  : null;

/**
 * The attributes the props P give the element El, by name. `Kept` has the
 * properties that keep what the props gave them: writing any other one
 * (`img.src = "/b.png"`) writes its attribute too, which may then be anything.
 */
export type AttributesOf<P, El, Kept> = {
  [K in keyof P as AttributeName<K>]: K extends Exclude<keyof El, keyof Kept> ? string | null : AttributeText<AttributeName<K>, P[K]>;
};

/** `null` in an attribute's type, or any text, means it may also be taken off. */
type Removable<A, N> = N extends keyof A ? (null extends A[N] ? N : string extends A[N] ? N : never) : N;

/** The methods {@link TypedAttributes} replaces. */
export type AttributeMethods = "getAttribute" | "setAttribute" | "removeAttribute" | "toggleAttribute";

/**
 * An element's attribute methods, for the attributes `A` its props gave it.
 * Attributes the props don't mention work as in the DOM.
 */
export interface TypedAttributes<A> {
  /** The text of an attribute the element was created with. */
  getAttribute<N extends keyof A & string>(qualifiedName: N): A[N];
  /** The text of any other attribute, or `null` when the element doesn't have it. */
  getAttribute(qualifiedName: string): string | null;
  /** Set an attribute. One the props gave takes only what they said it can be: to change it, pass a signal as the prop. */
  setAttribute<const N extends string>(qualifiedName: N, value: N extends keyof A ? A[N] & string : string): void;
  /** Take an attribute off. One the props gave stays: to take it off, pass a signal that turns `null`. */
  removeAttribute<const N extends string>(qualifiedName: Removable<A, N>): void;
  /** Add an attribute without a value, or take it off. One the props gave stays as they said. */
  toggleAttribute<const N extends string>(qualifiedName: Removable<A, N>, force?: boolean): boolean;
}

/** `row-id` → `rowId`, as `dataset` names it: a dash before anything but a lowercase letter stays. */
type DataKey<S extends string> = S extends `${infer Head}-${infer Rest}`
  ? Capitalize<Rest> extends Rest ? `${Head}-${DataKey<Rest>}` : `${Head}${Capitalize<DataKey<Rest>>}`
  : S;

/** What the `data-*` props P hold, as `dataset` reads it. */
export type DatasetOf<P> = [Extract<keyof P, `data-${string}`>] extends [never]
  ? unknown
  : { readonly dataset: { [K in keyof P as K extends `data-${infer Name}` ? DataKey<Name> : never]: OrUndefined<AttributeText<K, P[K]>> } };

/** `dataset` has `undefined` where `getAttribute` has `null`. */
type OrUndefined<T> = T extends null ? undefined : T;
