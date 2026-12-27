/**
 * Document metadata (`<head>`) attribute and payload type definitions.
 * Type-only module: adds zero runtime bytes.
 */

import type { Bindable, MaybeSignal } from "../../reactivity/reactivity.ts";
import type { MediaQuery } from "../../css/media-query.ts";
import type { MetadataAttributes, NoncedAttributes, StrictUnion, TextAttributes } from "./common.ts";
import type {
    CrossOrigin,
    FetchPriority,
    HttpEquiv,
    LinkAs,
    ModulePreloadDestination,
    ReferrerPolicy,
    Target,
} from "./enums.ts";

// =============================================================================
// TOKEN LISTS
// =============================================================================

/** `S` without the spaces around it. */
type Trim<S extends string> = S extends ` ${infer R}` ? Trim<R> : S extends `${infer R} ` ? Trim<R> : S;

/** The spaces `S` starts with. */
type Indent<S extends string> = S extends ` ${infer R}` ? ` ${Indent<R>}` : "";

/**
 * Checks every token of a `Sep`-separated list against `Token`. A correct list
 * resolves to itself. A wrong one resolves to the list up to its first wrong
 * token, followed by each token allowed there, so the compile error names the
 * fix. A `string` whose text isn't known at compile time passes.
 */
export type TokenList<S, Token extends string, Sep extends string = ",", Done extends string = ""> =
    S extends string
        ? string extends S
            ? S
            : S extends `${infer Head}${Sep}${infer Rest}`
                ? Trim<Head> extends Token
                    ? TokenList<Rest, Token, Sep, `${Done}${Head}${Sep}`>
                    : `${Done}${Indent<Head>}${Token}`
                : Trim<S> extends Token
                    ? `${Done}${S}`
                    : `${Done}${Indent<S>}${Token}`
        : never;

// =============================================================================
// <base>
// =============================================================================

/**
 * Attributes for `<base>` when `href` is provided (`target` optional).
 */
export interface BaseHrefAttrs extends MetadataAttributes {
    /** Base URL for relative URLs in the document. */
    href: Bindable<string>;
    /** Default browsing context for navigations from the document. */
    target?: Bindable<Target>;
}

/**
 * Attributes for `<base>` when `target` is provided (`href` optional).
 */
export interface BaseTargetAttrs extends MetadataAttributes {
    /** Base URL for relative URLs in the document. */
    href?: Bindable<string>;
    /** Default browsing context for navigations from the document. */
    target: Bindable<Target>;
}

/**
 * Attributes for `<base>` (requires `href`, `target`, or both via `BaseElementFactory`).
 */
export interface BaseElemAttrs extends MetadataAttributes {
    /** Base URL for relative URLs in the document. */
    href?: Bindable<string>;
    /** Default browsing context for navigations from the document. */
    target?: Bindable<Target>;
}

// =============================================================================
// <link>
// =============================================================================

/**
 * Valid icon `sizes` values: `"any"`, `"<w>x<h>"`, or space-separated sizes.
 */
export type LinkSizes = "any" | `${number}x${number}` | `${number}x${number} ${string}`;

/**
 * Common MIME type suggestions for `<link rel="alternate">`.
 */
export type AlternateLinkType =
    | "application/rss+xml"
    | "application/atom+xml"
    | "application/json"
    | "application/xml"
    | "text/html"
    | "text/css"
    | (string & {});

/**
 * Base attributes shared across `<link>` variants.
 */
export interface BaseLinkAttrs extends NoncedAttributes {
    /** URL of the linked resource. */
    href?: Bindable<string>;
    /** Media type (MIME) of the linked resource. */
    type?: Bindable<string>;
    /** CORS settings for fetching the resource. */
    crossOrigin?: Bindable<CrossOrigin>;
    /** Subresource integrity hash metadata. */
    integrity?: Bindable<string>;
    /** Referrer policy for fetches. */
    referrerPolicy?: Bindable<ReferrerPolicy>;
    /** Language of the linked resource. */
    hreflang?: Bindable<string>;
    /** Fetch priority hint. */
    fetchPriority?: Bindable<FetchPriority>;
    /** Whether the resource blocks rendering. */
    blocking?: Bindable<"render">;
    /** Media query determining when the link applies. */
    media?: Bindable<MediaQuery>;
}

/**
 * Attributes for `<link rel="stylesheet">`.
 */
export interface LinkStylesheetAttrs extends BaseLinkAttrs {
    /** Relationship to the linked resource. */
    rel: Bindable<"stylesheet">;
    /** URL of the stylesheet. */
    href: Bindable<string>;
    /** Whether the stylesheet is disabled. */
    disabled?: Bindable<boolean>;
    /** MIME type of the stylesheet; browsers skip a stylesheet of any other type. */
    type?: Bindable<"text/css">;
    as?: never;
    sizes?: never;
    imageSrcset?: never;
    imageSizes?: never;
    color?: never;
}

/**
 * Attributes for `<link rel="alternate stylesheet">`; `title` is required by HTML.
 */
export interface LinkAlternateStylesheetAttrs extends BaseLinkAttrs {
    /** Relationship to the linked resource. */
    rel: Bindable<"alternate stylesheet">;
    /** URL of the stylesheet. */
    href: Bindable<string>;
    /** Name of the alternative style sheet set. */
    title: Bindable<string>;
    /** Whether the stylesheet is initially disabled. */
    disabled?: Bindable<boolean>;
    /** MIME type of the stylesheet; browsers skip a stylesheet of any other type. */
    type?: Bindable<"text/css">;
    as?: never;
    sizes?: never;
    imageSrcset?: never;
    imageSizes?: never;
    color?: never;
}

/**
 * Common attributes for `<link rel="preload">`.
 */
interface LinkPreloadBase extends BaseLinkAttrs {
    /** Relationship to the linked resource. */
    rel: Bindable<"preload">;
    blocking?: never;
    sizes?: never;
    disabled?: never;
    color?: never;
}

/**
 * Attributes for `<link rel="preload" as="image">` with `href` only.
 */
export interface LinkPreloadImageHrefAttrs extends LinkPreloadBase {
    /** Potential destination for a preload request. */
    as: Bindable<"image">;
    /** URL of the image to preload. */
    href: Bindable<string>;
    /** MIME type of the image: browsers skip the preload of a type they don't support. */
    type?: Bindable<`image/${string}`>;
    imageSrcset?: never;
    imageSizes?: never;
}

/**
 * Attributes for `<link rel="preload" as="image">` with `imageSrcset`.
 */
export interface LinkPreloadImageSrcsetAttrs extends LinkPreloadBase {
    /** Potential destination for a preload request. */
    as: Bindable<"image">;
    /** Optional fallback URL when `imageSrcset` is provided. */
    href?: Bindable<string>;
    /** MIME type of the image: browsers skip the preload of a type they don't support. */
    type?: Bindable<`image/${string}`>;
    /** Responsive image source set. */
    imageSrcset: Bindable<string>;
    /** Responsive image sizes. */
    imageSizes?: Bindable<string>;
}

/**
 * Attributes shared by the preloads of anything but an image.
 */
interface LinkPreloadFileBase extends LinkPreloadBase {
    /** URL of the resource to preload. */
    href: Bindable<string>;
    imageSrcset?: never;
    imageSizes?: never;
}

/**
 * Attributes for `<link rel="preload" as="font">`. Browsers request fonts in
 * anonymous CORS mode, so a preload without `crossOrigin` is never used and
 * the font downloads twice.
 */
export interface LinkPreloadFontAttrs extends LinkPreloadFileBase {
    /** Potential destination for a preload request. */
    as: Bindable<"font">;
    /** Required, for fonts on your own origin too: without it the font downloads twice. */
    crossOrigin: MaybeSignal<"anonymous" | "">;
    /** MIME type of the font, e.g. `"font/woff2"`. */
    type?: Bindable<`font/${string}`>;
}

/**
 * Attributes for `<link rel="preload" as="fetch">`. `fetch()` makes CORS
 * requests, so a preload without `crossOrigin` is never used.
 */
export interface LinkPreloadFetchAttrs extends LinkPreloadFileBase {
    /** Potential destination for a preload request. */
    as: Bindable<"fetch">;
    /** Required: without it `fetch()` can't use the preload and downloads again. */
    crossOrigin: MaybeSignal<CrossOrigin>;
}

/**
 * Attributes for `<link rel="preload" as="style">`.
 */
export interface LinkPreloadStyleAttrs extends LinkPreloadFileBase {
    /** Potential destination for a preload request. */
    as: Bindable<"style">;
    /** MIME type of the stylesheet. */
    type?: Bindable<"text/css">;
}

/**
 * Attributes for `<link rel="preload" as="script">` (for an ES module, use `rel="modulepreload"`).
 */
export interface LinkPreloadScriptAttrs extends LinkPreloadFileBase {
    /** Potential destination for a preload request. */
    as: Bindable<"script">;
    /** MIME type of the script. */
    type?: Bindable<"text/javascript" | "application/javascript">;
}

/**
 * Attributes for `<link rel="preload" as="track">`.
 */
export interface LinkPreloadTrackAttrs extends LinkPreloadFileBase {
    /** Potential destination for a preload request. */
    as: Bindable<"track">;
    /** MIME type of the text track. */
    type?: Bindable<"text/vtt">;
}

/**
 * Attributes for `<link rel="preload">` for non-image destinations, discriminated by `as`.
 */
export type LinkPreloadOtherAttrs =
    | LinkPreloadFontAttrs
    | LinkPreloadFetchAttrs
    | LinkPreloadStyleAttrs
    | LinkPreloadScriptAttrs
    | LinkPreloadTrackAttrs;

/**
 * Attributes for `<link rel="preload">`.
 */
export type LinkPreloadAttrs =
    | LinkPreloadImageHrefAttrs
    | LinkPreloadImageSrcsetAttrs
    | LinkPreloadOtherAttrs;

/**
 * Attributes for `<link rel="modulepreload">` (`as` is optional per spec).
 */
export interface LinkModulepreloadAttrs extends BaseLinkAttrs {
    /** Relationship to the linked resource. */
    rel: Bindable<"modulepreload">;
    /** URL of the module script to preload. */
    href: Bindable<string>;
    /** Optional destination hint (defaults to `"script"`). */
    as?: Bindable<ModulePreloadDestination>;
    blocking?: never;
    sizes?: never;
    imageSrcset?: never;
    imageSizes?: never;
    disabled?: never;
    color?: never;
}

/**
 * Attributes for icon links (`icon`, `apple-touch-icon`).
 */
export interface LinkIconAttrs extends BaseLinkAttrs {
    /** Relationship to the linked icon. */
    rel: Bindable<"icon" | "apple-touch-icon" | "apple-touch-icon-precomposed">;
    /** URL of the icon resource. */
    href: Bindable<string>;
    /** Icon dimensions, e.g. `"32x32"`, `"16x16 32x32"`, or `"any"`. */
    sizes?: Bindable<LinkSizes>;
    integrity?: never;
    blocking?: never;
    as?: never;
    imageSrcset?: never;
    imageSizes?: never;
    disabled?: never;
    color?: never;
}

/**
 * Attributes for `<link rel="mask-icon">`.
 */
export interface LinkMaskIconAttrs extends BaseLinkAttrs {
    /** Relationship to the linked resource. */
    rel: Bindable<"mask-icon">;
    /** URL of the SVG mask icon. */
    href: Bindable<string>;
    /** Mask icon tint color. */
    color?: Bindable<string>;
    integrity?: never;
    blocking?: never;
    as?: never;
    sizes?: never;
    imageSrcset?: never;
    imageSizes?: never;
    disabled?: never;
}

/**
 * Attributes for `<link rel="preconnect">` and `<link rel="dns-prefetch">`.
 */
export interface LinkOriginHintAttrs extends NoncedAttributes {
    /** Relationship to the origin. */
    rel: Bindable<"preconnect" | "dns-prefetch">;
    /** Target origin URL. */
    href: Bindable<string>;
    /** CORS settings for preconnect. */
    crossOrigin?: Bindable<CrossOrigin>;
    /** Referrer policy for the connection. */
    referrerPolicy?: Bindable<ReferrerPolicy>;
    /** Fetch priority hint. */
    fetchPriority?: Bindable<FetchPriority>;
    as?: never;
    sizes?: never;
    imageSrcset?: never;
    imageSizes?: never;
    disabled?: never;
    color?: never;
    blocking?: never;
    integrity?: never;
    media?: never;
    type?: never;
    hreflang?: never;
}

/**
 * Attributes for `<link rel="expect">` (blocking render until target fragment exists).
 */
export interface LinkExpectAttrs extends NoncedAttributes {
    /** Relationship to the fragment. */
    rel: Bindable<"expect">;
    /** Fragment of the element to wait for (e.g. `"#lead"`). */
    href: Bindable<`#${string}`>;
    /** Required: an `expect` link that doesn't block rendering does nothing. */
    blocking: Bindable<"render">;
    /** Media query determining when expectation applies. */
    media?: Bindable<MediaQuery>;
    as?: never;
    sizes?: never;
    imageSrcset?: never;
    imageSizes?: never;
    disabled?: never;
    color?: never;
    crossOrigin?: never;
    integrity?: never;
    referrerPolicy?: never;
    fetchPriority?: never;
    type?: never;
    hreflang?: never;
}

/**
 * Attributes for `<link rel="alternate">` (feeds, translations, representations).
 */
export interface LinkAlternateAttrs extends BaseLinkAttrs {
    /** Relationship to the linked resource. */
    rel: Bindable<"alternate">;
    /** URL of the alternate resource. */
    href: Bindable<string>;
    /** MIME type of the alternate resource. */
    type?: Bindable<AlternateLinkType>;
    crossOrigin?: never;
    integrity?: never;
    fetchPriority?: never;
    blocking?: never;
    as?: never;
    sizes?: never;
    imageSrcset?: never;
    imageSizes?: never;
    disabled?: never;
    color?: never;
}

/**
 * Other standard `<link rel>` values with no specialized attributes.
 */
export type LinkOtherRel =
    | "author"
    | "canonical"
    | "compression-dictionary"
    | "help"
    | "license"
    | "manifest"
    | "me"
    | "next"
    | "pingback"
    | "prefetch"
    | "prerender"
    | "prev"
    | "privacy-policy"
    | "search"
    | "terms-of-service";

/**
 * Attributes for `<link rel="canonical">`. Search engines ignore a canonical
 * link that carries `hreflang`, `media` or `type`, and nothing is fetched.
 */
export interface LinkCanonicalAttrs extends BaseLinkAttrs {
    /** Relationship to the linked resource. */
    rel: Bindable<"canonical">;
    /** The page's preferred URL. */
    href: Bindable<string>;
    type?: never;
    media?: never;
    hreflang?: never;
    crossOrigin?: never;
    integrity?: never;
    fetchPriority?: never;
    blocking?: never;
    sizes?: never;
    imageSrcset?: never;
    imageSizes?: never;
    as?: never;
    disabled?: never;
    color?: never;
}

/**
 * Attributes for `<link>` relationships that point to another page. The browser
 * doesn't fetch them, so the attributes that control a fetch don't apply.
 */
export interface LinkHyperlinkAttrs extends BaseLinkAttrs {
    /** Relationship to the linked page. */
    rel: Bindable<Exclude<LinkOtherRel, "canonical" | "prerender" | LinkResourceRel>>;
    /** URL of the linked page. */
    href: Bindable<string>;
    crossOrigin?: never;
    integrity?: never;
    fetchPriority?: never;
    blocking?: never;
    sizes?: never;
    imageSrcset?: never;
    imageSizes?: never;
    as?: never;
    disabled?: never;
    color?: never;
}

/** The `LinkOtherRel` values whose target the browser fetches or connects to. */
type LinkResourceRel = "compression-dictionary" | "manifest" | "pingback" | "prefetch";

/**
 * Attributes for `<link>` relationships to a resource, without specialized props.
 */
export interface LinkOtherAttrs extends BaseLinkAttrs {
    /** Relationship to the linked resource. */
    rel: Bindable<LinkResourceRel>;
    /** URL of the linked resource. */
    href: Bindable<string>;
    integrity?: never;
    blocking?: never;
    sizes?: never;
    imageSrcset?: never;
    imageSizes?: never;
    as?: never;
    disabled?: never;
    color?: never;
}

/**
 * Attributes for `<link rel="prerender">`, which is deprecated and was never standardized.
 */
export interface LinkPrerenderAttrs extends BaseLinkAttrs {
    /**
     * Relationship to the page to prerender.
     * @deprecated Never standardized. Use speculation rules: `script({ type: "speculationrules" }, { prerender: [{ urls: ["/next"] }] })`.
     */
    rel: Bindable<"prerender">;
    /** URL of the page to prerender. */
    href: Bindable<string>;
    integrity?: never;
    blocking?: never;
    sizes?: never;
    imageSrcset?: never;
    imageSizes?: never;
    as?: never;
    disabled?: never;
    color?: never;
}

/**
 * Attributes for `<link>` elements (compact discriminated union over `rel` to
 * keep `ElementProps<K>` fast; finer rules are enforced by `ValidateLink`).
 */
export interface LinkStylesheetUnionAttrs extends BaseLinkAttrs {
    /** Relationship to the linked resource. */
    rel: Bindable<"stylesheet" | "alternate stylesheet">;
    /** URL of the stylesheet. */
    href: Bindable<string>;
    /** Whether the stylesheet is disabled. */
    disabled?: Bindable<boolean>;
    /** MIME type of the stylesheet; browsers skip a stylesheet of any other type. */
    type?: Bindable<"text/css">;
    as?: never;
    sizes?: never;
    imageSrcset?: never;
    imageSizes?: never;
    color?: never;
}

/**
 * Attributes for `<link rel="preload" | "modulepreload">`.
 */
export interface LinkPreloadUnionAttrs extends BaseLinkAttrs {
    /** Relationship to the linked resource. */
    rel: Bindable<"preload" | "modulepreload">;
    /** Potential destination for a preload request. */
    as?: Bindable<LinkAs>;
    /** Responsive image source set (only with `rel="preload"` and `as="image"`). */
    imageSrcset?: Bindable<string>;
    /** Responsive image sizes (only with `rel="preload"` and `as="image"`). */
    imageSizes?: Bindable<string>;
    sizes?: never;
    disabled?: never;
    color?: never;
}

/**
 * Attributes for `<link rel="icon" | "apple-touch-icon" | "mask-icon">`.
 */
export interface LinkAnyIconAttrs extends BaseLinkAttrs {
    /** Relationship to the linked icon. */
    rel: Bindable<"icon" | "apple-touch-icon" | "apple-touch-icon-precomposed" | "mask-icon">;
    /** URL of the icon resource. */
    href: Bindable<string>;
    /** Icon dimensions, e.g. `"32x32"`, `"16x16 32x32"`, or `"any"`. */
    sizes?: Bindable<LinkSizes>;
    /** Mask icon tint color (only with `rel="mask-icon"`). */
    color?: Bindable<string>;
    as?: never;
    imageSrcset?: never;
    imageSizes?: never;
    disabled?: never;
}

/**
 * Attributes for remaining standard `<link>` relationships.
 */
export interface LinkGeneralAttrs extends BaseLinkAttrs {
    /** Relationship to the linked resource. */
    rel: Bindable<LinkOtherRel | "alternate" | "preconnect" | "dns-prefetch" | "expect">;
    /** URL of the linked resource. */
    href: Bindable<string>;
    sizes?: never;
    imageSrcset?: never;
    imageSizes?: never;
    as?: never;
    disabled?: never;
    color?: never;
}

/**
 * Attributes for `<link>` elements (discriminated union over `rel`, with
 * sub-variant constraints enforced by `LinkElementFactory`).
 */
export type LinkAttrs = StrictUnion<
    | LinkStylesheetUnionAttrs
    | LinkPreloadUnionAttrs
    | LinkAnyIconAttrs
    | LinkGeneralAttrs
>;

// =============================================================================
// <meta>
// =============================================================================

/**
 * Individual directive tokens for `<meta name="robots">` / `googlebot`.
 */
export type RobotsToken =
    | "index"
    | "noindex"
    | "follow"
    | "nofollow"
    | "none"
    | "all"
    | "noarchive"
    | "nosnippet"
    | "noimageindex"
    | "notranslate"
    | "nocache"
    | "indexifembedded"
    | "noai"
    | "noimageai"
    | `max-snippet:${number}`
    | `max-image-preview:${"none" | "standard" | "large"}`
    | `max-video-preview:${number}`;

/**
 * Content grammar for `<meta name="robots">` and `<meta name="googlebot">`.
 * `meta()` checks every directive of a literal, not only the first.
 */
export type RobotsContent =
    | RobotsToken
    | `unavailable_after:${string}`
    | `${RobotsToken}, ${string}`
    | `${RobotsToken},${string}`;

/**
 * Individual key-value directive for `<meta name="format-detection">`.
 */
export type FormatDetectionToken =
    `${"telephone" | "date" | "address" | "email" | "url"}=${"yes" | "no"}`;

/**
 * Content grammar for `<meta name="format-detection">`. `meta()` checks every
 * directive of a literal, not only the first.
 */
export type FormatDetectionContent =
    | FormatDetectionToken
    | `${FormatDetectionToken}, ${string}`
    | `${FormatDetectionToken},${string}`;

/**
 * Individual `property=value` pair for `<meta name="viewport">`.
 */
export type ViewportToken =
    | `width=${"device-width" | number}`
    | `height=${"device-height" | number}`
    | `${"initial-scale" | "minimum-scale" | "maximum-scale"}=${number}`
    | `user-scalable=${"yes" | "no" | 0 | 1}`
    | `interactive-widget=${"resizes-visual" | "resizes-content" | "overlays-content"}`
    | `viewport-fit=${"auto" | "contain" | "cover"}`
    | `shrink-to-fit=${"yes" | "no"}`;

/**
 * Checks a `robots` list. The date of `unavailable_after` may itself contain
 * commas, so what follows it isn't checked.
 */
type RobotsList<S> =
    S extends `unavailable_after:${string}`
        ? S
        : S extends `${infer Before},${"" | " "}unavailable_after:${string}`
            ? TokenList<Before, RobotsToken> extends Before
                ? S
                : TokenList<Before, RobotsToken>
            : TokenList<S, RobotsToken>;

/**
 * What a `<meta>`'s literal `content` must be for its `name`, for the names
 * whose content is a list of directives; other names resolve to `S` itself.
 */
export type MetaContentList<Name, S> =
    Name extends "robots" | "googlebot"
        ? RobotsList<S>
        : Name extends "viewport"
            ? TokenList<S, ViewportToken>
            : Name extends "format-detection"
                ? TokenList<S, FormatDetectionToken>
                : S;

/**
 * Valid `content` values for `<meta name="color-scheme">`.
 */
export type ColorSchemeMetaContent =
    | "normal"
    | "light"
    | "dark"
    | "light dark"
    | "dark light"
    | "only light"
    | "only dark";

/**
 * Valid `content` values for `<meta name="twitter:card">`.
 */
export type TwitterCardContent = "summary" | "summary_large_image" | "app" | "player";

/**
 * Valid `content` values for `<meta name="refresh">` (`http-equiv="refresh"`).
 */
export type RefreshContent =
    | `${number}`
    | `${number};url=${string}`
    | `${number}; url=${string}`;

/**
 * Valid Open Graph `og:type` values.
 */
export type OgTypeContent =
    | "website"
    | "article"
    | "book"
    | "profile"
    | "music.song"
    | "music.album"
    | "music.playlist"
    | "music.radio_station"
    | "video.movie"
    | "video.episode"
    | "video.tv_show"
    | "video.other"
    | (string & {});

/**
 * Narrowed `content` types for standard `<meta name="...">` entries.
 */
export interface MetaNameContentMap {
    "application-name": string;
    "author": string;
    "color-scheme": ColorSchemeMetaContent;
    "creator": string;
    "description": string;
    "format-detection": FormatDetectionContent;
    "generator": string;
    "google": "notranslate" | "nopagereadaloud" | (string & {});
    "googlebot": RobotsContent;
    "keywords": string;
    "mobile-web-app-capable": "yes" | "no";
    "apple-mobile-web-app-capable": "yes" | "no";
    "apple-mobile-web-app-status-bar-style": "default" | "black" | "black-translucent";
    "apple-mobile-web-app-title": string;
    "msapplication-TileColor": string;
    "msapplication-config": string;
    "publisher": string;
    "rating": "general" | "adult" | (string & {});
    "referrer": ReferrerPolicy;
    "robots": RobotsContent;
    "theme-color": string;
    "twitter:card": TwitterCardContent;
    "twitter:creator": string;
    "twitter:description": string;
    "twitter:domain": string;
    "twitter:image": string;
    "twitter:image:alt": string;
    "twitter:site": string;
    "twitter:title": string;
    "twitter:url": string;
    "viewport": string;
}

/**
 * Narrowed `content` types for `<meta http-equiv="...">` directives.
 */
export interface MetaHttpEquivContentMap {
    "content-type": `text/html;${"" | " "}charset=${"utf-8" | "UTF-8"}`;
    "default-style": string;
    "refresh": RefreshContent;
    "x-ua-compatible": "IE=edge" | "ie=edge" | (string & {});
    "content-security-policy": string;
}

/**
 * Narrowed `content` types for common Open Graph and article `<meta property="...">` entries.
 */
export interface MetaPropertyContentMap {
    "og:title": string;
    "og:type": OgTypeContent;
    "og:image": string;
    "og:image:url": string;
    "og:image:secure_url": string;
    "og:image:type": string;
    "og:image:width": string;
    "og:image:height": string;
    "og:image:alt": string;
    "og:url": string;
    "og:description": string;
    "og:site_name": string;
    "og:locale": string;
    "og:locale:alternate": string;
    "og:audio": string;
    "og:video": string;
    "article:published_time": string;
    "article:modified_time": string;
    "article:expiration_time": string;
    "article:author": string;
    "article:section": string;
    "article:tag": string;
}

/**
 * Base attributes for content-bearing `<meta>` variants.
 */
export interface BaseMetaAttrs extends MetadataAttributes {
    /** Metadata content. */
    content: Bindable<string>;
}

/**
 * Attributes for `<meta name="..." content="...">`. `media` is only allowed for `name="theme-color"`.
 */
export interface MetaNameAttrs extends BaseMetaAttrs {
    /** Name of the metadata. */
    name: Bindable<keyof MetaNameContentMap | (string & {})>;
    /** Media query (only valid with `name="theme-color"`). */
    media?: Bindable<MediaQuery>;
    httpEquiv?: never;
    charset?: never;
    property?: never;
    itemProp?: never;
}

/**
 * Attributes for `<meta http-equiv="..." content="...">`.
 */
export interface MetaHttpEquivAttrs extends BaseMetaAttrs {
    name?: never;
    /** Pragma directive. */
    httpEquiv: Bindable<HttpEquiv>;
    charset?: never;
    property?: never;
    itemProp?: never;
    media?: never;
}

/**
 * Attributes for `<meta charset="utf-8">`.
 */
export interface MetaCharsetAttrs extends MetadataAttributes {
    /** Character encoding (HTML5 requires `"utf-8"`). */
    charset: Bindable<"utf-8">;
    name?: never;
    httpEquiv?: never;
    content?: never;
    property?: never;
    itemProp?: never;
    media?: never;
}

/**
 * Open Graph (and other RDFa) metadata, which link previews read:
 * `meta({ property: "og:title", content: "My app" })`.
 */
export interface MetaPropertyAttrs extends BaseMetaAttrs {
    /** The property, e.g. `"og:title"`, `"og:image"`. */
    property: Bindable<keyof MetaPropertyContentMap | (string & {})>;
    name?: never;
    httpEquiv?: never;
    charset?: never;
    itemProp?: never;
    media?: never;
}

/**
 * Microdata `<meta itemprop="..." content="...">`.
 */
export interface MetaItemPropAttrs extends BaseMetaAttrs {
    /** Microdata property name. */
    itemProp: Bindable<string>;
    name?: never;
    httpEquiv?: never;
    charset?: never;
    property?: never;
    media?: never;
}

/**
 * Attributes for `<meta>` elements (discriminated union).
 */
export type MetaAttrs = StrictUnion<
    | MetaNameAttrs
    | MetaHttpEquivAttrs
    | MetaCharsetAttrs
    | MetaPropertyAttrs
    | MetaItemPropAttrs
>;

// =============================================================================
// <script>
// =============================================================================

/**
 * JSON-serializable value for structured `<script>` data blocks.
 */
export type JsonValue =
    | string
    | number
    | boolean
    | null
    | readonly JsonValue[]
    | { readonly [key: string]: JsonValue | undefined };

/**
 * Structured payload for `<script type="importmap">`.
 */
export interface ImportMap {
    /** Top-level bare-specifier to URL mappings. */
    readonly imports?: Readonly<Record<string, string>>;
    /** Path-scoped specifier overrides. */
    readonly scopes?: Readonly<Record<string, Readonly<Record<string, string>>>>;
    /** Subresource integrity metadata keyed by resolved module URL. */
    readonly integrity?: Readonly<Record<string, string>>;
}

/**
 * A URL pattern of a document rule: a pattern string, or the parts of a `URLPattern`.
 */
export type SpeculationUrlPattern =
    | string
    | {
        readonly [Part in
            | "protocol" | "username" | "password" | "hostname" | "port"
            | "pathname" | "search" | "hash" | "baseURL"]?: string;
    };

/**
 * Which of the document's links a rule applies to. Exactly one of `and`, `or`,
 * `not`, `href_matches` and `selector_matches`; nest them to combine.
 */
export type SpeculationPredicate = StrictUnion<
    | {
        /** Links that match all of these. */
        readonly and: readonly SpeculationPredicate[];
    }
    | {
        /** Links that match any of these. */
        readonly or: readonly SpeculationPredicate[];
    }
    | {
        /** Links that don't match this. */
        readonly not: SpeculationPredicate;
    }
    | {
        /** Links whose URL matches a pattern, e.g. `"/articles/*"`. */
        readonly href_matches: SpeculationUrlPattern | readonly SpeculationUrlPattern[];
        /** What the patterns are relative to. */
        readonly relative_to?: "ruleset" | "document";
    }
    | {
        /** Links that match a CSS selector. */
        readonly selector_matches: string | readonly string[];
    }
>;

/**
 * Keys every speculation rule may have.
 */
interface SpeculationRuleBase {
    /** How eagerly the browser should speculate. */
    readonly eagerness?: "immediate" | "eager" | "moderate" | "conservative";
    /** Requirements imposed on the speculation. */
    readonly requires?: readonly ("anonymous-client-ip-when-cross-origin")[];
    /** Referrer policy for speculative fetches. */
    readonly referrer_policy?: ReferrerPolicy;
    /** Optional tag sent in `Sec-Speculation-Tags`. */
    readonly tag?: string;
    /** Target browsing context hint for prerendering. */
    readonly target_hint?: "_self" | "_blank";
    /** Expected `No-Vary-Search` header value. */
    readonly expects_no_vary_search?: string;
}

/**
 * A speculation rule that names its URLs.
 */
export interface SpeculationListRule extends SpeculationRuleBase {
    /** The rule names its URLs (the default when `urls` is given). */
    readonly source?: "list";
    /** The URLs to load ahead of time. */
    readonly urls: readonly string[];
    /** What relative URLs in `urls` are relative to. */
    readonly relative_to?: "ruleset" | "document";
    readonly where?: never;
}

/**
 * A speculation rule for the document's own links: `source: "document"`,
 * `where`, or both.
 */
export type SpeculationDocumentRule = SpeculationRuleBase & {
    readonly urls?: never;
    readonly relative_to?: never;
} & (
    | {
        /** The rule applies to the document's links. */
        readonly source: "document";
        /** Which links (all of them when omitted). */
        readonly where?: SpeculationPredicate;
    }
    | {
        readonly source?: never;
        /** Which of the document's links. */
        readonly where: SpeculationPredicate;
    }
);

/**
 * Single rule entry for `<script type="speculationrules">`: a list of URLs, or
 * a match over the document's links. Browsers drop a rule that mixes the two.
 */
export type SpeculationRule = SpeculationListRule | SpeculationDocumentRule;

/**
 * Structured payload for `<script type="speculationrules">`.
 */
export interface SpeculationRules {
    /** Tag sent in `Sec-Speculation-Tags` for every rule. */
    readonly tag?: string;
    /** Rules for prefetching navigations. */
    readonly prefetch?: readonly SpeculationRule[];
    /** Rules for prerendering navigations. */
    readonly prerender?: readonly SpeculationRule[];
}

/**
 * Structured payload for `<script type="application/ld+json">` (Schema.org JSON-LD).
 */
export interface JsonLd {
    /** JSON-LD context URI (typically `"https://schema.org"`). */
    readonly "@context": "https://schema.org" | (string & {});
    /** Schema.org entity type (e.g. `"WebSite"`, `"Article"`, `"Organization"`). */
    readonly "@type": string;
    /** Additional Schema.org fields. */
    readonly [key: string]: JsonValue | undefined;
}

/**
 * Attributes shared by external (fetched) `<script>` elements.
 */
interface BaseExternalScriptAttrs extends NoncedAttributes {
    /** URL of the external script. */
    src: Bindable<string>;
    /** Execute as soon as fetched, without waiting for HTML parsing. */
    async?: Bindable<boolean>;
    /** CORS settings for fetching the script. */
    crossOrigin?: Bindable<CrossOrigin>;
    /** Subresource integrity hash metadata. */
    integrity?: Bindable<string>;
    /** Referrer policy for fetches. */
    referrerPolicy?: Bindable<ReferrerPolicy>;
    /** Whether the script blocks rendering. */
    blocking?: Bindable<"render">;
    /** Fetch priority hint. */
    fetchPriority?: Bindable<FetchPriority>;
}

/**
 * Attributes for external classic `<script src="...">`.
 */
export interface ScriptClassicAttrs extends BaseExternalScriptAttrs {
    /** Classic script MIME type (optional; default in HTML). */
    type?: Bindable<"text/javascript" | "application/javascript">;
    /** Defer execution until the document has been parsed. */
    defer?: Bindable<boolean>;
    /** Do not execute in browsers supporting ES modules. */
    noModule?: Bindable<boolean>;
}

/**
 * Attributes for external ES module `<script type="module" src="...">`.
 * `defer` and `noModule` are forbidden per the HTML spec.
 */
export interface ScriptModuleAttrs extends BaseExternalScriptAttrs {
    /** ES module script type. */
    type: Bindable<"module">;
    defer?: never;
    noModule?: never;
}

/**
 * Attributes for inline classic `<script>` with `textContent`.
 */
export interface ScriptInlineClassicAttrs extends NoncedAttributes, TextAttributes {
    /** Optional classic script MIME type. */
    type?: Bindable<"text/javascript" | "application/javascript">;
    /** Do not execute in browsers supporting ES modules. */
    noModule?: Bindable<boolean>;
    src?: never;
    async?: never;
    defer?: never;
    crossOrigin?: never;
    integrity?: never;
    referrerPolicy?: never;
    fetchPriority?: never;
    blocking?: never;
}

/**
 * Attributes for inline ES module `<script type="module">`.
 */
export interface ScriptInlineModuleAttrs extends NoncedAttributes, TextAttributes {
    /** ES module script type. */
    type: Bindable<"module">;
    src?: never;
    async?: never;
    defer?: never;
    noModule?: never;
    crossOrigin?: never;
    integrity?: never;
    referrerPolicy?: never;
    fetchPriority?: never;
    blocking?: never;
}

/**
 * Attributes for `<script type="importmap">`.
 */
export interface ScriptImportMapAttrs extends NoncedAttributes, TextAttributes {
    /** Import map script type. */
    type: Bindable<"importmap">;
    src?: never;
    async?: never;
    defer?: never;
    noModule?: never;
    crossOrigin?: never;
    integrity?: never;
    referrerPolicy?: never;
    fetchPriority?: never;
    blocking?: never;
}

/**
 * Attributes for `<script type="speculationrules">`.
 */
export interface ScriptSpeculationRulesAttrs extends NoncedAttributes, TextAttributes {
    /** Speculation rules script type. */
    type: Bindable<"speculationrules">;
    src?: never;
    async?: never;
    defer?: never;
    noModule?: never;
    crossOrigin?: never;
    integrity?: never;
    referrerPolicy?: never;
    fetchPriority?: never;
    blocking?: never;
}

/**
 * Attributes for `<script type="application/ld+json">`.
 */
export interface ScriptJsonLdAttrs extends NoncedAttributes, TextAttributes {
    /** JSON-LD structured data type. */
    type: Bindable<"application/ld+json">;
    src?: never;
    async?: never;
    defer?: never;
    noModule?: never;
    crossOrigin?: never;
    integrity?: never;
    referrerPolicy?: never;
    fetchPriority?: never;
    blocking?: never;
}

/**
 * Attributes for `<script type="application/json">` data blocks.
 */
export interface ScriptJsonDataAttrs extends NoncedAttributes, TextAttributes {
    /** JSON data block type. */
    type: Bindable<"application/json">;
    src?: never;
    async?: never;
    defer?: never;
    noModule?: never;
    crossOrigin?: never;
    integrity?: never;
    referrerPolicy?: never;
    fetchPriority?: never;
    blocking?: never;
}

/**
 * Attributes for `<script>` elements (compact discriminated union over `type`;
 * external vs inline and payload rules are enforced by `ScriptElementFactory`).
 */
export interface ScriptDataUnionAttrs extends NoncedAttributes, TextAttributes {
    /** Structured data / import map script type. */
    type: Bindable<"importmap" | "speculationrules" | "application/ld+json" | "application/json">;
    src?: never;
    async?: never;
    defer?: never;
    noModule?: never;
    crossOrigin?: never;
    integrity?: never;
    referrerPolicy?: never;
    fetchPriority?: never;
    blocking?: never;
}

/**
 * Attributes for `<script>` elements (discriminated union over `type`).
 */
export type ScriptAttrs = StrictUnion<
    | ScriptClassicAttrs
    | ScriptModuleAttrs
    | ScriptDataUnionAttrs
>;

// =============================================================================
// <style>
// =============================================================================

/**
 * Attributes for `<style>` elements.
 */
export interface StyleAttrs extends NoncedAttributes, TextAttributes {
    /** Media query determining when the stylesheet applies. */
    media?: Bindable<MediaQuery>;
    /** Whether the style blocks rendering. */
    blocking?: Bindable<"render">;
    /** Whether the stylesheet is disabled. */
    disabled?: Bindable<boolean>;
}

// =============================================================================
// <template>
// =============================================================================

/**
 * Attributes for `<template>` without declarative Shadow DOM.
 */
export interface TemplatePlainAttrs extends MetadataAttributes {
    shadowRootMode?: never;
    shadowRootDelegatesFocus?: never;
    shadowRootClonable?: never;
    shadowRootSerializable?: never;
    shadowRootCustomElementRegistry?: never;
}

/**
 * Attributes for `<template>` with declarative Shadow DOM (`shadowRootMode` set).
 */
export interface TemplateShadowAttrs extends MetadataAttributes {
    /** Shadow root encapsulation mode. */
    shadowRootMode: Bindable<"open" | "closed">;
    /** Whether the shadow root delegates focus. */
    shadowRootDelegatesFocus?: Bindable<boolean>;
    /** Whether the shadow root is clonable. */
    shadowRootClonable?: Bindable<boolean>;
    /** Whether the shadow root is serializable. */
    shadowRootSerializable?: Bindable<boolean>;
    /** Name of the custom element registry scoped to this shadow root. */
    shadowRootCustomElementRegistry?: Bindable<string>;
}

/**
 * Attributes for `<template>` elements (shadow root props require
 * `shadowRootMode`, enforced by `TemplateElementFactory`).
 */
export interface TemplateAttrs extends MetadataAttributes {
    /** Shadow root encapsulation mode. */
    shadowRootMode?: Bindable<"open" | "closed">;
    /** Whether the shadow root delegates focus. */
    shadowRootDelegatesFocus?: Bindable<boolean>;
    /** Whether the shadow root is clonable. */
    shadowRootClonable?: Bindable<boolean>;
    /** Whether the shadow root is serializable. */
    shadowRootSerializable?: Bindable<boolean>;
    /** Name of the custom element registry scoped to this shadow root. */
    shadowRootCustomElementRegistry?: Bindable<string>;
}
