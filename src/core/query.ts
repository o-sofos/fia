import type { CheckSelector, SelectedElement, SelectorText } from "./css/selector";
import { err, ok, type Result } from "./result/result";

/** Failure returned by {@link query} and {@link closest} when a CSS selector is invalid or matches nothing. */
export type QueryError =
  | { readonly kind: "not-found"; readonly selector: string }
  | { readonly kind: "invalid-selector"; readonly selector: string; readonly cause: unknown };

/**
 * Query a single DOM element as a {@link Result}, turning both missing nodes
 * (`"not-found"`) and invalid CSS selector syntax (`"invalid-selector"`) into
 * typed error values instead of `null` or a thrown `DOMException`.
 *
 * The selector decides the element's type: `query("ul.list > li")` gives a
 * `Result<HTMLLIElement, QueryError>`, and a selector without a tag, like
 * `"#app"`, an `Element`. A tag no element has (`"buton"`) and a selector the
 * browser would throw on (`"ul >"`) don't compile.
 *
 * @example
 * ```ts
 * import { query } from "@fia/core";
 *
 * // A known HTML tag name narrows the element type
 * const first = query("button"); // Result<HTMLButtonElement, QueryError>
 * if (first.ok) first.value.disabled = true;
 * ```
 *
 * @example
 * ```ts
 * import { query } from "@fia/core";
 *
 * // A known SVG tag name narrows to the SVG element type
 * const dot = query("circle"); // Result<SVGCircleElement, QueryError>
 * if (dot.ok) console.log(dot.value.cx.baseVal.value);
 * ```
 *
 * @example
 * ```ts
 * import { query } from "@fia/core";
 *
 * const target = query("#app");
 * if (target.ok) console.log(target.value.tagName);
 * else console.error(target.error.kind, target.error.selector);
 * ```
 *
 * @param selector - CSS selector string
 * @param root - Document or element to search within (default `document`)
 * @returns `Ok<Element>` on match, or `Err<QueryError>` when missing or invalid
 */
export function query<const S extends SelectorText>(
  selector: CheckSelector<S>,
  root?: ParentNode,
): Result<SelectedElement<S>, QueryError>;
export function query(selector: string, root: ParentNode = document): Result<Element, QueryError> {
  let el: Element | null;
  try {
    el = root.querySelector(selector);
  } catch (cause) {
    return err({ kind: "invalid-selector", selector, cause });
  }
  return el !== null ? ok(el) : err({ kind: "not-found", selector });
}

/**
 * Query every matching DOM element as a {@link Result}, typed by the selector
 * as in {@link query}, turning invalid CSS
 * selector syntax (`"invalid-selector"`) into a typed error instead of throwing
 * a `DOMException`. Returns `ok([])` when nothing matches.
 *
 * @example
 * ```ts
 * import { queryAll } from "@fia/core";
 *
 * const buttons = queryAll("button");
 * if (buttons.ok) console.log(buttons.value.length);
 * ```
 *
 * @example
 * ```ts
 * import { queryAll } from "@fia/core";
 *
 * const dots = queryAll("circle"); // Result<SVGCircleElement[], ...>
 * if (dots.ok) console.log(dots.value.length);
 * ```
 *
 * @example
 * ```ts
 * import { query, queryAll } from "@fia/core";
 *
 * // The selector's tag gives the type; the second argument is where to search
 * const form = query("form");
 * if (form.ok) {
 *   const inputs = queryAll("input[name]", form.value);
 *   if (inputs.ok) console.log(inputs.value.map((input) => input.name));
 * }
 * ```
 *
 * @param selector - CSS selector string
 * @param root - Document or element to search within (default `document`)
 * @returns `Ok<Element[]>` of matches, or `Err` when the selector syntax is invalid
 */
export function queryAll<const S extends SelectorText>(
  selector: CheckSelector<S>,
  root?: ParentNode,
): Result<SelectedElement<S>[], Extract<QueryError, { readonly kind: "invalid-selector" }>>;
export function queryAll(
  selector: string,
  root: ParentNode = document,
): Result<Element[], Extract<QueryError, { readonly kind: "invalid-selector" }>> {
  try {
    return ok(Array.from(root.querySelectorAll(selector)));
  } catch (cause) {
    return err({ kind: "invalid-selector", selector, cause });
  }
}

/**
 * Find the nearest element around `from`, `from` itself included, that matches
 * a selector, as a {@link Result}: `Element.closest()` with a missing element
 * as a value to handle instead of `null`. The selector decides the element's
 * type, as in {@link query}.
 *
 * @example
 * ```ts
 * import { closest, ul, li, button } from "@fia/core";
 *
 * ul({
 *   onclick: (e) => {
 *     const row = closest("li", e.target);
 *     if (row.ok) console.log(row.value.dataset["id"]);
 *   },
 * }, () => {
 *   li({ "data-id": "a" }, () => button("Open", { type: "button" }));
 * });
 * ```
 *
 * @example
 * ```ts
 * import { button, closest, dialog, p } from "@fia/core";
 *
 * // `from` itself counts too, and "not found" is a value to handle
 * dialog({ id: "help", ariaLabel: "Help" }, () => {
 *   p("Press Close to go back.");
 *   button("Close", (e) => {
 *     const around = closest("dialog", e.currentTarget);
 *     if (around.ok) around.value.close();
 *     else console.error(around.error.kind);
 *   });
 * });
 * ```
 *
 * @param selector - CSS selector string
 * @param from - The element to start at, such as an event's `target`
 * @returns `Ok<Element>` on match, or `Err<QueryError>` when missing or invalid
 */
export function closest<const S extends SelectorText>(
  selector: CheckSelector<S>,
  from: Element,
): Result<SelectedElement<S>, QueryError>;
export function closest(selector: string, from: Element): Result<Element, QueryError> {
  let el: Element | null;
  try {
    el = from.closest(selector);
  } catch (cause) {
    return err({ kind: "invalid-selector", selector, cause });
  }
  return el !== null ? ok(el) : err({ kind: "not-found", selector });
}
