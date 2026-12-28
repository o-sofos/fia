import { err, ok, type Result } from "./result/result";

/** Failure returned by {@link query} when a CSS selector is invalid or matches nothing. */
export type QueryError =
  | { readonly kind: "not-found"; readonly selector: string }
  | { readonly kind: "invalid-selector"; readonly selector: string; readonly cause: unknown };

/**
 * Query a single DOM element as a {@link Result}, turning both missing nodes
 * (`"not-found"`) and invalid CSS selector syntax (`"invalid-selector"`) into
 * typed error values instead of `null` or a thrown `DOMException`.
 *
 * Known HTML and SVG tag names narrow the returned element type automatically
 * (`query("button")` returns `Result<HTMLButtonElement, QueryError>`).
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
export function query<K extends keyof HTMLElementTagNameMap>(
  selector: K,
  root?: ParentNode,
): Result<HTMLElementTagNameMap[K], QueryError>;
export function query<K extends keyof SVGElementTagNameMap>(
  selector: K,
  root?: ParentNode,
): Result<SVGElementTagNameMap[K], QueryError>;
export function query<E extends Element = Element>(
  selector: string,
  root?: ParentNode,
): Result<E, QueryError>;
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
 * Query every matching DOM element as a {@link Result}, turning invalid CSS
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
 * // An explicit element type, and a root to search within
 * const form = query("form");
 * if (form.ok) {
 *   const inputs = queryAll<HTMLInputElement>("input[name]", form.value);
 *   if (inputs.ok) console.log(inputs.value.map((input) => input.name));
 * }
 * ```
 *
 * @param selector - CSS selector string
 * @param root - Document or element to search within (default `document`)
 * @returns `Ok<Element[]>` of matches, or `Err` when the selector syntax is invalid
 */
export function queryAll<K extends keyof HTMLElementTagNameMap>(
  selector: K,
  root?: ParentNode,
): Result<HTMLElementTagNameMap[K][], Extract<QueryError, { readonly kind: "invalid-selector" }>>;
export function queryAll<K extends keyof SVGElementTagNameMap>(
  selector: K,
  root?: ParentNode,
): Result<SVGElementTagNameMap[K][], Extract<QueryError, { readonly kind: "invalid-selector" }>>;
export function queryAll<E extends Element = Element>(
  selector: string,
  root?: ParentNode,
): Result<E[], Extract<QueryError, { readonly kind: "invalid-selector" }>>;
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
