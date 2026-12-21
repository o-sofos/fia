import { describe, expect, test } from "bun:test";
import { $, Mut } from "../reactivity/reactivity";
import { Match } from "../control/control";
import { p } from "../elements/elements";
import { render } from "../../testing/mod";
import {
  andThen,
  err,
  isErr,
  isOk,
  isResult,
  mapErr,
  mapResult,
  ok,
  tryAsync,
  tryCatch,
  unwrapOr,
  type Err,
  type Ok,
  type Result,
} from "./result";

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2 ? true : false;
const assertType = <T extends true>(_: T) => {};

describe("result", () => {
  test("ok() and err() construct dual-discriminant Results", () => {
    const a = ok(42);
    expect(a.ok).toBe(true);
    expect(a.status).toBe("ok");
    expect(a.value).toBe(42);
    assertType<Equal<typeof a, Ok<number>>>(true);

    const empty = ok();
    expect(empty.ok).toBe(true);
    expect(empty.status).toBe("ok");
    expect(empty.value).toBeUndefined();
    assertType<Equal<typeof empty, Ok<void>>>(true);

    const b = err("not-found" as const);
    expect(b.ok).toBe(false);
    expect(b.status).toBe("err");
    expect(b.error).toBe("not-found");
    assertType<Equal<typeof b, Err<"not-found">>>(true);

    // Brand is a symbol so JSON / Object.keys stay clean
    expect(Object.keys(a)).toEqual(["ok", "status", "value"]);
    expect(Object.keys(b)).toEqual(["ok", "status", "error"]);
  });

  test("isResult distinguishes Fia Results from plain lookalike objects", () => {
    expect(isResult(ok(1))).toBe(true);
    expect(isResult(err("x"))).toBe(true);
    expect(isResult({ ok: true, status: "ok", value: 1 })).toBe(false);
    expect(isResult({ ok: false, status: "err", error: "x" })).toBe(false);
    expect(isResult(null)).toBe(false);
    expect(isResult(undefined)).toBe(false);
    expect(isResult("ok")).toBe(false);
  });

  test("isOk and isErr narrow Results and work with Array.filter", () => {
    const list: Result<number, string>[] = [ok(1), err("a"), ok(2), err("b")];
    const oks = list.filter(isOk);
    const errs = list.filter(isErr);
    assertType<Equal<typeof oks, Ok<number>[]>>(true);
    assertType<Equal<typeof errs, Err<string>[]>>(true);
    expect(oks.map((r) => r.value)).toEqual([1, 2]);
    expect(errs.map((r) => r.error)).toEqual(["a", "b"]);
  });

  test("mapResult, mapErr, andThen, and unwrapOr", () => {
    const widen = <T, E>(r: Result<T, E>): Result<T, E> => r;
    const rOk = widen<number, string>(ok(10));
    const rErr = widen<number, string>(err("bad"));

    expect(mapResult(rOk, (n) => n * 2)).toEqual(ok(20));
    expect(mapResult(rErr, (n) => n * 2)).toBe(rErr);

    expect(mapErr(rOk, (e) => e.toUpperCase())).toBe(rOk);
    expect(mapErr(rErr, (e) => e.toUpperCase())).toEqual(err("BAD"));

    const half = (n: number): Result<number, "odd"> => (n % 2 === 0 ? ok(n / 2) : err("odd"));
    const chainedOk = andThen(rOk, half);
    assertType<Equal<typeof chainedOk, Result<number, string | "odd">>>(true);
    expect(chainedOk).toEqual(ok(5));
    expect(andThen(ok(3), half)).toEqual(err("odd"));
    expect(andThen(rErr, half)).toBe(rErr);

    expect(unwrapOr(rOk, 0)).toBe(10);
    expect(unwrapOr(rErr, 0)).toBe(0);
  });

  test("tryCatch captures synchronous throws with optional mapError", () => {
    const parsed = tryCatch(() => JSON.parse('{"a":1}') as { a: number });
    assertType<Equal<typeof parsed, Result<{ a: number }, unknown>>>(true);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.value).toEqual({ a: 1 });

    const failed = tryCatch(() => JSON.parse("{") as unknown, () => "invalid-json" as const);
    assertType<Equal<typeof failed, Result<unknown, "invalid-json">>>(true);
    expect(failed.ok).toBe(false);
    if (!failed.ok) expect(failed.error).toBe("invalid-json");

    const rawErr = tryCatch(() => {
      throw new RangeError("boom");
    });
    expect(rawErr.ok).toBe(false);
    if (!rawErr.ok) expect(rawErr.error).toBeInstanceOf(RangeError);
  });

  test("tryAsync captures both synchronous throws and rejected promises", async () => {
    const resolved = await tryAsync(async () => "hello");
    assertType<Equal<typeof resolved, Result<string, unknown>>>(true);
    expect(resolved).toEqual(ok("hello"));

    const rejected = await tryAsync(() => Promise.reject(new Error("offline")), (e) => (e instanceof Error ? e.message : "unknown"));
    assertType<Equal<typeof rejected, Result<never, string>>>(true);
    expect(rejected).toEqual(err("offline"));

    const syncThrow = await tryAsync((): Promise<number> => {
      throw new Error("sync");
    }, () => "sync-err" as const);
    assertType<Equal<typeof syncThrow, Result<number, "sync-err">>>(true);
    expect(syncThrow).toEqual(err("sync-err"));

    const rawReject = await tryAsync(() => Promise.reject("nope"));
    expect(rawReject).toEqual(err("nope"));
  });

  test("integrates with exhaustive Match(signal, 'status', { ok, err })", () => {
    const state = $(Mut<Result<string, number>>(ok("Ada")));
    const view = render(() => {
      Match(state, "status", {
        ok: (r) => p($(() => `Hello ${r.value.value}`)),
        err: (r) => p($(() => `Code ${r.value.error}`)),
      });
    });
    expect(view.text()).toBe("Hello Ada");
    state.value = err(404);
    expect(view.text()).toBe("Code 404");
    state.value = ok("Grace");
    expect(view.text()).toBe("Hello Grace");
    view.dispose();
  });
});
