/**
 * What WAI-ARIA 1.2 and HTML say about roles, attributes and names, shared by
 * the audit of rendered DOM (`fia/a11y`) and the compile-time check
 * (`fia/check`). Data only: nothing here touches the DOM.
 */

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

export const AUTOFILL = /*#__PURE__*/ words(
  "name honorific-prefix given-name additional-name family-name honorific-suffix nickname email username new-password current-password one-time-code organization-title organization street-address address-line1 address-line2 address-line3 address-level4 address-level3 address-level2 address-level1 country country-name postal-code cc-name cc-given-name cc-additional-name cc-family-name cc-number cc-exp cc-exp-month cc-exp-year cc-csc cc-type transaction-currency transaction-amount language bday bday-day bday-month bday-year sex url photo tel tel-country-code tel-national tel-area-code tel-local tel-local-prefix tel-local-suffix tel-extension impp",
);
export const AUTOFILL_PREFIX = /*#__PURE__*/ words("shipping billing home work mobile fax pager");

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
      return "group";
    default:
      return /^h[1-6]$/.test(tag) ? "heading" : "generic";
  }
}
