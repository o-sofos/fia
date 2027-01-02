/**
 * Control Flow Components
 *
 * Reactive conditional rendering using effects.
 */

import {
  $,
  effect,
  Mut,
  ERROR_HANDLER,
  createOwner,
  getOwner,
  disposeOwner,
  onCleanup,
  runWithOwner,
  trackItems,
  rawOf,
  isMutableWrapper,
  untracked,
  readsSignals,
  type Owner,
  type Signal,
  type NotASignal,
} from "../reactivity/reactivity";
import { diagnoseHook, fiaError, fiaMessage, type FiaError } from "../errors";
import type { CheckSelector, SelectorText } from "../css/selector";
import { query } from "../query";
import { err, ok, type Result } from "../result/result";
import {
  pushExecutionContext,
  popExecutionContext,
  getCurrentExecutionContext,
  hydration,
  serverRendering,
  type HydrationCursor,
} from "../context/context";

// =============================================================================
// Regions
// =============================================================================

/**
 * A control-flow block owns the nodes between a start and an end comment.
 * Tracking a live range (not a list of nodes captured at render time) keeps
 * nesting correct: a Show/Each/Match at the top level of a branch or list
 * item inserts its own nodes later, and those must move and disappear with
 * the enclosing branch/item.
 */
interface Region {
  start: Comment;
  end: Comment;
  /** Hydrating: the server's content between the markers, until the first render adopts it */
  cursor: HydrationCursor | undefined;
}

function createRegion(name: string): Region {
  // Hydrating: adopt the server's markers and, on the first render, what's between them
  const adopted = hydration !== undefined ? hydration.region(name) : null;
  if (adopted !== null) return adopted;
  const context = getCurrentExecutionContext();
  const start = document.createComment(name);
  const end = document.createComment(`/${name}`);
  context.appendChild(start);
  context.appendChild(end);
  return { start, end, cursor: undefined };
}

/**
 * Hydrating: the first render is over, so remove the server nodes it didn't
 * adopt. A cursor left from a hydration that's over (its first render threw)
 * adopts nothing: the server's nodes all go.
 */
function settle(region: Region): void {
  const cursor = region.cursor;
  if (cursor === undefined) return;
  region.cursor = undefined;
  if (hydration !== undefined) hydration.leave(cursor, region.start);
  else clearRegion(region);
}

/** Remove every node strictly between the region's markers. */
function clearRegion(region: Region): void {
  if (region.cursor !== undefined) {
    // The server's content is about to be adopted, not replaced
    if (hydration !== undefined) return;
    region.cursor = undefined; // left from a hydration whose first render threw
  }
  const parent = region.end.parentNode;
  if (!parent) return;
  // Whole-parent fast path: one native clear instead of N removals
  if (parent.firstChild === region.start && parent.lastChild === region.end && parent.nodeType === 1) {
    if (region.start.nextSibling === region.end) return;
    (parent as Element).textContent = "";
    parent.appendChild(region.start);
    parent.appendChild(region.end);
    return;
  }
  let node = region.start.nextSibling;
  while (node && node !== region.end) {
    const next = node.nextSibling;
    parent.removeChild(node);
    node = next;
  }
}

/**
 * Render `fn` untracked into a fragment. Hydrating, the content adopts the
 * server's nodes between `region`'s markers, and only what's new goes in
 * the fragment (inserted after them).
 */
function renderFragment<R>(fn: () => R, region?: Region): { frag: DocumentFragment; result: R } {
  const frag = document.createDocumentFragment();
  if (region !== undefined && region.cursor !== undefined) hydration?.enter(frag, region.cursor);
  pushExecutionContext(frag);
  try {
    // Reads inside belong to the content's own bindings, not to the block
    return { frag, result: untracked(fn) };
  } finally {
    popExecutionContext();
    if (region !== undefined) settle(region);
  }
}

/** Pooled scratch buffers for `longestIncreasing` (guarded for re-entrancy). */
let scratchTails = new Int32Array(0);
let scratchPrev = new Int32Array(0);
let scratchStay = new Uint32Array(0);
let scratchBusy = false;

/**
 * Fill a bitset marking indices (into `seq[0..len)`) of a longest strictly
 * increasing subsequence, ignoring negative entries. O(n log n), zero-alloc
 * on the common non-re-entrant path.
 */
function longestIncreasing(seq: Int32Array, len: number): Uint32Array {
  const words = (len + 31) >>> 5;
  const borrowed = !scratchBusy;
  let tails: Int32Array;
  let prev: Int32Array;
  let stay: Uint32Array;
  if (borrowed) {
    scratchBusy = true;
    if (scratchTails.length < len) scratchTails = new Int32Array(len);
    if (scratchPrev.length < len) scratchPrev = new Int32Array(len);
    if (scratchStay.length < words) scratchStay = new Uint32Array(words);
    tails = scratchTails;
    prev = scratchPrev;
    stay = scratchStay;
    stay.fill(0, 0, words);
  } else {
    tails = new Int32Array(len);
    prev = new Int32Array(len);
    stay = new Uint32Array(words);
  }
  try {
    let tailLen = 0;
    for (let i = 0; i < len; i++) {
      const v = seq[i]!;
      if (v < 0) continue;
      let lo = 0;
      let hi = tailLen;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (seq[tails[mid]!]! < v) lo = mid + 1;
        else hi = mid;
      }
      prev[i] = lo > 0 ? tails[lo - 1]! : -1;
      tails[lo] = i;
      if (lo === tailLen) tailLen++;
    }
    let k = tailLen > 0 ? tails[tailLen - 1]! : -1;
    while (k >= 0) {
      stay[k >>> 5]! |= 1 << (k & 31);
      k = prev[k]!;
    }
    return stay;
  } finally {
    if (borrowed) scratchBusy = false;
  }
}

/** `T` without its falsy members: what a branch of `Show` can see. */
export type Truthy<T> = Exclude<T, false | 0 | 0n | "" | null | undefined>;

/**
 * The branches of `Show`: one function, or `then` and an optional `else`.
 * `then` receives a signal of the shown value, narrowed to `V`.
 */
export type ShowBranches<V> =
  | (((value: Signal<V>) => void) & NotASignal)
  | { then: ((value: Signal<V>) => void) & NotASignal; else?: (() => void) & NotASignal };

/**
 * Reactive conditional rendering.
 * Swaps branches only when the condition flips between shown and hidden;
 * reads inside a branch update through their own bindings, not a re-render.
 *
 * The `then` branch receives a signal of the value, narrowed: without its
 * falsy members (`null`, `undefined`, `false`, `0`, `""`), or to the type a
 * predicate guards. Read it inside a binding to follow changes while the
 * branch stays shown. After the branch is removed it keeps its last value.
 *
 * @example
 * // A nullable value: `u` is a Signal<User>, never null
 * type User = { name: string };
 * const state = $(Mut<{ user: User | null }>({ user: null }));
 * Show(() => state.user, (u) => p($(() => `Hello, ${u.value.name}`)));
 *
 * @example
 * // A type predicate narrows to what it guards
 * type User = { readonly name: string; readonly role: "user" | "admin"; readonly permissions: readonly string[] };
 * type Admin = User & { readonly role: "admin" };
 * const state = $(Mut<{ user: User | null }>({ user: null }));
 * const isAdmin = (u: User | null): u is Admin => u?.role === "admin";
 * Show(() => state.user, isAdmin, (admin) => p(admin.value.permissions.join(", ")));
 *
 * @example
 * const loading = $(Mut(true));
 * const items = ["Ada", "Grace"];
 * Show(() => loading.value, {
 *   then: () => p("Loading..."),
 *   else: () => ul(() => items.forEach((i) => li(i))),
 * });
 */
export function Show<T, U extends T>(
  when: Signal<T> | (() => T),
  is: (value: T) => value is U,
  branches: ShowBranches<U>,
): void;
export function Show<T>(when: Signal<T> | (() => T), branches: ShowBranches<Truthy<T>>): void;
export function Show(
  when: Signal<unknown> | (() => unknown),
  isOrBranches: ((value: unknown) => boolean) | ShowBranches<unknown>,
  maybeBranches?: ShowBranches<unknown>,
): void {
  const region = createRegion("Show");
  if (diagnoseHook !== undefined && !readsSignals(when)) diagnoseHook("W107", "Show");

  const predicate = maybeBranches === undefined ? undefined : (isOrBranches as (value: unknown) => boolean);
  const options = (maybeBranches ?? isOrBranches) as ShowBranches<unknown>;
  const thenFn = typeof options === "function" ? options : options.then;
  const elseFn = typeof options === "function" ? undefined : options.else;
  const passes = (value: unknown): boolean => (predicate ? !!predicate(value) : !!value);

  // Only a flip swaps branches, not every re-evaluation; the computed also
  // records the value it last saw, for the branch's signal
  let latest: unknown;
  const condition = $(() => {
    const value = when();
    latest = value;
    return passes(value);
  });

  effect(() => {
    const shown = condition.value;
    clearRegion(region);
    if (!shown) {
      if (elseFn) region.end.parentNode?.insertBefore(renderFragment(elseFn, region).frag, region.end);
      else settle(region);
      return;
    }

    // The branch's view of the value: the current value while it passes, and
    // the last passing value otherwise, so it never holds a value outside its
    // narrowed type. Once the branch is gone it tracks nothing.
    const arm = { last: latest, retired: false };
    onCleanup(() => {
      arm.retired = true;
    });
    const value = $(() => {
      if (arm.retired) return arm.last;
      const now = when();
      if (passes(now)) arm.last = now;
      return arm.last;
    });

    region.end.parentNode?.insertBefore(renderFragment(() => thenFn(value), region).frag, region.end);
  });
}

/** Precedes a `Catch` fallback in server HTML. */
const CATCH_FAILED = "Catch:failed";

/**
 * Error boundary: renders `render`, and if it throws, or an effect, binding
 * or control-flow block inside it throws later, replaces it with
 * `fallback(error, reset)`. `reset()` renders the content again.
 *
 * Errors in event handlers, timers and promises happen outside the render
 * tree and aren't caught (handle them where they occur; `resource` turns
 * request failures into its `error` state). An error in the fallback goes to
 * the next `Catch` up; with none, it's thrown as usual.
 *
 * @example
 * // JSON.parse throws on bad input, and Catch shows the fallback instead
 * const Chart = (raw: string): void => {
 *   const readings: unknown[] = JSON.parse(raw);
 *   p(`${readings.length} readings`);
 * };
 * Catch(
 *   () => Chart("not json"),
 *   (error, reset) => div(() => {
 *     p(`The chart failed: ${String(error)}`);
 *     button("Try again", reset);
 *   }),
 * );
 *
 * @example
 * // A binding that throws when a signal changes: the fallback replaces the content
 * const json = $(Mut("[1, 2]"));
 * Catch(
 *   () => div(() => {
 *     button("Break it", () => (json.value = "oops"));
 *     p($(() => {
 *       const items: unknown[] = JSON.parse(json.value);
 *       return `Items: ${items.length}`;
 *     }));
 *   }),
 *   (error, reset) => div(() => {
 *     p(String(error));
 *     button("Reset", () => {
 *       json.value = "[1, 2]";
 *       reset();
 *     });
 *   }),
 * );
 */
export function Catch(render: (() => void) & NotASignal, fallback: ((error: unknown, reset: () => void) => void) & NotASignal): void {
  const region = createRegion("Catch");
  const attempt = $(Mut(0));
  let failed = false;
  let error: unknown = undefined;
  let rendering = false;

  const fail = (e: unknown): void => {
    if (failed) return; // the fallback is already up
    failed = true;
    error = e;
    // During our own render the effect below switches to the fallback itself
    if (!rendering) attempt.value = attempt.peek() + 1;
  };
  const reset = (): void => {
    if (!failed) return;
    failed = false;
    error = undefined;
    attempt.value = attempt.peek() + 1;
  };

  effect(() => {
    attempt.value;
    clearRegion(region);
    if (!failed) {
      // Hydrating over a server render that failed: the content renders
      // fresh, and only a fallback adopts the server's
      const adopting = region.cursor;
      const marker = adopting !== undefined && adopting.next !== null && adopting.next.nodeType === 8 &&
        (adopting.next as Comment).data === CATCH_FAILED ? adopting.next : null;
      const owner = createOwner();
      owner.context = { [ERROR_HANDLER]: fail };
      onCleanup(() => disposeOwner(owner));
      rendering = true;
      let frag: DocumentFragment | undefined;
      try {
        frag = runWithOwner(owner, () => renderFragment(render, marker === null ? region : undefined).frag);
      } catch (e) {
        fail(e);
      } finally {
        rendering = false;
      }
      if (!failed) {
        settle(region);
        region.end.parentNode?.insertBefore(frag!, region.end);
        return;
      }
      disposeOwner(owner); // drop whatever the failed render created
      if (marker !== null) {
        adopting!.next = marker === adopting!.last ? null : marker.nextSibling;
        marker.parentNode?.removeChild(marker);
      } else {
        clearRegion(region); // hydrating, the failed render adopted server nodes
      }
    }
    // The server marks a fallback, so hydration knows the content failed there
    if (serverRendering) region.end.parentNode?.insertBefore(document.createComment(CATCH_FAILED), region.end);
    const caught = error;
    region.end.parentNode?.insertBefore(renderFragment(() => fallback(caught, reset), region).frag, region.end);
  });
}

/**
 * Render `render`'s content into another element, such as `document.body`
 * for a modal or a toast, while it stays part of the component that called
 * `Portal`: it sees that component's context, and it's removed when that
 * component is (a Show branch swapped out, a list item removed, the app
 * unmounted).
 *
 * Passing an `Element` returns `void`. Passing a CSS selector string returns
 * a {@link Result} (`E103` when nothing matches the selector).
 *
 * @example
 * const state = $(Mut({ open: true }));
 * Show(() => state.open, () => {
 *   Portal(document.body, () => div({ class: "modal" }, () => p("Hello")));
 * });
 *
 * @example
 * // A selector returns a Result: E103 when nothing matches it
 * const state = $(Mut({ open: true }));
 * Show(() => state.open, () => {
 *   const placed = Portal("#modals", () => p("Hello"));
 *   if (!placed.ok) console.error(placed.error.message);
 * });
 *
 * @example
 * // An Element or a selector: the return type is the union of both
 * function modal(target: Element | string): void {
 *   const placed = Portal(target, () => p("Hello"));
 *   if (placed && !placed.ok) console.error(placed.error.message);
 * }
 */
export function Portal(target: Element, render: (() => void) & NotASignal): void;
export function Portal<const S extends SelectorText>(target: CheckSelector<S>, render: (() => void) & NotASignal): Result<void, FiaError<"E103">>;
export function Portal<const S extends SelectorText>(target: Element | CheckSelector<S>, render: (() => void) & NotASignal): void | Result<void, FiaError<"E103">>;
export function Portal(target: Element | string, render: () => void): void | Result<void, FiaError<"E103">> {
  const isSelector = typeof target === "string";
  let host: Element | null;
  if (isSelector) {
    const found = query(target);
    if (!found.ok) {
      return err(
        found.error.kind === "invalid-selector"
          ? fiaError("E103", `Portal got an invalid selector "${target}". Pass a valid CSS selector or an Element.`, found.error.cause)
          : fiaError("E103", `Portal found no element for "${target}". Check the selector, and render the portal after the element exists.`),
      );
    }
    host = found.value;
  } else {
    host = target;
    if (!host) {
      throw new Error(fiaMessage("E103", `Portal found no element for "${String(target)}". Check the selector, and render the portal after the element exists.`));
    }
  }
  const frag = document.createDocumentFragment();
  const start = document.createComment("Portal");
  const end = document.createComment("/Portal");
  frag.appendChild(start);
  pushExecutionContext(frag);
  try {
    untracked(render);
  } finally {
    popExecutionContext();
  }
  frag.appendChild(end);
  host.appendChild(frag);
  onCleanup(() => {
    // Remove the live range: content a nested Show/Each added later goes too
    let node: Node | null = start;
    while (node) {
      const next: Node | null = node === end ? null : node.nextSibling;
      node.parentNode?.removeChild(node);
      node = next;
    }
  });
  if (isSelector) return ok();
}

// WeakMap to assign stable internal IDs to objects
const itemToIdMap = new WeakMap<object, number>();
let idCounter = 0;

/**
 * Get a stable key for an item.
 * - If keyFn provided: use it
 * - If item is object: assign stable internal ID via WeakMap
 * - If item is primitive: use string representation
 */
function getItemKey<T>(
  item: T,
  index: number,
  keyFn?: (item: T, index: number) => string | number,
): string | number {
  // User-provided key function takes precedence
  if (keyFn) {
    return keyFn(item, index);
  }

  // For objects, assign stable internal ID
  if (typeof item === "object" && item !== null) {
    if (!itemToIdMap.has(item)) {
      itemToIdMap.set(item, idCounter++);
    }
    return `_o:${itemToIdMap.get(item)}`;
  }

  // For primitives, use value with type prefix
  return `${typeof item}:${item}`;
}

/**
 * High-performance keyed list rendering with efficient reconciliation.
 * Minimizes DOM operations by reusing existing nodes when possible.
 *
 * @param items - Reactive list or static array
 * @param render - Render function for each item
 * @param keyFn - Optional function to extract unique key from item
 *
 * **Automatic Key Assignment:**
 * The key function is **optional**. When not provided, Each automatically assigns stable keys:
 * - **Objects/Arrays**: Each reference gets a unique stable internal ID via WeakMap (no memory leaks)
 * - **Primitives**: Keyed by `type:value` (e.g., "number:42", "string:hello")
 * - **Custom**: Provide keyFn for explicit control (e.g., database IDs)
 *
 * **When Automatic Keying Works:**
 * - ✅ Object arrays (each object gets unique ID)
 * - ✅ Unique primitive values ([1, 2, 3])
 * - ✅ Arrays of arrays (each array reference gets unique ID)
 *
 * **When to Provide Custom keyFn:**
 * - ⚠️ Duplicate primitive values ([1, 2, 1] - both 1's share key "number:1")
 * - ⚠️ Same object reference multiple times ([obj, obj] - duplicate keys)
 * - 🎯 Explicit control needed (database IDs, debugging)
 *
 * The key function isn't tracked: the list re-renders when the array
 * changes, not when a field the key reads changes, so key by something stable.
 *
 * Performance:
 * - Add 1 item to 1000: O(1) - creates 1 node (~0.5ms)
 * - Remove 1 item from 1000: O(1) - removes 1 node (~0.3ms)
 * - Move 1 item in 1000: O(1) - moves 1 node (~0.2ms)
 * - Preserves component state, focus, scroll position
 *
 * @example
 * // ✅ Automatic keying - objects get unique stable IDs
 * const todos = $({ items: [{ text: "Write docs" }, { text: "Ship it" }] });
 * Each(() => todos.items, (todo) => {
 *   li({ textContent: todo.text });
 * });
 *
 * @example
 * // ✅ Automatic keying - unique primitives work great
 * Each(() => [1, 2, 3], (num) => {
 *   div({ textContent: num });
 * });
 *
 * @example
 * // ⚠️ Duplicate primitives - provide keyFn to distinguish them
 * const tags = ["react", "vue", "react"];  // Duplicate "react"
 * Each(() => tags, (tag) => {
 *   span({ textContent: tag });
 * }, (tag, index) => `${tag}-${index}`);  // Make keys unique
 *
 * @example
 * // 🎯 Explicit key function (optional, useful for DB objects)
 * const todos = $({ items: [{ id: 1, text: "Write docs" }] });
 * Each(() => todos.items, (todo) => {
 *   li({ textContent: todo.text });
 * }, (todo) => todo.id);
 */
export function Each<T>(
  items: readonly T[] | (() => readonly T[]),
  render: ((item: T, index: number) => void) & NotASignal,
  keyFn?: (item: T, index: number) => string | number,
): void {
  const region = createRegion("Each");

  /** An item's DOM span and, as its owner, the effects created while rendering it (one object per item) */
  interface ItemNode extends Owner {
    key: string | number | symbol;
    item: T;
    raw: unknown;
    /** First node the item rendered (stable: an element or a nested block's start marker) */
    first: Node | null;
    /** Last node the item rendered (stable: same as `first` for single-node items) */
    last: Node | null;
    /** Monotonic reconcile generation stamping items matched/inserted in the current pass */
    seenAt: number;
  }

  let prevItemNodes: ItemNode[] = [];
  const nodeMap = new Map<string | number | symbol, ItemNode>();
  let gen = 0;

  // Items are owned individually (not by the list effect below), so a list
  // update only disposes the items that actually left.
  onCleanup(() => {
    for (const itemNode of prevItemNodes) disposeOwner(itemNode);
  });

  const warnDuplicate = (key: string | number | symbol): void => {
    console.warn(
      fiaMessage(
        "W001",
        `Each got the key "${String(key)}" twice, so the duplicate is rendered unkeyed. ` +
        `Return a unique id from the key function, or remove duplicates.`,
      ),
    );
  };

  /** Remove all live DOM nodes belonging to `n` (single-node fast path). */
  const removeSpan = (n: ItemNode): void => {
    const first = n.first;
    if (first === null) return;
    const parent = first.parentNode;
    if (parent === null) return;
    const last = n.last;
    if (first === last) {
      parent.removeChild(first);
      return;
    }
    let cur: Node | null = first;
    while (cur !== null) {
      const next: Node | null = cur === last ? null : cur.nextSibling;
      parent.removeChild(cur);
      cur = next;
    }
  };

  /** Insert all live DOM nodes belonging to `n` into `parent` before `ref`. */
  const insertSpanBefore = (n: ItemNode, parent: Node, ref: Node | null): void => {
    const first = n.first;
    if (first === null) return;
    const last = n.last;
    if (first === last) {
      parent.insertBefore(first, ref);
      return;
    }
    let cur: Node | null = first;
    while (cur !== null) {
      const next: Node | null = cur === last ? null : cur.nextSibling;
      parent.insertBefore(cur, ref);
      cur = next;
    }
  };

  /** Render an item directly into `target` (which must already be on the execution stack). */
  const renderInto = (item: T, raw: unknown, index: number, key: string | number | symbol, target: Node, owner: Owner | undefined): ItemNode => {
    const itemNode: ItemNode = { owned: undefined, parent: owner, context: undefined, key, item, raw, first: null, last: null, seenAt: gen };
    const prevLast = target.lastChild;
    runWithOwner(itemNode, () => untracked(() => render(item, index)));
    const first = prevLast === null ? target.firstChild : prevLast.nextSibling;
    itemNode.first = first;
    itemNode.last = first === null ? null : target.lastChild;
    return itemNode;
  };

  /** Render an item into its own fragment (used for hydration and middle-window creates). */
  const renderDetached = (item: T, raw: unknown, index: number, key: string | number | symbol, owner: Owner | undefined, hydrating: boolean): { node: ItemNode; pending: Node | null } => {
    const itemNode: ItemNode = { owned: undefined, parent: owner, context: undefined, key, item, raw, first: null, last: null, seenAt: gen };
    const frag = document.createDocumentFragment();
    const cursor = hydrating ? region.cursor : undefined;
    if (cursor !== undefined) hydration?.enter(frag, cursor);
    pushExecutionContext(frag);
    try {
      runWithOwner(itemNode, () => untracked(() => render(item, index)));
    } finally {
      popExecutionContext();
    }
    const adoptedFirst = cursor !== undefined ? cursor.first : null;
    const fragFirst = frag.firstChild;
    itemNode.first = adoptedFirst ?? fragFirst;
    if (fragFirst !== null) {
      itemNode.last = frag.lastChild;
    } else if (adoptedFirst !== null) {
      itemNode.last = cursor !== undefined && cursor.next !== null
        ? cursor.next.previousSibling
        : region.end.previousSibling;
    }
    const pending = fragFirst !== null && fragFirst === frag.lastChild ? fragFirst : (fragFirst !== null ? frag : null);
    return { node: itemNode, pending };
  };

  // A store array tracks when it's iterated, so the probe reads its length too
  if (diagnoseHook !== undefined && !readsSignals(() => (typeof items === "function" ? (items as () => T[])() : items).length)) {
    diagnoseHook("W107", "Each");
  }

  effect(() => {
    const list =
      typeof items === "function" && !Array.isArray(items)
        ? (items as () => T[])()
        : items;
    // One subscription for the whole array store, then read items and keys
    // untracked: per-index (and per-key-field) nodes would cost two nodes a
    // row, and any change re-reconciles the whole list anyway
    trackItems(list);
    untracked(() => reconcile(list));
  });

  function reconcile(list: readonly T[]): void {
    const curGen = ++gen;
    const owner = getOwner();
    const rawList = rawOf(list);
    const isStore = rawList !== list;
    const newLen = rawList.length;
    const prevLen = prevItemNodes.length;

    const keyFor = (rawVal: unknown, item: T, index: number): string | number =>
      keyFn ? keyFn(item, index) : getItemKey(rawVal as T, index, undefined);

    const readItem = (rawVal: unknown, index: number): T =>
      isStore && (keyFn !== undefined || isMutableWrapper(rawVal)) ? list[index]! : (rawVal as T);

    const sameItem = (prev: ItemNode, rawVal: unknown, index: number): boolean => {
      if (isStore && isMutableWrapper(rawVal)) {
        const item = list[index]!;
        return getItemKey(item, index, keyFn) === prev.key && (!keyFn || prev.item === item);
      }
      if (keyFn) {
        return prev.raw === rawVal && getItemKey(prev.item, index, keyFn) === prev.key;
      }
      if (typeof rawVal === "object" && rawVal !== null) {
        return prev.raw === rawVal;
      }
      return `${typeof rawVal}:${String(rawVal)}` === prev.key;
    };

    const renderRange = (start: number, count: number, ref: Node): ItemNode[] => {
      const out = new Array<ItemNode>(count);
      const batchFrag = document.createDocumentFragment();
      pushExecutionContext(batchFrag);
      try {
        for (let i = 0; i < count; i++) {
          const idx = start + i;
          const rawVal = rawOf(rawList[idx]);
          const item = isStore ? list[idx]! : (rawVal as T);
          let key: string | number | symbol = keyFor(isStore && isMutableWrapper(rawVal) ? item : rawVal, item, idx);
          const existing = nodeMap.get(key);
          if (existing !== undefined && existing.seenAt === curGen) {
            warnDuplicate(key);
            key = Symbol();
          }
          const node = renderInto(item, rawVal, idx, key, batchFrag, owner);
          out[i] = node;
          if (typeof key !== "symbol") nodeMap.set(key, node);
        }
      } finally {
        popExecutionContext();
      }
      const p = region.end.parentNode;
      if (p !== null) p.insertBefore(batchFrag, ref);
      return out;
    };

    // Fast path 1: empty new list (clear)
    if (newLen === 0) {
      settle(region);
      if (prevLen > 0) {
        for (let i = 0; i < prevLen; i++) disposeOwner(prevItemNodes[i]!);
        clearRegion(region);
        prevItemNodes = [];
        nodeMap.clear();
      }
      return;
    }

    // Fast path 2: fresh / full mount (prevLen === 0)
    if (prevLen === 0) {
      if (region.cursor !== undefined) {
        const newNodes = new Array<ItemNode>(newLen);
        const pendings = new Array<Node | null>(newLen);
        for (let i = 0; i < newLen; i++) {
          const rawVal = rawOf(rawList[i]);
          const item = isStore ? list[i]! : (rawVal as T);
          let key: string | number | symbol = keyFor(isStore && isMutableWrapper(rawVal) ? item : rawVal, item, i);
          const existing = nodeMap.get(key);
          if (existing !== undefined && existing.seenAt === curGen) {
            warnDuplicate(key);
            key = Symbol();
          }
          const res = renderDetached(item, rawVal, i, key, owner, true);
          newNodes[i] = res.node;
          pendings[i] = res.pending;
          if (typeof key !== "symbol") nodeMap.set(key, res.node);
        }
        settle(region);
        const p = region.end.parentNode;
        if (p !== null) {
          const end = region.end;
          for (let i = 0; i < newLen; i++) {
            const pend = pendings[i]!;
            if (pend !== null) p.insertBefore(pend, end);
          }
        }
        prevItemNodes = newNodes;
      } else {
        settle(region);
        prevItemNodes = renderRange(0, newLen, region.end);
      }
      return;
    }

    // Hydrating with existing items (shouldn't normally happen, keep safe)
    settle(region);
    const parent = region.end.parentNode;

    // Common prefix / suffix trimming + 2-item head/tail swap loop (zero alloc)
    let oldStart = 0;
    let newStart = 0;
    let oldEnd = prevLen - 1;
    let newEnd = newLen - 1;

    while (oldStart <= oldEnd && newStart <= newEnd) {
      const startPrev = prevItemNodes[oldStart]!;
      const startRaw = rawOf(rawList[newStart]);
      if (sameItem(startPrev, startRaw, newStart)) {
        startPrev.seenAt = curGen;
        oldStart++;
        newStart++;
        continue;
      }

      const endPrev = prevItemNodes[oldEnd]!;
      const endRaw = rawOf(rawList[newEnd]);
      if (sameItem(endPrev, endRaw, newEnd)) {
        endPrev.seenAt = curGen;
        oldEnd--;
        newEnd--;
        continue;
      }

      // 2-item head/tail swap fast path (handles `05_swap1k` with 0 alloc & 2 DOM moves)
      if (
        oldStart < oldEnd &&
        newStart < newEnd &&
        parent !== null &&
        startPrev.first !== null &&
        startPrev.last !== null &&
        endPrev.first !== null &&
        endPrev.last !== null &&
        sameItem(startPrev, endRaw, newEnd) &&
        sameItem(endPrev, startRaw, newStart)
      ) {
        const afterStart = startPrev.last.nextSibling;
        if (afterStart === endPrev.first) {
          insertSpanBefore(endPrev, parent, startPrev.first);
        } else {
          const afterEnd = endPrev.last.nextSibling;
          insertSpanBefore(endPrev, parent, startPrev.first);
          insertSpanBefore(startPrev, parent, afterEnd);
        }
        prevItemNodes[oldStart] = endPrev;
        prevItemNodes[oldEnd] = startPrev;
        startPrev.seenAt = curGen;
        endPrev.seenAt = curGen;
        oldStart++;
        newStart++;
        oldEnd--;
        newEnd--;
        continue;
      }
      break;
    }

    // Fast path 3: exact match after trimming/swaps (no inserts, no removes)
    if (oldStart > oldEnd && newStart > newEnd) return;

    // Fast path 4: pure delete slice (0 alloc)
    if (newStart > newEnd) {
      for (let i = oldStart; i <= oldEnd; i++) {
        const n = prevItemNodes[i]!;
        disposeOwner(n);
        removeSpan(n);
        if (nodeMap.get(n.key) === n) nodeMap.delete(n.key);
      }
      prevItemNodes.splice(oldStart, oldEnd - oldStart + 1);
      return;
    }

    // Fast path 5: pure insert / append slice (1 shared DocumentFragment, no LIS)
    if (oldStart > oldEnd) {
      const ref: Node = oldStart < prevLen ? (prevItemNodes[oldStart]!.first ?? region.end) : region.end;
      prevItemNodes.splice(oldStart, 0, ...renderRange(newStart, newEnd - newStart + 1, ref));
      return;
    }

    // General middle-window reconciliation: [oldStart..oldEnd] -> [newStart..newEnd]
    const midOldLen = oldEnd - oldStart + 1;
    const midNewLen = newEnd - newStart + 1;
    const newMidNodes = new Array<ItemNode>(midNewLen);
    const pendingMid = new Array<Node | null>(midNewLen);
    const seq = new Int32Array(midNewLen);
    let reusedMid = 0;

    // Map old middle indices (only for items in the middle window)
    const prevMidIndex = new Map<ItemNode, number>();
    for (let i = 0; i < midOldLen; i++) {
      prevMidIndex.set(prevItemNodes[oldStart + i]!, i);
    }

    for (let i = 0; i < midNewLen; i++) {
      const idx = newStart + i;
      const rawVal = rawOf(rawList[idx]);
      const item = readItem(rawVal, idx);
      const key = keyFor(isStore && isMutableWrapper(rawVal) ? item : rawVal, item, idx);
      const existing = nodeMap.get(key);

      if (existing !== undefined && existing.seenAt === curGen) {
        // Duplicate of a prefix, suffix, or earlier middle item: render unkeyed
        warnDuplicate(key);
        const res = renderDetached(isStore ? list[idx]! : (rawVal as T), rawVal, idx, Symbol(), owner, false);
        newMidNodes[i] = res.node;
        pendingMid[i] = res.pending;
        seq[i] = -1;
        continue;
      }

      const oldMidIdx = existing !== undefined ? prevMidIndex.get(existing) : undefined;
      if (existing !== undefined && oldMidIdx !== undefined && (!keyFn || existing.raw === rawVal)) {
        existing.seenAt = curGen;
        newMidNodes[i] = existing;
        pendingMid[i] = null;
        seq[i] = oldMidIdx;
        reusedMid++;
      } else {
        const res = renderDetached(isStore ? list[idx]! : (rawVal as T), rawVal, idx, key, owner, false);
        newMidNodes[i] = res.node;
        pendingMid[i] = res.pending;
        seq[i] = -1;
        nodeMap.set(key, res.node);
      }
    }

    // Check if the entire list has zero reused items (full replace fast path)
    if (reusedMid === 0 && oldStart === 0 && oldEnd === prevLen - 1) {
      for (let i = 0; i < prevLen; i++) disposeOwner(prevItemNodes[i]!);
      clearRegion(region);
      nodeMap.clear();
      if (parent !== null) {
        const batchFrag = document.createDocumentFragment();
        for (let i = 0; i < midNewLen; i++) {
          const p = pendingMid[i]!;
          if (p !== null) batchFrag.appendChild(p);
        }
        parent.insertBefore(batchFrag, region.end);
      }
      for (let i = 0; i < midNewLen; i++) {
        const n = newMidNodes[i]!;
        if (typeof n.key !== "symbol") nodeMap.set(n.key, n);
      }
      prevItemNodes = newMidNodes;
      return;
    }

    // Remove unreused items from the old middle slice
    for (let i = 0; i < midOldLen; i++) {
      const oldNode = prevItemNodes[oldStart + i]!;
      if (oldNode.seenAt === curGen) continue;
      disposeOwner(oldNode);
      removeSpan(oldNode);
      if (nodeMap.get(oldNode.key) === oldNode) nodeMap.delete(oldNode.key);
    }

    // Register newly created middle nodes in nodeMap (after deleting old ones)
    for (let i = 0; i < midNewLen; i++) {
      const n = newMidNodes[i]!;
      if (pendingMid[i] !== null && typeof n.key !== "symbol") nodeMap.set(n.key, n);
    }

    // Walk middle slice backwards, inserting/moving before `next` using LIS bitset
    if (parent !== null) {
      const afterMid: Node = oldEnd + 1 < prevLen ? (prevItemNodes[oldEnd + 1]!.first ?? region.end) : region.end;
      if (reusedMid === 0) {
        const batchFrag = document.createDocumentFragment();
        for (let i = 0; i < midNewLen; i++) {
          const p = pendingMid[i]!;
          if (p !== null) batchFrag.appendChild(p);
        }
        parent.insertBefore(batchFrag, afterMid);
      } else {
        const stayBits = longestIncreasing(seq, midNewLen);
        let next: Node = afterMid;
        for (let i = midNewLen - 1; i >= 0; i--) {
          const n = newMidNodes[i]!;
          const p = pendingMid[i]!;
          if (p !== null) {
            parent.insertBefore(p, next);
          } else if ((stayBits[i >>> 5]! & (1 << (i & 31))) === 0) {
            insertSpanBefore(n, parent, next);
          }
          if (n.first !== null) next = n.first;
        }
      }
    }

    // Rebuild prevItemNodes: keep prefix + new middle + suffix
    const nextItemNodes = new Array<ItemNode>(newLen);
    for (let i = 0; i < oldStart; i++) nextItemNodes[i] = prevItemNodes[i]!;
    for (let i = 0; i < midNewLen; i++) nextItemNodes[oldStart + i] = newMidNodes[i]!;
    for (let i = oldEnd + 1; i < prevLen; i++) nextItemNodes[newEnd + 1 + (i - (oldEnd + 1))] = prevItemNodes[i]!;
    prevItemNodes = nextItemNodes;
  }
}

// =============================================================================
// Match
// =============================================================================

/** Values Match can switch on: each is looked up by `String(value)`. */
type MatchPrimitive = string | number | boolean | bigint | null | undefined;

/** The case name a value is matched under. */
type CaseName<T> = T extends MatchPrimitive ? `${T}` : never;

/** Range and comparison patterns, allowed when the matched type includes `number`. */
type NumberPattern =
  | `<${number}` | `<=${number}` | `>${number}` | `>=${number}`
  | `${number}..${number}`
  | `[${number}..${number}]` | `[${number}..${number})`
  | `(${number}..${number}]` | `(${number}..${number})`;

/** What a case is chosen by: the value itself, or its `D` field for a discriminated union. */
type TagOf<T, D> = T extends unknown ? ([D] extends [null] ? T : D extends keyof T ? T[D] : never) : never;

/** True for open types (`string`, `number`, template literals) whose cases can't all be listed. */
type HasOpenMember<Tag> = Tag extends unknown ? ({} extends Record<CaseName<Tag>, 1> ? true : false) : never;
type IsFinite<Tag> = true extends HasOpenMember<Tag> ? false : true;

type ValidCase<Tag> =
  | CaseName<Tag>
  | ([Extract<Tag, number>] extends [never] ? never : number extends Extract<Tag, number> ? NumberPattern : never);

/** The members of `T` that case `K` can receive. */
type Narrowed<T, D, K> = T extends unknown
  ? K extends CaseName<TagOf<T, D>> ? T
  : K extends NumberPattern ? (number extends TagOf<T, D> ? T : never)
  : never
  : never;

type CaseFn<T, D, K, R> = K extends "_"
  ? (value: Signal<T>) => R
  : (value: Signal<Narrowed<T, D, K>>) => R;

/** Every listed case: a valid name gets its typed function, any other name is an error. */
type CheckedCases<T, D, Rs> = {
  [K in keyof Rs]: K extends ValidCase<TagOf<T, D>> | "_"
    ? CaseFn<T, D, K, Rs[K]>
    : `Match has no case "${K & string}": it is not a value of the matched type`;
};

/** A finite union must list every case unless `_` is given; an open type always needs `_`. */
type Coverage<T, D> = IsFinite<TagOf<T, D>> extends true
  ? { _: unknown } | { [K in ValidCase<TagOf<T, D>>]: unknown }
  : { _: unknown };

/**
 * The cases object of {@link Match}. `Rs` maps each case name to what its
 * function returns, so the result type is the union of every case's result.
 */
export type MatchCases<T, D, Rs> = CheckedCases<T, D, Rs> & Coverage<T, D>;

/** Keys of `T` whose value is a primitive in every member: usable as a discriminant. */
export type MatchDiscriminant<T> = keyof T extends infer K
  ? K extends keyof T ? ([T[K]] extends [MatchPrimitive] ? K : never) : never
  : never;

type CaseFunction = (value: Signal<unknown>) => unknown;

const hasOwn = Object.prototype.hasOwnProperty;

/** `s` as a number, if it is one (e.g. "18", "-2.5"). */
function parseNumber(s: string): number | undefined {
  const n = s === "" ? NaN : Number(s);
  return Number.isNaN(n) ? undefined : n;
}

/** A number pattern as an interval: lower and upper bound, and whether each is open. */
type Interval = [low: number, high: number, openLow: boolean, openHigh: boolean];

/**
 * Parse a case name into an interval, or undefined if it isn't a number pattern:
 * - exact: "18", "-2.5"
 * - comparison: "<N", ">N", "<=N", ">=N"
 * - range: "N..M" (inclusive), "[N..M]", "(N..M)", "[N..M)", "(N..M]"
 *
 * @example
 * toInterval("<=18")      // [-Infinity, 18, false, false]
 * toInterval("(18..65]")  // [18, 65, true, false]
 */
function toInterval(pattern: string): Interval | undefined {
  const exact = parseNumber(pattern);
  if (exact !== undefined) return [exact, exact, false, false];
  const m = pattern.match(/^(?:([[(])?(.+?)\.\.(.+?)([\])])?|([<>])(=?)(.+))$/);
  if (!m) return undefined;
  if (m[5]) {
    const bound = parseNumber(m[7]!);
    if (bound === undefined) return undefined;
    const open = !m[6];
    return m[5] === "<" ? [-Infinity, bound, false, open] : [bound, Infinity, open, false];
  }
  const low = parseNumber(m[2]!);
  const high = parseNumber(m[3]!);
  return low === undefined || high === undefined ? undefined : [low, high, m[1] === "(", m[4] === ")"];
}

/**
 * Returns the function picking the case for a tag: an exact name first, then
 * (for numbers) the first pattern that matches in declaration order, then
 * `_`. Only the object's own keys count, so a value like "constructor" never
 * reaches Object.prototype. Patterns are compiled on the first number.
 */
function caseSelector(cases: Record<string, CaseFunction>): (tag: unknown) => CaseFunction {
  let patterns: [Interval, CaseFunction][] | undefined;
  const fallback = hasOwn.call(cases, "_") ? cases["_"] : undefined;
  return (tag) => {
    const name = String(tag);
    if (hasOwn.call(cases, name)) return cases[name]!;
    if (typeof tag === "number") {
      if (!patterns) {
        patterns = [];
        for (const key in cases) {
          const interval = key !== "_" && hasOwn.call(cases, key) ? toInterval(key) : undefined;
          if (interval) patterns.push([interval, cases[key]!]);
        }
      }
      for (let i = 0; i < patterns.length; i++) {
        const [low, high, openLow, openHigh] = patterns[i]![0];
        if ((openLow ? tag > low : tag >= low) && (openHigh ? tag < high : tag <= high)) return patterns[i]![1];
      }
    }
    if (fallback) return fallback;
    throw new TypeError(
      fiaMessage(
        "E004",
        `Match has no case for "${name}" and no "_" default. ` +
        `List every value of the matched type, or add _: () => ... for the rest.`,
      ),
    );
  };
}

/**
 * Reactive pattern matching: renders the case that matches the current value
 * and returns a signal of that case's result.
 *
 * Type-checked like a `switch` over a union:
 * - case names must be values of the matched type (a misspelled case is an error);
 * - a finite union (`"a" | "b"`, `boolean`, `0 | 1`) must list every value unless
 *   `_` handles the rest; an open type (`string`, `number`) always needs `_`;
 * - the result type is the union of what the cases return.
 *
 * Each case receives a signal of the matched value, narrowed to that case
 * (`_` receives the full type). A case re-renders only when the matched case
 * changes; read the signal inside a binding to follow changes within a case.
 *
 * For numbers, besides exact values, case names can be comparisons
 * (`"<18"`, `">=65"`) or ranges (`"18..64"` inclusive; `"[18..65)"` with
 * `[`/`]` inclusive and `(`/`)` exclusive ends). Exact names are tried first,
 * then patterns in the order they are written.
 *
 * Pass a field name to match a discriminated union by its tag; each case then
 * receives a signal of that union member. Replace the union value to change
 * its tag rather than assigning the tag in place on a mutable store object:
 * a case's signal holds the object itself, so an in-place change is visible
 * through it before the case is replaced.
 *
 * @example
 * // Every status must be handled: leaving one out is a compile error
 * type Status = "idle" | "loading" | "error";
 * const request = $(Mut<Status>("idle"));
 * Match(() => request.value, {
 *   idle: () => p("Ready"),
 *   loading: () => p("Loading..."),
 *   error: () => p("Something went wrong"),
 * });
 *
 * @example
 * // Open types need a default; the result type is inferred
 * const age = $(Mut(30));
 * const label = Match(age, {             // Signal<string>
 *   "<18": () => "Minor",
 *   "[18..65)": () => "Adult",
 *   _: () => "Senior",
 * });
 *
 * @example
 * // Discriminated union: each case sees its own member
 * type Load =
 *   | { status: "loading" }
 *   | { status: "ready"; items: string[] }
 *   | { status: "error"; message: string };
 * const state = $(Mut<{ load: Load }>({ load: { status: "loading" } }));
 *
 * Match(() => state.load, "status", {
 *   loading: () => p("Loading..."),
 *   ready: (s) => p($(() => `${s.value.items.length} items`)),
 *   error: (s) => p(s.value.message),
 * });
 */
export function Match<T extends object, D extends MatchDiscriminant<T>, Rs>(
  when: Signal<T> | (() => T),
  discriminant: D,
  cases: MatchCases<T, D, Rs>,
): Signal<Rs[keyof Rs]>;
export function Match<T, Rs>(
  when: Signal<T> | (() => T),
  cases: MatchCases<T, null, Rs>,
): Signal<Rs[keyof Rs]>;
export function Match(
  when: Signal<unknown> | (() => unknown),
  discriminantOrCases: PropertyKey | object,
  maybeCases?: object,
): Signal<unknown> {
  const region = createRegion("Match");
  const discriminated = maybeCases !== undefined;
  const cases = (discriminated ? maybeCases : discriminantOrCases) as Record<string, CaseFunction>;
  const discriminant = discriminantOrCases as PropertyKey;
  const selectCase = caseSelector(cases);

  // The current case's result, kept as the case returned it (a store would
  // wrap objects and elements in proxies); `version` makes reads reactive
  let result: unknown;
  const version = $(Mut(0));

  // Normalize the input to a getter function
  const getter: () => unknown =
    typeof when === "function" ? when : () => (when as Signal<unknown>).value;

  // The value the selection last saw, and the rendered case with the last
  // value it matched
  let latest: unknown;
  let active: { handler: CaseFunction; last: unknown; retired: boolean } | undefined;

  // Select the case in a computed so the view only re-renders when the
  // matched case changes, not on every new value within the same case.
  // It re-evaluates on every new value, so it also records the value the
  // rendered case last matched.
  if (diagnoseHook !== undefined && !readsSignals(getter)) diagnoseHook("W107", "Match");
  const selected = $(() => {
    const value = getter();
    latest = value;
    const tag = discriminated && value != null
      ? (value as Record<PropertyKey, unknown>)[discriminant]
      : value;
    const handler = selectCase(tag);
    if (active?.handler === handler) active.last = value;
    return handler;
  });

  effect(() => {
    // The previous case is already disposed: remove its DOM before selecting,
    // so a value with no case doesn't leave a view with dead bindings behind
    clearRegion(region);
    const handler = selected.value;

    // The case's view of the value: the current value while this case is
    // rendered, and the last value it matched after that, so it never holds
    // another case's value (its type is narrowed to this case). Once the case
    // is gone it tracks nothing, so a signal kept elsewhere doesn't subscribe.
    const arm = { handler, last: latest, retired: false };
    active = arm;
    onCleanup(() => {
      arm.retired = true;
    });
    const value = $(() => {
      if (arm.retired) return arm.last;
      // Calls the getter itself (the selection's computed only memoizes the
      // case), so only a case that reads its signal pays a second call
      const now = getter();
      return selected.value === handler ? now : arm.last;
    });

    const rendered = renderFragment(() => handler(value), region);
    result = rendered.result;
    version.value = version.peek() + 1;
    region.end.parentNode?.insertBefore(rendered.frag, region.end);
  });

  return $(() => (version.value, result));
}
