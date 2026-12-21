import { root } from "./reactivity/reactivity";
import { fiaMessage } from "./errors";
import { popExecutionContext, pushExecutionContext } from "./context/context";
import { hydrateInto } from "./hydration/hydration";

/** The element `mount` or `hydrate` renders into. */
function resolveTarget(target: HTMLElement | string, fn: "mount" | "hydrate"): HTMLElement {
    const el = typeof target === "string" ? document.querySelector(target) : target;

    if (!el) {
        throw new Error(fiaMessage("E101", `${fn}() found no element for "${target}". Check the selector, and call ${fn}() after the element exists.`));
    }

    if (!(el instanceof HTMLElement)) {
        throw new Error(fiaMessage("E102", `${fn}() needs an HTMLElement, not an SVG or text node.`));
    }
    return el;
}

/** Render `component` into `el` under its own root; returns the unmount function. */
function start(el: HTMLElement, component: () => HTMLElement): () => void {
    return root((dispose) => {
        // The target is the parent context, so the app's root element has one
        pushExecutionContext(el);
        let node: HTMLElement;
        try {
            node = component();
        } finally {
            popExecutionContext();
        }
        if (node.parentNode !== el) el.appendChild(node);
        let mounted = true;
        return () => {
            if (!mounted) return;
            mounted = false;
            dispose();
            node.remove();
        };
    });
}

/**
 * Mount a Fia application to a DOM element.
 *
 * Clears the target element's contents, renders the component inside its own
 * root scope and appends it. Returns a function that unmounts: it disposes
 * every effect, computed, control-flow block and cleanup the app created,
 * and removes the app's element. To take over HTML the server rendered
 * without building it again, use {@link hydrate}.
 *
 * @example
 * ```ts
 * import { mount, div, h1 } from "@fia/core";
 *
 * const App = () => div(() => {
 *   h1("Hello, Fia!");
 * });
 *
 * const unmount = mount(App, "#app");
 * // later
 * unmount();
 * ```
 *
 * @param component - A function that returns the root element
 * @param target - CSS selector string or HTMLElement to mount into
 * @returns A function that unmounts the app
 * @throws Error if target element is not found
 */
export function mount(
    component: () => HTMLElement,
    target: HTMLElement | string = document.body
): () => void {
    const el = resolveTarget(target, "mount");
    // clear existing content
    el.innerHTML = "";
    return start(el, component);
}

/**
 * Mount a Fia application over the HTML the server rendered for it
 * (`renderToString`), keeping the server's nodes: each element adopts the
 * node already in the page, gets its event handlers and bindings, and text
 * that's already right isn't written again. Text the user typed into a
 * field before the script ran is kept, and reported with an `input` event
 * (`change` for a checkbox), so handlers see it.
 *
 * Render the same component with the same data as the server. Where the
 * client renders something else (a different tag, text or branch), the rest
 * of that element or block is rendered fresh, and `fia/dev` warns W108.
 * Returns a function that unmounts, as {@link mount} does.
 *
 * @example
 * ```ts
 * import { hydrate, div, h1, button, $, Mut } from "@fia/core";
 *
 * // The server sent renderToString(App) inside <main id="app">
 * const App = () => div(() => {
 *   const count = $(Mut(0));
 *   h1("Hello, Fia!");
 *   button($(() => `Clicked ${count.value} times`), () => count.value++);
 * });
 *
 * hydrate(App, "#app");
 * ```
 *
 * @param component - The component the server rendered
 * @param target - CSS selector string or HTMLElement holding the server's HTML
 * @returns A function that unmounts the app
 * @throws Error if target element is not found
 */
export function hydrate(
    component: () => HTMLElement,
    target: HTMLElement | string = document.body
): () => void {
    const el = resolveTarget(target, "hydrate");
    // The root is created inside the hydration, so the events reporting
    // edited fields fire after it, outside the app's scope (as for body())
    return hydrateInto(el, () => start(el, component));
}
