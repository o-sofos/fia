/**
 * `html()`, `head()` and `body()`: at the top level of a program they render
 * into the page's own `<html>`, `<head>` and `<body>`, so an app needs no
 * HTML of its own.
 */

import { createElement, type ElementFactory } from "./ElementFactory";
import { renderChildren } from "./mount-callbacks";
import { getCurrentExecutionContext, hasExecutionContext } from "../context/context";
import { root } from "../reactivity/reactivity";
import { hydrateInto } from "../hydration/hydration";
import { isProps, applyProps, isChildrenCallback, type ChildrenCallback, type ContextualValidateProps, type E, type ElementProps, type LooseElementProps } from "./elements";
import type { SmartElement } from "./SmartElement";

/** The tags whose element functions render into the page itself at the top level. */
type DocumentTag = "html" | "head" | "body";

/**
 * The type of `html`, `head` and `body`. Called at the top level of a
 * program (no parent, or `head`/`body` inside a top-level `html()`), they
 * render into `document.documentElement` / `document.head` /
 * `document.body` instead of creating a new element, and return it. Inside
 * any other parent they create a new element like any other element
 * function (a whole document in a server render, for example).
 *
 * Its own name lets `fia-analyzer` tell them apart from other element
 * functions: they're meant to be called at the top level, so W103 doesn't
 * apply to them.
 *
 * @example
 * ```ts
 * html({ lang: "en" }, () => {
 *   head(() => title("My app"));
 *   body(() => h1("Hello"));
 * });
 * ```
 */
export interface DocumentElementFactory<K extends DocumentTag> extends ElementFactory<K> {}

/**
 * The type of `html`: a {@link DocumentElementFactory} that always takes
 * props, because a page has to declare its language (WCAG 3.1.1).
 *
 * @example
 * ```ts
 * html({ lang: "en" }, () => {
 *   body(() => h1("Hello"));
 * });
 * ```
 */
export interface HtmlElementFactory {
  /** Create or render into `<html>`; `lang` is its language, e.g. `"en"`. */
  <const P extends LooseElementProps<"html">>(
    props: P & ContextualValidateProps<P, LooseElementProps<"html">, "html">,
    children?: ChildrenCallback<SmartElement<"html", P>>,
  ): SmartElement<"html", P>;
}

/**
 * Marks the head tags `fia build` prerendered. `head()` removes them before
 * rendering, since it renders the same tags again, live.
 * @internal
 */
export const PRERENDERED = "data-fia-head";

/**
 * Marks a body `fia build` prerendered: the first top-level `body()`
 * hydrates it (adopts its nodes) instead of rendering it again.
 * @internal
 */
export const HYDRATE = "data-fia-hydrate";

/** Dispose what the last top-level `html()` / `head()` / `body()` rendered; the head nodes `head()` added. */
let htmlDispose: (() => void) | undefined;
let headDispose: (() => void) | undefined;
let headNodes: Node[] = [];
let bodyDispose: (() => void) | undefined;

/**
 * Which tag in `<head>` an element replaces: the page has one `<title>`, one
 * `<base>`, one `<meta>` per name, and one `<link>` per `rel` and `href`.
 * Elements without a key (`<style>`, `<script>`) are never replaced.
 */
function headKey(el: Element): string | undefined {
  switch (el.localName) {
    case "title":
    case "base":
      return el.localName;
    case "meta": {
      if (el.hasAttribute("charset")) return "meta charset";
      const media = el.getAttribute("media");
      const mediaKey = media !== null ? ` media=${media.toLowerCase()}` : "";
      for (const attr of ["name", "property", "http-equiv", "itemprop"]) {
        const value = el.getAttribute(attr);
        if (value !== null) return `meta ${attr}=${value.toLowerCase()}${mediaKey}`;
      }
      return undefined;
    }
    case "link": {
      const rel = el.getAttribute("rel");
      if (rel === null) return undefined;
      const relLower = rel.toLowerCase();
      // The page has one canonical URL and one icon of each size
      if (relLower === "canonical") return "link canonical";
      return `link ${relLower} ${el.getAttribute("href") ?? ""} ${el.getAttribute("sizes") ?? ""}`;
    }
    default:
      return undefined;
  }
}

/** Split the call shapes every element function takes: `()`, `(props)`, `(children)`, `(props, children)`. */
function parse<K extends DocumentTag>(
  arg1: ElementProps<K> | ChildrenCallback<E<K>> | undefined,
  arg2: ChildrenCallback<E<K>> | undefined,
): { props: ElementProps<K> | undefined; children: ChildrenCallback<E<K>> | undefined } {
  if (arg1 === undefined) return { props: undefined, children: undefined };
  if (isChildrenCallback<E<K>>(arg1)) return { props: undefined, children: arg1 };
  if (isProps<K>(arg1)) return { props: arg1, children: arg2 };
  return { props: undefined, children: undefined };
}

/**
 * Render into `document.documentElement`: dispose what the previous
 * top-level `html()` rendered (its reactive props), apply the props (`lang`,
 * `dir`, `class`, ...) and run the children with `<html>` as the parent, so
 * `head()` and `body()` inside it render into the page's own.
 */
function renderHtml(props: ElementProps<"html"> | undefined, children: ChildrenCallback<E<"html">> | undefined): E<"html"> {
  htmlDispose?.();
  const el = document.documentElement as E<"html">;
  htmlDispose = root((dispose) => {
    if (props) applyProps(el, props);
    if (children) renderChildren(el, children);
    return dispose;
  });
  return el;
}

/**
 * Render into `document.body` under a root of its own, after disposing what
 * the previous top-level `body()` rendered. A body `fia build` prerendered
 * is hydrated: its nodes are adopted, not built again. Otherwise the body's
 * content (the last run of the module under hot reload) is replaced.
 */
function renderBody(props: ElementProps<"body"> | undefined, children: ChildrenCallback<E<"body">> | undefined): E<"body"> {
  bodyDispose?.();
  const el = document.body as E<"body">;
  const render = (): (() => void) =>
    root((dispose) => {
      if (props) applyProps(el, props);
      if (children) renderChildren(el, children);
      return dispose;
    });
  if (el.hasAttribute(HYDRATE)) {
    el.removeAttribute(HYDRATE);
    bodyDispose = hydrateInto(el, render);
  } else {
    el.replaceChildren();
    bodyDispose = render();
  }
  return el;
}

/**
 * Render into `document.head`: remove what the previous top-level `head()`
 * rendered and what a build prerendered, render under a root of its own, then let each new keyed tag
 * replace the one already in the page (from an HTML file or a prerender).
 */
function renderHead(props: ElementProps<"head"> | undefined, children: ChildrenCallback<E<"head">> | undefined): E<"head"> {
  headDispose?.();
  for (const node of headNodes) node.parentNode?.removeChild(node);
  const el = document.head as E<"head">;
  for (const node of Array.from(el.querySelectorAll(`[${PRERENDERED}]`))) node.remove();
  const before = new Set(Array.from(el.childNodes));
  headDispose = root((dispose) => {
    if (props) applyProps(el, props);
    if (children) renderChildren(el, children);
    return dispose;
  });
  const added = Array.from(el.childNodes).filter((node) => !before.has(node));
  const replaced = new Set<string>();
  for (const node of added) {
    if (!(node instanceof Element)) continue;
    const key = headKey(node);
    if (key !== undefined) replaced.add(key);
  }
  if (replaced.size > 0) {
    for (const old of before) {
      if (!(old instanceof Element)) continue;
      const key = headKey(old);
      if (key !== undefined && replaced.has(key)) old.remove();
    }
  }
  headNodes = added;
  return el;
}

/**
 * Whether a `tag` call is at the top level of the page: there's no parent,
 * or (for `head` and `body`) the parent is the page's own `<html>`.
 */
function atTopLevel(tag: DocumentTag): boolean {
  if (!hasExecutionContext()) return true;
  return tag !== "html" && getCurrentExecutionContext() === document.documentElement;
}

/**
 * The element function for `tag`: renders with `render` into the document's
 * own element at the top level, creates a new element inside a parent.
 */
function documentElement<K extends DocumentTag>(
  tag: K,
  render: (props: ElementProps<K> | undefined, children: ChildrenCallback<E<K>> | undefined) => E<K>,
): (arg1?: ElementProps<K> | ChildrenCallback<E<K>>, arg2?: ChildrenCallback<E<K>>) => E<K> {
  const create = createElement(tag);
  return (arg1?: ElementProps<K> | ChildrenCallback<E<K>>, arg2?: ChildrenCallback<E<K>>): E<K> => {
    // Inside a parent (or a server render's container): a new element
    if (!atTopLevel(tag)) return create(arg1, arg2);
    const { props, children } = parse(arg1, arg2);
    return render(props, children);
  };
}

/**
 * Creates the `html` element function.
 * @internal
 */
export function createHtmlElement(): DocumentElementFactory<"html"> {
  return documentElement("html", renderHtml) as DocumentElementFactory<"html">;
}

/**
 * Creates the `body` element function.
 * @internal
 */
export function createBodyElement(): DocumentElementFactory<"body"> {
  return documentElement("body", renderBody) as DocumentElementFactory<"body">;
}

/**
 * Creates the `head` element function.
 * @internal
 */
export function createHeadElement(): DocumentElementFactory<"head"> {
  return documentElement("head", renderHead) as DocumentElementFactory<"head">;
}

/**
 * Dispose what the top-level `html()`, `head()` and `body()` rendered, so
 * the next test starts clean. The test harness calls it between tests.
 * @internal
 */
export function disposeDocument(): void {
  htmlDispose?.();
  htmlDispose = undefined;
  headDispose?.();
  bodyDispose?.();
  headDispose = undefined;
  bodyDispose = undefined;
  headNodes = [];
}
