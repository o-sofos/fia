/**
 * Attribute values with a grammar: ids, languages, dates, token lists, MIME
 * types, image candidates. A browser ignores one it can't read, or reads it as
 * something else, and doesn't say so. Types only.
 *
 * Policy:
 * - Text known at compile time is checked. Text with a part known only at run
 *   time (a `string`, `` `item-${id}` ``) passes.
 * - A correct value resolves to itself. A wrong one resolves to what it may
 *   have been meant to be, or to an example, so the compile error names the fix.
 * - Not checked: `pattern`, `allow`, `csp`, URLs, and SVG `d`, `points` and
 *   `transform`, which types can't read, or not at a bearable speed.
 */

import type { AllChars, Commas, Digit, HexChar, Invalid, IsColor, IsLength, IsNumber, Length, Lower, Trim, Words } from "../css/grammar.ts";
import type { CheckMediaQuery } from "../css/media-query.ts";
import type { Bindable, Signal } from "../reactivity/reactivity.ts";
import type { AutofillField, ControlsListToken, SandboxToken } from "./elements/enums.ts";
import type { TokenList } from "./elements/head.ts";

// =============================================================================
// HELPERS
// =============================================================================

type Space = " " | "\n" | "\t";
type Alphanumeric = Lower | Digit;

/** The words with one space between them. */
type Join<W extends string[], Sep extends string = " "> = W extends [infer H extends string, ...infer R extends string[]]
  ? R extends [] ? H : `${H}${Sep}${Join<R, Sep>}`
  : "";

type ReplaceAll<S extends string, From extends string, To extends string> =
  S extends `${infer A}${From}${infer B}` ? `${A}${To}${ReplaceAll<B, From, To>}` : S;

/** Whether `S` is one or more digits. */
type Digits<S extends string> = S extends "" ? false : AllChars<S, Digit>;

/** The answer `true`, or the text to show for `S`. */
type Or<Answer, S, Fix> = Answer extends true ? S : Fix;

// =============================================================================
// IDS
// =============================================================================

/** One id: not empty, no spaces. */
type CheckId<S extends string> =
  S extends "" ? `an id has at least one character${string}`
  : S extends `${string}${Space}${string}` ? Trim<S> extends "" ? `an id has at least one character${string}` : Join<Words<S>, "-">
  : S;

/** One id an attribute refers to, or `""` for none: `aria-activedescendant` is cleared that way. */
type CheckReference<S extends string> = S extends "" ? S : CheckId<S>;

/** Ids separated by spaces. A comma would be part of the id before it. */
type CheckIds<S extends string> = `${S} ` extends `${string},${Space}${string}` ? Join<Words<ReplaceAll<S, ",", " ">>> : S;

/** The `#name` of a `<map>`. */
type CheckMapName<S extends string> = S extends `#${infer Name}` ? Name extends "" ? `#${string}-map` : S : `#${S}`;

// =============================================================================
// WORDS
// =============================================================================

type EveryWord<W extends string[], Token extends string> = W extends [infer H extends string, ...infer R extends string[]]
  ? H extends Token ? EveryWord<R, Token> : false
  : true;
type CheckTokens<S extends string, Token extends string> = Or<EveryWord<Words<S>, Token>, S, TokenList<S, Token, " ">>;

/** Any name is a target, except that `_` starts a keyword: `_blnk` opens a window called that. */
type CheckTarget<S extends string> = S extends `_${string}`
  ? Lowercase<S> extends "_blank" | "_self" | "_parent" | "_top" | "_unfencedtop" ? S : "_blank" | "_self" | "_parent" | "_top"
  : S;

type AutofillGroup = "shipping" | "billing" | "home" | "work" | "mobile" | "fax" | "pager";
type CheckAutocomplete<S extends string> = Lowercase<Trim<S>> extends "" | "on" | "off" ? S : CheckAutofill<Words<Lowercase<S>>, S>;
type CheckAutofill<W extends string[], S extends string, Done extends string = ""> =
  W extends [infer H extends string, ...infer R extends string[]]
    ? H extends AutofillField ? (R extends [] | ["webauthn"] ? S : `${Done}${H}`)
    : H extends AutofillGroup | `section-${string}` ? CheckAutofill<R, S, `${Done}${H} `>
    : `${Done}${AutofillField}`
  : `${Done}${AutofillField}`;

// =============================================================================
// LANGUAGES
// =============================================================================

type Two = 2 | 3 | 5 | 6 | 7 | 8;
type IsSubtags<S extends string> = S extends `${infer H}-${infer R}`
  ? IsSubtag<H> extends true ? IsSubtags<R> : false
  : IsSubtag<S>;
type IsSubtag<S extends string> = AllChars<S, Alphanumeric> extends true ? Length<S> extends 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 ? true : false : false;
type IsPrimary<S extends string> = S extends "x" | "i" ? true : AllChars<S, Lower> extends true ? Length<S> extends Two ? true : false : false;
/** The same rule as `LANG` in `a11y/aria-data.ts`, on lowercase text. */
type IsLanguage<S extends string> = S extends `${infer H}-${infer R}` ? IsPrimary<H> extends true ? IsSubtags<R> : false : IsPrimary<S>;

/** The common mistake is the `_` of a locale's name: `en_US`. */
type CheckLanguage<S extends string> = Or<IsLanguage<Lowercase<S>>, S,
  ReplaceAll<S, "_", "-"> extends infer Fixed extends string ? Or<IsLanguage<Lowercase<Fixed>>, Fixed, "en" | "en-US"> : never>;

// =============================================================================
// MIME TYPES, HASHES
// =============================================================================

type MimeGroup = "application" | "audio" | "font" | "image" | "message" | "model" | "multipart" | "text" | "video";
type MimeChar = Alphanumeric | "!" | "#" | "$" | "&" | "-" | "^" | "_" | "." | "+";
type IsMime<S extends string> = S extends `${infer Type};${string}` ? IsMimeName<Trim<Type>> : IsMimeName<Trim<S>>;
type IsMimeName<S extends string> = S extends `${MimeGroup | `x-${string}`}/${infer Name}` ? Name extends "" ? false : AllChars<Name, MimeChar> : false;

type CheckMime<S extends string> = Or<IsMime<Lowercase<S>>, S, S extends `${MimeGroup}/${string}` ? "text/html" | "image/webp" | "video/mp4" : `${MimeGroup}/${string}`>;

/** What a file input accepts: extensions with their dot, MIME types, and `image/*`, `audio/*`, `video/*`. */
type CheckAccept<S extends string> = Trim<S> extends "" ? S : CheckAccepted<Commas<Lowercase<S>>, S>;
type CheckAccepted<T extends string[], S extends string, Done extends string = ""> =
  T extends [infer H extends string, ...infer R extends string[]]
    ? IsAccepted<H> extends true
      ? CheckAccepted<R, S, `${Done}${H}, `>
      : `${Done}${AcceptedFix<H>}${R extends [] ? "" : `, ${Join<R, ", ">}`}`
    : S;
type IsAccepted<S extends string> = S extends "image/*" | "audio/*" | "video/*" ? true
  : S extends `.${infer Name}` ? Name extends "" | `${string}${Space | "*"}${string}` ? false : true
  : IsMime<S>;
type AcceptedFix<S extends string> =
  S extends "*" | "*/*" | ".*" | "*.*" ? `leave accept out to take any file${string}` :
  S extends "" | `${string}${"/" | Space | Invalid}${string}` ? "image/*" | ".pdf"
  : S extends `*.${infer Name}` ? `.${Name}`
  : S extends "image" | "audio" | "video" ? `${S}/*`
  : `.${S}`;

type Base64 = Alphanumeric | Uppercase<Lower> | "+" | "/" | "-" | "_" | "=";
interface HashLength { sha256: 44; sha384: 64; sha512: 88 }
/** A hash of the wrong length matches no file, so the browser blocks every one. */
type CheckIntegrity<S extends string> = CheckHashes<Words<S>, S>;
type CheckHashes<W extends string[], S extends string> = W extends [infer H extends string, ...infer R extends string[]]
  ? H extends `${infer Name extends keyof HashLength}-${infer Hash}`
    ? HashText<Hash> extends infer Text extends string
      ? AllChars<Text, Base64> extends true
        ? Length<Text> extends HashLength[Name] ? CheckHashes<R, S> : `a ${Name} hash has ${HashLength[Name]} characters of base64${string}`
        : `a ${Name} hash has ${HashLength[Name]} characters of base64${string}`
      : never
    : `${keyof HashLength}-${string}`
  : S;
type HashText<S extends string> = S extends `${infer Text}?${string}` ? Text : S;

// =============================================================================
// DATES AND TIMES
// =============================================================================

type D1 = "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";
type Sixty = `${"0" | "1" | "2" | "3" | "4" | "5"}${Digit}`;
type Hour = `${"0" | "1"}${Digit}` | "20" | "21" | "22" | "23";
type Day29 = `0${D1}` | `${"1" | "2"}${Digit}`;
type Month31 = "01" | "03" | "05" | "07" | "08" | "10" | "12";
type Month30 = "04" | "06" | "09" | "11";
type Month = Month31 | Month30 | "02";
type Week = `0${D1}` | `${"1" | "2" | "3" | "4"}${Digit}` | "50" | "51" | "52" | "53";

type IsYear<S extends string> = S extends "0000" | `${Digit}` | `${Digit}${Digit}` | `${Digit}${Digit}${Digit}` ? false : Digits<S>;
type IsMonthDay<S extends string> = S extends `${Month}-${Day29}` | `${Month31 | Month30}-30` | `${Month31}-31` ? true : false;
type IsDate<S extends string> = S extends `${infer Y}-${infer Rest}` ? IsYear<Y> extends true ? IsMonthDay<Rest> : false : false;
type IsMonth<S extends string> = S extends `${infer Y}-${Month}` ? IsYear<Y> : false;
type IsWeek<S extends string> = S extends `${infer Y}-W${Week}` ? IsYear<Y> : false;
type IsTime<S extends string> = S extends `${Hour}:${infer Rest}` ? Rest extends Sixty ? true
  : Rest extends `${infer Minute}:${infer Seconds}` ? Minute extends Sixty ? IsSeconds<Seconds> : false : false
  : false;
type IsSeconds<S extends string> = S extends Sixty ? true
  : S extends `${infer Whole}.${infer Part}` ? Whole extends Sixty ? Length<Part> extends 1 | 2 | 3 ? Digits<Part> : false : false
  : false;
type IsLocal<S extends string> = S extends `${infer Day}T${infer Rest}` ? Both<IsDate<Day>, IsTime<Rest>>
  : S extends `${infer Day} ${infer Rest}` ? Both<IsDate<Day>, IsTime<Rest>> : false;
type Both<A, B> = A extends true ? B : false;

type IsOffset<S extends string> = S extends "Z" ? true
  : S extends `${"+" | "-"}${infer Rest}` ? Rest extends `${infer H}:${infer M}` ? IsClock<H, M> : Rest extends `${infer A}${infer B}${infer M}` ? IsClock<`${A}${B}`, M> : false
  : false;
type IsClock<H, M> = H extends Hour ? M extends Sixty ? true : false : false;
/** A date and a time with its offset: the text up to `Z`, `+` or the last `-`, which can only be in the time. */
type IsGlobal<S extends string> = S extends `${infer Local}Z` ? IsLocal<Local>
  : S extends `${infer Local}+${infer Rest}` ? Both<IsLocal<Local>, IsOffset<`+${Rest}`>>
  : S extends `${infer Y}-${infer M}-${infer Rest}` ? Rest extends `${infer Clock}-${infer O}` ? Both<IsLocal<`${Y}-${M}-${Clock}`>, IsOffset<`-${O}`>> : false
  : false;

/** `PT4H18M3S`, or `4h 18m 3s`. */
type IsDuration<S extends string> =
  S extends `P${infer Rest}` ? Rest extends `${infer Days}T${infer Time}` ? Days extends "" ? IsAmounts<Time, "H" | "M" | "S"> : Both<IsAmounts<Days, "D">, IsAmounts<Time, "H" | "M" | "S">> : IsAmounts<Rest, "D">
  : IsAmounts<ReplaceAll<Lowercase<S>, " ", "">, "w" | "d" | "h" | "m" | "s">;
/** A number and one of the units, once or more; only seconds have decimals. */
type IsAmounts<S extends string, Unit extends string, N extends string = ""> = S extends `${infer C}${infer R}`
  ? C extends Digit | "." ? IsAmounts<R, Unit, `${N}${C}`>
  : C extends Unit
    ? (C extends "s" | "S" ? IsNumber<N> : Digits<N>) extends true ? R extends "" ? true : IsAmounts<R, Unit> : false
  : false
  : false;

type IsMoment<S extends string> = true extends IsDate<S> | IsGlobal<S> ? true : false;
type IsTimeText<S extends string> = true extends IsMoment<S> | IsLocal<S> | IsTime<S> | IsMonth<S> | IsWeek<S> | IsYear<S> | IsMonthDay<S> | IsOffset<S> | IsDuration<S> ? true : false;

type DateExample = "2026-01-31" | "2026-01-31T13:30Z";
type CheckMoment<S extends string> = Or<IsMoment<Trim<S>>, S, DateExample>;
type CheckTimeText<S extends string> = Or<IsTimeText<Trim<S>>, S, DateExample | "13:30" | "PT1H30M">;

// =============================================================================
// INPUT VALUES
// =============================================================================

/** What the inputs whose value has a format show for text in another: nothing. */
interface InputFormats<S extends string> {
  date: Or<IsDate<S>, S, "2026-01-31">;
  month: Or<IsMonth<S>, S, "2026-01">;
  week: Or<IsWeek<S>, S, "2026-W05">;
  time: Or<IsTime<S>, S, "13:30">;
  "datetime-local": Or<IsLocal<S>, S, "2026-01-31T13:30">;
}

/** `#rrggbb`: a colour input shows black for a name or `#abc`, unless it says it takes other colours. */
type CheckColor<S extends string, P> = P extends { alpha: unknown } | { colorspace: unknown } ? Or<IsColor<Lowercase<S>>, S, "#0066cc">
  : S extends `#${infer Hex}` ? AllChars<Hex, HexChar> extends true ? Length<Hex> extends 6 ? S : Hex extends `${infer R}${infer G}${infer B}` ? Length<Hex> extends 3 ? `#${R}${R}${G}${G}${B}${B}` : "#0066cc" : "#0066cc" : "#0066cc"
  : "#0066cc";

type CheckInput<N, S extends string, P> = P extends { type: infer T }
  ? [Plain<T>] extends [infer Type extends keyof InputFormats<string>] ? N extends "value" | "defaultValue" ? S extends "" ? S : InputFormats<S>[Type] : InputFormats<S>[Type]
  : [Plain<T>] extends ["color"] ? N extends "value" | "defaultValue" ? CheckColor<S, P> : S
  : S
  : S;

// =============================================================================
// IMAGE CANDIDATES
// =============================================================================

/**
 * `small.jpg 400w, large.jpg 800w`, or `1x`, `2x`: a browser drops a candidate
 * whose size it can't read, and widths don't mix with densities. A comma with
 * no space after it may belong to the URL before it.
 */
type CheckSrcset<S extends string> = Candidates<Words<S>, S>;
type Descriptor = "w" | "x";
interface SizeExample { w: "400w"; x: "2x" }
type Candidates<W extends string[], S extends string, Unit extends Descriptor = Descriptor, Done extends string = ""> =
  W extends [infer Url extends string, ...infer R extends string[]]
    ? Url extends Invalid ? S
    : Url extends "," ? Candidates<R, S, Unit, Done>
    : Url extends `,${infer Next}` ? Candidates<[Next, ...R], S, Unit, Done>
    : Url extends `${string},` ? Candidates<R, S, Unit, `${Done}${Url} `>
    : R extends [infer Size extends string, ...infer Rest extends string[]]
      ? Size extends `,${string}` ? Candidates<R, S, Unit, `${Done}${Url}, `>
      : Size extends `${infer D},${infer Next}`
        ? DescriptorUnit<D> extends infer U extends Unit ? Candidates<Next extends "" ? Rest : [Next, ...Rest], S, U, `${Done}${Url} ${D}, `> : `${Done}${Url} ${SizeExample[Unit]}`
      : DescriptorUnit<Size> extends infer U extends Unit
        ? Rest extends [] | [`,${string}`, ...string[]] ? Candidates<Rest, S, U, `${Done}${Url} ${Size}, `> : `${Done}${Url} ${Size}, ${Join<Rest>}`
        : `${Done}${Url} ${SizeExample[Unit]}`
      : S
    : S;
/** The unit of a candidate's size; `none` when it isn't one. */
type DescriptorUnit<S extends string> = S extends `${infer N}w` ? Digits<N> extends true ? "w" : "none" : S extends `${infer N}x` ? IsNumber<N> extends true ? "x" : "none" : "none";

/** Lengths, each but the last after a media condition: `(min-width: 40rem) 50vw, 100vw`. */
type CheckSizes<S extends string> = Commas<S> extends infer T extends string[] ? T extends [Invalid] ? "100vw" : CheckSizeList<T, S> : never;
type CheckSizeList<T extends string[], S extends string, Done extends string = ""> = T extends [infer H extends string, ...infer R extends string[]]
  ? CheckSize<Words<H>, R extends [] ? true : Done extends "" ? H extends "auto" ? true : false : false> extends infer Fix
    ? Fix extends string ? `${Done}${Fix}${R extends [] ? "" : `, ${Join<R, ", ">}`}` : CheckSizeList<R, S, `${Done}${H}, `>
    : never
  : S;
/** `true`, or the text to show. `Bare`: whether it may have no condition. */
type CheckSize<W extends string[], Bare> =
  W extends [...infer Condition extends string[], infer Size extends string]
    ? IsSourceSize<Size> extends true
      ? Condition extends [] ? Bare extends true ? true : `(min-width: 40rem) ${Size}`
      : Condition extends [`${"(" | "not"}${string}`, ...string[]]
        ? Join<Condition> extends infer C extends string ? CheckMediaQuery<C> extends infer Q extends string ? C extends Q ? true : `${Q} ${Size}` : never : never
        : `(min-width: 40rem) ${Size}`
      : `${Condition extends [] ? "" : `${Join<Condition>} `}${Size extends `${infer N}%` ? `${N}vw` : IsNumber<Size> extends true ? `${Size}${"px" | "vw"}` : "100vw"}`
    : "100vw";
type IsSourceSize<S extends string> = S extends "auto" ? true : IsLength<S>;

// =============================================================================
// COORDINATES
// =============================================================================

type AllNumbers<T extends string[]> = T extends [infer H extends string, ...infer R extends string[]] ? H extends `${number}` ? IsNumber<H> extends true ? AllNumbers<R> : false : false : true;
type Odd = `${string}${"1" | "3" | "5" | "7" | "9"}`;

/** What each `shape` of an `<area>` takes. */
type CheckCoords<S extends string, P> = P extends { shape: infer Shape } ? CoordsOf<Commas<S>, S, Plain<Shape>> : CoordsOf<Commas<S>, S, "rect">;
type CoordsOf<T extends string[], S extends string, Shape> =
  [Shape] extends ["rect"] ? Or<Both<AllNumbers<T>, T["length"] extends 4 ? true : false>, S, "0,0,100,50">
  : [Shape] extends ["circle"] ? Or<Both<AllNumbers<T>, T["length"] extends 3 ? true : false>, S, "50,50,25">
  : [Shape] extends ["poly"] ? Or<Both<AllNumbers<T>, T["length"] extends 0 | 1 | 2 | 4 ? false : `${T["length"]}` extends Odd ? false : true>, S, "0,0,100,0,50,80">
  : S;

/** Four numbers: `min-x min-y width height`. */
type CheckViewBox<S extends string> = Words<ReplaceAll<S, ",", " ">> extends infer T extends string[]
  ? Or<T extends [string, string, `-${string}`, string] | [string, string, string, `-${string}`] ? false : Both<AllNumbers<T>, T["length"] extends 4 ? true : false>, S, "0 0 24 24">
  : never;

// =============================================================================
// WHICH ATTRIBUTE HAS WHICH
// =============================================================================

/** Each grammar, on text. */
interface Grammars<S extends string, N, P> {
  id: CheckId<S>;
  reference: CheckReference<S>;
  ids: CheckIds<S>;
  mapName: CheckMapName<S>;
  target: CheckTarget<S>;
  autocomplete: CheckAutocomplete<S>;
  sandbox: CheckTokens<S, SandboxToken>;
  controlsList: CheckTokens<S, ControlsListToken>;
  charset: Lowercase<S> extends "utf-8" ? S : "utf-8";
  language: CheckLanguage<S>;
  languageOrNone: S extends "" ? S : CheckLanguage<S>;
  mime: CheckMime<S>;
  accept: CheckAccept<S>;
  integrity: CheckIntegrity<S>;
  moment: CheckMoment<S>;
  time: CheckTimeText<S>;
  input: CheckInput<N, S, P>;
  srcset: CheckSrcset<S>;
  sizes: CheckSizes<S>;
  coords: CheckCoords<S, P>;
  viewBox: CheckViewBox<S>;
  none: S;
}

/** The grammar of each prop, on an element with tag K. */
interface GrammarOf<K> {
  id: "id";
  list: "id";
  form: "id";
  popoverTarget: "id";
  commandfor: "id";
  // An output lists the controls it is the result of
  htmlFor: K extends "output" ? "ids" : "id";
  for: K extends "output" ? "ids" : "id";
  headers: "ids";
  itemRef: "ids";
  "aria-activedescendant": "reference"; ariaActiveDescendant: "reference";
  "aria-details": "reference"; ariaDetails: "reference";
  "aria-errormessage": "reference"; ariaErrorMessage: "reference";
  "aria-controls": "ids"; ariaControls: "ids";
  "aria-describedby": "ids"; ariaDescribedBy: "ids";
  "aria-flowto": "ids"; ariaFlowTo: "ids";
  "aria-labelledby": "ids"; ariaLabelledBy: "ids";
  "aria-owns": "ids"; ariaOwns: "ids";
  useMap: "mapName";
  target: "target";
  formTarget: "target";
  autocomplete: "autocomplete";
  sandbox: "sandbox";
  controlsList: "controlsList";
  acceptCharset: "charset";
  // On anything but the page, "" says the language isn't known
  lang: K extends "html" ? "language" : "languageOrNone";
  "xml:lang": "languageOrNone";
  hreflang: "language";
  srclang: "language";
  type: K extends "a" | "link" | "source" | "object" | "embed" ? "mime" : "none";
  accept: "accept";
  integrity: "integrity";
  dateTime: K extends "ins" | "del" ? "moment" : "time";
  value: K extends "input" ? "input" : "none";
  defaultValue: K extends "input" ? "input" : "none";
  min: K extends "input" ? "input" : "none";
  max: K extends "input" ? "input" : "none";
  srcset: "srcset";
  imageSrcset: "srcset";
  sizes: K extends "img" | "source" ? "sizes" : "none";
  imageSizes: "sizes";
  coords: "coords";
  viewBox: "viewBox";
}

type Plain<V> = V extends Signal<infer U> ? U : V;
/** What a value is as text; each member of a union, and of a signal of one. */
type TextOf<V> = Extract<Plain<V>, string>;

type Check<S, K, N extends keyof GrammarOf<K>, P> = S extends string
  ? {} extends Record<S, 1> ? S : Grammars<S, N, P>[GrammarOf<K>[N] & keyof Grammars<S, N, P>]
  : never;

/**
 * For each of P's values that isn't what its attribute takes, what it takes.
 * Correct values add nothing, so the props next to a wrong one keep their types.
 * @internal
 */
export type GrammarCheck<K, P> = [keyof P & keyof GrammarOf<K>] extends [infer Names extends keyof P & keyof GrammarOf<K>]
  ? [Names] extends [never] ? unknown
  : { [N in Names as [TextOf<P[N]>] extends [Check<TextOf<P[N]>, K, N, P>] ? never : N]: Bindable<Check<TextOf<P[N]>, K, N, P>> }
  : never;
