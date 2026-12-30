import { hydration, serverRendering } from "../context/context";
import { effect, isSignal } from "../reactivity/reactivity";
import { createElement, type ElementFactory } from "./ElementFactory";
import { isProps, type ChildrenCallback } from "./elements";

/**
 * Creates the `<select>` factory: like any other element, except that `value`
 * is set after the options exist, because a select can only show a value one
 * of its options has.
 */
export function createSelectElement(): ElementFactory<"select"> {
  const create = createElement("select");
  return ((arg1?: object | ChildrenCallback<HTMLSelectElement>, arg2?: ChildrenCallback<HTMLSelectElement>): HTMLSelectElement => {
    if (arg1 === undefined || !isProps(arg1)) return create(arg1, arg2);
    const { value, ...props } = arg1 as { value?: unknown };
    if (value === null || value === undefined) return create(arg1, arg2);
    return create(props, (element, onMount) => {
      // Asked before the options are adopted: that removes the server's `selected`
      const keep = hydration !== undefined && hydration.keep(element, "value");
      if (arg2 !== undefined) arg2(element, onMount);
      bindValue(element, value, keep);
    });
  }) as ElementFactory<"select">;
}

/**
 * Show `value` in the select, now and when its options change: they may load
 * later, be rendered again, or get another value. The option the user picks
 * takes the value's place until a signal passed as `value` changes. With
 * `keep`, the select starts from what it shows.
 */
function bindValue(element: HTMLSelectElement, value: unknown, keep: boolean): void {
  let wanted = "";
  let picked: HTMLOptionElement | undefined;
  const show = (): void => {
    // The user picked an option, not its value: that may have changed since
    if (picked !== undefined && element.contains(picked)) wanted = picked.value;
    element.value = wanted;
    // The server's HTML says which option is selected
    if (serverRendering) for (const option of Array.from(element.options)) option.toggleAttribute("selected", option.selected);
  };
  const set = (next: unknown): void => {
    wanted = keep ? element.value : String(next ?? "");
    keep = false;
    picked = undefined;
    show();
  };
  if (isSignal(value)) effect(() => set(value.value));
  else set(value);

  // `value` is one option, so putting it back would undo a choice of several
  if (element.multiple) return;
  element.addEventListener("change", () => {
    wanted = element.value;
    picked = element.options[element.selectedIndex];
  });
  const Observer = element.ownerDocument.defaultView?.MutationObserver;
  if (Observer !== undefined) {
    // An option without a `value` has its text as its value, hence characterData
    new Observer(show).observe(element, { childList: true, subtree: true, characterData: true, attributeFilter: ["value"] });
  }
}
