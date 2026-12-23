/**
 * Table-driven HTML5 & SVG 2 content-model rules for `fia/check` (`W114` and
 * `W223`). Pure data + lookup helpers — zero side effects, zero runtime bundle
 * cost (`fia/check` is compile-time only).
 */

/** Namespace of a DOM element. */
export type TagNs = "html" | "svg";

/** Qualified tag key, e.g. `"html:tr"` or `"svg:circle"`. */
export type QualTag = `${TagNs}:${string}`;

// =============================================================================
// TRAIT BITMASK (32-bit, fast transitive ancestor/descendant checks)
// =============================================================================

export const T_NONE = 0;
/** Block-level flow element that breaks `<p>` (HTML5 parser auto-closes) and phrasing parents. */
export const T_BLOCK = 1 << 0;
/** Interactive content forbidden inside `<a>` and `<button>`. */
export const T_INTERACTIVE = 1 << 1;
/** `<a>` (HTML) — parser closes outer `<a>`. */
export const T_A = 1 << 2;
/** `<button>` — parser closes outer `<button>`. */
export const T_BUTTON = 1 << 3;
/** `<form>` — parser drops nested `<form>`. */
export const T_FORM = 1 << 4;
/** `<h1>`–`<h6>` — parser closes outer heading; forbidden inside `dt`/`th`/`address`. */
export const T_HEADING = 1 << 5;
/** `<article>`, `<aside>`, `<nav>`, `<section>`. */
export const T_SECTIONING = 1 << 6;
/** `<header>`, `<footer>` — cannot nest inside `<header>`/`<footer>`. */
export const T_HEADER_FOOTER = 1 << 7;
/** `<main>` — cannot sit inside `<article>`/`<aside>`/`<nav>`/`<header>`/`<footer>`. */
export const T_MAIN = 1 << 8;
/** `<label>` — cannot nest inside `<label>`. */
export const T_LABEL = 1 << 9;
/** `<dfn>` — cannot nest inside `<dfn>`. */
export const T_DFN = 1 << 10;
/** `<meter>` — cannot nest inside `<meter>`. */
export const T_METER = 1 << 11;
/** `<progress>` — cannot nest inside `<progress>`. */
export const T_PROGRESS = 1 << 12;
/** `<address>` — cannot nest inside `<address>`. */
export const T_ADDRESS = 1 << 13;
/** `<table>` — cannot nest inside `<caption>`. */
export const T_TABLE = 1 << 14;
/** `<audio>`, `<video>` — cannot nest inside `<audio>`/`<video>`. */
export const T_MEDIA = 1 << 15;
/** `<ruby>` — cannot nest inside `<ruby>`. */
export const T_RUBY = 1 << 16;
/** `<hgroup>` — forbidden inside `dt`/`th`/`address`. */
export const T_HGROUP = 1 << 17;
/** Any HTML tag (used to catch HTML inside `<svg>` without `<foreignObject>`). */
export const T_HTML_EL = 1 << 18;
/** Any non-root SVG tag (used to catch SVG children outside `<svg>`). */
export const T_SVG_CHILD = 1 << 19;
/** SVG shape elements (forbidden inside `<text>`). */
export const T_SVG_SHAPE = 1 << 20;

export const ALL_TRAITS = [
  T_BLOCK,
  T_INTERACTIVE,
  T_A,
  T_BUTTON,
  T_FORM,
  T_HEADING,
  T_SECTIONING,
  T_HEADER_FOOTER,
  T_MAIN,
  T_LABEL,
  T_DFN,
  T_METER,
  T_PROGRESS,
  T_ADDRESS,
  T_TABLE,
  T_MEDIA,
  T_RUBY,
  T_HGROUP,
  T_HTML_EL,
  T_SVG_CHILD,
  T_SVG_SHAPE,
] as const;

// =============================================================================
// NAME NORMALIZATION (Fia export name → DOM localName)
// =============================================================================

const HTML_NAME_ALIASES: Readonly<Record<string, string>> = {
  var_: "var",
};

const SVG_NAME_ALIASES: Readonly<Record<string, string>> = {
  svgSwitch: "switch",
  svgMask: "mask",
  svgFilter: "filter",
  svgSet: "set",
  svgTitle: "title",
  svgG: "g",
  svgDefs: "defs",
  svgSymbol: "symbol",
  svgUse: "use",
  svgImage: "image",
  svgForeignObject: "foreignObject",
  svgRect: "rect",
  svgCircle: "circle",
  svgEllipse: "ellipse",
  svgLine: "line",
  svgPolyline: "polyline",
  svgPolygon: "polygon",
  svgPath: "path",
  svgText: "text",
  svgTspan: "tspan",
  svgTextPath: "textPath",
  svgLinearGradient: "linearGradient",
  svgRadialGradient: "radialGradient",
  svgStop: "stop",
  svgPattern: "pattern",
  svgClipPath: "clipPath",
  svgMarker: "marker",
  svgFeGaussianBlur: "feGaussianBlur",
  svgFeDropShadow: "feDropShadow",
  svgFeBlend: "feBlend",
  svgFeColorMatrix: "feColorMatrix",
  svgFeOffset: "feOffset",
  svgFeMerge: "feMerge",
  svgFeMergeNode: "feMergeNode",
  svgAnimate: "animate",
  svgAnimateMotion: "animateMotion",
  svgAnimateTransform: "animateTransform",
  svgDesc: "desc",
  svgMetadata: "metadata",
};

/** Resolve a Fia element export name and namespace to its qualified DOM tag. */
export function resolveQualTag(ns: TagNs, exportName: string): QualTag {
  const local = ns === "svg" ? (SVG_NAME_ALIASES[exportName] ?? exportName) : (HTML_NAME_ALIASES[exportName] ?? exportName);
  return `${ns}:${local}`;
}

/** Human-readable element label, e.g. `"<table>"` or `"<svg:circle>"`. */
export function formatTag(q: QualTag): string {
  return q.startsWith("svg:") ? `<${q.slice(4)}>` : `<${q.slice(5)}>`;
}

// =============================================================================
// HTML TAG SETS
// =============================================================================

/** All 32 HTML flow-block tags that auto-close `<p>` and are invalid in phrasing parents. */
export const HTML_BLOCK_TAGS: ReadonlySet<string> = new Set([
  "address", "article", "aside", "blockquote", "details", "dialog", "div", "dl",
  "fieldset", "figcaption", "figure", "footer", "form",
  "h1", "h2", "h3", "h4", "h5", "h6",
  "header", "hgroup", "hr", "main", "menu", "nav", "ol", "p", "pre",
  "search", "section", "table", "ul",
]);

/** Elements with transparent content models (inherit their parent's phrasing/flow rule). */
export const TRANSPARENT_TAGS: ReadonlySet<QualTag> = new Set([
  "html:a", "html:ins", "html:del", "html:slot", "html:map", "html:noscript",
  "html:canvas", "html:object", "html:audio", "html:video",
]);

/** Elements that only accept phrasing content (no block descendants). */
export const PHRASING_ONLY_PARENTS: ReadonlySet<string> = new Set([
  "p", "h1", "h2", "h3", "h4", "h5", "h6", "pre",
  "span", "strong", "em", "small", "mark", "code", "samp", "kbd", "var",
  "i", "b", "u", "s", "sub", "sup", "abbr", "cite", "dfn", "q",
  "time", "data", "bdi", "bdo", "label", "output",
]);

/** Interactive elements forbidden inside `<a>` or `<button>`. */
const ALWAYS_INTERACTIVE: ReadonlySet<string> = new Set([
  "button", "details", "embed", "iframe", "label", "select", "textarea",
]);

const HEADINGS = new Set(["h1", "h2", "h3", "h4", "h5", "h6"]);
const SECTIONING = new Set(["article", "aside", "nav", "section"]);
const SCRIPT_SUPPORT = ["script", "template"] as const;

const SVG_FILTER_PRIMITIVES = new Set([
  "feBlend", "feColorMatrix", "feComponentTransfer", "feComposite",
  "feConvolveMatrix", "feDiffuseLighting", "feDisplacementMap", "feDropShadow",
  "feFlood", "feGaussianBlur", "feImage", "feMerge", "feMorphology", "feOffset",
  "feSpecularLighting", "feTile", "feTurbulence",
]);

const SVG_DESCRIPTIVE_OR_ANIM = new Set([
  "desc", "title", "metadata", "animate", "animateMotion", "animateTransform", "set",
]);

const SVG_SHAPES = new Set([
  "rect", "circle", "ellipse", "line", "polyline", "polygon", "path",
]);

// =============================================================================
// TRAIT COMPUTATION FOR A SINGLE ELEMENT CALL
// =============================================================================

export interface CallAttrHints {
  /** True for `input({ type: "hidden" })`. */
  readonly isHiddenInput: boolean;
  /** True for `audio({ controls: true })` / `video({ controls: true })`. */
  readonly hasControls: boolean;
  /** True for `meta`/`link` with `itemProp` (valid in body as microdata). */
  readonly hasItemProp: boolean;
  /** True for `a` without `href` (not interactive). */
  readonly isLinkWithoutHref: boolean;
}

/** Trait bitmask for a single element call, taking relevant static attributes into account. */
export function traitsOfTag(q: QualTag, hints: CallAttrHints): number {
  let mask = 0;
  if (q.startsWith("html:")) {
    const t = q.slice(5);
    mask |= T_HTML_EL;
    if (HTML_BLOCK_TAGS.has(t)) mask |= T_BLOCK;
    if (t === "a" && !hints.isLinkWithoutHref) mask |= T_A | T_INTERACTIVE;
    else if (t === "a") mask |= T_A;
    if (t === "button") mask |= T_BUTTON | T_INTERACTIVE;
    if (ALWAYS_INTERACTIVE.has(t)) mask |= T_INTERACTIVE;
    if (t === "input" && !hints.isHiddenInput) mask |= T_INTERACTIVE;
    if ((t === "audio" || t === "video") && hints.hasControls) mask |= T_INTERACTIVE;
    if (t === "form") mask |= T_FORM;
    if (HEADINGS.has(t)) mask |= T_HEADING;
    if (SECTIONING.has(t)) mask |= T_SECTIONING;
    if (t === "header" || t === "footer") mask |= T_HEADER_FOOTER;
    if (t === "main") mask |= T_MAIN;
    if (t === "label") mask |= T_LABEL;
    if (t === "dfn") mask |= T_DFN;
    if (t === "meter") mask |= T_METER;
    if (t === "progress") mask |= T_PROGRESS;
    if (t === "address") mask |= T_ADDRESS;
    if (t === "table") mask |= T_TABLE;
    if (t === "audio" || t === "video") mask |= T_MEDIA;
    if (t === "ruby") mask |= T_RUBY;
    if (t === "hgroup") mask |= T_HGROUP;
  } else {
    const t = q.slice(4);
    if (t !== "svg") mask |= T_SVG_CHILD;
    if (SVG_SHAPES.has(t)) mask |= T_SVG_SHAPE;
  }
  return mask;
}

// =============================================================================
// DIRECT-CHILD ALLOWLISTS (Parent → Only Allowed Direct Children)
// =============================================================================

export interface ChildAllowRule {
  readonly allowed: ReadonlySet<string>;
  readonly message: (parent: QualTag, child: QualTag) => string;
}

const makeHtmlSet = (tags: readonly string[]): ReadonlySet<string> => new Set(tags.map((t) => `html:${t}`));

export const DIRECT_CHILD_ALLOWLIST: Readonly<Record<string, ChildAllowRule>> = {
  "html:html": {
    allowed: makeHtmlSet(["head", "body"]),
    message: (_p, c) => `${formatTag(c)} cannot be a direct child of <html>. Only head() and body() belong inside html().`,
  },
  "html:head": {
    allowed: makeHtmlSet(["title", "base", "link", "meta", "style", "script", "noscript", "template"]),
    message: (_p, c) => `${formatTag(c)} cannot be inside <head>: the HTML parser closes </head> early and moves it to <body>. Only metadata tags (title, base, link, meta, style, script, noscript, template) belong in head().`,
  },
  "html:ul": {
    allowed: makeHtmlSet(["li", ...SCRIPT_SUPPORT]),
    message: (_p, c) => `${formatTag(c)} cannot be a direct child of <ul>. Only li() (or script/template) may appear directly inside ul().`,
  },
  "html:ol": {
    allowed: makeHtmlSet(["li", ...SCRIPT_SUPPORT]),
    message: (_p, c) => `${formatTag(c)} cannot be a direct child of <ol>. Only li() (or script/template) may appear directly inside ol().`,
  },
  "html:menu": {
    allowed: makeHtmlSet(["li", ...SCRIPT_SUPPORT]),
    message: (_p, c) => `${formatTag(c)} cannot be a direct child of <menu>. Only li() (or script/template) may appear directly inside menu().`,
  },
  "html:dl": {
    allowed: makeHtmlSet(["dt", "dd", "div", ...SCRIPT_SUPPORT]),
    message: (_p, c) => `${formatTag(c)} cannot be a direct child of <dl>. Use dt() for terms and dd() for descriptions (optionally grouped in div()).`,
  },
  "html:table": {
    allowed: makeHtmlSet(["caption", "colgroup", "thead", "tbody", "tfoot", ...SCRIPT_SUPPORT]),
    message: (_p, c) =>
      c === "html:tr"
        ? `tr() cannot be a direct child of <table>: browsers insert an implicit <tbody>, breaking hydration (W108). Wrap it in tbody(() => tr(...)).`
        : `${formatTag(c)} cannot be a direct child of <table>: browsers foster-parent it outside the table, breaking layout and hydration.`,
  },
  "html:thead": {
    allowed: makeHtmlSet(["tr", ...SCRIPT_SUPPORT]),
    message: (_p, c) => `${formatTag(c)} cannot be a direct child of <thead>: only tr() belongs inside thead() (other tags are foster-parented outside <table>).`,
  },
  "html:tbody": {
    allowed: makeHtmlSet(["tr", ...SCRIPT_SUPPORT]),
    message: (_p, c) => `${formatTag(c)} cannot be a direct child of <tbody>: only tr() belongs inside tbody() (other tags are foster-parented outside <table>).`,
  },
  "html:tfoot": {
    allowed: makeHtmlSet(["tr", ...SCRIPT_SUPPORT]),
    message: (_p, c) => `${formatTag(c)} cannot be a direct child of <tfoot>: only tr() belongs inside tfoot() (other tags are foster-parented outside <table>).`,
  },
  "html:tr": {
    allowed: makeHtmlSet(["td", "th", ...SCRIPT_SUPPORT]),
    message: (_p, c) => `${formatTag(c)} cannot be a direct child of <tr>: only td() or th() belongs inside tr() (other tags are foster-parented outside <table>).`,
  },
  "html:colgroup": {
    allowed: makeHtmlSet(["col", "template"]),
    message: (_p, c) => `${formatTag(c)} cannot be a direct child of <colgroup>. Only col() (or template()) belongs inside colgroup().`,
  },
  "html:select": {
    allowed: makeHtmlSet(["option", "optgroup", "hr", ...SCRIPT_SUPPORT]),
    message: (_p, c) => `${formatTag(c)} cannot be a direct child of <select>. Only option(), optgroup(), or hr() belongs inside select().`,
  },
  "html:optgroup": {
    allowed: makeHtmlSet(["option", "legend", ...SCRIPT_SUPPORT]),
    message: (_p, c) => `${formatTag(c)} cannot be a direct child of <optgroup>. Only option() (or legend() for customizable selects) belongs inside optgroup().`,
  },
  "html:hgroup": {
    allowed: makeHtmlSet(["h1", "h2", "h3", "h4", "h5", "h6", "p", ...SCRIPT_SUPPORT]),
    message: (_p, c) => `${formatTag(c)} cannot be a direct child of <hgroup>. Only a heading (h1–h6) and p() belong inside hgroup().`,
  },
  "html:picture": {
    allowed: makeHtmlSet(["source", "img", ...SCRIPT_SUPPORT]),
    message: (_p, c) => `${formatTag(c)} cannot be a direct child of <picture>. Only source() and one img() belong inside picture().`,
  },
  "svg:clipPath": {
    allowed: new Set([...SVG_SHAPES, "text", "use", ...SVG_DESCRIPTIVE_OR_ANIM].map((t) => `svg:${t}`)),
    message: (_p, c) =>
      c === "svg:g"
        ? `<g> is ignored inside <clipPath>. Place shapes directly inside svgClipPath().`
        : `${formatTag(c)} is not a valid child of <clipPath>. Place shapes, text, or <use> directly inside svgClipPath().`,
  },
  "svg:filter": {
    allowed: new Set([...SVG_FILTER_PRIMITIVES, ...SVG_DESCRIPTIVE_OR_ANIM].map((t) => `svg:${t}`)),
    message: (_p, c) => `${formatTag(c)} cannot be inside <filter>. Only SVG filter primitives (fe*) belong inside svgFilter().`,
  },
};

/** `<noscript>` inside `<head>` only allows `link`, `style`, and `meta`. */
export const HEAD_NOSCRIPT_ALLOWED: ReadonlySet<string> = /*#__PURE__*/ makeHtmlSet(["link", "style", "meta"]);

/** `<div>` directly inside `<dl>` only allows `dt`, `dd`, `script`, and `template`. */
export const DL_DIV_ALLOWED: ReadonlySet<string> = /*#__PURE__*/ makeHtmlSet(["dt", "dd", ...SCRIPT_SUPPORT]);

// =============================================================================
// REQUIRED DIRECT PARENT (Orphan Child → Valid Parents)
// =============================================================================

export interface RequiredParentRule {
  readonly parents: readonly QualTag[];
  readonly hint: string;
}

export const REQUIRED_DIRECT_PARENT: Readonly<Record<string, RequiredParentRule>> = {
  "html:li": { parents: ["html:ul", "html:ol", "html:menu"], hint: "ul(), ol(), or menu()" },
  "html:dt": { parents: ["html:dl"], hint: "dl() (or a div() directly inside dl())" },
  "html:dd": { parents: ["html:dl"], hint: "dl() (or a div() directly inside dl())" },
  "html:caption": { parents: ["html:table"], hint: "table()" },
  "html:colgroup": { parents: ["html:table"], hint: "table()" },
  "html:thead": { parents: ["html:table"], hint: "table()" },
  "html:tbody": { parents: ["html:table"], hint: "table()" },
  "html:tfoot": { parents: ["html:table"], hint: "table()" },
  "html:col": { parents: ["html:colgroup"], hint: "colgroup()" },
  "html:tr": { parents: ["html:thead", "html:tbody", "html:tfoot"], hint: "thead(), tbody(), or tfoot()" },
  "html:td": { parents: ["html:tr"], hint: "tr()" },
  "html:th": { parents: ["html:tr"], hint: "tr()" },
  "html:optgroup": { parents: ["html:select"], hint: "select()" },
  "html:option": { parents: ["html:select", "html:optgroup", "html:datalist"], hint: "select(), optgroup(), or datalist()" },
  "html:summary": { parents: ["html:details"], hint: "details()" },
  "html:legend": { parents: ["html:fieldset", "html:optgroup"], hint: "fieldset() or optgroup()" },
  "html:figcaption": { parents: ["html:figure"], hint: "figure()" },
  "html:source": { parents: ["html:picture", "html:video", "html:audio"], hint: "picture(), video(), or audio()" },
  "html:track": { parents: ["html:video", "html:audio"], hint: "video() or audio()" },
  "html:rt": { parents: ["html:ruby"], hint: "ruby()" },
  "html:rp": { parents: ["html:ruby"], hint: "ruby()" },
  "svg:stop": { parents: ["svg:linearGradient", "svg:radialGradient"], hint: "svgLinearGradient() or svgRadialGradient()" },
  "svg:feMergeNode": { parents: ["svg:feMerge"], hint: "svgFeMerge()" },
  "svg:feFuncR": { parents: ["svg:feComponentTransfer"], hint: "feComponentTransfer()" },
  "svg:feFuncG": { parents: ["svg:feComponentTransfer"], hint: "feComponentTransfer()" },
  "svg:feFuncB": { parents: ["svg:feComponentTransfer"], hint: "feComponentTransfer()" },
  "svg:feFuncA": { parents: ["svg:feComponentTransfer"], hint: "feComponentTransfer()" },
  "svg:feDistantLight": { parents: ["svg:feDiffuseLighting", "svg:feSpecularLighting"], hint: "feDiffuseLighting() or feSpecularLighting()" },
  "svg:fePointLight": { parents: ["svg:feDiffuseLighting", "svg:feSpecularLighting"], hint: "feDiffuseLighting() or feSpecularLighting()" },
  "svg:feSpotLight": { parents: ["svg:feDiffuseLighting", "svg:feSpecularLighting"], hint: "feDiffuseLighting() or feSpecularLighting()" },
  "svg:mpath": { parents: ["svg:animateMotion"], hint: "svgAnimateMotion()" },
  "svg:tspan": { parents: ["svg:text", "svg:tspan"], hint: "svgText() or svgTspan()" },
  "svg:textPath": { parents: ["svg:text"], hint: "svgText()" },
};

// =============================================================================
// FORBIDDEN TRANSITIVE ANCESTOR → DESCENDANT RULES
// =============================================================================

export interface ForbiddenDescendantRule {
  readonly trait: number;
  readonly code: "W114" | "W223";
  readonly message: (ancestor: QualTag, chain: string) => string;
}

/**
 * Returns the forbidden-descendant rules enforced by a given ancestor tag.
 * Checked transitively across intermediate elements and helper functions,
 * stopping at scope-reset boundaries (`Portal`, `template`, `foreignObject`).
 */
export function forbiddenRulesFor(ancestor: QualTag): readonly ForbiddenDescendantRule[] {
  if (ancestor.startsWith("svg:")) {
    const t = ancestor.slice(4);
    if (t === "text" || t === "tspan" || t === "textPath") {
      return [
        {
          trait: T_SVG_SHAPE,
          code: "W114",
          message: (_a, chain) => `${chain} cannot appear inside ${formatTag(ancestor)}. Place shapes outside svgText().`,
        },
      ];
    }
    return [];
  }

  const t = ancestor.slice(5);
  const rules: ForbiddenDescendantRule[] = [];

  if (t === "a") {
    rules.push({
      trait: T_A,
      code: "W114",
      message: (_a, chain) => `${chain} cannot be nested inside <a>: the HTML parser closes the outer <a> before the inner one. Move it next to a().`,
    });
    rules.push({
      trait: T_INTERACTIVE,
      code: "W223",
      message: (_a, chain) => `${chain} is interactive and cannot be nested inside <a>: keyboards and screen readers cannot reach nested controls reliably. Move it next to a().`,
    });
  } else if (t === "button") {
    rules.push({
      trait: T_BUTTON,
      code: "W114",
      message: (_a, chain) => `${chain} cannot be nested inside <button>: the HTML parser closes the outer <button> before the inner one. Move it next to button().`,
    });
    rules.push({
      trait: T_INTERACTIVE,
      code: "W223",
      message: (_a, chain) => `${chain} is interactive and cannot be nested inside <button>: keyboards and screen readers cannot reach nested controls reliably. Move it next to button().`,
    });
  } else if (t === "form") {
    rules.push({
      trait: T_FORM,
      code: "W114",
      message: (_a, chain) => `${chain} cannot be nested inside <form>: browsers silently drop nested <form> tags. Keep forms as siblings or use the form attribute.`,
    });
  } else if (HEADINGS.has(t)) {
    rules.push({
      trait: T_HEADING,
      code: "W114",
      message: (_a, chain) => `${chain} cannot be nested inside ${formatTag(ancestor)}: browsers close the outer heading automatically.`,
    });
  } else if (t === "label") {
    rules.push({
      trait: T_LABEL,
      code: "W114",
      message: (_a, chain) => `${chain} cannot be nested inside <label>. Keep labels separate and associate controls with htmlFor.`,
    });
  } else if (t === "dfn") {
    rules.push({
      trait: T_DFN,
      code: "W114",
      message: (_a, chain) => `${chain} cannot be nested inside <dfn>.`,
    });
  } else if (t === "meter") {
    rules.push({
      trait: T_METER,
      code: "W114",
      message: (_a, chain) => `${chain} cannot be nested inside <meter>.`,
    });
  } else if (t === "progress") {
    rules.push({
      trait: T_PROGRESS,
      code: "W114",
      message: (_a, chain) => `${chain} cannot be nested inside <progress>.`,
    });
  } else if (t === "address") {
    rules.push({
      trait: T_ADDRESS | T_HEADING | T_HGROUP | T_SECTIONING | T_HEADER_FOOTER,
      code: "W114",
      message: (_a, chain) => `${chain} cannot appear inside <address>.`,
    });
  } else if (t === "header" || t === "footer") {
    rules.push({
      trait: T_HEADER_FOOTER | T_MAIN,
      code: "W114",
      message: (_a, chain) => `${chain} cannot appear inside ${formatTag(ancestor)}. Move it out to a sibling landmark.`,
    });
  } else if (SECTIONING.has(t)) {
    rules.push({
      trait: T_MAIN,
      code: "W114",
      message: (_a, chain) => `${chain} cannot appear inside ${formatTag(ancestor)}. <main> must not be nested inside sectioning elements.`,
    });
  } else if (t === "dt" || t === "th") {
    rules.push({
      trait: T_HEADING | T_HGROUP | T_SECTIONING | T_HEADER_FOOTER,
      code: "W114",
      message: (_a, chain) => `${chain} cannot appear inside ${formatTag(ancestor)}.`,
    });
  } else if (t === "caption") {
    rules.push({
      trait: T_TABLE,
      code: "W114",
      message: (_a, chain) => `${chain} cannot appear inside <caption>.`,
    });
  } else if (t === "audio" || t === "video") {
    rules.push({
      trait: T_MEDIA,
      code: "W114",
      message: (_a, chain) => `${chain} cannot be nested inside ${formatTag(ancestor)}.`,
    });
  } else if (t === "ruby") {
    rules.push({
      trait: T_RUBY,
      code: "W114",
      message: (_a, chain) => `${chain} cannot be nested inside <ruby>.`,
    });
  }

  // Phrasing-only containers forbid block descendants (note: <p> auto-closes in HTML5 parser)
  if (t === "p") {
    rules.push({
      trait: T_BLOCK,
      code: "W114",
      message: (_a, chain) => `${chain} cannot appear inside <p>: the HTML parser auto-closes <p> before block elements, breaking layout and hydration. Use span() for inline grouping, or change p() to div().`,
    });
  } else if (PHRASING_ONLY_PARENTS.has(t)) {
    rules.push({
      trait: T_BLOCK,
      code: "W114",
      message: (_a, chain) => `${chain} is a block element and cannot appear inside phrasing-only ${formatTag(ancestor)}. Use span() for inline content, or change ${t}() to div().`,
    });
  }

  return rules;
}
