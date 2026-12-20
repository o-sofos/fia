/**
 * Async data as a discriminated union (ROADMAP item 10).
 */

import { $, $e, Mut, onCleanup, untrack, type Signal } from "./reactivity";

/**
 * The state of a `resource`: loading (with the last data, if any), ready
 * with its data, or failed with the error. Match it by `status`.
 */
export type ResourceState<T> =
  | { readonly status: "loading"; readonly previous: T | undefined }
  | { readonly status: "ready"; readonly data: T }
  | { readonly status: "error"; readonly error: unknown };

/**
 * A signal of a request's state, plus `refetch()` to run the fetcher again.
 * Read it like any signal; `Match(users, "status", { ... })` renders each state.
 */
export interface Resource<T> extends Signal<ResourceState<T>> {
  /** Run the fetcher again with the current source; the request in flight is aborted. */
  refetch(): void;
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
 *
 * The fetcher's own reads aren't tracked: only the source is.
 *
 * @example
 * ```ts
 * const userId = $(Mut(1));
 * const user = resource(userId, (id, signal) =>
 *   fetch(`/api/users/${id}`, { signal }).then((r) => r.json() as Promise<User>),
 * );
 *
 * Match(user, "status", {
 *   loading: () => p("Loading…"),
 *   ready: (u) => p($(() => u.value.data.name)),
 *   error: (u) => p($(() => `Failed: ${String(u.value.error)}`)),
 * });
 *
 * userId.value = 2; // aborts request 1, loads user 2
 * ```
 */
export function resource<T>(fetcher: (signal: AbortSignal) => Promise<T> | T): Resource<T>;
export function resource<S, T>(
  source: Signal<S> | (() => S),
  fetcher: (source: S, signal: AbortSignal) => Promise<T> | T,
): Resource<T>;
export function resource(
  sourceOrFetcher: (() => unknown) | ((signal: AbortSignal) => unknown),
  maybeFetcher?: (source: unknown, signal: AbortSignal) => unknown,
): Resource<unknown> {
  const source = maybeFetcher ? (sourceOrFetcher as () => unknown) : undefined;
  const fetcher = maybeFetcher ?? ((_: unknown, signal: AbortSignal) => (sourceOrFetcher as (s: AbortSignal) => unknown)(signal));

  // The state is a plain object behind a version counter: a store would
  // wrap `data` in proxies, and the union's objects are replaced, not edited
  let current: ResourceState<unknown> = { status: "loading", previous: undefined };
  let lastData: unknown = undefined;
  const version = $(Mut(0));
  const set = (next: ResourceState<unknown>) => {
    current = next;
    version.value = version.peek() + 1;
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
      set({ status: "error", error });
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
        lastData = data;
        set({ status: "ready", data });
      },
      (error: unknown) => {
        done();
        if (controller !== mine) return;
        set({ status: "error", error });
      },
    );
  });

  onCleanup(() => {
    controller?.abort();
    controller = undefined;
    finish?.();
  });

  const state = $(() => (version.value, current)) as Resource<unknown>;
  state.refetch = () => {
    runs.value = runs.peek() + 1;
  };
  return state;
}
