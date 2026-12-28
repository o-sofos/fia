/**
 * The codes `fia-analyzer` reports, each with what is wrong in a few words:
 * the names of the rules in SARIF, and the codes a config may set a level for.
 * The errors page explains each one.
 */

/** The code of a mistake `fia-analyzer` finds; see the errors page. */
export type CheckCode =
  | "W101" | "W102" | "W103" | "W104" | "W106" | "W109" | "W110" | "W111" | "W112" | "W113" | "W114" | "W115" | "W116" | "W117" | "W118" | "W119"
  | "W120" | "W121" | "W122" | "W123" | "W124" | "W125"
  | "W201" | "W202" | "W203" | "W204" | "W205" | "W206" | "W207" | "W208" | "W209" | "W210" | "W211" | "W213" | "W214" | "W217" | "W218" | "W219"
  | "W221" | "W222" | "W223" | "W224" | "W225" | "W227" | "W228" | "W230" | "W231" | "W232" | "W233" | "W234" | "W235" | "W236" | "W237" | "W238" | "W239"
  | "W240" | "W241" | "W242" | "W243" | "W244" | "W245" | "W246" | "W247" | "W248" | "W249" | "W250"
  | "P301" | "P302";

/** What each code is about. */
export const TITLES: Readonly<Record<CheckCode, string>> = {
  W101: "An effect that nothing disposes",
  W102: "A computed that writes a signal or a store",
  W103: "An element with no parent",
  W104: "A signal read once while rendering",
  W106: "An effect that writes what it reads",
  W109: "A Result that nobody handles",
  W110: "A throw where a Result belongs",
  W111: "A try/catch where a Result belongs",
  W112: "A button that does nothing",
  W113: "A document or head element in the wrong place",
  W114: "HTML or SVG elements nested in a way browsers rewrite",
  W115: "A handler that never runs",
  W116: "A native listener that keeps events from Fia's handlers",
  W117: "A handler that waits for events from a Portal",
  W118: "A handler that looks for something nothing matches",
  W119: "Two click handlers on one element",
  W120: "A button that also submits its form",
  W121: "A document or window listener that is never removed",
  W122: "An @fia-allow comment without a reason, or with nothing to allow",
  W123: "A class looked for as text",
  W124: "A lookup for something nothing creates",
  W125: "A DOM lookup that may give null",
  W201: "An image with no text alternative",
  W202: "Alt text that is a file name or a placeholder",
  W203: "A button with no accessible name",
  W204: "A link with no accessible name",
  W205: "A form field with no label",
  W206: "A frame with no title",
  W207: "A page with no language",
  W208: "A lang that isn't a language",
  W209: "A page with no title",
  W210: "A heading that skips a level",
  W211: "A heading with no text",
  W213: "A data table with no header cells",
  W214: "An id used twice",
  W217: "A reference to an id nothing has",
  W218: "Something focusable that is hidden from screen readers",
  W219: "Something a mouse can do and a keyboard can't",
  W221: "A widget role on an element that can't take focus",
  W222: "A focus outline removed with nothing in its place",
  W223: "An interactive element inside a button or a link",
  W224: "Text without enough contrast",
  W225: "A video with no captions",
  W227: "A page that can't be zoomed",
  W228: "A page that refreshes itself",
  W230: "An autocomplete value browsers don't know",
  W231: "A page with no main landmark",
  W232: "A dialog or widget with no accessible name",
  W233: "An accessible name that leaves out the visible text",
  W234: "A page with no level-1 heading",
  W235: "A page with more than one level-1 heading",
  W236: "A role the element can't have",
  W237: "A name on an element that can't have one",
  W238: "An ARIA attribute the role doesn't support",
  W239: "A role outside the one it belongs to",
  W240: "A role without the parts it is made of",
  W241: "A label that labels nothing",
  W242: "A link that goes nowhere",
  W243: "Two landmarks nobody can tell apart",
  W244: "Something that happens only on hover",
  W245: "Something that happens as soon as the pointer goes down",
  W246: "A one-character shortcut for the whole page",
  W247: "Something only dragging can do",
  W248: "A custom widget without its keys",
  W249: "Words a quick fix wrote, still there",
  W250: "Content outside every landmark",
  P301: "delete on a declared property",
  P302: "A signal read on every iteration of a loop",
};

/** Whether a text is one of the codes. */
export const isCode = (code: string): code is CheckCode => Object.hasOwn(TITLES, code);
