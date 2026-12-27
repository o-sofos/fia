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
  type LinkProps,
  type LooseElementProps,
  type TextContent,
} from "./elements";
import type { SmartElement } from "./SmartElement";

/**
 * Factory for anchor elements with href/text shorthand.
 * Overloads: a(href, text), a(href, text, props), a(props), a(children), a(props, children).
 * Every form gives the link content: a link with no text has no name (WCAG 2.4.4).
 */
export interface AnchorElementFactory {
  // The order matters. An editor takes its suggestions from the first overload
  // with enough parameters while the call is incomplete, and an error message
  // from the last: both are the ones with props.

  /** Create anchor with props and children (generic) */
  <const P extends LooseElementProps<"a">>(
    props: P & ContextualValidateProps<P, DeclaredProps<"a">, "a">,
    children: ChildrenCallback<SmartElement<"a", P>>,
  ): SmartElement<"a", P>;

  /** Create anchor with children callback only */
  (children: ChildrenCallback<HTMLAnchorElement>): HTMLAnchorElement;

  /** Create anchor with href and text shorthand */
  (href: string, text: TextContent): HTMLAnchorElement;

  /** Create anchor with href, text, and additional props */
  <const P extends LinkProps>(
    href: string,
    text: TextContent,
    props: P &
      ContextualValidateProps<P, Omit<DeclaredProps<"a">, "href">, "a">,
  ): SmartElement<"a", P & { href: string }>;

  /** Create anchor with props only (generic, for SmartElement inference) */
  <const P extends LooseElementProps<"a">>(
    props: P & ContextualValidateProps<P, DeclaredProps<"a">, "a">,
  ): SmartElement<"a", P>;
}

/**
 * Creates the anchor element factory with href/text shorthand.
 * Supports: a(href, text), a(href, text, props),
 *           a(props), a(children), a(props, children)
 */
export function createAnchorElement(): AnchorElementFactory {
  return ((
    arg1?: string | object | ChildrenCallback<HTMLAnchorElement>,
    arg2?:
      | TextContent
      | object
      | ChildrenCallback<HTMLAnchorElement>,
    arg3?: object,
  ): HTMLAnchorElement => {
    // Hydrating: adopt the server's node instead of creating one
    const claimed = hydration !== undefined ? (hydration.claim("a", HTML_NS) as HTMLAnchorElement | null) : null;
    const element = claimed ?? document.createElement("a");

    let href: string | undefined;
    let text: TextContent | undefined;
    let props: object | undefined;
    let children: ChildrenCallback<HTMLAnchorElement> | undefined;

    if (arg1 === undefined) {
      // untyped callers: an empty anchor
    } else if (typeof arg1 === "string") {
      // First string arg is always the href (relative URLs like "about" or
      // "?q=1" included — the types promise it)
      href = arg1;

      if (arg2 === undefined) {
        // a(href)
      } else if (isTextContent(arg2)) {
        // a(href, text) or a(href, text, props)
        text = arg2;
        if (arg3 !== undefined) {
          props = arg3;
        }
      } else if (isProps(arg2)) {
        // a(href, props)
        props = arg2;
      }
    } else if (isChildrenCallback<HTMLAnchorElement>(arg1)) {
      // a(children)
      children = arg1;
    } else if (isProps(arg1)) {
      // a(props) or a(props, children)
      props = arg1;
      if (arg2 !== undefined && isChildrenCallback<HTMLAnchorElement>(arg2)) {
        children = arg2;
      }
    }

    // Apply href
    if (href !== undefined) {
      if (claimed !== null) hydration?.attr(element, "href");
      element.href = href;
    }

    // Apply text content
    if (text !== undefined) {
      applyTextContent(element, text);
    }

    // Apply props
    if (props) {
      applyProps(element, props);
    }

    // Children go straight into the element (it isn't attached yet)
    if (children) renderChildren(element, children);

    if (claimed === null) getCurrentExecutionContext().appendChild(element);
    else hydration?.close(element);


    return element;
  }) as AnchorElementFactory;
}
