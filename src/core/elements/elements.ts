/**
 * Fia Element Functions
 *
 * Factory functions for all HTML elements that auto-mount to parent context.
 * Full TypeScript autocomplete with strict attribute types.
 *
 * Unified API - all elements follow the same pattern.
 *
 * Overloads:
 * 1. element()
 * 2. element(content)
 * 3. element(props)
 * 4. element(children)
 * 5. element(props, children)
 * 6. element(content, props)
 * 7. element(content, children)
 * 8. element(content, props, children)
 */

import {
  $e,
  type Signal,
  type MaybeSignal,
  type Bindable,
  isSignal,
} from "../reactivity/reactivity";
import { registerEventHandler } from "../events/events";
import type { ElementProps, TypedEvent } from "../attributes/html-attributes";
import type { ReactiveCSSProperties } from "../css/css-types";
import type { IsValidStyleValue } from "../css/grammar";
import type { AriaRoleRequirements } from "../a11y/aria";

export { type MaybeSignal, type Bindable, isSignal };
export type { ElementProps, TypedEvent };

/**
 * Loose props type that doesn't constrain style to a specific CSS type.
 * This allows `const P` to preserve literal types in style objects.
 *
 * Without this, the constraint `P extends ElementProps<K>` would widen
 * `{ borderRadius: "1rem" }` to `ReactiveCSSProperties`, losing the literal.
 */
/**
 * Helper to make Omit distributive over unions.
 * This ensures that keys unique to specific union members (like 'capture' on file input)
 * are preserved, and discriminated unions stay discriminated.
 */
export type DistributiveOmit<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, K>
  : never;

/** @internal Used by the element factories; exported for them, not part of the public API. */
export type LooseElementProps<K extends keyof HTMLElementTagNameMap> =
  DistributiveOmit<ElementProps<K>, "style"> & {
    style?: string | ReactiveCSSProperties | Signal<string>;
  };

/**
 * Validates that all properties in P are present in Target or match allowable
 * patterns (data-*). Non-matching keys map to `never`, poisoning the
 * intersection so excess props are rejected.
 *
 * Event handlers deliberately pass through the Target type untouched: the
 * generic constraint is then the single contextual source for handler
 * parameters, which keeps editor hovers clean — re-typing handlers here
 * would union a second, near-identical event type onto the parameter.
 *
 * K (the tag) enables role checks: a literal `role` must come with the ARIA
 * attributes WAI-ARIA requires for it, unless the element supplies them
 * natively — see AriaRoleRequirements.
 *
 * Style objects are validated one level deeper: `const P` inference means the
 * object is checked by assignability, not as a fresh literal, so without this
 * misspelled CSS properties (`colr`, `widht`) would slip through silently.
 */
export type ContextualValidateProps<P, Target, K = never> = {
  [Key in keyof P]: Key extends keyof Target
  ? Key extends "style"
    ? ValidateStyle<P[Key], Target[Key]>
    : Target[Key]
  : Key extends `data-${string}`
  ? P[Key]
  : never;
} & AriaRoleRequirements<K, P>;

/**
 * Object styles: every key must be a known CSS property or `--custom` one,
 * and literal values of grammar-checked properties (grid tracks, transitions,
 * animations, gradients) must parse — see css/grammar.ts.
 * Strings and signals fall back to the declared style type.
 */
type ValidateStyle<S, Declared> = S extends Signal<unknown>
  ? Declared
  : S extends object
  ? {
    [K in keyof S]: K extends keyof ReactiveCSSProperties
    ? IsValidStyleValue<K, S[K]> extends true
      ? ReactiveCSSProperties[K]
      : never
    // `never` (not a message string): P & this intersects per key, so a
    // message literal would collapse the whole object and flag valid keys too
    : never;
  }
  : Declared;

/**
 * Types that can be rendered as text content in an element.
 * Includes primitives that will be converted to strings.
 */
export type Renderable = string | number | boolean | null | undefined;

/**
 * Text content that can be passed as a shorthand first argument.
 * Supports static strings, numbers, or reactive signals.
 */
export type TextContent = string | number | Signal<string | number>;

// =============================================================================
// TYPE GUARDS FOR ARGUMENT PARSING
// =============================================================================

/**
 * Check if value is text content (string, number, or signal of same)
 * @internal Used by the element factories; exported for them, not part of the public API.
 */
export function isTextContent(value: unknown): value is TextContent {
  return (
    typeof value === "string" ||
    typeof value === "number" ||
    (isSignal(value) &&
      (typeof value.peek() === "string" || typeof value.peek() === "number"))
  );
}

/**
 * Check if value is a click handler function.
 * Distinguishes from children callbacks by checking function.length:
 * - Click handlers: 0-1 parameters (e) => ...
 * - Children callbacks: 2 parameters (el, onMount) => ...
 * @internal Used by the element factories; exported for them, not part of the public API.
 */
export function isClickHandler(
  value: unknown,
): value is (e: MouseEvent) => void {
  if (typeof value !== "function") return false;
  if (isSignal(value)) return false;
  return (value as (...args: unknown[]) => unknown).length <= 1;
}

/**
 * Check if first argument looks like an href (common URL patterns)
 * @internal Used by the element factories; exported for them, not part of the public API.
 */
export function looksLikeHref(value: unknown): boolean {
  if (typeof value !== "string") return false;
  return /^(\/|#|https?:|mailto:|tel:|\.\.?\/)/.test(value);
}

/**
 * Check if first argument looks like an image src
 * @internal Used by the element factories; exported for them, not part of the public API.
 */
export function looksLikeImgSrc(value: unknown): boolean {
  if (typeof value !== "string") return false;
  return (
    /^(\/|https?:|data:image\/|blob:|\.\.?\/)/.test(value) ||
    /\.(jpg|jpeg|png|gif|svg|webp|avif|ico|bmp)$/i.test(value)
  );
}

/**
 * Callback that executes after an element is mounted to the DOM.
 * Use this to access layout properties like `offsetHeight`.
 *
 * @example
 * ```ts
 * div((el, onMount) => {
 *   onMount(() => console.log(el.offsetHeight));
 * });
 * ```
 */
export type OnMountCallback = (cb: () => void | (() => void)) => void;

/**
 * Callback for creating child elements within a parent.
 * Receives the parent element reference and an onMount helper.
 *
 * @example
 * ```ts
 * div((el, onMount) => {
 *   p({ textContent: "Child element" });
 *   onMount(() => console.log("Mounted!"));
 * });
 * ```
 */
export type ChildrenCallback<E> = (el: E, onMount: OnMountCallback) => void;

/**
 * Valid child types for element content.
 * Can be text, numbers, booleans, reactive signals, elements, or render callbacks.
 */
export type Child =
  | string
  | number
  | boolean
  | Signal<Renderable>
  | (() => void)
  | HTMLElement
  | Child[]
  | null
  | undefined;

// =============================================================================
// ELEMENT FACTORY TYPE
// =============================================================================

/**
 * Branded string type that prevents union simplification.
 * This allows `"1rem" | AssignableString` to remain as-is instead of
 * being simplified to just `string` or `CSSLength`.
 */
export type AssignableString = string & {
  readonly __assignable?: unique symbol;
};

// Shorthand for simple element type (no specific props inference needed for return usually)
/** @internal Used by the element factories; exported for them, not part of the public API. */
export type E<K extends keyof HTMLElementTagNameMap> = HTMLElementTagNameMap[K];

// =============================================================================
// PROP APPLICATION - PROP TO ATTRIBUTE MAP
// =============================================================================

/**
 * Map of camelCase prop names to their HTML attribute equivalents
 */
const PROP_TO_ATTR: Record<string, string> = {
  className: "class",
  htmlFor: "for",
  httpEquiv: "http-equiv",
  acceptCharset: "accept-charset",
  accessKey: "accesskey",
  autoCapitalize: "autocapitalize",
  autoComplete: "autocomplete",
  autoFocus: "autofocus",
  autoPlay: "autoplay",
  colSpan: "colspan",
  contentEditable: "contenteditable",
  crossOrigin: "crossorigin",
  dateTime: "datetime",
  defaultChecked: "checked",
  defaultValue: "value",
  encType: "enctype",
  enterKeyHint: "enterkeyhint",
  fetchPriority: "fetchpriority",
  formAction: "formaction",
  formEnctype: "formenctype",
  formMethod: "formmethod",
  formNoValidate: "formnovalidate",
  formTarget: "formtarget",
  hrefLang: "hreflang",
  inputMode: "inputmode",
  isMap: "ismap",
  maxLength: "maxlength",
  minLength: "minlength",
  noModule: "nomodule",
  noValidate: "novalidate",
  playsInline: "playsinline",
  readOnly: "readonly",
  referrerPolicy: "referrerpolicy",
  rowSpan: "rowspan",
  srcDoc: "srcdoc",
  srcLang: "srclang",
  srcSet: "srcset",
  tabIndex: "tabindex",
  useMap: "usemap",
  itemScope: "itemscope",
  itemType: "itemtype",
  itemId: "itemid",
  itemProp: "itemprop",
  itemRef: "itemref",
  popoverTarget: "popovertarget",
  popoverTargetAction: "popovertargetaction",
  shadowRootMode: "shadowrootmode",
  shadowRootDelegatesFocus: "shadowrootdelegatesfocus",
  shadowRootClonable: "shadowrootclonable",
  shadowRootSerializable: "shadowrootserializable",
  controlsList: "controlslist",
  disablePictureInPicture: "disablepictureinpicture",
  disableRemotePlayback: "disableremoteplayback",
  allowFullscreen: "allowfullscreen",
  attributionSrc: "attributionsrc",
  elementTiming: "elementtiming",
};

// =============================================================================
// TYPE-SAFE DOM PROPERTY SETTERS
// =============================================================================

/**
 * Properties that should be set as DOM properties rather than attributes.
 * These properties have special behavior and must be set directly on the element.
 */
export type DOMPropertyKey =
  | "value"
  | "checked"
  | "selected"
  | "muted"
  | "currentTime"
  | "volume"
  | "indeterminate"
  | "defaultValue"
  | "defaultChecked"
  | "textContent"
  | "innerText";

/**
 * Type guard to check if a key is a DOM property key
 */
const DOM_PROPERTY_KEYS: Record<string, true> = {
  value: true,
  checked: true,
  selected: true,
  muted: true,
  currentTime: true,
  volume: true,
  indeterminate: true,
  defaultValue: true,
  defaultChecked: true,
  textContent: true,
  innerText: true,
};

/** @internal Used by the element factories; exported for them, not part of the public API. */
export function isDOMPropertyKey(key: string): key is DOMPropertyKey {
  return DOM_PROPERTY_KEYS[key] === true;
}

/**
 * Type-safe property setter for HTMLElement properties.
 * Properly narrows element types and ensures runtime safety.
 * @internal Used by the element factories; exported for them, not part of the public API.
 */
export function setElementProperty(
  element: HTMLElement,
  key: DOMPropertyKey,
  value: unknown,
): void {
  switch (key) {
    case "value":
      if ("value" in element) {
        (
          element as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
        ).value = String(value ?? "");
      }
      break;
    case "checked":
      if ("checked" in element) {
        (element as HTMLInputElement).checked = Boolean(value);
      }
      break;
    case "selected":
      if ("selected" in element) {
        (element as HTMLOptionElement).selected = Boolean(value);
      }
      break;
    case "muted":
      if ("muted" in element) {
        (element as HTMLMediaElement).muted = Boolean(value);
      }
      break;
    case "currentTime":
      if ("currentTime" in element) {
        (element as HTMLMediaElement).currentTime = Number(value ?? 0);
      }
      break;
    case "volume":
      if ("volume" in element) {
        (element as HTMLMediaElement).volume = Number(value ?? 1);
      }
      break;
    case "indeterminate":
      if ("indeterminate" in element) {
        (element as HTMLInputElement).indeterminate = Boolean(value);
      }
      break;
    case "defaultValue":
      if ("defaultValue" in element) {
        (element as HTMLInputElement | HTMLTextAreaElement).defaultValue =
          String(value ?? "");
      }
      break;
    case "defaultChecked":
      if ("defaultChecked" in element) {
        (element as HTMLInputElement).defaultChecked = Boolean(value);
      }
      break;
    case "textContent":
      element.textContent = String(value ?? "");
      break;
    case "innerText":
      element.innerText = String(value ?? "");
      break;
  }
}

/**
 * Enumerated attributes whose values are the literal strings "true"/"false".
 * Unlike boolean attributes, `false` must be serialized as ="false" —
 * removing the attribute would fall back to the (different) default behavior.
 */
const ENUMERATED_BOOLEAN_ATTRS = new Set(["draggable", "spellcheck"]);

/**
 * HTML attribute name for a prop key. camelCase ARIA props map to their
 * attribute (`ariaLabel` → `aria-label`, `ariaLabelledBy` → `aria-labelledby`);
 * ARIA attribute names are all lowercase after the `aria-` prefix.
 */
function attributeName(key: string): string {
  const mapped = PROP_TO_ATTR[key];
  if (mapped !== undefined) return mapped;
  if (key.length > 4 && key.startsWith("aria")) {
    const c = key.charCodeAt(4);
    if (c >= 65 && c <= 90) return "aria-" + key.slice(4).toLowerCase();
  }
  return key;
}

/** @internal Used by the element factories; exported for them, not part of the public API. */
export function assignProp(
  element: HTMLElement,
  key: string,
  value: unknown,
): void {
  if (key === "class" || key === "className" || key === "classList") {
    applyClass(element, value);
  } else if (key === "style") {
    applyStyle(element, value);
  } else if (isDOMPropertyKey(key)) {
    setElementProperty(element, key, value);
  } else {
    const attr = attributeName(key);
    if (value === null || value === undefined) {
      // A binding that goes null/undefined unsets the attribute
      element.removeAttribute(attr);
    } else if (typeof value === "boolean") {
      // ARIA and enumerated attributes spell out "false" — removing them
      // means "unset", which differs (aria-expanded absent ≠ collapsed)
      if (ENUMERATED_BOOLEAN_ATTRS.has(attr) || attr.startsWith("aria-")) {
        element.setAttribute(attr, String(value));
      } else if (value) {
        element.setAttribute(attr, "");
      } else {
        element.removeAttribute(attr);
      }
    } else {
      element.setAttribute(attr, String(value));
    }
  }
}

/** @internal Used by the element factories; exported for them, not part of the public API. */
export function applyProps<K extends keyof HTMLElementTagNameMap>(
  element: HTMLElementTagNameMap[K],
  props: ElementProps<K>,
): void {
  for (const key in props) {
    const value = (props as Record<string, unknown>)[key];
    if (value === null || value === undefined) continue;

    if (key.startsWith("on") && typeof value === "function") {
      const eventName = key.slice(2).toLowerCase();
      // Use event delegation for better performance
      registerEventHandler(element, eventName, value as EventListener);
    } else if (isSignal(value)) {
      $e(() => assignProp(element, key, value.value));
    } else {
      assignProp(element, key, value);
    }
  }
}

/** @internal Used by the element factories; exported for them, not part of the public API. */
export function applyClass(element: HTMLElement, value: unknown): void {
  if (value === null || value === undefined || value === false) {
    element.removeAttribute("class");
  } else if (typeof value === "string") {
    element.className = value;
  } else if (Array.isArray(value)) {
    element.className = value.filter(Boolean).join(" ");
  } else if (typeof value === "object" && value !== null) {
    // Check if any value is a signal to determine reactivity strategy
    // We can't use .some() on an object, so we iterate
    let hasSignal = false;
    for (const key in value) {
      if (isSignal((value as Record<string, unknown>)[key])) {
        hasSignal = true;
        break;
      }
    }

    const updateClasses = () => {
      const classes: string[] = [];
      for (const className in value) {
        const condition = (value as Record<string, unknown>)[className];
        const isActive = isSignal(condition) ? condition.value : condition;
        if (isActive) classes.push(className);
      }
      element.className = classes.join(" ");
    };

    if (hasSignal) {
      $e(updateClasses);
    } else {
      updateClasses();
    }
  }
}

// =============================================================================
// COLOR OBJECT TYPE GUARDS AND CONVERTERS
// =============================================================================

/**
 * Import color object types for type-safe handling
 */
import type {
  ColorRGB,
  ColorHSL,
  ColorHWB,
  ColorOKLCH,
  ColorLab,
  ColorLCH,
  ColorOKLab,
  ColorHex,
  ColorFunction,
  ColorMix,
} from "../css/properties/visual";
import { createElement, type ElementFactory } from "./ElementFactory";
import {
  createTextElement,
  type TextElementFactory,
} from "./TextElementFactory";
import {
  createInteractiveElement,
  type InteractiveElementFactory,
} from "./InteractiveElementFactory";
import {
  createVoidElement,
  type VoidElementFactory,
} from "./VoidElementFactory";
import { createImgElement, type ImgElementFactory } from "./ImgElementFactory";
import {
  createAnchorElement,
  type AnchorElementFactory,
} from "./AnchorElementFactory";

// Re-export types for external use
export type {
  ElementFactory,
  VoidElementFactory,
  TextElementFactory,
  InteractiveElementFactory,
  AnchorElementFactory,
  ImgElementFactory,
};

/**
 * Union of all color object types for type narrowing
 */
type CSSColorObject =
  | ColorRGB
  | ColorHSL
  | ColorHWB
  | ColorOKLCH
  | ColorLab
  | ColorLCH
  | ColorOKLab
  | ColorHex
  | ColorFunction
  | ColorMix;

/**
 * Type guard for color objects
 */
function isColorObject(value: unknown): value is CSSColorObject {
  return (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    typeof (value as { type: unknown }).type === "string"
  );
}

/**
 * Type-safe color object to string transformation.
 * Uses exhaustive switch statement for compile-time safety.
 */
function colorObjectToString(color: CSSColorObject): string {
  switch (color.type) {
    case "rgb":
      return color.a !== undefined
        ? `rgba(${color.r}, ${color.g}, ${color.b}, ${color.a})`
        : `rgb(${color.r}, ${color.g}, ${color.b})`;
    case "hsl":
      return color.a !== undefined
        ? `hsla(${color.h}, ${color.s}%, ${color.l}%, ${color.a})`
        : `hsl(${color.h}, ${color.s}%, ${color.l}%)`;
    case "hwb":
      return color.a !== undefined
        ? `hwb(${color.h} ${color.w}% ${color.b}% / ${color.a})`
        : `hwb(${color.h} ${color.w}% ${color.b}%)`;
    case "oklch":
      return color.a !== undefined
        ? `oklch(${color.l}% ${color.c} ${color.h} / ${color.a})`
        : `oklch(${color.l}% ${color.c} ${color.h})`;
    case "lab":
      return color.alpha !== undefined
        ? `lab(${color.l}% ${color.a} ${color.b} / ${color.alpha})`
        : `lab(${color.l}% ${color.a} ${color.b})`;
    case "lch":
      return color.alpha !== undefined
        ? `lch(${color.l}% ${color.c} ${color.h} / ${color.alpha})`
        : `lch(${color.l}% ${color.c} ${color.h})`;
    case "oklab":
      return color.alpha !== undefined
        ? `oklab(${color.l}% ${color.a} ${color.b} / ${color.alpha})`
        : `oklab(${color.l}% ${color.a} ${color.b})`;
    case "hex":
      return color.value;
    case "color": {
      const comps = color.components.join(" ");
      return color.alpha !== undefined
        ? `color(${color.space} ${comps} / ${color.alpha})`
        : `color(${color.space} ${comps})`;
    }
    case "color-mix": {
      const c1 =
        typeof color.color1 === "object"
          ? colorObjectToString(color.color1 as CSSColorObject)
          : color.color1;
      const c2 =
        typeof color.color2 === "object"
          ? colorObjectToString(color.color2 as CSSColorObject)
          : color.color2;
      const p1 = color.percentage1 !== undefined ? `${color.percentage1}%` : "";
      const p2 = color.percentage2 !== undefined ? `${color.percentage2}%` : "";
      return `color-mix(${color.method}, ${c1} ${p1}, ${c2} ${p2})`;
    }
  }
}

/**
 * Properties whose numeric values are unitless — bare numbers must NOT be
 * suffixed with "px". Everything else gets auto-px (width: 300 → "300px").
 */
const UNITLESS_STYLE_PROPS = new Set([
  "animationIterationCount",
  "aspectRatio",
  "borderImageOutset",
  "borderImageSlice",
  "borderImageWidth",
  "columnCount",
  "flex",
  "flexGrow",
  "flexShrink",
  "fontSizeAdjust",
  "fontWeight",
  "gridArea",
  "gridColumn",
  "gridColumnEnd",
  "gridColumnStart",
  "gridRow",
  "gridRowEnd",
  "gridRowStart",
  "lineClamp",
  "lineHeight",
  "opacity",
  "order",
  "orphans",
  "scale",
  "tabSize",
  "webkitLineClamp",
  "widows",
  "zIndex",
  "zoom",
  // SVG presentation properties settable via style
  "fillOpacity",
  "floodOpacity",
  "stopOpacity",
  "strokeDasharray",
  "strokeDashoffset",
  "strokeMiterlimit",
  "strokeOpacity",
]);

function transformStyleValue(property: string, value: unknown): string {
  if (value === null || value === undefined) return "";

  if (typeof value === "number") {
    // Custom properties pass numbers through untouched
    return UNITLESS_STYLE_PROPS.has(property) || property.startsWith("--")
      ? String(value)
      : `${value}px`;
  }

  if (isColorObject(value)) {
    return colorObjectToString(value);
  }

  // For other object types (not colors), convert to string
  if (typeof value === "object") {
    // Future: handle other complex CSS value objects here
  }

  return String(value);
}

// =============================================================================
// STYLE PROPERTY SETTER
// =============================================================================

/**
 * Type-safe style property setter with CSS variable and vendor prefix support.
 * Maintains flexibility while avoiding unsafe type assertions.
 *
 * @param style - The CSSStyleDeclaration to modify
 * @param property - The CSS property name (camelCase)
 * @param value - The CSS value as a string
 * @internal Used by the element factories; exported for them, not part of the public API.
 */
export function setStyleProperty(
  style: CSSStyleDeclaration,
  property: string,
  value: string,
): void {
  // CSS variables (custom properties) must use setProperty
  if (property.startsWith("--")) {
    style.setProperty(property, value);
    return;
  }

  // Vendor prefixes (webkitTransform, mozAppearance, msOverflowStyle, oTransition)
  // need kebab-case conversion. The prefix must be followed by an uppercase letter
  // so standard properties like "opacity", "order" or "outline" don't match.
  if (/^(webkit|moz|ms|o)[A-Z]/.test(property)) {
    // webkitLineClamp → -webkit-line-clamp (the leading dash is required)
    const kebabProp = "-" + property.replace(/([A-Z])/g, "-$1").toLowerCase();
    style.setProperty(kebabProp, value);
    return;
  }

  // Standard properties - use direct assignment for performance
  // This single type assertion is safe because:
  // 1. Property names are validated at compile time through StrictCSSProperties
  // 2. Invalid properties are silently ignored by browsers (no errors)
  // 3. We have a fallback for edge cases
  try {
    (style as unknown as Record<string, unknown>)[property] = value;
  } catch {
    // Fallback for non-standard or future CSS properties
    style.setProperty(property, value);
  }
}

/** @internal Used by the element factories; exported for them, not part of the public API. */
export function applyStyle(element: HTMLElement, value: unknown): void {
  if (typeof value === "string") {
    element.setAttribute("style", value);
  } else if (typeof value === "object" && value !== null) {
    // Check if any value is a signal to determine reactivity strategy
    let hasAnySignal = false;
    for (const key in value) {
      if (isSignal((value as Record<string, unknown>)[key])) {
        hasAnySignal = true;
        break;
      }
    }

    if (hasAnySignal) {
      // Create a reactive effect that updates all properties
      $e(() => {
        for (const prop in value) {
          const val = (value as Record<string, unknown>)[prop];
          const resolvedValue = isSignal(val) ? val.value : val;
          setStyleProperty(
            element.style,
            prop,
            transformStyleValue(prop, resolvedValue),
          );
        }
      });
    } else {
      // Static values - apply once without effect
      for (const prop in value) {
        const val = (value as Record<string, unknown>)[prop];
        setStyleProperty(element.style, prop, transformStyleValue(prop, val));
      }
    }
  }
}

// =============================================================================
// TEXT CONTENT HELPER
// =============================================================================

/**
 * Applies text content to an element, with reactive support.
 * @internal Used by the element factories; exported for them, not part of the public API.
 */
export function applyTextContent(
  element: HTMLElement,
  text: TextContent,
): void {
  if (isSignal(text)) {
    $e(() => {
      element.textContent = String(text.value);
    });
  } else {
    element.textContent = String(text);
  }
}

// =============================================================================
// HELPER: TYPE GUARDS
// =============================================================================

/** @internal Used by the element factories; exported for them, not part of the public API. */
export function isProps<K extends keyof HTMLElementTagNameMap>(
  value: unknown,
): value is ElementProps<K> {
  return (
    typeof value === "object" &&
    value !== null &&
    !isSignal(value) &&
    !Array.isArray(value)
  );
}

/** @internal Used by the element factories; exported for them, not part of the public API. */
export function isChildrenCallback<E extends HTMLElement>(
  value: unknown,
): value is ChildrenCallback<E> {
  return typeof value === "function" && !isSignal(value);
}

// =============================================================================
// ELEMENT EXPORTS
// =============================================================================

// -----------------------------------------------------------------------------
// Special elements with custom factories
// -----------------------------------------------------------------------------
export const a = /*#__PURE__*/ createAnchorElement() as AnchorElementFactory;
export const img = /*#__PURE__*/ createImgElement() as ImgElementFactory;

// -----------------------------------------------------------------------------
// Interactive elements (text + handler shorthand)
// -----------------------------------------------------------------------------
export const button = /*#__PURE__*/ createInteractiveElement(
  "button",
) as InteractiveElementFactory<"button">;
export const summary = /*#__PURE__*/ createInteractiveElement(
  "summary",
) as InteractiveElementFactory<"summary">;
export const option = /*#__PURE__*/ createInteractiveElement(
  "option",
) as InteractiveElementFactory<"option">;
export const optgroup = /*#__PURE__*/ createInteractiveElement(
  "optgroup",
) as InteractiveElementFactory<"optgroup">;

// -----------------------------------------------------------------------------
// Text-holding elements (text shorthand)
// -----------------------------------------------------------------------------
// Headings
export const h1 = /*#__PURE__*/ createTextElement("h1") as TextElementFactory<"h1">;
export const h2 = /*#__PURE__*/ createTextElement("h2") as TextElementFactory<"h2">;
export const h3 = /*#__PURE__*/ createTextElement("h3") as TextElementFactory<"h3">;
export const h4 = /*#__PURE__*/ createTextElement("h4") as TextElementFactory<"h4">;
export const h5 = /*#__PURE__*/ createTextElement("h5") as TextElementFactory<"h5">;
export const h6 = /*#__PURE__*/ createTextElement("h6") as TextElementFactory<"h6">;

// Block elements
export const p = /*#__PURE__*/ createTextElement("p") as TextElementFactory<"p">;
export const div = /*#__PURE__*/ createTextElement("div") as TextElementFactory<"div">;
export const article = /*#__PURE__*/ createTextElement(
  "article",
) as TextElementFactory<"article">;
export const section = /*#__PURE__*/ createTextElement(
  "section",
) as TextElementFactory<"section">;
export const aside = /*#__PURE__*/ createTextElement("aside") as TextElementFactory<"aside">;
export const header = /*#__PURE__*/ createTextElement(
  "header",
) as TextElementFactory<"header">;
export const footer = /*#__PURE__*/ createTextElement(
  "footer",
) as TextElementFactory<"footer">;
export const main = /*#__PURE__*/ createTextElement("main") as TextElementFactory<"main">;
export const blockquote = /*#__PURE__*/ createTextElement(
  "blockquote",
) as TextElementFactory<"blockquote">;
export const figcaption = /*#__PURE__*/ createTextElement(
  "figcaption",
) as TextElementFactory<"figcaption">;
export const pre = /*#__PURE__*/ createTextElement("pre") as TextElementFactory<"pre">;
export const address = /*#__PURE__*/ createTextElement(
  "address",
) as TextElementFactory<"address">;

// Inline elements
export const span = /*#__PURE__*/ createTextElement("span") as TextElementFactory<"span">;
export const strong = /*#__PURE__*/ createTextElement(
  "strong",
) as TextElementFactory<"strong">;
export const em = /*#__PURE__*/ createTextElement("em") as TextElementFactory<"em">;
export const small = /*#__PURE__*/ createTextElement("small") as TextElementFactory<"small">;
export const mark = /*#__PURE__*/ createTextElement("mark") as TextElementFactory<"mark">;
export const code = /*#__PURE__*/ createTextElement("code") as TextElementFactory<"code">;
export const samp = /*#__PURE__*/ createTextElement("samp") as TextElementFactory<"samp">;
export const kbd = /*#__PURE__*/ createTextElement("kbd") as TextElementFactory<"kbd">;
export const var_ = /*#__PURE__*/ createTextElement("var") as TextElementFactory<"var">; // var is reserved
export const i = /*#__PURE__*/ createTextElement("i") as TextElementFactory<"i">;
export const b = /*#__PURE__*/ createTextElement("b") as TextElementFactory<"b">;
export const u = /*#__PURE__*/ createTextElement("u") as TextElementFactory<"u">;
export const s = /*#__PURE__*/ createTextElement("s") as TextElementFactory<"s">;
export const del = /*#__PURE__*/ createTextElement("del") as TextElementFactory<"del">;
export const ins = /*#__PURE__*/ createTextElement("ins") as TextElementFactory<"ins">;
export const sub = /*#__PURE__*/ createTextElement("sub") as TextElementFactory<"sub">;
export const sup = /*#__PURE__*/ createTextElement("sup") as TextElementFactory<"sup">;
export const abbr = /*#__PURE__*/ createTextElement("abbr") as TextElementFactory<"abbr">;
export const cite = /*#__PURE__*/ createTextElement("cite") as TextElementFactory<"cite">;
export const dfn = /*#__PURE__*/ createTextElement("dfn") as TextElementFactory<"dfn">;
export const q = /*#__PURE__*/ createTextElement("q") as TextElementFactory<"q">;
export const time = /*#__PURE__*/ createTextElement("time") as TextElementFactory<"time">;
export const data = /*#__PURE__*/ createTextElement("data") as TextElementFactory<"data">;
export const bdi = /*#__PURE__*/ createTextElement("bdi") as TextElementFactory<"bdi">;
export const bdo = /*#__PURE__*/ createTextElement("bdo") as TextElementFactory<"bdo">;
export const ruby = /*#__PURE__*/ createTextElement("ruby") as TextElementFactory<"ruby">;
export const rp = /*#__PURE__*/ createTextElement("rp") as TextElementFactory<"rp">;
export const rt = /*#__PURE__*/ createTextElement("rt") as TextElementFactory<"rt">;

// Form-adjacent
export const label = /*#__PURE__*/ createTextElement("label") as TextElementFactory<"label">;
export const legend = /*#__PURE__*/ createTextElement(
  "legend",
) as TextElementFactory<"legend">;
export const output = /*#__PURE__*/ createTextElement(
  "output",
) as TextElementFactory<"output">;

// Table cells
export const caption = /*#__PURE__*/ createTextElement(
  "caption",
) as TextElementFactory<"caption">;
export const td = /*#__PURE__*/ createTextElement("td") as TextElementFactory<"td">;
export const th = /*#__PURE__*/ createTextElement("th") as TextElementFactory<"th">;

// List items
export const li = /*#__PURE__*/ createTextElement("li") as TextElementFactory<"li">;
export const dd = /*#__PURE__*/ createTextElement("dd") as TextElementFactory<"dd">;
export const dt = /*#__PURE__*/ createTextElement("dt") as TextElementFactory<"dt">;

// Title
export const title = /*#__PURE__*/ createTextElement("title") as TextElementFactory<"title">;

// -----------------------------------------------------------------------------
// Void elements (no children, props only)
// -----------------------------------------------------------------------------
export const input = /*#__PURE__*/ createVoidElement("input") as VoidElementFactory<"input">;
export const br = /*#__PURE__*/ createVoidElement("br") as VoidElementFactory<"br">;
export const hr = /*#__PURE__*/ createVoidElement("hr") as VoidElementFactory<"hr">;
export const meta = /*#__PURE__*/ createVoidElement("meta") as VoidElementFactory<"meta">;
export const link = /*#__PURE__*/ createVoidElement("link") as VoidElementFactory<"link">;
export const area = /*#__PURE__*/ createVoidElement("area") as VoidElementFactory<"area">;
export const base = /*#__PURE__*/ createVoidElement("base") as VoidElementFactory<"base">;
export const col = /*#__PURE__*/ createVoidElement("col") as VoidElementFactory<"col">;
export const embed = /*#__PURE__*/ createVoidElement("embed") as VoidElementFactory<"embed">;
export const source = /*#__PURE__*/ createVoidElement(
  "source",
) as VoidElementFactory<"source">;
export const track = /*#__PURE__*/ createVoidElement("track") as VoidElementFactory<"track">;
export const wbr = /*#__PURE__*/ createVoidElement("wbr") as VoidElementFactory<"wbr">;

// -----------------------------------------------------------------------------
// Container elements (no text shorthand, props + children only)
// -----------------------------------------------------------------------------
export const ul = /*#__PURE__*/ createElement("ul") as ElementFactory<"ul">;
export const ol = /*#__PURE__*/ createElement("ol") as ElementFactory<"ol">;
export const menu = /*#__PURE__*/ createElement("menu") as ElementFactory<"menu">;
export const table = /*#__PURE__*/ createElement("table") as ElementFactory<"table">;
export const tbody = /*#__PURE__*/ createElement("tbody") as ElementFactory<"tbody">;
export const thead = /*#__PURE__*/ createElement("thead") as ElementFactory<"thead">;
export const tfoot = /*#__PURE__*/ createElement("tfoot") as ElementFactory<"tfoot">;
export const tr = /*#__PURE__*/ createElement("tr") as ElementFactory<"tr">;
export const colgroup = /*#__PURE__*/ createElement("colgroup") as ElementFactory<"colgroup">;
export const form = /*#__PURE__*/ createElement("form") as ElementFactory<"form">;
export const fieldset = /*#__PURE__*/ createElement("fieldset") as ElementFactory<"fieldset">;
export const details = /*#__PURE__*/ createElement("details") as ElementFactory<"details">;
export const dialog = /*#__PURE__*/ createElement("dialog") as ElementFactory<"dialog">;
export const nav = /*#__PURE__*/ createElement("nav") as ElementFactory<"nav">;
export const figure = /*#__PURE__*/ createElement("figure") as ElementFactory<"figure">;
export const select = /*#__PURE__*/ createElement("select") as ElementFactory<"select">;
export const datalist = /*#__PURE__*/ createElement("datalist") as ElementFactory<"datalist">;
export const dl = /*#__PURE__*/ createElement("dl") as ElementFactory<"dl">;

// Media/embedded
export const audio = /*#__PURE__*/ createElement("audio") as ElementFactory<"audio">;
export const video = /*#__PURE__*/ createElement("video") as ElementFactory<"video">;
export const picture = /*#__PURE__*/ createElement("picture") as ElementFactory<"picture">;
export const iframe = /*#__PURE__*/ createElement("iframe") as ElementFactory<"iframe">;
export const object = /*#__PURE__*/ createElement("object") as ElementFactory<"object">;
export const canvas = /*#__PURE__*/ createElement("canvas") as ElementFactory<"canvas">;
export const map = /*#__PURE__*/ createElement("map") as ElementFactory<"map">;

// Document structure
export const body = /*#__PURE__*/ createElement("body") as ElementFactory<"body">;
export const head = /*#__PURE__*/ createElement("head") as ElementFactory<"head">;
export const html = /*#__PURE__*/ createElement("html") as ElementFactory<"html">;
export const hgroup = /*#__PURE__*/ createElement("hgroup") as ElementFactory<"hgroup">;

// Other container-like
export const template = /*#__PURE__*/ createElement("template") as ElementFactory<"template">;
export const slot = /*#__PURE__*/ createElement("slot") as ElementFactory<"slot">;
export const noscript = /*#__PURE__*/ createElement("noscript") as ElementFactory<"noscript">;
export const script = /*#__PURE__*/ createElement("script") as ElementFactory<"script">;
export const style = /*#__PURE__*/ createElement("style") as ElementFactory<"style">;
export const textarea = /*#__PURE__*/ createElement("textarea") as ElementFactory<"textarea">;
export const meter = /*#__PURE__*/ createElement("meter") as ElementFactory<"meter">;
export const progress = /*#__PURE__*/ createElement("progress") as ElementFactory<"progress">;
export const search = /*#__PURE__*/ createElement("search") as ElementFactory<"search">;
