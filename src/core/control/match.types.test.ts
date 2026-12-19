/**
 * Match type gates: case names, coverage, result inference and narrowing.
 * Type claims are checked by `bun run test:types` (the @ts-expect-error lines
 * are the gate). Calls that must not compile are wrapped in `typeOnly`, so
 * they are type-checked but never run; the rest also run and check that the
 * runtime agrees with the types.
 */
import { expect, test } from "bun:test";
import { Match } from "./control";
import { $, Mut, type Signal } from "../reactivity/reactivity";

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2 ? true : false;
const assertType = <T extends true>(_: T) => {};
/** Type-check `fn` without running it. */
const typeOnly = (_fn: () => void) => {};

type Status = "idle" | "loading" | "error";

test("a finite union must list every case unless _ is given", () => {
  const status = $(Mut<Status>("idle"));

  const label = Match(status, { idle: () => "i", loading: () => "l", error: () => "e" });
  assertType<Equal<typeof label, Signal<string>>>(true);
  expect(label.value).toBe("i");

  const withDefault = Match(status, { idle: () => "i", _: () => "other" });
  status.value = "error";
  expect(withDefault.value).toBe("other");

  typeOnly(() => {
    // @ts-expect-error "error" is missing and there is no _
    Match(status, { idle: () => 1, loading: () => 2 });
  });
});

test("a case name must be a value of the matched type", () => {
  const status = $(Mut<Status>("idle"));
  typeOnly(() => {
    // @ts-expect-error "loadng" is not a Status
    Match(status, { idle: () => 1, loadng: () => 2, error: () => 3, _: () => 4 });
  });
});

test("open types (string, number) always need _", () => {
  const route = $(Mut("#home"));
  const age = $(Mut(20));
  typeOnly(() => {
    // @ts-expect-error string has no finite list of cases
    Match(route, { "#home": () => 1 });
    // @ts-expect-error number has no finite list of cases
    Match(age, { "<18": () => 1 });
  });
  expect(Match(route, { "#home": () => "home", _: () => "other" }).value).toBe("home");
});

test("booleans, number unions and null are finite", () => {
  const on = $(Mut(true));
  expect(Match(on, { true: () => "on", false: () => "off" }).value).toBe("on");

  const level = $(Mut<0 | 1 | 2>(1));
  expect(Match(level, { 0: () => "a", 1: () => "b", 2: () => "c" }).value).toBe("b");

  const maybe = $(Mut<Status | null>(null));
  expect(Match(maybe, { idle: () => 1, loading: () => 2, error: () => 3, null: () => 0 }).value).toBe(0);

  typeOnly(() => {
    // @ts-expect-error false is missing
    Match(on, { true: () => "on" });
    // @ts-expect-error 2 is missing
    Match(level, { 0: () => "a", 1: () => "b" });
    // @ts-expect-error null is missing
    Match(maybe, { idle: () => 1, loading: () => 2, error: () => 3 });
  });
});

test("number patterns are checked; a malformed pattern is an error", () => {
  const age = $(Mut(20));
  const label = Match(age, { "<18": () => "minor", "[18..65)": () => "adult", _: () => "senior" });
  expect(label.value).toBe("adult");
  typeOnly(() => {
    // @ts-expect-error "=<18" is not a pattern
    Match(age, { "=<18": () => 1, _: () => 2 });
    // @ts-expect-error patterns only apply to numbers
    Match($(Mut("a")), { "<18": () => 1, _: () => 2 });
  });
});

test("the result type is the union of every case's result", () => {
  const status = $(Mut<Status>("idle"));
  const mixed = Match(status, { idle: () => 1, _: () => "x" });
  assertType<Equal<typeof mixed, Signal<number | string>>>(true);

  // Render-only cases that return nothing mix with ones that return elements
  const view = Match(status, { idle: () => {}, loading: () => document.createElement("span"), error: () => {} });
  assertType<Equal<typeof view, Signal<void | HTMLSpanElement>>>(true);
});

test("each case receives a signal narrowed to that case; _ gets the full type", () => {
  const status = $(Mut<Status>("idle"));
  Match(status, {
    idle: (s) => {
      assertType<Equal<typeof s, Signal<"idle">>>(true);
      expect(s.value).toBe("idle");
    },
    _: (s) => {
      assertType<Equal<typeof s, Signal<Status>>>(true);
    },
  });

  const age = $(Mut(30));
  Match(age, {
    "[18..65)": (a) => {
      assertType<Equal<typeof a, Signal<number>>>(true);
      expect(a.value).toBe(30);
    },
    _: () => {},
  });
});

type Load =
  | { status: "loading" }
  | { status: "ready"; items: string[] }
  | { status: "error"; message: string };

test("a discriminated union is matched by its tag, each case sees its member", () => {
  const load = { state: { status: "ready", items: ["a"] } as Load };

  const summary = Match(() => load.state, "status", {
    loading: () => "loading",
    ready: (s) => {
      assertType<Equal<typeof s, Signal<{ status: "ready"; items: string[] }>>>(true);
      return s.value.items.join(",");
    },
    error: (s) => s.value.message,
  });
  assertType<Equal<typeof summary, Signal<string>>>(true);
  expect(summary.value).toBe("a");

  typeOnly(() => {
    // @ts-expect-error "error" is missing
    Match(() => load.state, "status", { loading: () => 1, ready: () => 2 });
    // @ts-expect-error "eror" is not a status
    Match(() => load.state, "status", { loading: () => 1, ready: () => 2, eror: () => 3, _: () => 4 });
    // @ts-expect-error "items" is not present in every member, so it can't be the tag
    Match(() => load.state, "items", { _: () => 1 });
  });
});
