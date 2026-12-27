import { renderChildren } from "./mount-callbacks";
import { getCurrentExecutionContext, hydration, HTML_NS } from "../context/context";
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
  type DeclaredProps,
  type E,
  type LooseElementProps,
  type TextContent,
} from "./elements";
import type { SmartElement } from "./SmartElement";
import type { TypedEvent } from "../attributes/html-attributes";

/**
 * Factory for interactive elements with text + handler shorthand.
 * Adds: el(text), el(text, onclick), el(text, props), el(text, props, onclick)
 *
 * There is no empty form: a button or option with no text has no name.
 * After text, a function is the click handler. To give the element children
 * as well, use the props form: `button({ class: "icon" }, () => { … })`.
 *
 * Elements: button, summary, option, optgroup
 */
export interface InteractiveElementFactory<
  K extends keyof HTMLElementTagNameMap,
> {
  // The order matters. An editor takes its suggestions from the first overload
  // with enough parameters while the call is incomplete, and an error message
  // from the last: both are the ones with props.

  /** Create element with props and children (generic) */
  <const P extends LooseElementProps<K>>(
    props: P & ContextualValidateProps<P, DeclaredProps<K>, K>,
    children: ChildrenCallback<SmartElement<K, P>>,
  ): SmartElement<K, P>;

  /** Create element with children callback only */
  (children: ChildrenCallback<E<K>>): E<K>;

  /** Create element with text content */
  (text: TextContent): E<K>;

  /** Create element with text and click handler shorthand */
  (text: TextContent, onclick: (e: TypedEvent<E<K>, PointerEvent>) => void): E<K>;

  /** Create element with text content and props */
  <const P extends LooseElementProps<K>>(
    text: TextContent,
    props: P & ContextualValidateProps<P, DeclaredProps<K>, K>,
  ): SmartElement<K, P>;

  /** Create element with text content, props and click handler shorthand */
  <const P extends LooseElementProps<K>>(
    text: TextContent,
    props: P & ContextualValidateProps<P, DeclaredProps<K>, K>,
    onclick: (e: TypedEvent<E<K>, PointerEvent>) => void,
  ): SmartElement<K, P>;

  /** Create element with props only (generic, for SmartElement inference) */
  <const P extends LooseElementProps<K>>(
    props: P & ContextualValidateProps<P, DeclaredProps<K>, K>,
  ): SmartElement<K, P>;
}

/**
 * Creates an interactive element factory with text + handler shorthand.
 * Supports: el(text), el(text, onclick), el(text, props),
 *           el(text, props, onclick), el(props), el(children), el(props, children).
 * The removed el(text, children) / el(text, props, children) shapes are a
 * compile error; untyped callers still get them at run time, with W105.
 */
export function createInteractiveElement<K extends keyof HTMLElementTagNameMap>(
  tag: K,
): InteractiveElementFactory<K> {
  return ((
    arg1?: TextContent | object | ChildrenCallback<E<K>>,
    arg2?: ((e: MouseEvent) => void) | object | ChildrenCallback<E<K>>,
    arg3?: ((e: MouseEvent) => void) | ChildrenCallback<E<K>>,
  ): E<K> => {
    // Hydrating: adopt the server's node instead of creating one
    const claimed = hydration !== undefined ? (hydration.claim(tag, HTML_NS) as HTMLElementTagNameMap[K] | null) : null;
    const element = claimed ?? document.createElement(tag);

    let text: TextContent | undefined;
    let onclick: ((e: MouseEvent) => void) | undefined;
    let props: object | undefined;
    let children: ChildrenCallback<E<K>> | undefined;

    // Parse arguments
    if (arg1 === undefined) {
      // untyped callers: an empty element
    } else if (isTextContent(arg1)) {
      text = arg1;
      // After text: props (an object), then a function, which is the click
      // handler; only the deprecated (el, onMount) form is children
      let fn: ((e: MouseEvent) => void) | ChildrenCallback<E<K>> | undefined = arg3;
      if (typeof arg2 === "function") fn = arg2 as (e: MouseEvent) => void;
      else if (isProps(arg2)) props = arg2;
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
    } else if (isProps(arg1)) {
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

    // Children go straight into the element (it isn't attached yet)
    if (children) renderChildren(element, children);

    // Mount to current context
    if (claimed === null) getCurrentExecutionContext().appendChild(element);
    else hydration?.close(element);


    return element;
  }) as InteractiveElementFactory<K>;
}
