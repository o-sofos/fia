/**
 * Fia Reactivity System
 *
 * - Minimal allocations
 * - Inline hot paths
 * - Avoid Set/Map overhead where possible
 * - Use arrays for small subscriber lists
 * - Lazy property definitions
 */

import { diagnoseHook, fiaMessage } from "../errors";
import { isResult, type Result } from "../result/result";

/** Effect function type */
type EffectFn = () => void;

/**
 * Reactive node that can be subscribed to.
 *
 * `version` changes only when the node's value actually changes, so a
 * subscriber can tell "a dependency was touched" from "a dependency changed".
 */
interface ReactiveNode {
  version: number;
  subs: Subscriber[];
  /** For each entry of `subs`: this node's index in that subscriber's `deps` */
  subSlots: number[];
  /** Last subscriber that tracked this node, and when (see `track`) */
  tracker: Subscriber | undefined;
  trackedAt: number;
  /** Computed nodes only: bring the cached value up to date (may bump version). */
  refresh?: () => void;
  /** Selector nodes only: called when the last subscriber leaves (see `selector`). */
  release?: (node: ReactiveNode) => void;
}

/**
 * Subscriber that tracks its dependencies.
 *
 * Updates are two-phase (push dirtiness, pull values):
 * 1. A write calls `notify` down the graph. Computeds mark themselves stale and
 *    forward; effects enqueue themselves. No user code runs in this phase.
 * 2. `flush` runs queued effects. Each one first re-validates its deps, pulling
 *    stale computeds up to date, and only re-runs if a dep version moved.
 *
 * This gives glitch-free diamonds, equality cut-off through computeds, and
 * correct computed reads inside `batch`.
 */
interface Subscriber {
  notify: () => void;
  deps: ReactiveNode[];
  /** Version of each dep when it was read (parallel to `deps`). */
  depVersions: number[];
  /** For each dep: this subscriber's index in that dep's `subs` (O(1) unsubscribe) */
  depSlots: number[];
  /** `trackClock` when the current run started */
  runStart: number;
}

/** Monotonic clock for de-duplicating dependency reads (see `track`) */
let trackClock = 0;

/**
 * Shared placeholders for empty dependency lists: most signals never get a
 * subscriber, and most bindings read one source. The real arrays are created
 * on first `track` as one-element literals, which V8 sizes exactly; a push
 * onto an empty array would reserve 17 slots. Never mutated (trackIn swaps in
 * real arrays before pushing, cleanupSubscriber swaps these back in).
 */
const NO_SUBS: Subscriber[] = [];
const NO_SLOTS: number[] = [];
const NO_DEPS: ReactiveNode[] = [];
const NO_VERSIONS: number[] = [];
const NO_DEP_SLOTS: number[] = [];

/** Current tracking context */
let activeSubscriber: Subscriber | undefined = undefined;

/** Global version counter for dirty checking */
let globalVersion = 0;

/** Batch update state */
let batchDepth = 0;

/** Effects waiting to re-validate and possibly re-run */
const effectQueue: { validate(): void }[] = [];
let flushing = false;

// =============================================================================
// INSTRUMENTATION (tests / devtools only — not part of the public API)
// =============================================================================

/**
 * A dependency as instrumentation sees it: a signal, a store key or a
 * computed's output.
 * @internal
 */
export interface DevSource {
  readonly version: number;
  readonly subs: readonly unknown[];
}

/**
 * An effect or computed as instrumentation sees it. `deps` is the live
 * dependency list: it's empty once the node is disposed or detached, so
 * anything still subscribed after its scope was torn down is a leak.
 * `depVersions` holds each dep's version as of the last run.
 * @internal
 */
export interface DevSubscriber {
  readonly deps: readonly DevSource[];
  readonly depVersions: readonly number[];
}

/**
 * Observer for reactive nodes: `"effect"` and `"computed"` when one is
 * created (for a computed, `output` is the source its readers depend on),
 * `"run"` just before one re-runs, while `depVersions` still says what it
 * last saw.
 * @internal
 */
export type DevHook = (event: "effect" | "computed" | "run", node: DevSubscriber, output?: DevSource) => void;

let devHook: DevHook | undefined = undefined;

/**
 * Install (or with `undefined`, remove) the creation observer. Returns the
 * previous hook so callers can nest.
 * @internal
 */
export function setDevHook(hook: DevHook | undefined): DevHook | undefined {
  const prev = devHook;
  devHook = hook;
  return prev;
}

/**
 * Snapshot of the scheduler's global state. Between top-level operations
 * every field should be at its idle value (0 / false).
 * @internal
 */
export function inspectRuntime(): {
  batchDepth: number;
  flushing: boolean;
  queued: number;
  tracking: boolean;
  owned: boolean;
} {
  return {
    batchDepth,
    flushing,
    queued: effectQueue.length,
    tracking: activeSubscriber !== undefined,
    owned: currentOwner !== undefined,
  };
}

// =============================================================================
// OWNERSHIP
// =============================================================================

/**
 * A scope that owns the effects and computeds created while it runs.
 * Disposing an owner disposes everything it owns (children before parents'
 * remaining cleanups, in reverse creation order).
 *
 * Every effect is an owner for the duration of its run: nested effects are
 * disposed before it re-runs. Control flow (Show/Each/Match) uses explicit
 * owners so a removed branch or list item releases its bindings.
 *
 * @internal
 */
export interface Owner {
  owned: Cleanup[] | undefined;
  /** The owner this one was created under: context lookups walk up through it (disposal doesn't) */
  parent: Owner | undefined;
  /** Values provided at this owner with `provide`, by context id */
  context: Record<symbol, unknown> | undefined;
}

/**
 * What an owner disposes: a cleanup function, or an effect or computed (which
 * register themselves rather than a closure, to save one allocation each).
 * @internal
 */
export type Cleanup = (() => void) | { dispose(): void };

/** Register `item` with the current owner, if any. */
function own(item: Cleanup): void {
  const owner = currentOwner;
  if (owner !== undefined) {
    if (owner.owned === undefined) owner.owned = [item];
    else owner.owned.push(item);
  }
}

/**
 * A new owner under the current one (for context lookup; dispose it yourself).
 * @internal
 */
export function createOwner(): Owner {
  return { owned: undefined, parent: currentOwner, context: undefined };
}

/** Owner of whatever is being created right now */
let currentOwner: Owner | undefined = undefined;

/**
 * Run `fn` when the current scope is torn down: before an effect re-runs or
 * when it's disposed, when a Show/Match branch is swapped out, when an Each
 * item leaves the list, or when a `root`/`mount` is disposed. Use it to
 * release timers, subscriptions and listeners a component set up.
 *
 * Outside any scope there is nothing to attach to and `fn` never runs.
 *
 * @example
 * ```ts
 * const delay = $(Mut(1000));
 * $e(() => {
 *   const id = setInterval(() => console.log("tick"), delay.value);
 *   onCleanup(() => clearInterval(id)); // runs before the effect re-runs
 * });
 * ```
 *
 * @example
 * ```ts
 * // Inside a root: runs when the root is disposed
 * const stop = root((dispose) => {
 *   const onResize = () => console.log(window.innerWidth);
 *   window.addEventListener("resize", onResize);
 *   onCleanup(() => window.removeEventListener("resize", onResize));
 *   return dispose;
 * });
 * stop(); // removes the listener
 * ```
 */
export function onCleanup(fn: () => void): void {
  own(fn);
}

/**
 * The scope currently collecting effects/cleanups, if any.
 * @internal
 */
export function getOwner(): Owner | undefined {
  return currentOwner;
}

/**
 * Create an independent scope. Everything created inside `fn` (effects,
 * computeds, control flow, cleanups) is disposed by the `dispose` function
 * passed to `fn`, and not by any enclosing scope. Reads inside `fn` are not
 * tracked.
 *
 * @example
 * ```ts
 * const count = $(Mut(0));
 * const stop = root((dispose) => {
 *   $e(() => console.log(count.value));
 *   return dispose;
 * });
 * stop(); // the effect stops
 * ```
 *
 * @example
 * ```ts
 * // The root's return value is what `root` returns
 * const count = $(Mut(0));
 * const area = root(() => $(() => count.value * count.value));
 * console.log(area.value); // 0
 * count.value = 3;
 * console.log(area.value); // 9
 * ```
 */
export function root<T>(fn: (dispose: () => void) => T): T {
  // Disposed only by `dispose`, but contexts provided around it stay visible
  const owner = createOwner();
  return runWithOwner(owner, () => untracked(() => fn(() => disposeOwner(owner))));
}

/**
 * Run `fn` with `owner` as the current owner.
 * @internal
 */
export function runWithOwner<T>(owner: Owner, fn: () => T): T {
  const prevOwner = currentOwner;
  currentOwner = owner;
  try {
    return fn();
  } finally {
    currentOwner = prevOwner;
  }
}

/**
 * Dispose everything an owner owns. The owner can be reused afterwards.
 * @internal
 */
export function disposeOwner(owner: Owner): void {
  const owned = owner.owned;
  if (!owned) return;
  owner.owned = undefined;
  for (let i = owned.length - 1; i >= 0; i--) {
    const item = owned[i]!;
    if (typeof item === "function") item();
    else item.dispose();
  }
}

// =============================================================================
// CONTEXT
// =============================================================================

/**
 * A value passed down the component tree without threading it through every
 * call: `provide` it around a subtree, read it anywhere inside with
 * `useContext`. Create one with `createContext`.
 */
export interface ContextKey<T, HasDefault extends boolean = boolean> {
  readonly id: symbol;
  /** Shown in diagnostics */
  readonly name: string;
  /** Whether `useContext` falls back to `defaultValue` when nothing provides the context */
  readonly hasDefault: HasDefault;
  readonly defaultValue: HasDefault extends true ? T : undefined;
}

/**
 * Create a context: a typed value that components read with `useContext`
 * from whatever `provide` call encloses them.
 *
 * With a default value, `useContext(key)` always returns `T`. Without a
 * default, `useContext(key)` returns `T | undefined`, so a missing provider
 * is handled at compile time instead of throwing at run time.
 *
 * @example
 * ```ts
 * // Without a default: reads give `T | undefined`
 * const UserContext = createContext<{ name: string }>("User");
 * provide(UserContext, { name: "Ada" }, () => {
 *   const user = useContext(UserContext); // { name: string } | undefined
 * });
 * ```
 *
 * @example
 * ```ts
 * // With a default: reads always give `T`
 * const ThemeContext = createContext<"light" | "dark">("Theme", "light");
 * provide(ThemeContext, "dark", () => {
 *   const theme = useContext(ThemeContext); // "dark"
 * });
 * ```
 */
export function createContext<T>(name: string): ContextKey<T, false>;
export function createContext<T>(name: string, defaultValue: T): ContextKey<T, true>;
export function createContext<T>(name: string, ...rest: [] | [T]): ContextKey<T, boolean> {
  if (rest.length > 0) return { id: Symbol(name), name, hasDefault: true, defaultValue: rest[0] };
  return { id: Symbol(name), name, hasDefault: false, defaultValue: undefined };
}

/**
 * Run `fn` with `context` set to `value` for everything created inside it,
 * however deeply nested (components, control-flow branches, list items,
 * effects). Returns what `fn` returns. An inner `provide` of the same
 * context overrides it for its own subtree.
 *
 * To change the value over time, provide a signal or a store and read it
 * inside bindings.
 *
 * @example
 * ```ts
 * const ThemeContext = createContext<"light" | "dark">("Theme", "light");
 * function Toolbar() {
 *   const theme = useContext(ThemeContext); // "dark" when provided
 *   p(`Theme: ${theme}`);
 * }
 * provide(ThemeContext, "dark", () => {
 *   Toolbar();
 * });
 * ```
 *
 * @example
 * ```ts
 * // `provide` returns what `fn` returns
 * const UserContext = createContext<string>("User", "guest");
 * const greeting = provide(UserContext, "Ada", () => `Hello, ${useContext(UserContext)}`);
 * ```
 */
export function provide<T, R>(context: ContextKey<T>, value: NoInfer<T>, fn: () => R): R {
  const owner = createOwner();
  owner.context = { [context.id]: value };
  // Disposed with the enclosing scope, like anything created in it
  onCleanup(() => disposeOwner(owner));
  return runWithOwner(owner, fn);
}

/**
 * Context key under which `Catch` registers its error handler.
 * @internal
 */
export const ERROR_HANDLER: unique symbol = Symbol("fia.catch");

/** Hands `error` to the nearest `Catch` above `owner`; false when there is none. */
function handleError(owner: Owner | undefined, error: unknown): boolean {
  for (; owner !== undefined; owner = owner.parent) {
    const handler = owner.context?.[ERROR_HANDLER] as ((error: unknown) => void) | undefined;
    if (handler !== undefined) {
      handler(error);
      return true;
    }
  }
  return false;
}

/**
 * Route an error to the nearest `Catch` above `owner`; returns `false` when none encloses it.
 * @internal
 */
export function reportError(owner: Owner | undefined, error: unknown): boolean {
  return handleError(owner, error);
}

/**
 * Read the nearest value `provide`d for `context`, or its default. Returns
 * `T` when the context was created with a default, and `T | undefined` when
 * it has no default and nothing provides it.
 *
 * Call it while rendering (in a component's body or a children callback),
 * not later in an event handler, timer or computed: those run outside the
 * component tree. Read it once and keep the value.
 *
 * @example
 * ```ts
 * // A key with a default: the result is always T
 * const ThemeContext = createContext<"light" | "dark">("Theme", "light");
 * function Page() {
 *   const theme = useContext(ThemeContext); // "light" when nothing provides it
 *   p(`Theme: ${theme}`);
 * }
 * ```
 *
 * @example
 * ```ts
 * // A key without a default: the result may be undefined
 * const UserContext = createContext<{ name: string; avatarUrl: string }>("User");
 * function Avatar() {
 *   const user = useContext(UserContext); // undefined outside a provide
 *   if (!user) return p("Sign in");
 *   return img({ src: user.avatarUrl, alt: user.name });
 * }
 * ```
 *
 * @example
 * ```ts
 * // A key whose default is only known at run time (a boolean): T | undefined
 * import type { ContextKey } from "fia";
 * function readTheme(key: ContextKey<"light" | "dark", boolean>) {
 *   return useContext(key); // "light" | "dark" | undefined
 * }
 * ```
 */
export function useContext<T>(context: ContextKey<T, true>): T;
export function useContext<T>(context: ContextKey<T, false>): T | undefined;
export function useContext<T, D extends boolean>(context: ContextKey<T, D>): D extends true ? T : T | undefined;
export function useContext<T>(context: ContextKey<T>): T | undefined {
  for (let owner = currentOwner; owner !== undefined; owner = owner.parent) {
    const values = owner.context;
    if (values !== undefined && context.id in values) return values[context.id] as T;
  }
  return context.defaultValue;
}

/**
 * Run `fn` without tracking any reactive reads: inside an effect or computed,
 * signals read in `fn` don't become dependencies.
 *
 * @example
 * ```ts
 * const query = $(Mut("fia"));
 * const settings = $(Mut("en"));
 * $e(() => {
 *   // Re-runs when `query` changes, not when `settings` does
 *   console.log(query.value, untrack(() => settings.value));
 * });
 * ```
 *
 * @example
 * ```ts
 * // In a computed: it updates when `price` changes, not when `taxRate` does
 * const price = $(Mut(10));
 * const taxRate = $(Mut(0.2));
 * const total = $(() => price.value * untrack(() => taxRate.value));
 * ```
 */
export function untrack<T>(fn: () => T): T {
  untrackDepth++;
  try {
    return untracked(fn);
  } finally {
    untrackDepth--;
  }
}

/**
 * Depth of explicit `untrack()` calls: a read inside one is deliberate, so
 * diagnostics don't flag it (W104). Library render paths use `untracked`.
 */
let untrackDepth = 0;

/**
 * Run `fn` with no tracking subscriber, like `untrack`, but without marking
 * its reads as deliberate. For library code that renders user content.
 * @internal
 */
export function untracked<T>(fn: () => T): T {
  const prevSubscriber = activeSubscriber;
  activeSubscriber = undefined;
  try {
    return fn();
  } finally {
    activeSubscriber = prevSubscriber;
  }
}

/**
 * Dev diagnostics for a writable signal read with no subscriber: inside a
 * render scope (an owner) and outside `untrack`, the read happens once and
 * never updates. Computeds aren't checked: Show/Match hand branches one, and
 * a one-time read of it there is the documented idiom.
 */
function untrackedRead(subject: unknown): void {
  if (currentOwner !== undefined && untrackDepth === 0) diagnoseHook!("W104", subject);
}

/**
 * Dev diagnostics: whether `fn` reads any signal or store key. Runs it once
 * under a throwaway subscriber, then unsubscribes it.
 * @internal
 */
export function readsSignals(fn: () => unknown): boolean {
  const probe: Subscriber = { notify() {}, deps: [], depVersions: [], depSlots: [], runStart: ++trackClock };
  const prev = activeSubscriber;
  activeSubscriber = probe;
  try {
    fn();
  } catch {
    // The real evaluation reports it
  } finally {
    activeSubscriber = prev;
  }
  const reads = probe.deps.length > 0;
  cleanupSubscriber(probe);
  return reads;
}

/**
 * Track a dependency - called when reading a reactive value
 */
function track(node: ReactiveNode): void {
  const sub = activeSubscriber;
  if (sub !== undefined) trackIn(sub, node);
}

/**
 * Subscribe `sub` to `node` unless it already is in this run. O(1): the node
 * remembers who tracked it last and when. If that was `sub` during the
 * current run, it's a repeat. If it was another subscriber during our run
 * (a computed nested inside us read the same node), we may or may not have
 * it, so scan; that's the only case that scans.
 */
function trackIn(sub: Subscriber, node: ReactiveNode): void {
  if (node.trackedAt > sub.runStart) {
    if (node.tracker === sub || sub.deps.includes(node)) {
      node.tracker = sub;
      return;
    }
  }
  // A list emptied by cleanupSubscriber keeps its array (and capacity) for the
  // next run; only a first-ever entry replaces the shared placeholder
  const n = sub.deps.length;
  const slot = node.subs.length;
  if (sub.deps === NO_DEPS) {
    sub.deps = [node];
    sub.depVersions = [node.version];
    sub.depSlots = [slot];
  } else {
    sub.deps.push(node);
    sub.depVersions.push(node.version);
    sub.depSlots.push(slot);
  }
  if (node.subs === NO_SUBS) {
    node.subs = [sub];
    node.subSlots = [n];
  } else {
    node.subs.push(sub);
    node.subSlots.push(n);
  }
  node.tracker = sub;
  node.trackedAt = ++trackClock;
}

/**
 * Trigger updates - called when a reactive value changes
 */
function trigger(node: ReactiveNode): void {
  // Effects are owners; computeds aren't. A write while a computed runs
  // makes its value depend on evaluation order (W102); an effect writing what
  // it read this run re-runs itself (W106).
  if (diagnoseHook !== undefined && activeSubscriber !== undefined) {
    if (!("owned" in activeSubscriber)) diagnoseHook("W102", node);
    else if (activeSubscriber.deps.includes(node)) diagnoseHook("W106", node);
  }
  node.version = ++globalVersion;

  // notify() never runs user code or touches subs lists, so no copy is needed
  const subs = node.subs;
  for (let i = 0; i < subs.length; i++) {
    subs[i]!.notify();
  }

  if (batchDepth === 0) flush();
}

/**
 * Run queued effects. Effects queued while flushing (writes made by effects)
 * are picked up by the same loop. An effect error doesn't strand the rest of
 * the queue — the first error is rethrown once everything has run.
 */
function flush(): void {
  if (flushing) return;
  flushing = true;

  let error: unknown;
  let failed = false;
  for (let i = 0; i < effectQueue.length; i++) {
    try {
      effectQueue[i]!.validate();
    } catch (e) {
      if (!failed) {
        failed = true;
        error = e;
      }
    }
  }
  effectQueue.length = 0;
  flushing = false;

  if (failed) throw error;
}

/**
 * Whether any dependency changed since the subscriber last ran.
 * Pulls stale computed deps up to date first, so a computed that recomputes
 * to the same value doesn't count as a change.
 */
function depsChanged(sub: Subscriber): boolean {
  const deps = sub.deps;
  const versions = sub.depVersions;
  for (let i = 0; i < deps.length; i++) {
    const dep = deps[i]!;
    if (dep.refresh) dep.refresh();
    if (dep.version !== versions[i]) return true;
  }
  return false;
}

/**
 * Clean up a subscriber's dependencies
 * This is crucial for avoiding stale subscriptions (inspired by SolidJS)
 */
function cleanupSubscriber(sub: Subscriber): void {
  const deps = sub.deps;
  // Nothing tracked yet (every new effect's first run): don't write the
  // shared empty placeholders' lengths, which is slow in JavaScriptCore
  if (deps.length === 0) return;
  const slots = sub.depSlots;
  for (let i = 0; i < deps.length; i++) {
    // Swap-remove `sub` from the dep's subscriber list, fixing the slot of
    // whichever subscriber takes its place
    // deps and depSlots are pushed together, so they're the same length
    const dep = deps[i]!;
    const slot = slots[i]!;
    const subs = dep.subs;
    const subSlots = dep.subSlots;
    const last = subs.pop()!;
    const lastSlot = subSlots.pop()!;
    if (slot < subs.length) {
      subs[slot] = last;
      subSlots[slot] = lastSlot;
      last.depSlots[lastSlot] = slot;
    } else if (slot === 0 && dep.release !== undefined) {
      dep.release(dep);
    }
  }
  deps.length = 0;
  sub.depVersions.length = 0;
  slots.length = 0;
}

/**
 * Batch multiple signal updates into a single effect run: effects that
 * depend on the written signals run once, after `fn` returns.
 *
 * @param fn - The function containing state updates to batch
 *
 * @example
 * ```ts
 * const count = $(Mut(0));
 * const name = $(Mut("Ada"));
 * $e(() => console.log(`${count.value} ${name.value}`));
 * batch(() => {
 *   count.value = 1;
 *   name.value = "John";
 * });
 * // The effect logged once, after both writes: "1 John"
 * ```
 *
 * @example
 * ```ts
 * // A nested batch waits for the outermost one to finish
 * const width = $(Mut(100));
 * const height = $(Mut(50));
 * batch(() => {
 *   batch(() => (width.value = 200)); // nothing runs yet
 *   height.value = 120;
 * }); // effects run here, once
 * ```
 */
export function batch(fn: () => void): void {
  batchDepth++;
  try {
    fn();
  } finally {
    if (--batchDepth === 0) flush();
  }
}

/**
 * Create a reactive effect: runs `fn` now, and again (synchronously)
 * whenever a signal it read changes.
 *
 * Effects created inside another effect (or inside a Show/Each/Match branch)
 * are owned by it and disposed automatically when it re-runs or is disposed.
 *
 * @param fn - The effect function to run
 * @returns A dispose function to stop the effect
 *
 * @example
 * ```ts
 * const count = $(Mut(0));
 * const stop = $e(() => {
 *   document.title = `Count: ${count.value}`;
 * });
 * stop(); // never runs again
 * ```
 *
 * @example
 * ```ts
 * // Runs at once, then again on every change
 * const online = $(Mut(true));
 * $e(() => console.log(online.value ? "back online" : "offline")); // logs "back online"
 * online.value = false; // logs "offline"
 * ```
 */
export function $e(fn: EffectFn): () => void {
  const e = effect(fn);
  return () => e.dispose();
}

const EFF_ACTIVE = 1 << 0;
const EFF_QUEUED = 1 << 1;

/**
 * An effect: a subscriber that re-runs `fn` when a dependency changes, and an
 * owner of whatever `fn` creates. One object per effect, with its methods on
 * the prototype: bindings create thousands of these, so no per-effect closures.
 */
class Effect implements Subscriber, Owner {
  deps: ReactiveNode[] = NO_DEPS;
  depVersions: number[] = NO_VERSIONS;
  depSlots: number[] = NO_DEP_SLOTS;
  runStart = 0;
  owned: Cleanup[] | undefined = undefined;
  parent: Owner | undefined;
  context: Record<symbol, unknown> | undefined = undefined;
  #flags = EFF_ACTIVE;
  #fn: EffectFn;

  constructor(fn: EffectFn, parent: Owner | undefined) {
    this.#fn = fn;
    this.parent = parent;
  }

  notify(): void {
    if ((this.#flags & (EFF_ACTIVE | EFF_QUEUED)) === EFF_ACTIVE) {
      this.#flags |= EFF_QUEUED;
      effectQueue.push(this);
    }
  }

  validate(): void {
    this.#flags &= ~EFF_QUEUED;
    if ((this.#flags & EFF_ACTIVE) !== 0 && depsChanged(this)) this.run();
  }

  run(): void {
    if (devHook !== undefined) devHook("run", this);
    // Dispose effects/computeds created by the previous run
    disposeOwner(this);

    // Clean up old dependencies before re-running
    // This ensures conditional branches don't leave stale subscriptions
    cleanupSubscriber(this);

    const prevSubscriber = activeSubscriber;
    const prevOwner = currentOwner;
    this.runStart = ++trackClock;
    activeSubscriber = this;
    currentOwner = this;
    try {
      this.#fn();
    } catch (error) {
      // A Catch above takes it; without one it propagates as before
      if (!handleError(this.parent, error)) throw error;
    } finally {
      activeSubscriber = prevSubscriber;
      currentOwner = prevOwner;
    }
  }

  dispose(): void {
    if ((this.#flags & EFF_ACTIVE) === 0) return;
    this.#flags &= ~EFF_ACTIVE;
    disposeOwner(this);
    cleanupSubscriber(this);
  }
}

/**
 * `$e` without the dispose closure: for bindings, which are disposed by their
 * owner and never by hand.
 * @internal
 */
export function effect(fn: EffectFn): { dispose(): void } {
  if (diagnoseHook !== undefined && currentOwner === undefined) diagnoseHook("W101", fn);
  return startEffect(fn);
}

/** Create, register and first-run an effect (no diagnostics). */
function startEffect(fn: EffectFn): Effect {
  const e = new Effect(fn, currentOwner);
  own(e);
  if (devHook !== undefined) devHook("effect", e);

  // Run immediately to establish initial dependencies
  e.run();

  return e;
}

/**
 * Signal types
 */

/**
 * Detects if T is a "plain object" (not a primitive, array, or function).
 * Branded types like `number & { [brand]: "px" }` extend primitives and are NOT plain objects.
 */
export type IsPlainObject<T> =
  T extends string | number | boolean | symbol | bigint | null | undefined ? false :
  T extends readonly unknown[] ? false :
  T extends Function ? false :
  T extends object ? true :
  false;

/**
 * Widens primitive types, arrays, and objects for assignment flexibility.
 * - Strings: "1rem" → string
 * - Numbers: 42 → number (branded numbers like Pixels preserved)
 * - Booleans: true → boolean
 * - Arrays: readonly [1, 3, 4] → number[]
 * - Objects: { readonly name: "evan"; age: 30 } → { name: string; age: number }
 */
export type Widen<T> = WidenWithin<T, T>;

/** True when `U` (already non-never) has two or more members. */
type IsUnion<U> = [U] extends [UnionToIntersection<U>] ? false : true;
type UnionToIntersection<U> = (U extends unknown ? (x: U) => void : never) extends (x: infer I) => void ? I : never;

/** A primitive carrying a brand (`string & { __brand }`) has keys its base type lacks. */
type IsBranded<T, Base> = [Exclude<keyof T, keyof Base>] extends [never] ? false : true;

/**
 * - A single inferred literal widens: `Mut("pen")` → `string`, `Mut(0)` → `number`.
 * - A literal union is a declared domain and is kept: `Mut<"pen" | "eraser">("pen")`
 *   stays `"pen" | "eraser"`, so writing `"pencil"` is a type error.
 * - Branded primitives are kept: `Mut<UserId>(id)` stays `UserId`.
 */
type WidenWithin<T, All> =
  T extends string ? (IsBranded<T, string> extends true ? T : string extends T ? string : IsUnion<Extract<All, string>> extends true ? T : string) :
  T extends number ? (IsBranded<T, number> extends true ? T : number extends T ? number : IsUnion<Extract<All, number>> extends true ? T : number) :
  T extends boolean ? boolean :
  T extends BuiltinInstance ? T :
  T extends readonly [] ? unknown[] :
  T extends readonly (infer U)[] ? Widen<U>[] :
  IsPlainObject<T> extends true ? { -readonly [K in keyof T]: WidenWithin<T[K], PropOf<All, K>> } :
  T;

/** Every key of every member of a union (`keyof` alone gives only the shared ones). */
type AllKeys<T> = T extends unknown ? keyof T : never;

/**
 * The type of key `K` across every object member of `All` that has it. Widening
 * a union member's key against this keeps a discriminant: in
 * `{ status: "a" } | { status: "b" }`, `status` is the union `"a" | "b"`, a
 * declared domain, so each member keeps its literal.
 */
type PropOf<All, K extends PropertyKey> = All extends object ? (K extends keyof All ? All[K] : never) : never;

/** Class instances that signals hand back untouched (rebuilding them as plain object types would lose their identity). */
type BuiltinInstance =
  | Node | Event | Date | RegExp | Error | Promise<unknown>
  | Map<unknown, unknown> | Set<unknown> | WeakMap<WeakKey, unknown> | WeakSet<WeakKey>;

/**
 * Makes the getter type readable (mutable but with preserved literals for intellisense).
 * - Primitives: preserved ("1rem" stays "1rem", branded types preserved)
 * - Arrays: readonly [1, 3, 4] → (1 | 3 | 4)[]
 * - Objects: { readonly name: "evan" } → { name: "evan" } (mutable, literals preserved)
 * - Built-in instances (DOM nodes, events, dates, maps, ...): kept as they are, so
 *   a signal holding an element reads as that element
 */
export type Readable<T> =
  T extends string | number | boolean | symbol | bigint | null | undefined ? T :  // Preserve primitives (including branded)
  T extends BuiltinInstance ? T :
  T extends readonly (infer U)[] ? U[] :
  IsPlainObject<T> extends true ? { -readonly [K in keyof T]: Readable<T[K]> } :
  T;

/**
 * A read-only reactive signal.
 * 
 * Signals track their dependencies automatically and update when dependencies change.
 * Read the value by calling the signal or accessing `.value`.
 * 
 * @example
 * ```ts
 * const count = $(Mut(0));
 * const double = $(() => count.value * 2); // Signal<number>
 *
 * double.value; // 0
 * count.value = 5;
 * double.value; // 10
 * ```
 * 
 * @template T - The type of the signal's value
 */
export interface Signal<T> {
  /** Call the signal as a function to read its value (tracks dependencies). */
  (): Readable<T>;
  /** Read the current value (tracks dependencies). */
  readonly value: Readable<T>;
  /** Read the current value without tracking dependencies. */
  peek(): Readable<T>;
}

/**
 * Tells the types of writable and read-only signals apart. TypeScript lets a
 * `readonly value` stand in for a writable one, so without a key of its own a
 * read-only signal would pass as a `WritableSignal` and throw at the first
 * write. Only in the types: no signal has this key.
 */
declare const WRITABLE: unique symbol;

/**
 * A writable reactive signal for primitives.
 *
 * Create with `$(Mut(initialValue))`, where the initial value is a primitive
 * (string, number, boolean, null or undefined); `$(value)` alone is read-only.
 * Write by setting `.value` or by calling the signal with a new value.
 *
 * @example
 * ```ts
 * const name = $(Mut("Ada"));
 * name.value = "Grace"; // update via .value
 * name("Hedy");         // or call with the new value
 * name.value;           // "Hedy"
 * ```
 * 
 * @template T - The type of the signal's value
 */
export interface WritableSignal<T> extends Signal<T> {
  /** Only in the types: what a read-only `Signal` lacks, so it can't be passed as a writable one. */
  readonly [WRITABLE]: true;
  /** Call with a value to update the signal. */
  (newValue: Widen<T>): void;
  /** Get: returns readable type (mutable arrays, literal primitives). Set: accepts widened type. */
  get value(): Readable<T>;
  set value(v: Widen<T>);
}

/**
 * What a callback has and a signal doesn't. A signal can be called too, so
 * without this it would pass as content or as a handler: nothing would show or
 * happen, and a writable one would be written to. Only in the types: `Why` is
 * what the compile error says.
 * @internal
 */
export interface NotASignal<Why extends string = "A signal can't render content. Show it as text: p(signal), or p(signal, { class: 'note' })"> {
  /** Only a signal has it. */
  readonly peek?: Why;
}

/** Marks a function as a signal (on the shared prototypes, so no per-signal property). */
const SIGNAL = Symbol("signal");

/** Passed to a signal function, makes it return its value without tracking (see `peek`). */
const PEEK = Symbol("peek");

/** A signal function as the shared accessors see it (`this`). */
type SignalFunction = (arg?: unknown) => unknown;

/**
 * Prototypes of writable and computed signal functions. The `value` accessor
 * and `peek` live here instead of on each signal: per-instance accessors give
 * every signal its own hidden class (V8 then stores its properties as a
 * dictionary), which cost ~600 bytes a signal. `this` is the signal function.
 */
const COMPUTED_PROTO: object = /*#__PURE__*/ Object.create(Function.prototype, {
  value: { get(this: SignalFunction) { return this(); } },
  peek: { value(this: SignalFunction) { return this(PEEK); } },
  [SIGNAL]: { value: true },
});

/** Adds the `value` setter (a read-only signal's write path throws E001). */
const SIGNAL_PROTO: object = /*#__PURE__*/ Object.create(COMPUTED_PROTO, {
  value: {
    get(this: SignalFunction) { return this(); },
    set(this: SignalFunction, v: unknown) { this(v); },
  },
});

/**
 * Create a writable signal
 */
function createSignal<T>(initial: T, readonly: boolean = false): Signal<T> | WritableSignal<T> {
  const node: ReactiveNode = {
    version: 0,
    subs: NO_SUBS,
    subSlots: NO_SLOTS,
    tracker: undefined,
    trackedAt: 0,
  };

  let currentValue = initial;

  const signal = function (newValue?: T | typeof PEEK): T | void {
    // Write path
    if (arguments.length > 0) {
      // Peek: read without tracking (inspired by SolidJS)
      if (newValue === PEEK) return currentValue;
      if (readonly) {
        throw new TypeError(readOnlySignal());
      }
      if (!Object.is(currentValue, newValue)) {
        currentValue = newValue!;
        trigger(node);
      }
      return;
    }

    // Read path
    track(node);
    if (activeSubscriber === undefined && diagnoseHook !== undefined && !readonly) untrackedRead(signal);
    return currentValue;
  } as WritableSignal<T>;

  Object.setPrototypeOf(signal, SIGNAL_PROTO);
  return signal;
}

const CMP_STALE = 1 << 0;
const CMP_INIT = 1 << 1;
const CMP_DETACHED = 1 << 2;
const CMP_ERROR = 1 << 3;

/**
 * A computed value: at once a source (readers subscribe to it) and a
 * subscriber (it tracks what it reads). One object for both roles, methods on
 * the prototype.
 *
 * Uses version-based dirty checking (inspired by Preact Signals): a stale
 * computed only recomputes if a dependency's version moved, and only bumps
 * its own version if the result actually changed.
 */
class Computed<T> implements ReactiveNode, Subscriber {
  // As a source
  version = 0;
  subs: Subscriber[] = NO_SUBS;
  subSlots: number[] = NO_SLOTS;
  tracker: Subscriber | undefined = undefined;
  trackedAt = 0;
  // As a subscriber
  deps: ReactiveNode[] = NO_DEPS;
  depVersions: number[] = NO_VERSIONS;
  depSlots: number[] = NO_DEP_SLOTS;
  runStart = 0;

  #compute: () => T;
  #current: T | undefined = undefined;
  #flags = CMP_STALE;
  #error: unknown = undefined;

  constructor(compute: () => T) {
    this.#compute = compute;
  }

  notify(): void {
    // Already stale → our subscribers were already notified
    if ((this.#flags & CMP_STALE) !== 0) return;
    this.#flags |= CMP_STALE;
    const subs = this.subs;
    for (let i = 0; i < subs.length; i++) {
      subs[i]!.notify();
    }
  }

  refresh(): void {
    const flags = this.#flags;
    if ((flags & CMP_STALE) === 0) return;
    this.#flags = flags & ~CMP_STALE;
    if ((flags & (CMP_INIT | CMP_DETACHED)) === CMP_INIT && !depsChanged(this)) return;
    this.#flags &= ~CMP_DETACHED;
    if (devHook !== undefined) devHook("run", this);

    // Clean up old dependencies
    cleanupSubscriber(this);

    // Computeds aren't owners: they recompute lazily from arbitrary contexts,
    // so anything created inside must not attach to whoever triggered the read
    const prevSubscriber = activeSubscriber;
    const prevOwner = currentOwner;
    this.runStart = ++trackClock;
    activeSubscriber = this;
    currentOwner = undefined;
    let newValue: T;
    try {
      newValue = this.#compute();
    } catch (e) {
      // Cache the error like a value: readers rethrow it, and because the
      // deps read before the throw stay tracked (and readers keep tracking
      // this node), a later change to them recomputes and recovers. Throwing
      // out of refresh instead would drop readers' subscriptions for good.
      this.#error = e;
      this.#flags = (this.#flags | CMP_INIT | CMP_ERROR) & ~CMP_STALE;
      this.version = ++globalVersion;
      return;
    } finally {
      activeSubscriber = prevSubscriber;
      currentOwner = prevOwner;
    }

    if ((this.#flags & (CMP_INIT | CMP_ERROR)) !== CMP_INIT || !Object.is(this.#current, newValue)) {
      this.#current = newValue;
      this.#flags = (this.#flags | CMP_INIT) & ~CMP_ERROR;
      this.#error = undefined;
      this.version = ++globalVersion;
    }
  }

  /** The value, refreshed; tracked unless `peek` (rethrows a cached error). */
  read(peek: boolean): T {
    this.refresh();
    // Track this computed as a dependency (also when it holds an error)
    if (!peek) track(this);
    if ((this.#flags & CMP_ERROR) !== 0) throw this.#error;
    return this.#current as T;
  }

  /**
   * The creating scope was disposed: stop listening to sources. A later read
   * recomputes from scratch (and re-subscribes).
   */
  dispose(): void {
    cleanupSubscriber(this);
    this.#flags |= CMP_STALE | CMP_DETACHED;
  }
}

/**
 * Create a computed signal
 */
function createComputed<T>(compute: () => T): Signal<T> {
  const c = new Computed(compute);
  own(c);
  if (devHook !== undefined) devHook("computed", c, c);

  // Initial computation
  c.refresh();

  const signal = function (arg?: typeof PEEK): T {
    return c.read(arg === PEEK);
  } as Signal<T>;

  Object.setPrototypeOf(signal, COMPUTED_PROTO);
  return signal;
}

/**
 * Ask "is this key the current value?" for many keys, at O(1) per change.
 *
 * Returns a function `is(key)`: true when `key` equals what `source` returns
 * (`Object.is`). A binding or computed that calls `is(key)` depends on that
 * key only, so when the value moves from `a` to `b` exactly the readers of `a`
 * and `b` update, not every reader. Use it for a selected row, an active tab,
 * or a hovered item in a long list, where `$(() => selected.value === id)` in
 * every row would re-check all rows on each change.
 *
 * The selector belongs to the scope it's created in and stops with it.
 *
 * @param source - The current value: a signal, or a function that reads signals
 * @returns `is(key)`, which tracks `key` alone
 *
 * @example
 * ```ts
 * const selected = $(Mut(0));
 * const isSelected = selector(selected);
 * const rows = $(Shallow([{ id: 1, label: "one" }, { id: 7, label: "seven" }]));
 *
 * Each(() => rows.value, (row) => {
 *   tr({ class: $(() => (isSelected(row.id) ? "danger" : "")) }, () => {
 *     td(row.label);
 *   });
 * });
 * selected.value = 7; // updates the row that was selected and row 7, no others
 * ```
 *
 * @example
 * ```ts
 * // A selector over a function: `isActive` tracks each key it is asked about
 * const route = $(Mut("home"));
 * const isActive = selector(() => route.value);
 * p($(() => (isActive("home") ? "Home (current)" : "Home")));
 * route.value = "about"; // only the "home" and "about" links update
 * ```
 */
export function selector<T>(source: () => T): (key: T) => boolean {
  // Read through a computed, so `is` sees the current value even before the
  // effect below has run (inside a batch)
  const value = createComputed(source);
  /** One node per key a binding is watching; dropped when its last reader leaves */
  const nodes = new Map<unknown, ReactiveNode & { key: unknown }>();
  const release = (node: ReactiveNode): void => {
    const key = (node as ReactiveNode & { key: unknown }).key;
    if (nodes.get(key) === node) nodes.delete(key);
  };

  let previous: unknown = value.peek();
  // Not `effect`: a selector at module scope is fine (W101 is about user effects)
  startEffect(() => {
    const next = value();
    const prev = previous;
    if (Object.is(prev, next)) return;
    previous = next;
    const a = nodes.get(prev);
    const b = nodes.get(next);
    if (a !== undefined && b !== undefined) triggerAll([a, b]);
    else if (a !== undefined) trigger(a);
    else if (b !== undefined) trigger(b);
  });

  return (key: T): boolean => {
    const sub = activeSubscriber;
    if (sub !== undefined) {
      let node = nodes.get(key);
      if (node === undefined) {
        node = { version: 0, subs: NO_SUBS, subSlots: NO_SLOTS, tracker: undefined, trackedAt: 0, release, key };
        nodes.set(key, node);
      }
      trackIn(sub, node);
    }
    return Object.is(key, value.peek());
  };
}

// =============================================================================
// MUTABILITY HELPERS
// =============================================================================

const MUTABLE = Symbol("mutable");
const SHALLOW = Symbol("shallow");

const readOnlySignal = () =>
  fiaMessage("E001", "Cannot write a read-only signal. Create it with $(Mut(value)), or derive it with $(() => ...).");

/** E002/E003: a write or delete on a key the store wasn't told is writable. */
const readOnlyKey = (code: string, verb: string, key: PropertyKey) =>
  fiaMessage(
    code,
    `Cannot ${verb} the read-only store key "${String(key)}". ` +
    `Make it writable where the store is created: $(obj, "${String(key)}"), $(Mut(obj)) or Mut(value).`,
  );

/** Wrapper for mutable primitive values */
export type Mutable<T> = { value: T;[MUTABLE]: true };

/**
 * Opt in to mutability: `$(Mut(primitive))` creates a writable signal, and
 * `$(Mut(object))` a store whose top-level keys are writable.
 *
 * @example
 * ```ts
 * const count = $(Mut(0));
 * count.value++; // ✅
 *
 * const fixed = $(0);
 * // fixed.value++; // ❌ compile error: $(0) has no writable value, and it throws at runtime
 * ```
 *
 * @example
 * ```ts
 * // Mut on an object: a store whose top-level keys are all writable
 * const user = $(Mut({ name: "Ada", age: 36 }));
 * user.age++;
 * user.name = "Grace";
 * ```
 */
export function Mut<T>(value: T): Mutable<T> {
  return { value, [MUTABLE]: true };
}

/** Wrapper for shallow (non-proxied) writable signals */
export type ShallowValue<T> = { value: T; [SHALLOW]: true };

/**
 * Opt in to a shallow writable signal: `$(Shallow(value))` stores an object or
 * array reference directly in a `WritableSignal<T>` without wrapping it or its
 * entries in `Proxy` stores. Use it for large arrays where per-row reactivity
 * already lives in signals (avoiding per-item `Proxy` overhead).
 *
 * @example
 * ```ts
 * const rows = $(Shallow<Array<{ id: number }>>([]));
 * rows.value = [...rows.value, { id: 1 }]; // ✅ replaces reference, no deep Proxy
 * ```
 *
 * @example
 * ```ts
 * // Effects still track the signal: assign a new array to update them
 * const selectedRows = $(Shallow<number[]>([]));
 * $e(() => console.log(`${selectedRows.value.length} selected`));
 * selectedRows.value = [1, 4]; // logs "2 selected"
 * ```
 */
export function Shallow<T>(value: T): ShallowValue<T> {
  return { value, [SHALLOW]: true };
}

function isShallowWrapper<T>(value: unknown): value is ShallowValue<T> {
  return value !== null && typeof value === "object" && (value as { [SHALLOW]?: unknown })[SHALLOW] === true;
}

/**
 * Check whether `value` is a `Mut()` wrapper.
 * @internal
 */
export function isMutableWrapper(value: unknown): value is Mutable<unknown> {
  return value !== null && typeof value === "object" && (value as { [MUTABLE]?: unknown })[MUTABLE] === true;
}

function hasRaw<T>(value: T): value is T & { readonly [RAW]: T } {
  return value !== null && typeof value === "object" && RAW in value;
}

/**
 * Unwrap a reactive store proxy to its raw target (returns `value` as-is otherwise).
 * @internal
 */
export function rawOf<T>(value: T): T {
  return hasRaw(value) ? value[RAW] : value;
}

// =============================================================================
// REACTIVE STORE (Proxy-based object reactivity)
// =============================================================================

/** Symbol to mark an object as a reactive proxy */
const REACTIVE_PROXY = Symbol("reactive-proxy");

/** Symbol to access the raw (unwrapped) object */
const RAW = Symbol("raw");

/** Store node for the key set (Object.keys, for...in, `in` on missing keys) */
const ITERATE = Symbol("iterate");

/**
 * Array stores only: a node that changes on any write to the array (an index,
 * its length, a delete). `Each` tracks this one node instead of every index
 * it reads, since it reconciles the whole list on any change anyway.
 */
const ITEMS = Symbol("items");

/**
 * Subscribe the running effect to every change of `list` if it's an array
 * store (no-op otherwise). See `ITEMS`.
 * @internal
 */
export function trackItems(list: unknown): void {
  if (activeSubscriber !== undefined && isReactiveProxy(list)) void (list as { [ITEMS]: unknown })[ITEMS];
}

/**
 * Array methods that write. Called on a store they run as one batch and
 * untracked: one notification instead of one per index they touch, no
 * effect ever sees a half-sorted array, and an effect that pushes doesn't
 * subscribe to the length it just changed (which would re-run it forever).
 */
const ARRAY_MUTATORS: Record<string, true> = {
  push: true, pop: true, shift: true, unshift: true, splice: true,
  sort: true, reverse: true, fill: true, copyWithin: true,
};

/** Wrap an array method to run untracked inside one batch. */
function batchedMutator(method: (...args: unknown[]) => unknown): (...args: unknown[]) => unknown {
  return function (this: unknown, ...args: unknown[]) {
    const prevSubscriber = activeSubscriber;
    activeSubscriber = undefined;
    batchDepth++;
    try {
      return method.apply(this, args);
    } finally {
      activeSubscriber = prevSubscriber;
      if (--batchDepth === 0) flush();
    }
  };
}

/** Trigger several nodes as one update (no flush between them). */
function triggerAll(nodes: ReactiveNode[]): void {
  if (nodes.length === 1) {
    trigger(nodes[0]!);
    return;
  }
  batchDepth++;
  try {
    for (let i = 0; i < nodes.length; i++) trigger(nodes[i]!);
  } finally {
    if (--batchDepth === 0) flush();
  }
}

/**
 * Utility type to extract keys that are wrapped in Mutable<T>
 */
export type MutableKeys<T> = T extends readonly unknown[]
  ? never // Over an array this mapping yields `number` (from length), which would make indexes writable
  : {
      [K in keyof T]-?: T[K] extends Mutable<infer U>
      ? (IsPlainObject<U> extends true ? never : K)
      : never
    }[keyof T];

/**
 * Reactive store type - immutable by default.
 * - By default, all properties are readonly and strictly typed (literals preserved).
 * - Properties specified in `M` (Mutable Keys) become -readonly and Widened (mutable primitives).
 * - Properties wrapped in `Mut()` are automatically treated as mutable.
 * - A union is typed member by member, like the plain union it wraps: each
 *   member keeps its own fields and narrows on its tag. `M` may name any
 *   member's keys.
 * - `$raw` (the unwrapped object) is on the store `$()` returns. Objects read
 *   from it are typed by their shape alone, so a writable object field accepts
 *   a plain object of its type.
 */
export type ReactiveStore<T extends object, M extends AllKeys<T> = never> = StoreOf<T, M, T> & {
  /** Access the raw unwrapped object (escape hatch) */
  readonly $raw: T;
};

/**
 * Distributes over the members of `T`; `Whole` is the full union, for widening.
 * An array store stays an array type: mapped element by element (readonly
 * unless the store is mutable), never key by key, which would drag its
 * methods and symbol keys through the store mapping.
 */
type StoreOf<T, M, Whole> = T extends readonly unknown[]
  ? [M] extends [never] ? ReadonlyStoreArray<T> : WritableStoreArray<T>
  : T extends object ? StoreNode<T, (M & keyof T) | MutableKeys<T>, Whole> : never;

/** A mutable array store (`$(Mut([...]))`): index writes allowed, elements read as the store reads values. */
type WritableStoreArray<A> = { -readonly [I in keyof A]: WritableStoreValue<A[I], A[I]> };

/**
 * An object read from a store: typed member by member, without `$raw`, and
 * merged into one object type so it reads as a plain shape.
 */
type StoreView<T, M = never> = StoreViewOf<T, M, T>;
type StoreViewOf<T, M, Whole> = T extends object
  ? { [K in keyof StoreNode<T, (M & keyof T) | MutableKeys<T>, Whole>]: StoreNode<T, (M & keyof T) | MutableKeys<T>, Whole>[K] }
  : never;

type StoreNode<T, M extends keyof T, Whole> = {
  // Mutable keys: remove readonly, widen against the key's type across the union, wrap objects
  -readonly [K in M]: WritableStoreValue<T[K], PropOf<Whole, K>>;
} & {
  // Immutable keys: keep readonly and literal types, wrap objects
  readonly [K in Exclude<keyof T, M>]: ReadonlyStoreValue<T[K]>;
};

/**
 * A value at a writable key, member by member. Primitives widen as in
 * `Widen` (a declared literal union is kept); objects widen their literals
 * the same way, so a plain object of the field's type can be assigned.
 */
type WritableStoreValue<V, All> = V extends object
  ? V extends Function ? V
  : V extends readonly unknown[] ? Widen<V>
  : V extends Mutable<infer U> ? MutableStoreValue<U>
  : V extends { readonly $raw: unknown } ? V
  : StoreView<WidenWithin<V, All>> // Children inherit immutability by default
  : WidenWithin<V, All>;

/** A `Mut()`-wrapped value: an object becomes a store with every key writable. */
type MutableStoreValue<U> = U extends object ? StoreView<U, AllKeys<U>> : Widen<U>;

/**
 * An array read from a read-only store key. The runtime freezes it, so it is
 * readonly (no `push`, no index writes) and its elements are read the way the
 * store reads values: objects as read-only stores, `Mut()` slots unwrapped.
 * Mapped over the array type, so tuples stay tuples.
 */
type ReadonlyStoreArray<A> = { readonly [I in keyof A]: ReadonlyStoreValue<A[I]> };

/** A value at a read-only key, member by member: literals kept, objects wrapped. */
type ReadonlyStoreValue<V> = V extends object
  ? V extends Function ? V
  : V extends readonly unknown[] ? ReadonlyStoreArray<V>
  : V extends Mutable<infer U> ? MutableStoreValue<U> // Unwrap AND make mutable!
  : V extends { readonly $raw: unknown } ? V
  : StoreView<V> // Children inherit immutability by default
  : V;

/**
 * Utility type to mark specific keys as mutable in a ReactiveStore.
 * Useful when working with readonly source types.
 */
export type Mut<T, K extends keyof T> = {
  -readonly [P in K]: T[P];
} & Omit<T, K>;

/**
 * Utility type to mark specific keys as immutable in a ReactiveStore.
 */
export type Imut<T, K extends keyof T> = {
  readonly [P in K]: T[P];
} & Omit<T, K>;

/**
 * Check if a value is already a reactive proxy
 */
function isReactiveProxy(value: unknown): boolean {
  return value !== null && typeof value === "object" && REACTIVE_PROXY in value;
}

/** Whether `key` is writable under `mutability` (a store's mode or key set). */
function isWritable(mutability: Set<PropertyKey> | boolean, key: PropertyKey): boolean {
  return typeof mutability === "boolean" ? mutability : mutability.has(key);
}

/** Nested proxy wrappers shared across stores, keyed by raw object and mutability */
const proxyCache = new WeakMap<object, { readonly?: object; mutable?: object }>();

/**
 * The Proxy handler of one store, holding that store's state; the traps are
 * its methods (Proxy calls them with the handler as `this`). A class rather
 * than a handler literal of closures: stores nested in arrays are created per
 * item, so per-store closures, Maps and WeakMaps add up. Nodes are created on
 * first need, so a store read only while rendering (not tracked) costs the
 * proxy and this object.
 */
class StoreHandler<T extends object> implements ProxyHandler<T> {
  /** Per-property reactive nodes, created when a read is tracked */
  #nodes: Map<PropertyKey, ReactiveNode> | undefined = undefined;
  /** Batched wrappers for ARRAY_MUTATORS, created on first use */
  #mutators: Record<string, (...args: unknown[]) => unknown> | undefined = undefined;
  #isArray: boolean;
  #mutability: Set<PropertyKey> | boolean;

  constructor(isArray: boolean, mutability: Set<PropertyKey> | boolean) {
    this.#isArray = isArray;
    this.#mutability = mutability;
  }

  /** Subscribe the running effect/computed (if any) to `key`. */
  #track(key: PropertyKey): void {
    const sub = activeSubscriber;
    if (sub === undefined) return;
    const nodes = (this.#nodes ??= new Map());
    let node = nodes.get(key);
    if (node === undefined) {
      node = { version: 0, subs: NO_SUBS, subSlots: NO_SLOTS, tracker: undefined, trackedAt: 0 };
      nodes.set(key, node);
    }
    trackIn(sub, node);
  }

  /** A nested object's proxy, cached per raw object and mutability. */
  #wrap(raw: object, cacheKey: object, mutable: boolean): object {
    let entry = proxyCache.get(cacheKey);
    if (entry !== undefined) {
      const cached = mutable ? entry.mutable : entry.readonly;
      if (cached !== undefined) return cached;
    } else {
      entry = {};
      proxyCache.set(cacheKey, entry);
    }
    const proxy = createStore(raw, mutable);
    if (mutable) entry.mutable = proxy;
    else entry.readonly = proxy;
    return proxy;
  }

  get(target: T, key: PropertyKey, receiver: unknown): unknown {
    // Special accessor for raw object
    if (key === RAW || key === "$raw") return target;

    // Mark as reactive proxy
    if (key === REACTIVE_PROXY) return true;

    if (key === ITEMS) {
      if (this.#isArray) this.#track(ITEMS);
      return undefined;
    }

    const value: unknown = Reflect.get(target, key, receiver);

    // Writing array methods: batched + untracked (see ARRAY_MUTATORS).
    // Checked only for function values so plain reads pay nothing.
    if (this.#isArray && typeof value === "function" && ARRAY_MUTATORS[key as string] === true) {
      return ((this.#mutators ??= {})[key as string] ??= batchedMutator(value as (...a: unknown[]) => unknown));
    }

    this.#track(key);  // Track this property access

    // Deep reactivity: wrap nested objects in proxies
    // Check for Mutable wrapper first to unwrap
    if (isMutableWrapper(value)) {
      // It's a Mutable wrapper! Treat inner value as mutable. The cache is
      // keyed by the wrapper itself, for a stable proxy reference.
      const inner = value.value;
      if (inner !== null && typeof inner === "object") return this.#wrap(inner, value, true);
      return inner;
    }

    if (value !== null && typeof value === "object" && !isReactiveProxy(value) && !isResult(value)) {
      return this.#wrap(value, value, isWritable(this.#mutability, key));
    }

    return value;
  }

  set(target: T, key: PropertyKey, value: unknown, receiver: unknown): boolean {
    // Enforce immutability
    let isMutableKey = isWritable(this.#mutability, key);

    const oldValue: unknown = Reflect.get(target, key, receiver);

    // Logic: If the value being overwritten is a Mut() wrapper,
    // strict immutability shouldn't apply - the user explicitly opted in.
    // We promote this key to be mutable for future writes too.
    // BUT: If the inner value is an object, we should NOT allow replacing the wrapper itself.
    // Mut({...}) means the *contents* are mutable, not the reference on the parent.
    if (!isMutableKey && isMutableWrapper(oldValue)) {
      // Allow if primitive (value is not object or is null)
      // Note: Mut(null) is ambiguous but usually means nullable primitive slot.
      if (oldValue.value === null || typeof oldValue.value !== "object") {
        this.#promote(key);
        isMutableKey = true;
      }
    }

    if (!isMutableKey) {
      throw new TypeError(
        readOnlyKey("E002", "write", key),
      );
    }

    const rawValue: unknown = rawOf(value);

    const hadKey = oldValue !== undefined || Object.prototype.hasOwnProperty.call(target, key);
    if (hadKey && Object.is(oldValue, rawValue)) return true;  // No change

    const isArray = this.#isArray;
    const oldLength = isArray ? (target as unknown[]).length : 0;

    Reflect.set(target, key, rawValue, receiver);

    // Keep oldValue's cached proxy: the cache is keyed by the raw object, not
    // the slot, and an object overwritten here may still live at another
    // index (splice/reverse/sort). Dropping it would mint a second proxy with
    // its own property nodes, silently cutting off bindings made through the
    // first one. The WeakMap releases it once the object is unreachable.

    // No nodes: nothing ever subscribed to this store, so nothing to notify
    const nodes = this.#nodes;
    if (nodes === undefined) return true;

    const node = nodes.get(key);
    // Fast path: overwriting an existing key of a plain object
    if (hadKey && !isArray) {
      if (node) trigger(node);
      return true;
    }

    const changed: ReactiveNode[] = [];
    if (node) changed.push(node);
    if (!hadKey) {
      const keysNode = nodes.get(ITERATE);
      if (keysNode) changed.push(keysNode);
    }
    if (isArray) {
      const itemsNode = nodes.get(ITEMS);
      if (itemsNode) changed.push(itemsNode);
      const newLength = (target as unknown[]).length;
      if (key !== "length" && newLength !== oldLength) {
        // arr[arr.length] = x grows the array without a "length" write
        const lengthNode = nodes.get("length");
        if (lengthNode) changed.push(lengthNode);
      } else if (key === "length" && newLength < oldLength) {
        // Truncation removes indices without writing them
        for (let i = newLength; i < oldLength; i++) {
          const indexNode = nodes.get(String(i));
          if (indexNode) changed.push(indexNode);
        }
      }
    }
    if (changed.length > 0) triggerAll(changed);

    return true;
  }

  /** Make `key` writable from now on (it held a primitive `Mut()` slot). */
  #promote(key: PropertyKey): void {
    if (this.#mutability === false) this.#mutability = new Set();
    if (this.#mutability instanceof Set) this.#mutability.add(key);
  }

  // Handle 'in' operator — tracked, so `"k" in store` updates when k appears
  has(target: T, key: PropertyKey): boolean {
    if (key === REACTIVE_PROXY || key === RAW || key === "$raw") return true;
    this.#track(key);
    return Reflect.has(target, key);
  }

  // Handle Object.keys, for...in, etc. — tracked against the key set
  ownKeys(target: T): ArrayLike<string | symbol> {
    this.#track(ITERATE);
    if (Array.isArray(target)) this.#track("length");
    return Reflect.ownKeys(target);
  }

  // Handle delete
  deleteProperty(target: T, key: PropertyKey): boolean {
    // Enforce immutability
    let isMutableKey = isWritable(this.#mutability, key);

    if (!isMutableKey) {
      const oldValue: unknown = Reflect.get(target, key);
      if (isMutableWrapper(oldValue)) {
        // Allow deleting a Mut wrapper ONLY if it's a primitive
        if (oldValue.value === null || typeof oldValue.value !== "object") {
          this.#promote(key);
          isMutableKey = true;
        }
      }
    }

    if (!isMutableKey) {
      throw new TypeError(
        readOnlyKey("E003", "delete", key),
      );
    }

    const hadKey = Reflect.has(target, key);
    const result = Reflect.deleteProperty(target, key);

    const nodes = this.#nodes;
    if (hadKey && result && nodes !== undefined) {
      const changed: ReactiveNode[] = [];
      const node = nodes.get(key);
      if (node) changed.push(node);
      const keysNode = nodes.get(ITERATE);
      if (keysNode) changed.push(keysNode);
      if (this.#isArray) {
        const itemsNode = nodes.get(ITEMS);
        if (itemsNode) changed.push(itemsNode);
      }
      if (changed.length > 0) triggerAll(changed);
    }

    return result;
  }
}

/**
 * Create a reactive store from an object.
 * Uses Proxy for fine-grained per-property reactivity.
 */
function createStore<T extends object>(initial: T, mutability: Set<PropertyKey> | boolean = false): ReactiveStore<T> {
  // Strict Immutability: Freeze the object if it has no mutable keys/wrappers
  const isStrictlyImmutable = mutability === false || (mutability instanceof Set && mutability.size === 0);

  if (isStrictlyImmutable) {
    let hasMutableWrappers = false;

    // Scan for Mut wrappers
    // Using for...in to be safe with prototypes, though usually initial is plain object
    for (const key in initial) {
      if (isMutableWrapper(initial[key])) {
        hasMutableWrappers = true;
        break;
      }
    }

    if (Array.isArray(initial) && !hasMutableWrappers) {
      for (let i = 0; i < initial.length; i++) {
        if (isMutableWrapper(initial[i])) {
          hasMutableWrappers = true;
          break;
        }
      }
    }

    if (!hasMutableWrappers) {
      // Eagerly replace nested objects with their proxies before freezing
      // This ensures Proxy Invariants are met (target prop value === get trap result)
      if (Array.isArray(initial)) {
        for (let i = 0; i < initial.length; i++) {
          const val: unknown = initial[i];
          if (val && typeof val === "object" && !isMutableWrapper(val) && !isReactiveProxy(val) && !isResult(val)) {
            // Recursively create frozen immutable proxy
            initial[i] = createStore(val, false);
          }
        }
      } else {
        for (const key in initial) {
          const val: unknown = initial[key];
          if (val && typeof val === "object" && !isMutableWrapper(val) && !isReactiveProxy(val) && !isResult(val)) {
            // Recursively create frozen immutable proxy
            (initial as Record<string, unknown>)[key] = createStore(val, false);
          }
        }
      }
      Object.freeze(initial);
    }
  }

  const proxy = new Proxy(initial, new StoreHandler<T>(Array.isArray(initial), mutability));

  // The store's type is computed member by member from T (a conditional
  // type), which TypeScript can't relate to a generic T: convert once, here.
  return proxy as unknown as ReactiveStore<T>;
}

/**
 * Checks if a type has extra properties beyond its base primitive type.
 * Used to detect branded types (e.g., `Pixels = number & { [brand]: "px" }`).
 */
/**
 * Create a signal, a computed value, or a reactive store. Everything is
 * read-only unless you opt in.
 *
 * - `$(primitive)` → a read-only `Signal<T>`
 * - `$(Mut(primitive))` → a `WritableSignal<T>`
 * - `$(() => expr)` → a computed `Signal<T>`, cached and recomputed lazily
 * - `$(object)` → a frozen `ReactiveStore`; each property is reactive
 * - `$(object, "key", …)` → a store whose listed keys are writable
 * - `$(Mut(object))` → a store whose top-level keys are all writable
 *
 * @param initial - The initial value, object, or computation function
 * @returns A signal for primitives and functions, a store for objects
 *
 * @example
 * ```ts
 * // A computed: recomputed when count changes, cached until then
 * const count = $(Mut(0));
 * const double = $(() => count.value * 2);
 * p($(() => `Double: ${double.value}`));
 * ```
 *
 * @example
 * ```ts
 * // A shallow writable signal: replace the array, don't mutate it
 * const rows = $(Shallow<{ id: number }[]>([]));
 * rows.value = [...rows.value, { id: 1 }];
 * ```
 *
 * @example
 * ```ts
 * // A writable signal holding a Result
 * import type { Result } from "fia";
 * const parsed = $(Mut<Result<number, string>>(ok(1)));
 * parsed.value = err("not a number");
 * ```
 *
 * @example
 * ```ts
 * // A read-only signal holding a Result
 * const lookup = $(ok("Ada"));
 * // lookup.value = err("gone"); // ❌ compile error: without Mut(), a Result signal is read-only
 * ```
 *
 * @example
 * ```ts
 * // A writable primitive
 * const name = $(Mut("Ada"));
 * name.value = "Grace";
 * ```
 *
 * @example
 * ```ts
 * // Computed text keeps its pattern: this is a Signal<`row-${number}`>
 * const row = $(Mut(1));
 * const id = $(() => `row-${row.value}`);
 * p("Selected", { id });
 * ```
 *
 * @example
 * ```ts
 * // A writable array: a store whose array methods update it
 * const todos = $(Mut(["write docs"]));
 * todos.push("ship it");
 * ```
 *
 * @example
 * ```ts
 * // A writable object: every top-level key can be written
 * const user = $(Mut({ name: "Ada", age: 36 }));
 * user.age++;
 * user.name = "Grace";
 * ```
 *
 * @example
 * ```ts
 * // A read-only object: reads are reactive, writes don't compile
 * const user = $({ name: "Ada", age: 36 });
 * p($(() => user.name));
 * // user.age = 37; // ❌ compile error: no key of this store is writable
 * ```
 *
 * @example
 * ```ts
 * // An object with some keys writable: only "age" can change
 * const state = $({ name: "Ada", age: 36 }, "age");
 * state.age++;
 * // state.name = "Grace"; // ❌ compile error: "name" wasn't listed, so it's read-only
 * ```
 *
 * @example
 * ```ts
 * // A read-only primitive: a Signal<string>
 * const title = $("Inbox");
 * p(title);
 * ```
 *
 * @example
 * ```ts
 * // A read-only array: a store that can't be written
 * const colors = $(["red", "green", "blue"]);
 * p($(() => colors.join(", ")));
 * ```
 */
// Overload 1: Computed text: `row-${i}` keeps its pattern, for the ids and classes made of it
export function $<T extends string | null | undefined>(compute: () => T): Signal<T>;
// Overload 1b: Computed (function)
export function $<T>(compute: () => T): Signal<T>;
// Overload 2: Shallow writable signal (no deep Proxy wrapping)
export function $<T>(initial: ShallowValue<T>): WritableSignal<T>;
// Overload 3: Mutable Results (atomic immutable values held in a signal)
export function $<T, E>(initial: Mutable<Result<T, E>>): WritableSignal<Result<T, E>>;
// Overload 3: Immutable Results
export function $<T, E>(initial: Result<T, E>): Signal<Result<T, E>>;
// Overload 4: Mutable Primitives
export function $<const T extends string | number | boolean | null | undefined>(initial: Mutable<T>): WritableSignal<Widen<T>>;
// Overload 5: Mutable Arrays
export function $<const T extends readonly unknown[]>(initial: Mutable<T>): ReactiveStore<T extends readonly (infer U)[] ? U[] : T, AllKeys<T extends readonly (infer U)[] ? U[] : T>>;
// Overload 6: Mutable Objects (All keys mutable)
export function $<const T extends Record<string, unknown>>(initial: Mutable<T>): ReactiveStore<T, AllKeys<T>>;
// Overload 7: Object (Immutable by default)
export function $<const T extends object>(initial: T): ReactiveStore<T>;
// Overload 8: Object (With mutable keys)
export function $<const T extends object, M extends AllKeys<T>>(initial: T, ...mutable: M[]): ReactiveStore<T, M>;
// Overload 9: Immutable Primitives (Default)
export function $<const T extends string | number | boolean | null | undefined>(initial: T): Signal<Widen<T>>;
// Overload 10: Immutable Arrays (Default)
export function $<const T extends readonly unknown[]>(initial: T): ReactiveStore<Readonly<T extends readonly (infer U)[] ? U[] : T>>;

// Implementation
export function $<T>(initial: T | Mutable<T> | ShallowValue<T>, ..._mutable: (keyof T)[]): Signal<T> | WritableSignal<T> | ReactiveStore<T & object> {
  // Computed
  if (typeof initial === "function") {
    return createComputed(initial as () => T) as Signal<T>;
  }

  // Shallow writable signal (no Proxy store wrapping)
  if (isShallowWrapper<T>(initial)) {
    return createSignal(initial.value, false) as WritableSignal<T>;
  }

  // Object (Result is an atomic value held in a signal, not a store)
  if (initial !== null && typeof initial === "object" && !isMutableWrapper(initial)) {
    if (isResult(initial)) return createSignal(initial, true) as Signal<T>;
    return createStore(initial as T & object, new Set(_mutable));
  }

  // Mutable Wrapper (Primitive, Result, or Object)
  if (isMutableWrapper(initial)) {
    if (typeof initial.value === "object" && initial.value !== null && !isResult(initial.value)) {
      // Create fully mutable store (pass true)
      return createStore(initial.value as T & object, true);
    }
    // Primitive or Result
    return createSignal(initial.value, false) as WritableSignal<T>;
  }

  // Immutable Primitive
  return createSignal(initial as T, true) as Signal<T>;
}

// Named export for API compatibility
export { $ as signal };

/**
 * A value that can be either a static value `T` or a `Signal<T>`.
 * Used for reactive properties and content.
 */
export type MaybeSignal<T> = T | Signal<T>;

/**
 * An attribute/property value: a static value, or a signal that may also be
 * `null`/`undefined` — which removes the attribute (or resets the property).
 */
export type Bindable<T> = T | Signal<T | null | undefined>;

// =============================================================================
// INTERNAL: FAST SIGNAL DETECTION
// =============================================================================

interface InternalSignal {
  [SIGNAL]: true;
}

/**
 * Checks if a value is a Signal.
 * @param value - The value to check
 * @returns True if the value is a Signal
 *
 * @example
 * ```ts
 * isSignal($(Mut(0))); // true
 * isSignal(() => 0);    // false: a plain function
 * ```
 *
 * @example
 * ```ts
 * // Accept either a value or a signal, and read it either way
 * const title: MaybeSignal<string> = "Inbox";
 * const text = isSignal(title) ? title.value : title; // "Inbox"
 * ```
 */
export function isSignal(value: unknown): value is Signal<unknown> {
  return (
    typeof value === "function" && (value as unknown as InternalSignal)[SIGNAL] === true
  );
}
