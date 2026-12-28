/**
 * @module @fia/core/svg
 *
 * Fia SVG Elements
 *
 * Factory functions for SVG elements with full TypeScript support.
 * SVG elements require a different namespace than HTML elements.
 */

import { getCurrentExecutionContext, pushExecutionContext, popExecutionContext, hydration, type ExecutionContext } from "../context/context";
import { effect, type Signal, isSignal, type MaybeSignal } from "../reactivity/reactivity";
import type { Reject } from "../attributes/aria-props";
import type { GrammarCheck } from "../attributes/grammar";
import type { AccessibilityProps } from "../attributes/elements/common";
import type { PreciseEventHandlers, SVGEvents, TypedEvent } from "../attributes/html-attributes";
import type { ClassText, SVGWithClasses } from "../elements/class-names";
import type { AttributeMethods, TypedAttributes } from "../elements/element-attributes";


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
    onbegin?: (event: TypedEvent<E, Event>) => void;
    onend?: (event: TypedEvent<E, Event>) => void;
    onrepeat?: (event: TypedEvent<E, Event>) => void;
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
type CheckSVGProps<K extends keyof SVGElementPropsMap, P> = Reject<P, Exclude<keyof P, keyof SVGProps<K>>> & GrammarCheck<K, P>;

/** The name of an SVG prop's attribute: `strokeWidth` → `stroke-width`, `viewBox` as it is. */
type SVGAttributeName<K> =
    K extends `on${string}` | "class" ? never
    : K extends keyof typeof CAMEL_TO_KEBAB ? (typeof CAMEL_TO_KEBAB)[K]
    : K extends `aria-${string}` ? K
    : K extends `aria${infer Rest}` ? `aria-${Lowercase<Rest>}`
    : K extends string ? K : never;
/** The text of an SVG attribute: every value as text, and none for `null`. */
type SVGAttributeText<V> = V extends Signal<infer U> ? SVGAttributeText<U> : V extends string | number | boolean ? `${V}` : null;
/** The props of an SVG element, by its tag. */
type SVGAttributesOf<P> = { [X in keyof P as SVGAttributeName<X>]: SVGAttributeText<P[X]> };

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
    <const P extends SVGProps<K>>(props: P & CheckSVGProps<K, P>, children: () => void): SmartSVGElement<K, P>;
    (children: () => void): SVGElementOf<K>;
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
    <const P extends SVGProps<K>>(props: P & CheckSVGProps<K, P>, children: () => void): SmartSVGElement<K, P>;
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
/** SVG Root definition. */
export const svg: SVGElementFactory<"svg"> = /*#__PURE__*/ createSVGElement<"svg">("svg");
/** Group container definition. */
export const g: SVGElementFactory<"g"> = /*#__PURE__*/ createSVGElement<"g">("g");
/** Definitions container. */
export const defs: SVGElementFactory<"defs"> = /*#__PURE__*/ createSVGElement<"defs">("defs");
/** Symbol definition. */
export const symbol: SVGElementFactory<"symbol"> = /*#__PURE__*/ createSVGElement<"symbol">("symbol");
/** Use element (instantiation). */
export const use: SVGVoidElementFactory<"use"> = /*#__PURE__*/ createSVGVoidElement<"use">("use");
/** Image element. */
export const image: SVGVoidElementFactory<"image"> = /*#__PURE__*/ createSVGVoidElement<"image">("image");
/** Switch conditional container. */
export const svgSwitch: SVGElementFactory<"switch"> = /*#__PURE__*/ createSVGElement<"switch">("switch");
/** Foreign object container. */
export const foreignObject: SVGElementFactory<"foreignObject"> = /*#__PURE__*/ createSVGElement<"foreignObject">("foreignObject");
/** Anchor link. */
export const a: SVGElementFactory<"a"> = /*#__PURE__*/ createSVGElement<"a">("a");
/** View definition. */
export const view: SVGVoidElementFactory<"view"> = /*#__PURE__*/ createSVGVoidElement<"view">("view");

// Basic Shapes
/** Rectangle shape. */
export const rect: SVGVoidElementFactory<"rect"> = /*#__PURE__*/ createSVGVoidElement<"rect">("rect");
/** Circle shape. */
export const circle: SVGVoidElementFactory<"circle"> = /*#__PURE__*/ createSVGVoidElement<"circle">("circle");
/** Ellipse shape. */
export const ellipse: SVGVoidElementFactory<"ellipse"> = /*#__PURE__*/ createSVGVoidElement<"ellipse">("ellipse");
/** Line shape. */
export const line: SVGVoidElementFactory<"line"> = /*#__PURE__*/ createSVGVoidElement<"line">("line");
/** Polyline shape. */
export const polyline: SVGVoidElementFactory<"polyline"> = /*#__PURE__*/ createSVGVoidElement<"polyline">("polyline");
/** Polygon shape. */
export const polygon: SVGVoidElementFactory<"polygon"> = /*#__PURE__*/ createSVGVoidElement<"polygon">("polygon");
/** Path shape. */
export const path: SVGVoidElementFactory<"path"> = /*#__PURE__*/ createSVGVoidElement<"path">("path");

// Text Elements
/** Text element. */
export const text: SVGTextElementFactory<"text"> = /*#__PURE__*/ createSVGTextElement<"text">("text");
/** Text span element. */
export const tspan: SVGTextElementFactory<"tspan"> = /*#__PURE__*/ createSVGTextElement<"tspan">("tspan");
/** Text path element. */
export const textPath: SVGTextElementFactory<"textPath"> = /*#__PURE__*/ createSVGTextElement<"textPath">("textPath");

// Gradient Elements
/** Linear gradient definition. */
export const linearGradient: SVGElementFactory<"linearGradient"> = /*#__PURE__*/ createSVGElement<"linearGradient">("linearGradient");
/** Radial gradient definition. */
export const radialGradient: SVGElementFactory<"radialGradient"> = /*#__PURE__*/ createSVGElement<"radialGradient">("radialGradient");
/** Gradient stop definition. */
export const stop: SVGVoidElementFactory<"stop"> = /*#__PURE__*/ createSVGVoidElement<"stop">("stop");
/** Pattern definition. */
export const pattern: SVGElementFactory<"pattern"> = /*#__PURE__*/ createSVGElement<"pattern">("pattern");

// Clipping & Masking
/** Clip path definition. */
export const clipPath: SVGElementFactory<"clipPath"> = /*#__PURE__*/ createSVGElement<"clipPath">("clipPath");
/** Mask definition. */
export const svgMask: SVGElementFactory<"mask"> = /*#__PURE__*/ createSVGElement<"mask">("mask");
/** Marker definition. */
export const marker: SVGElementFactory<"marker"> = /*#__PURE__*/ createSVGElement<"marker">("marker");

// Filter Elements
/** Filter definition. */
export const svgFilter: SVGElementFactory<"filter"> = /*#__PURE__*/ createSVGElement<"filter">("filter");
/** Blend filter. */
export const feBlend: SVGVoidElementFactory<"feBlend"> = /*#__PURE__*/ createSVGVoidElement<"feBlend">("feBlend");
/** Color matrix filter. */
export const feColorMatrix: SVGVoidElementFactory<"feColorMatrix"> = /*#__PURE__*/ createSVGVoidElement<"feColorMatrix">("feColorMatrix");
/** Component transfer filter. */
export const feComponentTransfer: SVGElementFactory<"feComponentTransfer"> = /*#__PURE__*/ createSVGElement<"feComponentTransfer">("feComponentTransfer");
/** Function R filter. */
export const feFuncR: SVGVoidElementFactory<"feFuncR"> = /*#__PURE__*/ createSVGVoidElement<"feFuncR">("feFuncR");
/** Function G filter. */
export const feFuncG: SVGVoidElementFactory<"feFuncG"> = /*#__PURE__*/ createSVGVoidElement<"feFuncG">("feFuncG");
/** Function B filter. */
export const feFuncB: SVGVoidElementFactory<"feFuncB"> = /*#__PURE__*/ createSVGVoidElement<"feFuncB">("feFuncB");
/** Function A filter. */
export const feFuncA: SVGVoidElementFactory<"feFuncA"> = /*#__PURE__*/ createSVGVoidElement<"feFuncA">("feFuncA");
/** Composite filter. */
export const feComposite: SVGVoidElementFactory<"feComposite"> = /*#__PURE__*/ createSVGVoidElement<"feComposite">("feComposite");
/** Convolve matrix filter. */
export const feConvolveMatrix: SVGVoidElementFactory<"feConvolveMatrix"> = /*#__PURE__*/ createSVGVoidElement<"feConvolveMatrix">("feConvolveMatrix");
/** Diffuse lighting filter. */
export const feDiffuseLighting: SVGElementFactory<"feDiffuseLighting"> = /*#__PURE__*/ createSVGElement<"feDiffuseLighting">("feDiffuseLighting");
/** Displacement map filter. */
export const feDisplacementMap: SVGVoidElementFactory<"feDisplacementMap"> = /*#__PURE__*/ createSVGVoidElement<"feDisplacementMap">("feDisplacementMap");
/** Drop shadow filter. */
export const feDropShadow: SVGVoidElementFactory<"feDropShadow"> = /*#__PURE__*/ createSVGVoidElement<"feDropShadow">("feDropShadow");
/** Flood filter. */
export const feFlood: SVGVoidElementFactory<"feFlood"> = /*#__PURE__*/ createSVGVoidElement<"feFlood">("feFlood");
/** Gaussian blur filter. */
export const feGaussianBlur: SVGVoidElementFactory<"feGaussianBlur"> = /*#__PURE__*/ createSVGVoidElement<"feGaussianBlur">("feGaussianBlur");
/** Image filter. */
export const feImage: SVGVoidElementFactory<"feImage"> = /*#__PURE__*/ createSVGVoidElement<"feImage">("feImage");
/** Merge filter. */
export const feMerge: SVGElementFactory<"feMerge"> = /*#__PURE__*/ createSVGElement<"feMerge">("feMerge");
/** Merge node filter. */
export const feMergeNode: SVGVoidElementFactory<"feMergeNode"> = /*#__PURE__*/ createSVGVoidElement<"feMergeNode">("feMergeNode");
/** Morphology filter. */
export const feMorphology: SVGVoidElementFactory<"feMorphology"> = /*#__PURE__*/ createSVGVoidElement<"feMorphology">("feMorphology");
/** Offset filter. */
export const feOffset: SVGVoidElementFactory<"feOffset"> = /*#__PURE__*/ createSVGVoidElement<"feOffset">("feOffset");
/** Specular lighting filter. */
export const feSpecularLighting: SVGElementFactory<"feSpecularLighting"> = /*#__PURE__*/ createSVGElement<"feSpecularLighting">("feSpecularLighting");
/** Tile filter. */
export const feTile: SVGVoidElementFactory<"feTile"> = /*#__PURE__*/ createSVGVoidElement<"feTile">("feTile");
/** Turbulence filter. */
export const feTurbulence: SVGVoidElementFactory<"feTurbulence"> = /*#__PURE__*/ createSVGVoidElement<"feTurbulence">("feTurbulence");
/** Distant light. */
export const feDistantLight: SVGVoidElementFactory<"feDistantLight"> = /*#__PURE__*/ createSVGVoidElement<"feDistantLight">("feDistantLight");
/** Point light. */
export const fePointLight: SVGVoidElementFactory<"fePointLight"> = /*#__PURE__*/ createSVGVoidElement<"fePointLight">("fePointLight");
/** Spot light. */
export const feSpotLight: SVGElementFactory<"feSpotLight"> = /*#__PURE__*/ createSVGElement<"feSpotLight">("feSpotLight");

// Animation Elements
/** Animate definition. */
export const animate: SVGVoidElementFactory<"animate"> = /*#__PURE__*/ createSVGVoidElement<"animate">("animate");
/** Animate motion definition. */
export const animateMotion: SVGElementFactory<"animateMotion"> = /*#__PURE__*/ createSVGElement<"animateMotion">("animateMotion");
/** Animate transform definition. */
export const animateTransform: SVGVoidElementFactory<"animateTransform"> = /*#__PURE__*/ createSVGVoidElement<"animateTransform">("animateTransform");
/** Multi-path animation definition. */
export const mpath: SVGVoidElementFactory<"mpath"> = /*#__PURE__*/ createSVGVoidElement<"mpath">("mpath");
/** Set definition. */
export const svgSet: SVGVoidElementFactory<"set"> = /*#__PURE__*/ createSVGVoidElement<"set">("set");

// Descriptive Elements
/** Description definition. */
export const desc: SVGTextElementFactory<"desc"> = /*#__PURE__*/ createSVGTextElement<"desc">("desc");
/** Title definition. */
export const svgTitle: SVGTextElementFactory<"title"> = /*#__PURE__*/ createSVGTextElement<"title">("title");
/** Metadata definition. */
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