/**
 * @module fia/control
 *
 * Reactive control flow components (Show, Each, Match).
 * Includes minimal dependencies: signals and execution context.
 *
 * @example
 * ```typescript
 * import { $, Mut, Show, Each } from "@fia/core/control";
 *
 * const todos = $({ items: [1, 2, 3] }, "items");
 * const isVisible = $(Mut(true));
 *
 * Show(isVisible, () => {
 *   Each(() => todos.items, (item) => {
 *     console.log(item);
 *   });
 * });
 * ```
 */

// =============================================================================
// REACTIVITY
// =============================================================================

export { $, signal, $e, batch, Mut, onCleanup, untrack, root, selector } from "./reactivity/reactivity";
export type { Signal, WritableSignal, Mutable } from "./reactivity/reactivity";

// =============================================================================
// CONTROL FLOW
// =============================================================================

export { Show, Each, Match, Catch, Portal } from "./control/control";

// =============================================================================
// CONTEXT (needed by control flow)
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
