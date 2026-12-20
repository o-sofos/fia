import { scheduleMount, type MountCallback } from "./mount-callbacks";
import {
  pushExecutionContext,
  popExecutionContext,
  getCurrentExecutionContext,
} from "../context/context";
import { registerEventHandler } from "../events/events";
import { diagnoseHook } from "../errors";
import {
  applyProps,
  applyTextContent,
  isChildrenCallback,
  isDeprecatedChildren,
  isProps,
  isTextContent,
  type ChildrenCallback,
  type ContextualValidateProps,
  type E,
  type ElementProps,
  type LooseElementProps,
  type OnMountCallback,
  type TextContent,
} from "./elements";
import type { SmartElement } from "./SmartElement";
import type { TypedEvent } from "../attributes/html-attributes";

/**
 * Factory for interactive elements with text + handler shorthand.
 * Adds: el(text), el(text, onclick), el(text, props), el(text, props, onclick)
 *
 * After text, a function is the click handler. To give the element children
 * as well, use the props form: `button({ class: "icon" }, () => { … })`.
 *
 * Elements: button, summary, option, optgroup
 */
export interface InteractiveElementFactory<
  K extends keyof HTMLElementTagNameMap,
> {
  /** Create an empty element */
  (): E<K>;

  /** Create element with children callback only */
  (children: ChildrenCallback<E<K>>): E<K>;

  /** Create element with text content */
  (text: TextContent): E<K>;

  /** Create element with text and click handler shorthand */
  (text: TextContent, onclick: (e: TypedEvent<E<K>, PointerEvent>) => void): E<K>;

  /** Create element with props only (generic, for SmartElement inference) */
  <const P extends LooseElementProps<K>>(
    props: P & ContextualValidateProps<P, LooseElementProps<K>, K>,
  ): SmartElement<K, P>;

  /** Create element with props and children (generic) */
  <const P extends LooseElementProps<K>>(
    props: P & ContextualValidateProps<P, LooseElementProps<K>, K>,
    children: ChildrenCallback<SmartElement<K, P>>,
  ): SmartElement<K, P>;

  /** Create element with text content and props */
  <const P extends LooseElementProps<K>>(
    text: TextContent,
    props: P & ContextualValidateProps<P, LooseElementProps<K>, K>,
  ): SmartElement<K, P>;

  /** Create element with text content, props and click handler shorthand */
  <const P extends LooseElementProps<K>>(
    text: TextContent,
    props: P & ContextualValidateProps<P, LooseElementProps<K>, K>,
    onclick: (e: TypedEvent<E<K>, PointerEvent>) => void,
  ): SmartElement<K, P>;

  /**
   * Text, then a children callback taking `(el, onMount)`.
   * @deprecated After text, a function is the click handler; this shape is
   * told apart only by its parameter count and is removed before 1.0. Use
   * `button({ textContent: "Save" }, (el, onMount) => { … })` or put the text
   * inside the children callback.
   */
  (text: TextContent, children: (el: E<K>, onMount: OnMountCallback) => void): E<K>;

  /**
   * Text, props, then a children callback taking `(el, onMount)`.
   * @deprecated After text, a function is the click handler; this shape is
   * told apart only by its parameter count and is removed before 1.0. Use
   * `button({ ...props, textContent: "Save" }, (el, onMount) => { … })`.
   */
  <const P extends LooseElementProps<K>>(
    text: TextContent,
    props: P & ContextualValidateProps<P, LooseElementProps<K>, K>,
    children: (el: SmartElement<K, P>, onMount: OnMountCallback) => void,
  ): SmartElement<K, P>;
}

/**
 * Creates an interactive element factory with text + handler shorthand.
 * Supports: el(), el(text), el(text, onclick), el(text, props),
 *           el(text, props, onclick), el(props), el(children), el(props, children),
 *           and the deprecated el(text, children) / el(text, props, children)
 */
export function createInteractiveElement<K extends keyof HTMLElementTagNameMap>(
  tag: K,
): InteractiveElementFactory<K> {
  return ((
    arg1?: TextContent | ElementProps<K> | ChildrenCallback<E<K>>,
    arg2?: ((e: MouseEvent) => void) | ElementProps<K> | ChildrenCallback<E<K>>,
    arg3?: ((e: MouseEvent) => void) | ChildrenCallback<E<K>>,
  ): E<K> => {
    const element = document.createElement(tag);

    let text: TextContent | undefined;
    let onclick: ((e: MouseEvent) => void) | undefined;
    let props: ElementProps<K> | undefined;
    let children: ChildrenCallback<E<K>> | undefined;

    // Parse arguments
    if (arg1 === undefined) {
      // element()
    } else if (isTextContent(arg1)) {
      text = arg1;
      // After text: props (an object), then a function, which is the click
      // handler; only the deprecated (el, onMount) form is children
      let fn: ((e: MouseEvent) => void) | ChildrenCallback<E<K>> | undefined = arg3;
      if (typeof arg2 === "function") fn = arg2;
      else if (isProps<K>(arg2)) props = arg2;
      if (fn !== undefined) {
        if (isDeprecatedChildren(fn)) {
          if (diagnoseHook !== undefined) diagnoseHook("W105");
          children = fn as ChildrenCallback<E<K>>;
        } else {
          onclick = fn as (e: MouseEvent) => void;
        }
      }
    } else if (isChildrenCallback<E<K>>(arg1)) {
      // element(children)
      children = arg1;
    } else if (isProps<K>(arg1)) {
      // element(props) or element(props, children)
      props = arg1;
      if (arg2 !== undefined && isChildrenCallback<E<K>>(arg2)) {
        children = arg2;
      }
    }

    // Apply text content
    if (text !== undefined) {
      applyTextContent(element, text);
    }

    // Apply props
    if (props) {
      applyProps(element, props);
    }

    // Apply click handler shorthand (after props: an element keeps one click
    // handler, and the positional one is the more explicit of the two)
    if (onclick) {
      registerEventHandler(element, "click", onclick as EventListener);
    }

    // Execute children with implicit fragment batching
    const mountCallbacks: MountCallback[] = [];
    const onMount: OnMountCallback = (cb) => mountCallbacks.push(cb);

    if (children) {
      const frag = document.createDocumentFragment();
      pushExecutionContext(frag);
      try {
        children(element, onMount);
      } finally {
        popExecutionContext();
      }
      element.appendChild(frag);
    }

    // Mount to current context
    getCurrentExecutionContext().appendChild(element);

    // Run onMount callbacks once the element is in the document

    if (mountCallbacks.length > 0) scheduleMount(element, mountCallbacks);

    return element;
  }) as InteractiveElementFactory<K>;
}
