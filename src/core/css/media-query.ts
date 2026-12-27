/**
 * Type-level media queries: the `media` attribute of `<link>`, `<style>`,
 * `<source>` and `<meta name="theme-color">`.
 *
 * Parses the *literal* text of a query (Media Queries Level 5) and rejects
 * what a browser drops without a word: a misspelled feature, a value it
 * doesn't take, a length without its unit, `and` without a space. Zero
 * runtime: types only.
 *
 * Policy:
 * - Only what is certainly wrong is rejected. Vendor-prefixed features,
 *   `env()`, math functions and functions of other specs pass.
 * - Text known only at run time (`string`, a template with a variable in it)
 *   can't be checked and passes.
 * - A wrong query resolves to the queries it may have been meant to be, so the
 *   compile error names the fix.
 */

import type { Commas, Invalid, IsInteger, IsLength, IsNumber, Trim, Words } from "./grammar";

/**
 * A media query, with common ones for editors to suggest. The text of a
 * literal is checked by {@link CheckMediaQuery} where it is used.
 */
export type MediaQuery =
  | "all" | "print" | "screen"
  | "(prefers-color-scheme: dark)" | "(prefers-color-scheme: light)"
  | "(prefers-reduced-motion: reduce)" | "(prefers-reduced-motion: no-preference)"
  | "(prefers-contrast: more)" | "(forced-colors: active)"
  | "(orientation: portrait)" | "(orientation: landscape)"
  | "(min-width: 40rem)" | "(max-width: 40rem)" | "(width >= 40rem)" | "(40rem <= width < 64rem)"
  | "(min-resolution: 2dppx)" | "(hover: hover)" | "(pointer: coarse)" | "(pointer: fine)"
  | "(display-mode: standalone)" | "(color-gamut: p3)" | "(dynamic-range: high)" | "(scripting: none)"
  | (string & {});

// =============================================================================
// VOCABULARY
// =============================================================================

/** The other media types (`tv`, `speech`, ...) are deprecated: they match nothing. */
type MediaType = "all" | "print" | "screen";

/** Features that take `min-`, `max-` and comparisons, by the kind of their value. */
interface RangeFeatures {
  "width": "length";
  "height": "length";
  "device-width": "length";
  "device-height": "length";
  "aspect-ratio": "ratio";
  "device-aspect-ratio": "ratio";
  "resolution": "resolution";
  "color": "integer";
  "color-index": "integer";
  "monochrome": "integer";
  "horizontal-viewport-segments": "integer";
  "vertical-viewport-segments": "integer";
}

/** Features with fixed values. */
interface DiscreteFeatures {
  "any-hover": "none" | "hover";
  "any-pointer": "none" | "coarse" | "fine";
  "color-gamut": "srgb" | "p3" | "rec2020";
  "device-posture": "continuous" | "folded";
  "display-mode": "fullscreen" | "standalone" | "minimal-ui" | "browser" | "picture-in-picture" | "window-controls-overlay" | "tabbed" | "borderless" | "unframed";
  "display-state": "normal" | "minimized" | "maximized" | "fullscreen";
  "dynamic-range": "standard" | "high";
  "environment-blending": "opaque" | "additive" | "subtractive";
  "forced-colors": "none" | "active";
  "grid": "0" | "1";
  "hover": "none" | "hover";
  "inverted-colors": "none" | "inverted";
  "nav-controls": "none" | "back";
  "orientation": "portrait" | "landscape";
  "overflow-block": "none" | "scroll" | "paged";
  "overflow-inline": "none" | "scroll";
  "pointer": "none" | "coarse" | "fine";
  "prefers-color-scheme": "light" | "dark";
  "prefers-contrast": "no-preference" | "more" | "less" | "custom";
  "prefers-reduced-data": "no-preference" | "reduce";
  "prefers-reduced-motion": "no-preference" | "reduce";
  "prefers-reduced-transparency": "no-preference" | "reduce";
  "resizable": "true" | "false";
  "scan": "interlace" | "progressive";
  "scripting": "none" | "initial-only" | "enabled";
  "update": "none" | "slow" | "fast";
  "video-color-gamut": "srgb" | "p3" | "rec2020";
  "video-dynamic-range": "standard" | "high";
}

type RangeName = keyof RangeFeatures;
type DiscreteName = keyof DiscreteFeatures;
/** A feature this file can't judge: vendor-prefixed, or its values aren't settled. */
type OpenName = `-${string}` | `${"min" | "max"}--${string}` | "prefers-bold-text";

// =============================================================================
// VALUES
// =============================================================================

/** What to write for a wrong value of each kind. */
interface Examples {
  length: "600px" | "40rem";
  ratio: "16/9";
  resolution: "2dppx" | "192dpi";
  integer: "1";
}

type ResolutionUnit = "dppx" | "x" | "dpi" | "dpcm";
type IsResolution<S extends string, U extends string = ResolutionUnit> =
  S extends "infinite" | `calc(${string})` | `env(${string})` ? true
  : true extends (U extends string ? (S extends `${infer N}${U}` ? IsNumber<N> : false) : never) ? true : false;

type IsRatio<S extends string> = S extends `${infer A}/${infer B}`
  ? IsNumber<Trim<A>> extends true ? IsNumber<Trim<B>> : false
  : IsNumber<S>;

/** `true`, or what to write instead of the value `V`. */
type CheckValue<Kind extends keyof Examples, V extends string> =
  // var() has no value outside an element, so the query never matches
  V extends `var(${string}` ? Examples[Kind]
  : Kind extends "length"
  ? IsLength<V> extends true ? true
    : V extends `${number}q` ? true
    : IsNumber<V> extends true ? `${V}px` | `${V}rem`
    : V extends `${infer N} ${infer U}` ? IsLength<`${N}${U}`> extends true ? `${N}${U}` : Examples[Kind]
    : Examples[Kind]
  : Kind extends "ratio"
  ? IsRatio<V> extends true ? true
    : V extends `${infer A}:${infer B}` ? IsRatio<`${A}/${B}`> extends true ? `${A}/${B}` : Examples[Kind]
    : Examples[Kind]
  : Kind extends "resolution"
  ? IsResolution<V> extends true ? true : IsNumber<V> extends true ? `${V}dppx` : Examples[Kind]
  : IsInteger<V> extends true ? true : Examples[Kind];

// =============================================================================
// FEATURES: what stands between parentheses. `true`, or what to write instead
// =============================================================================

type Prefixed<K extends string> = K | `min-${K}` | `max-${K}`;

/** The features that take a value, for one whose name is wrong. */
type WithValue<V extends string> = [DiscreteWith<V>] extends [never]
  ? IsLength<V> extends true ? `${Prefixed<"width" | "height">}: ${V}`
    : IsResolution<V> extends true ? `${Prefixed<"resolution">}: ${V}`
    : V extends `${string}/${string}` ? IsRatio<V> extends true ? `${Prefixed<"aspect-ratio">}: ${V}` : AnyFeature
    : AnyFeature
  : DiscreteWith<V>;
type DiscreteWith<V extends string> = { [K in DiscreteName]: V extends DiscreteFeatures[K] ? `${K}: ${V}` : never }[DiscreteName];
type AnyFeature =
  | { [K in DiscreteName]: `${K}: ${DiscreteFeatures[K]}` }[DiscreteName]
  | { [K in RangeName]: `${Prefixed<K>}: ${Examples[RangeFeatures[K]]}` }[RangeName];

/** `name: value` */
type CheckPlain<N extends string, V extends string> =
  N extends OpenName ? true
  : N extends DiscreteName
  ? V extends DiscreteFeatures[N] | `env(${string})` | `calc(${string})` ? true : `${N}: ${DiscreteFeatures[N]}`
  : N extends RangeName ? Named<N, CheckValue<RangeFeatures[N], V>>
  : N extends `${"min" | "max"}-${infer K extends RangeName}` ? Named<N, CheckValue<RangeFeatures[K], V>>
  : WithValue<V>;
type Named<N extends string, R> = R extends string ? `${N}: ${R}` : true;

/** `name` alone: whether the device has the feature at all. */
type CheckBoolean<N extends string> =
  N extends RangeName | DiscreteName | OpenName ? true
  : N extends `${"min" | "max"}-${infer K extends RangeName}` ? `${N}: ${Examples[RangeFeatures[K]]}`
  // (min-width 600px)
  : N extends `${infer K} ${infer V}` ? CheckPlain<K, Trim<V>> extends true ? `${K}: ${Trim<V>}` : WithValue<Trim<V>>
  : WithValue<N>;

/** The operands and operators of a comparison, in turn. */
type Comparison<S extends string, Cur extends string = "", Out extends string[] = []> =
  S extends `${infer C}${infer R}`
    ? C extends "<" | ">"
      ? R extends `=${infer R2}` ? Comparison<R2, "", [...Out, Trim<Cur>, `${C}=`]> : Comparison<R, "", [...Out, Trim<Cur>, C]>
      : C extends "=" ? Comparison<R, "", [...Out, Trim<Cur>, C]>
      : Comparison<R, `${Cur}${C}`, Out>
    : [...Out, Trim<Cur>];

type CheckRange<S extends string> =
  S extends `${infer A}=${infer Op extends "<" | ">"}${infer B}` ? `${A}${Op}=${B}` // =< and =>
  : S extends `${infer A}==${infer B}` ? `${A}=${B}`
  : Comparison<S> extends infer T
  ? T extends [infer A extends string, infer Op extends string, infer B extends string]
    ? A extends OpenName ? true
      : B extends OpenName ? true
      : A extends RangeName ? Around<`${A} ${Op} `, CheckValue<RangeFeatures[A], B>, "">
      : B extends RangeName ? Around<"", CheckValue<RangeFeatures[B], A>, ` ${Op} ${B}`>
      : A extends DiscreteName ? `${A}: ${DiscreteFeatures[A]}`
      : A extends `${"min" | "max"}-${infer K extends RangeName}` ? `${K} ${Op} ${B}`
      : `${"width" | "height"} ${Op} ${Examples["length"]}`
    : T extends [infer A extends string, infer Op extends string, infer N extends string, infer Op2 extends string, infer B extends string]
    ? N extends OpenName ? true
      : N extends RangeName
      ? [Op, Op2] extends ["<" | "<=", "<" | "<="] | [">" | ">=", ">" | ">="]
        ? CheckValue<RangeFeatures[N], A> extends infer L
          ? L extends string ? `${L} ${Op} ${N} ${Op2} ${B}`
            : Around<`${A} ${Op} ${N} ${Op2} `, CheckValue<RangeFeatures[N], B>, "">
          : never
        : `${A} ${Op extends ">" | ">=" ? Op : "<="} ${N} ${Op extends ">" | ">=" ? Op : "<="} ${B}`
      : `${A} ${Op} ${"width" | "height"} ${Op2} ${B}`
    : `${"width" | "height"} ${">=" | "<="} ${Examples["length"]}`
  : never;
type Around<Before extends string, R, After extends string> = R extends string ? `${Before}${R}${After}` : true;

type CheckFeature<S extends string> =
  S extends `${infer N}:${infer V}` ? CheckPlain<Trim<N>, Trim<V>>
  : S extends `${string}${"<" | ">" | "="}${string}` ? CheckRange<S>
  : CheckBoolean<S>;

// =============================================================================
// CONDITIONS AND QUERIES. `true`, or what to write instead
// =============================================================================

type Join<T extends string[], Out extends string = ""> = T extends [infer H extends string, ...infer R extends string[]]
  ? Join<R, Out extends "" ? H : `${Out} ${H}`>
  : Out;

/** A keyword written as a function: `and(`. CSS reads it as one, and drops the query. */
type Glued = `${"and" | "or" | "not" | "only"}(${string}`;
type Unglue<S extends string> = S extends `only(${infer R}` ? `(${R}` : S extends `${infer K}(${infer R}` ? `${K} (${R}` : S;

/** The words before the next `and` or `or`, in parentheses, then the rest. */
type Parenthesize<W extends string[], In extends string[] = []> = W extends [infer H extends string, ...infer R extends string[]]
  ? H extends "and" | "or" ? `(${Join<In>}) ${Join<W>}` : Parenthesize<R, [...In, H]>
  : `(${Join<In>})`;
/** Whether a word is part of a feature without its parentheses: `min-width:`, `width>=600px`, `hover`. */
type IsBare<S extends string> = S extends `${string}${":" | "<" | ">" | "="}${string}` | Prefixed<RangeName> | DiscreteName ? true : false;

/**
 * A condition: features joined by `and`, or by `or`. `Good` is the correct
 * text so far, with `Op` still to follow it; `Or` is the operators allowed.
 */
type CheckCondition<W extends string[], Or extends string = "and" | "or", Good extends string = "", Op extends string = ""> =
  W extends [infer H extends string, ...infer R extends string[]]
    ? H extends Glued ? `${Good}${Op}${Unglue<H>}${Tail<R>}`
    : H extends "not"
    ? R extends [infer G extends string, ...infer R2 extends string[]]
      ? G extends `(${infer I})`
        ? CheckInside<Trim<I>> extends infer F
          ? F extends string ? `${Good}${Op}not (${F})${Tail<R2>}`
            : Negatable<Good> extends false ? `${Good}${Op}(not ${G})${Tail<R2>}`
            // `not` covers one group: not (a) and (b) is invalid
            : R2 extends [] ? true : `${Good}${Op}not (${Join<R>})`
          : never
        : `${Good}${Op}not ${Parenthesize<R>}`
      : Drop<Good>
    : H extends `(${infer I})`
    ? CheckInside<Trim<I>> extends infer F
      ? F extends string ? `${Good}${Op}(${F})${Tail<R>}` : CheckNext<R, Or, `${Good}${Op}${H}`, Good, Op>
      : never
    // A function this file doesn't know
    : H extends `${string}(${string})` ? CheckNext<R, Or, `${Good}${Op}${H}`, Good, Op>
    : IsBare<H> extends true ? `${Good}${Op}${Parenthesize<W>}`
    : Drop<Good>
    : Drop<Good>;

/** What follows a correct group: an operator, the same as before. */
type CheckNext<W extends string[], Or extends string, Good extends string, Before extends string, Op extends string> =
  W extends [infer H extends string, ...infer R extends string[]]
    ? H extends "and" | "or"
      ? H extends Or ? CheckCondition<R, H, Good, ` ${H} `>
        // (a) and (b) or (c) needs parentheses; so does screen and (a) or (b)
        : Before extends `${string})` ? `(${Good}) ${H} ${Join<R>}` : `${Before}${Op}(${Good extends `${Before}${Op}${infer G}` ? G : never} ${Join<W>})`
      : H extends Glued ? `${Good} ${Unglue<H>}${Tail<R>}`
      : H extends `(${string}` ? `${Good} and ${Join<W>}`
      : Good
    : true;

type Tail<W extends string[]> = W extends [] ? "" : ` ${Join<W>}`;
/** `not` may start a condition, also after a media type, but not follow another group. */
type Negatable<Good extends string> = Good extends `${string})` ? false : true;
/** The correct text so far, or any query when there is none. */
type Drop<Good extends string> = Good extends "" ? MediaType : Good;

/** What is between two parentheses: a condition or a feature. */
type CheckInside<S extends string> =
  S extends `(${string}` | `not ${string}` | Glued ? CheckCondition<Words<S>> : CheckFeature<S>;

/** `[not | only]? type [and condition]?` */
type CheckTyped<W extends string[], Pre extends string> =
  W extends [infer T extends string, ...infer R extends string[]]
    ? T extends MediaType
      ? R extends [infer H extends string, ...infer C extends string[]]
        ? H extends "and" ? C extends [] ? `${Pre}${T}` : CheckCondition<C, "and", `${Pre}${T}`, " and ">
        : H extends "or" ? `${Pre}${T}, ${Join<C>}`
        : H extends Glued ? `${Pre}${T} ${Unglue<H>}${Tail<C>}`
        : H extends `(${string}` ? `${Pre}${T} and ${Join<R>}`
        : `${Pre}${T}`
      : true
    : IsBare<T> extends true ? Parenthesize<W>
    : `${Pre}${MediaType}${Tail<R>}`
  : MediaType;

type CheckQuery<S extends string, W extends string[] = Words<S>> =
  W extends ["only", infer H extends string, ...string[]]
  ? W extends ["only", ...infer R extends string[]] ? H extends `(${string}` ? Join<R> : CheckTyped<R, "only "> : never
  : W extends ["not", infer H extends string, ...string[]]
  ? H extends `(${string}` ? CheckCondition<W> : W extends ["not", ...infer R extends string[]] ? CheckTyped<R, "not "> : never
  : W extends [`${string}(${string}`, ...string[]] ? CheckCondition<W>
  : CheckTyped<W, "">;

/** Closes open parentheses, or drops one too many. */
type Balance<S extends string> =
  Commas<`${S})`> extends [Invalid]
    ? Commas<`${S}))`> extends [Invalid] ? (S extends `${infer A}))${infer B}` ? `${A})${B}` : MediaQueryExample) : `${S}))`
    : `${S})`;
type MediaQueryExample = MediaType | "(min-width: 40rem)";

type CheckList<T extends string[], S extends string, Done extends string = ""> =
  T extends [Invalid] ? Balance<Lowercase<S>>
  : T extends [infer H extends string, ...infer R extends string[]]
    ? CheckQuery<H> extends infer F
      ? F extends string ? `${Done}${F}${R extends [] ? "" : `, ${JoinList<R>}`}` : CheckList<R, S, `${Done}${H}, `>
      : never
    : S;
type JoinList<T extends string[]> = T extends [infer H extends string, ...infer R extends string[]]
  ? R extends [] ? H : `${H}, ${JoinList<R>}`
  : "";

/** A parenthesis ends a word: `(a)and (b)` is correct. In `(a)(b)` and `(a)and(b)` it shows what is wrong. */
type Space<S extends string> =
  S extends `${infer A})and${infer B}` ? Space<`${A}) and${B}`>
  : S extends `${infer A})or${infer B}` ? Space<`${A}) or${B}`>
  : S extends `${infer A})(${infer B}` ? Space<`${A}) (${B}`>
  : S;

/**
 * Checks a media query, or a list of them. A correct one resolves to itself,
 * and so does text that isn't known at compile time. A wrong one resolves to
 * queries it may have been meant to be.
 */
export type CheckMediaQuery<S> = S extends string
  ? {} extends Record<S, 1> ? S
    // Comments and escapes aren't parsed
    : S extends `${string}${"/*" | "\\"}${string}` ? S
    : Trim<S> extends "" ? S
    : CheckList<Commas<Space<Lowercase<S>>>, S>
  : never;
