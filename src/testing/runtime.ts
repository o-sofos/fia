/**
 * Global-state reset and invariant checks shared by every test.
 *
 * Fia keeps a little module-level state (the execution-context stack and the
 * scheduler). A test that leaves it dirty silently breaks the next one, so the
 * preload resets it before each test and fails the test that dirtied it.
 */

import { hasExecutionContext, popExecutionContext } from "../core/context/context";
import { inspectRuntime } from "../core/reactivity/reactivity";
import { disposeDocument } from "../core/elements/DocumentElementFactory";

/**
 * Drain the execution-context stack, dispose what a top-level `html()`,
 * `head()` or `body()` rendered, and empty the document (attributes on
 * `<html>` included).
 *
 * @example
 * ```ts
 * import { resetDom } from "@fia/core/testing";
 *
 * // In your runner's beforeEach hook, when it has no Fia preload:
 * resetDom();
 * ```
 *
 * @example
 * ```ts
 * import { render, resetDom } from "@fia/core/testing";
 *
 * const view = render(() => button("Save", () => {}));
 * view.dispose();
 * resetDom(); // empties <body> and <head> and clears the attributes on <html>
 * ```
 */
export function resetDom(): void {
    while (hasExecutionContext()) popExecutionContext();
    disposeDocument();
    document.body.innerHTML = "";
    document.head.innerHTML = "";
    const root = document.documentElement;
    for (const attr of Array.from(root.attributes)) root.removeAttribute(attr.name);
}

/**
 * Throw if the runtime isn't idle: an unbalanced push/pop of the execution
 * context, an unclosed batch, queued effects, or a leaked tracking/owner
 * scope. Always leaves the context stack drained so one failure doesn't
 * cascade into the following tests.
 *
 * @example
 * ```ts
 * import { assertRuntimeIdle } from "@fia/core/testing";
 *
 * // In your runner's afterEach hook: fails the test that left a batch open or an effect queued
 * assertRuntimeIdle();
 * ```
 *
 * @example
 * ```ts
 * import { assertRuntimeIdle } from "@fia/core/testing";
 *
 * const count = $(Mut(0));
 * batch(() => {
 *   count.value = 1;
 *   assertRuntimeIdle(); // throws: the batch is still open (batch depth is 1)
 * });
 * ```
 */
export function assertRuntimeIdle(): void {
    const problems: string[] = [];

    let depth = 0;
    while (hasExecutionContext()) {
        popExecutionContext();
        depth++;
    }
    if (depth > 0) problems.push(`execution-context stack left ${depth} deep (unbalanced push/pop)`);

    const rt = inspectRuntime();
    if (rt.batchDepth !== 0) problems.push(`batch depth is ${rt.batchDepth}`);
    if (rt.flushing) problems.push("scheduler is still flushing");
    if (rt.queued !== 0) problems.push(`${rt.queued} effect(s) still queued`);
    if (rt.tracking) problems.push("a tracking scope was not restored (activeSubscriber leaked)");
    if (rt.owned) problems.push("an owner scope was not restored (currentOwner leaked)");

    if (problems.length > 0) {
        throw new Error(`[fia harness] runtime not idle after test:\n  - ${problems.join("\n  - ")}`);
    }
}
