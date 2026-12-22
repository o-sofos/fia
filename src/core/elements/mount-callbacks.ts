/**
 * Scheduling for the `onMount` helper passed to children callbacks.
 */

import { getOwner, onCleanup, runWithOwner, untrack } from "../reactivity/reactivity";
import { popExecutionContext, pushExecutionContext, serverRendering, type ExecutionContext } from "../context/context";

/** A mount callback may return a cleanup, run when the element's scope is torn down. */
export type MountCallback = () => void | (() => void);

/**
 * Run `callbacks` once the element is in the document: on the microtask
 * after the synchronous render (the usual case: the tree was attached in the
 * same task), or on the next frame if it wasn't connected yet.
 *
 * Callbacks run in the scope that created the element, so effects they
 * create and cleanups they return are disposed with it. If that scope is
 * disposed first (the element was removed), they never run.
 */
export function scheduleMount(element: Element, callbacks: MountCallback[]): void {
    // Server-rendered elements are never mounted
    if (serverRendering) return;
    const owner = getOwner();
    let cancelled = false;
    if (owner) onCleanup(() => (cancelled = true));

    const run = (): void => {
        if (cancelled) return;
        cancelled = true; // run at most once
        const go = (): void => {
            for (const cb of callbacks) {
                const cleanup = cb();
                if (typeof cleanup === "function") onCleanup(cleanup);
            }
        };
        if (owner) runWithOwner(owner, () => untrack(go));
        else untrack(go);
    };

    queueMicrotask(() => {
        if (cancelled) return;
        if (element.isConnected) run();
        else requestAnimationFrame(run);
    });
}

/** Active `onMount` collector slot, swapped per `renderChildren` call (zero per-call closure). */
let activeMountList: MountCallback[] | null | undefined = undefined;

const registerOnMount = (cb: MountCallback): void => {
    if (activeMountList === null) activeMountList = [cb];
    else if (activeMountList !== undefined) activeMountList.push(cb);
};

/**
 * Run an element factory's children callback with `element` as the context,
 * then schedule what it passed to `onMount`.
 *
 * Children go straight into `element`, with no fragment in between: the
 * element isn't in the document yet (the factory attaches it afterwards), so
 * the browser does no style or layout work for them, and a fragment would
 * only cost each child a second move. The `onMount` list is created on first
 * use, since most callbacks never call it.
 */
export function renderChildren<E extends Element>(
    element: E,
    children: (el: E, onMount: (cb: MountCallback) => void) => void,
    target: ExecutionContext = element,
): void {
    const prevMountList = activeMountList;
    activeMountList = null;
    pushExecutionContext(target);
    let callbacks: MountCallback[] | null;
    try {
        children(element, registerOnMount);
        callbacks = activeMountList;
    } finally {
        activeMountList = prevMountList;
        popExecutionContext();
    }
    if (callbacks !== null) scheduleMount(element, callbacks);
}
