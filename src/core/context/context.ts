/**
 * Fia Context Execution System
 *
 * Manages the parent element stack for automatic child mounting.
 * Elements created inside a parent's callback are automatically appended.
 *
 * Stack based LIFO system
 */

import { diagnoseHook } from "../errors";
import type { NotASignal } from "../reactivity/reactivity";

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

/**
 * Where hydration has got to in one scope: an element's children, or the
 * nodes between a control-flow block's markers.
 * @internal
 */
export interface HydrationCursor {
  /** The next server node to adopt; null when the scope is used up or abandoned. */
  next: Node | null;
  /** The scope's last server node (inclusive): nodes added after it are the client's own. */
  last: Node | null;
  /** The first node adopted since the scope was entered (an `Each` item's first node). */
  first: Node | null;
  /** True after a mismatch: everything else in the scope is rendered fresh. */
  dead: boolean;
}

/**
 * What the element factories and control flow ask while `hydrate` runs.
 * Set only during hydration, so an app that never hydrates pays one
 * `undefined` check per element and none of the code.
 * @internal
 */
export interface Hydration {
  /** Adopt the next server node if it's a `tag` element in namespace `ns`; null means create one. */
  claim(tag: string, ns: string): Element | null;
  /** An adopted element's children are done: remove the server nodes the client didn't render. */
  close(element: Element): void;
  /** The client is setting attribute `name` of an adopted element, so the server's value isn't left over. */
  attr(element: Element, name: string): void;
  /** True if the adopted element's server text is already `text` (the caller skips the write). */
  text(element: Element, text: string): boolean;
  /** True if the user changed this adopted field before hydration (the caller keeps their input). */
  keep(element: Element, key: "value" | "checked"): boolean;
  /** Adopt a control-flow block's markers, with a cursor over the nodes between them. */
  region(name: string): { start: Comment; end: Comment; cursor: HydrationCursor } | null;
  /** Render into `context` from `cursor` (an `Each` item, a block's content). */
  enter(context: ExecutionContext, cursor: HydrationCursor): void;
  /** `context` continues `from`'s scope, by default the current one (a `fragment()`, an SVG element's children). */
  share(context: ExecutionContext, from?: Node): void;
  /** A block's content is done: remove the server nodes left in `cursor`. */
  leave(cursor: HydrationCursor, at: Node): void;
}

/**
 * The HTML namespace, which adopted HTML elements must be in.
 * @internal
 */
export const HTML_NS = "http://www.w3.org/1999/xhtml";

/**
 * The hydration in progress, if any.
 * @internal
 */
export let hydration: Hydration | undefined;

/**
 * Start (`h`) or end (`undefined`) hydration; returns the previous one.
 * @internal
 */
export function setHydration(h: Hydration | undefined): Hydration | undefined {
  const prev = hydration;
  hydration = h;
  return prev;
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
 *
 * @example
 * ```ts
 * div(() => {
 *   button("Inspect the context", () => debugContext());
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
 * const items = Array.from({ length: 100 }, (_, i) => `Item ${i + 1}`);
 * ul(() => {
 *   fragment(() => {
 *     // These 100 items are batched into one DOM insertion
 *     items.forEach((item) => li(item));
 *   });
 * });
 * ```
 *
 * @example
 * ```typescript
 * // A helper that adds two siblings: its caller gets both, in one insertion
 * function Stats(): void {
 *   fragment(() => {
 *     dt("Users");
 *     dd("42");
 *   });
 * }
 * dl(() => Stats());
 * ```
 */
export function fragment(children: (() => void) & NotASignal): DocumentFragment {
  const frag = document.createDocumentFragment();
  // Hydrating: nodes the server rendered stay where they are
  if (hydration !== undefined) hydration.share(frag);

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
