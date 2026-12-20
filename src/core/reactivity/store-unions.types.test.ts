/**
 * Stores that hold unions and objects (ROADMAP item 8). A store is typed like
 * the plain object it wraps: a union keeps each member's fields and narrows on
 * its tag, and a writable object field accepts a plain object of its type.
 * Type claims are checked by `bun run test:types` (the @ts-expect-error lines
 * are the gate); the runtime half checks that each claim holds.
 */
import { expect, test } from "bun:test";
import { $, $e, Mut } from "./reactivity";
import { Match } from "../control/control";

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2 ? true : false;
const assertType = <T extends true>(_: T) => {};
/** Type claims that would fail (or mutate) at runtime: checked, never run. */
const typeOnly = (_: () => void) => {};

type Load =
  | { status: "loading" }
  | { status: "ready"; items: string[] }
  | { status: "error"; message: string };

const describeLoad = (l: { readonly status: "loading" } | { readonly status: "ready"; readonly items: readonly string[] } | { readonly status: "error"; readonly message: string }): string =>
  l.status === "ready" ? l.items.join(",") : l.status === "error" ? l.message : "loading";

// =============================================================================
// A field holding a union
// =============================================================================

test("a writable union field keeps each member's fields and narrows on its tag", () => {
  const state = $({ load: { status: "loading" } as Load }, "load");

  const seen: string[] = [];
  const stop = $e(() => {
    const l = state.load;
    if (l.status === "ready") {
      assertType<Equal<typeof l.items, readonly string[]>>(true);
      seen.push(l.items.join(","));
    } else if (l.status === "error") {
      assertType<Equal<typeof l.message, string>>(true);
      seen.push(l.message);
    } else {
      seen.push(l.status);
    }
  });

  state.load = { status: "ready", items: ["a", "b"] };
  state.load = { status: "error", message: "boom" };
  expect(seen).toEqual(["loading", "a,b", "boom"]);
  stop();

  typeOnly(() => {
    // @ts-expect-error a member's fields come with it
    state.load = { status: "ready" };
    // @ts-expect-error "done" is not a status
    state.load = { status: "done" };
    // @ts-expect-error message exists only on the error member
    void state.load.message;
    // @ts-expect-error the member's own keys stay read-only: replace the value instead
    state.load.status = "error";
  });
});

test("a read-only union field narrows the same way", () => {
  const fixed = $({ load: { status: "ready", items: ["a"] } as Load });
  expect(describeLoad(fixed.load)).toBe("a");
  if (fixed.load.status === "ready") {
    assertType<Equal<typeof fixed.load.items, readonly string[]>>(true);
  }
  typeOnly(() => {
    // @ts-expect-error the key is read-only
    fixed.load = { status: "loading" };
  });
});

test("Match reads a union straight from a store field", () => {
  const state = $({ load: { status: "loading" } as Load }, "load");
  const view = Match(() => state.load, "status", {
    loading: () => "…",
    ready: (s) => s.value.items.join(","),
    error: (s) => s.value.message,
  });
  expect(view.value).toBe("…");
  state.load = { status: "ready", items: ["x", "y"] };
  expect(view.value).toBe("x,y");
  state.load = { status: "error", message: "offline" };
  expect(view.value).toBe("offline");
});

test("a nullable object field is a store or null", () => {
  const state = $({ selected: null as { id: number; tags: string[] } | null }, "selected");
  assertType<Equal<typeof state.selected, { readonly id: number; readonly tags: readonly string[] } | null>>(true);
  state.selected = { id: 1, tags: ["new"] };
  expect(state.selected?.id).toBe(1);
  state.selected = null;
  expect(state.selected).toBe(null);
});

// =============================================================================
// Replacing an object field
// =============================================================================

test("a writable object field accepts a plain object of its type", () => {
  const state = $({ user: { name: "Ada", address: { city: "London" } } }, "user");
  // Inferred literals widen at a writable key, as they do for primitives
  assertType<Equal<typeof state.user.name, string>>(true);

  let city = "";
  const stop = $e(() => {
    city = state.user.address.city;
  });
  state.user = { name: "Grace", address: { city: "Arlington" } };
  expect(city).toBe("Arlington");
  stop();

  typeOnly(() => {
    // @ts-expect-error address is required
    state.user = { name: "Grace" };
    // @ts-expect-error the object's own keys stay read-only
    state.user.name = "Grace";
  });
});

test("Mut() stores replace object fields without casts", () => {
  const state = $(Mut({ nested: { count: 0 }, list: { items: ["a"] } }));
  state.nested = { count: 1 };
  state.list = { items: [] };
  expect(state.nested.count).toBe(1);
  expect(state.list.items.length).toBe(0);
});

// =============================================================================
// A store created from a union
// =============================================================================

test("a store created from a union value narrows like the union", () => {
  const fixed = $({ status: "error", message: "boom" } as Load);
  expect(describeLoad(fixed)).toBe("boom");
  assertType<Equal<typeof fixed.$raw, Load>>(true);

  const all = $(Mut({ status: "loading" } as Load));
  if (all.status === "error") {
    // Every member's keys are writable, not just the shared ones
    all.message = "retrying";
  }
  all.status = "loading";
  expect(all.status).toBe("loading");

  typeOnly(() => {
    // @ts-expect-error items exists only on the ready member
    void all.items;
  });
});
