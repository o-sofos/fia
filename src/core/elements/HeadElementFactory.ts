/**
 * Narrowed factories for all HTML `<head>` metadata elements:
 * `title`, `base`, `link`, `meta`, `style`, `script`, `noscript`, and `template`.
 *
 * All interface names end with `ElementFactory` so `fia-analyzer` and the docs
 * API extractor classify them identically to standard element factories.
 */

import { getCurrentExecutionContext, hydration, HTML_NS } from "../context/context";
import type { Bindable, Signal } from "../reactivity/reactivity";
import type {
  BaseHrefAttrs,
  BaseTargetAttrs,
  ImportMap,
  JsonLd,
  JsonValue,
  LinkAlternateAttrs,
  LinkAlternateStylesheetAttrs,
  LinkCanonicalAttrs,
  LinkExpectAttrs,
  LinkHyperlinkAttrs,
  LinkPrerenderAttrs,
  LinkIconAttrs,
  LinkMaskIconAttrs,
  LinkModulepreloadAttrs,
  LinkOriginHintAttrs,
  LinkOtherAttrs,
  LinkPreloadAttrs,
  LinkSizes,
  LinkStylesheetAttrs,
  MetaContentList,
  MetaHttpEquivContentMap,
  MetaNameContentMap,
  MetaPropertyContentMap,
  ScriptClassicAttrs,
  ScriptImportMapAttrs,
  ScriptInlineClassicAttrs,
  ScriptInlineModuleAttrs,
  ScriptJsonDataAttrs,
  ScriptJsonLdAttrs,
  ScriptModuleAttrs,
  ScriptSpeculationRulesAttrs,
  SpeculationRules,
  TemplatePlainAttrs,
  TemplateShadowAttrs,
  TokenList,
} from "../attributes/elements/head";
import type { StrictUnion, TextAttributes } from "../attributes/elements/common";
import type { StrictCSSProperties } from "../css/css-types";
import type { IsValidStyleValue } from "../css/grammar";
import { renderChildren } from "./mount-callbacks";
import {
  applyProps,
  applyTextContent,
  cssPropertyToKebab,
  isChildrenCallback,
  isColorObject,
  isProps,
  isSignal,
  isTextContent,
  transformStyleValue,
  type ChildrenCallback,
  type ContextualValidateProps,
  type DeclaredProps,
  type DistributiveOmit,
  type HeadProps,
  type ByVariant,
  type LooseElementProps,
  type TextContent,
} from "./elements";
import type { SmartElement } from "./SmartElement";
import type { Reject } from "../attributes/aria-props";

/** Unwrap a Signal type to its payload for conditional prop validation. */
type UnwrapVal<V> = V extends Signal<infer U> ? U : V;
/** Non-nullish unwrapped value. */
type NonNullVal<V> = Exclude<UnwrapVal<V>, null | undefined>;

// =============================================================================
// <title>
// =============================================================================

/** `never` for literal text with nothing in it: a page needs a title (WCAG 2.4.2). */
type RejectBlank<T> = T extends string ? (T extends "" | " " ? never : unknown) : unknown;

/** Props for `<title>` with required `textContent` (WCAG 2.4.2). */
type TitleProps = LooseElementProps<"title"> & {
  textContent: NonNullable<TextAttributes["textContent"]>;
};

/**
 * Factory for `<title>`: text-only (no child elements) and requires text
 * content (WCAG 2.4.2).
 *
 * @example
 * ```ts
 * title("My App");
 * title($(() => `Inbox (${unread.value})`));
 * ```
 */
export interface TitleElementFactory {
  // Props first: an editor takes its suggestions from the first overload while
  // the call is incomplete.

  /** Create `<title>` with props (`textContent` required). */
  <const P extends TitleProps>(
    props: P & ContextualValidateProps<P, DeclaredProps<"title">, "title"> & {
      textContent: RejectBlank<P["textContent"]>;
    },
  ): SmartElement<"title", P>;

  /** Create `<title>` with static or reactive text. */
  <const T extends TextContent>(text: T & RejectBlank<T>): HTMLTitleElement;

  /** Create `<title>` with text and props. */
  <const T extends TextContent, const P extends LooseElementProps<"title">>(
    text: T & RejectBlank<T>,
    props: P & ContextualValidateProps<P, DeclaredProps<"title">, "title">,
  ): SmartElement<"title", P>;
}

// =============================================================================
// <base>
// =============================================================================

/** Full `<base>` props union: requires `href`, `target`, or both. */
type BaseProps = HeadProps<"base", BaseHrefAttrs | BaseTargetAttrs>;

/** Props for `<base>` without `href` (used with `base(href, props)`). */
type BaseWithoutHref = DistributiveOmit<DeclaredProps<"base">, "href">;

/**
 * Factory for `<base>`: requires `href`, `target`, or both.
 *
 * @example
 * ```ts
 * base("https://example.com/");
 * base({ href: "https://example.com/", target: "_blank" });
 * ```
 */
export interface BaseElementFactory {
  // Props first: an editor takes its suggestions from the first overload while
  // the call is incomplete.

  /** Create `<base>` with props (`href`, `target`, or both required). */
  <const P extends BaseProps>(
    props: P & ContextualValidateProps<P, BaseProps, "base">,
  ): SmartElement<"base", P>;

  /** Create `<base>` with `href` shorthand. */
  <const H extends string>(href: H): SmartElement<"base", { href: H }>;

  /** Create `<base>` with `href` and additional props. */
  <const H extends string, const P extends BaseWithoutHref>(
    href: H,
    props: P & ContextualValidateProps<P, BaseWithoutHref, "base">,
  ): SmartElement<"base", P & { href: H }>;
}

// =============================================================================
// <link>
// =============================================================================

/** Full discriminated `<link>` props union (enforced strictly at call sites). */
type StrictLinkAttrs = StrictUnion<
  | LinkStylesheetAttrs
  | LinkAlternateStylesheetAttrs
  | LinkPreloadAttrs
  | LinkModulepreloadAttrs
  | LinkIconAttrs
  | LinkMaskIconAttrs
  | LinkOriginHintAttrs
  | LinkExpectAttrs
  | LinkAlternateAttrs
  | LinkCanonicalAttrs
  | LinkHyperlinkAttrs
  | LinkPrerenderAttrs
  | LinkOtherAttrs
>;

/** What an editor offers for a `<link>`, by its `rel`. */
type LooseLinkProps = HeadProps<"link", ByVariant<StrictLinkAttrs, "rel" | "as">>;

/** Checks every size of a literal `sizes` list, not only the first. */
type ValidateLink<P> = P extends { sizes: infer Z }
  ? { sizes: Bindable<TokenList<NonNullVal<Z>, "any" | `${number}x${number}`, " "> & LinkSizes> }
  : unknown;

/**
 * Factory for `<link>`: void element requiring valid `rel`-discriminated props.
 *
 * @example
 * ```ts
 * link({ rel: "stylesheet", href: "/app.css" });
 * link({ rel: "preload", as: "font", href: "/inter.woff2", crossOrigin: "anonymous" });
 * ```
 */
export interface LinkElementFactory {
  /** Create `<link>` with `rel`-narrowed props. */
  <const P extends LooseLinkProps>(
    props: P & ContextualValidateProps<P, HeadProps<"link", StrictLinkAttrs>, "link"> & ValidateLink<P>,
  ): SmartElement<"link", P>;
}

// =============================================================================
// <meta>
// =============================================================================

/** What `content` must be for a known `name`: a list is checked against its own text `C`. */
type MetaContent<N extends keyof MetaNameContentMap, C> =
  N extends "robots" | "googlebot" | "viewport" | "format-detection"
    ? [C] extends [MetaNameContentMap[N]]
      ? MetaContentList<N, C>
      : MetaNameContentMap[N]
    : MetaNameContentMap[N];

/**
 * Narrows `content` by known `name`, `httpEquiv`, or `property` values, checks
 * every directive of a `content` that is a list (`robots`, `viewport`,
 * `format-detection`), and gates `media` strictly to `name="theme-color"`.
 */
type ValidateMeta<P> =
  P extends { name: infer N }
    ? (NonNullVal<N> extends keyof MetaNameContentMap
        ? { content: Bindable<MetaContent<NonNullVal<N>, P extends { content: infer C } ? NonNullVal<C> : never>> }
        : unknown) &
      (NonNullVal<N> extends "theme-color"
        ? unknown
        : string extends NonNullVal<N>
          ? unknown
          : { media?: never })
    : P extends { httpEquiv: infer H }
      ? NonNullVal<H> extends keyof MetaHttpEquivContentMap
        ? { content: Bindable<MetaHttpEquivContentMap[NonNullVal<H>]> }
        : unknown
      : P extends { property: infer Prop }
        ? NonNullVal<Prop> extends keyof MetaPropertyContentMap
          ? { content: Bindable<MetaPropertyContentMap[NonNullVal<Prop>]> }
          : unknown
        : unknown;

/**
 * Factory for `<meta>`: void element requiring one of `charset`, `name`,
 * `httpEquiv`, `property`, or `itemProp` with narrowed `content`.
 *
 * @example
 * ```ts
 * meta({ charset: "utf-8" });
 * meta({ name: "description", content: "My app" });
 * meta({ name: "theme-color", content: "#000", media: "(prefers-color-scheme: dark)" });
 * meta({ property: "og:title", content: "My app" });
 * ```
 */
export interface MetaElementFactory {
  /** Create `<meta>` with discriminated and content-narrowed props. */
  <const P extends LooseElementProps<"meta">>(
    props: P & ContextualValidateProps<P, DeclaredProps<"meta">, "meta"> & ValidateMeta<P>,
  ): SmartElement<"meta", P>;
}

// =============================================================================
// <style>
// =============================================================================

/**
 * Recursive typed CSS rule map accepted by `style(rules)`.
 * Supports selectors, custom properties, color objects, and nested at-rules.
 */
export type StyleSheetInput = {
  [selector: string]: StrictCSSProperties | StyleSheetInput;
};

/** Validates every declaration inside a `StyleSheetInput` object. */
type ValidateStyleEntry<E> = {
  [K in keyof E]: K extends keyof StrictCSSProperties
    ? IsValidStyleValue<K, E[K]> extends true
      ? StrictCSSProperties[K]
      : never
    : E[K] extends object
      ? ValidateStyleEntry<E[K]>
      : never;
};

/** Validates a top-level stylesheet rule object. */
type ValidateStyleSheet<R> = {
  [S in keyof R]: R[S] extends object
    ? ValidateStyleEntry<R[S]>
    : never;
};

/**
 * Factory for `<style>`: accepts raw/reactive CSS strings, typed CSS rule
 * objects, or props only. Child element callbacks are rejected.
 *
 * @example
 * ```ts
 * style("body { margin: 0; }");
 * style({ body: { margin: 0, color: "CanvasText" } }, { media: "screen" });
 * ```
 */
export interface StyleElementFactory {
  /** Create an empty `<style>` element (e.g. for `el.sheet.insertRule`). */
  (): HTMLStyleElement;

  // Props first: an editor takes its suggestions from the first overload while
  // the call is incomplete.

  /** Create `<style>` with props only. */
  <const P extends LooseElementProps<"style">>(
    props: P & ContextualValidateProps<P, DeclaredProps<"style">, "style">,
  ): SmartElement<"style", P>;

  /** Create `<style>` with static or reactive CSS text. */
  (css: TextContent): HTMLStyleElement;

  /** Create `<style>` with CSS text and props. */
  <const P extends LooseElementProps<"style">>(
    css: TextContent,
    props: P & ContextualValidateProps<P, DeclaredProps<"style">, "style">,
  ): SmartElement<"style", P>;

  /** Create `<style>` from a typed CSS rule object. */
  <const R extends StyleSheetInput>(rules: R & ValidateStyleSheet<R>): HTMLStyleElement;

  /** Create `<style>` from a typed CSS rule object and props. */
  <const R extends StyleSheetInput, const P extends LooseElementProps<"style">>(
    rules: R & ValidateStyleSheet<R>,
    props: P & ContextualValidateProps<P, DeclaredProps<"style">, "style">,
  ): SmartElement<"style", P>;
}

// =============================================================================
// <script>
// =============================================================================

/** Inline `<script>` props without `src` or fetch-only attributes. */
type ScriptInlineAttrs =
  | ScriptInlineClassicAttrs
  | ScriptInlineModuleAttrs
  | ScriptImportMapAttrs
  | ScriptSpeculationRulesAttrs
  | ScriptJsonLdAttrs
  | ScriptJsonDataAttrs;

/** Every `<script>` props union, external (`src` required) and inline. */
type StrictScriptAttrs = StrictUnion<ScriptClassicAttrs | ScriptModuleAttrs | ScriptInlineAttrs>;

/** What an editor offers for a `<script>`, by its `type` and `src`. */
type LooseScriptProps = HeadProps<"script", ByVariant<StrictScriptAttrs, "type" | "src">>;

/** An inline script without code does nothing. */
type NeedsText<P> = "src" | "textContent" extends keyof P ? unknown : P extends { src: unknown } | { textContent: unknown } ? unknown : { textContent: NonNullable<TextAttributes["textContent"]> };

/** The value a data script holds, by its `type`; any other script takes none. */
type ScriptPayload<P> = P extends { type: infer T }
  ? NonNullVal<T> extends "importmap" ? ImportMap
    : NonNullVal<T> extends "speculationrules" ? SpeculationRules
    : NonNullVal<T> extends "application/ld+json" ? JsonLd
    : NonNullVal<T> extends "application/json" ? JsonValue
    : never
  : never;

/**
 * Factory for `<script>`: enforces external vs inline rules, forbids `defer`
 * and `noModule` on ES modules, and accepts typed structured payloads for
 * `importmap`, `speculationrules`, `application/ld+json`, and `application/json`.
 *
 * @example
 * ```ts
 * script({ src: "/app.js", defer: true });
 * script({ type: "module", src: "/main.js" });
 * script({ type: "importmap" }, { imports: { fia: "/esm/fia.js" } });
 * script({ type: "application/ld+json" }, { "@context": "https://schema.org", "@type": "WebSite" });
 * ```
 */
export interface ScriptElementFactory {
  // The order matters. An editor takes its suggestions from the first overload
  // with enough parameters while the call is incomplete, and an error message
  // from the last: both know every kind of script.

  /**
   * Create a script that holds data, from a typed value: an {@link ImportMap},
   * {@link SpeculationRules}, {@link JsonLd} or any {@link JsonValue}, by its `type`.
   */
  <const P extends LooseScriptProps>(
    props: P & ContextualValidateProps<P, HeadProps<"script", StrictScriptAttrs>, "script"> & Reject<P, "textContent">,
    payload: ScriptPayload<P>,
  ): SmartElement<"script", P>;

  /** Create an inline `<script>` with code text (static or reactive). */
  (code: TextContent): HTMLScriptElement;

  /** Create an inline `<script>` with code text and inline-only props. */
  <const P extends HeadProps<"script", ByVariant<ScriptInlineAttrs, "type" | "src">>>(
    code: TextContent,
    props: P & ContextualValidateProps<P, HeadProps<"script", ScriptInlineAttrs>, "script">,
  ): SmartElement<"script", P>;

  /** Create an external `<script src="...">`, or an inline one with `textContent`. */
  <const P extends LooseScriptProps>(
    props: P & ContextualValidateProps<P, HeadProps<"script", StrictScriptAttrs>, "script"> & NeedsText<P>,
  ): SmartElement<"script", P>;
}

// =============================================================================
// <template>
// =============================================================================

/** Strict `<template>` props requiring `shadowRootMode` for shadow-root attributes. */
type StrictTemplateAttrs = StrictUnion<TemplatePlainAttrs | TemplateShadowAttrs>;

/**
 * Factory for `<template>`: renders children into `element.content` (the inert
 * `DocumentFragment`) so cloning works in real browsers and hydration matches
 * parsed markup. Shadow-root props require `shadowRootMode`.
 *
 * @example
 * ```ts
 * template(() => {
 *   div("Reusable markup");
 * });
 * ```
 */
export interface TemplateElementFactory {
  /** Create an empty `<template>`. */
  (): HTMLTemplateElement;

  /** Create `<template>` with props only. */
  <const P extends HeadProps<"template", ByVariant<StrictTemplateAttrs, "shadowRootMode">>>(
    props: P & ContextualValidateProps<P, HeadProps<"template", StrictTemplateAttrs>, "template">,
  ): SmartElement<"template", P>;

  /** Create `<template>` with inert children rendered into `element.content`. */
  (children: ChildrenCallback<HTMLTemplateElement>): HTMLTemplateElement;

  /** Create `<template>` with props and inert children rendered into `element.content`. */
  <const P extends HeadProps<"template", ByVariant<StrictTemplateAttrs, "shadowRootMode">>>(
    props: P & ContextualValidateProps<P, HeadProps<"template", StrictTemplateAttrs>, "template">,
    children: ChildrenCallback<SmartElement<"template", P>>,
  ): SmartElement<"template", P>;
}

// =============================================================================
// RUNTIME HELPERS
// =============================================================================

/**
 * Serialize a typed CSS rule object to CSS text, reusing `transformStyleValue`
 * and `cssPropertyToKebab` for unitless numbers, auto-px, color objects, and
 * vendor prefixes.
 */
function serializeStyles(rules: Record<string, unknown>): string {
  let out = "";
  for (const selector in rules) {
    const body = rules[selector];
    if (typeof body !== "object" || body === null) continue;
    let decls = "";
    let nested = "";
    for (const key in body as Record<string, unknown>) {
      const val = (body as Record<string, unknown>)[key];
      if (val === null || val === undefined) continue;
      if (typeof val === "object" && !isColorObject(val)) {
        nested += serializeStyles({ [key]: val });
      } else {
        decls += `${cssPropertyToKebab(key)}:${transformStyleValue(key, val)};`;
      }
    }
    out += `${selector}{${decls}${nested}}`;
  }
  return out;
}

/** Escape `<` so serialized JSON can never close a `<script>` tag or open a comment. */
function serializeJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

/** True when an object represents CSS rules rather than `<style>` element props. */
function isRuleSheet(value: object): boolean {
  for (const key in value) {
    const v = (value as Record<string, unknown>)[key];
    if (v !== null && typeof v === "object" && !Array.isArray(v) && !isSignal(v)) return true;
  }
  return false;
}

/** Claim or create a head element, run `apply`, then mount or close hydration. */
function headEl<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  apply: (el: HTMLElementTagNameMap[K], claimed: boolean) => void,
): HTMLElementTagNameMap[K] {
  const claimed = hydration !== undefined ? (hydration.claim(tag, HTML_NS) as HTMLElementTagNameMap[K] | null) : null;
  const el = claimed ?? document.createElement(tag);
  apply(el, claimed !== null);
  if (claimed === null) getCurrentExecutionContext().appendChild(el);
  else hydration?.close(el);
  return el;
}

/**
 * Creates the `<base>` element factory supporting `base(href)` and `base(props)`.
 * @internal
 */
export function createBaseElement(): BaseElementFactory {
  return ((
    arg1: string | object,
    arg2?: object,
  ): HTMLBaseElement =>
    headEl("base", (el, claimed) => {
      if (typeof arg1 === "string") {
        if (claimed) hydration?.attr(el, "href");
        el.href = arg1;
        if (arg2) applyProps(el, arg2);
      } else if (arg1) applyProps(el, arg1);
    })) as BaseElementFactory;
}

/**
 * Creates the `<style>` element factory supporting CSS text, signals, and typed rule objects.
 * @internal
 */
export function createStyleElement(): StyleElementFactory {
  return ((
    arg1?: TextContent | object | Record<string, unknown>,
    arg2?: object,
  ): HTMLStyleElement =>
    headEl("style", (el) => {
      if (arg1 === undefined) return;
      if (isTextContent(arg1)) {
        applyTextContent(el, arg1);
        if (arg2) applyProps(el, arg2);
      } else if (typeof arg1 === "object" && arg1 !== null && !Array.isArray(arg1)) {
        if (isRuleSheet(arg1)) {
          applyTextContent(el, serializeStyles(arg1 as Record<string, unknown>));
          if (arg2) applyProps(el, arg2);
        } else applyProps(el, arg1 as object);
      }
    })) as StyleElementFactory;
}

/**
 * Creates the `<script>` element factory supporting external scripts, inline
 * code, and safely serialized structured payloads.
 * @internal
 */
export function createScriptElement(): ScriptElementFactory {
  return ((
    arg1: TextContent | object,
    arg2?: unknown,
  ): HTMLScriptElement =>
    headEl("script", (el) => {
      if (isTextContent(arg1)) {
        applyTextContent(el, arg1);
        if (arg2 && isProps(arg2)) applyProps(el, arg2);
      } else if (isProps(arg1)) {
        applyProps(el, arg1);
        if (arg2 !== undefined) applyTextContent(el, serializeJson(arg2));
      }
    })) as ScriptElementFactory;
}

/**
 * Creates the `<template>` element factory rendering children into `element.content`.
 * @internal
 */
export function createTemplateElement(): TemplateElementFactory {
  return ((
    arg1?: object | ChildrenCallback<HTMLTemplateElement>,
    arg2?: ChildrenCallback<HTMLTemplateElement>,
  ): HTMLTemplateElement =>
    headEl("template", (el) => {
      if (isChildrenCallback<HTMLTemplateElement>(arg1)) {
        renderChildren(el, arg1, el.content);
      } else if (arg1 !== undefined && isProps(arg1)) {
        applyProps(el, arg1);
        if (arg2 !== undefined) renderChildren(el, arg2, el.content);
      }
    })) as TemplateElementFactory;
}
