/**
 * Type tests for `rel`: which values each element takes follows MDN's table
 * (https://developer.mozilla.org/docs/Web/HTML/Reference/Attributes/rel), plus
 * Apple's icons on `<link>` and Google's `ugc` and `sponsored` on `<a>`.
 *
 * Type claims are enforced by `bun run test:types` (tsconfig.tests.json);
 * runtime assertions run under `bun run test`.
 */
import { describe, expect, test } from "bun:test";
import { a, area, form, link } from "./elements";
import type { AnchorRelToken, FormRelToken, LinkRel } from "../attributes/elements/enums";
import type { LinkAttrs } from "../attributes/elements/head";
import { $, Mut, type Signal } from "../reactivity/reactivity";
import { popExecutionContext, pushExecutionContext } from "../context/context";

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2 ? true : false;
const assertType = <T extends true>(_: T) => {};
type Values<T> = T extends Signal<infer U> ? Exclude<U, null | undefined> : T;

/** Each row of MDN's table: where the value is allowed. */
type OnAll = "help" | "license" | "next" | "prev" | "search";
type OnLinkAndAnchor = "alternate" | "author" | "me" | "privacy-policy" | "terms-of-service";
type OnLinkOnly =
  | "canonical" | "compression-dictionary" | "dns-prefetch" | "expect" | "icon" | "manifest"
  | "modulepreload" | "pingback" | "preconnect" | "prefetch" | "preload" | "prerender" | "stylesheet";
type OnAnchorAndForm = "external" | "nofollow" | "noopener" | "noreferrer" | "opener";
type OnAnchorOnly = "bookmark" | "tag";

describe("rel follows MDN's table", () => {
  test("each element takes its values and no others", () => {
    assertType<Equal<LinkRel, OnAll | OnLinkAndAnchor | OnLinkOnly
      | "alternate stylesheet" | "apple-touch-icon" | "apple-touch-icon-precomposed" | "mask-icon">>(true);
    assertType<Equal<Values<LinkAttrs["rel"]>, LinkRel>>(true);
    assertType<Equal<AnchorRelToken, OnAll | OnLinkAndAnchor | OnAnchorAndForm | OnAnchorOnly | "sponsored" | "ugc">>(true);
    assertType<Equal<FormRelToken, OnAll | OnAnchorAndForm>>(true);
    expect(true).toBe(true);
  });
});

describe("<link> rel", () => {
  test("accepts me, compression-dictionary and the deprecated prerender", () => {
    // Detached: happy-dom fetches some links in the document
    pushExecutionContext(document.createDocumentFragment());
    try {
      expect(link({ rel: "me", href: "https://social.example/@ada" }).getAttribute("rel")).toBe("me");
      expect(link({ rel: "compression-dictionary", href: "/app.dict" }).getAttribute("rel")).toBe("compression-dictionary");
      expect(link({ rel: "prerender", href: "/next" }).getAttribute("rel")).toBe("prerender");
    } finally {
      popExecutionContext();
    }
  });

  test("rejects values that mean nothing on a link", () => {
    // @ts-expect-error "shortcut" is non-conforming and ignored: write "icon"
    if (false) link({ rel: "shortcut icon", href: "/favicon.ico" });
    // @ts-expect-error for <a> and <area>
    if (false) link({ rel: "tag", href: "/tags/fia" });
    // @ts-expect-error for <a> and <area>
    if (false) link({ rel: "bookmark", href: "/post" });
    // @ts-expect-error for <a>, <area> and <form>
    if (false) link({ rel: "nofollow", href: "/post" });
    // @ts-expect-error nothing is fetched for a link to a profile
    if (false) link({ rel: "me", href: "/me", integrity: "sha384-AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA" });
    expect(true).toBe(true);
  });
});

describe("<a>, <area> and <form> rel", () => {
  test("accepts lists of known words, signals and text known only at run time", () => {
    const fromConfig: string = "noopener";
    const external = true as boolean;
    const reactive = $(Mut<"noopener" | "nofollow ugc" | null>("nofollow ugc"));
    const all = [
      a({ rel: "noopener", href: "/x", textContent: "x" }),
      a({ rel: "noopener noreferrer", href: "/x" }, () => {}),
      a("/x", "x", { rel: "nofollow ugc sponsored" }),
      a({ rel: "me", href: "/x", textContent: "x" }),
      a({ rel: external ? "noopener" : "", href: "/x", textContent: "x" }),
      a({ rel: fromConfig, href: "/x", textContent: "x" }),
      a({ rel: `noopener ${fromConfig}`, href: "/x", textContent: "x" }),
      a({ rel: reactive, href: "/x", textContent: "x" }),
      area({ rel: "tag noopener", href: "/x", alt: "x", shape: "default" }),
      form({ rel: "noopener search" }),
      form({ rel: "external" }, () => {}),
      form({ rel: fromConfig }),
    ];
    expect(all[1]!.getAttribute("rel")).toBe("noopener noreferrer");
    expect(all[7]!.getAttribute("rel")).toBe("nofollow ugc");
    expect(all[8]!.getAttribute("rel")).toBe("tag noopener");
    expect(all[9]!.getAttribute("rel")).toBe("noopener search");
  });

  test("handlers beside rel and style keep their event types", () => {
    const seen: string[] = [];
    const el = a("/x", "x", {
      rel: "noopener",
      style: { color: "red" },
      onmouseover: (e) => { assertType<Equal<typeof e.clientX, number>>(true); seen.push(e.type); },
    });
    form({ rel: "search", style: { color: "red" }, onsubmit: (e) => { assertType<Equal<typeof e.submitter, HTMLElement | null>>(true); } });
    el.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    expect(seen).toEqual(["mouseover"]);
  });

  test("rejects a wrong word anywhere in the list", () => {
    // @ts-expect-error misspelled
    if (false) a({ rel: "nofolow", href: "/x", textContent: "x" });
    // @ts-expect-error misspelled after a correct word
    if (false) a({ rel: "noopener noreferer", href: "/x" }, () => {});
    // @ts-expect-error misspelled, with the href and text first
    if (false) a("/x", "x", { rel: "no-opener" });
    // @ts-expect-error words are separated by spaces
    if (false) a({ rel: "noopener, noreferrer", href: "/x", textContent: "x" });
    // @ts-expect-error for <link>
    if (false) a({ rel: "stylesheet", href: "/x", textContent: "x" });
    // @ts-expect-error for <link>
    if (false) area({ rel: "canonical", href: "/x", alt: "x", shape: "default" });
    // @ts-expect-error one of the signal's values is misspelled
    if (false) a({ rel: $(Mut<"noopener" | "nofolow">("noopener")), href: "/x", textContent: "x" });
    // @ts-expect-error for <a> and <area>
    if (false) form({ rel: "bookmark" });
    // @ts-expect-error for <a>
    if (false) form({ rel: "noopener ugc" }, () => {});
    expect(true).toBe(true);
  });
});
