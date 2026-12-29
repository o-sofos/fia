/**
 * The accessibility rules of `fia-analyzer`, on the render tree.
 *
 * They are strict: an element passes when the source proves it right. One the
 * source proves wrong is a violation; one it leaves open is reported too, and
 * the message says what is missing. What the caller of a component can still
 * settle (a label around it, the text it passes) is marked
 * {@link Finding.fromCaller}, and reported where the component is used.
 */

import { LABELLED_ROLES, NAMED_ROLES, alphanumeric, poorAlt } from "../a11y/aria-data";
import { Cascade, NO_STYLES, type FileStyles } from "./cascade";
import { present, type Place } from "./event-rules";
import { FILLER, isFiller } from "./fixes";
import { Handlers, keyboard } from "./keyboard";
import { limits } from "./limits";
import { look } from "./look";
import { Names, fixed, hidden, rolesOf, type Text } from "./names";
import type { Interpreter, RenderElement, Value } from "./render-tree";
import { current } from "./selectors";
import { review } from "./review";
import { states } from "./state";
import { stateModel } from "./state-model";
import { structure } from "./structure";
import type { Finding } from "./tree-rules";

/** The rules' WCAG 2.2 success criteria, for messages. */
const WCAG = {
  W201: "1.1.1", W202: "1.1.1", W203: "4.1.2", W204: "2.4.4", W205: "3.3.2", W206: "4.1.2", W211: "2.4.6", W232: "4.1.2", W233: "2.5.3",
} as const;

const NATIVE_FIELDS = new Set(["html:input", "html:select", "html:textarea"]);
const ACTION_INPUTS = new Set(["hidden", "submit", "reset", "button", "image"]);

/** A value the source fixes, as text. */
function literal(value: Value): string | undefined {
  const v = current(value);
  return v.k === "lit" && typeof v.v === "string" ? v.v : undefined;
}

/** An element that must have a name: the rule, what to call it, and how to name it. */
interface Needs { readonly code: keyof typeof WCAG; readonly what: string; readonly fix: string }

function needs(el: RenderElement): Needs | undefined {
  const roles = rolesOf(el);
  const type = fixed(el, "type")?.toLowerCase();
  const is = (tag: string): boolean => el.tag === `html:${tag}`;
  const role = (r: string): boolean => roles.includes(r);
  if (is("input") && type === "image") return { code: "W201", what: "alt text", fix: 'Name the action: alt: "Search".' };
  if (is("area") && present(el, "href") !== false) return { code: "W201", what: "alt text", fix: "Name where it links: alt: \"North region\"." };
  if (is("iframe")) return { code: "W206", what: "a title", fix: 'Say what it holds: title: "Map of our office".' };
  if (NATIVE_FIELDS.has(el.tag)) {
    if (is("input") && type !== undefined && ACTION_INPUTS.has(type)) return type === "button" ? { code: "W203", what: "an accessible name", fix: 'Give it a value: value: "Save".' } : undefined;
    return { code: "W205", what: "a label", fix: `Wrap it in label(), point one at it (label({ htmlFor: "email" }, "Email") and id: "email"), or add ariaLabel.${el.attrs.has("placeholder") ? " A placeholder isn't a label: it disappears as soon as people type." : ""}` };
  }
  if (is("object") || is("embed")) return { code: "W201", what: "a text alternative", fix: 'Say what it holds: title: "Price list 2026 (PDF)".' };
  if (is("summary") && role("button")) return { code: "W203", what: "an accessible name", fix: 'Say what it opens: summary("Delivery times").' };
  if (role("button")) return { code: "W203", what: "an accessible name", fix: 'Give it text (button("Save", save)), or ariaLabel when it shows only an icon.' };
  if (role("link")) return { code: "W204", what: "an accessible name", fix: 'Give it text (a("/pricing", "Pricing")), or ariaLabel when it shows only an icon.' };
  if (role("heading")) return { code: "W211", what: "text", fix: "Give it text, or use a plain element if it isn't a heading." };
  if (role("img") && !is("img")) return { code: "W201", what: "an accessible name", fix: `Add ariaLabel${el.tag === "svg:svg" ? " or a svgTitle()" : ""} saying what it shows, or ariaHidden: true if it is decoration.` };
  const named = roles.find((r) => NAMED_ROLES.has(r));
  if (named !== undefined && (is("dialog") || el.attrs.has("role"))) return { code: "W232", what: "an accessible name", fix: named === "option" || named === "treeitem" || named === "tab" || named.startsWith("menuitem") ? "Give it text or ariaLabel." : "Point ariaLabelledBy at the id of its visible title, or add ariaLabel." };
  return undefined;
}

/** Check the elements of one tree. `asks`: also ask about what a person has to judge; `lang` is the language of the project's pages. */
export function accessibility(places: readonly Place[], interpreter: Interpreter, found: Finding[], styles: FileStyles = NO_STYLES, asks?: { readonly lang: string | undefined }): void {
  const names = new Names(places, interpreter);
  /** Elements whose name is reported. */
  const unnamed = new Set<RenderElement>();

  for (const place of places) {
    const { el } = place;
    filler(el);
    // Content of a <template> isn't on the page, and hidden content isn't read
    if (place.ancestors.some((a) => a.tag === "html:template") || hidden(el) === true || place.ancestors.some((a) => hidden(a) === true)) continue;
    altText(el);
    const need = needs(el);
    // What is in an object() shows when the browser can't show the file: a link to it, for example
    if (need !== undefined && !(el.tag === "html:object" && names.visible(el).some !== false)) named(el, need, names.name(el, need.code !== "W205"));
    labelInName(el);
    repeatedAlt(place);
    graphics(place);
  }
  structure(places, names, interpreter, unnamed, found);
  const handlers = new Handlers(places, interpreter);
  keyboard(places, names, interpreter, found, handlers);
  const model = stateModel(places, interpreter, handlers);
  states(names, interpreter, found, handlers, model);
  limits(places, interpreter, found, handlers, model, asks !== undefined);
  const css = new Cascade(places, styles);
  look(places, css, found, (text) => [...interpreter.files.values()].some((f) => text.test(f.source)));
  if (asks !== undefined) review(places, names, css, asks.lang, found);

  function named(el: RenderElement, need: Needs, name: Text): void {
    if (name.some === true) return;
    unnamed.add(el);
    const wcag = `(WCAG ${WCAG[need.code]})`;
    const { open } = name;
    found.push({
      code: need.code, at: el, with: undefined, unproven: name.some === undefined, fromCaller: names.fromCaller(name),
      related: open !== undefined ? [{ spot: { node: open.node, file: open.file }, says: open.says }] : [],
      message: (say) => (name.some === false || open === undefined
        ? `${say(el)} has no ${need.what.replace(/^an? /, "")}. ${need.fix} ${wcag}`
        : `Can't prove that ${say(el)} has ${need.what}: ${open.says}. ${need.fix} ${wcag}`),
    });
  }

  /** W249: words a quick fix wrote, for the author to replace. */
  function filler(el: RenderElement): void {
    for (const [attr, prop] of [["alt", "alt"], ["aria-label", "ariaLabel"], ["title", "title"], ["value", "value"], ["textcontent", "text"]] as const) {
      const text = fixed(el, attr) ?? (attr === "textcontent" && el.text !== undefined ? literal(el.text.value) : undefined);
      if (text === undefined || !isFiller(text)) continue;
      found.push({
        code: "W249", at: el, with: undefined,
        message: (say) => `The ${prop} of ${say(el)} is still ${JSON.stringify(text.trim())}, which a quick fix wrote for you to replace. People would read or hear those words. Write your own. (WCAG ${attr === "alt" ? "1.1.1" : "2.4.6"})`,
      });
      return;
    }
    const click = el.onclick ?? el.attrs.get("onclick");
    if (click?.node.getText(click.file.file).includes(FILLER.handler) === true) {
      found.push({ code: "W249", at: el, with: undefined, message: (say) => `The click handler of ${say(el)} is still the empty one a quick fix wrote, so a click does nothing. Write what it does in place of ${FILLER.handler}.` });
    }
  }

  /** W201 and W202: an image's alt text. */
  function altText(el: RenderElement): void {
    if (el.tag !== "html:img") return;
    const alt = fixed(el, "alt");
    if (alt !== undefined) {
      const poor = alt.trim() !== "" ? poorAlt(alt) : undefined;
      if (poor !== undefined) found.push({ code: "W202", at: el, with: undefined, message: (say) => `${say(el)} has alt: ${JSON.stringify(alt)}, which is ${poor}, not a description. Say what the image shows or does ("Sales doubled in 2025"), or use alt: "" if it is decoration. (WCAG 1.1.1)` });
      return;
    }
    const there = present(el, "alt");
    if (there === true || el.attrs.has("role")) return;
    const name = names.name(el);
    if (name.some === true) return;
    const p = el.attrs.get("alt");
    found.push({
      code: "W201", at: el, with: undefined, unproven: there === undefined, fromCaller: p !== undefined && interpreter.origin(p.file, p.node, el.frame).fromCaller,
      message: (say) => `${there === false ? `${say(el)} has no alt text` : `Can't prove that ${say(el)} has alt text: it may be undefined`}. Say what the image shows or does: alt: "Company logo". For decoration, use alt: "". (WCAG 1.1.1)`,
    });
  }

  /** W251: alt text that says again what the text next to it says. */
  function repeatedAlt(place: Place): void {
    const { el } = place;
    if (el.tag !== "html:img" || el.attrs.has("role")) return;
    const alt = names.name(el).forms;
    const around = place.ancestors.find((a) => a.tag === "html:figure" || rolesOf(a).some((r) => LABELLED_ROLES.has(r)));
    if (alt?.length !== 1 || around === undefined) return;
    const captions = around.tag === "html:figure" ? places.find((p) => p.el === around)!.inside.filter((p) => p.el.tag === "html:figcaption") : [];
    const text = around.tag !== "html:figure" ? names.visible(around) : captions.length === 1 ? names.visible(captions[0]!.el) : undefined;
    const plain = (s: string): string => s.replace(/\s+/g, " ").trim().toLowerCase();
    if (text?.forms?.length !== 1 || plain(alt[0]!) === "" || plain(alt[0]!) !== plain(text.forms[0]!)) return;
    const shown = alt[0]!.includes("\u0001") ? "the same text" : JSON.stringify(alt[0]!.trim());
    found.push({
      code: "W251", at: el, with: around,
      message: (say) => `The alt text of ${say(el)} is ${shown}, which ${say(around)} says next to it already, so screen readers say it twice. ${around.tag === "html:figure" ? "Describe what the image shows, or use" : "Use"} alt: "". (WCAG 1.1.1)`,
    });
  }

  /** W201: a drawing says what it shows, or is marked as decoration. */
  function graphics(place: Place): void {
    const { el } = place;
    if (el.tag !== "svg:svg" || el.attrs.has("role") || place.ancestors.some((a) => a.tag === "svg:svg")) return;
    // A control has its own name, and its content isn't read separately
    if (place.ancestors.some((a) => rolesOf(a).some((r) => r === "button" || r === "link" || r === "img" || LABELLED_ROLES.has(r)))) return;
    const name = names.name(el);
    if (name.some === true || names.visible(el).some === true) return;
    found.push({
      code: "W201", at: el, with: undefined, unproven: true, fromCaller: names.fromCaller(name),
      message: (say) => `Can't tell whether ${say(el)} is decoration. If it is, add ariaHidden: true. If it shows something, add role: "img" and ariaLabel saying what. (WCAG 1.1.1)`,
    });
  }

  /** W233: people say the text they see to press a control, so its name must contain that text. */
  function labelInName(el: RenderElement): void {
    if (!rolesOf(el).some((r) => LABELLED_ROLES.has(r)) || (!el.attrs.has("aria-label") && !el.attrs.has("aria-labelledby"))) return;
    const seen = names.visible(el);
    const name = names.name(el);
    if (name.forms === undefined || seen.forms === undefined) return;
    const spoken = name.forms.map(alphanumeric).filter((f) => f !== "");
    if (spoken.length === 0) return;
    // Symbols and single characters (×, ›, an icon glyph) aren't text labels
    const missing = seen.forms.map((f) => ({ form: f.replace(/\s+/g, " ").trim(), text: alphanumeric(f) })).filter(({ text }) => text.length >= 2 && !spoken.some((s) => s.includes(text)));
    if (missing.length === 0 || name.forms.some((f) => f.includes("\u0001"))) return;
    const said = name.forms.map((f) => f.trim()).find((f) => f !== "") ?? "";
    const shown = missing.find(({ form }) => !form.includes("\u0001"))?.form;
    if (shown === undefined) {
      const open = el.text !== undefined ? interpreter.origin(el.text.file, el.text.node, el.frame).fromCaller : false;
      found.push({
        code: "W233", at: el, with: undefined, unproven: true, fromCaller: open,
        message: (say) => `Can't prove that the accessible name of ${say(el)} contains the text it shows: the text varies, and the name is always "${said}". People who control the page by voice say what they see. Remove the ariaLabel, or put the same text in it. (WCAG 2.5.3)`,
      });
      return;
    }
    found.push({
      code: "W233", at: el, with: undefined,
      message: (say) => `${say(el)} shows "${shown}" but its accessible name is "${said}". People who control the page by voice say what they see. Remove the ariaLabel so the text names it, or start it with the visible text: ariaLabel: "${shown}, ${said}". (WCAG 2.5.3)`,
    });
  }
}
