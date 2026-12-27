/**
 * Type tests for ARIA props. Checked by `bun run test:types`.
 */
import { expect, test } from "bun:test";
import { a, area, audio, button, div, html, iframe, img, input, span, video } from "../elements/elements";
import { $, Mut } from "../reactivity/reactivity";

// --- Kebab-case and camelCase both work, typed from the same maps -----------
div({ role: "heading", "aria-label": "Close", "aria-live": "polite", "aria-level": 2 });
div({ role: "heading", ariaLabel: "Close", ariaLive: "polite", ariaLevel: 2 });
// @ts-expect-error - not an aria-live value
div({ "aria-live": "loud" });
// @ts-expect-error - not an aria-live value
div({ ariaLive: "loud" });
// @ts-expect-error - misspelled ARIA attribute
div({ "aria-lable": "Close" });

// --- Booleans where the attribute takes "true"/"false" ----------------------
button({ "aria-pressed": true, ariaExpanded: false });
button({ role: "checkbox", "aria-checked": "mixed" });
// @ts-expect-error - aria-live is not boolean
div({ "aria-live": true });
// @ts-expect-error - aria-level is a number
div({ role: "heading", ariaLevel: true });

// --- Signals, including widened Mut() booleans -------------------------------
const open = $(Mut(false));
button({ "aria-expanded": open, ariaControls: "menu" });
button({ ariaExpanded: $(() => (open.value ? "true" : "false")) });

// --- ARIA 1.2 additions -------------------------------------------------------
span({ ariaDescription: "extra" });
button({ "aria-braillelabel": "x" });
span({ role: "gridcell", ariaRowIndexText: "Row 1" });
div({ "aria-relevant": "additions text" });
div({ "aria-relevant": "text removals additions" });
// @ts-expect-error - repeated aria-relevant token
div({ "aria-relevant": "text text" });

// --- Only the ARIA props the element takes, with the role it has -----------------
// @ts-expect-error - a div with no role has no name to give (W236)
div({ "aria-label": "Close" });
// @ts-expect-error - nor a level
div({ ariaLevel: 2 });
// @ts-expect-error - a button isn't checked: that's a checkbox or a switch
button({ "aria-checked": true });
// @ts-expect-error - a tab is selected, not checked
div({ role: "tab", ariaChecked: true });
div({ role: "tab", ariaSelected: true, ariaControls: "panel" });
// @ts-expect-error - `checked` says it already
input({ type: "checkbox", ariaChecked: true });
// @ts-expect-error - a page has no ARIA at all
html({ lang: "en", ariaLabel: "Page" });
// @ts-expect-error - only the roles a button may have
button({ role: "heading", ariaLevel: 2 });
div({ role: "note" });
a({ href: "/", role: "button" });
// @ts-expect-error - a link can't be a note
a({ href: "/", role: "note" });
a({ role: "note" }); // links nowhere
input({ type: "checkbox", role: "switch" });
// @ts-expect-error - a date can't be a switch
input({ type: "date", role: "switch" });
img({ src: "/x.png", alt: "", ariaHidden: true });
{
  const role = $(Mut("tab" as "tab" | "option"));
  div({ role, ariaSelected: true });
  // @ts-expect-error - neither is pressed
  div({ role, ariaPressed: true });
}

// --- Discriminated elements still accept ARIA --------------------------------
input({ type: "checkbox", "aria-describedby": "hint" });

// --- Roles: abstract roles are rejected ----------------------------------------
div({ role: "region", "aria-label": "Filters" });
// @ts-expect-error - abstract roles are not for authors
div({ role: "widget" });
// @ts-expect-error - "text" is not an ARIA role
span({ role: "text" });
div({ role: "paragraph" }); // ARIA 1.2 structural role

// --- Roles: required states and properties ------------------------------------
div({ role: "checkbox", "aria-checked": false, tabIndex: 0 });
div({ role: "checkbox", ariaChecked: "mixed" }); // camelCase satisfies it too
// @ts-expect-error - checkbox requires aria-checked
div({ role: "checkbox" });
// @ts-expect-error - slider requires aria-valuenow
div({ role: "slider", "aria-label": "Volume" });
div({ role: "slider", "aria-label": "Volume", ariaValueNow: 50 });
// @ts-expect-error - combobox requires aria-controls (has aria-expanded)
div({ role: "combobox", "aria-expanded": false, "aria-label": "City" });
// @ts-expect-error - heading requires aria-level
div({ role: "heading" });
div({ role: "heading", ariaLevel: 2 });
// Children callback overloads are checked too
// @ts-expect-error - switch requires aria-checked
div({ role: "switch" }, () => {});

// --- Roles: native semantics supply the attribute -------------------------------
input({ type: "checkbox", role: "switch" }); // checked state is native
input({ type: "range", role: "slider" }); // value is native, and <label for> names it

// --- Roles: author-named roles need a name ---------------------------------------
// @ts-expect-error - dialog role needs aria-label / aria-labelledby / title
div({ role: "dialog" });
div({ role: "dialog", "aria-labelledby": "dialog-title" });
div({ role: "dialog", ariaLabel: "Settings" });
div({ role: "img", title: "Chart of sales" });
// @ts-expect-error - img role needs a name
span({ role: "img" });
button("Menu", { role: "combobox", ariaExpanded: false, ariaControls: "list" }); // button is labelable via content

// --- What an element needs to be accessible ----------------------------------------
// @ts-expect-error - a frame needs a title
iframe({ src: "/map" });
// @ts-expect-error - a frame needs a title
iframe();
iframe({ src: "/map", title: "Map of our office" });
iframe({ src: "/map", ariaLabel: "Map of our office" });
// @ts-expect-error - an image button needs alt
input({ type: "image", src: "/go.png" });
input({ type: "image", src: "/go.png", alt: "Search" });
// @ts-expect-error - an image-map link needs alt
area({ href: "/north", coords: "0,0,9,9" });
area({ href: "/north", coords: "0,0,9,9", alt: "North" });
area({ coords: "0,0,9,9" }); // links nowhere
const typeOnlyPage = () => {
  // @ts-expect-error - a page needs a language
  html({}, () => {});
  // @ts-expect-error - a page needs a language
  html(() => {});
  html({ lang: "en" }, () => {});
  html({ lang: $(Mut("en")), class: "dark" });
};
void typeOnlyPage;
// @ts-expect-error - sound that starts by itself
video({ src: "/a.mp4", autoplay: true });
// @ts-expect-error - muted: false doesn't help
audio({ src: "/a.mp3", autoplay: true, muted: false });
video({ src: "/a.mp4", autoplay: true, muted: true });
video({ src: "/a.mp4", autoplay: false });
video({ src: "/a.mp4", controls: true });
// @ts-expect-error - a positive tabIndex jumps the queue
div({ tabIndex: 1 });
div({ tabIndex: 0 });
const asTab = $(Mut(false));
div({ tabIndex: $(() => (asTab.value ? 0 : -1)) });

// --- Roles: non-literal roles can't be checked ------------------------------------
const asSwitch = $(Mut(false));
div({ role: $(() => (asSwitch.value ? "switch" : "checkbox")) });

test("aria type tests compile", () => {
  expect(true).toBe(true);
});
