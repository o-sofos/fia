/**
 * @module @fia/core/result
 *
 * Error-first values for expected failures: `Result<T, E>` carries both
 * `ok: true | false` (for `if (r.ok)` narrowing) and `status: "ok" | "err"`
 * (for exhaustive `Match(r, "status", { ok, err })`). Wrap throwing JavaScript
 * or Web APIs at the boundary with `tryCatch` and `tryAsync`, and send requests
 * with `fetchJson` and `fetchOk`.
 *
 * @example
 * ```ts
 * import { ok, err, tryCatch, type Result } from "@fia/core/result";
 *
 * const parsed = tryCatch(() => JSON.parse(raw) as unknown, () => "Invalid JSON");
 * if (parsed.ok) console.log(parsed.value);
 * else console.error(parsed.error);
 * ```
 */

export type { FiaError } from "../errors";
export { fetchJson, fetchOk } from "./fetch";
export type {
  Aborted, ErrorData, ErrorShapes, FetchError, FetchJsonOptions, FetchOkError, FetchOptions, HttpErrorStatus, HttpMethod, InvalidRequest,
  NetworkFailure, NotJson, OkResponse, RetryFailure, Shape, ShapeIssue, StandardShape, StatusFailure, TimedOut, WrongShape,
} from "./fetch";

/**
 * Private symbol stamping objects created by `ok()` and `err()`, so external
 * JSON shaped like `{ ok: true, status: "ok", value: ... }` is never mistaken
 * for a Fia `Result`.
 */
const RESULT_BRAND: unique symbol = Symbol("fia.result");

/** The success variant of a {@link Result}. */
export interface Ok<T> {
  /** `true` on success; narrow with `if (result.ok)`. */
  readonly ok: true;
  /** `"ok"` on success; match exhaustively with `Match(result, "status", { ok, err })`. */
  readonly status: "ok";
  /** The success value. */
  readonly value: T;
  /** @internal */
  readonly [RESULT_BRAND]?: true;
}

/** The failure variant of a {@link Result}. */
export interface Err<E> {
  /** `false` on failure; narrow with `if (!result.ok)`. */
  readonly ok: false;
  /** `"err"` on failure; match exhaustively with `Match(result, "status", { ok, err })`. */
  readonly status: "err";
  /** The failure value. */
  readonly error: E;
  /** @internal */
  readonly [RESULT_BRAND]?: true;
}

/**
 * Either a success ({@link Ok}) or an expected failure ({@link Err}).
 *
 * Narrow with `if (result.ok)` in TypeScript, or render both branches
 * exhaustively with `Match(signal, "status", { ok, err })`. `fia-analyzer`
 * reports a discarded `Result` as `W109`.
 */
export type Result<T, E> = Ok<T> | Err<E>;

/**
 * Construct a success {@link Result}. Call with no arguments for `Ok<void>`.
 *
 * @example
 * ```ts
 * import { ok, err, type Result } from "fia/result";
 *
 * const save = (draft: string): Result<void, string> => (draft ? ok() : err("empty draft"));
 * ```
 *
 * @example
 * ```ts
 * import { ok } from "fia/result";
 *
 * const done = ok(42); // Ok<number>
 * if (done.ok) console.log(done.value);
 * ```
 */
export function ok(): Ok<void>;
export function ok<T>(value: T): Ok<T>;
export function ok(value?: unknown): Ok<unknown> {
  return { [RESULT_BRAND]: true, ok: true, status: "ok", value };
}

/**
 * Construct a failure {@link Result}.
 *
 * @example
 * ```ts
 * import { err } from "fia/result";
 *
 * const missing = err("not-found" as const); // Err<"not-found">
 * if (!missing.ok) console.error(missing.error);
 * ```
 *
 * @example
 * ```ts
 * import { ok, err, type Result } from "fia/result";
 *
 * function divide(a: number, b: number): Result<number, string> {
 *   return b === 0 ? err("division by zero") : ok(a / b);
 * }
 * const failed = divide(1, 0);
 * if (!failed.ok) console.error(failed.error);
 * ```
 */
export function err<E>(error: E): Err<E> {
  return { [RESULT_BRAND]: true, ok: false, status: "err", error };
}

/**
 * Type guard: `true` when `result` is {@link Ok}.
 *
 * @example
 * ```ts
 * import { ok, err, isOk, type Result } from "fia/result";
 *
 * const items: Result<number, string>[] = [ok(1), err("bad"), ok(2)];
 * const values = items.filter(isOk).map((r) => r.value); // [1, 2]
 * ```
 *
 * @example
 * ```ts
 * import { ok, err, isOk, type Result } from "fia/result";
 *
 * const lookup: Result<string, string> = ok("Ada");
 * if (isOk(lookup)) console.log(lookup.value.toUpperCase()); // "ADA"
 * ```
 */
export function isOk<T, E>(result: Result<T, E>): result is Ok<T> {
  return result.ok;
}

/**
 * Type guard: `true` when `result` is {@link Err}.
 *
 * @example
 * ```ts
 * import { ok, err, isErr, type Result } from "fia/result";
 *
 * const items: Result<number, string>[] = [ok(1), err("bad")];
 * const errors = items.filter(isErr).map((r) => r.error); // ["bad"]
 * ```
 *
 * @example
 * ```ts
 * import { err, isErr, type Result } from "fia/result";
 *
 * const outcome: Result<number, string> = err("offline");
 * if (isErr(outcome)) console.error(`Request failed: ${outcome.error}`);
 * ```
 */
export function isErr<T, E>(result: Result<T, E>): result is Err<E> {
  return !result.ok;
}

/**
 * Whether `value` was created by Fia's `ok()` or `err()`.
 * @internal
 */
export function isResult(value: unknown): value is Result<unknown, unknown> {
  return typeof value === "object" && value !== null && RESULT_BRAND in value;
}

/**
 * Transform the success value of a {@link Result}, leaving an {@link Err} untouched.
 *
 * @example
 * ```ts
 * import { ok, mapResult } from "fia/result";
 *
 * const doubled = mapResult(ok(21), (n) => n * 2); // Ok<number> (42)
 * ```
 *
 * @example
 * ```ts
 * import { ok, err, mapResult, type Result } from "fia/result";
 *
 * const parse = (text: string): Result<number, string> => (Number(text) ? ok(Number(text)) : err("bad input"));
 * const still = mapResult(parse("oops"), (n) => n * 2); // still the same Err: the callback never runs
 * ```
 */
export function mapResult<T, U, E>(result: Result<T, E>, fn: (value: T) => U): Result<U, E> {
  return result.ok ? ok(fn(result.value)) : result;
}

/**
 * Transform the error value of a {@link Result}, leaving an {@link Ok} untouched.
 *
 * @example
 * ```ts
 * import { err, mapErr } from "fia/result";
 *
 * const message = mapErr(err(404), (code) => `HTTP ${code}`); // Err<string>
 * ```
 *
 * @example
 * ```ts
 * import { ok, mapErr, type Result } from "fia/result";
 *
 * const listen = (): Result<number, string> => ok(8080);
 * const same = mapErr(listen(), (msg) => msg.toUpperCase()); // still Ok: the callback never runs
 * ```
 */
export function mapErr<T, E, F>(result: Result<T, E>, fn: (error: E) => F): Result<T, F> {
  return result.ok ? result : err(fn(result.error));
}

/**
 * Chain a fallible operation onto an {@link Ok} value, short-circuiting on {@link Err}.
 *
 * @example
 * ```ts
 * import { ok, err, andThen, type Result } from "fia/result";
 *
 * const half = (n: number): Result<number, string> => (n % 2 === 0 ? ok(n / 2) : err("odd"));
 * const res = andThen(ok(10), half); // Ok<number> (5)
 * ```
 *
 * @example
 * ```ts
 * import { ok, err, andThen, type Result } from "fia/result";
 *
 * const parse = (text: string): Result<number, string> => (Number.isNaN(Number(text)) ? err("not a number") : ok(Number(text)));
 * const checked = andThen(parse("7"), (n): Result<number, string> => (n > 0 ? ok(n) : err("must be positive")));
 * ```
 */
export function andThen<T, U, E, F>(result: Result<T, E>, fn: (value: T) => Result<U, F>): Result<U, E | F> {
  return result.ok ? fn(result.value) : result;
}

/**
 * Extract the value from an {@link Ok}, or return `fallback` on {@link Err}.
 *
 * @example
 * ```ts
 * import { err, unwrapOr } from "fia/result";
 *
 * const port = unwrapOr(err("missing"), 3000); // 3000
 * ```
 *
 * @example
 * ```ts
 * import { ok, unwrapOr } from "fia/result";
 *
 * const name = unwrapOr(ok("Ada"), "guest"); // "Ada"
 * ```
 */
export function unwrapOr<T, E>(result: Result<T, E>, fallback: T): T {
  return result.ok ? result.value : fallback;
}

/**
 * Run a synchronous function that may throw and capture its outcome as a
 * {@link Result}. Use at the boundary around throwing JS or Web APIs such as
 * `JSON.parse`, `new URL`, or `localStorage`.
 *
 * @example
 * ```ts
 * import { tryCatch } from "fia/result";
 *
 * const text = '{"port": 3000}';
 * const config = tryCatch(() => JSON.parse(text) as unknown);
 * if (config.ok) console.log(config.value);
 * ```
 *
 * @example
 * ```ts
 * import { tryCatch } from "fia/result";
 *
 * const url =tryCatch(() => new URL("https://example.com"), () => "Invalid URL");
 * if (url.ok) console.log(url.value.hostname);
 * ```
 */
export function tryCatch<T>(fn: () => T): Result<T, unknown>;
export function tryCatch<T, E>(fn: () => T, mapError: (error: unknown) => E): Result<T, E>;
export function tryCatch<T, E = unknown>(
  fn: () => T,
  mapError?: (error: unknown) => E,
): Result<T, unknown> {
  try {
    return ok(fn());
  } catch (error) {
    return err(mapError !== undefined ? mapError(error) : error);
  }
}

/**
 * Run an async (or sync) function that may throw or reject and capture its
 * outcome as a `Promise<Result<T, E>>`. Use at the boundary around throwing
 * async APIs. For a request, {@link fetchJson} and {@link fetchOk} know more:
 * `fetch()` doesn't throw for a 404 or a 500.
 *
 * @example
 * ```ts
 * import { tryAsync } from "fia/result";
 *
 * const copied = await tryAsync(() => navigator.clipboard.readText());
 * if (copied.ok) console.log(copied.value);
 * ```
 *
 * @example
 * ```ts
 * import { tryAsync } from "fia/result";
 *
 * const module = await tryAsync(() => import("./chart.js" as string) as Promise<unknown>, String);
 * if (!module.ok) console.error(module.error);
 * ```
 */
export function tryAsync<T>(fn: () => Promise<T> | T): Promise<Result<T, unknown>>;
export function tryAsync<T, E>(fn: () => Promise<T> | T, mapError: (error: unknown) => E): Promise<Result<T, E>>;
export async function tryAsync<T, E = unknown>(
  fn: () => Promise<T> | T,
  mapError?: (error: unknown) => E,
): Promise<Result<T, unknown>> {
  try {
    return ok(await fn());
  } catch (error) {
    return err(mapError !== undefined ? mapError(error) : error);
  }
}
