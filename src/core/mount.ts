import { root } from "./reactivity/reactivity";
import { fiaError, fiaMessage, type FiaError } from "./errors";
import { popExecutionContext, pushExecutionContext } from "./context/context";
import { hydrateInto } from "./hydration/hydration";
import type { CheckSelector, SelectorText } from "./css/selector";
import { query } from "./query";
import { err, ok, type Result } from "./result/result";

/** Resolve a CSS selector target to an HTMLElement, returning an error-first Result. */
function resolveSelector(target: string, fn: "mount" | "hydrate"): Result<HTMLElement, FiaError<"E101" | "E102">> {
    const found = query(target);

    if (!found.ok) {
        return err(
            found.error.kind === "invalid-selector"
                ? fiaError("E101", `${fn}() got an invalid selector "${target}". Pass a valid CSS selector or an HTMLElement.`, found.error.cause)
                : fiaError("E101", `${fn}() found no element for "${target}". Check the selector, and call ${fn}() after the element exists.`),
        );
    }

    if (!(found.value instanceof HTMLElement)) {
        return err(fiaError("E102", `${fn}() needs an HTMLElement, not an SVG or text node.`));
    }
    return ok(found.value);
}

/** Defense-in-depth check when a caller passes an element value directly (casts past TS). */
function assertElement(target: HTMLElement, fn: "mount" | "hydrate"): HTMLElement {
    if (!target) {
        throw new Error(fiaMessage("E101", `${fn}() found no element for "${String(target)}". Check the selector, and call ${fn}() after the element exists.`));
    }

    if (!(target instanceof HTMLElement)) {
        throw new Error(fiaMessage("E102", `${fn}() needs an HTMLElement, not an SVG or text node.`));
    }
    return target;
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
 * Passing an `HTMLElement` (or omitting `target`, which mounts into
 * `document.body`) returns the unmount function directly. Passing a CSS
 * selector string returns a {@link Result} (`E101` if nothing matches, `E102`
 * if the matched node is not an `HTMLElement`).
 *
 * @example
 * ```ts
 * import { mount, div, h1 } from "@fia/core";
 *
 * const App = () => div(() => h1("Hello, Fia!"));
 * const root = document.createElement("main");
 * document.body.append(root);
 * const unmount = mount(App, root); // an HTMLElement returns the unmount function
 * unmount();
 * ```
 *
 * @example
 * ```ts
 * import { mount, div, h1 } from "@fia/core";
 *
 * const App = () => div(() => {
 *   h1("Hello, Fia!");
 * });
 *
 * const mounted = mount(App, "#app");
 * if (mounted.ok) {
 *   // later
 *   mounted.value();
 * }
 * ```
 *
 * @example
 * ```ts
 * import { mount, div, h1 } from "@fia/core";
 *
 * const App = () => div(() => h1("Hello, Fia!"));
 *
 * // Takes an element or a selector: the return type is the union of both
 * function start(target: HTMLElement | string): (() => void) | undefined {
 *   const mounted = mount(App, target);
 *   if (typeof mounted === "function") return mounted;
 *   if (!mounted.ok) console.error(mounted.error.message);
 *   return mounted.ok ? mounted.value : undefined;
 * }
 * ```
 *
 * @param component - A function that returns the root element
 * @param target - CSS selector string or HTMLElement to mount into
 * @returns An unmount function (for an HTMLElement target) or a Result of it (for a selector string)
 */
export function mount(component: () => HTMLElement, target?: HTMLElement): () => void;
export function mount<const S extends SelectorText>(component: () => HTMLElement, target: CheckSelector<S>): Result<() => void, FiaError<"E101" | "E102">>;
export function mount<const S extends SelectorText>(component: () => HTMLElement, target?: HTMLElement | CheckSelector<S>): (() => void) | Result<() => void, FiaError<"E101" | "E102">>;
export function mount(
    component: () => HTMLElement,
    target: HTMLElement | string = document.body
): (() => void) | Result<() => void, FiaError<"E101" | "E102">> {
    if (typeof target === "string") {
        const resolved = resolveSelector(target, "mount");
        if (!resolved.ok) return resolved;
        resolved.value.innerHTML = "";
        return ok(start(resolved.value, component));
    }
    const el = assertElement(target, "mount");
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
 * Passing an `HTMLElement` returns the unmount function directly; passing a
 * CSS selector string returns a {@link Result} (`E101` or `E102`), as
 * {@link mount} does.
 *
 * @example
 * ```ts
 * import { hydrate, div, h1 } from "@fia/core";
 *
 * // The server sent renderToString(App) as the body's content
 * const App = () => div(() => h1("Hello, Fia!"));
 * const unmount = hydrate(App, document.body); // an HTMLElement returns the unmount function
 * ```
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
 * const hydrated = hydrate(App, "#app");
 * if (!hydrated.ok) console.error(hydrated.error.message);
 * ```
 *
 * @example
 * ```ts
 * import { hydrate, div, h1 } from "@fia/core";
 *
 * const App = () => div(() => h1("Hello, Fia!"));
 *
 * // Takes an element or a selector: the return type is the union of both
 * function resume(target: HTMLElement | string): void {
 *   const hydrated = hydrate(App, target);
 *   if (typeof hydrated !== "function" && !hydrated.ok) console.error(hydrated.error.message);
 * }
 * ```
 *
 * @param component - The component the server rendered
 * @param target - CSS selector string or HTMLElement holding the server's HTML
 * @returns An unmount function (for an HTMLElement target) or a Result of it (for a selector string)
 */
export function hydrate(component: () => HTMLElement, target?: HTMLElement): () => void;
export function hydrate<const S extends SelectorText>(component: () => HTMLElement, target: CheckSelector<S>): Result<() => void, FiaError<"E101" | "E102">>;
export function hydrate<const S extends SelectorText>(component: () => HTMLElement, target?: HTMLElement | CheckSelector<S>): (() => void) | Result<() => void, FiaError<"E101" | "E102">>;
export function hydrate(
    component: () => HTMLElement,
    target: HTMLElement | string = document.body
): (() => void) | Result<() => void, FiaError<"E101" | "E102">> {
    if (typeof target === "string") {
        const resolved = resolveSelector(target, "hydrate");
        if (!resolved.ok) return resolved;
        return ok(hydrateInto(resolved.value, () => start(resolved.value, component)));
    }
    const el = assertElement(target, "hydrate");
    // The root is created inside the hydration, so the events reporting
    // edited fields fire after it, outside the app's scope (as for body())
    return hydrateInto(el, () => start(el, component));
}
