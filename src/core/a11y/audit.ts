/**
 * Accessibility audit: checks rendered DOM against the WCAG 2.2 success
 * criteria a machine can verify. These cover text alternatives, names and
 * labels, language, structure, tables, ARIA, keyboard access, focus
 * visibility, colour contrast, media and timing. Each problem comes back as
 * a `[Fia W2xx]` violation that names the element, the WCAG criterion and
 * the fix.
 *
 * `fia/dev` runs this audit live while you develop, and `fia/testing`'s
 * `expectAccessible()` fails a test on any violation. Production bundles
 * never load it.
 *
 * @module
 */

import { fiaMessage } from "../errors";
import { hasHandler } from "../events/events";

/** A WCAG conformance level. */
export type WcagLevel = "A" | "AA" | "AAA";

/** What an audit rule checks. */
export interface A11yRule {
  /** The warning code, e.g. `"W201"`; see the errors page. */
  readonly code: string;
  /** A short stable id, e.g. `"img-alt"`. */
  readonly id: string;
  /** The WCAG 2.2 success criterion it checks, e.g. `"1.1.1"`. */
  readonly wcag: string;
  /** The criterion's level, or `"best-practice"` for checks beyond WCAG. */
  readonly level: WcagLevel | "best-practice";
  /** One line on what the rule requires. */
  readonly title: string;
}

/** One accessibility problem found by {@link audit}. */
export interface A11yViolation {
  /** The warning code, e.g. `"W201"`. */
  readonly code: string;
  /** The rule id, e.g. `"img-alt"`. */
  readonly rule: string;
  /** The WCAG success criterion, e.g. `"1.1.1"`. */
  readonly wcag: string;
  /** The criterion's level, or `"best-practice"`. */
  readonly level: WcagLevel | "best-practice";
  /** The element at fault. */
  readonly element: Element;
  /** The full message: code, element, what is wrong, how to fix it, and a docs link. */
  readonly message: string;
}

/** Options for {@link audit}. */
export interface AuditOptions {
  /**
   * The WCAG level to hold the UI to. `"AA"` (the default) is the level laws
   * and procurement rules ask for; `"AAA"` also raises the contrast minimum
   * to 7:1; `"A"` skips the AA rules.
   */
  level?: WcagLevel;
  /** Include best-practice rules (heading order, a main landmark). Default `true`. */
  bestPractices?: boolean;
  /** Rule ids or codes to skip, e.g. `["color-contrast"]` or `["W224"]`. */
  disable?: readonly string[];
}

/** A colour as red, green, blue (0–255) and alpha (0–1). */
type RGBA = [number, number, number, number];

/** What a rule sees during one audit run: the elements, cached styles, and where to report. */
interface Ctx {
  readonly doc: Document;
  readonly whole: boolean;
  readonly elements: readonly Element[];
  readonly level: WcagLevel;
  style(el: Element): CSSStyleDeclaration | undefined;
  rendered(el: Element): boolean;
  exposed(el: Element): boolean;
  report(el: Element, detail: string): void;
}

/** A rule's metadata and the check that reports its violations. */
interface RuleDef extends A11yRule {
  check(ctx: Ctx): void;
}

// ── Vocabulary ──────────────────────────────────────────────────────────────

const words = (s: string): Set<string> => new Set(s.split(" "));

const ROLES = words(
  "alert alertdialog application article banner blockquote button caption cell checkbox code columnheader combobox complementary contentinfo definition deletion dialog directory document emphasis feed figure form generic grid gridcell group heading img insertion link list listbox listitem log main mark marquee math menu menubar menuitem menuitemcheckbox menuitemradio meter navigation none note option paragraph presentation progressbar radio radiogroup region row rowgroup rowheader scrollbar search searchbox separator slider spinbutton status strong subscript superscript switch tab table tablist tabpanel term textbox time timer toolbar tooltip tree treegrid treeitem",
);

const BOOL = ["true", "false"];
const BOOL_U = ["true", "false", "undefined"];
const TRI = ["true", "false", "mixed", "undefined"];
const INT = "integer";
const NUM = "number";
const IDREF = "idref";
const STR = "string";

/** Every ARIA 1.2 attribute and the values it accepts. */
const ARIA_ATTRS: Record<string, readonly string[] | string> = {
  "aria-activedescendant": IDREF,
  "aria-atomic": BOOL,
  "aria-autocomplete": ["inline", "list", "both", "none"],
  "aria-braillelabel": STR,
  "aria-brailleroledescription": STR,
  "aria-busy": BOOL,
  "aria-checked": TRI,
  "aria-colcount": INT,
  "aria-colindex": INT,
  "aria-colindextext": STR,
  "aria-colspan": INT,
  "aria-controls": IDREF,
  "aria-current": ["page", "step", "location", "date", "time", "true", "false"],
  "aria-describedby": IDREF,
  "aria-description": STR,
  "aria-details": IDREF,
  "aria-disabled": BOOL,
  "aria-dropeffect": STR,
  "aria-errormessage": IDREF,
  "aria-expanded": BOOL_U,
  "aria-flowto": IDREF,
  "aria-grabbed": BOOL_U,
  "aria-haspopup": ["false", "true", "menu", "listbox", "tree", "grid", "dialog"],
  "aria-hidden": BOOL_U,
  "aria-invalid": ["grammar", "false", "spelling", "true"],
  "aria-keyshortcuts": STR,
  "aria-label": STR,
  "aria-labelledby": IDREF,
  "aria-level": INT,
  "aria-live": ["assertive", "off", "polite"],
  "aria-modal": BOOL,
  "aria-multiline": BOOL,
  "aria-multiselectable": BOOL,
  "aria-orientation": ["horizontal", "vertical", "undefined"],
  "aria-owns": IDREF,
  "aria-placeholder": STR,
  "aria-posinset": INT,
  "aria-pressed": TRI,
  "aria-readonly": BOOL,
  "aria-relevant": STR,
  "aria-required": BOOL,
  "aria-roledescription": STR,
  "aria-rowcount": INT,
  "aria-rowindex": INT,
  "aria-rowindextext": STR,
  "aria-rowspan": INT,
  "aria-selected": BOOL_U,
  "aria-setsize": INT,
  "aria-sort": ["ascending", "descending", "none", "other"],
  "aria-valuemax": NUM,
  "aria-valuemin": NUM,
  "aria-valuenow": NUM,
  "aria-valuetext": STR,
};

/** States a role needs from the author when no native element provides them. */
const REQUIRED_ATTRS: Record<string, readonly string[]> = {
  checkbox: ["aria-checked"],
  switch: ["aria-checked"],
  radio: ["aria-checked"],
  menuitemcheckbox: ["aria-checked"],
  menuitemradio: ["aria-checked"],
  combobox: ["aria-expanded"],
  slider: ["aria-valuenow"],
  scrollbar: ["aria-controls", "aria-valuenow"],
  heading: ["aria-level"],
  meter: ["aria-valuenow"],
};

/** Roles whose elements must have an accessible name. */
const NAMED_ROLES = words(
  "dialog alertdialog checkbox combobox listbox menuitem menuitemcheckbox menuitemradio meter progressbar radio searchbox slider spinbutton switch tab textbox tree treegrid grid treeitem option tooltip",
);

/** Roles that take their name from their content. */
const NAME_FROM_CONTENT = words(
  "button cell checkbox columnheader gridcell heading link menuitem menuitemcheckbox menuitemradio option radio row rowheader switch tab tooltip treeitem",
);

/** Widget roles that a keyboard user must be able to focus. */
const FOCUS_ROLES = words(
  "button link checkbox switch radio slider spinbutton textbox searchbox combobox tab menuitem menuitemcheckbox menuitemradio treeitem option",
);

/** Roles that make an element interactive. */
const WIDGET_ROLES = words(
  "button link checkbox switch radio slider spinbutton textbox searchbox combobox tab menuitem menuitemcheckbox menuitemradio treeitem option gridcell scrollbar",
);

const AUTOFILL = words(
  "name honorific-prefix given-name additional-name family-name honorific-suffix nickname email username new-password current-password one-time-code organization-title organization street-address address-line1 address-line2 address-line3 address-level4 address-level3 address-level2 address-level1 country country-name postal-code cc-name cc-given-name cc-additional-name cc-family-name cc-number cc-exp cc-exp-month cc-exp-year cc-csc cc-type transaction-currency transaction-amount language bday bday-day bday-month bday-year sex url photo tel tel-country-code tel-national tel-area-code tel-local tel-local-prefix tel-local-suffix tel-extension impp",
);
const AUTOFILL_PREFIX = words("shipping billing home work mobile fax pager");

const PLACEHOLDER_ALT = words(
  "image img photo picture graphic icon spacer untitled placeholder alt logo.png image.png photo.jpg",
);

const LANG = /^(?:[a-z]{2,3}|[a-z]{5,8}|x|i)(?:-[a-z0-9]{1,8})*$/i;

// ── DOM helpers ─────────────────────────────────────────────────────────────

const tag = (el: Element): string => el.localName;
const attr = (el: Element, name: string): string | null => el.getAttribute(name);
const has = (el: Element, name: string): boolean => el.hasAttribute(name);
const clean = (s: string): string => s.replace(/\s+/g, " ").trim();

function q(s: string): string {
  return s.length > 40 ? `${s.slice(0, 37)}...` : s;
}

/** `<img src="/logo.png">`: enough of an element to find it. */
function describe(el: Element): string {
  let out = `<${tag(el)}`;
  for (const name of ["id", "class", "role", "type", "name", "href", "src"]) {
    const v = attr(el, name);
    if (v !== null && v !== "") out += ` ${name}="${q(v)}"`;
  }
  out += ">";
  const text = clean(el.textContent ?? "");
  if (text && el.children.length < 4 && tag(el) !== "html" && tag(el) !== "body") out += ` ("${q(text)}")`;
  return out;
}

/** The first role token we recognise, else the element's implicit role. */
function roleOf(el: Element): string {
  const explicit = explicitRole(el);
  return explicit ?? implicitRole(el);
}

function explicitRole(el: Element): string | undefined {
  const value = attr(el, "role");
  if (!value) return undefined;
  for (const token of value.trim().toLowerCase().split(/\s+/)) {
    if (ROLES.has(token) || token.startsWith("doc-") || token.startsWith("graphics-")) return token;
  }
  return undefined;
}

function implicitRole(el: Element): string {
  const name = tag(el);
  switch (name) {
    case "a":
    case "area":
      return has(el, "href") ? "link" : "generic";
    case "button":
    case "summary":
      return "button";
    case "input": {
      const type = (attr(el, "type") ?? "text").toLowerCase();
      if (type === "checkbox") return "checkbox";
      if (type === "radio") return "radio";
      if (type === "range") return "slider";
      if (type === "number") return "spinbutton";
      if (type === "search") return has(el, "list") ? "combobox" : "searchbox";
      if (type === "button" || type === "submit" || type === "reset" || type === "image") return "button";
      if (type === "hidden") return "none";
      return has(el, "list") ? "combobox" : "textbox";
    }
    case "select":
      return has(el, "multiple") || Number(attr(el, "size")) > 1 ? "listbox" : "combobox";
    case "textarea":
      return "textbox";
    case "img":
      return attr(el, "alt") === "" ? "presentation" : "img";
    case "ul":
    case "ol":
    case "menu":
      return "list";
    case "li":
      return "listitem";
    case "table":
      return "table";
    case "td":
      return "cell";
    case "th":
      return attr(el, "scope") === "row" ? "rowheader" : "columnheader";
    case "tr":
      return "row";
    case "nav":
      return "navigation";
    case "main":
      return "main";
    case "aside":
      return "complementary";
    case "dialog":
      return "dialog";
    case "progress":
      return "progressbar";
    case "meter":
      return "meter";
    case "option":
      return "option";
    case "hr":
      return "separator";
    case "fieldset":
    case "details":
      return "group";
    default:
      return /^h[1-6]$/.test(name) ? "heading" : "generic";
  }
}

/** An `outline` that draws nothing. */
const REMOVED_OUTLINE = /(?:^|\s)(?:none|0(?:px)?)(?:\s|$)/;

/** Whether a `:focus` rule changes something other than the outline that people can see. */
function indicatesFocus(style: CSSStyleDeclaration): boolean {
  return !!(style.boxShadow || style.borderColor || style.borderStyle || style.border || style.backgroundColor || style.textDecoration);
}

/** The page's rules that style an element when it has focus. */
function focusRules(doc: Document): { readonly sheet: CSSStyleSheet; readonly rule: CSSStyleRule }[] {
  const found: { sheet: CSSStyleSheet; rule: CSSStyleRule }[] = [];
  for (const sheet of doc.styleSheets) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue; // cross-origin stylesheet
    }
    for (const rule of rules) {
      // Duck-typed: CSSStyleRule differs per window (iframes, test DOMs)
      if (!("selectorText" in rule)) continue;
      const sel = (rule as CSSStyleRule).selectorText;
      if (/:focus(?!-within)/.test(sel) && !/:not\(:focus-visible\)/.test(sel)) found.push({ sheet, rule: rule as CSSStyleRule });
    }
  }
  return found;
}

/** Whether a stylesheet gives `el` a focus indicator that an inline `outline: none` doesn't cancel. */
function focusStyled(ctx: Ctx, el: Element): boolean {
  return focusRules(ctx.doc).some(({ rule }) => {
    if (!indicatesFocus(rule.style)) return false;
    try {
      return el.matches(rule.selectorText.replace(/:focus(?:-visible)?/g, "") || "*");
    } catch {
      return true; // a selector this DOM can't match: no proof that focus is invisible
    }
  });
}

/** Containers that are often empty until data arrives. */
const EMPTY_CONTAINERS = words("ul ol menu dl table tbody thead tfoot tr select datalist");

const NATIVE_CONTROLS = words("button input select textarea");

/** Focusable without help: links, enabled form controls, frames, editors. */
function nativelyFocusable(el: Element): boolean {
  const name = tag(el);
  if ((name === "a" || name === "area") && has(el, "href")) return true;
  if (NATIVE_CONTROLS.has(name)) return !has(el, "disabled") && attr(el, "type") !== "hidden";
  if (name === "iframe" || name === "summary") return true;
  if ((name === "audio" || name === "video") && has(el, "controls")) return true;
  const editable = attr(el, "contenteditable");
  return editable === "" || editable === "true" || editable === "plaintext-only";
}

function tabindex(el: Element): number | undefined {
  const raw = attr(el, "tabindex");
  if (raw === null || raw.trim() === "") return undefined;
  const n = Number.parseInt(raw, 10);
  return Number.isNaN(n) ? undefined : n;
}

function focusable(el: Element): boolean {
  return nativelyFocusable(el) || tabindex(el) !== undefined;
}

/** Reachable with Tab. */
function tabbable(el: Element): boolean {
  const t = tabindex(el);
  return t === undefined ? nativelyFocusable(el) : t >= 0;
}

/** Native elements that do something on click and Enter/Space by themselves. */
function nativelyInteractive(el: Element): boolean {
  const name = tag(el);
  return nativelyFocusable(el) || name === "label" || name === "option" || name === "details";
}

function interactive(el: Element): boolean {
  if (nativelyFocusable(el)) return true;
  const role = explicitRole(el);
  return role !== undefined && WIDGET_ROLES.has(role);
}

/** `input` types that Space or Enter clicks; the text-like ones take the keys as text. */
const CLICKABLE_INPUTS = words("button submit reset image checkbox radio file color");

/** Focusable elements the browser itself clicks on Enter or Space. */
function clicksFromKeyboard(el: Element): boolean {
  if (!nativelyFocusable(el)) return false;
  const name = tag(el);
  if (name === "input") return CLICKABLE_INPUTS.has((attr(el, "type") ?? "text").toLowerCase());
  return name === "a" || name === "area" || name === "button" || name === "summary";
}

/**
 * The element that holds focus for `el` with `aria-activedescendant`: a
 * composite around it, or a combobox whose popup contains it.
 */
function activeDescendantOwner(el: Element): Element | undefined {
  for (let p = el.parentElement; p; p = p.parentElement) {
    if (has(p, "aria-activedescendant")) return p;
    const id = attr(p, "id");
    if (!id) continue;
    for (const owner of (el.getRootNode() as Document | ShadowRoot | Element).querySelectorAll("[aria-activedescendant]")) {
      const refs = `${attr(owner, "aria-controls") ?? ""} ${attr(owner, "aria-owns") ?? ""}`.split(/\s+/);
      if (refs.includes(id)) return owner;
    }
  }
  return undefined;
}

/** A separator that takes focus is a splitter: a widget with a value. */
function isWidget(el: Element, role: string): boolean {
  return WIDGET_ROLES.has(role) || (role === "separator" && tabindex(el) !== undefined);
}

function byId(el: Element, id: string): Element | null {
  const root = el.getRootNode();
  if (root.nodeType === 1) return (root as Element).querySelector(`[id="${id.replace(/["\\]/g, "\\$&")}"]`);
  return (root as Document | ShadowRoot).getElementById(id);
}

function hasClickHandler(el: Element): boolean {
  return hasHandler(el, "click") || has(el, "onclick") || typeof (el as HTMLElement).onclick === "function";
}

function hasKeyHandler(el: Element): boolean {
  for (let n: Element | null = el; n; n = n.parentElement) {
    if (hasHandler(n, "keydown") || hasHandler(n, "keyup") || hasHandler(n, "keypress")) return true;
    if (has(n, "onkeydown") || has(n, "onkeyup") || has(n, "onkeypress")) return true;
  }
  return false;
}

// ── Accessible names ────────────────────────────────────────────────────────

function hiddenFromAT(el: Element): boolean {
  return has(el, "hidden") || attr(el, "aria-hidden") === "true";
}

/**
 * A simplified accname 1.2: aria-labelledby, aria-label, the native
 * mechanism (alt, label, legend, caption, value, svg title), content for
 * roles named from content, then title. `placeholder` counts only when asked:
 * it is not a label.
 */
function nameOf(el: Element, seen: Set<Element>, referenced: boolean, recursing: boolean): string {
  if (seen.has(el)) return "";
  seen.add(el);
  if (recursing && !referenced && hiddenFromAT(el)) return "";

  if (!referenced) {
    const ids = attr(el, "aria-labelledby");
    if (ids) {
      const text = clean(
        ids
          .trim()
          .split(/\s+/)
          .map((id) => {
            const target = byId(el, id);
            // An element may name itself together with another: aria-labelledby="this other"
            if (target === el) return nameOf(el, new Set(), true, true);
            return target ? nameOf(target, seen, true, true) : "";
          })
          .join(" "),
      );
      if (text) return text;
    }
  }

  const label = clean(attr(el, "aria-label") ?? "");
  if (label) return label;

  const native = nativeName(el, seen);
  if (native) return native;

  if (recursing || referenced || NAME_FROM_CONTENT.has(roleOf(el))) {
    const text = clean(contentText(el, seen));
    if (text) return text;
  }

  return clean(attr(el, "title") ?? "");
}

function nativeName(el: Element, seen: Set<Element>): string {
  const name = tag(el);
  const type = (attr(el, "type") ?? "").toLowerCase();
  if (name === "img" || name === "area" || (name === "input" && type === "image")) {
    return clean(attr(el, "alt") ?? "");
  }
  if (name === "input" && (type === "submit" || type === "reset" || type === "button")) {
    const value = clean(attr(el, "value") ?? "");
    return value || (type === "submit" ? "Submit" : type === "reset" ? "Reset" : "");
  }
  if (name === "input" || name === "select" || name === "textarea" || name === "meter" || name === "progress" || name === "output") {
    const labels: Element[] = [];
    const id = attr(el, "id");
    if (id) {
      const root = el.getRootNode() as Document | ShadowRoot | Element;
      for (const l of root.querySelectorAll("label[for]")) if (attr(l, "for") === id) labels.push(l);
    }
    const wrapping = el.closest("label");
    if (wrapping && !labels.includes(wrapping)) labels.push(wrapping);
    return clean(labels.map((l) => contentText(l, seen)).join(" "));
  }
  const child = (selector: string): Element | undefined => {
    for (const c of el.children) if (tag(c) === selector) return c;
    return undefined;
  };
  if (name === "fieldset") return clean(child("legend")?.textContent ?? "");
  if (name === "table") return clean(child("caption")?.textContent ?? "");
  if (name === "figure") return clean(child("figcaption")?.textContent ?? "");
  if (name === "svg") return clean(child("title")?.textContent ?? "");
  return "";
}

function contentText(el: Element, seen: Set<Element>): string {
  let out = "";
  for (const node of el.childNodes) {
    if (node.nodeType === 3) out += node.textContent ?? "";
    else if (node.nodeType === 1) {
      const child = node as Element;
      const name = tag(child);
      if (name === "script" || name === "style" || name === "template") continue;
      out += ` ${nameOf(child, seen, false, true)} `;
    }
  }
  return out;
}

/**
 * The accessible name a screen reader announces for `el`: from
 * `aria-labelledby`, `aria-label`, `alt`, an associated `<label>`, its text
 * content (for buttons, links, headings and the like), `title`, or, for
 * inputs, the placeholder as a last resort.
 *
 * @example
 * ```ts
 * const close = button({ "aria-label": "Close dialog" }, () => span("×"));
 * accessibleName(close); // "Close dialog"
 * ```
 *
 * @param el - The element to name
 * @returns The name, with whitespace collapsed; `""` if it has none
 */
export function accessibleName(el: Element): string {
  return nameOf(el, new Set(), false, false) || clean(attr(el, "placeholder") ?? "");
}

// ── Colour ──────────────────────────────────────────────────────────────────

const NAMED_COLORS: Record<string, string> = {
  black: "000000", white: "ffffff", red: "ff0000", green: "008000", blue: "0000ff", yellow: "ffff00",
  gray: "808080", grey: "808080", silver: "c0c0c0", maroon: "800000", purple: "800080", fuchsia: "ff00ff",
  magenta: "ff00ff", lime: "00ff00", olive: "808000", navy: "000080", teal: "008080", aqua: "00ffff",
  cyan: "00ffff", orange: "ffa500", lightgray: "d3d3d3", lightgrey: "d3d3d3", darkgray: "a9a9a9",
  darkgrey: "a9a9a9", dimgray: "696969", dimgrey: "696969", gainsboro: "dcdcdc", whitesmoke: "f5f5f5",
  pink: "ffc0cb", brown: "a52a2a", gold: "ffd700", darkblue: "00008b", darkred: "8b0000",
  darkgreen: "006400", lightblue: "add8e6", lightyellow: "ffffe0", beige: "f5f5dc", ivory: "fffff0",
};

/** Parses hex, rgb()/rgba(), hsl()/hsla() and common named colours. */
function parseColor(input: string): RGBA | undefined {
  let v = input.trim().toLowerCase();
  if (!v) return undefined;
  if (v === "transparent") return [0, 0, 0, 0];
  const named = NAMED_COLORS[v];
  if (named) v = `#${named}`;
  if (v.startsWith("#")) {
    let hex = v.slice(1);
    if (hex.length === 3 || hex.length === 4) hex = [...hex].map((c) => c + c).join("");
    if (!/^[0-9a-f]{6}(?:[0-9a-f]{2})?$/.test(hex)) return undefined;
    const n = (i: number): number => Number.parseInt(hex.slice(i, i + 2), 16);
    return [n(0), n(2), n(4), hex.length === 8 ? n(6) / 255 : 1];
  }
  const m = /^(rgba?|hsla?)\((.*)\)$/.exec(v);
  if (!m) return undefined;
  const parts = m[2]!.split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 3) return undefined;
  const num = (p: string, scale: number): number => (p.endsWith("%") ? (Number.parseFloat(p) / 100) * scale : Number.parseFloat(p));
  const alpha = parts[3] === undefined ? 1 : num(parts[3], 1);
  let rgb: [number, number, number];
  if (m[1]!.startsWith("rgb")) {
    rgb = [num(parts[0]!, 255), num(parts[1]!, 255), num(parts[2]!, 255)];
  } else {
    const h = ((Number.parseFloat(parts[0]!) % 360) + 360) % 360;
    const s = num(parts[1]!, 1);
    const l = num(parts[2]!, 1);
    const k = (n: number): number => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n: number): number => 255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)));
    rgb = [f(0), f(8), f(4)];
  }
  const out: RGBA = [rgb[0], rgb[1], rgb[2], alpha];
  return out.some(Number.isNaN) ? undefined : out;
}

function blend(top: RGBA, bottom: RGBA): RGBA {
  const a = top[3] + bottom[3] * (1 - top[3]);
  if (a === 0) return [0, 0, 0, 0];
  const c = (i: number): number => (top[i]! * top[3] + bottom[i]! * bottom[3] * (1 - top[3])) / a;
  return [c(0), c(1), c(2), a];
}

function luminance(c: RGBA): number {
  const ch = (v: number): number => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch(c[0]) + 0.7152 * ch(c[1]) + 0.0722 * ch(c[2]);
}

function ratio(a: RGBA, b: RGBA): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

const hex = (c: RGBA): string =>
  `#${[c[0], c[1], c[2]].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

/**
 * The WCAG contrast ratio between two CSS colours, from 1 (none) to 21
 * (black on white). WCAG AA asks for 4.5 for body text and 3 for large text
 * (24px, or 18.66px bold); AAA asks for 7 and 4.5. A translucent
 * foreground is blended over the background first.
 *
 * @example
 * ```ts
 * contrastRatio("#767676", "#ffffff"); // 4.54: passes AA
 * contrastRatio("#999", "white");      // 2.85: fails
 * ```
 *
 * @param foreground - Text colour: hex, rgb(), hsl() or a common named colour
 * @param background - Background colour, in the same forms
 * @returns The ratio, or `undefined` if either colour can't be parsed
 */
export function contrastRatio(foreground: string, background: string): number | undefined {
  const fg = parseColor(foreground);
  const bg = parseColor(background);
  if (!fg || !bg) return undefined;
  const base = blend(bg, [255, 255, 255, 1]);
  return ratio(blend(fg, base), base);
}

// ── Rules ───────────────────────────────────────────────────────────────────

function each(ctx: Ctx, test: (el: Element) => boolean, fn: (el: Element) => void): void {
  for (const el of ctx.elements) if (test(el) && ctx.exposed(el)) fn(el);
}

function placeholderNote(el: Element): string {
  return has(el, "placeholder") ? " Its placeholder doesn't count: it disappears as soon as someone types." : "";
}

function headingLevel(el: Element): number {
  const native = /^h([1-6])$/.exec(tag(el));
  return Number(explicitRole(el) === "heading" || !native ? (attr(el, "aria-level") ?? 2) : native[1]);
}

const isHeadingLevel1 = (el: Element): boolean => roleOf(el) === "heading" && headingLevel(el) === 1;

const RULES: readonly RuleDef[] = [
  {
    code: "W201", id: "img-alt", wcag: "1.1.1", level: "A",
    title: "Images have a text alternative",
    check(ctx) {
      each(ctx, () => true, (el) => {
        const name = tag(el);
        const type = (attr(el, "type") ?? "").toLowerCase();
        if (name === "img" && !has(el, "alt") && !explicitRole(el) && !nameOf(el, new Set(), false, false)) {
          ctx.report(el, 'has no alt text. Say what the image shows or does: img({ src, alt: "Company logo" }); for a purely decorative image use alt: "".');
        } else if (name === "input" && type === "image" && !accessibleName(el)) {
          ctx.report(el, 'is an image button with no alt text. Add alt naming the action: input({ type: "image", src, alt: "Search" }).');
        } else if (name === "area" && has(el, "href") && !accessibleName(el)) {
          ctx.report(el, "is an image-map area with no alt text. Add alt naming where it links.");
        } else if (explicitRole(el) === "img" && !accessibleName(el)) {
          ctx.report(el, 'has role="img" but no name. Add aria-label (or a <title> child for SVG), or aria-hidden: "true" if it is decorative.');
        }
      });
    },
  },
  {
    code: "W202", id: "alt-text-quality", wcag: "1.1.1", level: "A",
    title: "Alt text describes the image, not the file",
    check(ctx) {
      each(ctx, (el) => tag(el) === "img" && !!attr(el, "alt")?.trim(), (el) => {
        const alt = attr(el, "alt")!.trim();
        const lower = alt.toLowerCase();
        const file = /\.(?:png|jpe?g|gif|svg|webp|avif|bmp|ico)$/i.test(alt) || /^(?:img|dsc|image|screenshot)[-_ ]?\d+/i.test(alt);
        if (file || PLACEHOLDER_ALT.has(lower)) {
          ctx.report(el, `has alt="${q(alt)}", which ${file ? "is a file name" : "is a placeholder"}, not a description. Say what the image shows or does ("Sales doubled in 2025"); screen readers already announce it as an image.`);
        }
      });
    },
  },
  {
    code: "W203", id: "button-name", wcag: "4.1.2", level: "A",
    title: "Buttons have an accessible name",
    check(ctx) {
      each(ctx, (el) => roleOf(el) === "button" && tag(el) !== "summary" && !(tag(el) === "input" && attr(el, "type") === "image"), (el) => {
        if (!accessibleName(el)) {
          ctx.report(el, 'has no accessible name, so screen readers announce only "button". Give it text (button("Save", onSave)), or an aria-label for an icon-only button: button({ "aria-label": "Close" }, () => icon()).');
        }
      });
    },
  },
  {
    code: "W204", id: "link-name", wcag: "2.4.4", level: "A",
    title: "Links have an accessible name",
    check(ctx) {
      each(ctx, (el) => roleOf(el) === "link" && tag(el) !== "area", (el) => {
        if (!accessibleName(el)) {
          ctx.report(el, 'has no accessible name. Give it text (a("/pricing", "Pricing")), an aria-label for an icon link, or alt text on the image it wraps.');
        }
      });
    },
  },
  {
    code: "W205", id: "form-label", wcag: "3.3.2", level: "A",
    title: "Form fields have a label",
    check(ctx) {
      each(ctx, (el) => {
        const name = tag(el);
        if (name === "select" || name === "textarea") return true;
        if (name !== "input") return false;
        const type = (attr(el, "type") ?? "text").toLowerCase();
        return !["hidden", "submit", "reset", "button", "image"].includes(type);
      }, (el) => {
        if (!nameOf(el, new Set(), false, false)) {
          ctx.report(el, `has no label. Wrap it in label(), point a label at it (label({ htmlFor: "email" }, "Email") with input({ id: "email" })), or add aria-label.${placeholderNote(el)}`);
        }
      });
    },
  },
  {
    code: "W206", id: "frame-title", wcag: "4.1.2", level: "A",
    title: "Frames have a title",
    check(ctx) {
      each(ctx, (el) => tag(el) === "iframe" || tag(el) === "frame", (el) => {
        if (!accessibleName(el)) ctx.report(el, 'has no title. Say what the frame holds: iframe({ src, title: "Map of our office" }).');
      });
    },
  },
  {
    code: "W207", id: "html-lang", wcag: "3.1.1", level: "A",
    title: "The page declares its language",
    check(ctx) {
      if (!ctx.whole) return;
      const html = ctx.doc.documentElement;
      const lang = (attr(html, "lang") ?? "").trim();
      if (!lang || !LANG.test(lang)) {
        ctx.report(html, `${lang ? `has lang="${q(lang)}", which isn't a language tag,` : "has no lang attribute,"} so screen readers can't pick the right voice and pronunciation. Set it in main.ts with html({ lang: "en" }, ...), or in index.html: <html lang="en">.`);
      }
    },
  },
  {
    code: "W208", id: "lang-valid", wcag: "3.1.2", level: "AA",
    title: "Language changes use valid language tags",
    check(ctx) {
      each(ctx, (el) => has(el, "lang") && el !== ctx.doc.documentElement, (el) => {
        const lang = attr(el, "lang")!.trim();
        if (lang && !LANG.test(lang)) {
          ctx.report(el, `has lang="${q(lang)}", which isn't a valid language tag. Use a BCP 47 tag such as "en", "en-GB" or "pt-BR".`);
        }
      });
    },
  },
  {
    code: "W209", id: "document-title", wcag: "2.4.2", level: "A",
    title: "The page has a title",
    check(ctx) {
      if (ctx.whole && !ctx.doc.title.trim()) {
        ctx.report(ctx.doc.documentElement, "is a page with no <title>. Add one with head(() => title(...)) in main.ts, or in index.html, and update it when the view changes, so people know where they are.");
      }
    },
  },
  {
    code: "W210", id: "heading-order", wcag: "1.3.1", level: "best-practice",
    title: "Heading levels go down one at a time",
    check(ctx) {
      let previous = 0;
      each(ctx, (el) => roleOf(el) === "heading", (el) => {
        const n = headingLevel(el);
        if (ctx.whole && previous === 0 && n > 1) {
          ctx.report(el, `is the page's first heading (level ${n}), before any level-1 heading. Start the page with h1() and go one level at a time.`);
        } else if (previous > 0 && n > previous + 1) {
          ctx.report(el, `is a level-${n} heading right after a level-${previous} heading. Screen-reader users move around by headings; go one level at a time (h${previous + 1}) and use CSS to change how it looks.`);
        }
        previous = n;
      });
    },
  },
  {
    code: "W211", id: "empty-heading", wcag: "2.4.6", level: "AA",
    title: "Headings have text",
    check(ctx) {
      each(ctx, (el) => roleOf(el) === "heading", (el) => {
        if (!accessibleName(el)) ctx.report(el, "is a heading with no text. Give it text, or use a plain element if it isn't a heading.");
      });
    },
  },
  {
    code: "W212", id: "list-structure", wcag: "1.3.1", level: "A",
    title: "Lists contain list items, and list items sit in lists",
    check(ctx) {
      const ok = (child: Element, allowed: readonly string[]): boolean =>
        allowed.includes(tag(child)) || tag(child) === "script" || tag(child) === "template" || child.getAttribute("role") === "presentation";
      each(ctx, (el) => !explicitRole(el), (el) => {
        const name = tag(el);
        if (name === "ul" || name === "ol") {
          const bad = [...el.children].find((c) => !ok(c, ["li"]));
          if (bad) ctx.report(el, `is a list with <${tag(bad)}> directly inside it. Only li may be a direct child of ul and ol: wrap the content in li().`);
        } else if (name === "dl") {
          const bad = [...el.children].find((c) => !ok(c, ["dt", "dd", "div"]));
          if (bad) ctx.report(el, `is a description list with <${tag(bad)}> directly inside it. Use dt for terms and dd for descriptions (optionally grouped in div).`);
        } else if (name === "li") {
          const parent = el.parentElement;
          const role = parent ? roleOf(parent) : "";
          // In a ul with another role (group, tablist, none) the li is a plain element, which is allowed
          const inList = parent !== null && ["ul", "ol", "menu"].includes(tag(parent));
          if (!inList && role !== "list" && role !== "directory") {
            ctx.report(el, "is a list item outside a list. Put li inside ul() or ol(), or use another element.");
          }
        }
      });
    },
  },
  {
    code: "W213", id: "table-headers", wcag: "1.3.1", level: "A",
    title: "Data tables have header cells",
    check(ctx) {
      each(ctx, (el) => tag(el) === "table" && !["presentation", "none"].includes(explicitRole(el) ?? ""), (el) => {
        const cells = el.querySelectorAll("td");
        const headers = el.querySelectorAll('th, [role="columnheader"], [role="rowheader"]');
        if (cells.length > 0 && headers.length === 0) {
          ctx.report(el, 'is a data table with no header cells, so screen readers can\'t say which column or row a cell belongs to. Use th for headers (th({ scope: "col" }, "Name")), or role: "presentation" if the table only lays things out.');
        }
      });
      each(ctx, (el) => tag(el) === "th" && has(el, "scope"), (el) => {
        const scope = attr(el, "scope")!.toLowerCase();
        if (!["row", "col", "rowgroup", "colgroup"].includes(scope)) {
          ctx.report(el, `has scope="${q(scope)}". Use "col", "row", "colgroup" or "rowgroup".`);
        }
      });
    },
  },
  {
    code: "W214", id: "duplicate-id", wcag: "4.1.2", level: "A",
    title: "Ids are unique",
    check(ctx) {
      const seen = new Set<string>();
      for (const el of ctx.elements) {
        const id = attr(el, "id");
        if (!id) continue;
        if (seen.has(id)) {
          ctx.report(el, `has id="${q(id)}", which another element already uses. Labels and ARIA references reach only the first one; make ids unique, for example by generating them per component instance.`);
        }
        seen.add(id);
      }
    },
  },
  {
    code: "W215", id: "aria-valid", wcag: "4.1.2", level: "A",
    title: "Roles and ARIA attributes exist and have valid values",
    check(ctx) {
      for (const el of ctx.elements) {
        const role = attr(el, "role");
        if (role !== null && role.trim() && !explicitRole(el)) {
          ctx.report(el, `has role="${q(role)}", which isn't a WAI-ARIA role. Use a real role (button, dialog, tab, ...) or, better, the native element.`);
        }
        for (const { name, value } of el.attributes) {
          if (!name.startsWith("aria-")) continue;
          const allowed = ARIA_ATTRS[name];
          if (allowed === undefined) {
            ctx.report(el, `has ${name}, which isn't an ARIA attribute. Check the spelling (aria-labelledby, aria-describedby, ...).`);
            continue;
          }
          const v = value.trim();
          if (!v) continue;
          if (Array.isArray(allowed)) {
            const tokens = name === "aria-relevant" ? v.split(/\s+/) : [v.toLowerCase()];
            if (!tokens.every((t) => allowed.includes(t))) {
              ctx.report(el, `has ${name}="${q(v)}". Allowed values: ${allowed.join(", ")}.`);
            }
          } else if (allowed === INT && !/^-?\d+$/.test(v)) {
            ctx.report(el, `has ${name}="${q(v)}", which must be a whole number.`);
          } else if (allowed === NUM && Number.isNaN(Number(v))) {
            ctx.report(el, `has ${name}="${q(v)}", which must be a number.`);
          }
        }
      }
    },
  },
  {
    code: "W216", id: "aria-required", wcag: "4.1.2", level: "A",
    title: "Roles have the states they require",
    check(ctx) {
      each(ctx, (el) => explicitRole(el) !== undefined, (el) => {
        const role = explicitRole(el)!;
        const needs = REQUIRED_ATTRS[role];
        if (!needs || implicitRole(el) === role) return;
        const missing = needs.filter((a) => !has(el, a));
        if (missing.length > 0) {
          ctx.report(el, `has role="${role}" but no ${missing.join(" or ")}, which that role requires. Add it and keep it in sync with the state, or use the native element (input({ type: "checkbox" }), input({ type: "range" }), h2()), which handles it for you.`);
        }
      });
    },
  },
  {
    code: "W217", id: "aria-idref", wcag: "1.3.1", level: "A",
    title: "ARIA and label references point at existing elements",
    check(ctx) {
      const refs = ["aria-labelledby", "aria-describedby", "aria-controls", "aria-owns", "aria-flowto", "aria-details", "aria-errormessage", "aria-activedescendant"];
      for (const el of ctx.elements) {
        for (const name of tag(el) === "label" ? [...refs, "for"] : refs) {
          const value = attr(el, name)?.trim();
          if (!value) continue;
          // A closed popup or an unselected tab's panel needn't be rendered yet
          if (name === "aria-controls" && (attr(el, "aria-expanded") === "false" || attr(el, "aria-selected") === "false")) continue;
          const missing = value.split(/\s+/).find((id) => !byId(el, id));
          if (missing !== undefined) {
            ctx.report(el, `has ${name}="${q(value)}", but no element has id="${q(missing)}". Point it at an element on the page, or render the target first.`);
          }
        }
      }
    },
  },
  {
    code: "W218", id: "aria-hidden-focus", wcag: "4.1.2", level: "A",
    title: "Hidden content can't take keyboard focus",
    check(ctx) {
      for (const el of ctx.elements) {
        if (!ctx.rendered(el) || !el.closest('[aria-hidden="true"]') || el.closest("[inert]")) continue;
        if (tabbable(el)) {
          ctx.report(el, 'can take keyboard focus but is hidden from screen readers by aria-hidden="true", so keyboard users land on something nobody announces. Remove aria-hidden, take it out of the tab order (tabindex: -1 or disabled), or mark the hidden region inert.');
        }
      }
    },
  },
  {
    code: "W219", id: "keyboard-click", wcag: "2.1.1", level: "A",
    title: "Anything clickable works from the keyboard",
    check(ctx) {
      each(ctx, (el) => hasClickHandler(el) && !nativelyInteractive(el) && tag(el) !== "body" && tag(el) !== "html", (el) => {
        const role = explicitRole(el);
        if (!role || !isWidget(el, role)) {
          // Event delegation: Enter on a control inside clicks it, and the click bubbles here
          for (const inner of el.querySelectorAll("*")) {
            if (!ctx.exposed(inner)) continue;
            if (clicksFromKeyboard(inner)) return;
            const innerRole = explicitRole(inner);
            if (innerRole && isWidget(inner, innerRole) && focusable(inner) && hasKeyHandler(inner)) return;
          }
          // An empty list or region has nothing to click yet
          if (el.children.length === 0 && !el.textContent?.trim() && (EMPTY_CONTAINERS.has(tag(el)) || el.childNodes.length > 0)) return;
        }
        const manager = activeDescendantOwner(el);
        const fix = `Use button() for actions and a() for navigation: they take focus and fire click on Enter and Space by themselves. If it must stay a <${tag(el)}>, give it a role, tabindex: 0 and an onkeydown that handles Enter and Space.`;
        if (!role || !isWidget(el, role)) ctx.report(el, `has a click handler but isn't a control, and contains none, so keyboard and screen-reader users can't use it. ${fix}`);
        else if (!focusable(el) && !manager) ctx.report(el, `has a click handler and role="${role}" but can't take keyboard focus. ${fix}`);
        else if (!hasKeyHandler(el) && !(manager && hasKeyHandler(manager))) ctx.report(el, `has a click handler and role="${role}" but no key handler, so Enter and Space do nothing. ${fix}`);
      });
    },
  },
  {
    code: "W220", id: "tabindex-positive", wcag: "2.4.3", level: "A",
    title: "No positive tabindex",
    check(ctx) {
      each(ctx, (el) => (tabindex(el) ?? 0) > 0, (el) => {
        ctx.report(el, `has tabindex="${attr(el, "tabindex")}", which moves it ahead of the page's natural tab order. Use 0 to make it focusable in reading order, and reorder the DOM if the order is wrong.`);
      });
    },
  },
  {
    code: "W221", id: "role-focusable", wcag: "2.1.1", level: "A",
    title: "Elements with a widget role can take focus",
    check(ctx) {
      each(ctx, (el) => {
        const role = explicitRole(el);
        return role !== undefined && FOCUS_ROLES.has(role) && !focusable(el) && attr(el, "aria-disabled") !== "true";
      }, (el) => {
        if (activeDescendantOwner(el)) return;
        ctx.report(el, `has role="${explicitRole(el)}" but can't take keyboard focus. Add tabindex: 0 (or -1 when you move focus with a roving tabindex), or use the native element.`);
      });
    },
  },
  {
    code: "W222", id: "focus-visible", wcag: "2.4.7", level: "AA",
    title: "Focus stays visible",
    check(ctx) {
      each(ctx, (el) => tabbable(el) && "style" in el, (el) => {
        const s = (el as HTMLElement).style;
        const outline = `${s.outline} ${s.outlineStyle} ${s.outlineWidth}`.trim();
        if (REMOVED_OUTLINE.test(outline) && !s.boxShadow && !focusStyled(ctx, el)) {
          ctx.report(el, "removes its focus outline (outline: none) with no replacement, so keyboard users can't see where they are. Keep the outline, or show another indicator with :focus-visible in CSS.");
        }
      });
      if (!ctx.whole) return;
      for (const { sheet, rule } of focusRules(ctx.doc)) {
        const { selectorText: sel, style: st } = rule;
        const removes = REMOVED_OUTLINE.test(`${st.outline} ${st.outlineStyle} ${st.outlineWidth}`.trim());
        if (!removes || indicatesFocus(st)) continue;
        const owner =
          sheet.ownerNode ??
          [...ctx.doc.querySelectorAll("style, link")].find((n) => (n as HTMLStyleElement).sheet === sheet);
        ctx.report(
          owner && owner.nodeType === 1 ? (owner as Element) : ctx.doc.documentElement,
          `has the rule "${q(sel)}" that removes the focus outline with no replacement. Style a visible indicator in :focus-visible instead of removing it.`,
        );
      }
    },
  },
  {
    code: "W223", id: "nested-interactive", wcag: "4.1.2", level: "A",
    title: "Controls don't contain other controls",
    check(ctx) {
      each(ctx, (el) => roleOf(el) === "button" || roleOf(el) === "link", (el) => {
        if (tag(el) === "summary") return;
        for (const inner of el.querySelectorAll("*")) {
          if (interactive(inner) && !hiddenFromAT(inner)) {
            const what = roleOf(el) === "link" ? "link" : "button";
            ctx.report(el, `is a ${what} with an interactive <${tag(inner)}> inside it, which keyboards and screen readers can't reach reliably. Move the inner control out, next to the ${what}.`);
            return;
          }
        }
      });
    },
  },
  {
    code: "W224", id: "color-contrast", wcag: "1.4.3", level: "AA",
    title: "Text has enough contrast with its background",
    check(ctx) {
      const aaa = ctx.level === "AAA";
      for (const el of ctx.elements) {
        if (!ctx.rendered(el)) continue;
        if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim())) continue;
        if (el.closest("[aria-disabled='true']") || (NATIVE_CONTROLS.has(tag(el)) && has(el, "disabled"))) continue;
        const s = ctx.style(el);
        if (!s || s.visibility === "hidden") continue;
        const bg = backgroundOf(el, ctx);
        if (!bg) continue;
        let fg: RGBA | undefined;
        for (let n: Element | null = el; n && !fg; n = n.parentElement) fg = parseColor(ctx.style(n)?.color ?? "");
        fg = blend(fg ?? [0, 0, 0, 1], bg);
        const size = Number.parseFloat(s.fontSize) || 16;
        const weight = s.fontWeight === "bold" || s.fontWeight === "bolder" || Number(s.fontWeight) >= 700;
        const large = size >= 24 || (size >= 18.66 && weight);
        const min = aaa ? (large ? 4.5 : 7) : large ? 3 : 4.5;
        const r = ratio(fg, bg);
        if (r < min) {
          ctx.report(el, `has text at a contrast ratio of ${r.toFixed(2)}:1 (${hex(fg)} on ${hex(bg)}); WCAG ${aaa ? "AAA" : "AA"} needs ${min}:1 for ${large ? "large" : "normal"} text. Darken the text or lighten the background (or the reverse); check pairs with contrastRatio() from fia/a11y.`);
        }
      }
    },
  },
  {
    code: "W225", id: "media-captions", wcag: "1.2.2", level: "A",
    title: "Videos have captions",
    check(ctx) {
      each(ctx, (el) => tag(el) === "video" && !has(el, "muted"), (el) => {
        const tracks = el.querySelectorAll("track");
        if (![...tracks].some((t) => ["captions", "subtitles"].includes((attr(t, "kind") ?? "").toLowerCase()))) {
          ctx.report(el, 'is a video with no captions. Add a captions track inside it: track({ kind: "captions", src: "talk.vtt", srclang: "en", label: "English" }); mark a silent or decorative video muted.');
        }
      });
    },
  },
  {
    code: "W226", id: "media-autoplay", wcag: "1.4.2", level: "A",
    title: "Nothing plays sound by itself",
    check(ctx) {
      each(ctx, (el) => (tag(el) === "video" || tag(el) === "audio") && has(el, "autoplay") && !has(el, "muted"), (el) => {
        ctx.report(el, "plays sound as soon as the page loads, which drowns out screen readers. Add muted (people can unmute), or don't autoplay.");
      });
    },
  },
  {
    code: "W227", id: "meta-viewport", wcag: "1.4.4", level: "AA",
    title: "The page can be zoomed",
    check(ctx) {
      if (!ctx.whole) return;
      for (const meta of ctx.doc.querySelectorAll('meta[name="viewport"]')) {
        const content = (attr(meta, "content") ?? "").toLowerCase();
        const scalable = /user-scalable\s*=\s*(no|0)\b/.test(content);
        const max = /maximum-scale\s*=\s*([\d.]+)/.exec(content);
        if (scalable || (max && Number(max[1]) < 2)) {
          ctx.report(meta, `blocks zooming (${scalable ? "user-scalable=no" : `maximum-scale=${max![1]}`}). Let people zoom to at least 200%: <meta name="viewport" content="width=device-width, initial-scale=1">.`);
        }
      }
    },
  },
  {
    code: "W228", id: "meta-refresh", wcag: "2.2.1", level: "A",
    title: "The page doesn't refresh or redirect on a timer",
    check(ctx) {
      for (const meta of ctx.doc.querySelectorAll("meta[http-equiv]")) {
        if ((attr(meta, "http-equiv") ?? "").toLowerCase() !== "refresh") continue;
        const seconds = Number.parseFloat(attr(meta, "content") ?? "");
        if (seconds > 0 && seconds < 72000) {
          ctx.report(meta, `refreshes or redirects the page after ${seconds} seconds, which may not leave people time to finish reading. Redirect on the server, or let people choose when to move on.`);
        }
      }
    },
  },
  {
    code: "W229", id: "no-blink", wcag: "2.2.2", level: "A",
    title: "Nothing blinks or scrolls without a way to stop it",
    check(ctx) {
      each(ctx, (el) => tag(el) === "marquee" || tag(el) === "blink", (el) => {
        ctx.report(el, "moves or blinks with no way to pause it. Remove it; if the motion matters, animate with CSS, add a pause control and honour prefers-reduced-motion.");
      });
    },
  },
  {
    code: "W230", id: "autocomplete-valid", wcag: "1.3.5", level: "AA",
    title: "Autocomplete uses valid autofill tokens",
    check(ctx) {
      each(ctx, (el) => ["input", "select", "textarea"].includes(tag(el)) && has(el, "autocomplete"), (el) => {
        const value = attr(el, "autocomplete")!.trim().toLowerCase();
        const tokens = value.split(/\s+/).filter(Boolean);
        if (tokens[tokens.length - 1] === "webauthn") tokens.pop();
        const field = tokens.pop();
        const valid =
          value === "on" || value === "off" || value === "" ||
          (field !== undefined && AUTOFILL.has(field) && tokens.every((t) => t.startsWith("section-") || AUTOFILL_PREFIX.has(t)));
        if (!valid) {
          ctx.report(el, `has autocomplete="${q(value)}", which isn't an autofill token, so browsers and assistive tech can't fill it in. Use a standard token such as "email", "name", "street-address", "tel" or "one-time-code".`);
        }
      });
    },
  },
  {
    code: "W231", id: "landmark-main", wcag: "2.4.1", level: "best-practice",
    title: "The page has a main landmark",
    check(ctx) {
      if (!ctx.whole || !ctx.doc.body) return;
      if (!ctx.doc.querySelector('main, [role="main"]')) {
        ctx.report(ctx.doc.body, 'has no main landmark, so keyboard and screen-reader users can\'t jump straight to the content. Render main() around the app (body(() => main(App))), or mount it into <main id="app"></main> in index.html.');
      }
    },
  },
  {
    code: "W232", id: "aria-name", wcag: "4.1.2", level: "A",
    title: "Dialogs and custom widgets have an accessible name",
    check(ctx) {
      each(ctx, (el) => {
        const role = roleOf(el);
        if (!NAMED_ROLES.has(role)) return false;
        // Native form fields are covered by form-label; native options by their text
        return tag(el) === "dialog" || (explicitRole(el) !== undefined && !NATIVE_CONTROLS.has(tag(el)));
      }, (el) => {
        if (!accessibleName(el)) {
          ctx.report(el, `has role="${roleOf(el)}" but no accessible name, so screen readers can't say what it is. Add aria-labelledby pointing at its visible title, or aria-label.`);
        }
      });
    },
  },
  {
    code: "W233", id: "label-in-name", wcag: "2.5.3", level: "A",
    title: "A control's accessible name contains its visible label",
    check(ctx) {
      each(ctx, (el) => LABELLED_ROLES.has(roleOf(el)) && (has(el, "aria-label") || has(el, "aria-labelledby")), (el) => {
        const visible = clean(visibleLabel(el, ctx));
        const seen = alphanumeric(visible);
        // Symbols and single characters (×, ›, an icon glyph) aren't text labels
        if (seen.length < 2) return;
        const name = accessibleName(el);
        if (!alphanumeric(name).includes(seen)) {
          ctx.report(el, `shows "${q(visible)}" but its accessible name is "${q(name)}". Speech-input users say what they see ("click ${q(visible)}"), and that only works if the name contains the visible text. Remove the aria-label so the text names it, or start the label with the visible text: ariaLabel: "${q(visible)}, ${q(name)}".`);
        }
      });
    },
  },
  {
    code: "W234", id: "page-has-heading-one", wcag: "1.3.1", level: "best-practice",
    title: "The page has a level-1 heading",
    check(ctx) {
      if (!ctx.whole || !ctx.doc.body) return;
      const hasH1 = ctx.elements.some((el) => ctx.exposed(el) && isHeadingLevel1(el));
      if (!hasH1) {
        ctx.report(ctx.doc.body, "has no level-1 heading (<h1>), so screen-reader and keyboard users lack a clear top-level heading for the page. Add one h1() describing the page's main content.");
      }
    },
  },
  {
    code: "W235", id: "multiple-h1", wcag: "1.3.1", level: "best-practice",
    title: "The page has at most one level-1 heading",
    check(ctx) {
      if (!ctx.whole || !ctx.doc.body) return;
      const h1s = ctx.elements.filter((el) => ctx.exposed(el) && isHeadingLevel1(el));
      for (let i = 1; i < h1s.length; i++) {
        ctx.report(h1s[i]!, "is another level-1 heading (<h1>) on the page. Use a single h1() for the page's main heading and h2()–h6() for subsections.");
      }
    },
  },
];

/** Roles of controls whose visible label people read aloud to activate them. */
const LABELLED_ROLES = words(
  "button link checkbox radio switch tab menuitem menuitemcheckbox menuitemradio option treeitem",
);

/**
 * Lowercase letters and digits only. Spaces go too: inline tags can split a
 * word (`<b>S</b>ave`), and punctuation differs between label and name.
 */
function alphanumeric(s: string): string {
  return s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
}

/**
 * The text a sighted user sees as the control's label: its rendered text
 * content, or a submit/button input's value. A shortcut hint (`kbd`) counts
 * too: it is on screen, and Lighthouse and axe read it as part of the label.
 */
function visibleLabel(el: Element, ctx: Ctx): string {
  if (tag(el) === "input") {
    const type = (attr(el, "type") ?? "").toLowerCase();
    return type === "submit" || type === "button" || type === "reset" ? (attr(el, "value") ?? "") : "";
  }
  let out = "";
  const walk = (n: Element): void => {
    for (const node of n.childNodes) {
      if (node.nodeType === 3) out += node.textContent ?? "";
      else if (node.nodeType === 1) {
        const child = node as Element;
        const name = tag(child);
        if (name === "script" || name === "style" || name === "template" || name === "title" || name === "desc") continue;
        if (!ctx.rendered(child)) continue;
        out += " ";
        walk(child);
        out += " ";
      }
    }
  };
  walk(el);
  return out;
}

function backgroundOf(el: Element, ctx: Ctx): RGBA | undefined {
  const layers: RGBA[] = [];
  for (let n: Element | null = el; n; n = n.parentElement) {
    const s = ctx.style(n);
    if (!s) return undefined;
    const image = s.backgroundImage;
    if (image && image !== "none" && image !== "initial") return undefined; // can't know what's under the text
    const c = parseColor(s.backgroundColor || "transparent");
    if (!c) return undefined;
    if (c[3] > 0) {
      layers.push(c);
      if (c[3] >= 1) break;
    }
  }
  let bg: RGBA = [255, 255, 255, 1];
  for (let i = layers.length - 1; i >= 0; i--) bg = blend(layers[i]!, bg);
  return bg;
}

/**
 * Every rule {@link audit} runs: code, id, WCAG criterion, level and title.
 * Use it to build a report, or to pick ids for `disable`.
 *
 * @example
 * ```ts
 * const aaRules = A11Y_RULES.filter((r) => r.level === "AA").map((r) => r.id);
 * ```
 */
export const A11Y_RULES: readonly A11yRule[] = /*#__PURE__*/ RULES.map(({ code, id, wcag, level, title }) => ({ code, id, wcag, level, title }));

const RANK: Record<WcagLevel, number> = { A: 1, AA: 2, AAA: 3 };

function allElements(root: Element | Document): Element[] {
  const out: Element[] = root.nodeType === 1 ? [root as Element] : [];
  const visit = (scope: Element | Document | ShadowRoot): void => {
    for (const el of scope.querySelectorAll("*")) {
      out.push(el);
      if (el.shadowRoot) visit(el.shadowRoot);
    }
  };
  visit(root);
  if (root.nodeType === 1 && (root as Element).shadowRoot) visit((root as Element).shadowRoot!);
  return out;
}

/**
 * Check rendered DOM for accessibility problems against WCAG 2.2 (level AA
 * by default) and return each one as a violation with a `[Fia W2xx]`
 * message saying what is wrong and how to fix it.
 *
 * Audit `document` to include the page-level rules (`<html lang>`, `<title>`,
 * zoom, a main landmark, focus styles in stylesheets); audit an element to
 * check only that subtree. Hidden content (`hidden`, `display: none`,
 * `aria-hidden`) is skipped where the rule allows.
 *
 * Automated checks find a large share of real problems, but not all of them:
 * whether alt text is *accurate*, focus order is *logical* or an error
 * message is *helpful* still needs a person. See the accessibility guide.
 *
 * @example
 * ```ts
 * const problems = audit(document.body);
 * for (const v of problems) console.warn(v.message, v.element);
 * ```
 *
 * @param root - The document or element to check. Default: `document`.
 * @param options - Level, best-practice rules, and rules to skip
 * @returns The violations, in rule order then document order
 */
export function audit(root: Element | Document = document, options: AuditOptions = {}): A11yViolation[] {
  const level = options.level ?? "AA";
  const disabled = new Set(options.disable ?? []);
  const doc = root.nodeType === 9 ? (root as Document) : (root as Element).ownerDocument;
  const view = doc.defaultView;
  const styles = new Map<Element, CSSStyleDeclaration | undefined>();
  const renderedCache = new Map<Element, boolean>();
  const violations: A11yViolation[] = [];
  const reported = new Set<string>();
  let current: RuleDef = RULES[0]!;
  const ids = new Map<Element, number>();
  let nextId = 0;

  const ctx: Ctx = {
    doc,
    whole: root === doc || root === doc.documentElement,
    elements: allElements(root),
    level,
    style(el) {
      if (!styles.has(el)) styles.set(el, view?.getComputedStyle(el));
      return styles.get(el);
    },
    rendered(el) {
      const cached = renderedCache.get(el);
      if (cached !== undefined) return cached;
      const s = ctx.style(el);
      const parent = el.parentElement;
      const value = !has(el, "hidden") && s?.display !== "none" && (parent ? ctx.rendered(parent) : true);
      renderedCache.set(el, value);
      return value;
    },
    exposed(el) {
      return ctx.rendered(el) && !el.closest('[aria-hidden="true"], [inert]');
    },
    report(el, detail) {
      let id = ids.get(el);
      if (id === undefined) ids.set(el, (id = nextId++));
      const key = `${current.code}:${id}`;
      if (reported.has(key)) return;
      reported.add(key);
      const wcag = current.id === "color-contrast" && level === "AAA" ? "1.4.6" : current.wcag;
      violations.push({
        code: current.code,
        rule: current.id,
        wcag,
        level: current.level,
        element: el,
        message: fiaMessage(current.code, `${describe(el)} ${detail} (WCAG ${wcag})`),
      });
    },
  };

  for (const rule of RULES) {
    if (disabled.has(rule.id) || disabled.has(rule.code)) continue;
    if (rule.level === "best-practice" ? options.bestPractices === false : RANK[rule.level] > RANK[level]) continue;
    current = rule;
    rule.check(ctx);
  }
  return violations;
}
