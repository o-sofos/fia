/**
 * Fia's test harness, published as `@fia/core/testing`: render components,
 * fire events, check for leaks and run property tests, in any test runner
 * with a DOM (happy-dom, jsdom or a browser).
 *
 * In this repo the preload (src/testing/setup.ts, wired via bunfig.toml)
 * gives every test a fresh DOM and runtime-idle checks; apps call
 * `resetDom()` and `assertRuntimeIdle()` from their own hooks.
 */

export { render, nextFrame, type RenderResult } from "./render";
export { fire } from "./fire";
export { trackLeaks, expectNoLeaks, type LeakTracker, type LeakedNode } from "./leaks";
export { checkProperty, rng, shrinkArray, shrinkInt, type PropertySpec, type Rng } from "./fuzz";
export { resetDom, assertRuntimeIdle } from "./runtime";
