/**
 * What `fia-analyzer` knows about DOM events: which ones bubble, which ones Fia
 * delegates to one listener on `document`, and which elements they start on.
 * From the HTML, UI Events and Pointer Events specifications.
 */

/** The events Fia handles with one listener on `document`; events.test.ts holds this to `events.ts`. */
export const DELEGATED: ReadonlySet<string> = new Set([
  "click", "dblclick", "input", "change", "keydown", "keyup", "keypress",
  "mousedown", "mouseup", "mouseover", "mouseout", "mousemove",
  "touchstart", "touchend", "touchmove", "focusin", "focusout", "submit",
]);

/**
 * Where an event starts: `focus` on what has focus, `field` on a form field
 * people type or choose in, the rest on the elements named. Events not listed
 * here can start on any element, or aren't known: nothing is concluded.
 */
export type Origin = "focus" | "field" | "text" | "form" | "media" | "resource" | "toggle" | "dialog" | "control";

const ORIGINS: Readonly<Record<Origin, readonly string[]>> = {
  focus: ["focus", "blur", "focusin", "focusout", "keydown", "keyup", "keypress"],
  field: ["input", "beforeinput", "change"],
  text: ["select"],
  form: ["submit", "reset", "formdata"],
  media: [
    "play", "playing", "pause", "ended", "timeupdate", "volumechange", "seeking", "seeked", "ratechange", "durationchange",
    "loadedmetadata", "loadeddata", "loadstart", "canplay", "canplaythrough", "waiting", "stalled", "suspend", "emptied", "abort",
  ],
  resource: ["load", "error"],
  toggle: ["toggle", "beforetoggle"],
  dialog: ["close"],
  control: ["invalid"],
};

const ORIGIN_OF: ReadonlyMap<string, Origin> = new Map(
  (Object.keys(ORIGINS) as Origin[]).flatMap((origin) => ORIGINS[origin].map((type) => [type, origin] as const)),
);

/** Where an event starts, when only some elements can start it. */
export function originOf(type: string): Origin | undefined { return ORIGIN_OF.get(type); }

const NO_BUBBLE: ReadonlySet<string> = new Set([
  "focus", "blur", "formdata", "toggle", "beforetoggle", "close", "invalid", "load", "error", "scroll", "scrollend",
  "mouseenter", "mouseleave", "pointerenter", "pointerleave", ...ORIGINS.media,
]);

/** Whether an event reaches the elements around the one it starts on. */
export function bubbles(type: string): boolean { return !NO_BUBBLE.has(type); }

/** The event to use instead of one that doesn't bubble. */
export const BUBBLING_TWIN: Readonly<Record<string, string>> = { focus: "focusin", blur: "focusout" };

/** What pressing something with a mouse or finger fires. */
export const PRESS: ReadonlySet<string> = new Set(["click", "mousedown", "mouseup", "pointerdown", "pointerup", "touchstart", "touchend"]);

/** Events a click or a tap makes, or that a control reacts to: a button that hears one does something. */
export const ACTIVATION: ReadonlySet<string> = new Set([
  "click", "dblclick", "auxclick", "contextmenu", "mousedown", "mouseup", "pointerdown", "pointerup",
  "touchstart", "touchend", "keydown", "keyup", "keypress", "focus", "focusin", "dragstart", "command",
]);
