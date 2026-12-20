/**
 * Fia Context Execution System
 *
 * Manages the parent element stack for automatic child mounting.
 * Elements created inside a parent's callback are automatically appended.
 *
 * Stack based LIFO system
 */

import { diagnoseHook } from "../errors";

/**
 * Interface for any object that can act as a parent context.
 * Usually an HTMLElement, but can be a proxy for reactive blocks.
 */
export interface ExecutionContext {
  appendChild(node: Node): Node;
}

/**
 * Non-zero while `renderToString` runs (a depth, so overlapping async
 * renders nest): elements are built for their HTML only, so event handlers
 * aren't registered and `onMount` callbacks don't run.
 * @internal
 */
export let serverRendering = 0;

/**
 * Enter (`true`) or leave (`false`) server rendering.
 * @internal
 */
export function setServerRendering(on: boolean): void {
  serverRendering += on ? 1 : -1;
}

/** Stack of parent elements/contexts */
const executionContextStack: ExecutionContext[] = [];

/**
 * Push an execution context onto the stack
 * @internal
 */
export function pushExecutionContext(context: ExecutionContext): void {
  executionContextStack.push(context);
}

/**
 * Pop the top execution context
 * @internal
 */
export function popExecutionContext(): void {
  executionContextStack.pop();
}

/**
 * Get the current execution context
 * Returns document.body if no context is set
 * @internal
 */
export function getCurrentExecutionContext(): ExecutionContext {
  const top = executionContextStack[executionContextStack.length - 1];
  if (top !== undefined) return top;
  if (diagnoseHook !== undefined) diagnoseHook("W103");
  return document.body;
}

/**
 * Check if we're inside an execution context (not at root level)
 * @internal
 */
export function hasExecutionContext(): boolean {
  return executionContextStack.length > 0;
}

/**
 * Debug the current execution context stack
 * Logs the current stack state to the console
 *
 * @example
 * ```ts
 * div(() => {
 *   debugContext(); // logs the stack: the div, then whatever encloses it
 * });
 * ```
 */
export function debugContext(): void {
  console.group("Fia Execution Context");
  console.log("Stack Depth:", executionContextStack.length);
  console.log("Current Context:", executionContextStack[executionContextStack.length - 1] ?? document.body);
  console.table(executionContextStack.map((ctx, i) => ({
    depth: i,
    element: ctx instanceof HTMLElement ? ctx.tagName : "Unknown Context",
    id: ctx instanceof HTMLElement ? ctx.id : undefined,
    class: ctx instanceof HTMLElement ? ctx.className : undefined
  })));
  console.groupEnd();
}

/**
 * Execute a callback with a DocumentFragment as the context.
 * All elements created inside the callback are batched into the fragment,
 * then appended to the current parent context in a single DOM operation.
 * 
 * This avoids layout thrashing when creating many sibling elements.
 * 
 * @example
 * ```typescript
 * ul(() => {
 *   fragment(() => {
 *     // These 100 items are batched into one DOM insertion
 *     items.forEach(item => li(item.name));
 *   });
 * });
 * ```
 */
export function fragment(children: () => void): DocumentFragment {
  const frag = document.createDocumentFragment();

  // Push fragment as execution context
  pushExecutionContext(frag);
  try {
    children();
  } finally {
    popExecutionContext();
  }

  // Append the populated fragment to the current parent
  const parent = getCurrentExecutionContext();
  parent.appendChild(frag);

  return frag;
}
