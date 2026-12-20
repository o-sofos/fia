/**
 * Queries shared by the hidden checks: find things the way a user would, by
 * label and by text, so any reasonable DOM structure passes.
 */

/** The form control labelled `text`: by `<label for>`, a wrapping `<label>`, or `aria-label`. */
export function field<E extends HTMLElement = HTMLInputElement>(root: ParentNode, text: string): E {
  for (const l of root.querySelectorAll("label")) {
    if (!(l.textContent ?? "").trim().startsWith(text)) continue;
    const target = l.htmlFor ? document.getElementById(l.htmlFor) : l.querySelector("input, select, textarea");
    if (target) return target as E;
  }
  const byAria = root.querySelector(`[aria-label="${text}"]`);
  if (byAria) return byAria as E;
  throw new Error(`no form control labelled "${text}"`);
}

/** The button whose text is exactly `text`. */
export function buttonNamed(root: ParentNode, text: string): HTMLButtonElement {
  const found = [...root.querySelectorAll("button")].find((b) => (b.textContent ?? "").trim() === text || b.getAttribute("aria-label") === text);
  if (!found) throw new Error(`no button "${text}"`);
  return found;
}

/** Text of each `<li>` in order, trimmed. */
export function items(root: ParentNode): string[] {
  return [...root.querySelectorAll("li")].map((li) => (li.textContent ?? "").replace(/\s+/g, " ").trim());
}

/** Let pending promise callbacks run. */
export const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
