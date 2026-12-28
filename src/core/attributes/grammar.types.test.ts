/**
 * Attribute values with a grammar. Each `@ts-expect-error` line is a value a
 * browser ignores or misreads. The runtime half holds the languages and
 * autofill words to the tables `fia-analyzer` and the audit read.
 */
import { describe, expect, test } from "bun:test";
import { LANG, validAutofill } from "../a11y/aria-data";
import * as el from "../elements/elements";
import type { ElementProps } from "../elements/elements";
import { $, Mut } from "../reactivity/reactivity";
import * as svg from "../svg/svg";
import type { GrammarCheck } from "./grammar";

declare const text: string;
declare const n: number;
declare const flag: boolean;

/** What a wrong value of one prop is told to be; `"ok"` for a correct one. */
type Told<K, N extends string, V, More = unknown> = GrammarCheck<K, { [X in N]: V } & More> extends infer C ? N extends keyof C ? Extract<C[N], string> : "ok" : never;
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
const same = <A, B>(..._: Equal<A, B> extends true ? [] : [expected: B, got: A]): void => {};

describe("values with a grammar (types)", () => {
  test("ids", () => {
    () => {
      el.div({ id: "main" });
      el.div({ id: `item-${n}` });
      el.div({ id: text });
      el.div({ id: $(() => `item-${n}`) });
      // @ts-expect-error an id has no spaces
      el.div({ id: "my id" });
      // @ts-expect-error nor is it empty
      el.div({ id: "" });
      // @ts-expect-error in a signal either
      el.div({ id: $(() => (flag ? "a" : "my id")) });
      el.label({ htmlFor: "email" }, () => {});
      // @ts-expect-error one control
      el.label({ htmlFor: "email phone" }, () => {});
      el.output({ htmlFor: "a b" });
      // @ts-expect-error separated by spaces
      el.output({ htmlFor: "a, b" });
      el.input({ list: "cities", form: "order" });
      // @ts-expect-error
      el.input({ list: "the cities" });
      el.button({ popoverTarget: "menu" }, () => {});
      // @ts-expect-error
      el.button({ popoverTarget: "the menu" }, () => {});
      el.div({ role: "listbox", ariaLabel: "Cities", ariaActiveDescendant: "" });
      // @ts-expect-error
      el.div({ role: "listbox", ariaLabel: "Cities", ariaActiveDescendant: "option 1" });
      el.section({ ariaLabelledBy: "title subtitle" });
      // @ts-expect-error
      el.section({ ariaLabelledBy: "title, subtitle" });
      // @ts-expect-error
      el.section({ "aria-describedby": "title, subtitle" });
      el.td({ headers: "a b" });
      // @ts-expect-error
      el.td({ headers: "a, b" });
      el.img({ src: "/a.png", alt: "A", useMap: "#places" });
      // @ts-expect-error a map is named with a #
      el.img({ src: "/a.png", alt: "A", useMap: "places" });
    };
    same<Told<"div", "id", "my id">, "my-id">();
    same<Told<"section", "ariaLabelledBy", "a, b">, "a b">();
    same<Told<"img", "useMap", "places">, "#places">();
  });

  test("known words", () => {
    () => {
      el.a("/", "Home", { target: "_blank" });
      el.a("/", "Home", { target: "help" });
      // @ts-expect-error opens a window called _blnk
      el.a("/", "Home", { target: "_blnk" });
      el.iframe({ title: "Ad", src: "/ad", sandbox: "allow-scripts allow-forms" });
      el.iframe({ title: "Ad", src: "/ad", sandbox: "" });
      // @ts-expect-error
      el.iframe({ title: "Ad", src: "/ad", sandbox: "allow-scripts alow-forms" });
      el.video({ controlsList: "nodownload nofullscreen" });
      // @ts-expect-error
      el.video({ controlsList: "nodownload nofulscreen" });
      el.form({ acceptCharset: "UTF-8" }, () => {});
      // @ts-expect-error
      el.form({ acceptCharset: "latin1" }, () => {});
      el.input({ autocomplete: "section-gift shipping street-address" });
      el.input({ autocomplete: "username webauthn" });
      el.input({ autocomplete: text });
      // @ts-expect-error
      el.input({ autocomplete: "shipping town" });
      // @ts-expect-error
      el.input({ autocomplete: "e-mail" });
      // @ts-expect-error the field comes last
      el.input({ autocomplete: "email shipping" });
    };
    same<Told<"a", "target", "_blnk">, "_blank" | "_self" | "_parent" | "_top">();
  });

  test("autofill words are those of the audit", () => {
    const right = ["on", "off", "", "email", "Shipping Postal-Code", "section-a billing home tel", "username webauthn"] as const;
    const wrong = ["e-mail", "webauthn", "shipping", "shipping town", "email shipping", "on email"] as const;
    same<Told<"input", "autocomplete", (typeof right)[number]>, "ok">();
    for (const value of right) expect([value, validAutofill(value)]).toEqual([value, true]);
    type Passed<V> = V extends string ? Told<"input", "autocomplete", V> extends "ok" ? V : never : never;
    same<Passed<(typeof wrong)[number]>, never>();
    for (const value of wrong) expect([value, validAutofill(value)]).toEqual([value, false]);
  });

  test("languages, by the audit's rule", () => {
    () => {
      el.p("Bonjour", { lang: "fr-FR" });
      el.p("?", { lang: "" });
      // @ts-expect-error
      el.p("Bonjour", { lang: "fr_FR" });
      // @ts-expect-error the page has a language
      el.html({ lang: "" }, () => {});
      // @ts-expect-error
      el.html({ lang: "english!" }, () => {});
      // @ts-expect-error
      el.a("/fr", "Français", { hreflang: "fr_FR" });
      // @ts-expect-error
      svg.text({ lang: "fr_FR" }, "Bonjour");
    };
    same<Told<"p", "lang", "fr_FR">, "fr-FR">();
    const right = ["en", "EN-us", "gsw", "zh-Hant-TW", "x-default", "i-klingon", "english", "de-1996"] as const;
    const wrong = ["e", "engl", "fr_FR", "english!", "en-", "en--US", "-en", "e1", "en-internationally", "internationally"] as const;
    same<Told<"a", "hreflang", (typeof right)[number]>, "ok">();
    for (const value of right) expect([value, LANG.test(value)]).toEqual([value, true]);
    type Passed<V> = V extends string ? Told<"a", "hreflang", V> extends "ok" ? V : never : never;
    same<Passed<(typeof wrong)[number]>, never>();
    for (const value of wrong) expect([value, LANG.test(value)]).toEqual([value, false]);
  });

  test("MIME types, accepted files and hashes", () => {
    () => {
      el.a("/a.pdf", "PDF", { type: "application/pdf" });
      // @ts-expect-error
      el.a("/a.pdf", "PDF", { type: "pdf" });
      el.embed({ src: "/a.svg", type: "image/svg+xml" });
      // @ts-expect-error
      el.embed({ src: "/a.svg", type: "image/" });
      el.input({ type: "file", accept: ".pdf, image/*,application/msword" });
      // @ts-expect-error
      el.input({ type: "file", accept: "pdf, image/*" });
      // The other types stay lists of their own
      el.ol({ type: "a" });
      el.button({ type: "submit" }, () => {});
    };
    same<Told<"source", "type", 'video/mp4; codecs="avc1.42E01E, mp4a.40.2"'>, "ok">();
    same<Told<"input", "accept", "pdf, image/*">, ".pdf, image/*">();
    same<Told<"input", "accept", "image/*, *.png">, "image/*, .png">();
    same<Told<"input", "accept", "image">, "image/*">();
    same<Told<"input", "accept", "*">, `leave accept out to take any file${string}`>();
    same<Told<"input", "accept", "*/*">, `leave accept out to take any file${string}`>();
    // @ts-expect-error - no extension, though it starts like one
    void (() => el.input({ type: "file", accept: ".*" }));
    same<Told<"script", "integrity", "sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=">, "ok">();
    same<Told<"script", "integrity", "sha256-47DEQpj8HBSa">, `a sha256 hash has 44 characters of base64${string}`>();
    same<Told<"script", "integrity", "md5-abc">, `${"sha256" | "sha384" | "sha512"}-${string}`>();
  });

  test("dates and times", () => {
    () => {
      el.time("Saturday", { dateTime: "2026-01-31" });
      // @ts-expect-error
      el.time("Saturday", { dateTime: "31/01/2026" });
      // @ts-expect-error
      el.time("Monday", { dateTime: "2026-1-5" });
      el.input({ type: "date", min: "2026-01-01", value: "" });
      // @ts-expect-error
      el.input({ type: "date", min: "01/01/2026" });
      // @ts-expect-error there is no 30 February
      el.input({ type: "date", value: "2026-02-30" });
      // @ts-expect-error a time, not a date
      el.input({ type: "time", value: "2026-02-20" });
      // A text input takes any text
      el.input({ value: "01/01/2026" });
      el.input({ type: "number", min: "1" });
      el.input({ type: "date", value: $(Mut(text)) });
    };
    type Right =
      | "2026" | "12026" | "2026-02" | "2026-02-28" | "2024-02-29" | "02-28" | "2026-W53" | "09:05" | "09:05:59" | "09:05:59.123"
      | "2026-02-28T09:05" | "2026-02-28 09:05" | "2026-02-28T09:05Z" | "2026-02-28T09:05:01+02:00" | "2026-02-28 09:05-0800"
      | "Z" | "+02:00" | "-0800" | "PT4H18M3S" | "P2D" | "P1DT12H" | "PT1.5S" | "4h 18m 3s" | "2 w" | " 2026-02-28 ";
    type Wrong =
      | "" | "26" | "0000" | "2026-13" | "2026-04-31" | "2026-W54" | "24:00" | "9:05" | "09:60" | "09:05:59.1234" | "2026-02-28T" | "T09:05"
      | "2026-02-28T09:05+2" | "today" | "P" | "PT" | "P1H" | "P1Y" | "PT1.5H" | "4 hours" | "2026/02/28";
    type Passed<K, V> = V extends string ? Told<K, "dateTime", V> extends "ok" ? V : never : never;
    same<Exclude<Right, Passed<"time", Right>>, never>();
    same<Passed<"time", Wrong>, never>();
    // An edit happened on a day, or at a moment
    same<Passed<"ins", Right>, "2026-02-28" | "2024-02-29" | " 2026-02-28 " | "2026-02-28T09:05Z" | "2026-02-28T09:05:01+02:00" | "2026-02-28 09:05-0800">();
    same<Told<"input", "value", "2026-02", { type: "month" }>, "ok">();
    same<Told<"input", "value", "2026-W09", { type: "week" }>, "ok">();
    same<Told<"input", "value", "9am", { type: "datetime-local" }>, "2026-01-31T13:30">();
  });

  test("colours", () => {
    () => {
      el.input({ type: "color", value: "#0066cc" });
      // @ts-expect-error shows black
      el.input({ type: "color", value: "red" });
      el.input({ type: "color", alpha: true, value: "oklch(60% 0.2 250 / 50%)" });
      // @ts-expect-error
      el.input({ type: "color", alpha: true, value: "redd" });
    };
    same<Told<"input", "value", "#06c", { type: "color" }>, "#0066cc">();
  });

  test("image candidates", () => {
    () => {
      el.img({ src: "/a.jpg", alt: "A", srcset: "/a.jpg 400w, /b.jpg 800w", sizes: "(min-width: 40rem) 50vw, 100vw" });
      // @ts-expect-error
      el.img({ src: "/a.jpg", alt: "A", srcset: "/a.jpg 400px, /b.jpg 800w" });
      // @ts-expect-error
      el.img({ src: "/a.jpg", alt: "A", srcset: "/a.jpg 400w", sizes: "50%" });
    };
    type Right =
      | "/a.jpg" | "/a.jpg, /b.jpg 2x" | "/a.jpg 1x, /b.jpg 1.5x" | "/a.jpg 1x,/b.jpg 2x" | "/a.jpg 1x , /b.jpg 2x"
      | "/w_400,h_300/a.jpg 400w, /w_800,h_600/a.jpg 800w" | "data:image/png;base64,AAAA 1x, /b.jpg 2x";
    type Wrong = "/a.jpg 400" | "/a.jpg 1x, /b.jpg 800w" | "/a.jpg 400w /b.jpg 800w" | "/a.jpg 1.5w";
    type Passed<N extends string, V> = V extends string ? Told<"img", N, V> extends "ok" ? V : never : never;
    same<Exclude<Right, Passed<"srcset", Right>>, never>();
    same<Passed<"srcset", Wrong>, never>();
    same<Told<"img", "srcset", "/a.jpg 1x, /b.jpg 800w">, "/a.jpg 1x, /b.jpg 2x">();
    type RightSizes = "100vw" | "calc(100vw - 2rem)" | "auto" | "auto, 100vw" | "(min-width: 40rem) and (orientation: landscape) 50vw, 20rem" | "not (min-width: 40rem) 100vw, 50vw";
    type WrongSizes = "" | "50" | "50%" | "100vw, 50vw" | "screen 50vw, 100vw" | "(min-width 40rem) 50vw, 100vw";
    same<Exclude<RightSizes, Passed<"sizes", RightSizes>>, never>();
    same<Passed<"sizes", WrongSizes>, never>();
    same<Told<"img", "sizes", "(min-width: 40rem) 50%, 100vw">, "(min-width: 40rem) 50vw, 100vw">();
  });

  test("coordinates", () => {
    () => {
      el.area({ href: "/a", alt: "A", shape: "circle", coords: "50,50,25" });
      // @ts-expect-error a circle has a centre and a radius
      el.area({ href: "/a", alt: "A", shape: "circle", coords: "50,50" });
      // @ts-expect-error a rectangle, without a shape
      el.area({ href: "/a", alt: "A", coords: "50,50,25" });
      el.area({ href: "/a", alt: "A", shape: "poly", coords: "0,0, 10,0, 5,10" });
      // @ts-expect-error pairs
      el.area({ href: "/a", alt: "A", shape: "poly", coords: "0,0,10,0,5,10,3" });
      svg.svg({ viewBox: "0 0 24 24" });
      svg.svg({ viewBox: "-12, -12, 24, 24.5" });
      svg.svg({ viewBox: `0 0 ${n} ${n}` });
      // @ts-expect-error
      svg.svg({ viewBox: "0 0 24" });
      // @ts-expect-error
      svg.svg({ viewBox: "0 0 -24 24" });
      // @ts-expect-error
      svg.svg({ viewBox: "0 0 24px 24px" });
    };
  });

  test("props passed on, and handlers next to a value", () => {
    () => {
      const Card = (props: ElementProps<"div">) => el.div(props);
      const Field = (props: { id: string; lang?: string }) => el.input({ ...props, type: "text" });
      const When = (props: { at?: string }) => el.time("then", { ...(props.at === undefined ? {} : { dateTime: props.at }) });
      Card({ id: text });
      Field({ id: text });
      When({});
      el.button({ id: "save", style: { color: "red" }, onclick: (e) => { const x: number = e.clientX; void x; } }, () => {});
      // @ts-expect-error only the id: the handler's event keeps its type
      el.button({ id: "my id", onclick: (e) => { const x: number = e.clientX; void x; } }, () => {});
    };
  });
});
