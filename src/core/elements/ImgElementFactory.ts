import { getCurrentExecutionContext, hydration, HTML_NS } from "../context/context";
import {
  isProps,
  applyProps,
  type ContextualValidateProps,
  type DeclaredProps,
  type ElementProps,
  type ImageProps,
  type LooseElementProps,
} from "./elements";
import type { SmartElement } from "./SmartElement";

/**
 * Factory for img elements with src/alt shorthand. Every form requires `alt`
 * (WCAG 1.1.1): describe what the image shows or does, or pass `alt: ""` for
 * a purely decorative image so screen readers skip it.
 * Overloads: img(src, alt), img(src, alt, props), img(props with alt)
 */
export interface ImgElementFactory {
  // Props first: an editor takes its suggestions from the first overload while
  // the call is incomplete.

  /** Create img with props only; `alt` is required (generic, for SmartElement inference) */
  <const P extends ImgProps>(
    props: P & ContextualValidateProps<P, DeclaredProps<"img">, "img">,
  ): SmartElement<"img", P>;

  /** Create img with src and alt shorthand */
  (src: string, alt: string): HTMLImageElement;

  /** Create img with src, alt, and additional props */
  <const P extends ImageProps>(
    src: string,
    alt: string,
    props: P &
      ContextualValidateProps<
        P,
        Omit<DeclaredProps<"img">, "src" | "alt">,
        "img"
      >,
  ): SmartElement<"img", P & { src: string; alt: string }>;
}

/** img props with `alt` required: an image without one is a WCAG 1.1.1 failure. */
type ImgProps = LooseElementProps<"img"> & { alt: NonNullable<ElementProps<"img">["alt"]> };

/**
 * Creates the img element factory with src/alt shorthand.
 * Supports: img(props), img(src, alt), img(src, alt, props). The runtime still
 * accepts img() and img(src) from untyped callers; `fia/dev` flags the missing
 * alt as W201.
 */
export function createImgElement(): ImgElementFactory {
  return ((
    arg1?: string | object,
    arg2?: string | object,
    arg3?: object,
  ): HTMLImageElement => {
    // Hydrating: adopt the server's node instead of creating one
    const claimed = hydration !== undefined ? (hydration.claim("img", HTML_NS) as HTMLImageElement | null) : null;
    const element = claimed ?? document.createElement("img");

    let src: string | undefined;
    let alt: string | undefined;
    let props: object | undefined;

    if (arg1 === undefined) {
      // img() - empty
    } else if (typeof arg1 === "string") {
      // First string arg is always the src (the types promise it)
      src = arg1;

      if (arg2 === undefined) {
        // img(src)
      } else if (typeof arg2 === "string") {
        // img(src, alt) or img(src, alt, props)
        alt = arg2;
        if (arg3 !== undefined) {
          props = arg3;
        }
      } else if (isProps(arg2)) {
        // img(src, props) - src only with additional props
        props = arg2;
      }
    } else if (isProps(arg1)) {
      // img(props)
      props = arg1;
    }

    // Apply src
    if (src !== undefined) {
      if (claimed !== null) hydration?.attr(element, "src");
      element.src = src;
    }

    // Apply alt
    if (alt !== undefined) {
      if (claimed !== null) hydration?.attr(element, "alt");
      element.alt = alt;
    }

    // Apply props
    if (props) {
      applyProps(element, props);
    }

    if (claimed === null) getCurrentExecutionContext().appendChild(element);
    else hydration?.close(element);
    return element;
  }) as ImgElementFactory;
}
