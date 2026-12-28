/**
 * Type tests for selectors, held to what `querySelector` does with them.
 * Checked by `bun run test:types`; `bun test` runs each selector.
 */
import { describe, expect, test } from "bun:test";
import type { CheckSelector, SelectedElement } from "./selector";

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2 ? true : false;
const found = <const S extends string, E>(selector: CheckSelector<S>, _: Equal<SelectedElement<S>, E>, __?: E): string => selector;
/** A selector the compiler must reject: its error is asserted on the line above each call. */
const bad = <const S extends string>(selector: CheckSelector<S>): string => selector;

const i = 3 as number;
const s = ".x" as string;

describe("a selector's type is the element it finds", () => {
  const selectors: string[] = [
    found<"button", HTMLButtonElement>("button", true),
    found<"button.primary#save[type=submit]", HTMLButtonElement>("button.primary#save[type=submit]", true),
    found<"ul.list > li.item-1:first-child", HTMLLIElement>("ul.list > li.item-1:first-child", true),
    found<"ul>li", HTMLLIElement>("ul>li", true),
    found<"  h1 +  p ", HTMLParagraphElement>("  h1 +  p ", true),
    found<"input[type=text], select", HTMLInputElement | HTMLSelectElement>("input[type=text], select", true),
    found<"input[name=\"a b, c > d]\"]", HTMLInputElement>("input[name=\"a b, c > d]\"]", true),
    found<"nav a:not(.active, [href='#'])", HTMLAnchorElement>("nav a:not(.active, [href='#'])", true),
    found<"li:not(:is(.a, .b)):nth-child(2n + 1)", HTMLLIElement>("li:not(:is(.a, .b)):nth-child(2n + 1)", true),
    found<"#app", Element>("#app", true),
    found<".card", Element>(".card", true),
    found<"[data-row]", Element>("[data-row]", true),
    found<"*", Element>("*", true),
    found<"ul > *", Element>("ul > *", true),
    found<"dialog[open]", HTMLDialogElement>("dialog[open]", true),
    found<"my-widget.big", HTMLElement>("my-widget.big", true),
    found<"DIV", HTMLDivElement>("DIV", true),
    found<"svg circle.dot", SVGCircleElement>("svg circle.dot", true),
    found<"linearGradient", SVGLinearGradientElement>("linearGradient", true),
    // <a> inside <svg> is SVG's
    found<"svg a", SVGAElement>("svg a", true),
    // and beside it, HTML's
    found<"svg + a", HTMLAnchorElement>("svg + a", true),
    found<"svg ~ a", HTMLAnchorElement>("svg ~ a", true),
    found<"svg > circle + a", SVGAElement>("svg > circle + a", true),
    found<"div a", HTMLAnchorElement>("div a", true),
    found<"li\nspan", HTMLSpanElement>("li\nspan", true),
  ];
  test("each is one querySelector takes", () => {
    for (const selector of selectors) expect(() => document.querySelector(selector)).not.toThrow();
  });

  test("templates and text known only at run time", () => {
    const item = `li.item-${i}` as const;
    const yes: [Equal<SelectedElement<typeof item>, HTMLLIElement>, Equal<SelectedElement<`#row-${number}`>, Element>, Equal<SelectedElement<`ul.l-${number} > li`>, HTMLLIElement>,
      Equal<SelectedElement<string>, Element>, Equal<SelectedElement<`li.${string}`>, Element>, Equal<SelectedElement<"#x" | "ul">, Element>] = [true, true, true, true, true, true];
    expect([found<typeof item, HTMLLIElement>(item, true), bad(s), bad(`li.${s}`), yes.length]).toEqual(["li.item-3", ".x", "li..x", 6]);
    const none: Equal<SelectedElement<"#app", HTMLElement>, HTMLElement> = true;
    expect(none).toBe(true);
  });
});

describe("a selector that can't find anything is an error", () => {
  test("no element has the tag", () => {
    const wrong = [
      // @ts-expect-error - misspelled
      bad("buton"),
      // @ts-expect-error
      bad("buton.primary"),
      // @ts-expect-error - also where it isn't the element found
      bad("dvi > li"),
      // @ts-expect-error
      bad("li, buton"),
    ];
    expect(wrong).toHaveLength(4);
    const why: [CheckSelector<"ul > buton.big">, CheckSelector<"ul >">] = ["no element is called buton", "not a valid selector: ul >"];
    expect(why).toHaveLength(2);
  });

  const invalid = [
    // @ts-expect-error
    bad(""),
    // @ts-expect-error
    bad("ul >"),
    // @ts-expect-error
    bad("> li"),
    // @ts-expect-error
    bad("ul > > li"),
    // @ts-expect-error
    bad("ul,"),
    // @ts-expect-error
    bad(", ul"),
    // @ts-expect-error
    bad("a[href"),
    // @ts-expect-error
    bad("li:not(.a"),
    // @ts-expect-error
    bad("li)"),
    // @ts-expect-error
    bad("li."),
    // @ts-expect-error
    bad("li..a"),
    // @ts-expect-error - a name can't start with a digit
    bad("#5"),
    // @ts-expect-error
    bad(".2col"),
    // @ts-expect-error
    bad("a{}"),
    // @ts-expect-error
    bad(":::invalid["),
  ];
  test("a browser would throw on each", () => {
    expect(invalid).toHaveLength(15);
  });

  test("an id that is only a number", () => {
    // @ts-expect-error - #3 isn't a selector: use an id that starts with a letter
    expect(bad(`#${i}`)).toBe("#3");
  });
});
