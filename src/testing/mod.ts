/**
 * Fia's test harness, published as `@fia/core/testing`: render components,
 * fire events, check accessibility, check for leaks and run property tests, in any test runner
 * with a DOM (happy-dom, jsdom or a browser).
 *
 * Call `resetDom()` before each test and `assertRuntimeIdle()` after it, from
 * your runner's hooks, so every test starts from a clean DOM and fails if it
 * leaves the runtime mid-update (an open context or batch, or queued effects).
 *
 * @example
 * ```ts
 * import { render, fire } from "@fia/core/testing";
 * import { $, Mut, button } from "@fia/core";
 *
 * const count = $(Mut(0));
 * const view = render(() => button($(() => `Clicked ${count.value}`), () => count.value++));
 * fire.click(view.get("button"));
 * // view.text() === "Clicked 1"
 * view.dispose();
 * ```
 *
 * @module
 */

export { render, nextFrame, type RenderResult } from "./render";
export { fire } from "./fire";
export { trackLeaks, expectNoLeaks, type LeakTracker, type LeakedNode } from "./leaks";
export { checkProperty, rng, shrinkArray, shrinkInt, type PropertySpec, type Rng } from "./fuzz";
export { resetDom, assertRuntimeIdle } from "./runtime";
export { expectAccessible } from "./a11y";
