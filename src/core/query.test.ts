import { describe, expect, test } from "bun:test";
import { button, div, p } from "./elements/elements";
import { mount, hydrate } from "./mount";
import { Portal } from "./control/control";
import { query, queryAll, type QueryError } from "./query";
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

    const bad = queryAll(":::invalid[", view.container);
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.error.kind).toBe("invalid-selector");
    view.dispose();
  });

  test("mount, hydrate, and Portal return Err instead of throwing on invalid CSS selector syntax", () => {
    const m = mount(() => div(), ":::bad-mount[");
    expect(m.ok).toBe(false);
    if (!m.ok) {
      expect(m.error.code).toBe("E101");
      expect(m.error.cause).toBeDefined();
    }

    const h = hydrate(() => div(), ":::bad-hydrate[");
    expect(h.ok).toBe(false);
    if (!h.ok) {
      expect(h.error.code).toBe("E101");
      expect(h.error.cause).toBeDefined();
    }

    const pRes = Portal(":::bad-portal[", () => p("x"));
    expect(pRes.ok).toBe(false);
    if (!pRes.ok) {
      expect(pRes.error.code).toBe("E103");
      expect(pRes.error.cause).toBeDefined();
    }
  });
});
