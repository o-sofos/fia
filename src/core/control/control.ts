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
  untracked,
  readsSignals,
  type Owner,
  type Signal,
} from "../reactivity/reactivity";
import { diagnoseHook, fiaError, fiaMessage, type FiaError } from "../errors";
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

/**
 * Indices (into `seq`) of a longest strictly increasing subsequence, ignoring
 * negative entries. O(n log n).
 */
function longestIncreasing(seq: readonly number[]): Set<number> {
  const tails: number[] = []; // indices into seq
  const prev = new Array<number>(seq.length);
  for (let i = 0; i < seq.length; i++) {
    const v = seq[i]!;
    if (v < 0) continue;
    let lo = 0;
    let hi = tails.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      // tails holds indices into seq; mid < tails.length
      if (seq[tails[mid]!]! < v) lo = mid + 1;
      else hi = mid;
    }
    prev[i] = lo > 0 ? tails[lo - 1]! : -1;
    tails[lo] = i;
  }
  const out = new Set<number>();
  let k = tails.length > 0 ? tails[tails.length - 1]! : -1;
  while (k >= 0) {
    out.add(k);
    // Every index on the chain was given a prev when it entered tails
    k = prev[k]!;
  }
  return out;
}

/** `T` without its falsy members: what a branch of `Show` can see. */
export type Truthy<T> = Exclude<T, false | 0 | 0n | "" | null | undefined>;

/**
 * The branches of `Show`: one function, or `then` and an optional `else`.
 * `then` receives a signal of the shown value, narrowed to `V`.
 */
export type ShowBranches<V> =
  | ((value: Signal<V>) => void)
  | { then: (value: Signal<V>) => void; else?: () => void };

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
 * Show(() => state.user, (u) => p($(() => `Hello, ${u.value.name}`)));
 *
 * @example
 * // A type predicate narrows to what it guards
 * const isAdmin = (u: User | null): u is Admin => u?.role === "admin";
 * Show(() => state.user, isAdmin, (admin) => p(admin.value.permissions.join(", ")));
 *
 * @example
 * Show(() => data.loading, {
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
 * Catch(
 *   () => Chart(data),
 *   (error, reset) => div(() => {
 *     p(`The chart failed: ${String(error)}`);
 *     button("Try again", reset);
 *   }),
 * );
 */
export function Catch(render: () => void, fallback: (error: unknown, reset: () => void) => void): void {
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
 * Show(() => state.open, () => {
 *   Portal(document.body, () => div({ class: "modal" }, () => p("Hello")));
 * });
 */
export function Portal(target: Element, render: () => void): void;
export function Portal(target: string, render: () => void): Result<void, FiaError<"E103">>;
export function Portal(target: Element | string, render: () => void): void | Result<void, FiaError<"E103">>;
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
 * Each(() => todos.items, (todo) => {
 *   li({ textContent: todo.text });
 * }, (todo) => todo.id);
 */
export function Each<T>(
  items: readonly T[] | (() => readonly T[]),
  render: (item: T, index: number) => void,
  keyFn?: (item: T, index: number) => string | number,
): void {
  const region = createRegion("Each");

  /** An item's DOM and, as its owner, the effects created while rendering it (one object per item) */
  interface ItemNode extends Owner {
    key: string | number | symbol;
    item: T;
    /** First node the item rendered (stable: an element or a nested block's start marker) */
    first: Node | null;
    /** Freshly rendered content waiting to be inserted (its only node, or a fragment) */
    pending: Node | null;
  }

  let prevItemNodes: ItemNode[] = [];
  const nodeMap = new Map<string | number | symbol, ItemNode>();

  // Items are owned individually (not by the list effect below), so a list
  // update only disposes the items that actually left.
  onCleanup(() => {
    for (const itemNode of prevItemNodes) disposeOwner(itemNode);
  });

  const renderItem = (item: T, index: number, key: string | number | symbol): ItemNode => {
    const itemNode: ItemNode = { owned: undefined, parent: getOwner(), context: undefined, key, item, first: null, pending: null };
    const frag = document.createDocumentFragment();
    // Hydrating: every item adopts from the same run of server nodes
    const cursor = hydration !== undefined ? region.cursor : undefined;
    if (cursor !== undefined) hydration?.enter(frag, cursor);
    pushExecutionContext(frag);
    try {
      runWithOwner(itemNode, () => untracked(() => render(item, index)));
    } finally {
      popExecutionContext();
    }
    const first = frag.firstChild;
    itemNode.first = (cursor !== undefined ? cursor.first : null) ?? first;
    // A single node is inserted directly: moving it out of a fragment again costs a second DOM move
    itemNode.pending = first !== null && first === frag.lastChild ? first : frag;
    return itemNode;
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
    const newItemNodes: ItemNode[] = new Array(list.length);
    const reused = new Set<ItemNode>();
    const usedKeys = new Set<string | number>();

    for (let i = 0; i < list.length; i++) {
      const item = list[i]!; // i < length
      const key = getItemKey(item, i, keyFn);

      if (usedKeys.has(key)) {
        // A duplicate can't share the original's DOM: render it unkeyed
        console.warn(
          fiaMessage(
            "W001",
            `Each got the key "${String(key)}" twice, so the duplicate is rendered unkeyed. ` +
            `Return a unique id from the key function, or remove duplicates.`,
          ),
        );
        newItemNodes[i] = renderItem(item, i, Symbol());
        continue;
      }
      usedKeys.add(key);

      const existing = nodeMap.get(key);
      if (existing && !reused.has(existing) && (!keyFn || existing.item === item)) {
        reused.add(existing);
        newItemNodes[i] = existing;
      } else {
        newItemNodes[i] = renderItem(item, i, key);
      }
    }

    // Hydrating: the server's items not adopted go before new nodes are inserted
    settle(region);
    const parent = region.end.parentNode;

    // Live extent of each previous item, measured before anything moves:
    // from its first node up to the next item's first node (or the end
    // marker). Includes nodes nested blocks inserted after rendering.
    const extents = new Map<ItemNode, Node[]>();
    if (prevItemNodes.length > 0) {
      const firsts = new Set<Node>();
      for (const n of prevItemNodes) if (n.first) firsts.add(n.first);
      for (const n of prevItemNodes) {
        const nodes: Node[] = [];
        let node: Node | null = n.first;
        while (node && node !== region.end) {
          nodes.push(node);
          node = node.nextSibling;
          if (node && firsts.has(node)) break;
        }
        extents.set(n, nodes);
      }
    }

    // Remove items that left
    if (reused.size === 0 && prevItemNodes.length > 0) {
      for (const n of prevItemNodes) disposeOwner(n);
      clearRegion(region);
    } else {
      for (const n of prevItemNodes) {
        if (reused.has(n)) continue;
        disposeOwner(n);
        for (const node of extents.get(n) ?? []) node.parentNode?.removeChild(node);
      }
    }

    if (parent) {
      if (reused.size === 0) {
        // Nothing to keep in place: append everything in order
        const end = region.end;
        for (let i = 0; i < newItemNodes.length; i++) {
          const pending = newItemNodes[i]!.pending;
          if (pending) parent.insertBefore(pending, end);
        }
      } else {
        // Keep the longest run of items already in relative order; move or
        // insert only the rest. Walk backwards inserting before `next`.
        const prevIndex = new Map<ItemNode, number>();
        for (let i = 0; i < prevItemNodes.length; i++) prevIndex.set(prevItemNodes[i]!, i);
        const seq = newItemNodes.map((n) => (n.pending ? -1 : prevIndex.get(n) ?? -1));
        const stay = longestIncreasing(seq);

        let next: Node = region.end;
        for (let i = newItemNodes.length - 1; i >= 0; i--) {
          const n = newItemNodes[i]!;
          if (n.pending) {
            parent.insertBefore(n.pending, next);
          } else if (!stay.has(i)) {
            const nodes = extents.get(n) ?? [];
            if (nodes.length === 1) parent.insertBefore(nodes[0]!, next);
            else if (nodes.length > 1) {
              const frag = document.createDocumentFragment();
              for (const node of nodes) frag.appendChild(node);
              parent.insertBefore(frag, next);
            }
          }
          if (n.first) next = n.first;
        }
      }
    }
    for (const n of newItemNodes) n.pending = null;

    // Update tracking for next render
    prevItemNodes = newItemNodes;
    nodeMap.clear();
    for (const n of newItemNodes) nodeMap.set(n.key, n);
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
 * Match(() => status.value, {
 *   idle: () => p("Ready"),
 *   loading: () => p("Loading..."),
 *   error: () => p("Something went wrong"),
 * });
 *
 * @example
 * // Open types need a default; the result type is inferred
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
 *
 * Match(load, "status", {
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
