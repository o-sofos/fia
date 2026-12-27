/**
 * Type tests: each element function takes its own props, events and values,
 * and nothing else. Checked by `bun run test:types`; `completions.test.ts` in
 * vscode-fia/ checks what an editor offers.
 */
import { expect, test } from "bun:test";
import { $, Mut } from "../reactivity/reactivity";
import {
  a, area, bdo, body, br, button, dialog, div, form, h1, head, hr, html, iframe, img, input, label, li, link, meta, ol, p, script, select, source, style, template,
  textarea, track, video, type ElementProps,
} from "./elements";

const typeOnly = (): void => {
  // --- Props of the page's own elements ---------------------------------------
  html({ lang: "en", class: "dark", style: { color: "red" } });
  // @ts-expect-error - the page isn't dragged
  html({ lang: "en", draggable: true });
  // @ts-expect-error - nor does it have text of its own
  html({ lang: "en", textContent: "x" });
  // @ts-expect-error - nothing in <head> is clicked
  head({ onclick: () => {} });
  // @ts-expect-error - nor focused
  meta({ name: "description", content: "x", tabIndex: 0 });
  // @ts-expect-error - only script, style and link take a nonce
  div({ nonce: "x" });
  style({ nonce: "x", textContent: "" });
  body({ onscroll: () => {} });

  // --- Props of one element, on another ------------------------------------------
  // @ts-expect-error - a div links nowhere
  div({ href: "/" });
  // @ts-expect-error - a paragraph has no value
  p({ value: 1 });
  // @ts-expect-error - misspelled
  button({ textContent: "Save", tpye: "submit" });
  // @ts-expect-error - a line has no text
  hr({ textContent: "x" });
  // @ts-expect-error - a break has nothing but global props
  br({ textContent: "x" });
  li({ value: 3 });
  ol({ start: 3, reversed: true });
  label({ htmlFor: "name", textContent: "Name" });
  bdo({ dir: "rtl", textContent: "x" });
  // @ts-expect-error - bdo exists to set a direction, so not "auto"
  bdo({ dir: "auto", textContent: "x" });
  dialog({ closedby: "any" });
  // @ts-expect-error - a dialog isn't a stop for the Tab key
  dialog({ tabIndex: 0 });

  // --- Events the element gets ---------------------------------------------------
  // `submit` and `input` bubble, so a parent hears them; `load` doesn't
  div({ onsubmit: (e) => { e.preventDefault(); }, oninput: () => {} });
  // @ts-expect-error - nothing loads in a div
  div({ onload: () => {} });
  img({ src: "/x.png", alt: "", onload: () => {}, onerror: () => {} });
  video({ src: "/x.mp4", ontimeupdate: () => {} });
  // @ts-expect-error - a button plays nothing
  button({ textContent: "x", ontimeupdate: () => {} });
  iframe({ src: "/", title: "Map", onload: () => {} });
  // @ts-expect-error - a frame never says it failed
  iframe({ src: "/", title: "Map", onerror: () => {} });
  dialog({ oncancel: () => {}, onclose: () => {} });

  // --- The kind of element decides its props ----------------------------------------
  input({ type: "text", maxLength: 3, placeholder: "x" });
  input({ maxLength: 3 }); // text, when nothing says otherwise
  input({ type: "checkbox", checked: true, required: true });
  // @ts-expect-error - a checkbox has no text to limit
  input({ type: "checkbox", maxLength: 3 });
  // @ts-expect-error - nor a placeholder
  input({ type: "checkbox", placeholder: "x" });
  input({ type: "number", min: 0, max: 9, step: 1 });
  // @ts-expect-error - a number has no length
  input({ type: "number", maxLength: 3 });
  input({ type: "file", accept: "image/*", multiple: true });
  // @ts-expect-error - only a file is picked from files
  input({ type: "email", accept: "image/*" });
  // @ts-expect-error - nobody sees a hidden input
  input({ type: "hidden", name: "id", value: "1", placeholder: "x" });
  // @ts-expect-error - not a type
  input({ type: "chekbox" });
  button({ type: "submit", textContent: "Save", formMethod: "post" });
  // @ts-expect-error - this one submits nothing
  button({ type: "button", textContent: "Save", formMethod: "post" });
  link({ rel: "stylesheet", href: "/a.css", media: "print" });
  // @ts-expect-error - a style sheet has no sizes
  link({ rel: "stylesheet", href: "/a.css", sizes: "32x32" });
  // @ts-expect-error - a link says what it's for
  link({ href: "/a.css" });
  // @ts-expect-error - a link says what it's for
  link({});
  // @ts-expect-error - so does metadata
  meta({});
  // @ts-expect-error - only a script from a file is deferred
  script({ textContent: "", defer: true });
  source({ srcset: "/a.avif", type: "image/avif", width: 3 });
  // @ts-expect-error - sound and video have no size here
  source({ src: "/a.mp4", width: 3 });
  // @ts-expect-error - subtitles say their language
  track({ kind: "subtitles", src: "/a.vtt" });
  template({ shadowRootMode: "open", shadowRootClonable: true });
  // @ts-expect-error - without a shadow root there is nothing to clone
  template({ shadowRootClonable: true });
  form({ method: "post", enctype: "multipart/form-data" });

  // --- The kind can change: only what every kind takes ---------------------------------
  const shown = $(Mut(false));
  input({ type: $(() => (shown.value ? "text" : "password")), minLength: 8, placeholder: "Password" });
  // @ts-expect-error - neither is checked
  input({ type: $(() => (shown.value ? "text" : "password")), checked: true });
  // @ts-expect-error - a computed next to it doesn't hide a wrong prop
  input({ value: $(() => "x"), foo: 1 });

  // --- Handlers know their element and event ----------------------------------------------
  input({ type: "email", style: { color: "red" }, oninput: (e) => { const v: string = e.currentTarget.value; void v; } });
  select({ onchange: (e) => { const i: number = e.currentTarget.selectedIndex; void i; } });
  textarea({ onkeydown: (e) => { const k: string = e.key; void k; } });
  a({ href: "/", onclick: (e) => { const u: string = e.currentTarget.href; void u; } }, () => {});
  area({ href: "/n", alt: "North", shape: "rect", coords: "0,0,9,9", onclick: (e) => { void e.clientX; } });
  h1({ textContent: "x", "data-id": 3 });

  // --- A component passes props on -----------------------------------------------------------
  const Card = (props: ElementProps<"div">): void => { div(props); div({ ...props, class: "card" }, () => {}); };
  const Action = (props: ElementProps<"button">): void => { button(props); };
  interface CardProps extends ElementProps<"div"> { heading: string }
  const Titled = ({ heading, ...rest }: CardProps): void => { div(rest, () => { h1(heading); }); };
  const Check = (props: Pick<ElementProps<"input">, "class" | "id" | "disabled">): void => { input({ type: "checkbox", checked: true, ...props }); };
  void [Card, Action, Titled, Check];
};

test("precise.types.test.ts is checked by the compiler", () => {
  expect(typeof typeOnly).toBe("function");
});
