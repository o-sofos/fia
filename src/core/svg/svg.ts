/**
 * @module @fia/core/svg
 *
 * Fia SVG Elements
 *
 * Factory functions for SVG elements with full TypeScript support.
 * SVG elements require a different namespace than HTML elements.
 */

import { getCurrentExecutionContext, pushExecutionContext, popExecutionContext, hydration, type ExecutionContext } from "../context/context";
import { effect, type Signal, isSignal, type MaybeSignal, type NotASignal } from "../reactivity/reactivity";
import type { Reject } from "../attributes/aria-props";
import type { GrammarCheck } from "../attributes/grammar";
import type { AccessibilityProps } from "../attributes/elements/common";
import type { Handler, PreciseEventHandlers, SVGEvents } from "../attributes/html-attributes";
import type { ClassText, SVGWithClasses } from "../elements/class-names";
import type { AttributeMethods, Stays, TypedAttributes } from "../elements/element-attributes";


// =============================================================================
// SVG PRESENTATION ATTRIBUTES
// =============================================================================

/** A color value: a keyword, or any CSS color string. */
type SVGColor = "currentColor" | "inherit" | "none" | "transparent" | (string & {});

/** A paint value for `fill` and `stroke`: a color, or a `url(#id)` reference to a gradient or pattern. */
type SVGPaint = SVGColor | `url(#${string})`;

/** Shape at the ends of open stroked paths (`stroke-linecap`). */
type StrokeLinecap = "butt" | "round" | "square" | "inherit";

/** Shape at the corners of stroked paths (`stroke-linejoin`). */
type StrokeLinejoin = "miter" | "round" | "bevel" | "inherit";

/** How the inside of a shape is determined (`fill-rule`). */
type FillRule = "nonzero" | "evenodd" | "inherit";

/** How the inside of a clipping path is determined (`clip-rule`). */
type ClipRule = FillRule;

/** Alignment of text relative to its anchor point (`text-anchor`). */
type TextAnchor = "start" | "middle" | "end" | "inherit";

/** The baseline used to align text (`dominant-baseline`). */
type DominantBaseline =
    | "auto" | "text-bottom" | "alphabetic" | "ideographic" | "middle"
    | "central" | "mathematical" | "hanging" | "text-top" | "inherit";

/** Font style (`font-style`). */
type FontStyle = "normal" | "italic" | "oblique" | "inherit";

/** Font weight (`font-weight`), as a keyword or a numeric string. */
type FontWeight =
    | "normal" | "bold" | "bolder" | "lighter"
    | "100" | "200" | "300" | "400" | "500" | "600" | "700" | "800" | "900"
    | "inherit";

/** Whether an element is drawn (`visibility`). */
type Visibility = "visible" | "hidden" | "collapse" | "inherit";

/** Whether and how an element is rendered (`display`). */
type Display = "inline" | "block" | "none" | "inherit";



/** Which parts of an element receive pointer events (`pointer-events`). */
type PointerEvents =
    | "visiblePainted" | "visibleFill" | "visibleStroke" | "visible"
    | "painted" | "fill" | "stroke" | "all" | "none" | "inherit";

/** Rendering trade-offs for shapes (`shape-rendering`). */
type ShapeRendering = "auto" | "optimizeSpeed" | "crispEdges" | "geometricPrecision" | "inherit";

/** Rendering trade-offs for text (`text-rendering`). */
type TextRendering = "auto" | "optimizeSpeed" | "optimizeLegibility" | "geometricPrecision" | "inherit";

/** Rendering trade-offs for images (`image-rendering`). */
type ImageRendering = "auto" | "optimizeSpeed" | "optimizeQuality" | "inherit";

/** Color space for gradient and compositing interpolation (`color-interpolation`). */
type ColorInterpolation = "auto" | "sRGB" | "linearRGB" | "inherit";

/** Vector effects applied when drawing (`vector-effect`), such as `non-scaling-stroke`. */
type VectorEffect = "none" | "non-scaling-stroke" | "non-scaling-size" | "non-rotation" | "fixed-position";

/**
 * Common presentation attributes for SVG elements
 */
interface SVGPresentationAttributes {
    // Fill & Stroke
    fill?: MaybeSignal<SVGPaint>;
    "fill-opacity"?: MaybeSignal<number | string>;
    fillOpacity?: MaybeSignal<number | string>;
    "fill-rule"?: MaybeSignal<FillRule>;
    fillRule?: MaybeSignal<FillRule>;
    stroke?: MaybeSignal<SVGPaint>;
    "stroke-opacity"?: MaybeSignal<number | string>;
    strokeOpacity?: MaybeSignal<number | string>;
    "stroke-width"?: MaybeSignal<number | string>;
    strokeWidth?: MaybeSignal<number | string>;
    "stroke-linecap"?: MaybeSignal<StrokeLinecap>;
    strokeLinecap?: MaybeSignal<StrokeLinecap>;
    "stroke-linejoin"?: MaybeSignal<StrokeLinejoin>;
    strokeLinejoin?: MaybeSignal<StrokeLinejoin>;
    "stroke-dasharray"?: MaybeSignal<string>;
    strokeDasharray?: MaybeSignal<string>;
    "stroke-dashoffset"?: MaybeSignal<number | string>;
    strokeDashoffset?: MaybeSignal<number | string>;
    "stroke-miterlimit"?: MaybeSignal<number | string>;
    strokeMiterlimit?: MaybeSignal<number | string>;

    // Opacity & Visibility
    opacity?: MaybeSignal<number | string>;
    visibility?: MaybeSignal<Visibility>;
    display?: MaybeSignal<Display>;

    // Clipping & Masking
    "clip-path"?: MaybeSignal<string>;
    clipPath?: MaybeSignal<string>;
    "clip-rule"?: MaybeSignal<ClipRule>;
    clipRule?: MaybeSignal<ClipRule>;
    mask?: MaybeSignal<string>;

    // Filters & Effects
    filter?: MaybeSignal<string>;

    // Color interpolation (for filters/gradients)
    "color-interpolation"?: MaybeSignal<ColorInterpolation>;
    colorInterpolation?: MaybeSignal<ColorInterpolation>;
    "color-interpolation-filters"?: MaybeSignal<ColorInterpolation>;
    colorInterpolationFilters?: MaybeSignal<ColorInterpolation>;

    // Text
    "font-family"?: MaybeSignal<string>;
    fontFamily?: MaybeSignal<string>;
    "font-size"?: MaybeSignal<number | string>;
    fontSize?: MaybeSignal<number | string>;
    "font-style"?: MaybeSignal<FontStyle>;
    fontStyle?: MaybeSignal<FontStyle>;
    "font-weight"?: MaybeSignal<FontWeight>;
    fontWeight?: MaybeSignal<FontWeight>;
    "font-variant"?: MaybeSignal<string>;
    fontVariant?: MaybeSignal<string>;
    "font-stretch"?: MaybeSignal<string>;
    fontStretch?: MaybeSignal<string>;
    "text-anchor"?: MaybeSignal<TextAnchor>;
    textAnchor?: MaybeSignal<TextAnchor>;
    "dominant-baseline"?: MaybeSignal<DominantBaseline>;
    dominantBaseline?: MaybeSignal<DominantBaseline>;
    "letter-spacing"?: MaybeSignal<number | string>;
    letterSpacing?: MaybeSignal<number | string>;
    "word-spacing"?: MaybeSignal<number | string>;
    wordSpacing?: MaybeSignal<number | string>;
    "text-decoration"?: MaybeSignal<string>;
    textDecoration?: MaybeSignal<string>;

    // Rendering
    "shape-rendering"?: MaybeSignal<ShapeRendering>;
    shapeRendering?: MaybeSignal<ShapeRendering>;
    "text-rendering"?: MaybeSignal<TextRendering>;
    textRendering?: MaybeSignal<TextRendering>;
    "image-rendering"?: MaybeSignal<ImageRendering>;
    imageRendering?: MaybeSignal<ImageRendering>;

    // Interaction
    "pointer-events"?: MaybeSignal<PointerEvents>;
    pointerEvents?: MaybeSignal<PointerEvents>;
    cursor?: MaybeSignal<string>;

    // Transform
    transform?: MaybeSignal<string>;
    "transform-origin"?: MaybeSignal<string>;
    transformOrigin?: MaybeSignal<string>;

    // Vector Effect
    "vector-effect"?: MaybeSignal<VectorEffect>;
    vectorEffect?: MaybeSignal<VectorEffect>;

    // Markers
    "marker-start"?: MaybeSignal<string>;
    markerStart?: MaybeSignal<string>;
    "marker-mid"?: MaybeSignal<string>;
    markerMid?: MaybeSignal<string>;
    "marker-end"?: MaybeSignal<string>;
    markerEnd?: MaybeSignal<string>;
}

// =============================================================================
// SVG CORE ATTRIBUTES
// =============================================================================

/** Attributes every SVG element accepts: `id`, `class`, `style`, `tabindex`, language, `role` and ARIA. */
interface SVGCoreAttributes extends AccessibilityProps {
    id?: MaybeSignal<string>;
    class?: MaybeSignal<string>;
    style?: MaybeSignal<string>;
    tabindex?: MaybeSignal<0 | -1>;
    lang?: MaybeSignal<string>;
    "xml:lang"?: MaybeSignal<string>;
    "xml:space"?: MaybeSignal<"default" | "preserve">;
}

// =============================================================================
// SVG CONDITIONAL PROCESSING ATTRIBUTES
// =============================================================================

/** Attributes that render an element only when the user agent meets a condition. */
interface SVGConditionalProcessingAttributes {
    requiredFeatures?: MaybeSignal<string>;
    requiredExtensions?: MaybeSignal<string>;
    systemLanguage?: MaybeSignal<string>;
}

// =============================================================================
// SVG EVENT HANDLERS
// =============================================================================

/** Brand key for attribute types of elements that dispatch UI events. */
declare const svgEventTarget: unique symbol;
/** Brand key for attribute types of animation elements. */
declare const svgAnimationTarget: unique symbol;

/**
 * Marks attribute interfaces of rendered elements that dispatch UI events.
 * The handlers themselves are added per element by SVGProps<K>, so
 * `currentTarget` is the exact element type (SVGCircleElement, ...).
 */
interface SVGEventTarget {
    readonly [svgEventTarget]?: never;
}

/** Marks animation elements, which dispatch SMIL timing events instead */
interface SVGAnimationTarget {
    readonly [svgAnimationTarget]?: never;
}

/**
 * UI event handlers for an SVG element: the same map as HTML elements
 * (SVGElementEventMap = element + global event maps), element-typed.
 */
export type SVGEventHandlers<E extends Element = SVGElement> = Pick<PreciseEventHandlers<E>, SVGEvents>;

/** SMIL timing events on animate/animateMotion/animateTransform/set */
export interface SVGAnimationEventHandlers<E extends Element = SVGElement> {
    onbegin?: Handler<E, Event>;
    onend?: Handler<E, Event>;
    onrepeat?: Handler<E, Event>;
}

// =============================================================================
// SVG ELEMENT-SPECIFIC ATTRIBUTES
// =============================================================================

/** How a viewBox is aligned within its viewport (the first part of `preserveAspectRatio`). */
type PreserveAspectRatioAlign =
    | "none"
    | "xMinYMin" | "xMidYMin" | "xMaxYMin"
    | "xMinYMid" | "xMidYMid" | "xMaxYMid"
    | "xMinYMax" | "xMidYMax" | "xMaxYMax";

/** Whether a viewBox is scaled to fit (`meet`) or to cover (`slice`) its viewport. */
type PreserveAspectRatioMeetOrSlice = "meet" | "slice";

/** How a viewBox fits its viewport (`preserveAspectRatio`): alignment, then optionally `meet` or `slice`. */
type PreserveAspectRatio =
    | PreserveAspectRatioAlign
    | `${PreserveAspectRatioAlign} ${PreserveAspectRatioMeetOrSlice}`;

/** The coordinate system for gradient, pattern, clip and mask units. */
type Units = "userSpaceOnUse" | "objectBoundingBox";

/** How a gradient fills the area outside its bounds (`spreadMethod`). */
type SpreadMethod = "pad" | "reflect" | "repeat";

/** How text is stretched to `textLength` (`lengthAdjust`). */
type LengthAdjust = "spacing" | "spacingAndGlyphs";

/** CORS mode for fetching an external resource (`crossorigin`). */
type CrossOrigin = "anonymous" | "use-credentials" | "";

/** Image decoding hint (`decoding`). */
type Decoding = "sync" | "async" | "auto";

// SVG Root Element
/** Attributes of the SVG `<svg>` element. */
interface SVGSvgAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGEventTarget {
    width?: MaybeSignal<number | string>;
    height?: MaybeSignal<number | string>;
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    viewBox?: MaybeSignal<string>;
    preserveAspectRatio?: MaybeSignal<PreserveAspectRatio>;
    xmlns?: string;
    "xmlns:xlink"?: string;
    version?: string;
    baseProfile?: MaybeSignal<string>;
    contentScriptType?: MaybeSignal<string>;
    contentStyleType?: MaybeSignal<string>;
    zoomAndPan?: MaybeSignal<"disable" | "magnify">;
}

// Anchor Element (NEW)
/** Attributes of the SVG `<a>` element. */
interface SVGAAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    href?: MaybeSignal<string>;
    "xlink:href"?: MaybeSignal<string>;
    target?: MaybeSignal<"_self" | "_parent" | "_top" | "_blank" | string>;
    download?: MaybeSignal<string>;
    rel?: MaybeSignal<string>;
    hreflang?: MaybeSignal<string>;
    type?: MaybeSignal<string>;
    ping?: MaybeSignal<string>;
    referrerpolicy?: MaybeSignal<"no-referrer" | "no-referrer-when-downgrade" | "same-origin" | "origin" | "strict-origin" | "origin-when-cross-origin" | "strict-origin-when-cross-origin" | "unsafe-url">;
}

// View Element (NEW)
/** Attributes of the SVG `<view>` element. */
interface SVGViewAttributes extends SVGCoreAttributes {
    viewBox?: MaybeSignal<string>;
    preserveAspectRatio?: MaybeSignal<PreserveAspectRatio>;
    zoomAndPan?: MaybeSignal<"disable" | "magnify">;
}

// Basic Shapes
/** Attributes of the SVG `<rect>` element. */
interface SVGRectAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    width?: MaybeSignal<number | string>;
    height?: MaybeSignal<number | string>;
    rx?: MaybeSignal<number | string>;
    ry?: MaybeSignal<number | string>;
    pathLength?: MaybeSignal<number>;
}

/** Attributes of the SVG `<circle>` element. */
interface SVGCircleAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    cx?: MaybeSignal<number | string>;
    cy?: MaybeSignal<number | string>;
    r?: MaybeSignal<number | string>;
    pathLength?: MaybeSignal<number>;
}

/** Attributes of the SVG `<ellipse>` element. */
interface SVGEllipseAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    cx?: MaybeSignal<number | string>;
    cy?: MaybeSignal<number | string>;
    rx?: MaybeSignal<number | string>;
    ry?: MaybeSignal<number | string>;
    pathLength?: MaybeSignal<number>;
}

/** Attributes of the SVG `<line>` element. */
interface SVGLineAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    x1?: MaybeSignal<number | string>;
    y1?: MaybeSignal<number | string>;
    x2?: MaybeSignal<number | string>;
    y2?: MaybeSignal<number | string>;
    pathLength?: MaybeSignal<number>;
}

/** Attributes of the SVG `<polyline>` element. */
interface SVGPolylineAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    points?: MaybeSignal<string>;
    pathLength?: MaybeSignal<number>;
}

/** Attributes of the SVG `<polygon>` element. */
interface SVGPolygonAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    points?: MaybeSignal<string>;
    pathLength?: MaybeSignal<number>;
}

/** Attributes of the SVG `<path>` element. */
interface SVGPathAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    d?: MaybeSignal<string>;
    pathLength?: MaybeSignal<number>;
}

// Text Elements
/** Attributes of the SVG `<text>` element. */
interface SVGTextAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    dx?: MaybeSignal<number | string>;
    dy?: MaybeSignal<number | string>;
    rotate?: MaybeSignal<string>;
    lengthAdjust?: MaybeSignal<LengthAdjust>;
    textLength?: MaybeSignal<number | string>;
}

/** Attributes of the SVG `<tspan>` element. */
interface SVGTspanAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    dx?: MaybeSignal<number | string>;
    dy?: MaybeSignal<number | string>;
    rotate?: MaybeSignal<string>;
    lengthAdjust?: MaybeSignal<LengthAdjust>;
    textLength?: MaybeSignal<number | string>;
}

/** Attributes of the SVG `<textPath>` element. */
interface SVGTextPathAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    href?: MaybeSignal<string>;
    "xlink:href"?: MaybeSignal<string>;
    startOffset?: MaybeSignal<number | string>;
    method?: MaybeSignal<"align" | "stretch">;
    spacing?: MaybeSignal<"auto" | "exact">;
    side?: MaybeSignal<"left" | "right">;
    lengthAdjust?: MaybeSignal<LengthAdjust>;
    textLength?: MaybeSignal<number | string>;
    path?: MaybeSignal<string>;
}

// Container Elements
/** Attributes of the SVG `<g>` element. */
interface SVGGAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget { }

/** Attributes of the SVG `<defs>` element. */
interface SVGDefsAttributes extends SVGCoreAttributes, SVGPresentationAttributes { }

/** Attributes of the SVG `<symbol>` element. */
interface SVGSymbolAttributes extends SVGCoreAttributes, SVGPresentationAttributes {
    viewBox?: MaybeSignal<string>;
    preserveAspectRatio?: MaybeSignal<PreserveAspectRatio>;
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    width?: MaybeSignal<number | string>;
    height?: MaybeSignal<number | string>;
    refX?: MaybeSignal<number | string>;
    refY?: MaybeSignal<number | string>;
}

/** Attributes of the SVG `<use>` element. */
interface SVGUseAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    href?: MaybeSignal<string>;
    "xlink:href"?: MaybeSignal<string>;
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    width?: MaybeSignal<number | string>;
    height?: MaybeSignal<number | string>;
}

/** Attributes of the SVG `<image>` element. */
interface SVGImageAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    href?: MaybeSignal<string>;
    "xlink:href"?: MaybeSignal<string>;
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    width?: MaybeSignal<number | string>;
    height?: MaybeSignal<number | string>;
    preserveAspectRatio?: MaybeSignal<PreserveAspectRatio>;
    crossorigin?: MaybeSignal<CrossOrigin>;
    decoding?: MaybeSignal<Decoding>;
}

/** Attributes of the SVG `<switch>` element. */
interface SVGSwitchAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget { }

/** Attributes of the SVG `<foreignObject>` element. */
interface SVGForeignObjectAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    width?: MaybeSignal<number | string>;
    height?: MaybeSignal<number | string>;
}

// Gradient Elements
/** Attributes of the SVG `<linearGradient>` element. */
interface SVGLinearGradientAttributes extends SVGCoreAttributes, SVGPresentationAttributes {
    x1?: MaybeSignal<number | string>;
    y1?: MaybeSignal<number | string>;
    x2?: MaybeSignal<number | string>;
    y2?: MaybeSignal<number | string>;
    gradientUnits?: MaybeSignal<Units>;
    gradientTransform?: MaybeSignal<string>;
    spreadMethod?: MaybeSignal<SpreadMethod>;
    href?: MaybeSignal<string>;
    "xlink:href"?: MaybeSignal<string>;
}

/** Attributes of the SVG `<radialGradient>` element. */
interface SVGRadialGradientAttributes extends SVGCoreAttributes, SVGPresentationAttributes {
    cx?: MaybeSignal<number | string>;
    cy?: MaybeSignal<number | string>;
    r?: MaybeSignal<number | string>;
    fx?: MaybeSignal<number | string>;
    fy?: MaybeSignal<number | string>;
    fr?: MaybeSignal<number | string>;
    gradientUnits?: MaybeSignal<Units>;
    gradientTransform?: MaybeSignal<string>;
    spreadMethod?: MaybeSignal<SpreadMethod>;
    href?: MaybeSignal<string>;
    "xlink:href"?: MaybeSignal<string>;
}

/** Attributes of the SVG `<stop>` element. */
interface SVGStopAttributes extends SVGCoreAttributes, SVGPresentationAttributes {
    offset?: MaybeSignal<number | string>;
    "stop-color"?: MaybeSignal<SVGColor>;
    stopColor?: MaybeSignal<SVGColor>;
    "stop-opacity"?: MaybeSignal<number | string>;
    stopOpacity?: MaybeSignal<number | string>;
}

// Pattern
/** Attributes of the SVG `<pattern>` element. */
interface SVGPatternAttributes extends SVGCoreAttributes, SVGPresentationAttributes {
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    width?: MaybeSignal<number | string>;
    height?: MaybeSignal<number | string>;
    patternUnits?: MaybeSignal<Units>;
    patternContentUnits?: MaybeSignal<Units>;
    patternTransform?: MaybeSignal<string>;
    viewBox?: MaybeSignal<string>;
    preserveAspectRatio?: MaybeSignal<PreserveAspectRatio>;
    href?: MaybeSignal<string>;
    "xlink:href"?: MaybeSignal<string>;
}

// Clipping & Masking
/** Attributes of the SVG `<clipPath>` element. */
interface SVGClipPathAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes {
    clipPathUnits?: MaybeSignal<Units>;
}

/** Attributes of the SVG `<mask>` element. */
interface SVGMaskAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes {
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    width?: MaybeSignal<number | string>;
    height?: MaybeSignal<number | string>;
    maskUnits?: MaybeSignal<Units>;
    maskContentUnits?: MaybeSignal<Units>;
}

// Marker
/** Attributes of the SVG `<marker>` element. */
interface SVGMarkerAttributes extends SVGCoreAttributes, SVGPresentationAttributes {
    viewBox?: MaybeSignal<string>;
    preserveAspectRatio?: MaybeSignal<PreserveAspectRatio>;
    refX?: MaybeSignal<number | string>;
    refY?: MaybeSignal<number | string>;
    markerUnits?: MaybeSignal<"strokeWidth" | "userSpaceOnUse">;
    markerWidth?: MaybeSignal<number | string>;
    markerHeight?: MaybeSignal<number | string>;
    orient?: MaybeSignal<"auto" | "auto-start-reverse" | number | string>;
}

// =============================================================================
// FILTER ELEMENTS (with proper presentation attributes)
// =============================================================================

/** Input of a filter primitive (`in`, `in2`): a keyword source or another primitive's `result`. */
type FilterIn = "SourceGraphic" | "SourceAlpha" | "BackgroundImage" | "BackgroundAlpha" | "FillPaint" | "StrokePaint" | string;

/**
 * Common filter primitive attributes
 */
interface SVGFilterPrimitiveAttributes extends SVGCoreAttributes {
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    width?: MaybeSignal<number | string>;
    height?: MaybeSignal<number | string>;
    result?: MaybeSignal<string>;
}

/** Attributes of the SVG `<filter>` element. */
interface SVGFilterAttributes extends SVGCoreAttributes, SVGPresentationAttributes {
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    width?: MaybeSignal<number | string>;
    height?: MaybeSignal<number | string>;
    filterUnits?: MaybeSignal<Units>;
    primitiveUnits?: MaybeSignal<Units>;
}

/** Attributes of the SVG `<feBlend>` element. */
interface SVGFeBlendAttributes extends SVGFilterPrimitiveAttributes, SVGPresentationAttributes {
    in?: MaybeSignal<FilterIn>;
    in2?: MaybeSignal<FilterIn>;
    mode?: MaybeSignal<"normal" | "multiply" | "screen" | "overlay" | "darken" | "lighten" | "color-dodge" | "color-burn" | "hard-light" | "soft-light" | "difference" | "exclusion" | "hue" | "saturation" | "color" | "luminosity">;
}

/** Attributes of the SVG `<feColorMatrix>` element. */
interface SVGFeColorMatrixAttributes extends SVGFilterPrimitiveAttributes, SVGPresentationAttributes {
    in?: MaybeSignal<FilterIn>;
    type?: MaybeSignal<"matrix" | "saturate" | "hueRotate" | "luminanceToAlpha">;
    values?: MaybeSignal<string>;
}

/** Attributes of the SVG `<feComponentTransfer>` element. */
interface SVGFeComponentTransferAttributes extends SVGFilterPrimitiveAttributes, SVGPresentationAttributes {
    in?: MaybeSignal<FilterIn>;
}

/** Attributes of the SVG `<feFuncR>`, `<feFuncG>`, `<feFuncB>` and `<feFuncA>` elements. */
interface SVGFeFuncAttributes extends SVGCoreAttributes {
    type?: MaybeSignal<"identity" | "table" | "discrete" | "linear" | "gamma">;
    tableValues?: MaybeSignal<string>;
    slope?: MaybeSignal<number | string>;
    intercept?: MaybeSignal<number | string>;
    amplitude?: MaybeSignal<number | string>;
    exponent?: MaybeSignal<number | string>;
    offset?: MaybeSignal<number | string>;
}

/** Attributes of the SVG `<feComposite>` element. */
interface SVGFeCompositeAttributes extends SVGFilterPrimitiveAttributes, SVGPresentationAttributes {
    in?: MaybeSignal<FilterIn>;
    in2?: MaybeSignal<FilterIn>;
    operator?: MaybeSignal<"over" | "in" | "out" | "atop" | "xor" | "lighter" | "arithmetic">;
    k1?: MaybeSignal<number | string>;
    k2?: MaybeSignal<number | string>;
    k3?: MaybeSignal<number | string>;
    k4?: MaybeSignal<number | string>;
}

/** Attributes of the SVG `<feConvolveMatrix>` element. */
interface SVGFeConvolveMatrixAttributes extends SVGFilterPrimitiveAttributes, SVGPresentationAttributes {
    in?: MaybeSignal<FilterIn>;
    order?: MaybeSignal<string>;
    kernelMatrix?: MaybeSignal<string>;
    divisor?: MaybeSignal<number | string>;
    bias?: MaybeSignal<number | string>;
    targetX?: MaybeSignal<number>;
    targetY?: MaybeSignal<number>;
    edgeMode?: MaybeSignal<"duplicate" | "wrap" | "none">;
    preserveAlpha?: MaybeSignal<boolean | "true" | "false">;
}

/** Attributes of the SVG `<feDiffuseLighting>` element. */
interface SVGFeDiffuseLightingAttributes extends SVGFilterPrimitiveAttributes, SVGPresentationAttributes {
    in?: MaybeSignal<FilterIn>;
    surfaceScale?: MaybeSignal<number | string>;
    diffuseConstant?: MaybeSignal<number | string>;
    "lighting-color"?: MaybeSignal<SVGColor>;
    lightingColor?: MaybeSignal<SVGColor>;
}

/** Attributes of the SVG `<feDisplacementMap>` element. */
interface SVGFeDisplacementMapAttributes extends SVGFilterPrimitiveAttributes, SVGPresentationAttributes {
    in?: MaybeSignal<FilterIn>;
    in2?: MaybeSignal<FilterIn>;
    scale?: MaybeSignal<number | string>;
    xChannelSelector?: MaybeSignal<"R" | "G" | "B" | "A">;
    yChannelSelector?: MaybeSignal<"R" | "G" | "B" | "A">;
}

/** Attributes of the SVG `<feDropShadow>` element. */
interface SVGFeDropShadowAttributes extends SVGFilterPrimitiveAttributes, SVGPresentationAttributes {
    in?: MaybeSignal<FilterIn>;
    dx?: MaybeSignal<number | string>;
    dy?: MaybeSignal<number | string>;
    stdDeviation?: MaybeSignal<number | string>;
    "flood-color"?: MaybeSignal<SVGColor>;
    floodColor?: MaybeSignal<SVGColor>;
    "flood-opacity"?: MaybeSignal<number | string>;
    floodOpacity?: MaybeSignal<number | string>;
}

/** Attributes of the SVG `<feFlood>` element. */
interface SVGFeFloodAttributes extends SVGFilterPrimitiveAttributes, SVGPresentationAttributes {
    "flood-color"?: MaybeSignal<SVGColor>;
    floodColor?: MaybeSignal<SVGColor>;
    "flood-opacity"?: MaybeSignal<number | string>;
    floodOpacity?: MaybeSignal<number | string>;
}

/** Attributes of the SVG `<feGaussianBlur>` element. */
interface SVGFeGaussianBlurAttributes extends SVGFilterPrimitiveAttributes, SVGPresentationAttributes {
    in?: MaybeSignal<FilterIn>;
    stdDeviation?: MaybeSignal<number | string>;
    edgeMode?: MaybeSignal<"duplicate" | "wrap" | "none">;
}

/** Attributes of the SVG `<feImage>` element. */
interface SVGFeImageAttributes extends SVGFilterPrimitiveAttributes, SVGPresentationAttributes {
    href?: MaybeSignal<string>;
    "xlink:href"?: MaybeSignal<string>;
    preserveAspectRatio?: MaybeSignal<PreserveAspectRatio>;
    crossorigin?: MaybeSignal<CrossOrigin>;
}

/** Attributes of the SVG `<feMerge>` element. */
interface SVGFeMergeAttributes extends SVGFilterPrimitiveAttributes, SVGPresentationAttributes { }

/** Attributes of the SVG `<feMergeNode>` element. */
interface SVGFeMergeNodeAttributes extends SVGCoreAttributes {
    in?: MaybeSignal<FilterIn>;
}

/** Attributes of the SVG `<feMorphology>` element. */
interface SVGFeMorphologyAttributes extends SVGFilterPrimitiveAttributes, SVGPresentationAttributes {
    in?: MaybeSignal<FilterIn>;
    operator?: MaybeSignal<"erode" | "dilate">;
    radius?: MaybeSignal<number | string>;
}

/** Attributes of the SVG `<feOffset>` element. */
interface SVGFeOffsetAttributes extends SVGFilterPrimitiveAttributes, SVGPresentationAttributes {
    in?: MaybeSignal<FilterIn>;
    dx?: MaybeSignal<number | string>;
    dy?: MaybeSignal<number | string>;
}

/** Attributes of the SVG `<feSpecularLighting>` element. */
interface SVGFeSpecularLightingAttributes extends SVGFilterPrimitiveAttributes, SVGPresentationAttributes {
    in?: MaybeSignal<FilterIn>;
    surfaceScale?: MaybeSignal<number | string>;
    specularConstant?: MaybeSignal<number | string>;
    specularExponent?: MaybeSignal<number | string>;
    "lighting-color"?: MaybeSignal<SVGColor>;
    lightingColor?: MaybeSignal<SVGColor>;
}

/** Attributes of the SVG `<feTile>` element. */
interface SVGFeTileAttributes extends SVGFilterPrimitiveAttributes, SVGPresentationAttributes {
    in?: MaybeSignal<FilterIn>;
}

/** Attributes of the SVG `<feTurbulence>` element. */
interface SVGFeTurbulenceAttributes extends SVGFilterPrimitiveAttributes, SVGPresentationAttributes {
    baseFrequency?: MaybeSignal<number | string>;
    numOctaves?: MaybeSignal<number>;
    seed?: MaybeSignal<number>;
    stitchTiles?: MaybeSignal<"stitch" | "noStitch">;
    type?: MaybeSignal<"fractalNoise" | "turbulence">;
}

// Light source elements
/** Attributes of the SVG `<feDistantLight>` element. */
interface SVGFeDistantLightAttributes extends SVGCoreAttributes {
    azimuth?: MaybeSignal<number | string>;
    elevation?: MaybeSignal<number | string>;
}

/** Attributes of the SVG `<fePointLight>` element. */
interface SVGFePointLightAttributes extends SVGCoreAttributes {
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    z?: MaybeSignal<number | string>;
}

/** Attributes of the SVG `<feSpotLight>` element. */
interface SVGFeSpotLightAttributes extends SVGCoreAttributes {
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    z?: MaybeSignal<number | string>;
    pointsAtX?: MaybeSignal<number | string>;
    pointsAtY?: MaybeSignal<number | string>;
    pointsAtZ?: MaybeSignal<number | string>;
    specularExponent?: MaybeSignal<number | string>;
    limitingConeAngle?: MaybeSignal<number | string>;
}

// =============================================================================
// ANIMATION ELEMENTS (with href support)
// =============================================================================

/** Timing attributes of SVG animation elements: `begin`, `dur`, `end`, `repeatCount` and more. */
interface SVGAnimationTimingAttributes {
    begin?: MaybeSignal<string>;
    dur?: MaybeSignal<string>;
    end?: MaybeSignal<string>;
    min?: MaybeSignal<string>;
    max?: MaybeSignal<string>;
    restart?: MaybeSignal<"always" | "whenNotActive" | "never">;
    repeatCount?: MaybeSignal<number | "indefinite">;
    repeatDur?: MaybeSignal<string>;
    fill?: MaybeSignal<"freeze" | "remove">;
}

/** Value attributes of SVG animation elements: `values`, `from`, `to`, `by` and interpolation. */
interface SVGAnimationValueAttributes {
    calcMode?: MaybeSignal<"discrete" | "linear" | "paced" | "spline">;
    values?: MaybeSignal<string>;
    keyTimes?: MaybeSignal<string>;
    keySplines?: MaybeSignal<string>;
    from?: MaybeSignal<string>;
    to?: MaybeSignal<string>;
    by?: MaybeSignal<string>;
}

/** Whether an SVG animation adds to the underlying value and accumulates over repeats. */
interface SVGAnimationAdditionAttributes {
    additive?: MaybeSignal<"replace" | "sum">;
    accumulate?: MaybeSignal<"none" | "sum">;
}

/** The element an SVG animation targets (`href`); by default, its parent. */
interface SVGAnimationTargetAttributes {
    href?: MaybeSignal<string>;
    "xlink:href"?: MaybeSignal<string>;
}

/** Attributes of the SVG `<animate>` element. */
interface SVGAnimateAttributes extends SVGCoreAttributes, SVGAnimationTimingAttributes, SVGAnimationValueAttributes, SVGAnimationAdditionAttributes, SVGAnimationTargetAttributes, SVGAnimationTarget {
    attributeName?: MaybeSignal<string>;
    attributeType?: MaybeSignal<"CSS" | "XML" | "auto">;
}

/** Attributes of the SVG `<animateMotion>` element. */
interface SVGAnimateMotionAttributes extends SVGCoreAttributes, SVGAnimationTimingAttributes, SVGAnimationValueAttributes, SVGAnimationAdditionAttributes, SVGAnimationTargetAttributes, SVGAnimationTarget {
    path?: MaybeSignal<string>;
    keyPoints?: MaybeSignal<string>;
    rotate?: MaybeSignal<"auto" | "auto-reverse" | number | string>;
    origin?: MaybeSignal<string>;
}

/** Attributes of the SVG `<animateTransform>` element. */
interface SVGAnimateTransformAttributes extends SVGCoreAttributes, SVGAnimationTimingAttributes, SVGAnimationValueAttributes, SVGAnimationAdditionAttributes, SVGAnimationTargetAttributes, SVGAnimationTarget {
    attributeName?: MaybeSignal<string>;
    type?: MaybeSignal<"translate" | "scale" | "rotate" | "skewX" | "skewY">;
}

/** Attributes of the SVG `<mpath>` element. */
interface SVGMpathAttributes extends SVGCoreAttributes {
    href?: MaybeSignal<string>;
    "xlink:href"?: MaybeSignal<string>;
}

/** Attributes of the SVG `<set>` element. */
interface SVGSetAttributes extends SVGCoreAttributes, SVGAnimationTimingAttributes, SVGAnimationTargetAttributes, SVGAnimationTarget {
    attributeName?: MaybeSignal<string>;
    to?: MaybeSignal<string>;
}

// Descriptive Elements
/** Attributes of the SVG `<desc>` element. */
interface SVGDescAttributes extends SVGCoreAttributes { }
/** Attributes of the SVG `<title>` element. */
interface SVGTitleAttributes extends SVGCoreAttributes { }
/** Attributes of the SVG `<metadata>` element. */
interface SVGMetadataAttributes extends SVGCoreAttributes { }

// =============================================================================
// SVG ELEMENT PROPS MAP
// =============================================================================

/** Maps each SVG tag name to the attribute type its factory accepts. */
interface SVGElementPropsMap {
    svg: SVGSvgAttributes;
    g: SVGGAttributes;
    defs: SVGDefsAttributes;
    symbol: SVGSymbolAttributes;
    use: SVGUseAttributes;
    image: SVGImageAttributes;
    switch: SVGSwitchAttributes;
    foreignObject: SVGForeignObjectAttributes;
    a: SVGAAttributes;
    view: SVGViewAttributes;

    // Shapes
    rect: SVGRectAttributes;
    circle: SVGCircleAttributes;
    ellipse: SVGEllipseAttributes;
    line: SVGLineAttributes;
    polyline: SVGPolylineAttributes;
    polygon: SVGPolygonAttributes;
    path: SVGPathAttributes;

    // Text
    text: SVGTextAttributes;
    tspan: SVGTspanAttributes;
    textPath: SVGTextPathAttributes;

    // Gradients
    linearGradient: SVGLinearGradientAttributes;
    radialGradient: SVGRadialGradientAttributes;
    stop: SVGStopAttributes;
    pattern: SVGPatternAttributes;

    // Clipping & Masking
    clipPath: SVGClipPathAttributes;
    mask: SVGMaskAttributes;
    marker: SVGMarkerAttributes;

    // Filters
    filter: SVGFilterAttributes;
    feBlend: SVGFeBlendAttributes;
    feColorMatrix: SVGFeColorMatrixAttributes;
    feComponentTransfer: SVGFeComponentTransferAttributes;
    feFuncR: SVGFeFuncAttributes;
    feFuncG: SVGFeFuncAttributes;
    feFuncB: SVGFeFuncAttributes;
    feFuncA: SVGFeFuncAttributes;
    feComposite: SVGFeCompositeAttributes;
    feConvolveMatrix: SVGFeConvolveMatrixAttributes;
    feDiffuseLighting: SVGFeDiffuseLightingAttributes;
    feDisplacementMap: SVGFeDisplacementMapAttributes;
    feDropShadow: SVGFeDropShadowAttributes;
    feFlood: SVGFeFloodAttributes;
    feGaussianBlur: SVGFeGaussianBlurAttributes;
    feImage: SVGFeImageAttributes;
    feMerge: SVGFeMergeAttributes;
    feMergeNode: SVGFeMergeNodeAttributes;
    feMorphology: SVGFeMorphologyAttributes;
    feOffset: SVGFeOffsetAttributes;
    feSpecularLighting: SVGFeSpecularLightingAttributes;
    feTile: SVGFeTileAttributes;
    feTurbulence: SVGFeTurbulenceAttributes;
    feDistantLight: SVGFeDistantLightAttributes;
    fePointLight: SVGFePointLightAttributes;
    feSpotLight: SVGFeSpotLightAttributes;

    // Animation
    animate: SVGAnimateAttributes;
    animateMotion: SVGAnimateMotionAttributes;
    animateTransform: SVGAnimateTransformAttributes;
    mpath: SVGMpathAttributes;
    set: SVGSetAttributes;

    // Descriptive
    desc: SVGDescAttributes;
    title: SVGTitleAttributes;
    metadata: SVGMetadataAttributes;
}

// =============================================================================
// SVG CHILD TYPE
// =============================================================================



// =============================================================================
// SVG FACTORY TYPES
// =============================================================================

/** The DOM element type for an SVG tag (SVGCircleElement for "circle", ...) */
export type SVGElementOf<K extends keyof SVGElementPropsMap> = K extends keyof SVGElementTagNameMap
    ? SVGElementTagNameMap[K]
    : SVGElement;

/** Props for an SVG tag: its attributes plus element-typed event handlers */
export type SVGProps<K extends keyof SVGElementPropsMap> = SVGElementPropsMap[K] &
    (SVGElementPropsMap[K] extends SVGEventTarget ? SVGEventHandlers<SVGElementOf<K>> : unknown) &
    (SVGElementPropsMap[K] extends SVGAnimationTarget ? SVGAnimationEventHandlers<SVGElementOf<K>> : unknown);

/** What the props P of an SVG element may not hold: names the element doesn't have, and values their attributes don't take. */
type CheckSVGProps<K extends keyof SVGElementPropsMap, P> = Reject<P, Exclude<keyof P, keyof SVGProps<K>>> & OrUnknown<GrammarCheck<K, P>>;

/** An empty `{}` among the props would let a signal or a function pass as props: TypeScript then no longer asks for one they share. */
type OrUnknown<T> = [keyof T] extends [never] ? unknown : T;

/** The name of an SVG prop's attribute: `strokeWidth` → `stroke-width`, `viewBox` as it is. */
type SVGAttributeName<K> =
    K extends `on${string}` | "class" ? never
    : K extends keyof typeof CAMEL_TO_KEBAB ? (typeof CAMEL_TO_KEBAB)[K]
    : K extends `aria-${string}` ? K
    : K extends `aria${infer Rest}` ? `aria-${Lowercase<Rest>}`
    : K extends string ? K : never;
/** The text of an SVG attribute: every value as text, and none for `null`. */
type SVGAttributeText<V> = V extends Signal<infer U> ? SVGAttributeText<U> : V extends string | number | boolean ? `${V}` : null;
/** The attributes the props of an SVG element give it: code may change all but the `id` and what a signal decides. */
type SVGAttributesOf<P> = { [X in keyof P as SVGAttributeName<X>]: Stays<X, P[X]> extends true ? SVGAttributeText<P[X]> : string | null };

/** An SVG element's DOM type, with the `id`, the classes and the attributes it was created with. */
export type SmartSVGElement<K extends keyof SVGElementPropsMap, P> = Omit<SVGWithClasses<SVGElementOf<K>, P>, AttributeMethods> &
    TypedAttributes<SVGAttributesOf<P> & ClassText<P>> &
    (P extends { id: infer I } ? { id: I extends Signal<infer U> ? (U extends string ? U : "") : I } : unknown);

/**
 * An SVG container element factory (`svg`, `g`, `defs`, …): call it with
 * props, a children callback, both, or nothing. Creates the element in the
 * SVG namespace and appends it to the current parent.
 */
export interface SVGElementFactory<K extends keyof SVGElementPropsMap> {
    <const P extends SVGProps<K>>(props: P & CheckSVGProps<K, P>, children: (() => void) & NotASignal): SmartSVGElement<K, P>;
    (children: (() => void) & NotASignal): SVGElementOf<K>;
    <const P extends SVGProps<K>>(props: P & CheckSVGProps<K, P>): SmartSVGElement<K, P>;
    (): SVGElementOf<K>;
}

/** An SVG element factory that takes props only (`circle`, `rect`, `path`, …). */
export interface SVGVoidElementFactory<K extends keyof SVGElementPropsMap> {
    (): SVGElementOf<K>;
    <const P extends SVGProps<K>>(props: P & CheckSVGProps<K, P>): SmartSVGElement<K, P>;
}

/**
 * An SVG element factory for elements that hold text (`text`, `tspan`,
 * `title`, …): pass the text (or a signal of it) with or without props.
 */
export interface SVGTextElementFactory<K extends keyof SVGElementPropsMap> {
    <const P extends SVGProps<K>>(props: P & CheckSVGProps<K, P>, text: string | number | Signal<unknown>): SmartSVGElement<K, P>;
    <const P extends SVGProps<K>>(props: P & CheckSVGProps<K, P>, children: (() => void) & NotASignal): SmartSVGElement<K, P>;
    <const P extends SVGProps<K>>(props: P & CheckSVGProps<K, P>): SmartSVGElement<K, P>;
    (text: string | number | Signal<unknown>): SVGElementOf<K>;
    (): SVGElementOf<K>;
}

// =============================================================================
// SVG ELEMENT FACTORY IMPLEMENTATION
// =============================================================================

const SVG_NS = "http://www.w3.org/2000/svg";
const XLINK_NS = "http://www.w3.org/1999/xlink";

/**
 * Map of camelCase to kebab-case for presentation attributes
 */
const CAMEL_TO_KEBAB = {
    fillOpacity: "fill-opacity",
    fillRule: "fill-rule",
    strokeOpacity: "stroke-opacity",
    strokeWidth: "stroke-width",
    strokeLinecap: "stroke-linecap",
    strokeLinejoin: "stroke-linejoin",
    strokeDasharray: "stroke-dasharray",
    strokeDashoffset: "stroke-dashoffset",
    strokeMiterlimit: "stroke-miterlimit",
    clipPath: "clip-path",
    clipRule: "clip-rule",
    colorInterpolation: "color-interpolation",
    colorInterpolationFilters: "color-interpolation-filters",
    fontFamily: "font-family",
    fontSize: "font-size",
    fontStyle: "font-style",
    fontWeight: "font-weight",
    fontVariant: "font-variant",
    fontStretch: "font-stretch",
    textAnchor: "text-anchor",
    dominantBaseline: "dominant-baseline",
    letterSpacing: "letter-spacing",
    wordSpacing: "word-spacing",
    textDecoration: "text-decoration",
    shapeRendering: "shape-rendering",
    textRendering: "text-rendering",
    imageRendering: "image-rendering",
    pointerEvents: "pointer-events",
    transformOrigin: "transform-origin",
    vectorEffect: "vector-effect",
    markerStart: "marker-start",
    markerMid: "marker-mid",
    markerEnd: "marker-end",
    stopColor: "stop-color",
    stopOpacity: "stop-opacity",
    floodColor: "flood-color",
    floodOpacity: "flood-opacity",
    lightingColor: "lighting-color",
} as const;
const KEBAB: Readonly<Record<string, string>> = CAMEL_TO_KEBAB;

/**
 * SMIL animation handlers are named after their `onbegin`-style attributes,
 * but the events they listen for are `beginEvent`, `endEvent`, `repeatEvent`.
 */
const SMIL_EVENTS: Record<string, string> = {
    begin: "beginEvent",
    end: "endEvent",
    repeat: "repeatEvent",
};

function applySVGProps(element: SVGElement, props: Record<string, unknown>): void {
    for (const [key, value] of Object.entries(props)) {
        if (key.startsWith("on") && typeof value === "function") {
            const name = key.slice(2).toLowerCase();
            element.addEventListener(SMIL_EVENTS[name] ?? name, value as EventListener);
            continue;
        }
        // ariaLabelledBy → aria-labelledby, as on HTML elements
        const attrName = KEBAB[key] ?? (/^aria[A-Z]/.test(key) ? `aria-${key.slice(4).toLowerCase()}` : key);
        const set = (v: unknown): void => {
            if (v === null || v === undefined) element.removeAttribute(attrName);
            else element.setAttributeNS(key.startsWith("xlink:") ? XLINK_NS : null, attrName, String(v));
        };
        if (isSignal(value)) effect(() => set(value.value));
        else set(value);
    }
}

/** Run a children callback, and append what it creates once it is done. */
function renderSVGChildren(element: SVGElement, children: () => void, adopted: boolean): void {
    const nodes: Node[] = [];
    const captureCtx: ExecutionContext = { appendChild: (node) => (nodes.push(node), node) };
    // Hydrating: adopted children stay in place, new ones are captured
    if (adopted) hydration?.share(captureCtx, element);
    pushExecutionContext(captureCtx);
    try {
        children();
    } finally {
        popExecutionContext();
    }
    for (const node of nodes) element.appendChild(node);
}

function createSVGElement<K extends keyof SVGElementPropsMap>(
    tag: string
): SVGElementFactory<K> {
    return ((
        arg1?: SVGProps<K> | (() => void),
        arg2?: () => void
    ): SVGElement => {
        // Hydrating: adopt the server's node instead of creating one
        const claimed = hydration !== undefined ? (hydration.claim(tag, SVG_NS) as SVGElement | null) : null;
        const element = claimed ?? document.createElementNS(SVG_NS, tag);

        let props: Record<string, unknown> | null = null;
        let childrenFn: (() => void) | null = null;

        if (typeof arg1 === "function") {
            childrenFn = arg1;
        } else if (arg1) {
            props = arg1 as Record<string, unknown>;
            if (typeof arg2 === "function") {
                childrenFn = arg2;
            }
        }

        if (props) {
            applySVGProps(element, props);
        }

        if (childrenFn) {
            renderSVGChildren(element, childrenFn, claimed !== null);
        }

        if (claimed === null) getCurrentExecutionContext().appendChild(element);
        else hydration?.close(element);
        return element;
    }) as SVGElementFactory<K>;
}

function createSVGVoidElement<K extends keyof SVGElementPropsMap>(
    tag: string
): SVGVoidElementFactory<K> {
    return ((props?: SVGProps<K>): SVGElement => {
        // Hydrating: adopt the server's node instead of creating one
        const claimed = hydration !== undefined ? (hydration.claim(tag, SVG_NS) as SVGElement | null) : null;
        const element = claimed ?? document.createElementNS(SVG_NS, tag);
        if (props) {
            applySVGProps(element, props as Record<string, unknown>);
        }
        if (claimed === null) getCurrentExecutionContext().appendChild(element);
        else hydration?.close(element);
        return element;
    }) as SVGVoidElementFactory<K>;
}

/** Write an SVG text element's text, unless hydration found it already there. */
function setSVGText(element: SVGElement, text: string): void {
    if (hydration !== undefined && hydration.text(element, text)) return;
    element.textContent = text;
}

function createSVGTextElement<K extends keyof SVGElementPropsMap>(
    tag: string
): SVGTextElementFactory<K> {
    return ((
        arg1?: SVGProps<K> | string | number | Signal<unknown>,
        arg2?: string | number | Signal<unknown> | (() => void)
    ): SVGElement => {
        // Hydrating: adopt the server's node instead of creating one
        const claimed = hydration !== undefined ? (hydration.claim(tag, SVG_NS) as SVGElement | null) : null;
        const element = claimed ?? document.createElementNS(SVG_NS, tag);

        if (typeof arg1 === "string" || typeof arg1 === "number") {
            setSVGText(element, String(arg1));
        } else if (isSignal(arg1)) {
            effect(() => setSVGText(element, String(arg1.value)));
        } else if (arg1) {
            applySVGProps(element, arg1 as Record<string, unknown>);

            if (typeof arg2 === "string" || typeof arg2 === "number") {
                setSVGText(element, String(arg2));
            } else if (isSignal(arg2)) {
                effect(() => setSVGText(element, String(arg2.value)));
            } else if (typeof arg2 === "function") {
                renderSVGChildren(element, arg2, claimed !== null);
            }
        }

        if (claimed === null) getCurrentExecutionContext().appendChild(element);
        else hydration?.close(element);
        return element;
    }) as SVGTextElementFactory<K>;
}

// =============================================================================
// SVG ELEMENT EXPORTS
// =============================================================================

// Root & Container Elements
/**
 * SVG Root definition.
 *
 * @example
 * ```ts
 * import { path, svg } from "fia/svg";
 * svg({ ariaHidden: true, viewBox: "0 0 24 24", width: 24, height: 24 }, () => { path({ d: "M4 12h16" }) })
 * ```
 *
 * @example
 * ```ts
 * import { circle, svg } from "fia/svg";
 * svg({ ariaHidden: true, viewBox: "0 0 100 100", role: "img", ariaLabel: "Dot" }, () => { circle({ cx: 50, cy: 50, r: 40 }) })
 * ```
 */
export const svg: SVGElementFactory<"svg"> = /*#__PURE__*/ createSVGElement<"svg">("svg");
/**
 * Group container definition.
 *
 * @example
 * ```ts
 * import { g, rect, svg } from "fia/svg";
 * svg({ ariaHidden: true }, () => { g({ transform: "translate(10 10)" }, () => { rect({ width: 10, height: 10 }) }) })
 * ```
 *
 * @example
 * ```ts
 * import { g, line, svg } from "fia/svg";
 * svg({ ariaHidden: true }, () => { g({ fill: "none", stroke: "black", strokeWidth: 2 }, () => { line({ x1: 0, y1: 0, x2: 50, y2: 50 }) }) })
 * ```
 */
export const g: SVGElementFactory<"g"> = /*#__PURE__*/ createSVGElement<"g">("g");
/**
 * Definitions container.
 *
 * @example
 * ```ts
 * import { defs, linearGradient, stop, svg } from "fia/svg";
 * svg({ ariaHidden: true }, () => { defs(() => { linearGradient({ id: "fade" }, () => { stop({ offset: "0%", stopColor: "white" }); stop({ offset: "100%", stopColor: "black" }) }) }) })
 * ```
 *
 * @example
 * ```ts
 * import { circle, defs, svg, symbol } from "fia/svg";
 * svg({ ariaHidden: true }, () => { defs({ id: "shapes" }, () => { symbol({ id: "dot" }, () => { circle({ cx: 5, cy: 5, r: 5 }) }) }) })
 * ```
 */
export const defs: SVGElementFactory<"defs"> = /*#__PURE__*/ createSVGElement<"defs">("defs");
/**
 * Symbol definition.
 *
 * @example
 * ```ts
 * import { circle, defs, symbol } from "fia/svg";
 * defs(() => { symbol({ id: "dot", viewBox: "0 0 10 10" }, () => { circle({ cx: 5, cy: 5, r: 5 }) }) })
 * ```
 *
 * @example
 * ```ts
 * import { path, symbol } from "fia/svg";
 * symbol({ id: "star" }, () => { path({ d: "M0 0 L10 10" }) })
 * ```
 */
export const symbol: SVGElementFactory<"symbol"> = /*#__PURE__*/ createSVGElement<"symbol">("symbol");
/**
 * Use element (instantiation).
 *
 * @example
 * ```ts
 * import { svg, use } from "fia/svg";
 * svg({ ariaHidden: true }, () => { use({ href: "#dot", x: 10, y: 10 }) })
 * ```
 *
 * @example
 * ```ts
 * import { use } from "fia/svg";
 * use({ href: "#star", width: 24, height: 24 })
 * ```
 */
export const use: SVGVoidElementFactory<"use"> = /*#__PURE__*/ createSVGVoidElement<"use">("use");
/**
 * Image element.
 *
 * @example
 * ```ts
 * import { image } from "fia/svg";
 * image({ href: "/logo.png", width: 100, height: 50 })
 * ```
 *
 * @example
 * ```ts
 * import { image, svg } from "fia/svg";
 * svg({ ariaHidden: true }, () => { image({ href: "/photo.jpg", x: 0, y: 0, width: 200, height: 120, preserveAspectRatio: "xMidYMid slice" }) })
 * ```
 */
export const image: SVGVoidElementFactory<"image"> = /*#__PURE__*/ createSVGVoidElement<"image">("image");
/**
 * Switch conditional container.
 *
 * @example
 * ```ts
 * import { rect, svgSwitch } from "fia/svg";
 * svgSwitch(() => { rect({ width: 10, height: 10 }) })
 * ```
 *
 * @example
 * ```ts
 * import { circle, svgSwitch } from "fia/svg";
 * svgSwitch({ class: "branch" }, () => { circle({ cx: 5, cy: 5, r: 5 }) })
 * ```
 */
export const svgSwitch: SVGElementFactory<"switch"> = /*#__PURE__*/ createSVGElement<"switch">("switch");
/**
 * Foreign object container.
 *
 * @example
 * ```ts
 * import { div } from "fia";
 * import { foreignObject, svg } from "fia/svg";
 * svg({ ariaHidden: true }, () => { foreignObject({ x: 0, y: 0, width: 100, height: 40 }, () => { div("Inside SVG") }) })
 * ```
 *
 * @example
 * ```ts
 * import { p, span } from "fia";
 * import { foreignObject } from "fia/svg";
 * foreignObject({ width: 120, height: 60 }, () => { p({ class: "note" }, () => { span("HTML") }) })
 * ```
 */
export const foreignObject: SVGElementFactory<"foreignObject"> = /*#__PURE__*/ createSVGElement<"foreignObject">("foreignObject");
/**
 * Anchor link.
 *
 * @example
 * ```ts
 * import { a, svg, text } from "fia/svg";
 * svg({ ariaHidden: true }, () => { a({ href: "/docs" }, () => { text({ x: 0, y: 14 }, "Docs") }) })
 * ```
 *
 * @example
 * ```ts
 * import { a, rect } from "fia/svg";
 * a({ href: "https://example.com", target: "_blank", ariaLabel: "Example" }, () => { rect({ width: 10, height: 10 }) })
 * ```
 */
export const a: SVGElementFactory<"a"> = /*#__PURE__*/ createSVGElement<"a">("a");
/**
 * View definition.
 *
 * @example
 * ```ts
 * import { view } from "fia/svg";
 * view({ id: "zoomed", viewBox: "0 0 100 50" })
 * ```
 *
 * @example
 * ```ts
 * import { svg, view } from "fia/svg";
 * svg({ ariaHidden: true }, () => { view({ id: "start", viewBox: "0 0 10 10" }) })
 * ```
 */
export const view: SVGVoidElementFactory<"view"> = /*#__PURE__*/ createSVGVoidElement<"view">("view");

// Basic Shapes
/**
 * Rectangle shape.
 *
 * @example
 * ```ts
 * import { rect } from "fia/svg";
 * rect({ x: 10, y: 10, width: 80, height: 40, rx: 4, fill: "tomato" })
 * ```
 *
 * @example
 * ```ts
 * import { rect, svg } from "fia/svg";
 * svg({ ariaHidden: true, viewBox: "0 0 100 100" }, () => { rect({ width: 100, height: 100, fill: "#eee" }) })
 * ```
 */
export const rect: SVGVoidElementFactory<"rect"> = /*#__PURE__*/ createSVGVoidElement<"rect">("rect");
/**
 * Circle shape.
 *
 * @example
 * ```ts
 * import { circle } from "fia/svg";
 * circle({ cx: 50, cy: 50, r: 40, fill: "tomato" })
 * ```
 *
 * @example
 * ```ts
 * import { circle, svg } from "fia/svg";
 * svg({ ariaHidden: true, viewBox: "0 0 100 100" }, () => { circle({ cx: 50, cy: 50, r: 40 }) })
 * ```
 */
export const circle: SVGVoidElementFactory<"circle"> = /*#__PURE__*/ createSVGVoidElement<"circle">("circle");
/**
 * Ellipse shape.
 *
 * @example
 * ```ts
 * import { ellipse } from "fia/svg";
 * ellipse({ cx: 50, cy: 25, rx: 40, ry: 20 })
 * ```
 *
 * @example
 * ```ts
 * import { ellipse, svg } from "fia/svg";
 * svg({ ariaHidden: true, viewBox: "0 0 100 50" }, () => { ellipse({ cx: 50, cy: 25, rx: 40, ry: 20, fill: "none", stroke: "black" }) })
 * ```
 */
export const ellipse: SVGVoidElementFactory<"ellipse"> = /*#__PURE__*/ createSVGVoidElement<"ellipse">("ellipse");
/**
 * Line shape.
 *
 * @example
 * ```ts
 * import { line } from "fia/svg";
 * line({ x1: 0, y1: 0, x2: 100, y2: 100, stroke: "black" })
 * ```
 *
 * @example
 * ```ts
 * import { line, svg } from "fia/svg";
 * svg({ ariaHidden: true, viewBox: "0 0 100 100" }, () => { line({ x1: 0, y1: 50, x2: 100, y2: 50, strokeWidth: 2, strokeDasharray: "4 2" }) })
 * ```
 */
export const line: SVGVoidElementFactory<"line"> = /*#__PURE__*/ createSVGVoidElement<"line">("line");
/**
 * Polyline shape.
 *
 * @example
 * ```ts
 * import { polyline } from "fia/svg";
 * polyline({ points: "0,20 20,0 40,20 60,0", fill: "none", stroke: "black" })
 * ```
 *
 * @example
 * ```ts
 * import { polyline, svg } from "fia/svg";
 * svg({ ariaHidden: true }, () => { polyline({ points: "0,0 50,50 100,0" }) })
 * ```
 */
export const polyline: SVGVoidElementFactory<"polyline"> = /*#__PURE__*/ createSVGVoidElement<"polyline">("polyline");
/**
 * Polygon shape.
 *
 * @example
 * ```ts
 * import { polygon } from "fia/svg";
 * polygon({ points: "50,0 100,100 0,100", fill: "gold" })
 * ```
 *
 * @example
 * ```ts
 * import { polygon, svg } from "fia/svg";
 * svg({ ariaHidden: true }, () => { polygon({ points: "10,10 90,10 50,90" }) })
 * ```
 */
export const polygon: SVGVoidElementFactory<"polygon"> = /*#__PURE__*/ createSVGVoidElement<"polygon">("polygon");
/**
 * Path shape.
 *
 * @example
 * ```ts
 * import { path } from "fia/svg";
 * path({ d: "M10 80 Q 52.5 10, 95 80", fill: "none", stroke: "black" })
 * ```
 *
 * @example
 * ```ts
 * import { path, svg } from "fia/svg";
 * svg({ ariaHidden: true }, () => { path({ d: "M0 0 H100" }) })
 * ```
 */
export const path: SVGVoidElementFactory<"path"> = /*#__PURE__*/ createSVGVoidElement<"path">("path");

// Text Elements
/**
 * Text element.
 *
 * @example
 * ```ts
 * import { svg, text } from "fia/svg";
 * svg({ ariaHidden: true }, () => { text({ x: 10, y: 20 }, "Hello") })
 * ```
 *
 * @example
 * ```ts
 * import { text } from "fia/svg";
 * text({ x: 0, y: 14, fontSize: 12 }, "Score: 42")
 * ```
 */
export const text: SVGTextElementFactory<"text"> = /*#__PURE__*/ createSVGTextElement<"text">("text");
/**
 * Text span element.
 *
 * @example
 * ```ts
 * import { text, tspan } from "fia/svg";
 * text({ x: 0, y: 20 }, () => { tspan({ dy: "1em" }, "Second line") })
 * ```
 *
 * @example
 * ```ts
 * import { text, tspan } from "fia/svg";
 * text({ x: 0, y: 20 }, () => { tspan({ fontWeight: "bold" }, "Bold") })
 * ```
 */
export const tspan: SVGTextElementFactory<"tspan"> = /*#__PURE__*/ createSVGTextElement<"tspan">("tspan");
/**
 * Text path element.
 *
 * @example
 * ```ts
 * import { text, textPath } from "fia/svg";
 * text({ x: 0, y: 20 }, () => { textPath({ href: "#curve" }, "Along the curve") })
 * ```
 *
 * @example
 * ```ts
 * import { textPath } from "fia/svg";
 * textPath({ href: "#curve", startOffset: "50%" }, "Middle")
 * ```
 */
export const textPath: SVGTextElementFactory<"textPath"> = /*#__PURE__*/ createSVGTextElement<"textPath">("textPath");

// Gradient Elements
/**
 * Linear gradient definition.
 *
 * @example
 * ```ts
 * import { defs, linearGradient, stop } from "fia/svg";
 * defs(() => { linearGradient({ id: "fade", x1: "0%", x2: "100%" }, () => { stop({ offset: "0%", stopColor: "white" }) }) })
 * ```
 *
 * @example
 * ```ts
 * import { linearGradient, stop, svg } from "fia/svg";
 * svg({ ariaHidden: true }, () => { linearGradient({ id: "vertical", x1: 0, y1: 0, x2: 0, y2: 1 }, () => { stop({ offset: "50%", stopColor: "red" }) }) })
 * ```
 */
export const linearGradient: SVGElementFactory<"linearGradient"> = /*#__PURE__*/ createSVGElement<"linearGradient">("linearGradient");
/**
 * Radial gradient definition.
 *
 * @example
 * ```ts
 * import { defs, radialGradient, stop } from "fia/svg";
 * defs(() => { radialGradient({ id: "glow" }, () => { stop({ offset: "0%", stopColor: "white", stopOpacity: 1 }) }) })
 * ```
 *
 * @example
 * ```ts
 * import { radialGradient, stop, svg } from "fia/svg";
 * svg({ ariaHidden: true }, () => { radialGradient({ id: "spot", cx: "50%", cy: "50%", r: "50%" }, () => { stop({ offset: "100%", stopColor: "black" }) }) })
 * ```
 */
export const radialGradient: SVGElementFactory<"radialGradient"> = /*#__PURE__*/ createSVGElement<"radialGradient">("radialGradient");
/**
 * Gradient stop definition.
 *
 * @example
 * ```ts
 * import { linearGradient, stop } from "fia/svg";
 * linearGradient({ id: "fade" }, () => { stop({ offset: "0%", stopColor: "white" }); stop({ offset: "100%", stopColor: "black" }) })
 * ```
 *
 * @example
 * ```ts
 * import { radialGradient, stop } from "fia/svg";
 * radialGradient({ id: "glow" }, () => { stop({ offset: "50%", stopColor: "gold", stopOpacity: 0.5 }) })
 * ```
 */
export const stop: SVGVoidElementFactory<"stop"> = /*#__PURE__*/ createSVGVoidElement<"stop">("stop");
/**
 * Pattern definition.
 *
 * @example
 * ```ts
 * import { circle, defs, pattern } from "fia/svg";
 * defs(() => { pattern({ id: "dots", width: 10, height: 10, patternUnits: "userSpaceOnUse" }, () => { circle({ cx: 5, cy: 5, r: 2 }) }) })
 * ```
 *
 * @example
 * ```ts
 * import { rect, svg } from "fia/svg";
 * svg({ ariaHidden: true }, () => { rect({ width: 100, height: 100, fill: "url(#dots)" }) })
 * ```
 */
export const pattern: SVGElementFactory<"pattern"> = /*#__PURE__*/ createSVGElement<"pattern">("pattern");

// Clipping & Masking
/**
 * Clip path definition.
 *
 * @example
 * ```ts
 * import { circle, clipPath, defs } from "fia/svg";
 * defs(() => { clipPath({ id: "round" }, () => { circle({ cx: 50, cy: 50, r: 40 }) }) })
 * ```
 *
 * @example
 * ```ts
 * import { g, rect, svg } from "fia/svg";
 * svg({ ariaHidden: true }, () => { g({ clipPath: "url(#round)" }, () => { rect({ width: 100, height: 100 }) }) })
 * ```
 */
export const clipPath: SVGElementFactory<"clipPath"> = /*#__PURE__*/ createSVGElement<"clipPath">("clipPath");
/**
 * Mask definition.
 *
 * @example
 * ```ts
 * import { rect, svg, svgMask } from "fia/svg";
 * svg({ ariaHidden: true }, () => { svgMask({ id: "hole" }, () => { rect({ width: 100, height: 100, fill: "white" }) }) })
 * ```
 *
 * @example
 * ```ts
 * import { circle, svgMask } from "fia/svg";
 * svgMask(() => { circle({ cx: 50, cy: 50, r: 20, fill: "black" }) })
 * ```
 */
export const svgMask: SVGElementFactory<"mask"> = /*#__PURE__*/ createSVGElement<"mask">("mask");
/**
 * Marker definition.
 *
 * @example
 * ```ts
 * import { defs, marker, path } from "fia/svg";
 * defs(() => { marker({ id: "arrow", markerWidth: 10, markerHeight: 10, refX: 5, refY: 5 }, () => { path({ d: "M0 0 L10 5 L0 10 z" }) }) })
 * ```
 *
 * @example
 * ```ts
 * import { line, svg } from "fia/svg";
 * svg({ ariaHidden: true }, () => { line({ x1: 0, y1: 0, x2: 50, y2: 0, markerEnd: "url(#arrow)" }) })
 * ```
 */
export const marker: SVGElementFactory<"marker"> = /*#__PURE__*/ createSVGElement<"marker">("marker");

// Filter Elements
/**
 * Filter definition.
 *
 * @example
 * ```ts
 * import { defs, feGaussianBlur, svgFilter } from "fia/svg";
 * defs(() => { svgFilter({ id: "soft" }, () => { feGaussianBlur({ stdDeviation: 2 }) }) })
 * ```
 *
 * @example
 * ```ts
 * import { defs, feDropShadow, svgFilter } from "fia/svg";
 * defs(() => { svgFilter({ id: "shadow" }, () => { feDropShadow({ dx: 2, dy: 2, stdDeviation: 1 }) }) })
 * ```
 */
export const svgFilter: SVGElementFactory<"filter"> = /*#__PURE__*/ createSVGElement<"filter">("filter");
/**
 * Blend filter.
 *
 * @example
 * ```ts
 * import { feBlend, svgFilter } from "fia/svg";
 * svgFilter(() => { feBlend({ in: "SourceGraphic", in2: "BackgroundImage", mode: "multiply" }) })
 * ```
 *
 * @example
 * ```ts
 * import { feBlend, svgFilter } from "fia/svg";
 * svgFilter(() => { feBlend({ in: "blur", in2: "SourceGraphic" }) })
 * ```
 */
export const feBlend: SVGVoidElementFactory<"feBlend"> = /*#__PURE__*/ createSVGVoidElement<"feBlend">("feBlend");
/**
 * Color matrix filter.
 *
 * @example
 * ```ts
 * import { feColorMatrix, svgFilter } from "fia/svg";
 * svgFilter(() => { feColorMatrix({ type: "saturate", values: "0.5" }) })
 * ```
 *
 * @example
 * ```ts
 * import { feColorMatrix, svgFilter } from "fia/svg";
 * svgFilter(() => { feColorMatrix({ type: "hueRotate", values: "90" }) })
 * ```
 */
export const feColorMatrix: SVGVoidElementFactory<"feColorMatrix"> = /*#__PURE__*/ createSVGVoidElement<"feColorMatrix">("feColorMatrix");
/**
 * Component transfer filter.
 *
 * @example
 * ```ts
 * import { feComponentTransfer, feFuncA, svgFilter } from "fia/svg";
 * svgFilter({ id: "fade" }, () => { feComponentTransfer(() => { feFuncA({ type: "linear", slope: 0.5 }) }) })
 * ```
 *
 * @example
 * ```ts
 * import { feComponentTransfer, feFuncR, svgFilter } from "fia/svg";
 * svgFilter({ id: "contrast" }, () => { feComponentTransfer(() => { feFuncR({ type: "table", tableValues: "0 1" }) }) })
 * ```
 */
export const feComponentTransfer: SVGElementFactory<"feComponentTransfer"> = /*#__PURE__*/ createSVGElement<"feComponentTransfer">("feComponentTransfer");
/**
 * Function R filter.
 *
 * @example
 * ```ts
 * import { feComponentTransfer, feFuncR } from "fia/svg";
 * feComponentTransfer(() => { feFuncR({ type: "linear", slope: 0.5 }) })
 * ```
 *
 * @example
 * ```ts
 * import { feComponentTransfer, feFuncR } from "fia/svg";
 * feComponentTransfer(() => { feFuncR({ type: "gamma", amplitude: 1, exponent: 2, offset: 0 }) })
 * ```
 */
export const feFuncR: SVGVoidElementFactory<"feFuncR"> = /*#__PURE__*/ createSVGVoidElement<"feFuncR">("feFuncR");
/**
 * Function G filter.
 *
 * @example
 * ```ts
 * import { feComponentTransfer, feFuncG } from "fia/svg";
 * feComponentTransfer(() => { feFuncG({ type: "linear", slope: 0.5 }) })
 * ```
 *
 * @example
 * ```ts
 * import { feComponentTransfer, feFuncG } from "fia/svg";
 * feComponentTransfer(() => { feFuncG({ type: "discrete", tableValues: "0 1" }) })
 * ```
 */
export const feFuncG: SVGVoidElementFactory<"feFuncG"> = /*#__PURE__*/ createSVGVoidElement<"feFuncG">("feFuncG");
/**
 * Function B filter.
 *
 * @example
 * ```ts
 * import { feComponentTransfer, feFuncB } from "fia/svg";
 * feComponentTransfer(() => { feFuncB({ type: "linear", slope: 0.5 }) })
 * ```
 *
 * @example
 * ```ts
 * import { feComponentTransfer, feFuncB } from "fia/svg";
 * feComponentTransfer(() => { feFuncB({ type: "gamma", amplitude: 1, exponent: 2, offset: 0 }) })
 * ```
 */
export const feFuncB: SVGVoidElementFactory<"feFuncB"> = /*#__PURE__*/ createSVGVoidElement<"feFuncB">("feFuncB");
/**
 * Function A filter.
 *
 * @example
 * ```ts
 * import { feComponentTransfer, feFuncA } from "fia/svg";
 * feComponentTransfer(() => { feFuncA({ type: "linear", slope: 0.5 }) })
 * ```
 *
 * @example
 * ```ts
 * import { feComponentTransfer, feFuncA } from "fia/svg";
 * feComponentTransfer(() => { feFuncA({ type: "table", tableValues: "0 1" }) })
 * ```
 */
export const feFuncA: SVGVoidElementFactory<"feFuncA"> = /*#__PURE__*/ createSVGVoidElement<"feFuncA">("feFuncA");
/**
 * Composite filter.
 *
 * @example
 * ```ts
 * import { feComposite, svgFilter } from "fia/svg";
 * svgFilter(() => { feComposite({ in: "SourceGraphic", in2: "blur", operator: "in" }) })
 * ```
 *
 * @example
 * ```ts
 * import { feComposite, svgFilter } from "fia/svg";
 * svgFilter(() => { feComposite({ in: "A", in2: "B", operator: "arithmetic", k2: 1, k3: 1 }) })
 * ```
 */
export const feComposite: SVGVoidElementFactory<"feComposite"> = /*#__PURE__*/ createSVGVoidElement<"feComposite">("feComposite");
/**
 * Convolve matrix filter.
 *
 * @example
 * ```ts
 * import { feConvolveMatrix, svgFilter } from "fia/svg";
 * svgFilter(() => { feConvolveMatrix({ order: "3", kernelMatrix: "0 1 0 1 1 1 0 1 0" }) })
 * ```
 *
 * @example
 * ```ts
 * import { feConvolveMatrix, svgFilter } from "fia/svg";
 * svgFilter(() => { feConvolveMatrix({ order: "2", kernelMatrix: "1 0 0 -1" }) })
 * ```
 */
export const feConvolveMatrix: SVGVoidElementFactory<"feConvolveMatrix"> = /*#__PURE__*/ createSVGVoidElement<"feConvolveMatrix">("feConvolveMatrix");
/**
 * Diffuse lighting filter.
 *
 * @example
 * ```ts
 * import { feDiffuseLighting, fePointLight, svgFilter } from "fia/svg";
 * svgFilter({ id: "relief" }, () => { feDiffuseLighting({ surfaceScale: 2, lightingColor: "white" }, () => { fePointLight({ x: 10, y: 10, z: 20 }) }) })
 * ```
 *
 * @example
 * ```ts
 * import { feDiffuseLighting, feDistantLight, svgFilter } from "fia/svg";
 * svgFilter(() => { feDiffuseLighting({ surfaceScale: 1 }, () => { feDistantLight({ azimuth: 45, elevation: 60 }) }) })
 * ```
 */
export const feDiffuseLighting: SVGElementFactory<"feDiffuseLighting"> = /*#__PURE__*/ createSVGElement<"feDiffuseLighting">("feDiffuseLighting");
/**
 * Displacement map filter.
 *
 * @example
 * ```ts
 * import { feDisplacementMap, svgFilter } from "fia/svg";
 * svgFilter(() => { feDisplacementMap({ in: "SourceGraphic", in2: "noise", scale: 10 }) })
 * ```
 *
 * @example
 * ```ts
 * import { feDisplacementMap, svgFilter } from "fia/svg";
 * svgFilter(() => { feDisplacementMap({ in: "blur", in2: "turbulence", scale: 5, xChannelSelector: "R" }) })
 * ```
 */
export const feDisplacementMap: SVGVoidElementFactory<"feDisplacementMap"> = /*#__PURE__*/ createSVGVoidElement<"feDisplacementMap">("feDisplacementMap");
/**
 * Drop shadow filter.
 *
 * @example
 * ```ts
 * import { feDropShadow, svgFilter } from "fia/svg";
 * svgFilter(() => { feDropShadow({ dx: 2, dy: 2, stdDeviation: 1, floodColor: "black" }) })
 * ```
 *
 * @example
 * ```ts
 * import { feDropShadow, svgFilter } from "fia/svg";
 * svgFilter(() => { feDropShadow({ dx: 0, dy: 4, stdDeviation: 3, floodOpacity: 0.4 }) })
 * ```
 */
export const feDropShadow: SVGVoidElementFactory<"feDropShadow"> = /*#__PURE__*/ createSVGVoidElement<"feDropShadow">("feDropShadow");
/**
 * Flood filter.
 *
 * @example
 * ```ts
 * import { feFlood, svgFilter } from "fia/svg";
 * svgFilter(() => { feFlood({ floodColor: "tomato", floodOpacity: 0.5 }) })
 * ```
 *
 * @example
 * ```ts
 * import { feFlood, svgFilter } from "fia/svg";
 * svgFilter(() => { feFlood({ floodColor: "#0af", result: "tint" }) })
 * ```
 */
export const feFlood: SVGVoidElementFactory<"feFlood"> = /*#__PURE__*/ createSVGVoidElement<"feFlood">("feFlood");
/**
 * Gaussian blur filter.
 *
 * @example
 * ```ts
 * import { feGaussianBlur, svgFilter } from "fia/svg";
 * svgFilter(() => { feGaussianBlur({ in: "SourceGraphic", stdDeviation: 4 }) })
 * ```
 *
 * @example
 * ```ts
 * import { feGaussianBlur, svgFilter } from "fia/svg";
 * svgFilter(() => { feGaussianBlur({ stdDeviation: "2 4" }) })
 * ```
 */
export const feGaussianBlur: SVGVoidElementFactory<"feGaussianBlur"> = /*#__PURE__*/ createSVGVoidElement<"feGaussianBlur">("feGaussianBlur");
/**
 * Image filter.
 *
 * @example
 * ```ts
 * import { feImage, svgFilter } from "fia/svg";
 * svgFilter(() => { feImage({ href: "/texture.png" }) })
 * ```
 *
 * @example
 * ```ts
 * import { feImage, svgFilter } from "fia/svg";
 * svgFilter(() => { feImage({ href: "#dot", result: "dot" }) })
 * ```
 */
export const feImage: SVGVoidElementFactory<"feImage"> = /*#__PURE__*/ createSVGVoidElement<"feImage">("feImage");
/**
 * Merge filter.
 *
 * @example
 * ```ts
 * import { feMerge, feMergeNode, svgFilter } from "fia/svg";
 * svgFilter(() => { feMerge(() => { feMergeNode({ in: "blur" }); feMergeNode({ in: "SourceGraphic" }) }) })
 * ```
 *
 * @example
 * ```ts
 * import { feMerge, feMergeNode } from "fia/svg";
 * feMerge({ class: "stack" }, () => { feMergeNode({ in: "shadow" }) })
 * ```
 */
export const feMerge: SVGElementFactory<"feMerge"> = /*#__PURE__*/ createSVGElement<"feMerge">("feMerge");
/**
 * Merge node filter.
 *
 * @example
 * ```ts
 * import { feMerge, feMergeNode } from "fia/svg";
 * feMerge(() => { feMergeNode({ in: "blur" }) })
 * ```
 *
 * @example
 * ```ts
 * import { feMerge, feMergeNode } from "fia/svg";
 * feMerge(() => { feMergeNode({ in: "SourceGraphic" }) })
 * ```
 */
export const feMergeNode: SVGVoidElementFactory<"feMergeNode"> = /*#__PURE__*/ createSVGVoidElement<"feMergeNode">("feMergeNode");
/**
 * Morphology filter.
 *
 * @example
 * ```ts
 * import { feMorphology, svgFilter } from "fia/svg";
 * svgFilter(() => { feMorphology({ operator: "dilate", radius: 2 }) })
 * ```
 *
 * @example
 * ```ts
 * import { feMorphology, svgFilter } from "fia/svg";
 * svgFilter(() => { feMorphology({ operator: "erode", radius: "1 2" }) })
 * ```
 */
export const feMorphology: SVGVoidElementFactory<"feMorphology"> = /*#__PURE__*/ createSVGVoidElement<"feMorphology">("feMorphology");
/**
 * Offset filter.
 *
 * @example
 * ```ts
 * import { feOffset, svgFilter } from "fia/svg";
 * svgFilter(() => { feOffset({ dx: 5, dy: 5 }) })
 * ```
 *
 * @example
 * ```ts
 * import { feOffset, svgFilter } from "fia/svg";
 * svgFilter(() => { feOffset({ in: "blur", dx: -2, dy: 0 }) })
 * ```
 */
export const feOffset: SVGVoidElementFactory<"feOffset"> = /*#__PURE__*/ createSVGVoidElement<"feOffset">("feOffset");
/**
 * Specular lighting filter.
 *
 * @example
 * ```ts
 * import { fePointLight, feSpecularLighting, svgFilter } from "fia/svg";
 * svgFilter({ id: "shine" }, () => { feSpecularLighting({ surfaceScale: 3, specularExponent: 20 }, () => { fePointLight({ x: 20, y: 20, z: 30 }) }) })
 * ```
 *
 * @example
 * ```ts
 * import { feDistantLight, feSpecularLighting, svgFilter } from "fia/svg";
 * svgFilter(() => { feSpecularLighting({ specularExponent: 10 }, () => { feDistantLight({ azimuth: 0, elevation: 45 }) }) })
 * ```
 */
export const feSpecularLighting: SVGElementFactory<"feSpecularLighting"> = /*#__PURE__*/ createSVGElement<"feSpecularLighting">("feSpecularLighting");
/**
 * Tile filter.
 *
 * @example
 * ```ts
 * import { feTile, svgFilter } from "fia/svg";
 * svgFilter(() => { feTile({ in: "pattern" }) })
 * ```
 *
 * @example
 * ```ts
 * import { feTile, svgFilter } from "fia/svg";
 * svgFilter(() => { feTile({ in: "flood", result: "tiled" }) })
 * ```
 */
export const feTile: SVGVoidElementFactory<"feTile"> = /*#__PURE__*/ createSVGVoidElement<"feTile">("feTile");
/**
 * Turbulence filter.
 *
 * @example
 * ```ts
 * import { feTurbulence, svgFilter } from "fia/svg";
 * svgFilter(() => { feTurbulence({ type: "fractalNoise", baseFrequency: 0.05, numOctaves: 2 }) })
 * ```
 *
 * @example
 * ```ts
 * import { feTurbulence, svgFilter } from "fia/svg";
 * svgFilter(() => { feTurbulence({ type: "turbulence", baseFrequency: "0.02 0.04", seed: 3 }) })
 * ```
 */
export const feTurbulence: SVGVoidElementFactory<"feTurbulence"> = /*#__PURE__*/ createSVGVoidElement<"feTurbulence">("feTurbulence");
/**
 * Distant light.
 *
 * @example
 * ```ts
 * import { feDiffuseLighting, feDistantLight } from "fia/svg";
 * feDiffuseLighting(() => { feDistantLight({ azimuth: 45, elevation: 60 }) })
 * ```
 *
 * @example
 * ```ts
 * import { feDistantLight, feSpecularLighting } from "fia/svg";
 * feSpecularLighting(() => { feDistantLight({ azimuth: 0, elevation: 30 }) })
 * ```
 */
export const feDistantLight: SVGVoidElementFactory<"feDistantLight"> = /*#__PURE__*/ createSVGVoidElement<"feDistantLight">("feDistantLight");
/**
 * Point light.
 *
 * @example
 * ```ts
 * import { feDiffuseLighting, fePointLight } from "fia/svg";
 * feDiffuseLighting(() => { fePointLight({ x: 50, y: 50, z: 20 }) })
 * ```
 *
 * @example
 * ```ts
 * import { fePointLight, feSpecularLighting } from "fia/svg";
 * feSpecularLighting(() => { fePointLight({ x: 0, y: 0, z: 40 }) })
 * ```
 */
export const fePointLight: SVGVoidElementFactory<"fePointLight"> = /*#__PURE__*/ createSVGVoidElement<"fePointLight">("fePointLight");
/**
 * Spot light.
 *
 * @example
 * ```ts
 * import { feSpecularLighting, feSpotLight } from "fia/svg";
 * feSpecularLighting(() => { feSpotLight({ x: 0, y: 0, z: 10, pointsAtX: 5, pointsAtY: 5, pointsAtZ: 0 }) })
 * ```
 *
 * @example
 * ```ts
 * import { feSpotLight } from "fia/svg";
 * feSpotLight({ x: 50, y: 50, z: 30, pointsAtX: 50, pointsAtY: 50, pointsAtZ: 0 })
 * ```
 */
export const feSpotLight: SVGElementFactory<"feSpotLight"> = /*#__PURE__*/ createSVGElement<"feSpotLight">("feSpotLight");

// Animation Elements
/**
 * Animate definition.
 *
 * @example
 * ```ts
 * import { animate } from "fia/svg";
 * animate({ attributeName: "opacity", from: "0", to: "1", dur: "1s" })
 * ```
 *
 * @example
 * ```ts
 * import { animate } from "fia/svg";
 * animate({ attributeName: "r", values: "10;40;10", dur: "2s", repeatCount: "indefinite" })
 * ```
 */
export const animate: SVGVoidElementFactory<"animate"> = /*#__PURE__*/ createSVGVoidElement<"animate">("animate");
/**
 * Animate motion definition.
 *
 * @example
 * ```ts
 * import { animateMotion, mpath } from "fia/svg";
 * animateMotion({ dur: "2s", repeatCount: "indefinite" }, () => { mpath({ href: "#track" }) })
 * ```
 *
 * @example
 * ```ts
 * import { animateMotion } from "fia/svg";
 * animateMotion({ dur: "5s", path: "M0 0 H100" })
 * ```
 */
export const animateMotion: SVGElementFactory<"animateMotion"> = /*#__PURE__*/ createSVGElement<"animateMotion">("animateMotion");
/**
 * Animate transform definition.
 *
 * @example
 * ```ts
 * import { animateTransform } from "fia/svg";
 * animateTransform({ attributeName: "transform", type: "rotate", from: "0 50 50", to: "360 50 50", dur: "2s", repeatCount: "indefinite" })
 * ```
 *
 * @example
 * ```ts
 * import { animateTransform } from "fia/svg";
 * animateTransform({ attributeName: "transform", type: "scale", values: "1;1.2;1", dur: "1s" })
 * ```
 */
export const animateTransform: SVGVoidElementFactory<"animateTransform"> = /*#__PURE__*/ createSVGVoidElement<"animateTransform">("animateTransform");
/**
 * Multi-path animation definition.
 *
 * @example
 * ```ts
 * import { animateMotion, mpath } from "fia/svg";
 * animateMotion({ dur: "2s" }, () => { mpath({ href: "#track" }) })
 * ```
 *
 * @example
 * ```ts
 * import { animateMotion, mpath } from "fia/svg";
 * animateMotion({ dur: "4s" }, () => { mpath({ href: "#route" }) })
 * ```
 */
export const mpath: SVGVoidElementFactory<"mpath"> = /*#__PURE__*/ createSVGVoidElement<"mpath">("mpath");
/**
 * Set definition.
 *
 * @example
 * ```ts
 * import { svgSet } from "fia/svg";
 * svgSet({ attributeName: "visibility", to: "visible", begin: "1s" })
 * ```
 *
 * @example
 * ```ts
 * import { svgSet } from "fia/svg";
 * svgSet({ attributeName: "fill", to: "red", dur: "0.5s" })
 * ```
 */
export const svgSet: SVGVoidElementFactory<"set"> = /*#__PURE__*/ createSVGVoidElement<"set">("set");

// Descriptive Elements
/**
 * Description definition.
 *
 * @example
 * ```ts
 * import { desc, svg } from "fia/svg";
 * svg({ role: "img", ariaLabel: "Bar chart" }, () => { desc("Bar chart of 2026 sales") })
 * ```
 *
 * @example
 * ```ts
 * import { desc, svg } from "fia/svg";
 * svg({ role: "img", ariaLabel: "Sales" }, () => { desc({ id: "summary" }, "Sales") })
 * ```
 */
export const desc: SVGTextElementFactory<"desc"> = /*#__PURE__*/ createSVGTextElement<"desc">("desc");
/**
 * Title definition.
 *
 * @example
 * ```ts
 * import { svg, svgTitle } from "fia/svg";
 * svg(() => { svgTitle("Sales 2026") })
 * ```
 *
 * @example
 * ```ts
 * import { svg, svgTitle } from "fia/svg";
 * svg({ role: "img" }, () => { svgTitle({ id: "t" }, "Sales") })
 * ```
 */
export const svgTitle: SVGTextElementFactory<"title"> = /*#__PURE__*/ createSVGTextElement<"title">("title");
/**
 * Metadata definition.
 *
 * @example
 * ```ts
 * import { metadata, svg } from "fia/svg";
 * svg({ ariaHidden: true }, () => { metadata({ id: "info" }) })
 * ```
 *
 * @example
 * ```ts
 * import { metadata, svg, svgTitle } from "fia/svg";
 * svg({ ariaHidden: true }, () => { metadata(() => { svgTitle("Chart") }) })
 * ```
 */
export const metadata: SVGElementFactory<"metadata"> = /*#__PURE__*/ createSVGElement<"metadata">("metadata");

// =============================================================================
// TYPE EXPORTS
// =============================================================================

export type {
    // Core
    SVGPresentationAttributes,
    SVGCoreAttributes,
    SVGConditionalProcessingAttributes,

    // Elements
    SVGSvgAttributes,
    SVGGAttributes,
    SVGDefsAttributes,
    SVGSymbolAttributes,
    SVGUseAttributes,
    SVGImageAttributes,
    SVGForeignObjectAttributes,
    SVGAAttributes,
    SVGViewAttributes,

    // Shapes
    SVGRectAttributes,
    SVGCircleAttributes,
    SVGEllipseAttributes,
    SVGLineAttributes,
    SVGPolylineAttributes,
    SVGPolygonAttributes,
    SVGPathAttributes,

    // Text
    SVGTextAttributes,
    SVGTspanAttributes,
    SVGTextPathAttributes,

    // Gradients
    SVGLinearGradientAttributes,
    SVGRadialGradientAttributes,
    SVGStopAttributes,
    SVGPatternAttributes,

    // Clipping & Masking
    SVGClipPathAttributes,
    SVGMaskAttributes,
    SVGMarkerAttributes,

    // Filters
    SVGFilterAttributes,
    SVGFilterPrimitiveAttributes,
    SVGFeGaussianBlurAttributes,
    SVGFeDropShadowAttributes,
    SVGFeBlendAttributes,
    SVGFeColorMatrixAttributes,
    SVGFeCompositeAttributes,
    SVGFeOffsetAttributes,

    // Animation
    SVGAnimateAttributes,
    SVGAnimateMotionAttributes,
    SVGAnimateTransformAttributes,
    SVGSetAttributes,
};