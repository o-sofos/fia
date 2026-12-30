/**
 * Which `role` and ARIA props each element function takes, from the tables in
 * `a11y/aria-types.ts` (WAI-ARIA 1.2 and ARIA in HTML). Types only.
 */

import type { AnyRole, ElementAria, RoleGroup, SharedAria } from "../a11y/aria-types.ts";
import type { Bindable, Signal } from "../reactivity/reactivity.ts";
import type { AriaAttributes, AriaCamelAttributes } from "./elements/common.ts";

/** A row of ARIA in HTML: a tag, or a tag in one of its forms (`a[href]`, `input[checkbox]`). */
type Row = keyof ElementAria;

/** `ariaLabelledBy` → `aria-labelledby` */
type KebabName<K> = K extends `aria${infer Rest}` ? `aria-${Lowercase<Rest>}` : never;
/** The camelCase name of each ARIA attribute. */
type CamelNames = { [K in keyof AriaCamelAttributes as KebabName<K>]: K };
/** Both spellings of ARIA attributes, as prop names. */
type Props<Names> = Names | CamelNames[Names & keyof CamelNames];

/** The props of some ARIA attributes, with their documentation. */
type AriaPick<Names> = Pick<AriaAttributes, Props<Names> & keyof AriaAttributes>;

/** Every ARIA prop, in both spellings. */
export type AriaPropName = keyof AriaAttributes;

/** The rows of a tag. Most have one. */
export interface AriaRows {
    a: "a" | "a[href]";
    area: "area" | "area[href]";
    select: "select" | "select[list]";
    input: Extract<Row, `input[${string}`>;
}
/** The row or rows a tag can be in; `never` for a tag that takes no ARIA. */
export type RowsOf<K> = K extends keyof AriaRows ? AriaRows[K] : K & Row;

/** The row of an input by its `type`; a text input with a `list` is a combobox. */
export type InputRow<Type> = Type extends "text" | "search" | "tel" | "url" | "email"
    ? `input[${Type}]` | "input[list]"
    : `input[${Type & string}]` & Row;

/**
 * Whether a row takes ARIA attributes: `"no"`, only `aria-hidden`, or `"yes"`.
 * Asked this way round because `never` (nothing but the shared ones) extends everything.
 */
type Takes<R extends Row> = [false] extends [ElementAria[R]["aria"]] ? "no" : ["hidden"] extends [ElementAria[R]["aria"]] ? "hidden" : "yes";

/** The ARIA attributes the elements in a row take without a role. */
type NativeNames<R extends Row> = R extends unknown
    ? { no: never; hidden: "aria-hidden"; yes: SharedAria | Exclude<ElementAria[R]["aria"], false | "hidden"> }[Takes<R>]
    : never;

/** The groups of roles a row may be given, one member per group. */
type GroupsOf<Roles, G = RoleGroup> = G extends { roles: infer R; aria: infer A }
    ? [R & Roles] extends [never] ? never : { roles: R & Roles; aria: A }
    : never;

/** The ARIA attributes a role adds. */
type RoleNames<Role, G = RoleGroup> = G extends { roles: infer R; aria: infer A } ? ([Role & R] extends [never] ? never : A) : never;

/** Every ARIA attribute a row takes, with any role it may have. */
type AllNames<R extends Row> = R extends unknown
    ? NativeNames<R> | (Takes<R> extends "yes" ? Exclude<GroupsOf<ElementAria[R]["roles"]>["aria"], ElementAria[R]["never"]> : never)
    : never;

type RoleProp<Roles> = [Roles] extends [never] ? unknown : {
    /** What the element is to assistive technology, when its tag doesn't say it. Only the roles this element may have. */
    role?: Bindable<Roles>;
};

/**
 * The role and ARIA props an element may have with some role: the declared
 * type of {@link ElementProps}, where the role isn't known yet.
 */
export type FlatAria<R extends Row> = [R] extends [never] ? unknown : RoleProp<ElementAria[R]["roles"]> & AriaPick<AllNames<R>>;

/**
 * What an editor offers before a role is written: the roles the element may
 * have, and the ARIA props it takes by itself.
 */
export type OfferedAria<R extends Row> = [R] extends [never] ? unknown : RoleProp<ElementAria[R]["roles"]> & AriaPick<NativeNames<R>>;

/**
 * What the props in P add to that: `aria-selected` next to `role: "tab"`; and
 * the roles and ARIA props of a link next to `href`, or of a checkbox next to
 * its `type`.
 *
 * The row is inferred, not narrowed with `& Row`: while P isn't known yet, that
 * is an intersection for each of the rows, times each ARIA attribute.
 */
export type UnlockedAria<K, P, Target> =
    & (K extends "a" | "area" | "img" | "input" ? RowFor<K, P, Target> extends infer R extends Row ? OfferedAria<R> : unknown : unknown)
    & (P extends { role: infer Role } ? RowFor<K, P, Target> extends infer R extends Row ? AriaPick<WithRoleNames<R, Exclude<Literal<Role>, null | undefined>>> : unknown : unknown);

/** The row of an element with props P. */
type RowFor<K, P, Target> =
    // a(href, text, props) takes the href apart from its props
    K extends "a" | "area" ? (P extends { href: unknown } ? `${K}[href]` : "href" extends keyof P ? RowsOf<K> : "href" extends keyof Target ? K : `${K}[href]`)
    : K extends "input" ? (P extends { type: infer T } ? InputRow<Literal<T>> : InputRow<"text">)
    : K extends "img" ? (P extends { alt: "" } ? "img[decorative]" : "img")
    : RowsOf<K>;

type Literal<V> = V extends Signal<infer U> ? U : V;

/** The ARIA attributes an element with props P takes: by its role when P has one, by itself when not. */
type Allowed<R extends Row, P> =
    | (P extends { role: infer Role } ? (undefined extends Role ? NativeNames<R> : never) | WithRoleNames<R, Exclude<Literal<Role>, null | undefined>>
        : "role" extends keyof P ? AllNames<R>
        : NativeNames<R>);
type WithRoleNames<R extends Row, Role> = Exclude<RoleTable[Role & AnyRole], ElementAria[R]["never"]>;
/**
 * The ARIA attributes of each role. A table of names, which the compiler fills
 * in once: worked out in place, it did so for every role at every call.
 */
type RoleTable = { [Role in AnyRole]: SharedAria | RoleNames<Role> };

/**
 * Rejects ARIA props the element doesn't take with the role it has: they are
 * ignored, or contradict what the element is. The error is on the prop.
 */
export type AriaCheck<K, P, Target> = [Extract<keyof P, AriaPropName>] extends [never] ? unknown : Reject<P, Exclude<Extract<keyof P, AriaPropName>, Props<Allowed<RowFor<K, P, Target> & Row, P>>>>;

/**
 * `never` for each of P's keys that is wrong. It follows P's own optionality:
 * `key?: never` would make TypeScript drop the whole object, and so report the
 * props next to the wrong one too.
 */
export type Reject<P, Keys> = [Keys] extends [never] ? unknown : { [X in keyof P as X extends Keys ? X : never]: never };
