let observer: ResizeObserver | undefined;
const names = new WeakMap<Element, string>();

/** A tab stop with a name while the box has something to scroll, and nothing special while it hasn't */
function update(box: HTMLElement): void {
  const scrolls = box.scrollWidth > box.clientWidth || box.scrollHeight > box.clientHeight;
  if (scrolls === box.hasAttribute("tabindex")) return;
  if (scrolls) {
    box.tabIndex = 0;
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", names.get(box) ?? "");
  } else {
    for (const name of ["tabindex", "role", "aria-label"]) box.removeAttribute(name);
  }
}

/** Lets a keyboard scroll `box`, called `name`, whenever its content is wider than it is (WCAG 2.1.1) */
export function scrollBox(box: HTMLElement, name: string): void {
  if (typeof ResizeObserver === "undefined") return;
  names.set(box, name);
  observer ??= new ResizeObserver((entries) => {
    for (const { target } of entries) update(target as HTMLElement);
  });
  observer.observe(box);
}
