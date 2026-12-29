/**
 * What WAI-ARIA 1.2 and HTML say about roles, attributes and names, shared by
 * the audit of rendered DOM (`fia/a11y`) and the compile-time check
 * (`fia-analyzer`). Data only: nothing here touches the DOM.
 */

import { ELEMENT_ROLES, GLOBAL_ATTRS, NO_ARIA, ROLE_ATTRS, ROLE_CONTEXT, ROLE_OWNS, UNNAMED_ELEMENTS, UNNAMED_ROLES } from "./aria-tables";

/** A set of space-separated words. */
export const words = (s: string): Set<string> => new Set(s.split(" "));

export const ROLES = /*#__PURE__*/ words(
  "alert alertdialog application article banner blockquote button caption cell checkbox code columnheader combobox complementary contentinfo definition deletion dialog directory document emphasis feed figure form generic grid gridcell group heading img insertion link list listbox listitem log main mark marquee math menu menubar menuitem menuitemcheckbox menuitemradio meter navigation none note option paragraph presentation progressbar radio radiogroup region row rowgroup rowheader scrollbar search searchbox separator slider spinbutton status strong subscript superscript switch tab table tablist tabpanel term textbox time timer toolbar tooltip tree treegrid treeitem",
);

const BOOL = ["true", "false"];
const BOOL_U = ["true", "false", "undefined"];
const TRI = ["true", "false", "mixed", "undefined"];
export const INT = "integer";
export const NUM = "number";
export const IDREF = "idref";
export const STR = "string";

/** Every ARIA 1.2 attribute and the values it accepts. */
export const ARIA_ATTRS: Record<string, readonly string[] | string> = {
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
export const REQUIRED_ATTRS: Record<string, readonly string[]> = {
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
export const NAMED_ROLES = /*#__PURE__*/ words(
  "dialog alertdialog checkbox combobox listbox menuitem menuitemcheckbox menuitemradio meter progressbar radio searchbox slider spinbutton switch tab textbox tree treegrid grid treeitem option tooltip",
);

/** Roles that take their name from their content. */
export const NAME_FROM_CONTENT = /*#__PURE__*/ words(
  "button cell checkbox columnheader gridcell heading link menuitem menuitemcheckbox menuitemradio option radio row rowheader switch tab tooltip treeitem",
);

/** Widget roles that a keyboard user must be able to focus. */
export const FOCUS_ROLES = /*#__PURE__*/ words(
  "button link checkbox switch radio slider spinbutton textbox searchbox combobox tab menuitem menuitemcheckbox menuitemradio treeitem option",
);

/** Roles that make an element interactive. */
export const WIDGET_ROLES = /*#__PURE__*/ words(
  "button link checkbox switch radio slider spinbutton textbox searchbox combobox tab menuitem menuitemcheckbox menuitemradio treeitem option gridcell scrollbar",
);

const AUTOFILL = /*#__PURE__*/ words(
  "name honorific-prefix given-name additional-name family-name honorific-suffix nickname email username new-password current-password one-time-code organization-title organization street-address address-line1 address-line2 address-line3 address-level4 address-level3 address-level2 address-level1 country country-name postal-code cc-name cc-given-name cc-additional-name cc-family-name cc-number cc-exp cc-exp-month cc-exp-year cc-csc cc-type transaction-currency transaction-amount language bday bday-day bday-month bday-year sex url photo tel tel-country-code tel-national tel-area-code tel-local tel-local-prefix tel-local-suffix tel-extension impp",
);
const AUTOFILL_PREFIX = /*#__PURE__*/ words("shipping billing home work mobile fax pager");

const PLACEHOLDER_ALT = /*#__PURE__*/ words(
  "image img photo picture graphic icon spacer untitled placeholder alt logo.png image.png photo.jpg",
);

export const LANG = /^(?:[a-z]{2,3}|[a-z]{5,8}|x|i)(?:-[a-z0-9]{1,8})*$/i;

/** Roles of controls whose visible label people read aloud to activate them. */
export const LABELLED_ROLES = /*#__PURE__*/ words(
  "button link checkbox radio switch tab menuitem menuitemcheckbox menuitemradio option treeitem",
);

/**
 * Lowercase letters and digits only. Spaces go too: inline tags can split a
 * word (`<b>S</b>ave`), and punctuation differs between label and name.
 */
export function alphanumeric(s: string): string {
  return s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
}

/** Why alt text doesn't describe its image: `a file name`, `a placeholder`; undefined when it may. */
export function poorAlt(alt: string): string | undefined {
  const text = alt.trim();
  if (/\.(?:png|jpe?g|gif|svg|webp|avif|bmp|ico)$/i.test(text) || /^(?:img|dsc|image|screenshot)[-_ ]?\d+/i.test(text)) return "a file name";
  return PLACEHOLDER_ALT.has(text.toLowerCase()) ? "a placeholder" : undefined;
}

/** The role an HTML element has without a `role` attribute. `attr` gives an attribute's value, or undefined when it isn't there. */
export function implicitRoleOf(tag: string, attr: (name: string) => string | undefined): string {
  const has = (name: string): boolean => attr(name) !== undefined;
  switch (tag) {
    case "a":
    case "area":
      return has("href") ? "link" : "generic";
    case "button":
    case "summary":
      return "button";
    case "input": {
      const type = (attr("type") ?? "text").toLowerCase();
      if (type === "checkbox") return "checkbox";
      if (type === "radio") return "radio";
      if (type === "range") return "slider";
      if (type === "number") return "spinbutton";
      if (type === "search") return has("list") ? "combobox" : "searchbox";
      if (type === "button" || type === "submit" || type === "reset" || type === "image") return "button";
      if (type === "hidden") return "none";
      return has("list") ? "combobox" : "textbox";
    }
    case "select":
      return has("multiple") || Number(attr("size")) > 1 ? "listbox" : "combobox";
    case "textarea":
      return "textbox";
    case "img":
      return attr("alt") === "" ? "presentation" : "img";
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
      return attr("scope") === "row" ? "rowheader" : "columnheader";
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
    case "optgroup":
      return "group";
    case "article":
      return "article";
    case "thead":
    case "tbody":
    case "tfoot":
      return "rowgroup";
    case "search":
      return "search";
    case "output":
      return "status";
    default:
      return /^h[1-6]$/.test(tag) ? "heading" : "generic";
  }
}

/** Reads an attribute of an element: its value, or undefined when it isn't there. */
export type ReadAttr = (name: string) => string | undefined;

/** An element's row in ARIA in HTML: `a[href]`, `input[checkbox]`, `div`. */
function rowOf(tag: string, attr: ReadAttr): string {
  const has = (name: string): boolean => attr(name) !== undefined;
  if (tag === "a" || tag === "area") return has("href") ? `${tag}[href]` : tag;
  if (tag === "img") return attr("alt") === "" ? "img[decorative]" : tag;
  if (tag === "select") return implicitRoleOf(tag, attr) === "listbox" ? "select[list]" : tag;
  if (tag !== "input") return tag;
  const type = (attr("type") ?? "text").toLowerCase();
  if (has("list") && ["text", "search", "tel", "url", "email"].includes(type)) return "input[list]";
  return `input[${type}]` in ELEMENT_ROLES ? `input[${type}]` : "input[text]";
}

/**
 * The roles an HTML element may be given; undefined when it may have any.
 * `around` is the role of the list around a `li`, or of the table around a
 * cell or row: in anything else they are plain elements.
 */
export function allowedRoles(tag: string, attr: ReadAttr, around?: string): ReadonlySet<string> | undefined {
  if (tag === "li" && around !== undefined && around !== "list") return undefined;
  if ((tag === "td" || tag === "th" || tag === "tr") && around !== undefined && !TABLES.has(around)) return undefined;
  const roles = ELEMENT_ROLES[rowOf(tag, attr)];
  return roles === undefined || roles === "*" ? undefined : words(roles);
}

const TABLES = /*#__PURE__*/ words("table grid treegrid");

/** Every ARIA attribute the tables of WAI-ARIA 1.2 know: later ones (aria-description) aren't judged. */
const KNOWN_ATTRS = /*#__PURE__*/ words(`${GLOBAL_ATTRS} ${/*#__PURE__*/ Object.values(ROLE_ATTRS).join(" ")}`);
const EVERY_ROLE = /*#__PURE__*/ words(GLOBAL_ATTRS);

/** Whether a role supports an ARIA attribute. */
export function supports(role: string, attribute: string): boolean {
  return EVERY_ROLE.has(attribute) || !KNOWN_ATTRS.has(attribute) || (ROLE_ATTRS[role]?.split(" ").includes(attribute) ?? false);
}

const PLAIN = /*#__PURE__*/ words(NO_ARIA);

/** Why an element can't have an ARIA attribute whatever its role; undefined when it can. */
export function refuses(tag: string, attr: ReadAttr, attribute: string): string | undefined {
  if (PLAIN.has(rowOf(tag, attr))) return attribute === "aria-hidden" && ["br", "picture", "wbr", "img"].includes(tag) ? undefined : "takes no ARIA attributes";
  if (attribute === "aria-hidden" && tag === "body" && attr(attribute) === "true") return "holds the whole page, which this hides from screen readers";
  const type = attr("type")?.toLowerCase();
  if (attribute === "aria-checked" && tag === "input" && (type === "checkbox" || type === "radio")) return "tells screen readers itself whether it is checked, with checked";
  return undefined;
}

const NAMELESS_ROLES = /*#__PURE__*/ words(UNNAMED_ROLES);
const NAMELESS_ELEMENTS = /*#__PURE__*/ words(UNNAMED_ELEMENTS);

/** Whether an element can't have a name, so an `aria-label` on it is ignored. `role` is its `role` attribute's. */
export function cantBeNamed(tag: string, role: string | undefined, attr: ReadAttr): boolean {
  return role !== undefined ? NAMELESS_ROLES.has(role) || role === "none" : NAMELESS_ELEMENTS.has(rowOf(tag, attr));
}

/** The roles one of which must be around an element with this role; undefined when any place will do. */
export const contextOf = (role: string): readonly string[] | undefined => ROLE_CONTEXT[role]?.split(" ");

/** The roles one of which an element with this role must contain; undefined when it needs none. */
export const ownsOf = (role: string): readonly string[] | undefined => ROLE_OWNS[role]?.split(" ");

/** Whether what is in an element belongs to the element around it: it has no meaning of its own. */
export const isTransparent = (role: string): boolean => role === "generic" || role === "none" || role === "presentation";

/** Roles that may group the children of a widget: a `group` of options, a `rowgroup` of rows. */
export const GROUPS = /*#__PURE__*/ words("group rowgroup");

/** Landmarks people jump between by name when there is more than one. */
export const LANDMARKS = /*#__PURE__*/ words("banner complementary contentinfo form main navigation region search");

/** Roles whose content stands on its own outside landmarks: what pops up over the page, and what is announced by itself. */
export const STANDS_ALONE = /*#__PURE__*/ words("alert alertdialog dialog listbox log marquee menu status timer tooltip");

/** Elements that show something, or can be used, without any text in them. */
export const SHOWS_ITSELF = /*#__PURE__*/ words("button embed iframe input meter object progress select textarea video");

/** Elements whose content isn't part of the page people read. */
export const NOT_READ = /*#__PURE__*/ words("link meta noscript script style template title");

/** Whether a link before the main content goes to a part of the page, like "Skip to content"; `#/guide` is a route. */
export const isSkipLink = (href: string): boolean => /^#[^/!]/.test(href.trim());

/** Form controls a `label` can label. */
export const LABELABLE = /*#__PURE__*/ words("button input meter output progress select textarea");

/** Why a link goes nowhere: `"#"`; undefined when it goes somewhere. */
export function goesNowhere(href: string): string | undefined {
  const to = href.trim();
  if (to === "") return "an empty href, which reloads the page";
  if (to === "#") return 'href: "#", which jumps to the top of the page';
  return /^javascript:/i.test(to) ? "a javascript: href, which isn't a place" : undefined;
}

/** What in a viewport `meta` stops people from zooming to 200%. */
export function blocksZoom(content: string): string | undefined {
  const scalable = /user-scalable\s*=\s*(?:no|0)\b/i.exec(content);
  if (scalable !== null) return scalable[0];
  const max = /maximum-scale\s*=\s*([\d.]+)/i.exec(content);
  return max !== null && Number(max[1]) < 2 ? max[0] : undefined;
}

/** The delay in seconds of a refresh `meta` that leaves people too little time; undefined when it is fine. */
export function refreshDelay(content: string): number | undefined {
  const seconds = Number.parseFloat(content);
  return seconds > 0 && seconds < 72000 ? seconds : undefined;
}

/** Roles ARIA has withdrawn, and what to use instead. */
export const DEPRECATED_ROLES: Readonly<Record<string, string>> = { directory: "list" };

/** The id a link in the page points at: `#content`; undefined for `#top`, a route (`#/guide`, `#!guide`) and any other address. */
export function targetInPage(href: string): string | undefined {
  const id = /^#([^/!].*)$/.exec(href.trim())?.[1];
  if (id === undefined || id.toLowerCase() === "top" || id.startsWith(":~:")) return undefined;
  try {
    return decodeURIComponent(id);
  } catch {
    return id;
  }
}

/** Whether a CSS `outline`, or its style or width, draws nothing. */
export const drawsNoOutline = (outline: string): boolean => /(?:^|\s)(?:none|0(?:px)?)(?:\s|$)/.test(outline.trim());

/** Whether a `track` gives captions; without a `kind` it is subtitles. */
export const isCaptions = (kind: string | undefined): boolean => ["captions", "subtitles"].includes((kind ?? "subtitles").toLowerCase());

/** Whether an `autocomplete` value is one browsers know: `email`, `shipping postal-code`. */
export function validAutofill(autocomplete: string): boolean {
  const value = autocomplete.trim().toLowerCase();
  if (value === "on" || value === "off" || value === "") return true;
  const tokens = value.split(/\s+/);
  if (tokens[tokens.length - 1] === "webauthn") tokens.pop();
  const field = tokens.pop();
  return field !== undefined && AUTOFILL.has(field) && tokens.every((t) => t.startsWith("section-") || AUTOFILL_PREFIX.has(t));
}

/** Ranges ARIA gives a role when the element doesn't. */
const RANGES: Readonly<Record<string, readonly [number, number]>> = { slider: [0, 100], scrollbar: [0, 100], progressbar: [0, 100], meter: [0, 100] };

/** What is wrong with an element's `aria-valuenow`, for a message; undefined when nothing is. */
export function outOfRange(read: (name: string) => string | undefined, role: string): string | undefined {
  const number = (name: string): number | undefined => { const t = read(name)?.trim(); return t === undefined || t === "" || Number.isNaN(Number(t)) ? undefined : Number(t); };
  const [now, min = RANGES[role]?.[0], max = RANGES[role]?.[1]] = [number("aria-valuenow"), number("aria-valuemin"), number("aria-valuemax")];
  if (min !== undefined && max !== undefined && min > max) return `a range from ${min} to ${max}, which has nothing in it: ariaValueMin must be the smaller one`;
  if (now === undefined) return undefined;
  if (max !== undefined && now > max) return `ariaValueNow ${now}, which is more than its maximum, ${max}. Set ariaValueMax, or scale the value`;
  if (min !== undefined && now < min) return `ariaValueNow ${now}, which is less than its minimum, ${min}. Set ariaValueMin, or scale the value`;
  return undefined;
}

/** What is wrong with a `role`, to follow "has": none of its words is a role. */
export function unknownRole(role: string): string | undefined {
  const names = role.trim().toLowerCase().split(/\s+/);
  if (names[0] === "" || names.some((r) => ROLES.has(r) || r.startsWith("doc-") || r.startsWith("graphics-"))) return undefined;
  return `role="${role.trim()}", which isn't a WAI-ARIA role. Use a real role (button, dialog, tab, ...) or, better, the native element.`;
}

/** What is wrong with an `aria-*` attribute, to follow "has": it doesn't exist, or its value isn't allowed. */
export function wrongAria(name: string, value: string): string | undefined {
  if (!name.startsWith("aria-")) return undefined;
  const allowed = ARIA_ATTRS[name];
  if (allowed === undefined) return `${name}, which isn't an ARIA attribute. Check the spelling (aria-labelledby, aria-describedby, ...).`;
  const v = value.trim();
  if (v === "") return undefined;
  if (typeof allowed !== "string") {
    const tokens = name === "aria-relevant" ? v.split(/\s+/) : [v.toLowerCase()];
    return tokens.every((t) => allowed.includes(t)) ? undefined : `${name}="${v}". Allowed values: ${allowed.join(", ")}.`;
  }
  if (allowed === INT && !/^-?\d+$/.test(v)) return `${name}="${v}", which must be a whole number.`;
  return allowed === NUM && Number.isNaN(Number(v)) ? `${name}="${v}", which must be a number.` : undefined;
}
