/**
 * @module fia/signals
 *
 * Core reactivity system - signals, computed, and effects.
 * The minimal entry point for signal-based reactivity without DOM.
 *
 * @example
 * ```typescript
 * import { $, $e, batch } from "@fia/core/signals";
 *
 * const count = $(0);
 * const double = $(() => count.value * 2);
 *
 * $e(() => {
 *   console.log("Count:", count.value);
 * });
 * ```
 */

export { $, signal, $e, batch, Mut, Shallow, onCleanup, untrack, root, selector, createContext, provide, useContext } from "./reactivity/reactivity";
export type { Signal, WritableSignal, Mutable, ShallowValue, ContextKey } from "./reactivity/reactivity";
export { resource } from "./reactivity/resource";
export type { Resource, ResourceState, ResourceOptions } from "./reactivity/resource";
