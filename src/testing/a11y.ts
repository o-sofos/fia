/**
 * Accessibility assertion for tests: fails with every WCAG problem the audit
 * finds, each with its fix.
 */

import { audit, type AuditOptions } from "../core/a11y/audit";

/**
 * Fail the test if the rendered UI has any accessibility problem that
 * `audit` from `@fia/core/a11y` can find (WCAG 2.2 AA by default). The error
 * lists every violation: its code, the element, what is wrong and how to fix it.
 *
 * Pass a `render()` result, an element, or `document` (which adds the
 * page-level rules: `<html lang>`, `<title>`, zoom, landmarks).
 *
 * @example
 * ```ts
 * import { render, expectAccessible } from "@fia/core/testing";
 * import { button, main } from "fia";
 *
 * const view = render(() => main(() => button("Save", () => {})));
 * expectAccessible(view); // WCAG 2.2 AA
 * view.dispose();
 * ```
 *
 * @example
 * ```ts
 * import { render, expectAccessible } from "@fia/core/testing";
 * import { button } from "fia";
 *
 * const view = render(() => button("Save", () => {}));
 * expectAccessible(view, { level: "AAA" }); // stricter contrast
 * view.dispose();
 * ```
 *
 * @example
 * ```ts
 * import { expectAccessible } from "@fia/core/testing";
 *
 * expectAccessible(document); // also checks the page: <html lang>, <title>, landmarks
 * ```
 *
 * @param target - What to check: a `render()` result, an element or a document
 * @param options - Level, best-practice rules, and rules to skip
 */
export function expectAccessible(target: { readonly container: Element } | Element | Document, options?: AuditOptions): void {
  const root = "container" in target ? target.container : target;
  const violations = audit(root, options);
  if (violations.length === 0) return;
  const list = violations.map((v, i) => `  ${i + 1}. ${v.message}`).join("\n");
  throw new Error(`Expected no accessibility violations, found ${violations.length}:\n${list}`);
}
