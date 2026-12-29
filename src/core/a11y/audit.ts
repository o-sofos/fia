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
import {
  ARIA_ATTRS,
  DEPRECATED_ROLES,
  FOCUS_ROLES,
  GROUPS,
  LABELABLE,
  LABELLED_ROLES,
  LANDMARKS,
  NOT_READ,
  SHOWS_ITSELF,
  STANDS_ALONE,
  LANG,
  NAMED_ROLES,
  NAME_FROM_CONTENT,
  REQUIRED_ATTRS,
  ROLES,
  WIDGET_ROLES,
  allowedRoles,
  alphanumeric,
  blocksZoom,
  cantBeNamed,
  contextOf,
  drawsNoOutline,
  goesNowhere,
  implicitRoleOf,
  isCaptions,
  isSkipLink,
  isTransparent,
  outOfRange,
  ownsOf,
  poorAlt,
  refreshDelay,
  refuses,
  supports,
  targetInPage,
  validAutofill,
  unknownRole,
  words,
  wrongAria,
} from "./aria-data";
import { blend, hex, parseColor, ratio, type RGBA } from "./color";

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
  /** Include best-practice rules (heading order, landmarks). Default `true`. */
  bestPractices?: boolean;
  /** Rule ids or codes to skip, e.g. `["color-contrast"]` or `["W224"]`. */
  disable?: readonly string[];
}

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

const reader = (el: Element) => (name: string): string | undefined => attr(el, name) ?? undefined;

function implicitRole(el: Element): string {
  return implicitRoleOf(tag(el), reader(el));
}

/** The role of the list around an `li`, or of the table around a cell or row. */
function roleAround(el: Element): string | undefined {
  const name = tag(el);
  const around = name === "li" ? el.parentElement : name === "td" || name === "th" || name === "tr" ? el.closest("table") : null;
  return around !== null ? roleOf(around) : undefined;
}

/** The role an element has where it is: an `li` in a `tablist` is a plain element. */
function roleHere(el: Element): string {
  const role = explicitRole(el);
  if (role !== undefined) return role;
  const around = roleAround(el);
  if (tag(el) === "li" && around !== undefined && around !== "list") return "generic";
  if (tag(el) !== "li" && around !== undefined && !["table", "grid", "treegrid"].includes(around)) return "generic";
  return implicitRole(el);
}

/** The nearest element around `el` that has a role of its own, or the one that owns it with `aria-owns`. */
function parentRole(el: Element): string | undefined {
  const id = attr(el, "id");
  if (id) {
    for (const owner of (el.getRootNode() as Document | ShadowRoot | Element).querySelectorAll("[aria-owns]")) {
      if (attr(owner, "aria-owns")!.split(/\s+/).includes(id)) return roleHere(owner);
    }
  }
  for (let up = el.parentElement; up !== null; up = up.parentElement) {
    const role = roleHere(up);
    if (!isTransparent(role)) return role;
  }
  return undefined;
}

/** The elements with a role of their own that belong to `el`: through plain elements, and through groups. */
function owned(el: Element): Element[] {
  const inside = (e: Element): Element[] => [...e.children].flatMap((c) => {
    if (hiddenFromAT(c)) return [];
    const role = roleHere(c);
    return isTransparent(role) || GROUPS.has(role) ? inside(c) : [c];
  });
  const ids = attr(el, "aria-owns")?.split(/\s+/).filter(Boolean) ?? [];
  return [...inside(el), ...ids.flatMap((id) => { const found = byId(el, id); return found !== null ? [found] : []; })];
}

/** The landmark an element is; undefined when it isn't one. */
function landmark(el: Element): string | undefined {
  const role = explicitRole(el);
  if (role !== undefined) return LANDMARKS.has(role) && (role !== "form" && role !== "region" || accessibleName(el)) ? role : undefined;
  switch (tag(el)) {
    case "main": return "main";
    case "nav": return "navigation";
    case "search": return "search";
    case "aside": return el.closest("article, section") === null || accessibleName(el) ? "complementary" : undefined;
    case "section": return accessibleName(el) ? "region" : undefined;
    case "form": return accessibleName(el) ? "form" : undefined;
    case "header": case "footer": return el.parentElement?.closest("article, aside, main, nav, section") ? undefined : tag(el) === "header" ? "banner" : "contentinfo";
    default: return undefined;
  }
}

/** Whether content may be in this element, outside every landmark: it is one, or it stands on its own. */
function settlesPlace(el: Element, main: Element): boolean {
  if (landmark(el) !== undefined || STANDS_ALONE.has(roleHere(el)) || has(el, "popover") || tag(el).includes("-")) return true;
  if (has(el, "aria-live") && attr(el, "aria-live") !== "off") return true;
  // DOCUMENT_POSITION_FOLLOWING: the main content comes after it
  return tag(el) === "a" && isSkipLink(attr(el, "href") ?? "") && (el.compareDocumentPosition(main) & 4) !== 0;
}

/** Whether an element shows people something by itself, apart from the elements in it. */
function showsSomething(el: Element): boolean {
  const name = tag(el);
  if (name === "input") return attr(el, "type") !== "hidden";
  if (name === "img") return attr(el, "alt") !== "";
  if (name === "audio") return has(el, "controls");
  if (SHOWS_ITSELF.has(name) || (explicitRole(el) === "img" && accessibleName(el) !== "")) return true;
  return [...el.childNodes].some((n) => n.nodeType === 3 && clean(n.textContent ?? "") !== "");
}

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

/** Inputs that aren't a box to type in. */
const NOT_A_BOX = words("button checkbox color file hidden image radio range reset submit");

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

/** Native elements that do something on click and Enter/Space by themselves. A disabled one does nothing for a mouse either. */
function nativelyInteractive(el: Element): boolean {
  const name = tag(el);
  return nativelyFocusable(el) || el.matches("button, input, select, textarea") || name === "label" || name === "option" || name === "details";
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
 * import { accessibleName } from "fia/a11y";
 * const close = button({ "aria-label": "Close dialog" }, () => span("×"));
 * accessibleName(close); // "Close dialog"
 * ```
 *
 * @example
 * ```ts
 * import { accessibleName } from "fia/a11y";
 * const logo = img({ src: "/logo.svg", alt: "Fia logo" });
 * accessibleName(logo); // "Fia logo"
 * ```
 *
 * @param el - The element to name
 * @returns The name, with whitespace collapsed; `""` if it has none
 */
export function accessibleName(el: Element): string {
  return nameOf(el, new Set(), false, false) || clean(attr(el, "placeholder") ?? "");
}

// ── Colour ──────────────────────────────────────────────────────────────────

/**
 * The WCAG contrast ratio between two CSS colours, from 1 (none) to 21
 * (black on white). WCAG AA asks for 4.5 for body text and 3 for large text
 * (24px, or 18.66px bold); AAA asks for 7 and 4.5. A translucent
 * foreground is blended over the background first.
 *
 * @example
 * ```ts
 * import { contrastRatio } from "fia/a11y";
 * contrastRatio("#767676", "#ffffff"); // 4.54: passes AA
 * contrastRatio("#999", "white");      // 2.85: fails
 * ```
 *
 * @example
 * ```ts
 * import { contrastRatio } from "fia/a11y";
 * const brand = contrastRatio("#0b5cad", "#f4f4f4");
 * if (brand !== undefined && brand >= 4.5) console.log("body text passes AA");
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

/** An outermost `svg` with no role, name or text, outside any control that has its own name. */
function undecidedDrawing(el: Element): boolean {
  if (explicitRole(el) || accessibleName(el) || el.textContent?.trim()) return false;
  for (let up = el.parentElement; up !== null; up = up.parentElement) {
    if (tag(up) === "svg" || roleOf(up) === "img" || LABELLED_ROLES.has(roleOf(up))) return false;
  }
  return true;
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
        } else if ((name === "embed" || (name === "object" && !el.textContent?.trim() && el.querySelector("img[alt]:not([alt=''])") === null)) && (explicitRole(el) ?? "img") === "img" && !accessibleName(el)) {
          ctx.report(el, 'has no text alternative. Say what it holds: title: "Price list 2026 (PDF)".');
        } else if (explicitRole(el) === "img" && !accessibleName(el)) {
          ctx.report(el, 'has role="img" but no name. Add aria-label (or a <title> child for SVG), or aria-hidden: "true" if it is decorative.');
        } else if (name === "svg" && undecidedDrawing(el)) {
          ctx.report(el, 'is a drawing that says neither what it shows nor that it is decoration. If it is decoration, add ariaHidden: true; if it shows something, add role: "img" and an ariaLabel saying what.');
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
        const poor = poorAlt(alt);
        if (poor !== undefined) {
          ctx.report(el, `has alt="${q(alt)}", which is ${poor}, not a description. Say what the image shows or does ("Sales doubled in 2025"); screen readers already announce it as an image.`);
        }
      });
    },
  },
  {
    code: "W203", id: "button-name", wcag: "4.1.2", level: "A",
    title: "Buttons have an accessible name",
    check(ctx) {
      each(ctx, (el) => roleOf(el) === "button" && !(tag(el) === "input" && attr(el, "type") === "image"), (el) => {
        if (!accessibleName(el)) {
          if (tag(el) === "summary") ctx.report(el, 'has no accessible name, so screen readers can\'t say what it opens. Give it text: summary("Delivery times").');
          else ctx.report(el, 'has no accessible name, so screen readers announce only "button". Give it text (button("Save", onSave)), or an aria-label for an icon-only button: button({ "aria-label": "Close" }, () => icon()).');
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
      each(ctx, (el) => tag(el) === "th" && ["columnheader", "rowheader"].includes(roleHere(el)), (el) => {
        if (!accessibleName(el) && ![...el.querySelectorAll("*")].some(focusable)) {
          ctx.report(el, 'is a header cell with nothing in it, so screen readers announce a column or row with no name. Say what it is for (th("Actions")), or use td() for a corner that heads nothing.');
        }
      });
      each(ctx, (el) => tag(el) === "table" && roleOf(el) === "table", (el) => {
        const { rows, caption } = el as HTMLTableElement;
        const [first] = rows;
        const [cell, more] = first?.cells ?? [];
        if (caption || cell === undefined || more !== undefined || tag(cell) !== "td" || !(Number(attr(cell, "colspan")) > 1) || !clean(cell.textContent ?? "")) return;
        if ([...rows].slice(1).some((r) => r.cells.length > 1)) ctx.report(cell, 'is the title of the table, written as a cell across its first row, so screen readers read it as data and the table has no name. Use caption("...") first in table().');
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
        const unknown = role !== null ? unknownRole(role) : undefined;
        if (unknown !== undefined) ctx.report(el, `has ${unknown}`);
        for (const { name, value } of el.attributes) {
          const wrong = wrongAria(name, value);
          if (wrong !== undefined) ctx.report(el, `has ${wrong}`);
        }
        const out = outOfRange((name) => attr(el, name) ?? undefined, roleOf(el));
        if (out !== undefined) ctx.report(el, `has ${out}.`);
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
        const heads = tag(el) === "td" || tag(el) === "th" ? attr(el, "headers")?.trim() : undefined;
        const table = heads ? el.closest("table") : null;
        if (!heads || table === null) continue;
        const cells = new Set([...table.querySelectorAll("td, th")].filter((c) => c !== el && c.closest("table") === table).map((c) => attr(c, "id")));
        const lost = heads.split(/\s+/).find((id) => !cells.has(id));
        if (lost !== undefined) ctx.report(el, `has headers="${q(heads)}", but no other cell of its table has id="${q(lost)}", so screen readers can't say what heads it. Give the header cell that id, or remove headers: th({ scope: "col" }) is enough in most tables.`);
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
        if (drawsNoOutline(outline) && !s.boxShadow && !focusStyled(ctx, el)) {
          ctx.report(el, "removes its focus outline (outline: none) with no replacement, so keyboard users can't see where they are. Keep the outline, or show another indicator with :focus-visible in CSS.");
        }
      });
      if (!ctx.whole) return;
      for (const { sheet, rule } of focusRules(ctx.doc)) {
        const { selectorText: sel, style: st } = rule;
        const removes = drawsNoOutline(`${st.outline} ${st.outlineStyle} ${st.outlineWidth}`);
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
      each(ctx, (el) => tag(el) === "video" && !has(el, "muted") && !(el as HTMLVideoElement).muted, (el) => {
        const tracks = el.querySelectorAll("track");
        if (![...tracks].some((t) => isCaptions(attr(t, "kind") ?? undefined))) {
          ctx.report(el, 'is a video with no captions. Add a captions track inside it: track({ kind: "captions", src: "talk.vtt", srclang: "en", label: "English" }); mark a silent or decorative video muted.');
        }
      });
    },
  },
  {
    code: "W226", id: "media-autoplay", wcag: "1.4.2", level: "A",
    title: "Nothing plays sound by itself",
    check(ctx) {
      each(ctx, (el) => (tag(el) === "video" || tag(el) === "audio") && has(el, "autoplay") && !has(el, "muted") && !(el as HTMLMediaElement).muted, (el) => {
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
        const blocks = blocksZoom(attr(meta, "content") ?? "");
        if (blocks !== undefined) {
          ctx.report(meta, `blocks zooming (${blocks}). Let people zoom to at least 200%: <meta name="viewport" content="width=device-width, initial-scale=1">.`);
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
        const seconds = refreshDelay(attr(meta, "content") ?? "");
        if (seconds !== undefined) {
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
        const value = attr(el, "autocomplete")!.trim();
        if (!validAutofill(value)) {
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
  {
    code: "W236", id: "aria-allowed-role", wcag: "4.1.2", level: "best-practice",
    title: "Elements have a role they may have",
    check(ctx) {
      each(ctx, (el) => ROLES.has(explicitRole(el) ?? "") && el.namespaceURI === "http://www.w3.org/1999/xhtml", (el) => {
        const role = explicitRole(el)!;
        const now = DEPRECATED_ROLES[role];
        if (now !== undefined) {
          ctx.report(el, `has role="${role}", which ARIA has withdrawn, so screen readers may ignore it. Use ${implicitRole(el) === now ? "no role: it is one already" : `role: "${now}"`}.`);
          return;
        }
        if (isTransparent(role) && role !== "generic" && focusable(el)) {
          ctx.report(el, `has role="${role}", which says it means nothing, but it takes focus, so browsers ignore the role. Remove the role, or what makes it take focus.`);
          return;
        }
        const allowed = allowedRoles(tag(el), reader(el), roleAround(el));
        if (allowed === undefined || allowed.has(role) || implicitRole(el) === role) return;
        ctx.report(el, `has role="${role}", which a <${tag(el)}> can't have${allowed.size > 0 ? ` (it can be ${[...allowed].join(", ")})` : ""}. The role hides what the element is and does. Remove it, or put it on a div or the element made for it.`);
      });
    },
  },
  {
    code: "W237", id: "aria-name-allowed", wcag: "4.1.2", level: "A",
    title: "Only elements that can have a name are given one",
    check(ctx) {
      each(ctx, (el) => attr(el, "aria-label")?.trim() || has(el, "aria-labelledby") ? cantBeNamed(tag(el), explicitRole(el), reader(el)) : false, (el) => {
        const role = explicitRole(el);
        const name = has(el, "aria-labelledby") ? "aria-labelledby" : "aria-label";
        ctx.report(el, `has ${name}, but ${role !== undefined ? `role="${role}"` : `a plain <${tag(el)}>`} can't have a name, so screen readers may ignore it. Put the words in its text, or give it a role that has a name (role: "img", "group" or "region").`);
      });
    },
  },
  {
    code: "W238", id: "aria-allowed-attr", wcag: "4.1.2", level: "A",
    title: "ARIA attributes fit the element's role",
    check(ctx) {
      each(ctx, (el) => el.namespaceURI === "http://www.w3.org/1999/xhtml", (el) => {
        const role = roleHere(el);
        for (const { name } of el.attributes) {
          if (ARIA_ATTRS[name] === undefined) continue;
          const why = refuses(tag(el), reader(el), name);
          if (why !== undefined) ctx.report(el, `has ${name}, but <${tag(el)}> ${why}. Remove it.`);
          else if (!role.includes("-") && !supports(role, name)) ctx.report(el, `has ${name}, which ${role === "generic" ? "means nothing on an element with no role" : `role "${role}" doesn't support`}, so screen readers ignore it. Put it on the element it describes, or give this one the role that has it.`);
        }
      });
    },
  },
  {
    code: "W239", id: "aria-required-parent", wcag: "1.3.1", level: "A",
    title: "Roles are inside the role they belong to",
    check(ctx) {
      each(ctx, (el) => contextOf(explicitRole(el) ?? "") !== undefined, (el) => {
        const role = explicitRole(el)!;
        const around = parentRole(el);
        const context = contextOf(role)!;
        if (around !== undefined && context.includes(around)) return;
        ctx.report(el, `has role="${role}", which means something only directly inside ${list(context)}; it is ${around !== undefined ? `inside a ${around}` : "in none"}. Put it there (plain elements in between are fine), or use another element.`);
      });
    },
  },
  {
    code: "W240", id: "aria-required-children", wcag: "1.3.1", level: "A",
    title: "Roles contain what they are made of",
    check(ctx) {
      each(ctx, (el) => ownsOf(explicitRole(el) ?? "") !== undefined && attr(el, "aria-busy") !== "true", (el) => {
        const role = explicitRole(el)!;
        const needs = ownsOf(role)!;
        const items = owned(el);
        const wrong = items.find((c) => !needs.includes(roleHere(c)) && WIDGET_ROLES.has(roleHere(c)));
        // It may be waiting for its data
        if (items.length === 0 && el.children.length === 0) return;
        if (wrong !== undefined) ctx.report(el, `has role="${role}" with a ${roleHere(wrong)} (<${tag(wrong)}>) in it, which screen readers don't expect there. A ${role} is made of ${list(needs)}: give it that role, or move it out.`);
        else if (!items.some((c) => needs.includes(roleHere(c)))) ctx.report(el, `has role="${role}" but contains no ${list(needs)}, so screen readers announce an empty ${role}. Give its items that role, or remove the role.`);
      });
    },
  },
  {
    code: "W241", id: "label-control", wcag: "1.3.1", level: "A",
    title: "Labels label a control",
    check(ctx) {
      each(ctx, (el) => tag(el) === "label" && !has(el, "for"), (el) => {
        if ([...el.querySelectorAll("*")].some((c) => LABELABLE.has(tag(c)) && attr(c, "type") !== "hidden")) return;
        ctx.report(el, "is a label for nothing: it has no for, and no form control inside it. Put the control in it, or point it at one: label({ htmlFor: \"email\" }, ...). For text that isn't a label use span().");
      });
    },
  },
  {
    code: "W242", id: "link-href", wcag: "4.1.2", level: "best-practice",
    title: "Links go somewhere",
    check(ctx) {
      each(ctx, (el) => tag(el) === "a" && has(el, "href") && (explicitRole(el) ?? "link") === "link", (el) => {
        const why = goesNowhere(attr(el, "href")!);
        if (why !== undefined) ctx.report(el, `is a link with ${why}. Screen readers announce a link, and people expect to go somewhere: give it a real address (#top for the top of the page), or use button() for an action.`);
      });
      // A skip link: the first thing people get to with Tab. Other `#names` may be routes
      const [first] = ctx.whole ? ctx.elements.filter((el) => tabbable(el) && ctx.exposed(el)) : [];
      if (first === undefined || tag(first) !== "a" || hasClickHandler(first)) return;
      const id = targetInPage(attr(first, "href") ?? "");
      if (id === undefined || byId(first, id) !== null || ctx.elements.some((el) => tag(el) === "a" && attr(el, "name") === id)) return;
      ctx.report(first, `goes to "#${q(id)}", but nothing on the page has that id, so following it does nothing. Give the main content id: "${q(id)}".`);
    },
  },
  {
    code: "W243", id: "landmark-unique", wcag: "1.3.1", level: "best-practice",
    title: "Landmarks can be told apart",
    check(ctx) {
      const seen = new Map<string, Element>();
      each(ctx, (el) => landmark(el) !== undefined, (el) => {
        const role = landmark(el)!;
        const name = accessibleName(el);
        const key = `${role} ${name.toLowerCase()}`;
        if (seen.has(key)) ctx.report(el, `is another ${role} landmark ${name ? `named "${q(name)}"` : "with no name"}, so people who jump between landmarks can't tell them apart. ${["main", "banner", "contentinfo"].includes(role) ? "Keep one per page." : `Name each one: ariaLabel: "Main", ariaLabel: "Breadcrumb".`}`);
        else seen.set(key, el);
      });
    },
  },
  {
    code: "W250", id: "landmark-content", wcag: "1.3.1", level: "best-practice",
    title: "Content is in a landmark",
    check(ctx) {
      const main = ctx.whole ? ctx.doc.querySelector('main, [role="main"]') : null;
      if (main === null) return; // W231 says so
      const report = (el: Element, what = "is"): void => {
        ctx.report(el, `${what} outside every landmark, so people who move from landmark to landmark can miss it. Put it in main(), or in the header(), nav(), aside() or footer() it belongs to.`);
      };
      /** What is in `el`: nothing to read, only content outside landmarks, or both that and a place where content may be. */
      const visit = (el: Element): "nothing" | "outside" | "both" => {
        if (NOT_READ.has(tag(el)) || !ctx.exposed(el)) return "nothing";
        if (el !== ctx.doc.body && settlesPlace(el, main)) return "both";
        const own = showsSomething(el);
        const parts = [...el.children].map((c) => [c, visit(c)] as const);
        if (el !== ctx.doc.body && !parts.some(([, what]) => what === "both")) return own || parts.some(([, what]) => what === "outside") ? "outside" : "nothing";
        if (own) report(el, "has content of its own");
        else for (const [c, what] of parts) if (what === "outside") report(c);
        return "both";
      };
      visit(ctx.doc.body);
    },
  },
  {
    code: "W251", id: "alt-repeats-text", wcag: "1.1.1", level: "best-practice",
    title: "Alt text doesn't repeat the text next to it",
    check(ctx) {
      each(ctx, (el) => tag(el) === "img" && explicitRole(el) === undefined && !!attr(el, "alt")?.trim(), (el) => {
        let around = el.parentElement;
        while (around !== null && tag(around) !== "figure" && !LABELLED_ROLES.has(roleOf(around))) around = around.parentElement;
        if (around === null) return;
        const captions = tag(around) === "figure" ? around.querySelectorAll("figcaption") : undefined;
        const text = captions === undefined ? visibleLabel(around, ctx) : captions.length === 1 ? visibleLabel(captions[0]!, ctx) : "";
        const alt = clean(attr(el, "alt")!);
        if (clean(text).toLowerCase() !== alt.toLowerCase()) return;
        ctx.report(el, `has alt="${q(alt)}", which the ${captions === undefined ? roleOf(around) : "caption"} around it says already, so screen readers say it twice. ${captions === undefined ? "Use" : "Describe what the image shows, or use"} alt: "".`.replace("the caption around it", "its caption"));
      });
    },
  },
  {
    code: "W252", id: "scroll-focus", wcag: "2.1.1", level: "A",
    title: "A keyboard can scroll what scrolls",
    check(ctx) {
      each(ctx, (el) => !focusable(el) && !["body", "html", "select", "textarea"].includes(tag(el)), (el) => {
        const s = ctx.style(el);
        const scrolls = (overflow: string | undefined, size: number, room: number): boolean => (overflow === "auto" || overflow === "scroll") && room > 0 && size > room + 14;
        if (!scrolls(s?.overflowY, el.scrollHeight, el.clientHeight) && !scrolls(s?.overflowX, el.scrollWidth, el.clientWidth)) return;
        if ([...el.querySelectorAll("*")].some((c) => tabbable(c) && ctx.exposed(c))) return;
        ctx.report(el, 'scrolls, but nothing in it takes focus, and not every browser lets people get to it with a keyboard. Let it take focus and give it a name: tabIndex: 0, role: "group", ariaLabel: "Order history".');
      });
    },
  },
  {
    code: "W254", id: "aria-conflict", wcag: "4.1.2", level: "A",
    title: "ARIA doesn't contradict the element",
    check(ctx) {
      for (const name of ["required", "disabled", "readonly"]) {
        each(ctx, (el) => has(el, name) && attr(el, `aria-${name}`)?.trim().toLowerCase() === "false" && ["input", "select", "textarea", "button", "fieldset"].includes(tag(el)), (el) => {
          ctx.report(el, `has ${name} and aria-${name}="false", which say the opposite, so screen readers disagree about it. Remove aria-${name}: ${name} says it already.`);
        });
      }
    },
  },
  {
    code: "W264", id: "password-manager", wcag: "3.3.8", level: "AA",
    title: "Password managers can fill in passwords",
    check(ctx) {
      each(ctx, (el) => tag(el) === "input" && attr(el, "type")?.toLowerCase() === "password" && attr(el, "autocomplete")?.trim().toLowerCase() === "off", (el) => {
        ctx.report(el, 'has autocomplete="off", which asks browsers and password managers not to fill it in, so people have to remember and type the password. Use "current-password", or "new-password" where people choose one.');
      });
    },
  },
  {
    code: "W267", id: "field-contrast", wcag: "1.4.11", level: "AA",
    title: "People can see where a field is",
    check(ctx) {
      each(ctx, (el) => ["input", "select", "textarea"].includes(tag(el)) && !has(el, "disabled") && !NOT_A_BOX.has((attr(el, "type") ?? "text").toLowerCase()), (el) => {
        const s = ctx.style(el);
        const inside = backgroundOf(el, ctx);
        const around = el.parentElement !== null ? backgroundOf(el.parentElement, ctx) : undefined;
        // Any other line or shadow may show it
        if (!s || !inside || !around || !s.borderTopStyle || (s.boxShadow && s.boxShadow !== "none") || (s.outlineStyle && s.outlineStyle !== "none")) return;
        const edges = [[s.borderTopStyle, s.borderTopWidth, s.borderTopColor], [s.borderRightStyle, s.borderRightWidth, s.borderRightColor], [s.borderBottomStyle, s.borderBottomWidth, s.borderBottomColor], [s.borderLeftStyle, s.borderLeftWidth, s.borderLeftColor]]
          .filter(([style, width]) => style !== "none" && style !== "hidden" && Number.parseFloat(width ?? "") !== 0).map(([, , color]) => parseColor(color ?? ""));
        if (edges.some((c) => c === undefined)) return;
        const best = Math.max(ratio(inside, around), ...edges.flatMap((c) => [ratio(blend(c!, inside), inside), ratio(blend(c!, around), around)]));
        if (best < 3) ctx.report(el, `has edges with a contrast of ${best.toFixed(2)}:1, so people with low vision can't see where to type. Its border, or its background against the page, needs at least 3:1: #949494 is the lightest gray on white.`);
      });
    },
  },
  {
    code: "W268", id: "link-in-text", wcag: "1.4.1", level: "A",
    title: "More than color tells links in text apart",
    check(ctx) {
      each(ctx, (el) => tag(el) === "a" && has(el, "href") && clean(el.textContent ?? "") !== "" && el.closest("nav") === null, (el) => {
        const text = el.closest("p, li, dd, td, blockquote, figcaption");
        if (text === null || clean(text.textContent ?? "").length <= clean(el.textContent ?? "").length + 1 || ![...text.querySelectorAll("*"), text].some((n) => n !== el && !el.contains(n) && n.closest("a, button") === null && [...n.childNodes].some((c) => c.nodeType === 3 && /\p{L}/u.test(c.textContent ?? "")))) return;
        const s = ctx.style(el);
        const t = ctx.style(text);
        if (!s || !t || !/\bnone\b/.test(s.textDecorationLine || s.textDecoration) || s.fontWeight !== t.fontWeight || s.fontStyle !== t.fontStyle || el.querySelector("img, svg") !== null) return;
        if (s.display !== "inline" || Number.parseFloat(s.borderBottomWidth) > 0 || (s.boxShadow && s.boxShadow !== "none") || (s.backgroundImage && s.backgroundImage !== "none") || (parseColor(s.backgroundColor || "transparent")?.[3] ?? 1) > 0) return;
        const [a, b] = [parseColor(s.color), parseColor(t.color)];
        if (!a || !b || ratio(a, b) >= 3) return;
        ctx.report(el, `is a link in a line of text with no underline, and its color, ${hex(a)}, is ${ratio(a, b).toFixed(2)}:1 against the ${hex(b)} of the text, so people who don't see colors well can't tell it is a link. Keep the underline, or make the colors differ by 3:1 and show the underline on :hover and :focus-visible.`);
      });
    },
  },
  {
    code: "W273", id: "visual-order", wcag: "2.4.3", level: "A",
    title: "Tab follows the order people see",
    check(ctx) {
      each(ctx, (el) => el.children.length > 1, (el) => {
        const s = ctx.style(el);
        if (!s || !/^(?:inline-)?(?:flex|grid)$/.test(s.display)) return;
        const controls = [...el.children].filter((c) => ctx.exposed(c) && [c, ...c.querySelectorAll("*")].some(tabbable));
        if (controls.length < 2) return;
        const orders = controls.map((c) => Number(ctx.style(c)?.order || 0));
        const back = s.display.endsWith("flex") && s.flexDirection.endsWith("-reverse");
        if (!back && !orders.some((o, i) => i > 0 && o < orders[i - 1]!)) return;
        ctx.report(el, `shows its controls in another order than they are in: ${back ? `flex-direction: ${s.flexDirection}` : "order"} moves them on the screen, but Tab and screen readers keep to the source, so focus jumps back and forth. Write them in the order people see.`);
      });
    },
  },
  {
    code: "W275", id: "target-size", wcag: "2.5.8", level: "AA",
    title: "What people press is large enough",
    check(ctx) {
      const targets = ctx.elements.filter((el) => tabbable(el) && ctx.exposed(el) && interactive(el)).map((el) => ({ el, box: el.getBoundingClientRect() }));
      for (const { el, box } of targets) {
        if (box.width <= 1 || box.height <= 1 || Math.min(box.width, box.height) >= 24) continue;
        // In a line of text the text sets its size; a label is part of what people press
        if (ctx.style(el)?.display === "inline" || el.closest("label") !== null || ((el as HTMLInputElement).labels?.length ?? 0) > 0) continue;
        const middle = (b: DOMRect): readonly [number, number] => [b.left + b.width / 2, b.top + b.height / 2];
        const [x, y] = middle(box);
        const near = targets.find((o) => {
          if (o.el === el || o.el.contains(el) || el.contains(o.el) || o.box.width <= 1) return false;
          const [ox, oy] = middle(o.box);
          if (Math.min(o.box.width, o.box.height) < 24 && Math.hypot(ox - x, oy - y) < 24) return true;
          return Math.hypot(Math.max(o.box.left - x, 0, x - o.box.right), Math.max(o.box.top - y, 0, y - o.box.bottom)) < 12;
        });
        if (near !== undefined) ctx.report(el, `is ${Math.round(box.width)} by ${Math.round(box.height)} pixels, right next to ${describe(near.el)}, so it is hard to hit with a finger or a shaking hand. Make it at least 24 by 24 (padding counts), or leave that much room around it.`);
      }
    },
  },
];

/** `a, b or c`. */
function list(items: readonly string[]): string {
  return items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} or ${items[items.length - 1]}`;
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
 * import { A11Y_RULES } from "fia/a11y";
 * const aaRules = A11Y_RULES.filter((r) => r.level === "AA").map((r) => r.id);
 * ```
 *
 * @example
 * ```ts
 * import { A11Y_RULES } from "fia/a11y";
 * const titles = A11Y_RULES.map((r) => `${r.code}: ${r.title}`);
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
 * zoom, landmarks, focus styles in stylesheets); audit an element to
 * check only that subtree. Hidden content (`hidden`, `display: none`,
 * `aria-hidden`) is skipped where the rule allows.
 *
 * Automated checks find a large share of real problems, but not all of them:
 * whether alt text is *accurate*, focus order is *logical* or an error
 * message is *helpful* still needs a person. See the accessibility guide.
 *
 * @example
 * ```ts
 * import { audit } from "fia/a11y";
 * const problems = audit(document.body);
 * for (const v of problems) console.warn(v.message, v.element);
 * ```
 *
 * @example
 * ```ts
 * import { audit } from "fia/a11y";
 * // Hold the page to AAA, but skip the contrast rule (by id) in this report
 * const report = audit(document, { level: "AAA", disable: ["color-contrast"] });
 * console.log(`${report.length} problems`);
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
