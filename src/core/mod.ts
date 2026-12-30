/**
 * @module @fia/core
 *
 * Fia - A zero-dependency, type-safe framework for building reactive UIs with signals and plain functions.
 *
 * @example
 * ```typescript
 * import { $, Mut, div, h1, button, p } from "@fia/core";
 *
 * const count = $(Mut(0));
 *
 * div({ class: "app" }, () => {
 *   h1("Counter App");
 *   p($(() => `Count: ${count.value}`));
 *   button("Increment", () => count.value++);
 * });
 * ```
 */

// =============================================================================
// REACTIVITY
// =============================================================================

export { $, signal, $e, batch, Mut, Shallow, onCleanup, untrack, root, selector, createContext, provide, useContext } from "./reactivity/reactivity";
export type { Signal, WritableSignal, Mutable, ShallowValue, ContextKey } from "./reactivity/reactivity";
export { resource } from "./reactivity/resource";
export type { Resource, ResourceState, ResourceOptions } from "./reactivity/resource";

// =============================================================================
// RESULT (ERROR-FIRST)
// =============================================================================

export { ok, err, isOk, isErr, mapResult, mapErr, andThen, unwrapOr, tryCatch, tryAsync, fetchJson, fetchOk } from "./result/result";
export type {
  Result, Ok, Err, FiaError, Aborted, ErrorData, ErrorShapes, FetchError, FetchJsonOptions, FetchOkError, FetchOptions, HttpErrorStatus, HttpMethod,
  InvalidRequest, NetworkFailure, NotJson, OkResponse, RetryFailure, Shape, ShapeIssue, StandardShape, StatusFailure, TimedOut, WrongShape,
} from "./result/result";

// =============================================================================
// CONTROL FLOW
// =============================================================================

export { Show, Each, Match, Catch, Portal } from "./control/control";

// =============================================================================
// HTML ELEMENTS
// =============================================================================

export * from "./elements/elements";
export * from "./mount";
export { closest, query, queryAll, type QueryError } from "./query";

// =============================================================================
// SVG ELEMENTS
// =============================================================================

// SVG elements are in a separate namespace to avoid conflicts with HTML elements
// Import as: import { svg } from "@fia/core/svg";
// Or: import * as SVG from "@fia/core/svg";

// Re-export commonly used SVG elements with svg prefix for convenience
export {
  svg,
  g as svgG,
  defs as svgDefs,
  symbol as svgSymbol,
  use as svgUse,
  image as svgImage,
  foreignObject as svgForeignObject,
  rect as svgRect,
  circle as svgCircle,
  ellipse as svgEllipse,
  line as svgLine,
  polyline as svgPolyline,
  polygon as svgPolygon,
  path as svgPath,
  text as svgText,
  tspan as svgTspan,
  textPath as svgTextPath,
  linearGradient as svgLinearGradient,
  radialGradient as svgRadialGradient,
  stop as svgStop,
  pattern as svgPattern,
  clipPath as svgClipPath,
  svgMask,
  marker as svgMarker,
  svgFilter,
  feGaussianBlur as svgFeGaussianBlur,
  feDropShadow as svgFeDropShadow,
  feBlend as svgFeBlend,
  feColorMatrix as svgFeColorMatrix,
  feOffset as svgFeOffset,
  feMerge as svgFeMerge,
  feMergeNode as svgFeMergeNode,
  animate as svgAnimate,
  animateMotion as svgAnimateMotion,
  animateTransform as svgAnimateTransform,
  desc as svgDesc,
  svgTitle,
  metadata as svgMetadata,
} from "./svg/svg";

// =============================================================================
// CONTEXT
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
