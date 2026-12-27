import { renderChildren } from "./mount-callbacks";
import { getCurrentExecutionContext, hydration, HTML_NS } from "../context/context";
import {
  applyProps,
  applyTextContent,
  isChildrenCallback,
  isProps,
  isTextContent,
  type ChildrenCallback,
  type ContextualValidateProps,
  type DeclaredProps,
  type E,
  type LooseElementProps,
  type TextContent,
} from "./elements";
import type { TextAttributes } from "../attributes/elements/common";
import type { SmartElement } from "./SmartElement";

/**
 * Factory for elements that commonly hold text content.
 * Adds text shorthand overloads: el(text), el(text, props), el(text, children), el(text, props, children)
 *
 * Elements: h1-h6, p, div, span, article, section, aside, header, footer,
 *           main, blockquote, figcaption, label, legend, caption, strong,
 *           em, small, mark, code, pre, samp, kbd, var_, i, b, u, s, del,
 *           ins, sub, sup, li, td, th, output
 */
export interface TextElementFactory<K extends keyof HTMLElementTagNameMap> {
  // The order matters. An editor takes its suggestions from the first overload
  // with enough parameters while the call is incomplete, and an error message
  // from the last: both are the ones with props.

  /** Create an empty element */
  (): E<K>;

  /** Create element with props and children (generic) */
  <const P extends LooseElementProps<K>>(
    props: P & ContextualValidateProps<P, DeclaredProps<K>, K>,
    children: ChildrenCallback<SmartElement<K, P>>,
  ): SmartElement<K, P>;

  /** Create element with children callback only */
  (children: ChildrenCallback<E<K>>): E<K>;

  /** Create element with text content */
  (text: TextContent): E<K>;

  /** Create element with text content and children */
  (text: TextContent, children: ChildrenCallback<E<K>>): E<K>;

  /** Create element with text content and props */
  <const P extends LooseElementProps<K>>(
    text: TextContent,
    props: P & ContextualValidateProps<P, DeclaredProps<K>, K>,
  ): SmartElement<K, P>;

  /** Create element with text content, props, and children */
  <const P extends LooseElementProps<K>>(
    text: TextContent,
    props: P & ContextualValidateProps<P, DeclaredProps<K>, K>,
    children: ChildrenCallback<SmartElement<K, P>>,
  ): SmartElement<K, P>;

  /** Create element with props only (generic, for SmartElement inference) */
  <const P extends LooseElementProps<K>>(
    props: P & ContextualValidateProps<P, DeclaredProps<K>, K>,
  ): SmartElement<K, P>;
}

/** Props requiring `textContent` for headings (WCAG 2.4.6). */
type HeadingProps<K extends keyof HTMLElementTagNameMap> = LooseElementProps<K> & {
  textContent: NonNullable<TextAttributes["textContent"]>;
};

/**
 * Factory for heading elements (`h1`–`h6`). Matches {@link TextElementFactory}
 * except empty headings are rejected at compile time (WCAG 2.4.6 / W211):
 * pass text, a children callback, or props with `textContent`.
 */
export interface HeadingElementFactory<K extends "h1" | "h2" | "h3" | "h4" | "h5" | "h6"> {
  // The order matters. An editor takes its suggestions from the first overload
  // with enough parameters while the call is incomplete, and an error message
  // from the last: both are the ones with props.

  /** Create heading with props and children (generic) */
  <const P extends LooseElementProps<K>>(
    props: P & ContextualValidateProps<P, DeclaredProps<K>, K>,
    children: ChildrenCallback<SmartElement<K, P>>,
  ): SmartElement<K, P>;

  /** Create heading with children callback only */
  (children: ChildrenCallback<E<K>>): E<K>;

  /** Create heading with text content */
  (text: TextContent): E<K>;

  /** Create heading with text content and children */
  (text: TextContent, children: ChildrenCallback<E<K>>): E<K>;

  /** Create heading with text content and props */
  <const P extends LooseElementProps<K>>(
    text: TextContent,
    props: P & ContextualValidateProps<P, DeclaredProps<K>, K>,
  ): SmartElement<K, P>;

  /** Create heading with text content, props, and children */
  <const P extends LooseElementProps<K>>(
    text: TextContent,
    props: P & ContextualValidateProps<P, DeclaredProps<K>, K>,
    children: ChildrenCallback<SmartElement<K, P>>,
  ): SmartElement<K, P>;

  /** Create heading with props (`textContent` required when there are no children) */
  <const P extends HeadingProps<K>>(
    props: P & ContextualValidateProps<P, DeclaredProps<K>, K>,
  ): SmartElement<K, P>;
}

/**
 * Factory for `<textarea>`: escapable raw text — accepts text or props, never
 * child elements.
 */
export interface TextareaElementFactory {
  /** Create an empty `<textarea>`. */
  (): HTMLTextAreaElement;

  /** Create `<textarea>` with props only. */
  <const P extends LooseElementProps<"textarea">>(
    props: P & ContextualValidateProps<P, DeclaredProps<"textarea">, "textarea">,
  ): SmartElement<"textarea", P>;

  /** Create `<textarea>` with initial text content. */
  (text: TextContent): HTMLTextAreaElement;

  /** Create `<textarea>` with initial text content and props. */
  <const P extends LooseElementProps<"textarea">>(
    text: TextContent,
    props: P & ContextualValidateProps<P, DeclaredProps<"textarea">, "textarea">,
  ): SmartElement<"textarea", P>;
}

/**
 * Creates a text element factory with text shorthand support.
 * Supports: el(), el(text), el(text, props), el(text, children), el(text, props, children),
 *           el(props), el(children), el(props, children)
 */
export function createTextElement<K extends keyof HTMLElementTagNameMap>(
  tag: K,
): TextElementFactory<K> {
  return ((
    arg1?: TextContent | object | ChildrenCallback<E<K>>,
    arg2?: object | ChildrenCallback<E<K>>,
    arg3?: ChildrenCallback<E<K>>,
  ): E<K> => {
    // Hydrating: adopt the server's node instead of creating one
    const claimed = hydration !== undefined ? (hydration.claim(tag, HTML_NS) as HTMLElementTagNameMap[K] | null) : null;
    const element = claimed ?? document.createElement(tag);

    let text: TextContent | undefined;
    let props: object | undefined;
    let children: ChildrenCallback<E<K>> | undefined;

    // Parse arguments based on type
    if (arg1 === undefined) {
      // 1. element()
    } else if (isTextContent(arg1)) {
      // First arg is text
      text = arg1;

      if (arg2 === undefined) {
        // 2. element(text)
      } else if (isChildrenCallback<E<K>>(arg2)) {
        // 4. element(text, children)
        children = arg2;
      } else if (isProps(arg2)) {
        // 3 or 5. element(text, props) or element(text, props, children)
        props = arg2;
        if (arg3 !== undefined) {
          children = arg3;
        }
      }
    } else if (isChildrenCallback<E<K>>(arg1)) {
      // 7. element(children)
      children = arg1;
    } else if (isProps(arg1)) {
      // 6 or 8. element(props) or element(props, children)
      props = arg1;
      if (arg2 !== undefined && isChildrenCallback<E<K>>(arg2)) {
        children = arg2;
      }
    }

    // Apply text content (reactive or static)
    if (text !== undefined) {
      applyTextContent(element, text);
    }

    // Apply props
    if (props) {
      applyProps(element, props);
    }

    // Children go straight into the element (it isn't attached yet)
    if (children) renderChildren(element, children);

    // Mount to current context
    if (claimed === null) getCurrentExecutionContext().appendChild(element);
    else hydration?.close(element);


    return element;
  }) as TextElementFactory<K>;
}
