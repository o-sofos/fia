/**
 * @module fia/elements
 *
 * HTML element factories with reactive props.
 * Includes minimal dependencies: signals, context, and mount.
 *
 * @example
 * ```typescript
 * import { $, Mut, div, button, p } from "@fia/core/elements";
 *
 * const count = $(Mut(0));
 *
 * div({ class: "app" }, () => {
 *   p($(() => `Count: ${count.value}`));
 *   button("Increment", () => count.value++);
 * });
 * ```
 */

// =============================================================================
// REACTIVITY
// =============================================================================

export { $, signal, $e, batch, Mut, onCleanup, untrack, root } from "./reactivity/reactivity";
export type { Signal, WritableSignal, Mutable } from "./reactivity/reactivity";

// =============================================================================
// HTML ELEMENTS
// =============================================================================

export * from "./elements/elements";
export * from "./mount";
export { closest, query, queryAll, type QueryError } from "./query";

// =============================================================================
// CONTEXT (needed by elements)
// =============================================================================

export {
  pushExecutionContext as pushContext,
  popExecutionContext as popContext,
  getCurrentExecutionContext as getCurrentContext,
  hasExecutionContext as hasContext,
  debugContext,
  fragment,
  type ExecutionContext as Context,
} from "./context/context";

// =============================================================================
// TYPE UTILITIES
// =============================================================================

export type {
  MaybeSignal,
  Bindable,
  Child,
  ElementProps,
  ElementFactory,
  VoidElementFactory,
} from "./elements/elements";
