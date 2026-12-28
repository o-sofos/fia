/**
 * Type-level CSS selectors: the element `query("ul.list > li")` finds, and the
 * selectors that can't find any. Zero runtime: types only.
 *
 * Policy:
 * - Only what is certainly wrong is rejected: a tag that no element has, a
 *   selector `querySelector` throws on. Pseudo-classes, attribute names and
 *   what is inside brackets and parentheses aren't checked, and neither are
 *   selectors with escapes, namespaces or nesting (`\`, `|`, `&`).
 * - Text known only at run time passes, as `Element`. A number in a template
 *   can't end a compound, so `` `li.item-${i}` `` is still an `li`.
 * - Whether an element like that is ever rendered is for `fia-analyzer`
 *   (W124); whether it is on the page now is for the `Result`.
 */

/** HTML tags first: `a`, `script`, `style` and `title` are both. */
type HTMLTags = HTMLElementTagNameMap & Omit<HTMLElementDeprecatedTagNameMap, keyof HTMLElementTagNameMap>;
type AnyTags = HTMLTags & Omit<SVGElementTagNameMap, keyof HTMLTags> & Omit<MathMLElementTagNameMap, keyof HTMLTags | keyof SVGElementTagNameMap>;

/** A tag an editor suggests inside `query("…")`; any selector may follow or stand in its place. */
export type SelectorText = keyof HTMLElementTagNameMap | (string & {});

type Combinator = ">" | "+" | "~";
/** Characters that end a name, and can't be in a selector outside brackets, quotes and escapes. */
type Stray = "!" | "$" | "%" | "/" | ";" | "=" | "?" | "@" | "^" | "`" | "{" | "}" | "<" | "]" | ")" | "\"" | "'";
/** What isn't followed here: the selector passes, and may find any element. */
type Unread = "\\" | "|" | "&";
type Digit = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";

/** Results of {@link Plain} that aren't text. */
interface Broken { broken: true }
interface Opaque { opaque: true }

/**
 * The selector without its brackets and parentheses (`:_` stands in for them),
 * and with spaces around combinators and commas. `Open` holds the brackets
 * that are open, innermost first, and `Quote` the quote.
 */
type Plain<S extends string, Out extends string = "", Open extends string = "", Quote extends string = ""> =
  S extends `${infer C}${infer Rest}`
    ? string extends C ? Opaque
      : C extends Unread ? Opaque
      : Quote extends "" ? (
          C extends "[" ? Plain<Rest, Out, `]${Open}`>
          : C extends "(" ? Plain<Rest, Out, `)${Open}`>
          : Open extends "" ? (
              C extends Stray ? Broken
              : C extends Combinator | "," ? Plain<Rest, `${Out} ${C} `>
              : C extends "\n" | "\t" ? Plain<Rest, `${Out} `>
              // A number in a template: any digit stands for it
              : `${number}` extends C ? Plain<Rest, `${Out}0`>
              : Plain<Rest, `${Out}${C}`>
            )
          : C extends "\"" | "'" ? Plain<Rest, Out, Open, C>
          : Open extends `${C}${infer Outer}` ? Plain<Rest, Outer extends "" ? `${Out}:_` : Out, Outer>
          : C extends "]" | ")" ? Broken
          : Plain<Rest, Out, Open>
        )
      : C extends Quote ? Plain<Rest, Out, Open>
      : Plain<Rest, Out, Open, Quote>
    : string extends S ? Opaque
    : S extends "" ? (`${Open}${Quote}` extends "" ? Out : Broken)
    // What is left is a number that ends the template
    : Open extends "" ? `${Out}0` : Broken;

/** The tag a compound starts with; `""` when it names none. */
type TagOf<S extends string> = S extends `${infer T}.${string}` ? TagOf<T> : S extends `${infer T}#${string}` ? TagOf<T> : S extends `${infer T}:${string}` ? TagOf<T> : S;

/** Whether what follows the tag is a list of names: no empty one, none that starts with a digit. */
type HasBadName<S extends string> =
  S extends `${string}${"." | "#" | ":"}` ? true
  : S extends `${string}${"." | "#"}${"." | "#" | ":" | Digit}${string}` ? true
  : S extends `${string}:${"." | "#" | Digit}${string}` ? true
  : S extends `${string}*${infer After}` ? (S extends `*${string}` ? (After extends "" | `${"." | "#" | ":"}${string}` ? false : true) : true)
  : false;

/** What a compound can be; an error as text when no element has its tag. */
type Compound<S extends string, InSvg> =
  HasBadName<S> extends true ? Broken
  : TagOf<S> extends infer T extends string
    ? T extends "" | "*" ? Element
      : InSvg extends true ? (T extends keyof SVGElementTagNameMap ? SVGElementTagNameMap[T] : ByTag<T>)
      : ByTag<T>
    : never;
type ByTag<T extends string> =
  T extends keyof AnyTags ? AnyTags[T]
  : Lowercase<T> extends keyof HTMLTags ? HTMLTags[Lowercase<T>]
  : T extends `${string}-${string}` ? HTMLElement
  : T extends "svg" | "math" ? Element
  : `no element is called ${T}`;

/**
 * One selector of a list: every compound is checked, and the last one is what
 * it finds. `Joined`: a combinator is waiting for its right side. Inside
 * `<svg>`, `a` and `title` are the SVG ones: `InSvg` is whether the next
 * compound is there, and `Beside` whether the last one was, for `+` and `~`.
 */
type Complex<S extends string, Last = never, Joined = true, InSvg = false, Beside = false> =
  S extends ` ${infer Rest}` ? Complex<Rest, Last, Joined, InSvg, Beside>
  : S extends "" ? (Joined extends true ? Broken : Last)
  : S extends `${infer Head} ${infer Rest}` ? Step<Head, Rest, Last, Joined, InSvg, Beside>
  : Step<S, "", Last, Joined, InSvg, Beside>;
type Step<Head extends string, Rest extends string, Last, Joined, InSvg, Beside> =
  Head extends Combinator
    ? (Joined extends true ? Broken : Complex<Rest, Last, true, Head extends "+" | "~" ? Beside : InSvg, Beside>)
    : Compound<Head, InSvg> extends infer Found
      ? Found extends Broken | string ? Found
        : Complex<Rest, Found, false, TagOf<Head> extends "svg" ? true : TagOf<Head> extends "foreignObject" ? false : InSvg, InSvg>
      : never;

/** Every selector of a list. */
type List<S extends string> = S extends `${infer Head},${infer Rest}` ? Complex<Head> | List<Rest> : Complex<S>;

/** The elements a selector can find, `Broken`, or an error as text. */
type Parsed<S extends string> = string extends S ? Element : S extends string
  ? Plain<S> extends infer P ? (P extends string ? List<P> : P extends Opaque ? Element : P) : never
  : never;

/**
 * The element type a selector finds: `HTMLLIElement` for `"ul > li.item"`, the
 * union for a list. `Default` when nothing in the selector says.
 */
export type SelectedElement<S extends string, Default extends Element = Element> =
  Parsed<S> extends infer E ? ([E] extends [Element] ? (Element extends E ? Default : E) : Default) : never;

/**
 * The type of a selector parameter: `S` for a selector that can find something,
 * and for one that can't, text that says why, which the compile error shows.
 */
export type CheckSelector<S extends string> = [Extract<Parsed<S>, Broken | string>] extends [never]
  ? S
  : Extract<Parsed<S>, string> extends infer Why extends string
    ? [Why] extends [never] ? `not a valid selector: ${S}` : Why
    : never;
