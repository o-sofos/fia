import { describe, expect, test } from "bun:test";
import { button, div, p } from "./elements/elements";
import { mount, hydrate } from "./mount";
import { Portal } from "./control/control";
import { closest, query, queryAll, type QueryError } from "./query";
import type { Result } from "./result/result";
import { render } from "../testing/mod";

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2 ? true : false;
const assertType = <T extends true>(_: T) => {};

describe("query and queryAll", () => {
  test("query finds matching elements with narrowed tag types", () => {
    const view = render(() =>
      div({ id: "panel" }, () => {
        button("Save");
        p("Ready");
      }),
    );
    const btn = query("button", view.container);
    assertType<Equal<typeof btn, Result<HTMLButtonElement, QueryError>>>(true);
    expect(btn.ok).toBe(true);
    if (btn.ok) expect(btn.value.textContent).toBe("Save");

    const byId = query("#panel");
    assertType<Equal<typeof byId, Result<Element, QueryError>>>(true);
    expect(byId.ok).toBe(true);
    view.dispose();
  });

  test("query returns not-found and invalid-selector Results without throwing", () => {
    const missing = query("#does-not-exist");
    expect(missing.ok).toBe(false);
    if (!missing.ok) {
      expect(missing.error.kind).toBe("not-found");
      expect(missing.error.selector).toBe("#does-not-exist");
    }

    // @ts-expect-error not a selector; text from elsewhere can still be one like it
    const bad = query(":::invalid[");
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.error.kind).toBe("invalid-selector");
      expect(bad.error.selector).toBe(":::invalid[");
      if (bad.error.kind === "invalid-selector") expect(bad.error.cause).toBeDefined();
    }
  });

  test("queryAll returns an array on match/empty and invalid-selector on bad syntax", () => {
    const view = render(() =>
      div(() => {
        p("a");
        p("b");
      }),
    );
    const ps = queryAll("p", view.container);
    assertType<Equal<typeof ps, Result<HTMLParagraphElement[], Extract<QueryError, { readonly kind: "invalid-selector" }>>>>(true);
    expect(ps.ok).toBe(true);
    if (ps.ok) expect(ps.value.map((el) => el.textContent)).toEqual(["a", "b"]);

    const empty = queryAll(".none", view.container);
    expect(empty.ok).toBe(true);
    if (empty.ok) expect(empty.value).toEqual([]);

    // @ts-expect-error not a selector
    const bad = queryAll(":::invalid[", view.container);
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.error.kind).toBe("invalid-selector");
    view.dispose();
  });

  test("the selector decides the type, and a wrong one doesn't compile", () => {
    const view = render(() => {
      div({ id: "list", class: "list" }, () => {
        for (const n of [1, 2]) p(`Item ${n}`, { class: `item-${n}` });
      });
      button("Save", { type: "button" });
    });
    const second = query("div.list > p.item-2", view.container);
    assertType<Equal<typeof second, Result<HTMLParagraphElement, QueryError>>>(true);
    expect(second.ok && second.value.textContent).toBe("Item 2");
    const n = 1 as number;
    const nth = query(`p.item-${n}`);
    assertType<Equal<typeof nth, Result<HTMLParagraphElement, QueryError>>>(true);
    expect(nth.ok && nth.value.textContent).toBe("Item 1");
    const either = queryAll("p, button", view.container);
    assertType<Equal<typeof either, Result<(HTMLParagraphElement | HTMLButtonElement)[], Extract<QueryError, { readonly kind: "invalid-selector" }>>>>(true);
    expect(either.ok && either.value.length).toBe(3);
    // @ts-expect-error no element is called "buton"
    expect(query("buton.primary").ok).toBe(false);
    // @ts-expect-error the type comes from the selector: query("input#list")
    if (false) query<HTMLInputElement>("#list");
    // @ts-expect-error the element is only there once `ok` says so
    expect(second.value).toBeDefined();

    // The test harness types its selectors the same way
    assertType<Equal<ReturnType<typeof first>, HTMLParagraphElement>>(true);
    function first() { return view.get("div > p"); }
    assertType<Equal<ReturnType<typeof list>, HTMLElement | null>>(true);
    function list() { return view.query("#list"); }
    expect([first().textContent, list()?.id, view.all("p").length]).toEqual(["Item 1", "list", 2]);
    view.dispose();
  });

  test("closest finds the nearest element around, as a Result", () => {
    const view = render(() => div({ class: "card" }, () => p(() => button("Save", { type: "button" }))));
    const start = view.get("button");
    const card = closest("div.card", start);
    assertType<Equal<typeof card, Result<HTMLDivElement, QueryError>>>(true);
    expect(card.ok && card.value.className).toBe("card");
    const self = closest("button", start);
    expect(self.ok && self.value).toBe(start);
    const none = closest("dialog", start);
    expect(none.ok ? null : none.error).toEqual({ kind: "not-found", selector: "dialog" });
    const bad = closest(":::invalid[" as string, start);
    expect(bad.ok ? null : bad.error.kind).toBe("invalid-selector");
    view.dispose();
  });

  test("mount, hydrate, and Portal return Err instead of throwing on invalid CSS selector syntax", () => {
    // Selectors that arrive as data: a literal like these doesn't compile
    const [badMount, badHydrate, badPortal]: [string, string, string] = [":::bad-mount[", ":::bad-hydrate[", ":::bad-portal["];
    const m = mount(() => div(), badMount);
    expect(m.ok).toBe(false);
    if (!m.ok) {
      expect(m.error.code).toBe("E101");
      expect(m.error.cause).toBeDefined();
    }

    const h = hydrate(() => div(), badHydrate);
    expect(h.ok).toBe(false);
    if (!h.ok) {
      expect(h.error.code).toBe("E101");
      expect(h.error.cause).toBeDefined();
    }

    const pRes = Portal(badPortal, () => p("x"));
    expect(pRes.ok).toBe(false);
    if (!pRes.ok) {
      expect(pRes.error.code).toBe("E103");
      expect(pRes.error.cause).toBeDefined();
    }
  });
});
