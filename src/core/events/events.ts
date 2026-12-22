
/**
 * Global Event Delegation
 * 
 * Instead of attaching event listeners to every element, we attach a single
 * listener to the document for common events and dispatch to the correct
 * handler based on the target.
 */

import { serverRendering } from "../context/context";

// Events that should be delegated
const DELEGATED_EVENTS = new Set([
    "click",
    "dblclick",
    "input",
    "change",
    "keydown",
    "keyup",
    "keypress",
    "mousedown",
    "mouseup",
    "mouseover",
    "mouseout",
    "mousemove",
    "touchstart",
    "touchend",
    "touchmove",
    "focusin",
    "focusout",
    "submit"
]);

// Symbol expandos directly on Element (zero WeakMap lookups; click skips inner record)
const ON_CLICK = Symbol("fia.click");
const HANDLERS = Symbol("fia.handlers");

interface DelegatedElement extends Element {
    [ON_CLICK]?: EventListener;
    [HANDLERS]?: Record<string, EventListener>;
}

// Track which events we have already attached to the document
const attachedEvents = new Set<string>();

/**
 * Global event handler that simulates bubbling over the delegated handlers.
 *
 * Walks `composedPath()` (not `parentElement`) so handlers inside open shadow
 * roots fire too, honours stopPropagation/stopImmediatePropagation, and
 * restores `currentTarget` afterwards so handlers that keep the event see
 * the native value.
 */
function globalListener(event: Event) {
    const eventType = event.type;
    const isClick = eventType === "click";
    const path = event.composedPath();
    let patched = false;

    try {
        for (let i = 0; i < path.length; i++) {
            const target = path[i];
            if (!(target instanceof Element)) continue;
            const el = target as DelegatedElement;
            const handler = isClick ? el[ON_CLICK] : el[HANDLERS]?.[eventType];
            if (!handler) continue;

            // currentTarget is read-only on Event; shadow it per handler
            Object.defineProperty(event, "currentTarget", { configurable: true, value: target });
            patched = true;
            handler(event);

            if (event.cancelBubble) break;
        }
    } finally {
        if (patched) delete (event as { currentTarget?: unknown }).currentTarget;
    }
}

/**
 * Whether Fia registered a delegated handler for `eventType` on `element`.
 * Used by the accessibility audit to find click handlers with no keyboard path.
 * @internal
 */
export function hasHandler(element: Element, eventType: string): boolean {
    const el = element as DelegatedElement;
    return eventType === "click"
        ? el[ON_CLICK] !== undefined
        : el[HANDLERS]?.[eventType] !== undefined;
}

/**
 * Registers an event handler for an element.
 * If the event is delegatable, it attaches the global listener if not present.
 * Otherwise, it falls back to native addEventListener (handled by caller usually, 
 * but we provide a check here).
 */
export function registerEventHandler(
    element: HTMLElement,
    eventType: string,
    handler: EventListener
): void {
    // Server-rendered HTML has no listeners
    if (serverRendering) return;
    // If it's a known delegated event
    if (DELEGATED_EVENTS.has(eventType)) {
        // 1. Ensure global listener is attached
        if (!attachedEvents.has(eventType)) {
            document.addEventListener(eventType, globalListener, { capture: false, passive: false });
            attachedEvents.add(eventType);
        }

        // 2. Store directly via Symbol expando
        const el = element as DelegatedElement;
        if (eventType === "click") {
            el[ON_CLICK] = handler;
        } else {
            let handlers = el[HANDLERS];
            if (!handlers) {
                handlers = {};
                el[HANDLERS] = handlers;
            }
            handlers[eventType] = handler;
        }
    } else {
        // Fallback for non-delegated events (e.g. scroll, load, custom events)
        element.addEventListener(eventType, handler);
    }
}