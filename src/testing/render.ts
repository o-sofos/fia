/**
 * Render fixture: mounts UI into a fresh container under a root owner, so
 * `dispose()` tears down every binding the UI created, as `mount()`'s
 * unmount function does for an app.
 */

import { popExecutionContext, pushExecutionContext } from "../core/context/context";
import type { CheckSelector, SelectedElement, SelectorText } from "../core/css/selector";
import { createOwner, disposeOwner, runWithOwner } from "../core/reactivity/reactivity";

/** What `render` returns: the container, queries over it, and `dispose()`. */
export interface RenderResult {
    /** The `<div data-testid="root">` the UI was rendered into. */
    readonly container: HTMLElement;
    /** Dispose all owned effects/computeds and detach the container. */
    dispose(): void;
    /** `container.textContent` */
    text(): string;
    /** `container.innerHTML` */
    html(): string;
    /**
     * First match or throw — keeps tests from silently asserting on `null`.
     * The selector decides the type: `get("form input")` is an `HTMLInputElement`.
     */
    get<const S extends SelectorText>(selector: CheckSelector<S>): SelectedElement<S, HTMLElement>;
    /** First match or throw, as the type you name. Nothing checks it: prefer a tag in the selector. */
    get<E extends Element = HTMLElement>(selector: string): E;
    /** First match or `null`, typed by the selector. */
    query<const S extends SelectorText>(selector: CheckSelector<S>): SelectedElement<S, HTMLElement> | null;
    /** First match or `null`, as the type you name. */
    query<E extends Element = HTMLElement>(selector: string): E | null;
    /** All matches, typed by the selector. */
    all<const S extends SelectorText>(selector: CheckSelector<S>): SelectedElement<S, HTMLElement>[];
    /** All matches, as the type you name. */
    all<E extends Element = HTMLElement>(selector: string): E[];
}

/**
 * Render `ui` into a fresh container attached to `document.body`, under its
 * own scope. `dispose()` tears down every effect, binding and control-flow
 * block the UI created, and removes the container.
 *
 * @example
 * ```ts
 * const view = render(() => Counter());
 * fire.click(view.get("button"));
 * expect(view.text()).toContain("1");
 * view.dispose();
 * ```
 */
export function render(ui: () => unknown, options: { container?: HTMLElement } = {}): RenderResult {
    const container = options.container ?? document.createElement("div");
    if (!options.container) container.setAttribute("data-testid", "root");
    if (!container.isConnected) document.body.appendChild(container);

    const owner = createOwner();
    pushExecutionContext(container);
    try {
        runWithOwner(owner, ui);
    } finally {
        popExecutionContext();
    }

    let disposed = false;
    return {
        container,
        dispose() {
            if (disposed) return;
            disposed = true;
            disposeOwner(owner);
            container.remove();
        },
        text: () => container.textContent ?? "",
        html: () => container.innerHTML,
        get<E extends Element = HTMLElement>(selector: string): E {
            const el = container.querySelector<E>(selector);
            if (!el) throw new Error(`[fia harness] no element matches "${selector}" in:\n${container.innerHTML}`);
            return el;
        },
        query: <E extends Element = HTMLElement>(selector: string) => container.querySelector<E>(selector),
        all: <E extends Element = HTMLElement>(selector: string) => Array.from(container.querySelectorAll<E>(selector)),
    };
}

/**
 * Resolve after the next animation frame (for `onMount` callbacks).
 *
 * @example
 * ```ts
 * const view = render(() => div((el, onMount) => onMount(() => el.focus())));
 * await nextFrame(); // onMount callbacks have run
 * ```
 */
export function nextFrame(): Promise<void> {
    return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}
