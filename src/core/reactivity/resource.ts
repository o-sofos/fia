/**
 * Async data as a discriminated union (ROADMAP item 10).
 */

import { $, $e, getOwner, Mut, onCleanup, reportError, untrack, type Signal } from "./reactivity";
import { isResult, type Result } from "../result/result";

/**
 * The state of a `resource`: loading (with the last data, if any), ready
 * with its data, or failed with the error. Match it by `status`.
 */
export type ResourceState<T, E = unknown> =
  | { readonly status: "loading"; readonly previous: T | undefined }
  | { readonly status: "ready"; readonly data: T }
  | { readonly status: "error"; readonly error: E };

/**
 * A signal of a request's state, plus `refetch()` to run the fetcher again.
 * Read it like any signal; `Match(users, "status", { ... })` renders each state.
 */
export interface Resource<T, E = unknown> extends Signal<ResourceState<T, E>> {
  /** Run the fetcher again with the current source; the request in flight is aborted. */
  refetch(): void;
}

/** Options for {@link resource}. */
export interface ResourceOptions {
  /**
   * How to handle an unexpected throw or rejected promise from the fetcher.
   *
   * - `"error"` (default for plain fetchers): capture into `{ status: "error", error }`.
   * - `"panic"`: route unexpected throws/rejections to the nearest enclosing `Catch`
   *   boundary (so `Result<T, E>` fetchers keep `error` strictly typed as `E`).
   *   A resource that has already returned a `Result` switches to `"panic"` automatically.
   */
  readonly onThrow?: "error" | "panic";
}

/** Requests started by resources that haven't settled or been aborted yet. */
let inFlight = 0;

/**
 * How many resource requests are in flight (server rendering waits for 0).
 * @internal
 */
export function resourcesInFlight(): number {
  return inFlight;
}

/**
 * Load async data into a signal of `loading | ready | error`.
 *
 * - With a source, the fetcher runs again whenever the source changes. Only
 *   the latest request counts: the previous one is aborted through the
 *   `AbortSignal` passed to the fetcher, and its result is ignored if it
 *   still arrives.
 * - When the enclosing scope is disposed (a component removed, a root
 *   disposed), the request in flight is aborted and its result ignored.
 * - While a new request loads, `previous` holds the last data, for showing
 *   stale content during a refresh.
 * - When the fetcher returns a `Result<T, E>` (for example via `tryAsync`),
 *   `ok(data)` transitions to `ready` and `err(error)` transitions to `error`
 *   with a strictly typed `error: E`. Unexpected throws on a `Result` resource
 *   (or when `{ onThrow: "panic" }` is set) propagate to the nearest `Catch`.
 *
 * The fetcher's own reads aren't tracked: only the source is.
 *
 * @example
 * ```ts
 * type User = { name: string; avatarUrl: string };
 * const user = resource((signal) =>
 *   tryAsync(() => fetch("/api/me", { signal }).then((r) => r.json() as Promise<User>)),
 * );
 *
 * Match(user, "status", {
 *   loading: () => p("Loading…"),
 *   ready: (u) => p($(() => u.value.data.name)),
 *   error: (u) => p($(() => `Failed: ${u.value.error}`)),
 * });
 * ```
 *
 * @example
 * ```ts
 * // A source: the fetcher runs again whenever `userId` changes
 * type User = { name: string };
 * const userId = $(Mut(1));
 * const user = resource(userId, (id, signal) =>
 *   tryAsync(
 *     () => fetch(`/api/users/${id}`, { signal }).then((r) => r.json() as Promise<User>),
 *     () => "network" as const,
 *   ),
 * );
 * userId.value = 2; // aborts request 1, loads user 2
 * ```
 *
 * @example
 * ```ts
 * // A plain fetcher: any value or promise, no Result needed
 * type Time = { now: number };
 * const time = resource((signal) =>
 *   fetch("/api/time", { signal }).then((r) => r.json() as Promise<Time>),
 * );
 * time.refetch(); // runs the fetcher again
 * ```
 *
 * @example
 * ```ts
 * // A source with a plain fetcher
 * const city = $(Mut("Paris"));
 * const weather = resource(city, (name, signal) =>
 *   fetch(`/api/weather?city=${name}`, { signal }).then((r) => r.json() as Promise<{ tempC: number }>),
 * );
 * city.value = "Rome"; // aborts the request in flight, loads Rome
 * ```
 */
export function resource<T, E>(
  fetcher: (signal: AbortSignal) => Promise<Result<T, E>> | Result<T, E>,
  options?: ResourceOptions,
): Resource<T, E>;
export function resource<S, T, E>(
  source: Signal<S> | (() => S),
  fetcher: (source: S, signal: AbortSignal) => Promise<Result<T, E>> | Result<T, E>,
  options?: ResourceOptions,
): Resource<T, E>;
export function resource<T>(
  fetcher: (signal: AbortSignal) => Promise<T> | T,
  options?: ResourceOptions,
): Resource<T, unknown>;
export function resource<S, T>(
  source: Signal<S> | (() => S),
  fetcher: (source: S, signal: AbortSignal) => Promise<T> | T,
  options?: ResourceOptions,
): Resource<T, unknown>;
export function resource(
  sourceOrFetcher: (() => unknown) | ((signal: AbortSignal) => unknown),
  maybeFetcherOrOptions?: ((source: unknown, signal: AbortSignal) => unknown) | ResourceOptions,
  maybeOptions?: ResourceOptions,
): Resource<unknown, unknown> {
  const hasSource = typeof maybeFetcherOrOptions === "function";
  const source = hasSource ? (sourceOrFetcher as () => unknown) : undefined;
  const fetcher = hasSource
    ? maybeFetcherOrOptions
    : (_: unknown, signal: AbortSignal) => (sourceOrFetcher as (s: AbortSignal) => unknown)(signal);
  const options = hasSource ? maybeOptions : maybeFetcherOrOptions;
  const owner = getOwner();

  // The state is a plain object behind a version counter: a store would
  // wrap `data` in proxies, and the union's objects are replaced, not edited
  let current: ResourceState<unknown, unknown> = { status: "loading", previous: undefined };
  let lastData: unknown = undefined;
  let sawResult = false;
  const version = $(Mut(0));
  const set = (next: ResourceState<unknown, unknown>) => {
    current = next;
    version.value = version.peek() + 1;
  };

  const onFailure = (error: unknown, sync: boolean): void => {
    if (options?.onThrow === "panic" || sawResult) {
      if (reportError(owner, error)) return;
      if (sync) throw error;
      queueMicrotask(() => {
        throw error;
      });
      return;
    }
    set({ status: "error", error });
  };

  const runs = $(Mut(0));
  let controller: AbortController | undefined;
  /** Closes the current request's slot in `inFlight` (once) */
  let finish: (() => void) | undefined;

  $e(() => {
    runs.value; // refetch()
    const input = source ? source() : undefined;

    controller?.abort();
    finish?.();
    const mine = new AbortController();
    controller = mine;
    if (current.status !== "loading" || current.previous !== lastData) set({ status: "loading", previous: lastData });

    let pending: unknown;
    try {
      pending = untrack(() => fetcher(input, mine.signal));
    } catch (error) {
      onFailure(error, true);
      return;
    }
    inFlight++;
    let open = true;
    const done = (): void => {
      if (open) {
        open = false;
        inFlight--;
      }
    };
    finish = done;
    Promise.resolve(pending).then(
      (data) => {
        done();
        if (controller !== mine) return; // superseded or disposed
        if (isResult(data)) {
          sawResult = true;
          if (data.ok) {
            lastData = data.value;
            set({ status: "ready", data: data.value });
          } else {
            set({ status: "error", error: data.error });
          }
          return;
        }
        lastData = data;
        set({ status: "ready", data });
      },
      (error: unknown) => {
        done();
        if (controller !== mine) return;
        onFailure(error, false);
      },
    );
  });

  onCleanup(() => {
    controller?.abort();
    controller = undefined;
    finish?.();
  });

  const state = $(() => (version.value, current)) as Resource<unknown, unknown>;
  state.refetch = () => {
    runs.value = runs.peek() + 1;
  };
  return state;
}
