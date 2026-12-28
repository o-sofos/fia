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
  effect,
  type Signal,
  type MaybeSignal,
  type Bindable,
  isSignal,
} from "../reactivity/reactivity";
import { registerEventHandler } from "../events/events";
import { hydration, serverRendering } from "../context/context";
import type { Discriminants, ElementProps, HeadProps, ImageProps, LinkProps, ByVariant, IsOffered, OfferedProps, OwnAttributes, TypedEvent } from "../attributes/html-attributes";
import type { AriaCheck, Reject, UnlockedAria } from "../attributes/aria-props";
import type { OnlyValid } from "../attributes/elements/common";
import type { AnchorRelToken, FormRelToken } from "../attributes/elements/enums";
import type { TokenList } from "../attributes/elements/head";
import type { GrammarCheck } from "../attributes/grammar";
import type { ReactiveCSSProperties } from "../css/css-types";
import type { IsValidStyleValue } from "../css/grammar";
import type { CheckMediaQuery } from "../css/media-query";
import type { AriaRoleRequirements } from "../a11y/aria";

export { type MaybeSignal, type Bindable, isSignal };
export type { ElementProps, HeadProps, ImageProps, LinkProps, ByVariant, TypedEvent };

/**
 * Helper to make Omit distributive over unions.
 * This ensures that keys unique to specific union members (like 'capture' on file input)
 * are preserved, and discriminated unions stay discriminated.
 */
export type DistributiveOmit<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, K>
  : never;

/**
 * What a props literal is inferred from, and so what an editor offers: only
 * what is valid with nothing else written. {@link ContextualValidateProps} adds
 * what the written props unlock, and rejects what doesn't belong.
 *
 * `style` stays loose so that `const P` preserves its literals:
 * `ElementProps<K>` would widen `{ borderRadius: "1rem" }`.
 * @internal
 */
export type LooseElementProps<K extends keyof HTMLElementTagNameMap> = OfferedProps<K>;

/**
 * Every prop an element takes in some variant: the target
 * {@link ContextualValidateProps} checks against.
 * @internal
 */
export type DeclaredProps<K extends keyof HTMLElementTagNameMap> = "style" extends keyof ElementProps<K>
  ? DistributiveOmit<ElementProps<K>, "style"> & {
    style?: string | ReactiveCSSProperties | Signal<string | null | undefined>;
  }
  : ElementProps<K>;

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
export type ContextualValidateProps<P, Target, K = never> = IsOffered<P> extends true
  ? AlwaysNeeded<K> & AnyProp
  : ValidateKeys<P, Target, K extends keyof Discriminants ? Exclude<keyof P, Discriminants[K]> : keyof P>
    & Reject<P, Exclude<keyof P, keyof Target | `data-${string}`>>
    & ([P] extends [infer Written] ? Requirements<K, Written, Target> : unknown);

/**
 * What the props already written ask for or rule out.
 *
 * P gets here through an `infer`, which has no constraint. With P itself, the
 * compiler works all of this out for P's constraint too, at every call: for
 * each variant of an input against each of the others.
 */
type Requirements<K, P, Target> = PassedOn<P> extends true
  ? unknown
  : AriaRoleRequirements<K, P> & RelRequirements<K, P> & MediaRequirements<K, P> & GrammarCheck<K, P> & AriaCheck<K, P, Target> & UnlockedAria<K, P, Target> & VariantCheck<K, P, VariantsOf<K, Target>>;

/**
 * `Keys` is a parameter of its own so that this doesn't distribute over a union
 * P: with one member per group of roles, that is a thousand types per call.
 */
type ValidateKeys<P, Target, Keys extends PropertyKey> = {
  [Key in Keys]?: Key extends keyof Target
  ? Key extends "style"
    ? ValidateStyle<P[Key & keyof P], Target[Key]>
    : Target[Key]
  : unknown;
};

/** Whether P is props passed on as a whole (`div(props)`): all are optional, so there is no literal to check. */
type PassedOn<P> = [keyof P] extends [never] ? false : [{}] extends [P] ? true : false;

/**
 * What an element needs whatever its props are. With `{}`, or with a computed
 * in the props, P is first its constraint: see `IsOffered`.
 */
type AlwaysNeeded<K> =
  K extends "html" ? { lang: string | Signal<string> }
  : K extends "iframe" ? { [N in "title" | "aria-label" | "aria-labelledby" | "ariaLabel" | "ariaLabelledBy"]: { [X in N]: string | Signal<string> } }["title" | "aria-label" | "aria-labelledby" | "ariaLabel" | "ariaLabelledBy"]
  : unknown;

/** Accepts every prop, and offers none. */
type AnyProp = { [name: string]: unknown } | object;

type Plain<V> = V extends Signal<infer U> ? U : V;

/**
 * The members of a padded union that P's discriminants allow. Several when a
 * value is one of several: `type: $(() => shown.value ? "text" : "password")`.
 */
type Fitting<P, Target, D extends PropertyKey> = Target extends unknown
  ? false extends { [X in D & keyof Target]: {} extends Pick<P, X & keyof P>
      ? ({} extends Pick<Target, X> ? true : false)
      : [Plain<P[X & keyof P]> & Plain<Target[X]>] extends [never] ? false : true }[D & keyof Target] ? never : Target
  : never;

/** A variant's own props, without what every element of its kind takes, its discriminants and its other variants' `never`s. */
type VariantProps<T, D extends PropertyKey> = T extends unknown
  ? { [X in keyof T as X extends `on${string}` | `aria${string}` | `data-${string}` | "role" | "style" | D ? never
      : [Exclude<T[X], undefined>] extends [never] ? never : X]: T[X] }
  : never;

/** The variants themselves, without the hundreds of props all share. The factories in `<head>` pass their own. */
type VariantsOf<K, Target> = K extends "area" | "button" | "form" | "input" ? OwnAttributes<K> : Target;

type RequiredKeys<P> = { [X in keyof P]-?: {} extends Pick<P, X> ? never : X }[keyof P];

/**
 * What a variant is told by, as an error to show when no variant fits: `rel`
 * is missing or isn't one of these, or `name` and `property` are both there.
 */
type Telling<P, T, D extends PropertyKey> = T extends unknown
  ? { [X in keyof T & D as [Exclude<T[X], undefined>] extends [never] ? never : X]: T[X] }
    & Reject<P, { [X in keyof T & D]: [Exclude<T[X], undefined>] extends [never] ? X : never }[keyof T & D] & RequiredKeys<P>>
  : never;

type AnyKey<T> = T extends unknown ? keyof T : never;

/**
 * Adds the props of the variant that P's discriminants pick, required ones
 * included, and rejects the props of another (`maxLength` on a checkbox). Of
 * several variants, only the props they share are safe; a preloaded image is
 * the exception, whose two variants (`href` or `imageSrcset`) have one `rel`.
 */
type VariantCheck<K, P, Target> = K extends keyof Discriminants
  ? P extends unknown
    ? [Fitting<P, Target, Discriminants[K]>] extends [infer Fits]
      ? [Fits] extends [never]
        ? Telling<P, Target, Discriminants[K]>
        : VariantProps<Fits, Discriminants[K]> & Reject<P, Exclude<keyof P & keyof Target, K extends "link" ? AnyKey<OnlyValid<Fits>> : keyof OnlyValid<Fits>>>
      : unknown
    : never
  : unknown;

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
 * Checks every word of a literal `rel` on `<a>`, `<area>` and `<form>`: a
 * misspelled `noopener` or `nofollow` does nothing, silently. A `string` whose
 * text is known only at run time passes. (`<link>` is a union over `rel`.)
 *
 * Beside the mapped type above, not in it: one more condition there costs
 * handlers written next to a `style` their event types.
 */
type RelRequirements<K, P> = [K] extends [never]
  ? unknown
  : [K] extends ["a" | "area" | "form"]
  ? P extends { rel: infer R }
    ? { rel: Bindable<RelList<Exclude<R extends Signal<infer U> ? U : R, null | undefined>, K extends "form" ? FormRelToken : AnchorRelToken>> }
    : unknown
  : unknown;
/** `""` is an empty list, as in `rel: external ? "noopener" : ""`. */
type RelList<S, Token extends string> = S extends "" ? "" : TokenList<S, Token, " ">;

/**
 * Checks a literal `media` on `<link>`, `<meta>`, `<source>` and `<style>`: a
 * browser never applies a query it can't read, and doesn't say so. Text known
 * only at run time passes. Beside the mapped type for the same reason as `rel`.
 */
type MediaRequirements<K, P> = [K] extends [never]
  ? unknown
  : [K] extends ["link" | "meta" | "source" | "style"]
  ? P extends { media: infer M }
    ? { media: Bindable<CheckMediaQuery<Exclude<M extends Signal<infer U> ? U : M, null | undefined>>> }
    : unknown
  : unknown;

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
 * Check if value is text content: a string, a number, or any signal. A
 * signal is always text (it can't be props or children), whatever it holds
 * right now, so a `Signal<string | undefined>` doesn't change meaning when
 * its value does.
 * @internal Used by the element factories; exported for them, not part of the public API.
 */
export function isTextContent(value: unknown): value is TextContent {
  return typeof value === "string" || typeof value === "number" || isSignal(value);
}

/**
 * The deprecated children-after-text shape on interactive elements: a
 * function taking `(el, onMount)`. Any other function after text is the
 * click handler. Removed before 1.0.
 * @internal Used by the element factories; exported for them, not part of the public API.
 */
export function isDeprecatedChildren(value: unknown): boolean {
  return typeof value === "function" && !isSignal(value) && value.length >= 2;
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
/**
 * Used by the element factories; exported for them, not part of the public API.
 * @internal
 */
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
  imageSizes: "imagesizes",
  imageSrcset: "imagesrcset",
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
  shadowRootCustomElementRegistry: "shadowrootcustomelementregistry",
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

/**
 * Used by the element factories; exported for them, not part of the public API.
 * @internal
 */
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
        const text = String(value ?? "");
        // The server's HTML shows the value; hydrating keeps what the user typed
        if (serverRendering && "defaultValue" in element) (element as HTMLInputElement | HTMLTextAreaElement).defaultValue = text;
        if (hydration !== undefined && hydration.keep(element, "value")) break;
        (
          element as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
        ).value = text;
      }
      break;
    case "checked":
      if ("checked" in element) {
        if (serverRendering) (element as HTMLInputElement).defaultChecked = Boolean(value);
        if (hydration !== undefined && hydration.keep(element, "checked")) break;
        (element as HTMLInputElement).checked = Boolean(value);
      }
      break;
    case "selected":
      if ("selected" in element) {
        if (serverRendering) (element as HTMLOptionElement).defaultSelected = Boolean(value);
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
      setTextContent(element, String(value ?? ""));
      break;
    case "innerText": {
      const text = String(value ?? "");
      if (hydration === undefined || !hydration.text(element, text)) element.innerText = text;
      break;
    }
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

/**
 * Used by the element factories; exported for them, not part of the public API.
 * @internal
 */
export function assignProp(
  element: HTMLElement,
  key: string,
  value: unknown,
): void {
  if (hydration !== undefined) {
    hydration.attr(element, key === "className" || key === "classList" ? "class" : attributeName(key));
  }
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

/**
 * Used by the element factories; exported for them, not part of the public API.
 * @internal
 */
export function applyProps(
  element: HTMLElement,
  props: object,
): void {
  for (const key in props) {
    const value = (props as Record<string, unknown>)[key];
    if (value === null || value === undefined) continue;

    // Most props are static strings: they skip the handler and signal checks
    if (typeof value !== "function") {
      assignProp(element, key, value);
    } else if (key.length > 2 && key.charCodeAt(0) === 111 && key.charCodeAt(1) === 110) {
      const eventName = key.slice(2).toLowerCase();
      // Use event delegation for better performance
      registerEventHandler(element, eventName, value as EventListener);
    } else if (isSignal(value)) {
      if (key === "textContent") {
        effect(() => setTextContent(element, String(value.value ?? "")));
      } else if (key === "class" || key === "className") {
        bindClass(element, value);
      } else {
        effect(() => assignProp(element, key, value.value));
      }
    } else {
      assignProp(element, key, value);
    }
  }
}

/** Bind a reactive signal to an element's `class`, skipping redundant initial empty writes. */
function bindClass(element: HTMLElement, value: Signal<unknown>): void {
  let prev = "";
  let first = true;
  effect(() => {
    const raw = value.value;
    if (first && hydration !== undefined) {
      first = false;
      hydration.attr(element, "class");
      prev = element.className;
    }
    if (raw === null || raw === undefined || raw === false) {
      if (prev !== "" || element.hasAttribute("class")) {
        prev = "";
        element.removeAttribute("class");
      }
      return;
    }
    if (typeof raw === "object") {
      applyClass(element, raw);
      prev = element.className;
      return;
    }
    const next = raw ? String(raw) : "";
    if (next !== prev) {
      prev = next;
      if (next === "") element.removeAttribute("class");
      else element.className = next;
    }
  });
}

/**
 * Used by the element factories; exported for them, not part of the public API.
 * @internal
 */
export function applyClass(element: HTMLElement, value: unknown): void {
  if (value === null || value === undefined || value === false) {
    element.removeAttribute("class");
  } else if (typeof value === "string") {
    if (value !== "" || element.hasAttribute("class")) element.className = value;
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
      effect(updateClasses);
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
import { createElement, type ColgroupElementFactory, type ElementFactory, type IframeElementFactory } from "./ElementFactory";
import {
  createTextElement,
  type HeadingElementFactory,
  type TextareaElementFactory,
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
import {
  createBodyElement,
  createHeadElement,
  createHtmlElement,
  type DocumentElementFactory,
  type HtmlElementFactory,
} from "./DocumentElementFactory";
import {
  createBaseElement,
  createScriptElement,
  createStyleElement,
  createTemplateElement,
  type BaseElementFactory,
  type LinkElementFactory,
  type MetaElementFactory,
  type ScriptElementFactory,
  type StyleElementFactory,
  type StyleSheetInput,
  type TemplateElementFactory,
  type TitleElementFactory,
} from "./HeadElementFactory";
import type {
  ImportMap,
  JsonLd,
  JsonValue,
  SpeculationDocumentRule,
  SpeculationListRule,
  SpeculationPredicate,
  SpeculationRule,
  SpeculationRules,
  SpeculationUrlPattern,
} from "../attributes/elements/head";

// Re-export types for external use
export type {
  ElementFactory,
  ColgroupElementFactory,
  VoidElementFactory,
  TextElementFactory,
  HeadingElementFactory,
  TextareaElementFactory,
  InteractiveElementFactory,
  AnchorElementFactory,
  ImgElementFactory,
  DocumentElementFactory,
  HtmlElementFactory,
  IframeElementFactory,
  TitleElementFactory,
  BaseElementFactory,
  LinkElementFactory,
  MetaElementFactory,
  StyleElementFactory,
  ScriptElementFactory,
  TemplateElementFactory,
  StyleSheetInput,
  ImportMap,
  JsonLd,
  JsonValue,
  SpeculationDocumentRule,
  SpeculationListRule,
  SpeculationPredicate,
  SpeculationRule,
  SpeculationRules,
  SpeculationUrlPattern,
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
 * Type guard for color objects.
 * @internal Used by element factories; not part of the public API.
 */
export function isColorObject(value: unknown): value is CSSColorObject {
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

/**
 * Convert a camelCase (or vendor-prefixed) CSS property name to kebab-case.
 * Custom properties (`--*`) pass through untouched.
 * @internal Used by element factories; not part of the public API.
 */
export function cssPropertyToKebab(property: string): string {
  if (property.startsWith("--")) return property;
  const kebab = property.replace(/([A-Z])/g, "-$1").toLowerCase();
  return /^(webkit|moz|ms|o)[A-Z]/.test(property) ? `-${kebab}` : kebab;
}

/**
 * Convert a style value (number, color object, string) to its serialized CSS text.
 * @internal Used by element factories; not part of the public API.
 */
export function transformStyleValue(property: string, value: unknown): string {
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
    style.setProperty(cssPropertyToKebab(property), value);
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

/**
 * Used by the element factories; exported for them, not part of the public API.
 * @internal
 */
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
      effect(() => {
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
 * Updates an element's text content, mutating an existing sole Text child in
 * place (`nodeValue`) instead of destroying and recreating the Text node.
 */
function setTextContent(element: HTMLElement, text: string): void {
  // Hydrating: the server's text is already there
  if (hydration !== undefined && hydration.text(element, text)) return;
  const first = element.firstChild;
  if (first !== null && first === element.lastChild && first.nodeType === 3) {
    first.nodeValue = text;
  } else {
    element.textContent = text;
  }
}

/**
 * Applies text content to an element, with reactive support.
 * @internal Used by the element factories; exported for them, not part of the public API.
 */
export function applyTextContent(
  element: HTMLElement,
  text: TextContent,
): void {
  if (isSignal(text)) {
    effect(() => setTextContent(element, String(text.value)));
  } else {
    setTextContent(element, String(text));
  }
}

// =============================================================================
// HELPER: TYPE GUARDS
// =============================================================================

/**
 * Used by the element factories; exported for them, not part of the public API.
 * @internal
 */
export function isProps(
  value: unknown,
): value is object {
  return (
    typeof value === "object" &&
    value !== null &&
    !isSignal(value) &&
    !Array.isArray(value)
  );
}

/**
 * Used by the element factories; exported for them, not part of the public API.
 * @internal
 */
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
/** Creates `<a>`: a link. Takes the href first: `a("/about", "About")`, or `a({ href }, () => …)`. */
export const a = /*#__PURE__*/ createAnchorElement() as AnchorElementFactory;
/**
 * Creates `<img>`: an image. Shorthand: `img(src, alt)`. `alt` is required in
 * every form: say what the image shows or does, or pass `""` for a purely
 * decorative image.
 */
export const img = /*#__PURE__*/ createImgElement() as ImgElementFactory;

// -----------------------------------------------------------------------------
// Interactive elements (text + handler shorthand)
// -----------------------------------------------------------------------------
/** Creates `<button>`: a button. A function after the text is the click handler: `button("Save", () => save())`. */
export const button = /*#__PURE__*/ createInteractiveElement(
  "button",
) as InteractiveElementFactory<"button">;
/** Creates `<summary>`: the visible heading of a `<details>` disclosure. A function after the text is the click handler. */
export const summary = /*#__PURE__*/ createInteractiveElement(
  "summary",
) as InteractiveElementFactory<"summary">;
/** Creates `<option>`: an option of a `<select>` or `<datalist>`. */
export const option = /*#__PURE__*/ createInteractiveElement(
  "option",
) as InteractiveElementFactory<"option">;
/** Creates `<optgroup>`: a labelled group of options in a `<select>`. */
export const optgroup = /*#__PURE__*/ createInteractiveElement(
  "optgroup",
) as InteractiveElementFactory<"optgroup">;

// -----------------------------------------------------------------------------
// Text-holding elements (text shorthand)
// -----------------------------------------------------------------------------
// Headings
/** Creates `<h1>`: a level 1 heading. Requires text, children, or `textContent` (WCAG 2.4.6). */
export const h1 = /*#__PURE__*/ createTextElement("h1") as HeadingElementFactory<"h1">;
/** Creates `<h2>`: a level 2 heading. Requires text, children, or `textContent` (WCAG 2.4.6). */
export const h2 = /*#__PURE__*/ createTextElement("h2") as HeadingElementFactory<"h2">;
/** Creates `<h3>`: a level 3 heading. Requires text, children, or `textContent` (WCAG 2.4.6). */
export const h3 = /*#__PURE__*/ createTextElement("h3") as HeadingElementFactory<"h3">;
/** Creates `<h4>`: a level 4 heading. Requires text, children, or `textContent` (WCAG 2.4.6). */
export const h4 = /*#__PURE__*/ createTextElement("h4") as HeadingElementFactory<"h4">;
/** Creates `<h5>`: a level 5 heading. Requires text, children, or `textContent` (WCAG 2.4.6). */
export const h5 = /*#__PURE__*/ createTextElement("h5") as HeadingElementFactory<"h5">;
/** Creates `<h6>`: a level 6 heading. Requires text, children, or `textContent` (WCAG 2.4.6). */
export const h6 = /*#__PURE__*/ createTextElement("h6") as HeadingElementFactory<"h6">;

// Block elements
/** Creates `<p>`: a paragraph. */
export const p = /*#__PURE__*/ createTextElement("p") as TextElementFactory<"p">;
/** Creates `<div>`: a generic block container. */
export const div = /*#__PURE__*/ createTextElement("div") as TextElementFactory<"div">;
/** Creates `<article>`: a self-contained composition, such as a post or a card. */
export const article = /*#__PURE__*/ createTextElement(
  "article",
) as TextElementFactory<"article">;
/** Creates `<section>`: a generic section of a document, usually with a heading. */
export const section = /*#__PURE__*/ createTextElement(
  "section",
) as TextElementFactory<"section">;
/** Creates `<aside>`: content related to the main content, such as a sidebar. */
export const aside = /*#__PURE__*/ createTextElement("aside") as TextElementFactory<"aside">;
/** Creates `<header>`: introductory content or navigation for its section or the page. */
export const header = /*#__PURE__*/ createTextElement(
  "header",
) as TextElementFactory<"header">;
/** Creates `<footer>`: a footer for its section or the page. */
export const footer = /*#__PURE__*/ createTextElement(
  "footer",
) as TextElementFactory<"footer">;
/** Creates `<main>`: the dominant content of the page. */
export const main = /*#__PURE__*/ createTextElement("main") as TextElementFactory<"main">;
/** Creates `<blockquote>`: an extended quotation. */
export const blockquote = /*#__PURE__*/ createTextElement(
  "blockquote",
) as TextElementFactory<"blockquote">;
/** Creates `<figcaption>`: the caption of a `<figure>`. */
export const figcaption = /*#__PURE__*/ createTextElement(
  "figcaption",
) as TextElementFactory<"figcaption">;
/** Creates `<pre>`: preformatted text, shown as written. */
export const pre = /*#__PURE__*/ createTextElement("pre") as TextElementFactory<"pre">;
/** Creates `<address>`: contact information. */
export const address = /*#__PURE__*/ createTextElement(
  "address",
) as TextElementFactory<"address">;

// Inline elements
/** Creates `<span>`: a generic inline container. */
export const span = /*#__PURE__*/ createTextElement("span") as TextElementFactory<"span">;
/** Creates `<strong>`: strongly important text. */
export const strong = /*#__PURE__*/ createTextElement(
  "strong",
) as TextElementFactory<"strong">;
/** Creates `<em>`: stressed (emphasised) text. */
export const em = /*#__PURE__*/ createTextElement("em") as TextElementFactory<"em">;
/** Creates `<small>`: side comments and small print. */
export const small = /*#__PURE__*/ createTextElement("small") as TextElementFactory<"small">;
/** Creates `<mark>`: highlighted text. */
export const mark = /*#__PURE__*/ createTextElement("mark") as TextElementFactory<"mark">;
/** Creates `<code>`: a fragment of computer code. */
export const code = /*#__PURE__*/ createTextElement("code") as TextElementFactory<"code">;
/** Creates `<samp>`: sample output from a program. */
export const samp = /*#__PURE__*/ createTextElement("samp") as TextElementFactory<"samp">;
/** Creates `<kbd>`: keyboard input. */
export const kbd = /*#__PURE__*/ createTextElement("kbd") as TextElementFactory<"kbd">;
/** Creates `<var>`: a variable in a mathematical or programming context (`<var>`; `var` is a reserved word). */
export const var_ = /*#__PURE__*/ createTextElement("var") as TextElementFactory<"var">; // var is reserved
/** Creates `<i>`: text set off from its surroundings, such as a term or a phrase in another language. */
export const i = /*#__PURE__*/ createTextElement("i") as TextElementFactory<"i">;
/** Creates `<b>`: text drawn to attention without extra importance. */
export const b = /*#__PURE__*/ createTextElement("b") as TextElementFactory<"b">;
/** Creates `<u>`: text with a non-textual annotation, such as a spelling error. */
export const u = /*#__PURE__*/ createTextElement("u") as TextElementFactory<"u">;
/** Creates `<s>`: text that is no longer accurate or relevant. */
export const s = /*#__PURE__*/ createTextElement("s") as TextElementFactory<"s">;
/** Creates `<del>`: text removed from a document. */
export const del = /*#__PURE__*/ createTextElement("del") as TextElementFactory<"del">;
/** Creates `<ins>`: text added to a document. */
export const ins = /*#__PURE__*/ createTextElement("ins") as TextElementFactory<"ins">;
/** Creates `<sub>`: subscript text. */
export const sub = /*#__PURE__*/ createTextElement("sub") as TextElementFactory<"sub">;
/** Creates `<sup>`: superscript text. */
export const sup = /*#__PURE__*/ createTextElement("sup") as TextElementFactory<"sup">;
/** Creates `<abbr>`: an abbreviation or acronym. */
export const abbr = /*#__PURE__*/ createTextElement("abbr") as TextElementFactory<"abbr">;
/** Creates `<cite>`: the title of a creative work. */
export const cite = /*#__PURE__*/ createTextElement("cite") as TextElementFactory<"cite">;
/** Creates `<dfn>`: the defining instance of a term. */
export const dfn = /*#__PURE__*/ createTextElement("dfn") as TextElementFactory<"dfn">;
/** Creates `<q>`: a short inline quotation. */
export const q = /*#__PURE__*/ createTextElement("q") as TextElementFactory<"q">;
/** Creates `<time>`: a time or date, with a machine-readable `datetime`. */
export const time = /*#__PURE__*/ createTextElement("time") as TextElementFactory<"time">;
/** Creates `<data>`: content with a machine-readable `value`. */
export const data = /*#__PURE__*/ createTextElement("data") as TextElementFactory<"data">;
/** Creates `<bdi>`: text isolated from its surroundings for bidirectional formatting. */
export const bdi = /*#__PURE__*/ createTextElement("bdi") as TextElementFactory<"bdi">;
/** Creates `<bdo>`: text with an explicit direction (`dir`). */
export const bdo = /*#__PURE__*/ createTextElement("bdo") as TextElementFactory<"bdo">;
/** Creates `<ruby>`: a ruby annotation, for East Asian pronunciation guides. */
export const ruby = /*#__PURE__*/ createTextElement("ruby") as TextElementFactory<"ruby">;
/** Creates `<rp>`: fallback parentheses for browsers without ruby support. */
export const rp = /*#__PURE__*/ createTextElement("rp") as TextElementFactory<"rp">;
/** Creates `<rt>`: the text of a ruby annotation. */
export const rt = /*#__PURE__*/ createTextElement("rt") as TextElementFactory<"rt">;

// Form-adjacent
/** Creates `<label>`: a caption for a form control. */
export const label = /*#__PURE__*/ createTextElement("label") as TextElementFactory<"label">;
/** Creates `<legend>`: the caption of a `<fieldset>`. */
export const legend = /*#__PURE__*/ createTextElement(
  "legend",
) as TextElementFactory<"legend">;
/** Creates `<output>`: the result of a calculation or user action. */
export const output = /*#__PURE__*/ createTextElement(
  "output",
) as TextElementFactory<"output">;

// Table cells
/** Creates `<caption>`: the title of a table. */
export const caption = /*#__PURE__*/ createTextElement(
  "caption",
) as TextElementFactory<"caption">;
/** Creates `<td>`: a table data cell. */
export const td = /*#__PURE__*/ createTextElement("td") as TextElementFactory<"td">;
/** Creates `<th>`: a table header cell. */
export const th = /*#__PURE__*/ createTextElement("th") as TextElementFactory<"th">;

// List items
/** Creates `<li>`: a list item. */
export const li = /*#__PURE__*/ createTextElement("li") as TextElementFactory<"li">;
/** Creates `<dd>`: the description of a term in a `<dl>`. */
export const dd = /*#__PURE__*/ createTextElement("dd") as TextElementFactory<"dd">;
/** Creates `<dt>`: a term in a description list (`<dl>`). */
export const dt = /*#__PURE__*/ createTextElement("dt") as TextElementFactory<"dt">;

// Title
/** Creates `<title>`: the document title shown in the tab. Text-only and requires text content (WCAG 2.4.2). */
export const title = /*#__PURE__*/ createTextElement("title") as TitleElementFactory;

// -----------------------------------------------------------------------------
// Void elements (no children, props only)
// -----------------------------------------------------------------------------
/** Creates `<input>`: a form input. Its props are typed by `type`, so a literal `type` is required. */
export const input = /*#__PURE__*/ createVoidElement("input") as VoidElementFactory<"input">;
/** Creates `<br>`: a line break. */
export const br = /*#__PURE__*/ createVoidElement("br") as VoidElementFactory<"br">;
/** Creates `<hr>`: a thematic break between paragraphs. */
export const hr = /*#__PURE__*/ createVoidElement("hr") as VoidElementFactory<"hr">;
/** Creates `<meta>`: document metadata, narrowed by `charset`, `name`, `httpEquiv`, `property`, or `itemProp`. */
export const meta = /*#__PURE__*/ createVoidElement("meta") as MetaElementFactory;
/** Creates `<link>`: a link to an external resource, narrowed by `rel`. */
export const link = /*#__PURE__*/ createVoidElement("link") as LinkElementFactory;
/** Creates `<area>`: a clickable area inside an image map. */
export const area = /*#__PURE__*/ createVoidElement("area") as VoidElementFactory<"area">;
/** Creates `<base>`: the base URL and/or default target for relative URLs. Shorthand: `base(href)`. */
export const base = /*#__PURE__*/ createBaseElement() as BaseElementFactory;
/** Creates `<col>`: a column within a `<colgroup>`. */
export const col = /*#__PURE__*/ createVoidElement("col") as VoidElementFactory<"col">;
/** Creates `<embed>`: external content embedded at this point. */
export const embed = /*#__PURE__*/ createVoidElement("embed") as VoidElementFactory<"embed">;
/** Creates `<source>`: a media or image source for `<video>`, `<audio>` or `<picture>`. */
export const source = /*#__PURE__*/ createVoidElement(
  "source",
) as VoidElementFactory<"source">;
/** Creates `<track>`: a timed text track, such as subtitles, for `<video>` or `<audio>`. */
export const track = /*#__PURE__*/ createVoidElement("track") as VoidElementFactory<"track">;
/** Creates `<wbr>`: a line break opportunity. */
export const wbr = /*#__PURE__*/ createVoidElement("wbr") as VoidElementFactory<"wbr">;

// -----------------------------------------------------------------------------
// Container elements (no text shorthand, props + children only)
// -----------------------------------------------------------------------------
/** Creates `<ul>`: an unordered list. */
export const ul = /*#__PURE__*/ createElement("ul") as ElementFactory<"ul">;
/** Creates `<ol>`: an ordered list. */
export const ol = /*#__PURE__*/ createElement("ol") as ElementFactory<"ol">;
/** Creates `<menu>`: a list of commands, semantically an unordered list. */
export const menu = /*#__PURE__*/ createElement("menu") as ElementFactory<"menu">;
/** Creates `<table>`: a table. */
export const table = /*#__PURE__*/ createElement("table") as ElementFactory<"table">;
/** Creates `<tbody>`: the body rows of a table. */
export const tbody = /*#__PURE__*/ createElement("tbody") as ElementFactory<"tbody">;
/** Creates `<thead>`: the header rows of a table. */
export const thead = /*#__PURE__*/ createElement("thead") as ElementFactory<"thead">;
/** Creates `<tfoot>`: the footer rows of a table. */
export const tfoot = /*#__PURE__*/ createElement("tfoot") as ElementFactory<"tfoot">;
/** Creates `<tr>`: a table row. */
export const tr = /*#__PURE__*/ createElement("tr") as ElementFactory<"tr">;
/** Creates `<colgroup>`: a group of table columns. Children are disallowed when `span` is set. */
export const colgroup = /*#__PURE__*/ createElement("colgroup") as ColgroupElementFactory;
/** Creates `<form>`: a form. */
export const form = /*#__PURE__*/ createElement("form") as ElementFactory<"form">;
/** Creates `<fieldset>`: a group of form controls. */
export const fieldset = /*#__PURE__*/ createElement("fieldset") as ElementFactory<"fieldset">;
/** Creates `<details>`: a disclosure widget that opens to show its content. */
export const details = /*#__PURE__*/ createElement("details") as ElementFactory<"details">;
/** Creates `<dialog>`: a dialog box or modal. */
export const dialog = /*#__PURE__*/ createElement("dialog") as ElementFactory<"dialog">;
/** Creates `<nav>`: a section of navigation links. */
export const nav = /*#__PURE__*/ createElement("nav") as ElementFactory<"nav">;
/** Creates `<figure>`: self-contained content, such as an illustration, with an optional caption. */
export const figure = /*#__PURE__*/ createElement("figure") as ElementFactory<"figure">;
/** Creates `<select>`: a drop-down or list box of options. */
export const select = /*#__PURE__*/ createElement("select") as ElementFactory<"select">;
/** Creates `<datalist>`: predefined options for an `<input>`. */
export const datalist = /*#__PURE__*/ createElement("datalist") as ElementFactory<"datalist">;
/** Creates `<dl>`: a description list of terms and descriptions. */
export const dl = /*#__PURE__*/ createElement("dl") as ElementFactory<"dl">;

// Media/embedded
/** Creates `<audio>`: an audio player. */
export const audio = /*#__PURE__*/ createElement("audio") as ElementFactory<"audio">;
/** Creates `<video>`: a video player. */
export const video = /*#__PURE__*/ createElement("video") as ElementFactory<"video">;
/** Creates `<picture>`: an image with alternative sources for different displays. */
export const picture = /*#__PURE__*/ createElement("picture") as ElementFactory<"picture">;
/** Creates `<iframe>`: a nested browsing context. */
export const iframe = /*#__PURE__*/ createElement("iframe") as IframeElementFactory;
/** Creates `<object>`: an external resource, such as a plugin. */
export const object = /*#__PURE__*/ createElement("object") as ElementFactory<"object">;
/** Creates `<canvas>`: a canvas for scripted 2D or WebGL drawing. */
export const canvas = /*#__PURE__*/ createElement("canvas") as ElementFactory<"canvas">;
/** Creates `<map>`: an image map with clickable areas. */
export const map = /*#__PURE__*/ createElement("map") as ElementFactory<"map">;

// Document structure
/**
 * Renders the page's `<body>`. At the top level of a program (no parent
 * element, or inside a top-level `html()`) it renders into `document.body`: it replaces what's there (a
 * prerendered page, or the previous `body()` call under hot reload) and
 * returns `document.body`, with props applied to it. Inside a parent it
 * creates a new `<body>` element, like any element function.
 *
 * @example
 * ```ts
 * body({ class: "app" }, () => {
 *   h1("Hello");
 *   p("No index.html needed.");
 * });
 * ```
 */
export const body = /*#__PURE__*/ createBodyElement() as DocumentElementFactory<"body">;
/**
 * Renders into the page's `<head>`. At the top level of a program (or inside a
 * top-level `html()`) it renders
 * into `document.head` and returns it: a new `<title>`, `<base>`, `<meta>`
 * (per `name`, `property`, `http-equiv`, `itemprop` or `charset`) or `<link>`
 * (per `rel` and `href`) replaces the matching tag already in the page, and
 * the previous top-level `head()` call's tags are removed. Inside a parent it
 * creates a new `<head>` element.
 *
 * @example
 * ```ts
 * const unread = $(Mut(0));
 * head(() => {
 *   title($(() => `Inbox (${unread.value})`));
 *   meta({ name: "description", content: "Your messages" });
 * });
 * ```
 */
export const head = /*#__PURE__*/ createHeadElement() as DocumentElementFactory<"head">;
/**
 * The page's `<html>`. At the top level of a program it applies its props
 * (`lang`, `dir`, `class`, ...) to `document.documentElement` and runs the
 * children with it as the parent, so `head()` and `body()` inside render into
 * the page's own; it returns `document.documentElement`. Inside a parent it
 * creates a new `<html>` element (a whole document in a server render).
 *
 * @example
 * ```ts
 * html({ lang: "en" }, () => {
 *   head(() => title("My app"));
 *   body(() => h1("Hello"));
 * });
 * ```
 */
export const html = /*#__PURE__*/ createHtmlElement() as HtmlElementFactory;
/** Creates `<hgroup>`: a heading grouped with subtitles or taglines. */
export const hgroup = /*#__PURE__*/ createElement("hgroup") as ElementFactory<"hgroup">;

// Other container-like
/** Creates `<template>`: inert markup rendered into `element.content`. Shadow-root props require `shadowRootMode`. */
export const template = /*#__PURE__*/ createTemplateElement() as TemplateElementFactory;
/** Creates `<slot>`: a placeholder in a shadow tree. */
export const slot = /*#__PURE__*/ createElement("slot") as ElementFactory<"slot">;
/** Creates `<noscript>`: content shown when scripting is off (accepts text shorthand or children). */
export const noscript = /*#__PURE__*/ createTextElement("noscript") as TextElementFactory<"noscript">;
/** Creates `<script>`: external or inline script, import map, speculation rules, or JSON-LD data block. */
export const script = /*#__PURE__*/ createScriptElement() as ScriptElementFactory;
/** Creates `<style>`: a stylesheet from CSS text, a reactive string signal, or a typed rule object. */
export const style = /*#__PURE__*/ createStyleElement() as StyleElementFactory;
/** Creates `<textarea>`: a multi-line text input (text/props only, no child elements). */
export const textarea = /*#__PURE__*/ createTextElement("textarea") as TextareaElementFactory;
/** Creates `<meter>`: a scalar value within a known range. */
export const meter = /*#__PURE__*/ createElement("meter") as ElementFactory<"meter">;
/** Creates `<progress>`: the progress of a task. */
export const progress = /*#__PURE__*/ createElement("progress") as ElementFactory<"progress">;
/** Creates `<search>`: a container for search or filtering controls. */
export const search = /*#__PURE__*/ createElement("search") as ElementFactory<"search">;
