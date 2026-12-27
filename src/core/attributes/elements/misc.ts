import type { Bindable } from "../../reactivity/reactivity.ts";
import type { GlobalAttributes, StrictUnion } from "./common.ts";
import type {
    ThScope,
    Target,
    AnchorRel,
    ReferrerPolicy,
} from "./enums.ts";

// Re-export document metadata (<head>) attributes for backwards compatibility
export type {
    BaseHrefAttrs,
    BaseTargetAttrs,
    BaseElemAttrs,
    LinkSizes,
    AlternateLinkType,
    BaseLinkAttrs,
    LinkPreloadAttrs,
    LinkPreloadImageHrefAttrs,
    LinkPreloadImageSrcsetAttrs,
    LinkPreloadFontAttrs,
    LinkPreloadFetchAttrs,
    LinkPreloadStyleAttrs,
    LinkPreloadScriptAttrs,
    LinkPreloadTrackAttrs,
    LinkPreloadOtherAttrs,
    LinkModulepreloadAttrs,
    LinkStylesheetAttrs,
    LinkAlternateStylesheetAttrs,
    LinkIconAttrs,
    LinkMaskIconAttrs,
    LinkOriginHintAttrs,
    LinkExpectAttrs,
    LinkAlternateAttrs,
    LinkOtherRel,
    LinkCanonicalAttrs,
    LinkHyperlinkAttrs,
    LinkPrerenderAttrs,
    LinkOtherAttrs,
    LinkAttrs,
    RobotsToken,
    RobotsContent,
    FormatDetectionToken,
    FormatDetectionContent,
    ViewportToken,
    ColorSchemeMetaContent,
    TwitterCardContent,
    RefreshContent,
    OgTypeContent,
    MetaNameContentMap,
    MetaHttpEquivContentMap,
    MetaPropertyContentMap,
    BaseMetaAttrs,
    MetaNameAttrs,
    MetaHttpEquivAttrs,
    MetaCharsetAttrs,
    MetaPropertyAttrs,
    MetaItemPropAttrs,
    MetaAttrs,
    JsonValue,
    ImportMap,
    SpeculationUrlPattern,
    SpeculationPredicate,
    SpeculationListRule,
    SpeculationDocumentRule,
    SpeculationRule,
    SpeculationRules,
    JsonLd,
    ScriptClassicAttrs,
    ScriptModuleAttrs,
    ScriptInlineClassicAttrs,
    ScriptInlineModuleAttrs,
    ScriptImportMapAttrs,
    ScriptSpeculationRulesAttrs,
    ScriptJsonLdAttrs,
    ScriptJsonDataAttrs,
    ScriptAttrs,
    StyleAttrs,
    TemplatePlainAttrs,
    TemplateShadowAttrs,
    TemplateAttrs,
} from "./head.ts";

// =============================================================================
// IMAGE MAPS
// =============================================================================

/**
 * Attributes for map elements.
 */
export interface MapAttrs extends GlobalAttributes {
    /** Name of the image map. */
    name?: Bindable<string>;
}

/**
 * Base attributes for area elements.
 */
export interface BaseAreaAttrs extends GlobalAttributes {
    /** Alternate text for the area. */
    alt?: Bindable<string>;
    /** Prompts the user to download the resource. */
    download?: Bindable<string | boolean>;
    /** Hyperlink target. */
    href?: Bindable<string>;
    /** Language of the linked resource. */
    hreflang?: Bindable<string>;
    /** URLs to ping for tracking. */
    ping?: Bindable<string>;
    /** Referrer policy for fetches. */
    referrerPolicy?: Bindable<ReferrerPolicy>;
    /** Relationship to the linked resource. */
    rel?: Bindable<AnchorRel>;
    /** Browsing context for the link. */
    target?: Bindable<Target>;
}

export interface AreaDefaultAttrs extends BaseAreaAttrs {
    /** Shape of the area. */
    shape: Bindable<"default">;
    coords?: never;
}

export interface AreaGeometricAttrs extends BaseAreaAttrs {
    /** Shape of the area. */
    shape?: Bindable<"rect" | "circle" | "poly">;
    /** Coordinates for the shape. */
    coords: Bindable<string>;
}

/**
 * Attributes for area elements (discriminated union).
 */
export type AreaAttrs = StrictUnion<AreaDefaultAttrs | AreaGeometricAttrs>;

// =============================================================================
// PROGRESS & METER
// =============================================================================

/**
 * Attributes for progress elements.
 */
export interface ProgressAttrs extends GlobalAttributes {
    /** Current value of the progress. */
    value?: Bindable<number>;
    /** Maximum value of the progress. */
    max?: Bindable<number>;
}

/**
 * Attributes for meter elements.
 */
export interface MeterAttrs extends GlobalAttributes {
    /** Current value of the meter. */
    value?: Bindable<number>;
    /** Minimum value. */
    min?: Bindable<number>;
    /** Maximum value. */
    max?: Bindable<number>;
    /** Upper bound of the low end of the range. */
    low?: Bindable<number>;
    /** Lower bound of the high end of the range. */
    high?: Bindable<number>;
    /** Optimum value in the range. */
    optimum?: Bindable<number>;
}

// =============================================================================
// SEMANTIC TEXT ELEMENTS
// =============================================================================

/**
 * Attributes for time elements.
 */
export interface TimeAttrs extends GlobalAttributes {
    /** Machine-readable equivalent of the time. */
    dateTime?: Bindable<string>;
}

/**
 * Attributes for data elements.
 */
export interface DataElemAttrs extends GlobalAttributes {
    /** Machine-readable value. */
    value?: Bindable<string>;
}

// =============================================================================
// INTERACTIVE ELEMENTS
// =============================================================================

/**
 * Attributes for dialog elements.
 */
export interface DialogAttrs extends GlobalAttributes {
    /** Whether the dialog is open. */
    open?: Bindable<boolean>;
}

/**
 * Attributes for details elements.
 */
export interface DetailsAttrs extends GlobalAttributes {
    /** Whether the details are visible. */
    open?: Bindable<boolean>;
    /** Name of the details group. */
    name?: Bindable<string>;
}

// =============================================================================
// TABLE ELEMENTS
// =============================================================================

/**
 * Attributes for table cell elements (td).
 */
export interface TableCellAttrs extends GlobalAttributes {
    /** Number of columns to span. */
    colSpan?: Bindable<number>;
    /** Number of rows to span. */
    rowSpan?: Bindable<number>;
    /** IDs of headers for this cell. */
    headers?: Bindable<string>;
}

/**
 * Attributes for table header elements (th).
 */
export interface ThAttrs extends TableCellAttrs {
    /** Scope of the header. */
    scope?: Bindable<ThScope>;
    /** Abbreviation for the header content. */
    abbr?: Bindable<string>;
}

/**
 * Attributes for table column elements.
 */
export interface ColAttrs extends GlobalAttributes {
    /** Number of columns to span. */
    span?: Bindable<number>;
}

/**
 * Attributes for table column group elements.
 */
export interface ColgroupAttrs extends GlobalAttributes {
    /** Number of columns to span. */
    span?: Bindable<number>;
}

// =============================================================================
// QUOTE & MODIFICATION ELEMENTS
// =============================================================================

/**
 * Attributes for blockquote elements.
 */
export interface BlockquoteAttrs extends GlobalAttributes {
    /** URL of the source. */
    cite?: Bindable<string>;
}

/**
 * Attributes for quote elements (q).
 */
export interface QAttrs extends GlobalAttributes {
    /** URL of the source. */
    cite?: Bindable<string>;
}

/**
 * Attributes for modification elements (ins, del).
 */
export interface ModAttrs extends GlobalAttributes {
    /** URL of the source explaining the change. */
    cite?: Bindable<string>;
    /** Date and time of the change. */
    dateTime?: Bindable<string>;
}

// =============================================================================
// LIST ELEMENTS
// =============================================================================

/**
 * Attributes for ordered list elements.
 */
export interface OlAttrs extends GlobalAttributes {
    /** Starting value of the list. */
    start?: Bindable<number>;
    /** Whether the list is reversed. */
    reversed?: Bindable<boolean>;
    /** Type of list marker. */
    type?: Bindable<"1" | "a" | "A" | "i" | "I">;
}

/**
 * Attributes for list item elements.
 */
export interface LiAttrs extends GlobalAttributes {
    /** Value of the list item. */
    value?: Bindable<number>;
}

// =============================================================================
// WEB COMPONENTS
// =============================================================================

/**
 * Attributes for slot elements.
 */
export interface SlotAttrs extends GlobalAttributes {
    /** Name of the slot. */
    name?: Bindable<string>;
}
