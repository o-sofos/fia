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
  type NotASignal,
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
 * Supports static strings, numbers, or signals of them. For a signal of
 * something else, derive what people read: `$(() => (on.value ? "On" : "Off"))`.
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
 * A signal isn't one, though it can be called: pass it as the text, which goes first.
 *
 * @example
 * ```ts
 * div((el, onMount) => {
 *   p({ textContent: "Child element" });
 *   onMount(() => console.log("Mounted!"));
 * });
 * ```
 */
export type ChildrenCallback<E> = ((el: E, onMount: OnMountCallback) => void) & NotASignal;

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
        if (serverRendering) element.toggleAttribute("selected", Boolean(value));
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
import { createSelectElement } from "./SelectElementFactory";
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
/**
 * Creates `<a>`: a link. Takes the href first: `a("/about", "About")`, or `a({ href }, () => …)`.
 *
 * @example
 * ```ts
 * a("/about", "About")
 * ```
 *
 * @example
 * ```ts
 * a("/docs", "Docs", { target: "_blank", rel: "noopener" })
 * ```
 *
 * @example
 * ```ts
 * a({ href: "/home" }, () => { span("Home") })
 * ```
 */
export const a = /*#__PURE__*/ createAnchorElement() as AnchorElementFactory;
/**
 * Creates `<img>`: an image. Shorthand: `img(src, alt)`. `alt` is required in
 * every form: say what the image shows or does, or pass `""` for a purely
 * decorative image.
 *
 * @example
 * ```ts
 * img("/logo.png", "Company logo")
 * ```
 *
 * @example
 * ```ts
 * img("/divider.svg", "", { class: "divider" })
 * ```
 *
 * @example
 * ```ts
 * img({ src: "/hero.jpg", alt: "The team at work", class: "hero" })
 * ```
 */
export const img = /*#__PURE__*/ createImgElement() as ImgElementFactory;

// -----------------------------------------------------------------------------
// Interactive elements (text + handler shorthand)
// -----------------------------------------------------------------------------
/**
 * Creates `<button>`: a button. A function after the text is the click handler: `button("Save", () => save())`.
 *
 * @example
 * ```ts
 * button("Save", () => console.log("saved"))
 * ```
 *
 * @example
 * ```ts
 * button({ type: "submit", class: "primary" }, () => { span("Send") })
 * ```
 */
export const button = /*#__PURE__*/ createInteractiveElement(
  "button",
) as InteractiveElementFactory<"button">;
/**
 * Creates `<summary>`: the visible heading of a `<details>` disclosure. A function after the text is the click handler.
 *
 * @example
 * ```ts
 * details(() => { summary("More"); p("Hidden text") })
 * ```
 *
 * @example
 * ```ts
 * summary({ class: "toggle" }, () => { span("Details") })
 * ```
 */
export const summary = /*#__PURE__*/ createInteractiveElement(
  "summary",
) as InteractiveElementFactory<"summary">;
/**
 * Creates `<option>`: an option of a `<select>` or `<datalist>`.
 *
 * @example
 * ```ts
 * option("Red", { value: "red" })
 * ```
 *
 * @example
 * ```ts
 * option("Green", { value: "green", selected: true })
 * ```
 */
export const option = /*#__PURE__*/ createInteractiveElement(
  "option",
) as InteractiveElementFactory<"option">;
/**
 * Creates `<optgroup>`: a labelled group of options in a `<select>`.
 *
 * @example
 * ```ts
 * select({ ariaLabel: "Fruit" }, () => { optgroup({ label: "Fruit" }, () => { option("Apple", { value: "apple" }) }) })
 * ```
 *
 * @example
 * ```ts
 * optgroup({ label: "Vegetables", disabled: true }, () => { option("Leek", { value: "leek" }) })
 * ```
 */
export const optgroup = /*#__PURE__*/ createInteractiveElement(
  "optgroup",
) as InteractiveElementFactory<"optgroup">;

// -----------------------------------------------------------------------------
// Text-holding elements (text shorthand)
// -----------------------------------------------------------------------------
// Headings
/**
 * Creates `<h1>`: a level 1 heading. Requires text, children, or `textContent` (WCAG 2.4.6).
 *
 * @example
 * ```ts
 * h1("Text")
 * ```
 *
 * @example
 * ```ts
 * h1("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * h1({ class: "lead" }, () => { span("More") })
 * ```
 */
export const h1 = /*#__PURE__*/ createTextElement("h1") as HeadingElementFactory<"h1">;
/**
 * Creates `<h2>`: a level 2 heading. Requires text, children, or `textContent` (WCAG 2.4.6).
 *
 * @example
 * ```ts
 * h2("Text")
 * ```
 *
 * @example
 * ```ts
 * h2("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * h2({ class: "lead" }, () => { span("More") })
 * ```
 */
export const h2 = /*#__PURE__*/ createTextElement("h2") as HeadingElementFactory<"h2">;
/**
 * Creates `<h3>`: a level 3 heading. Requires text, children, or `textContent` (WCAG 2.4.6).
 *
 * @example
 * ```ts
 * h3("Text")
 * ```
 *
 * @example
 * ```ts
 * h3("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * h3({ class: "lead" }, () => { span("More") })
 * ```
 */
export const h3 = /*#__PURE__*/ createTextElement("h3") as HeadingElementFactory<"h3">;
/**
 * Creates `<h4>`: a level 4 heading. Requires text, children, or `textContent` (WCAG 2.4.6).
 *
 * @example
 * ```ts
 * h4("Text")
 * ```
 *
 * @example
 * ```ts
 * h4("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * h4({ class: "lead" }, () => { span("More") })
 * ```
 */
export const h4 = /*#__PURE__*/ createTextElement("h4") as HeadingElementFactory<"h4">;
/**
 * Creates `<h5>`: a level 5 heading. Requires text, children, or `textContent` (WCAG 2.4.6).
 *
 * @example
 * ```ts
 * h5("Text")
 * ```
 *
 * @example
 * ```ts
 * h5("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * h5({ class: "lead" }, () => { span("More") })
 * ```
 */
export const h5 = /*#__PURE__*/ createTextElement("h5") as HeadingElementFactory<"h5">;
/**
 * Creates `<h6>`: a level 6 heading. Requires text, children, or `textContent` (WCAG 2.4.6).
 *
 * @example
 * ```ts
 * h6("Text")
 * ```
 *
 * @example
 * ```ts
 * h6("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * h6({ class: "lead" }, () => { span("More") })
 * ```
 */
export const h6 = /*#__PURE__*/ createTextElement("h6") as HeadingElementFactory<"h6">;

// Block elements
/**
 * Creates `<p>`: a paragraph.
 *
 * @example
 * ```ts
 * p("Text")
 * ```
 *
 * @example
 * ```ts
 * p("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * p({ class: "lead" }, () => { span("More") })
 * ```
 */
export const p = /*#__PURE__*/ createTextElement("p") as TextElementFactory<"p">;
/**
 * Creates `<div>`: a generic block container.
 *
 * @example
 * ```ts
 * div("Text")
 * ```
 *
 * @example
 * ```ts
 * div("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * div({ class: "lead" }, () => { span("More") })
 * ```
 */
export const div = /*#__PURE__*/ createTextElement("div") as TextElementFactory<"div">;
/**
 * Creates `<article>`: a self-contained composition, such as a post or a card.
 *
 * @example
 * ```ts
 * article("Text")
 * ```
 *
 * @example
 * ```ts
 * article("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * article({ class: "lead" }, () => { span("More") })
 * ```
 */
export const article = /*#__PURE__*/ createTextElement(
  "article",
) as TextElementFactory<"article">;
/**
 * Creates `<section>`: a generic section of a document, usually with a heading.
 *
 * @example
 * ```ts
 * section("Text")
 * ```
 *
 * @example
 * ```ts
 * section("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * section({ class: "lead" }, () => { span("More") })
 * ```
 */
export const section = /*#__PURE__*/ createTextElement(
  "section",
) as TextElementFactory<"section">;
/**
 * Creates `<aside>`: content related to the main content, such as a sidebar.
 *
 * @example
 * ```ts
 * aside("Text")
 * ```
 *
 * @example
 * ```ts
 * aside("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * aside({ class: "lead" }, () => { span("More") })
 * ```
 */
export const aside = /*#__PURE__*/ createTextElement("aside") as TextElementFactory<"aside">;
/**
 * Creates `<header>`: introductory content or navigation for its section or the page.
 *
 * @example
 * ```ts
 * header("Text")
 * ```
 *
 * @example
 * ```ts
 * header("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * header({ class: "lead" }, () => { span("More") })
 * ```
 */
export const header = /*#__PURE__*/ createTextElement(
  "header",
) as TextElementFactory<"header">;
/**
 * Creates `<footer>`: a footer for its section or the page.
 *
 * @example
 * ```ts
 * footer("Text")
 * ```
 *
 * @example
 * ```ts
 * footer("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * footer({ class: "lead" }, () => { span("More") })
 * ```
 */
export const footer = /*#__PURE__*/ createTextElement(
  "footer",
) as TextElementFactory<"footer">;
/**
 * Creates `<main>`: the dominant content of the page.
 *
 * @example
 * ```ts
 * main("Text")
 * ```
 *
 * @example
 * ```ts
 * main("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * main({ class: "lead" }, () => { span("More") })
 * ```
 */
export const main = /*#__PURE__*/ createTextElement("main") as TextElementFactory<"main">;
/**
 * Creates `<blockquote>`: an extended quotation.
 *
 * @example
 * ```ts
 * blockquote("Text")
 * ```
 *
 * @example
 * ```ts
 * blockquote("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * blockquote({ class: "lead" }, () => { span("More") })
 * ```
 */
export const blockquote = /*#__PURE__*/ createTextElement(
  "blockquote",
) as TextElementFactory<"blockquote">;
/**
 * Creates `<figcaption>`: the caption of a `<figure>`.
 *
 * @example
 * ```ts
 * figure(() => { img("/chart.png", "Sales by quarter"); figcaption("Sales, 2026") })
 * ```
 *
 * @example
 * ```ts
 * figcaption({ class: "note" }, () => { span("Source: finance") })
 * ```
 */
export const figcaption = /*#__PURE__*/ createTextElement(
  "figcaption",
) as TextElementFactory<"figcaption">;
/**
 * Creates `<pre>`: preformatted text, shown as written.
 *
 * @example
 * ```ts
 * pre("Text")
 * ```
 *
 * @example
 * ```ts
 * pre("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * pre({ class: "lead" }, () => { span("More") })
 * ```
 */
export const pre = /*#__PURE__*/ createTextElement("pre") as TextElementFactory<"pre">;
/**
 * Creates `<address>`: contact information.
 *
 * @example
 * ```ts
 * address("Text")
 * ```
 *
 * @example
 * ```ts
 * address("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * address({ class: "lead" }, () => { span("More") })
 * ```
 */
export const address = /*#__PURE__*/ createTextElement(
  "address",
) as TextElementFactory<"address">;

// Inline elements
/**
 * Creates `<span>`: a generic inline container.
 *
 * @example
 * ```ts
 * span("Text")
 * ```
 *
 * @example
 * ```ts
 * span("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * span({ class: "lead" }, () => { span("More") })
 * ```
 */
export const span = /*#__PURE__*/ createTextElement("span") as TextElementFactory<"span">;
/**
 * Creates `<strong>`: strongly important text.
 *
 * @example
 * ```ts
 * strong("Text")
 * ```
 *
 * @example
 * ```ts
 * strong("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * strong({ class: "lead" }, () => { span("More") })
 * ```
 */
export const strong = /*#__PURE__*/ createTextElement(
  "strong",
) as TextElementFactory<"strong">;
/**
 * Creates `<em>`: stressed (emphasised) text.
 *
 * @example
 * ```ts
 * em("Text")
 * ```
 *
 * @example
 * ```ts
 * em("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * em({ class: "lead" }, () => { span("More") })
 * ```
 */
export const em = /*#__PURE__*/ createTextElement("em") as TextElementFactory<"em">;
/**
 * Creates `<small>`: side comments and small print.
 *
 * @example
 * ```ts
 * small("Text")
 * ```
 *
 * @example
 * ```ts
 * small("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * small({ class: "lead" }, () => { span("More") })
 * ```
 */
export const small = /*#__PURE__*/ createTextElement("small") as TextElementFactory<"small">;
/**
 * Creates `<mark>`: highlighted text.
 *
 * @example
 * ```ts
 * mark("Text")
 * ```
 *
 * @example
 * ```ts
 * mark("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * mark({ class: "lead" }, () => { span("More") })
 * ```
 */
export const mark = /*#__PURE__*/ createTextElement("mark") as TextElementFactory<"mark">;
/**
 * Creates `<code>`: a fragment of computer code.
 *
 * @example
 * ```ts
 * code("Text")
 * ```
 *
 * @example
 * ```ts
 * code("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * code({ class: "lead" }, () => { span("More") })
 * ```
 */
export const code = /*#__PURE__*/ createTextElement("code") as TextElementFactory<"code">;
/**
 * Creates `<samp>`: sample output from a program.
 *
 * @example
 * ```ts
 * samp("Text")
 * ```
 *
 * @example
 * ```ts
 * samp("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * samp({ class: "lead" }, () => { span("More") })
 * ```
 */
export const samp = /*#__PURE__*/ createTextElement("samp") as TextElementFactory<"samp">;
/**
 * Creates `<kbd>`: keyboard input.
 *
 * @example
 * ```ts
 * kbd("Text")
 * ```
 *
 * @example
 * ```ts
 * kbd("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * kbd({ class: "lead" }, () => { span("More") })
 * ```
 */
export const kbd = /*#__PURE__*/ createTextElement("kbd") as TextElementFactory<"kbd">;
/**
 * Creates `<var>`: a variable in a mathematical or programming context (`<var>`; `var` is a reserved word).
 *
 * @example
 * ```ts
 * var_("Text")
 * ```
 *
 * @example
 * ```ts
 * var_("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * var_({ class: "lead" }, () => { span("More") })
 * ```
 */
export const var_ = /*#__PURE__*/ createTextElement("var") as TextElementFactory<"var">; // var is reserved
/**
 * Creates `<i>`: text set off from its surroundings, such as a term or a phrase in another language.
 *
 * @example
 * ```ts
 * i("Text")
 * ```
 *
 * @example
 * ```ts
 * i("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * i({ class: "lead" }, () => { span("More") })
 * ```
 */
export const i = /*#__PURE__*/ createTextElement("i") as TextElementFactory<"i">;
/**
 * Creates `<b>`: text drawn to attention without extra importance.
 *
 * @example
 * ```ts
 * b("Text")
 * ```
 *
 * @example
 * ```ts
 * b("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * b({ class: "lead" }, () => { span("More") })
 * ```
 */
export const b = /*#__PURE__*/ createTextElement("b") as TextElementFactory<"b">;
/**
 * Creates `<u>`: text with a non-textual annotation, such as a spelling error.
 *
 * @example
 * ```ts
 * u("Text")
 * ```
 *
 * @example
 * ```ts
 * u("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * u({ class: "lead" }, () => { span("More") })
 * ```
 */
export const u = /*#__PURE__*/ createTextElement("u") as TextElementFactory<"u">;
/**
 * Creates `<s>`: text that is no longer accurate or relevant.
 *
 * @example
 * ```ts
 * s("Text")
 * ```
 *
 * @example
 * ```ts
 * s("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * s({ class: "lead" }, () => { span("More") })
 * ```
 */
export const s = /*#__PURE__*/ createTextElement("s") as TextElementFactory<"s">;
/**
 * Creates `<del>`: text removed from a document.
 *
 * @example
 * ```ts
 * del("Text")
 * ```
 *
 * @example
 * ```ts
 * del("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * del({ class: "lead" }, () => { span("More") })
 * ```
 */
export const del = /*#__PURE__*/ createTextElement("del") as TextElementFactory<"del">;
/**
 * Creates `<ins>`: text added to a document.
 *
 * @example
 * ```ts
 * ins("Text")
 * ```
 *
 * @example
 * ```ts
 * ins("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * ins({ class: "lead" }, () => { span("More") })
 * ```
 */
export const ins = /*#__PURE__*/ createTextElement("ins") as TextElementFactory<"ins">;
/**
 * Creates `<sub>`: subscript text.
 *
 * @example
 * ```ts
 * sub("Text")
 * ```
 *
 * @example
 * ```ts
 * sub("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * sub({ class: "lead" }, () => { span("More") })
 * ```
 */
export const sub = /*#__PURE__*/ createTextElement("sub") as TextElementFactory<"sub">;
/**
 * Creates `<sup>`: superscript text.
 *
 * @example
 * ```ts
 * sup("Text")
 * ```
 *
 * @example
 * ```ts
 * sup("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * sup({ class: "lead" }, () => { span("More") })
 * ```
 */
export const sup = /*#__PURE__*/ createTextElement("sup") as TextElementFactory<"sup">;
/**
 * Creates `<abbr>`: an abbreviation or acronym.
 *
 * @example
 * ```ts
 * abbr("HTML", { title: "HyperText Markup Language" })
 * ```
 *
 * @example
 * ```ts
 * abbr({ title: "Fia" }, () => { span("F") })
 * ```
 */
export const abbr = /*#__PURE__*/ createTextElement("abbr") as TextElementFactory<"abbr">;
/**
 * Creates `<cite>`: the title of a creative work.
 *
 * @example
 * ```ts
 * cite("Text")
 * ```
 *
 * @example
 * ```ts
 * cite("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * cite({ class: "lead" }, () => { span("More") })
 * ```
 */
export const cite = /*#__PURE__*/ createTextElement("cite") as TextElementFactory<"cite">;
/**
 * Creates `<dfn>`: the defining instance of a term.
 *
 * @example
 * ```ts
 * dfn("Text")
 * ```
 *
 * @example
 * ```ts
 * dfn("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * dfn({ class: "lead" }, () => { span("More") })
 * ```
 */
export const dfn = /*#__PURE__*/ createTextElement("dfn") as TextElementFactory<"dfn">;
/**
 * Creates `<q>`: a short inline quotation.
 *
 * @example
 * ```ts
 * q("Make it so", { cite: "https://example.com/quote" })
 * ```
 *
 * @example
 * ```ts
 * q({ class: "pull" }, () => { span("Make it so") })
 * ```
 */
export const q = /*#__PURE__*/ createTextElement("q") as TextElementFactory<"q">;
/**
 * Creates `<time>`: a time or date, with a machine-readable `datetime`.
 *
 * @example
 * ```ts
 * time("Dec 28", { dateTime: "2026-12-28" })
 * ```
 *
 * @example
 * ```ts
 * time({ dateTime: "2026-12-28" }, () => { span("Dec 28") })
 * ```
 */
export const time = /*#__PURE__*/ createTextElement("time") as TextElementFactory<"time">;
/**
 * Creates `<data>`: content with a machine-readable `value`.
 *
 * @example
 * ```ts
 * data("42", { value: "42" })
 * ```
 *
 * @example
 * ```ts
 * data({ value: "42" }, () => { span("42 items") })
 * ```
 */
export const data = /*#__PURE__*/ createTextElement("data") as TextElementFactory<"data">;
/**
 * Creates `<bdi>`: text isolated from its surroundings for bidirectional formatting.
 *
 * @example
 * ```ts
 * bdi("Text")
 * ```
 *
 * @example
 * ```ts
 * bdi("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * bdi({ class: "lead" }, () => { span("More") })
 * ```
 */
export const bdi = /*#__PURE__*/ createTextElement("bdi") as TextElementFactory<"bdi">;
/**
 * Creates `<bdo>`: text with an explicit direction (`dir`).
 *
 * @example
 * ```ts
 * bdo("Hello", { dir: "rtl" })
 * ```
 *
 * @example
 * ```ts
 * bdo({ dir: "ltr" }, () => { span("Hello") })
 * ```
 */
export const bdo = /*#__PURE__*/ createTextElement("bdo") as TextElementFactory<"bdo">;
/**
 * Creates `<ruby>`: a ruby annotation, for East Asian pronunciation guides.
 *
 * @example
 * ```ts
 * ruby(() => { span("漢"); rp("("); rt("kan"); rp(")") })
 * ```
 *
 * @example
 * ```ts
 * ruby({ class: "word" }, () => { span("字"); rt("ji") })
 * ```
 */
export const ruby = /*#__PURE__*/ createTextElement("ruby") as TextElementFactory<"ruby">;
/**
 * Creates `<rp>`: fallback parentheses for browsers without ruby support.
 *
 * @example
 * ```ts
 * rp("Text")
 * ```
 *
 * @example
 * ```ts
 * rp("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * rp({ class: "lead" }, () => { span("More") })
 * ```
 */
export const rp = /*#__PURE__*/ createTextElement("rp") as TextElementFactory<"rp">;
/**
 * Creates `<rt>`: the text of a ruby annotation.
 *
 * @example
 * ```ts
 * rt("Text")
 * ```
 *
 * @example
 * ```ts
 * rt("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * rt({ class: "lead" }, () => { span("More") })
 * ```
 */
export const rt = /*#__PURE__*/ createTextElement("rt") as TextElementFactory<"rt">;

// Form-adjacent
/**
 * Creates `<label>`: a caption for a form control.
 *
 * @example
 * ```ts
 * div(() => { label("Email", { for: "email" }); input({ id: "email", type: "email", autocomplete: "email" }) })
 * ```
 *
 * @example
 * ```ts
 * div(() => { label({ for: "email" }, () => { span("Email") }); input({ id: "email", type: "email", autocomplete: "email" }) })
 * ```
 */
export const label = /*#__PURE__*/ createTextElement("label") as TextElementFactory<"label">;
/**
 * Creates `<legend>`: the caption of a `<fieldset>`.
 *
 * @example
 * ```ts
 * fieldset(() => { legend("Contact details") })
 * ```
 *
 * @example
 * ```ts
 * legend({ class: "title" }, () => { span("Contact") })
 * ```
 */
export const legend = /*#__PURE__*/ createTextElement(
  "legend",
) as TextElementFactory<"legend">;
/**
 * Creates `<output>`: the result of a calculation or user action.
 *
 * @example
 * ```ts
 * output("42", { name: "total" })
 * ```
 *
 * @example
 * ```ts
 * output({ name: "total" }, () => { span("42") })
 * ```
 */
export const output = /*#__PURE__*/ createTextElement(
  "output",
) as TextElementFactory<"output">;

// Table cells
/**
 * Creates `<caption>`: the title of a table.
 *
 * @example
 * ```ts
 * table(() => { caption("Ages 2026") })
 * ```
 *
 * @example
 * ```ts
 * caption({ class: "title" }, () => { span("Ages") })
 * ```
 */
export const caption = /*#__PURE__*/ createTextElement(
  "caption",
) as TextElementFactory<"caption">;
/**
 * Creates `<td>`: a table data cell.
 *
 * @example
 * ```ts
 * tr(() => { td("Ada"); td("36") })
 * ```
 *
 * @example
 * ```ts
 * tr(() => { td("Grace", { colSpan: 2 }) })
 * ```
 */
export const td = /*#__PURE__*/ createTextElement("td") as TextElementFactory<"td">;
/**
 * Creates `<th>`: a table header cell.
 *
 * @example
 * ```ts
 * tr(() => { th("Name", { scope: "col" }) })
 * ```
 *
 * @example
 * ```ts
 * th({ scope: "row" }, () => { span("Ada") })
 * ```
 */
export const th = /*#__PURE__*/ createTextElement("th") as TextElementFactory<"th">;

// List items
/**
 * Creates `<li>`: a list item.
 *
 * @example
 * ```ts
 * ul(() => { li("One"); li("Two") })
 * ```
 *
 * @example
 * ```ts
 * ol(() => { li({ class: "done" }, () => { span("Two") }) })
 * ```
 */
export const li = /*#__PURE__*/ createTextElement("li") as TextElementFactory<"li">;
/**
 * Creates `<dd>`: the description of a term in a `<dl>`.
 *
 * @example
 * ```ts
 * dl(() => { dt("Name"); dd("Ada Lovelace") })
 * ```
 *
 * @example
 * ```ts
 * dl(() => { dt("Born"); dd({ class: "value" }, () => { span("1815") }) })
 * ```
 */
export const dd = /*#__PURE__*/ createTextElement("dd") as TextElementFactory<"dd">;
/**
 * Creates `<dt>`: a term in a description list (`<dl>`).
 *
 * @example
 * ```ts
 * dl(() => { dt("Name"); dd("Ada Lovelace") })
 * ```
 *
 * @example
 * ```ts
 * dl(() => { dt({ class: "key" }, () => { span("Born") }); dd("1815") })
 * ```
 */
export const dt = /*#__PURE__*/ createTextElement("dt") as TextElementFactory<"dt">;

// Title
/**
 * Creates `<title>`: the document title shown in the tab. Text-only and requires text content (WCAG 2.4.2).
 *
 * @example
 * ```ts
 * head(() => { title("Docs | Fia") })
 * ```
 *
 * @example
 * ```ts
 * head(() => { title("Docs | Fia", { id: "page-title" }) })
 * ```
 */
export const title = /*#__PURE__*/ createTextElement("title") as TitleElementFactory;

// -----------------------------------------------------------------------------
// Void elements (no children, props only)
// -----------------------------------------------------------------------------
/**
 * Creates `<input>`: a form input. Its props are typed by `type`, so a literal `type` is required.
 *
 * @example
 * ```ts
 * input({ type: "checkbox", checked: true, "aria-label": "Accept terms" })
 * ```
 *
 * @example
 * ```ts
 * input({ type: "email", autocomplete: "email", placeholder: "you@example.com", "aria-label": "Email" })
 * ```
 */
export const input = /*#__PURE__*/ createVoidElement("input") as VoidElementFactory<"input">;
/**
 * Creates `<br>`: a line break.
 *
 * @example
 * ```ts
 * p(() => { span("Line one"); br(); span("Line two") })
 * ```
 *
 * @example
 * ```ts
 * br({ class: "spacer" })
 * ```
 */
export const br = /*#__PURE__*/ createVoidElement("br") as VoidElementFactory<"br">;
/**
 * Creates `<hr>`: a thematic break between paragraphs.
 *
 * @example
 * ```ts
 * hr()
 * ```
 *
 * @example
 * ```ts
 * hr({ class: "divider" })
 * ```
 */
export const hr = /*#__PURE__*/ createVoidElement("hr") as VoidElementFactory<"hr">;
/**
 * Creates `<meta>`: document metadata, narrowed by `charset`, `name`, `httpEquiv`, `property`, or `itemProp`.
 *
 * @example
 * ```ts
 * head(() => { title("Docs | Fia"); meta({ charset: "utf-8" }) })
 * ```
 *
 * @example
 * ```ts
 * head(() => { title("Docs | Fia"); meta({ name: "description", content: "A small Fia app" }) })
 * ```
 */
export const meta = /*#__PURE__*/ createVoidElement("meta") as MetaElementFactory;
/**
 * Creates `<link>`: a link to an external resource, narrowed by `rel`.
 *
 * @example
 * ```ts
 * head(() => { title("Docs | Fia"); link({ rel: "stylesheet", href: "/app.css" }) })
 * ```
 *
 * @example
 * ```ts
 * head(() => { title("Docs | Fia"); link({ rel: "icon", href: "/favicon.svg", type: "image/svg+xml" }) })
 * ```
 */
export const link = /*#__PURE__*/ createVoidElement("link") as LinkElementFactory;
/**
 * Creates `<area>`: a clickable area inside an image map.
 *
 * @example
 * ```ts
 * map({ name: "campus" }, () => { area({ shape: "rect", coords: "0,0,50,50", href: "/library", alt: "Library" }) })
 * ```
 *
 * @example
 * ```ts
 * map({ name: "gym" }, () => { area({ shape: "circle", coords: "25,25,10", href: "/gym", alt: "Gym" }) })
 * ```
 */
export const area = /*#__PURE__*/ createVoidElement("area") as VoidElementFactory<"area">;
/**
 * Creates `<base>`: the base URL and/or default target for relative URLs. Shorthand: `base(href)`.
 *
 * @example
 * ```ts
 * head(() => { title("Docs | Fia"); base({ href: "/docs/" }) })
 * ```
 *
 * @example
 * ```ts
 * head(() => { title("Docs | Fia"); base({ href: "/", target: "_self" }) })
 * ```
 */
export const base = /*#__PURE__*/ createBaseElement() as BaseElementFactory;
/**
 * Creates `<col>`: a column within a `<colgroup>`.
 *
 * @example
 * ```ts
 * colgroup(() => { col({ span: 2 }) })
 * ```
 *
 * @example
 * ```ts
 * colgroup(() => { col({ class: "name" }); col({ class: "score" }) })
 * ```
 */
export const col = /*#__PURE__*/ createVoidElement("col") as VoidElementFactory<"col">;
/**
 * Creates `<embed>`: external content embedded at this point.
 *
 * @example
 * ```ts
 * embed({ src: "/report.pdf", type: "application/pdf", title: "Annual report (PDF)" })
 * ```
 *
 * @example
 * ```ts
 * embed({ src: "/chart.svg", type: "image/svg+xml", title: "Sales per month", class: "chart" })
 * ```
 */
export const embed = /*#__PURE__*/ createVoidElement("embed") as VoidElementFactory<"embed">;
/**
 * Creates `<source>`: a media or image source for `<video>`, `<audio>` or `<picture>`.
 *
 * @example
 * ```ts
 * video(() => { source({ src: "/clip.mp4", type: "video/mp4" }); track({ kind: "captions", src: "/en.vtt", srclang: "en", label: "English" }) })
 * ```
 *
 * @example
 * ```ts
 * picture(() => { source({ srcset: "/hero.webp", type: "image/webp" }); img("/hero.jpg", "Hero photo") })
 * ```
 */
export const source = /*#__PURE__*/ createVoidElement(
  "source",
) as VoidElementFactory<"source">;
/**
 * Creates `<track>`: a timed text track, such as subtitles, for `<video>` or `<audio>`.
 *
 * @example
 * ```ts
 * video(() => { track({ kind: "captions", src: "/en.vtt", srclang: "en", label: "English" }) })
 * ```
 *
 * @example
 * ```ts
 * track({ kind: "subtitles", src: "/fr.vtt", srclang: "fr" })
 * ```
 */
export const track = /*#__PURE__*/ createVoidElement("track") as VoidElementFactory<"track">;
/**
 * Creates `<wbr>`: a line break opportunity.
 *
 * @example
 * ```ts
 * p(() => { span("super"); wbr(); span("cali") })
 * ```
 *
 * @example
 * ```ts
 * wbr()
 * ```
 */
export const wbr = /*#__PURE__*/ createVoidElement("wbr") as VoidElementFactory<"wbr">;

// -----------------------------------------------------------------------------
// Container elements (no text shorthand, props + children only)
// -----------------------------------------------------------------------------
/**
 * Creates `<ul>`: an unordered list.
 *
 * @example
 * ```ts
 * ul(() => { li("One"); li("Two") })
 * ```
 *
 * @example
 * ```ts
 * ul({ class: "list" }, () => { li("Ada") })
 * ```
 */
export const ul = /*#__PURE__*/ createElement("ul") as ElementFactory<"ul">;
/**
 * Creates `<ol>`: an ordered list.
 *
 * @example
 * ```ts
 * ol(() => { li("First"); li("Second") })
 * ```
 *
 * @example
 * ```ts
 * ol({ start: 3 }, () => { li("Third") })
 * ```
 */
export const ol = /*#__PURE__*/ createElement("ol") as ElementFactory<"ol">;
/**
 * Creates `<menu>`: a list of commands, semantically an unordered list.
 *
 * @example
 * ```ts
 * menu(() => { li(() => { button("Open", () => console.log("open")) }) })
 * ```
 *
 * @example
 * ```ts
 * menu({ class: "toolbar" }, () => { li("Save") })
 * ```
 */
export const menu = /*#__PURE__*/ createElement("menu") as ElementFactory<"menu">;
/**
 * Creates `<table>`: a table.
 *
 * @example
 * ```ts
 * table(() => { thead(() => { tr(() => { th("Name", { scope: "col" }); th("Age", { scope: "col" }) }) }); tbody(() => { tr(() => { td("Ada"); td("36") }) }) })
 * ```
 *
 * @example
 * ```ts
 * table({ class: "data" }, () => { caption("Ages"); thead(() => { tr(() => { th("Name", { scope: "col" }); th("Age", { scope: "col" }) }) }); tbody(() => { tr(() => { td("Grace") }) }) })
 * ```
 */
export const table = /*#__PURE__*/ createElement("table") as ElementFactory<"table">;
/**
 * Creates `<tbody>`: the body rows of a table.
 *
 * @example
 * ```ts
 * table(() => { thead(() => { tr(() => { th("Name", { scope: "col" }); th("Age", { scope: "col" }) }) }); tbody(() => { tr(() => { td("Ada"); td("36") }) }) })
 * ```
 *
 * @example
 * ```ts
 * tbody({ class: "rows" }, () => { tr(() => { td("Grace") }) })
 * ```
 */
export const tbody = /*#__PURE__*/ createElement("tbody") as ElementFactory<"tbody">;
/**
 * Creates `<thead>`: the header rows of a table.
 *
 * @example
 * ```ts
 * table(() => { thead(() => { tr(() => { th("Name", { scope: "col" }) }) }) })
 * ```
 *
 * @example
 * ```ts
 * thead({ class: "head" }, () => { tr(() => { th("Score", { scope: "col" }) }) })
 * ```
 */
export const thead = /*#__PURE__*/ createElement("thead") as ElementFactory<"thead">;
/**
 * Creates `<tfoot>`: the footer rows of a table.
 *
 * @example
 * ```ts
 * table(() => { thead(() => { tr(() => { th("Name", { scope: "col" }); th("Age", { scope: "col" }) }) }); tfoot(() => { tr(() => { td("Total: 2") }) }) })
 * ```
 *
 * @example
 * ```ts
 * tfoot({ class: "summary" }, () => { tr(() => { td("Total") }) })
 * ```
 */
export const tfoot = /*#__PURE__*/ createElement("tfoot") as ElementFactory<"tfoot">;
/**
 * Creates `<tr>`: a table row.
 *
 * @example
 * ```ts
 * tr(() => { td("Ada"); td("36") })
 * ```
 *
 * @example
 * ```ts
 * tr({ class: "row" }, () => { th("Ada", { scope: "row" }) })
 * ```
 */
export const tr = /*#__PURE__*/ createElement("tr") as ElementFactory<"tr">;
/**
 * Creates `<colgroup>`: a group of table columns. Children are disallowed when `span` is set.
 *
 * @example
 * ```ts
 * colgroup({ span: 2 })
 * ```
 *
 * @example
 * ```ts
 * colgroup(() => { col({ class: "name" }) })
 * ```
 */
export const colgroup = /*#__PURE__*/ createElement("colgroup") as ColgroupElementFactory;
/**
 * Creates `<form>`: a form.
 *
 * @example
 * ```ts
 * form({ action: "/search" }, () => { input({ type: "search", "aria-label": "Search" }); button("Go") })
 * ```
 *
 * @example
 * ```ts
 * form({ class: "signup", method: "post" }, () => { input({ type: "email", autocomplete: "email", "aria-label": "Email" }); button("Subscribe") })
 * ```
 */
export const form = /*#__PURE__*/ createElement("form") as ElementFactory<"form">;
/**
 * Creates `<fieldset>`: a group of form controls.
 *
 * @example
 * ```ts
 * fieldset(() => { legend("Contact"); input({ type: "tel", autocomplete: "tel", "aria-label": "Phone" }) })
 * ```
 *
 * @example
 * ```ts
 * fieldset({ disabled: true }, () => { legend("Locked") })
 * ```
 */
export const fieldset = /*#__PURE__*/ createElement("fieldset") as ElementFactory<"fieldset">;
/**
 * Creates `<details>`: a disclosure widget that opens to show its content.
 *
 * @example
 * ```ts
 * details({ open: true }, () => { summary("More"); p("Hidden text") })
 * ```
 *
 * @example
 * ```ts
 * details(() => { summary("Notes"); p("Some notes") })
 * ```
 */
export const details = /*#__PURE__*/ createElement("details") as ElementFactory<"details">;
/**
 * Creates `<dialog>`: a dialog box or modal.
 *
 * @example
 * ```ts
 * dialog({ open: true, ariaLabel: "Saved" }, () => { p("Saved") })
 * ```
 *
 * @example
 * ```ts
 * dialog({ ariaLabel: "Confirm" }, () => { h2("Confirm"); button("OK", () => console.log("ok")) })
 * ```
 */
export const dialog = /*#__PURE__*/ createElement("dialog") as ElementFactory<"dialog">;
/**
 * Creates `<nav>`: a section of navigation links.
 *
 * @example
 * ```ts
 * nav({ "aria-label": "Main" }, () => { ul(() => { li(() => { a("/home", "Home") }) }) })
 * ```
 *
 * @example
 * ```ts
 * nav(() => { a("/docs", "Docs") })
 * ```
 */
export const nav = /*#__PURE__*/ createElement("nav") as ElementFactory<"nav">;
/**
 * Creates `<figure>`: self-contained content, such as an illustration, with an optional caption.
 *
 * @example
 * ```ts
 * figure(() => { img("/chart.png", "Sales by quarter"); figcaption("Sales, 2026") })
 * ```
 *
 * @example
 * ```ts
 * figure({ class: "card" }, () => { img("/cat.jpg", "A cat asleep on a chair") })
 * ```
 */
export const figure = /*#__PURE__*/ createElement("figure") as ElementFactory<"figure">;
/**
 * Creates `<select>`: a drop-down or list box of options. `value` picks the
 * option with that value, also when the options are rendered later; when none
 * has it, the select shows nothing.
 *
 * @example
 * ```ts
 * const size = $(Mut("m"));
 * select({ ariaLabel: "Size", value: size, onchange: (e) => (size.value = e.currentTarget.value) }, () => {
 *   for (const s of ["s", "m", "l"]) option(s, { value: s });
 * });
 * ```
 *
 * @example
 * ```ts
 * select({ name: "colour", "aria-label": "Colour" }, () => { option("Red", { value: "red" }); option("Blue", { value: "blue" }) })
 * ```
 *
 * @example
 * ```ts
 * select({ "aria-label": "Size" }, () => { optgroup({ label: "Sizes" }, () => { option("Small", { value: "s" }) }) })
 * ```
 */
export const select = /*#__PURE__*/ createSelectElement() as ElementFactory<"select">;
/**
 * Creates `<datalist>`: predefined options for an `<input>`.
 *
 * @example
 * ```ts
 * datalist({ id: "fruits" }, () => { option("Apple", { value: "apple" }) })
 * ```
 *
 * @example
 * ```ts
 * div(() => { input({ list: "fruits", "aria-label": "Fruit" }); datalist({ id: "fruits" }, () => { option("Apple", { value: "apple" }) }) })
 * ```
 */
export const datalist = /*#__PURE__*/ createElement("datalist") as ElementFactory<"datalist">;
/**
 * Creates `<dl>`: a description list of terms and descriptions.
 *
 * @example
 * ```ts
 * dl(() => { dt("Name"); dd("Ada Lovelace") })
 * ```
 *
 * @example
 * ```ts
 * dl({ class: "meta" }, () => { dt("Born"); dd("1815") })
 * ```
 */
export const dl = /*#__PURE__*/ createElement("dl") as ElementFactory<"dl">;

// Media/embedded
/**
 * Creates `<audio>`: an audio player.
 *
 * @example
 * ```ts
 * audio({ controls: true }, () => { source({ src: "/clip.mp3", type: "audio/mpeg" }) });
 * a("/clip.txt", "Transcript");
 * ```
 *
 * @example
 * ```ts
 * audio({ src: "/clip.mp3", controls: true, preload: "none" });
 * a("/clip.txt", "Transcript");
 * ```
 */
export const audio = /*#__PURE__*/ createElement("audio") as ElementFactory<"audio">;
/**
 * Creates `<video>`: a video player.
 *
 * @example
 * ```ts
 * video({ controls: true, width: 320 }, () => { source({ src: "/clip.mp4", type: "video/mp4" }); track({ kind: "captions", src: "/en.vtt", srclang: "en", label: "English" }) })
 * ```
 *
 * @example
 * ```ts
 * video({ src: "/talk.mp4", controls: true, preload: "none" }, () => { track({ kind: "captions", src: "/talk.en.vtt", srclang: "en" }) })
 * ```
 */
export const video = /*#__PURE__*/ createElement("video") as ElementFactory<"video">;
/**
 * Creates `<picture>`: an image with alternative sources for different displays.
 *
 * @example
 * ```ts
 * picture(() => { source({ srcset: "/hero.webp", type: "image/webp" }); img("/hero.jpg", "Hero photo") })
 * ```
 *
 * @example
 * ```ts
 * picture({ class: "logo" }, () => { img("/logo.png", "Company logo") })
 * ```
 */
export const picture = /*#__PURE__*/ createElement("picture") as ElementFactory<"picture">;
/**
 * Creates `<iframe>`: a nested browsing context.
 *
 * @example
 * ```ts
 * iframe({ src: "https://example.com", title: "Example site" })
 * ```
 *
 * @example
 * ```ts
 * iframe({ src: "/map.html", title: "Map", loading: "lazy" })
 * ```
 */
export const iframe = /*#__PURE__*/ createElement("iframe") as IframeElementFactory;
/**
 * Creates `<object>`: an external resource, such as a plugin.
 *
 * @example
 * ```ts
 * object({ data: "/report.pdf", type: "application/pdf" }, () => { p("Your browser can't show the PDF") })
 * ```
 *
 * @example
 * ```ts
 * object({ data: "/chart.svg", type: "image/svg+xml", title: "Chart" })
 * ```
 */
export const object = /*#__PURE__*/ createElement("object") as ElementFactory<"object">;
/**
 * Creates `<canvas>`: a canvas for scripted 2D or WebGL drawing.
 *
 * @example
 * ```ts
 * canvas({ width: 300, height: 150, "aria-label": "Sales chart" })
 * ```
 *
 * @example
 * ```ts
 * canvas({ width: 300, height: 150 }, () => { p("Sales chart") })
 * ```
 */
export const canvas = /*#__PURE__*/ createElement("canvas") as ElementFactory<"canvas">;
/**
 * Creates `<map>`: an image map with clickable areas.
 *
 * @example
 * ```ts
 * map({ name: "campus" }, () => { area({ shape: "rect", coords: "0,0,50,50", href: "/library", alt: "Library" }) })
 * ```
 *
 * @example
 * ```ts
 * map({ name: "gym" }, () => { area({ shape: "circle", coords: "25,25,10", href: "/gym", alt: "Gym" }) })
 * ```
 */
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
 * body(() => { main(() => { h1("Hello") }) })
 * ```
 *
 * @example
 * ```ts
 * body({ class: "app" }, () => { main(() => { h1("Welcome"); p("To Fia") }) })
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
 * head(() => { title("Docs | Fia"); meta({ charset: "utf-8" }) })
 * ```
 *
 * @example
 * ```ts
 * head({ id: "meta" }, () => { title("Docs | Fia"); link({ rel: "icon", href: "/favicon.svg" }) })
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
 * html({ lang: "en" }, () => { head(() => { title("Docs | Fia") }); body(() => { main(() => { h1("Hello") }) }) })
 * ```
 *
 * @example
 * ```ts
 * html({ lang: "en", dir: "ltr" }, () => { body(() => { main(() => { h1("Hi") }) }) })
 * ```
 */
export const html = /*#__PURE__*/ createHtmlElement() as HtmlElementFactory;
/**
 * Creates `<hgroup>`: a heading grouped with subtitles or taglines.
 *
 * @example
 * ```ts
 * hgroup(() => { h1("Title"); p("Subtitle") })
 * ```
 *
 * @example
 * ```ts
 * hgroup({ class: "heading" }, () => { h2("Section"); p("Summary") })
 * ```
 */
export const hgroup = /*#__PURE__*/ createElement("hgroup") as ElementFactory<"hgroup">;

// Other container-like
/**
 * Creates `<template>`: inert markup rendered into `element.content`. Shadow-root props require `shadowRootMode`.
 *
 * @example
 * ```ts
 * template({ id: "row" }, () => { tr(() => { td("Ada") }) })
 * ```
 *
 * @example
 * ```ts
 * template(() => { li("Item") })
 * ```
 */
export const template = /*#__PURE__*/ createTemplateElement() as TemplateElementFactory;
/**
 * Creates `<slot>`: a placeholder in a shadow tree.
 *
 * @example
 * ```ts
 * slot({ name: "title" }, () => { span("Untitled") })
 * ```
 *
 * @example
 * ```ts
 * slot()
 * ```
 */
export const slot = /*#__PURE__*/ createElement("slot") as ElementFactory<"slot">;
/**
 * Creates `<noscript>`: content shown when scripting is off (accepts text shorthand or children).
 *
 * @example
 * ```ts
 * noscript("Text")
 * ```
 *
 * @example
 * ```ts
 * noscript("Text", { class: "lead" })
 * ```
 *
 * @example
 * ```ts
 * noscript({ class: "lead" }, () => { span("More") })
 * ```
 */
export const noscript = /*#__PURE__*/ createTextElement("noscript") as TextElementFactory<"noscript">;
/**
 * Creates `<script>`: external or inline script, import map, speculation rules, or JSON-LD data block.
 *
 * @example
 * ```ts
 * script({ src: "/app.js", type: "module" })
 * ```
 *
 * @example
 * ```ts
 * script("console.log('ready')")
 * ```
 */
export const script = /*#__PURE__*/ createScriptElement() as ScriptElementFactory;
/**
 * Creates `<style>`: a stylesheet from CSS text, a reactive string signal, or a typed rule object.
 *
 * @example
 * ```ts
 * style(".card { padding: 1rem }")
 * ```
 *
 * @example
 * ```ts
 * style(".hidden { display: none }", { media: "print" })
 * ```
 */
export const style = /*#__PURE__*/ createStyleElement() as StyleElementFactory;
/**
 * Creates `<textarea>`: a multi-line text input (text/props only, no child elements).
 *
 * @example
 * ```ts
 * textarea({ name: "bio", rows: 4, "aria-label": "Bio" })
 * ```
 *
 * @example
 * ```ts
 * textarea("Draft", { name: "notes", "aria-label": "Notes" })
 * ```
 */
export const textarea = /*#__PURE__*/ createTextElement("textarea") as TextareaElementFactory;
/**
 * Creates `<meter>`: a scalar value within a known range.
 *
 * @example
 * ```ts
 * meter({ value: 0.6, min: 0, max: 1, "aria-label": "Disk used" })
 * ```
 *
 * @example
 * ```ts
 * meter({ value: 3, min: 0, max: 5, low: 2, high: 4, optimum: 5, "aria-label": "Rating" })
 * ```
 */
export const meter = /*#__PURE__*/ createElement("meter") as ElementFactory<"meter">;
/**
 * Creates `<progress>`: the progress of a task.
 *
 * @example
 * ```ts
 * progress({ value: 70, max: 100, "aria-label": "Upload" })
 * ```
 *
 * @example
 * ```ts
 * progress({ "aria-label": "Loading" })
 * ```
 */
export const progress = /*#__PURE__*/ createElement("progress") as ElementFactory<"progress">;
/**
 * Creates `<search>`: a container for search or filtering controls.
 *
 * @example
 * ```ts
 * search(() => { input({ type: "search", "aria-label": "Search docs" }); button("Search") })
 * ```
 *
 * @example
 * ```ts
 * search({ class: "site-search" }, () => { input({ type: "search", "aria-label": "Search" }) })
 * ```
 */
export const search = /*#__PURE__*/ createElement("search") as ElementFactory<"search">;
