/**
 * Type tests for media queries (css/media-query.ts): the `media` of `<link>`,
 * `<style>`, `<source>` and `<meta name="theme-color">`. Which queries are
 * right follows what Chromium and Firefox do with them.
 *
 * Type claims are enforced by `bun run test:types` (tsconfig.tests.json);
 * runtime assertions run under `bun run test`.
 */
import { describe, expect, test } from "bun:test";
import { link, meta, source, style } from "../elements/elements";
import { popExecutionContext, pushExecutionContext } from "../context/context";
import { $, Mut } from "../reactivity/reactivity";
import type { CheckMediaQuery } from "./media-query";

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2 ? true : false;
const assertType = <T extends true>(_: T) => {};
/** A correct query resolves to itself. */
const accepts = <const Q extends readonly string[]>(..._: Q & { [I in keyof Q]: CheckMediaQuery<Q[I]> }) => {};
/** What a wrong query should have been, and that this is correct itself. */
type Fix<Q extends string, F extends string> = Equal<CheckMediaQuery<Q>, F> extends true ? Equal<CheckMediaQuery<F>, F> : false;

describe("media queries", () => {
  test("accepts what browsers read", () => {
    accepts(
      "", "all", "print", "SCREEN", "only screen", "not print", "screen, print",
      "(prefers-color-scheme: dark)", "(prefers-reduced-motion)", "(orientation:landscape)", "( min-width : 600px )",
      "(min-width: 0)", "(width: 37.5em)", "(max-width: 1023.98px)", "(height: 10Q)", "(min-width: calc(40rem + 1px))", "(min-width: max(1px, 2px)), print",
      "(aspect-ratio: 16/9)", "(min-aspect-ratio: 16 / 9)", "(aspect-ratio: 1.5)", "(min-resolution: 2dppx)", "(resolution >= 1.5x)", "(min-resolution: 192dpi)",
      "(color)", "(min-color-index: 256)", "(grid: 0)", "(display-mode: window-controls-overlay)",
      "(width >= 600px)", "(600px<=width<900px)", "(900px > width > 600px)", "(width=600px)",
      "(hover: hover) and (pointer: fine)", "(hover)and (pointer)", "(width > 1px) or (height > 1px) or (hover)",
      "not (hover)", "not ((hover) and (pointer))", "((hover) or (pointer: fine)) and (width > 1px)", "(not (hover)) and (pointer)",
      "screen and (min-width: 1px) and (max-width: 2px)", "screen and not (hover)", "screen and ((hover) or (pointer))", "Only Screen AND (Min-Width: 1PX)",
      "screen\n  and (min-width: 40rem)",
    );
    expect(true).toBe(true);
  });

  test("passes what it can't judge", () => {
    accepts(
      "(-webkit-min-device-pixel-ratio: 2)", "(min--moz-device-pixel-ratio: 2)", "(-webkit-transform-3d)", "(--wide)",
      "(min-width: env(--bp))", "supports(display: grid) and (hover)", "(min-width: 1px) /* phones */",
    );
    assertType<Equal<CheckMediaQuery<string>, string>>(true);
    assertType<Equal<CheckMediaQuery<`(min-width: ${number}px)`>, `(min-width: ${number}px)`>>(true);
  });

  test("a wrong feature or value resolves to the right ones", () => {
    assertType<Fix<"(prefer-color-scheme: dark)", "(prefers-color-scheme: dark)">>(true);
    assertType<Fix<"(prefers-color-scheme: drak)", "(prefers-color-scheme: dark)" | "(prefers-color-scheme: light)">>(true);
    assertType<Fix<"(orientation: sideways)", "(orientation: portrait)" | "(orientation: landscape)">>(true);
    assertType<Fix<"(landscape)", "(orientation: landscape)">>(true);
    assertType<Fix<"(min-width: 600)", "(min-width: 600px)" | "(min-width: 600rem)">>(true);
    assertType<Fix<"(min-width: 600 px)", "(min-width: 600px)">>(true);
    assertType<Fix<"(min-width 600px)", "(min-width: 600px)">>(true);
    assertType<Fix<"(min-width: var(--bp))", "(min-width: 600px)" | "(min-width: 40rem)">>(true);
    assertType<Fix<"(max-width: 60%)", "(max-width: 600px)" | "(max-width: 40rem)">>(true);
    assertType<Fix<"(min-width)", "(min-width: 600px)" | "(min-width: 40rem)">>(true);
    assertType<Fix<"(aspect-ratio: 16:9)", "(aspect-ratio: 16/9)">>(true);
    assertType<Fix<"(min-resolution: 2)", "(min-resolution: 2dppx)">>(true);
    assertType<Fix<"(min-color: 1.5)", "(min-color: 1)">>(true);
  });

  test("a wrong comparison resolves to the right ones", () => {
    assertType<Fix<"(width => 600px)", "(width >= 600px)">>(true);
    assertType<Fix<"(width == 600px)", "(width = 600px)">>(true);
    assertType<Fix<"(min-width >= 600px)", "(width >= 600px)">>(true);
    assertType<Fix<"(400px <= width >= 700px)", "(400px <= width <= 700px)">>(true);
    assertType<Fix<"(400 < width < 700px)", "(400px < width < 700px)" | "(400rem < width < 700px)">>(true);
    assertType<Fix<"(orientation = portrait)", "(orientation: portrait)" | "(orientation: landscape)">>(true);
  });

  test("a wrong structure resolves to the right one", () => {
    assertType<Fix<"sceen", "all" | "print" | "screen">>(true);
    assertType<Fix<"tv", "all" | "print" | "screen">>(true);
    assertType<Fix<"sceen and (hover)", "all and (hover)" | "print and (hover)" | "screen and (hover)">>(true);
    assertType<Fix<"min-width: 600px", "(min-width: 600px)">>(true);
    assertType<Fix<"screen and min-width: 600px", "screen and (min-width: 600px)">>(true);
    assertType<Fix<"screen and(min-width: 600px)", "screen and (min-width: 600px)">>(true);
    assertType<Fix<"(hover)and(pointer)", "(hover) and (pointer)">>(true);
    assertType<Fix<"(hover)(pointer)", "(hover) and (pointer)">>(true);
    assertType<Fix<"screen (hover)", "screen and (hover)">>(true);
    assertType<Fix<"only (hover)", "(hover)">>(true);
    assertType<Fix<"not(hover)", "not (hover)">>(true);
    assertType<Fix<"screen or (hover)", "screen, (hover)">>(true);
    assertType<Fix<"(hover) and (pointer) or (grid)", "((hover) and (pointer)) or (grid)">>(true);
    assertType<Fix<"screen and (hover) or (pointer)", "screen and ((hover) or (pointer))">>(true);
    assertType<Fix<"not (hover) and (pointer)", "not ((hover) and (pointer))">>(true);
    assertType<Fix<"(hover) and not (pointer)", "(hover) and (not (pointer))">>(true);
    assertType<Fix<"(min-width: 600px", "(min-width: 600px)">>(true);
    assertType<Fix<"(min-width: 600px))", "(min-width: 600px)">>(true);
    // Every query of a list, and every group, is checked
    assertType<Fix<"print, (min-width: 600 px), screen", "print, (min-width: 600px), screen">>(true);
    assertType<Fix<"screen and ((hover) or (min-width: 600 px))", "screen and ((hover) or (min-width: 600px))">>(true);
  });
});

describe("the media attribute", () => {
  test("accepts a query, a signal and text known only at run time", () => {
    const fromConfig: string = "(min-width: 600)";
    const wide = 40;
    const dark = true as boolean;
    const reactive = $(Mut<"print" | "screen">("print"));
    pushExecutionContext(document.createDocumentFragment());
    try {
      const all = [
        link({ rel: "stylesheet", href: "/print.css", media: "print" }),
        link({ rel: "stylesheet", href: "/app.css", media: "" }),
        link({ rel: "icon", href: "/dark.svg", media: dark ? "(prefers-color-scheme: dark)" : "all" }),
        link({ rel: "stylesheet", href: "/wide.css", media: `(min-width: ${wide}rem)` }),
        link({ rel: "stylesheet", href: "/wide.css", media: fromConfig }),
        meta({ name: "theme-color", content: "#000", media: "(prefers-color-scheme: dark)" }),
        source({ srcset: "/wide.avif", media: "(width >= 60rem)" }),
        style("body { margin: 0; }", { media: reactive }),
        style({ body: { margin: 0 } }, { media: "screen and (orientation: landscape)" }),
      ];
      expect(all.map((el) => el.getAttribute("media"))).toEqual([
        "print", "", "(prefers-color-scheme: dark)", "(min-width: 40rem)", "(min-width: 600)",
        "(prefers-color-scheme: dark)", "(width >= 60rem)", "print", "screen and (orientation: landscape)",
      ]);
    } finally {
      popExecutionContext();
    }
  });

  test("rejects a query no browser applies, on each element", () => {
    // @ts-expect-error misspelled feature
    if (false) link({ rel: "stylesheet", href: "/dark.css", media: "(prefer-color-scheme: dark)" });
    // @ts-expect-error a length needs a unit
    if (false) link({ rel: "preload", as: "style", href: "/wide.css", media: "(min-width: 600)" });
    // @ts-expect-error one of the two is wrong
    if (false) link({ rel: "stylesheet", href: "/a.css", media: (true as boolean) ? "print" : "sceen" });
    // @ts-expect-error not a color scheme
    if (false) meta({ name: "theme-color", content: "#000", media: "(prefers-color-scheme: black)" });
    // @ts-expect-error `and(` is read as a function
    if (false) source({ srcset: "/wide.avif", media: "screen and(min-width: 60rem)" });
    // @ts-expect-error no such orientation
    if (false) style("body { margin: 0; }", { media: "(orientation: sideways)" });
    // @ts-expect-error with rules
    if (false) style({ body: { margin: 0 } }, { media: "(width => 60rem)" });
    // @ts-expect-error with props only
    if (false) style({ media: "min-width: 60rem" });
    // @ts-expect-error one of the signal's values is wrong
    if (false) style("", { media: $(Mut<"print" | "(min-width: 600)">("print")) });
    expect(true).toBe(true);
  });
});
