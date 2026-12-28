/**
 * Accessibility mistakes people really make, one component each, with what
 * catches it today. `fia-analyzer` reads this file and every line above a
 * component must be true:
 *
 * - `W224`: the analyzer reports it with that code, and nothing else.
 * - `types`: it doesn't compile (the line has a `@ts-expect-error`).
 * - `gap: <area>`: nothing reports it at compile time yet. A rule that starts
 *   to must change the line, so the list of gaps stays true.
 * - `correct`: accessible code that looks like a mistake; nothing may report it.
 *
 * A new rule starts here: write the mistake, and the correct code next to it.
 * The areas are `state` (ARIA states, focus and announcements), `handlers`
 * (what handlers and timers do), `css`, `unseen` (code the analyzer doesn't
 * follow) and `review` (worth a look, but no source proves it wrong).
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import {
  $, $e, Each, Match, Mut, Show, a, audio, body, br, button, canvas, caption, details, dialog, div, embed, fieldset, figcaption, figure, form, h1, h2, head, header, html, iframe, img, input,
  label, li, main, nav, object, option, p, section, select, span, style, summary, svg, svgPath, table, tbody, td, textarea, th, thead, title, tr, track, ul, video,
} from "../mod";
import { check, type CheckProblem } from "./analyzer";

declare function save(): void;
declare function load(): void;
declare function pick(id: number | string): void;
declare function zoom(by: number): void;
declare function t(key: string): string;
const open = $(Mut(false));
const index = $(Mut(0));
const query = $(Mut(""));
const items = $({ list: ["a", "b"] as readonly string[] }, "list");

// ── 1.1 and 1.2: text alternatives and media ─────────────────────────────────

/** 1.1.1 Alt text says "image of" · gap: review */
export function AltSaysImage() { img({ src: "/t.jpg", alt: "Image of the team" }); }
/** 1.1.1 Alt text repeats the link's text · W251 */
export function AltRepeatsLink() { a({ href: "/home" }, () => { img({ src: "/h.png", alt: "Home" }); span("Home"); }); }
/** 1.1.1 Alt text repeats the caption · W251 */
export function AltRepeatsCaption() { figure(() => { img({ src: "/t.jpg", alt: "Our team in Athens" }); figcaption("Our team in Athens"); }); }
/** 1.1.1 A chart on a canvas, with no alternative · gap: review */
export function CanvasNoName() { canvas({ width: 300, height: 200 }); }
/** 1.1.1 An object with no alternative · W201 */
export function ObjectNoName() { object({ data: "/doc.pdf", type: "application/pdf" }); }
/** 1.1.1 An embed with no title · W201 */
export function EmbedNoTitle() { embed({ src: "/doc.pdf", type: "application/pdf" }); }
/** 1.1.1 An icon font's ligature is read as text · gap: review */
export function IconFont() { button({ onclick: save }, () => { span("delete_forever", { class: "material-icons" }); }); }
/** 4.1.2 A button named only by a symbol · gap: review */
export function SymbolName() { button("×", save); }
/** 4.1.2 A button named only by an emoji · gap: review */
export function EmojiName() { button("🗑", save); }
/** 2.4.4 A link with nothing but a decorative image · W204 */
export function LinkedDecoration() { a({ href: "/home" }, () => { img({ src: "/h.png", alt: "" }); }); }
/** 1.2.1 A podcast with no transcript · gap: review */
export function AudioOnly() { audio({ src: "/podcast.mp3", controls: true }); }
/** 1.2.2 A captions track that doesn't say its language · gap: review */
export function TrackNoLanguage() { video({ src: "/a.mp4", controls: true }, () => { track({ kind: "captions", src: "/a.vtt" }); }); }
/** 1.2.2 A talk that starts muted, with controls to unmute it · gap: review */
export function MutedTalk() { video({ src: "/talk.mp4", controls: true, muted: true }); }

// ── 1.3: structure ───────────────────────────────────────────────────────────

/** 1.3.1 A big bold paragraph as a heading · gap: review */
export function FakeHeading() { p("Pricing", { style: { fontWeight: "bold", fontSize: "28px" } }); p("From 5 euros a month."); }
/** 1.3.1 Paragraphs with bullets as a list · gap: review */
export function FakeList() { p("• Fast"); p("• Small"); p("• Typed"); }
/** 1.3.1 Radio buttons with nothing that says what they choose · gap: review */
export function RadiosNoGroup() { for (const plan of ["Basic", "Pro"]) label(() => { input({ type: "radio", name: "plan", value: plan }); span(plan); }); }
/** 1.3.1 A fieldset with no legend · gap: review */
export function FieldsetNoLegend() { fieldset(() => { for (const plan of ["Basic", "Pro"]) label(() => { input({ type: "radio", name: "plan", value: plan }); span(plan); }); }); }
/** 1.3.1 A header cell with nothing in it · W213 */
export function EmptyHeaderCell() { table(() => { thead(() => { tr(() => { th("", { scope: "col" }); th("Price", { scope: "col" }); }); }); tbody(() => { tr(() => { td("A"); td("5"); }); }); }); }
/** 1.3.1 A cell whose headers point at nothing · W217 */
export function LostHeaders() { table(() => { tbody(() => { tr(() => { th("Price", { id: "price", scope: "col" }); }); tr(() => { td("5", { headers: "cost" }); }); }); }); }
/** 1.3.1 The table's title is a cell · W213 */
export function TitleRow() { table(() => { tbody(() => { tr(() => { td("Prices 2026", { colSpan: 2 }); }); tr(() => { th("Name"); th("Price"); }); tr(() => { td("A"); td("5"); }); }); }); }
/** 3.3.2 Two labels for one field · gap: review */
export function TwoLabels() { label("Email", { htmlFor: "two" }); label("Your address", { htmlFor: "two" }); input({ id: "two", type: "email", autocomplete: "email" }); }
/** 2.5.3 A field's ariaLabel differs from the label people see · gap: review */
export function LabelOverruled() { label("Email", { htmlFor: "over" }); input({ id: "over", type: "email", autocomplete: "email", ariaLabel: "Contact" }); }
/** 1.3.1 Paragraphs made with br() · gap: review */
export function BreaksAsParagraphs() { p(() => { span("One"); br(); br(); span("Two"); }); }
/** 1.3.2 The order people see isn't the order Tab goes in · W273 */
export function ReversedRow() { div({ style: { display: "flex", flexDirection: "row-reverse" } }, () => { button("Next", save); button("Back", load); }); }
/** 1.3.3 Instructions by color and place · gap: review */
export function ByPlace() { p("Click the green button on the right to continue."); }
/** 1.3.5 An email field that doesn't say so · gap: review */
export function NoAutocomplete() { label("Email", { htmlFor: "auto" }); input({ id: "auto", type: "email", name: "email" }); }

// ── 1.4: seeing ──────────────────────────────────────────────────────────────

/** 1.4.3 Low contrast in one style · W224 */
export function LowContrast() { p("Hello", { style: { color: "#aaa", backgroundColor: "#fff" } }); }
/** 1.4.3 3.5:1 at 14px · W224 */
export function LowForItsSize() { p("Hello", { style: { color: "#888", backgroundColor: "#fff", fontSize: "14px" } }); }
/** 1.4.3 The background is the parent's · W224 */
export function LowOnParent() { div({ style: { backgroundColor: "#fff" } }, () => { p("Hello", { style: { color: "#bbb" } }); }); }
/** 1.4.3 Low contrast in one state · W224 */
export function LowAtTimes() { p("Hello", { style: { backgroundColor: "#fff", color: $(() => (open.value ? "#ccc" : "#111")) } }); }
/** 1.4.3 Low contrast in a stylesheet · W224 */
export function LowInStylesheet() { style(".note { color: #bbb; background-color: #fff; }"); p("Hello", { class: "note" }); }
/** 1.4.3 A faint placeholder · W224 */
export function FaintPlaceholder() { style("input::placeholder { color: #ddd; }"); label("Search", { htmlFor: "ph" }); input({ id: "ph", type: "search", placeholder: "Try shoes" }); }
/** 1.4.11 A field's border can't be seen · W267 */
export function FaintBorder() { label("Search", { htmlFor: "fb" }); input({ id: "fb", type: "search", style: { border: "1px solid #eee", backgroundColor: "#fff" } }); }
/** 1.4.1 Only its color says it is a link · W268 */
export function LinkByColor() { p({ style: { color: "#333" } }, () => { span("Read the "); a("/terms", "terms", { style: { textDecoration: "none", color: "#1a5fb4" } }); span(" first."); }); }
/** 1.4.1 A link with no underline, whose color is far from the text's · correct */
export function LinkFarFromText() { p({ style: { color: "#000" } }, () => { span("Read the "); a("/terms", "terms", { style: { textDecoration: "none", color: "#1a5fb4" } }); span(" first."); }); }
/** 1.4.4 Text sized by the window, which zoom doesn't change · W269 */
export function ViewportText() { p("Hello", { style: { fontSize: "2vw" } }); }
/** 1.4.10 Wider than a small screen · W270 */
export function FixedWidth() { div({ style: { width: "1200px" } }, () => { p("Wide text"); }); }
/** 1.4.12 Text that is cut off when it grows · W271 */
export function CutOff() { p("A long paragraph that wraps when people raise the text spacing or size.", { style: { height: "20px", overflow: "hidden" } }); }
/** 1.4.13 A tooltip Escape doesn't close · W265 */
export function StuckTooltip() {
  button("Info", { ariaDescribedBy: "tip", onmouseenter: () => { open.value = true; }, onmouseleave: () => { open.value = false; }, onfocus: () => { open.value = true; }, onblur: () => { open.value = false; }, onclick: save });
  div({ id: "tip", role: "tooltip", hidden: $(() => !open.value), textContent: "Prices include VAT" });
}
/** 2.1.1 A menu only :hover shows · W266 */
export function HoverMenu() { style(".sub { display: none } .item:hover .sub { display: block }"); div({ class: "item" }, () => { span("Products"); div({ class: "sub" }, () => { a("/a", "Shoes"); }); }); }

// ── 2.1 to 2.3: keyboard and time ────────────────────────────────────────────

/** 2.1.1 A div as a button · W219 */
export function ClickableDiv() { div({ onclick: save, textContent: "Save" }); }
/** 2.1.1 A box only a pointer can scroll · W252 */
export function ScrollBox() { div({ style: { overflow: "auto", height: "100px" } }, () => { for (let i = 0; i < 40; i++) p("Line"); }); }
/** 2.1.2 Tab never leaves the field · W259 */
export function TabTrap() { textarea({ ariaLabel: "Code", onkeydown: (e) => { if (e.key === "Tab") { e.preventDefault(); query.value += "  "; } } }); }
/** 2.4.3 Tab stops at plain text · gap: review */
export function StopAtText() { p("Just text", { tabIndex: 0 }); }
/** 2.1.4 An access key · types */
export function AccessKey() {
  // @ts-expect-error - access keys clash with those of browsers and screen readers
  button("Save", { accessKey: "s", onclick: save });
}
/** 2.2.1 An Undo that is gone after five seconds · W260 */
export function UndoToast() { button("Delete", () => { save(); open.value = true; setTimeout(() => { open.value = false; }, 5000); }); div({ role: "status" }, () => { Show(open, () => { p("Deleted"); button("Undo", save); }); }); }
/** 2.2.1 A message that is gone after three seconds · gap: review */
export function ShortMessage() { div({ role: "status" }, () => { Show(open, () => { p("Saved"); setTimeout(() => { open.value = false; }, 3000); }); }); }
/** 2.2.1 A timer that leaves the page · W260 */
export function TimedRedirect() { setTimeout(() => { location.href = "/logged-out"; }, 60000); p("Hi"); }
/** 2.2.2 A carousel nobody can pause · W261 */
export function Carousel() { setInterval(() => { index.value = index.value + 1; }, 4000); p($(() => `Slide ${index.value}`)); }
/** 2.2.2 A video in a loop, with no controls · W261 */
export function LoopingVideo() { video({ src: "/bg.mp4", autoplay: true, muted: true, loop: true }); }
/** 2.2.2 An animation that never ends · W261 */
export function EndlessAnimation() { style("@keyframes spin { to { rotate: 360deg } } .x { animation: spin 1s linear infinite }"); p("Moving text", { class: "x" }); }
/** 2.3.1 Ten flashes a second · W272 */
export function Flashes() { style("@keyframes f { 50% { background: #fff } } .x { color: #fff; background: #000; animation: f .1s infinite }"); p("Sale", { class: "x" }); }

// ── 2.4 and 2.5: finding the way, and pointing ───────────────────────────────

/** 2.4.1 A skip link to nothing · W242 */
export function SkipToNothing() { html({ lang: "en" }, () => { head(() => { title("Shop"); }); body(() => { a("#content", "Skip to content"); main(() => { h1("Shop"); }); }); }); }
/** 2.4.2 A title every page could have · gap: review */
export function VagueTitle() { html({ lang: "en" }, () => { head(() => { title("Home"); }); body(() => { main(() => { h1("Shop"); }); }); }); }
/** 2.4.3 A pressed button takes itself away, and focus with it · W255 */
export function LostFocus() { Show(() => !open.value, { then: () => { button("Edit", () => { open.value = true; }); }, else: () => { p("Editing"); } }); }
/** 2.4.3 A dialog that never takes focus, and Escape doesn't close · W256 */
export function HomemadeDialog() { button("Open", () => { open.value = true; }); Show(open, () => { div({ role: "dialog", ariaModal: "true", ariaLabel: "Confirm" }, () => { p("Sure?"); button("Yes", () => { open.value = false; }); }); }); }
/** 2.4.3 A dialog opened with its attribute, so it isn't modal · W256 */
export function DialogByAttribute() { button("Open", () => { open.value = true; }); dialog({ open, ariaLabel: "Confirm" }, () => { p("Sure?"); button("Yes", () => { open.value = false; }); }); }
/** 2.4.3 Another view, and nothing says so · gap: state */
export function SilentRoute() { nav(() => { button("Home", () => { index.value = 0; }); button("About", () => { index.value = 1; }); }); Match(() => index.value, { 0: () => { h1("Home"); }, _: () => { h1("About"); } }); }
/** 2.4.4 A link that says "click here" · gap: review */
export function ClickHere() { p(() => { span("For prices "); a("/pricing", "click here"); }); }
/** 2.4.4 Two links with one name and two places · gap: review */
export function ReadMoreTwice() { a("/one", "Read more"); a("/two", "Read more"); }
/** 2.4.6 A button per row, all with the same name · gap: review */
export function DeleteEverywhere() { ul(() => { Each(() => items.list, (item) => { li(() => { span(item); button("Delete", () => pick(item)); }); }); }); }
/** 2.4.6 A label that says nothing · gap: review */
export function VagueLabel() { label("Label", { htmlFor: "vague" }); input({ id: "vague", type: "text" }); }
/** 2.4.7 The outline is removed in the style prop · W222 */
export function InlineOutline() { button("Save", { style: { outline: "none" }, onclick: save }); }
/** 2.4.7 The outline is removed for every element in focus · W222 */
export function NoFocusAnywhere() { style("*:focus { outline: none }"); button("Save", save); }
/** 2.4.7 The outline is removed, focus or not · W222 */
export function NoOutlineRule() { style("button { outline: none }"); button("Save", save); }
/** 2.4.11 A bar over what has focus · W274 */
export function CoveredFocus() { header({ style: { position: "fixed", top: 0, height: "80px" } }, () => { p("Shop"); }); a("/a", "Shoes"); }
/** 2.5.1 Only a pinch zooms · W262 */
export function PinchOnly() { div({ role: "img", ariaLabel: "Map", ontouchmove: (e) => { if (e.touches.length === 2) zoom(e.touches[0]!.clientX); } }); }
/** 2.5.8 A target of 16 pixels · W275 */
export function SmallTarget() { button({ ariaLabel: "Close", style: { width: "16px", height: "16px", padding: 0 }, onclick: save }, () => { svg({ ariaHidden: true }); }); }

// ── 3: understanding ─────────────────────────────────────────────────────────

/** 3.1.2 Greek on an English page · gap: review */
export function OtherLanguage() { html({ lang: "en" }, () => { head(() => { title("Shop"); }); body(() => { main(() => { h1("Shop"); p("Καλώς ήρθατε στο κατάστημά μας"); }); }); }); }
/** 3.2.1 Focus leaves the page · W263 */
export function FocusLeaves() { label("City", { htmlFor: "leave" }); input({ id: "leave", type: "text", onfocus: () => { location.href = "/pick"; } }); }
/** 3.2.2 A choice leaves the page · W263 */
export function ChoiceLeaves() { label("Country", { htmlFor: "go" }); select({ id: "go", onchange: (e) => { location.href = `/${e.currentTarget.value}`; } }, () => { option("Greece", { value: "gr" }); option("France", { value: "fr" }); }); }
/** 3.2.2 A tick sends the form · W263 */
export function TickSends() { form({ action: "/agree", method: "post" }, () => { label(() => { input({ type: "checkbox", name: "agree", onchange: (e) => { e.currentTarget.form?.requestSubmit(); } }); span("I agree"); }); }); }
/** 3.2.2 A tick saves, and the page stays · correct */
export function TickSaves() { form({ onsubmit: (e) => { e.preventDefault(); save(); } }, () => { label(() => { input({ type: "checkbox", onchange: (e) => { e.currentTarget.form?.requestSubmit(); } }); span("I agree"); }); }); }
/** 3.3.1 An error its field doesn't point at · W257 */
export function LooseError() { label("Email", { htmlFor: "loose" }); input({ id: "loose", type: "email", autocomplete: "email", ariaInvalid: open }); Show(open, () => { p("Enter a valid email", { role: "alert" }); }); }
/** 3.3.1 An error, and a field that never says it is wrong · W257 */
export function NeverInvalid() { label("Email", { htmlFor: "never" }); input({ id: "never", type: "email", autocomplete: "email", ariaDescribedBy: "never-err" }); p($(() => (open.value ? "Enter a valid email" : "")), { id: "never-err", role: "alert" }); }
/** 3.3.2 A star says it is required, the field doesn't · gap: review */
export function StarOnly() { label("Name *", { htmlFor: "star" }); input({ id: "star", type: "text", autocomplete: "name" }); }
/** 3.3.8 A password can't be pasted · W264 */
export function NoPaste() { label("Password", { htmlFor: "paste" }); input({ id: "paste", type: "password", autocomplete: "current-password", onpaste: (e) => { e.preventDefault(); } }); }
/** 3.3.8 A password that password managers leave alone · W264 */
export function NoPasswordManager() { label("Password", { htmlFor: "manager" }); input({ id: "manager", type: "password", autocomplete: "off" }); }

// ── 4.1: what assistive technology is told ───────────────────────────────────

/** 4.1.2 A button opens a panel and doesn't say so · W253 */
export function NoExpanded() { button("Filters", () => { open.value = !open.value; }); Show(open, () => { p("Filter panel"); }); }
/** 4.1.2 ariaExpanded never changes · W253 */
export function ExpandedNeverChanges() { button("Filters", { ariaExpanded: "false", onclick: () => { open.value = !open.value; } }); Show(open, () => { p("Filter panel"); }); }
/** 4.1.2 ariaExpanded the wrong way round · W253 */
export function ExpandedInverted() { button("Filters", { ariaExpanded: $(() => !open.value), onclick: () => { open.value = !open.value; } }); Show(open, () => { p("Filter panel"); }); }
/** 4.1.2 Only a class says it is on · W253 */
export function PressedByClass() { button("Bold", { class: $(() => (open.value ? "on" : "")), onclick: () => { open.value = !open.value; } }); }
/** 4.1.2 A switch that is always off · W253 */
export function SwitchNeverChanges() { button("Dark mode", { role: "switch", ariaChecked: "false", onclick: () => { open.value = !open.value; } }); }
/** 4.1.2 ariaDisabled, and it still acts · W254 */
export function DisabledStillActs() { button("Pay", { ariaDisabled: "true", onclick: save }); }
/** 4.1.2 A native attribute and ARIA disagree · W254 */
export function RequiredOrNot() { label("Name", { htmlFor: "req" }); input({ id: "req", type: "text", autocomplete: "name", required: true, ariaRequired: "false" }); }
/** 4.1.2 A value past its maximum · W215 */
export function PastItsMaximum() { div({ role: "progressbar", ariaLabel: "Upload", ariaValueNow: 150, ariaValueMin: 0, ariaValueMax: 100 }); }
/** 4.1.2 A role ARIA has withdrawn · W236 */
export function OldRole() { ul({ role: "directory" }, () => { li("a"); }); }
/** 4.1.2 "Nothing", with a tab stop · W236 */
export function NoneWithFocus() { ul({ role: "none", tabIndex: 0 }, () => { li("a"); }); }
/** 4.1.2 A summary with only an icon · W203 */
export function EmptySummary() { details(() => { summary(() => { svg({ ariaHidden: true }); }); p("Hidden text"); }); }
/** 4.1.2 Two frames with one title · gap: review */
export function SameFrames() { iframe({ src: "/a", title: "Map" }); iframe({ src: "/b", title: "Map" }); }
/** 4.1.3 A status added together with its text · W258 */
export function LateStatus() { Show(open, () => { p("Saved", { role: "status" }); }); }
/** 4.1.3 Results nobody announces · W258 */
export function SilentResults() { button("Search", () => { void fetch("/s").then(() => { open.value = true; }); }); Show(open, () => { p("12 results"); }); }
/** 4.1.3 An error nobody announces · W258 */
export function SilentError() { form({ onsubmit: (e) => { e.preventDefault(); open.value = true; } }, () => { label("Name", { htmlFor: "silent" }); input({ id: "silent", type: "text", autocomplete: "name" }); button("Send", { type: "submit" }); }); Show(open, () => { p("Name is required"); }); }
/** 1.1.1 Markup in a string · W201 */
export function InnerHtml() { const box = div(); box.innerHTML = "<img src=x>"; }
/** 4.1.2 A bad value set by hand · W215 */
export function SetByHand() { const go = button("Go", save); go.setAttribute("aria-expanded", "banana"); }
/** 1.1.1 An image made by hand · W201 */
export function MadeByHand() { const i = document.createElement("img"); i.src = "/x.png"; div().append(i); }
/** 4.1.2 An icon button in a string of rows · W203 */
export function RowsInString() { const list = ul(); list.innerHTML = items.list.map((name) => `<li>${name} <button><svg></svg></button></li>`).join(""); }
/** 3.3.2 A field a click adds, with no label · W205 */
export function LateField() { const host = document.querySelector(".more"); button("More", () => { host?.insertAdjacentHTML("beforeend", '<input name="phone" type="tel" autocomplete="tel">'); }); }
/** 4.1.2 A checkbox in markup that doesn't say whether it is on · W216 */
export function StatelessCheckbox() { div().innerHTML = '<div role="checkbox" tabindex="0">Send me news</div>'; }
/** 2.4.3 A positive tabindex in markup · W220 */
export function PositiveTabindex() { div().innerHTML = '<input tabindex="5" aria-label="Search" type="search">'; }
/** 1.4.2 A sound that starts by itself, in markup · W226 */
export function LoudMarkup() { div().innerHTML = '<audio src="/intro.mp3" autoplay controls></audio>'; }
/** 2.2.2 Text that scrolls by · W229 */
export function Marquee() { div().innerHTML = "<marquee>Sale ends today</marquee>"; }
/** 1.3.1 A list item outside a list, from a helper · W114 */
export function LooseItem() { const item = (name: string): string => `<li>${name}</li>`; div().innerHTML = item("Shoes"); }
/** 4.1.2 An ARIA attribute that doesn't exist, set by hand · W215 */
export function MisspelledAria() { const box = input({ type: "search", title: "Search" }); box.setAttribute("aria-labeledby", "x"); }
/** 2.1.1 A div a script makes clickable · W219 */
export function ClickableByHand() { const box = document.createElement("div"); box.textContent = "Open"; box.addEventListener("click", save); div().append(box); }

// ── Correct code ─────────────────────────────────────────────────────────────

/** A disclosure · correct */
export function Disclosure() { button("Menu", { ariaExpanded: open, ariaControls: "links", onclick: () => { open.value = !open.value; } }); ul({ id: "links", hidden: $(() => !open.value) }, () => { li(() => a("/a", "Shoes")); }); }
/** Tabs · correct */
export function Tabs() {
  const tabs = ["Plan", "Bill"] as const;
  div({
    role: "tablist", ariaLabel: "Account", onkeydown: (e) => {
      const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (by === 0) return;
      index.value = (index.value + by + 2) % 2;
      e.currentTarget.querySelectorAll<HTMLElement>("[role=tab]")[index.value]?.focus();
    },
  }, () => { tabs.forEach((name, i) => { button(name, { role: "tab", id: `tab-${i}`, ariaControls: `panel-${i}`, ariaSelected: $(() => index.value === i), tabIndex: $(() => (index.value === i ? 0 : -1)), onclick: () => { index.value = i; } }); }); });
  tabs.forEach((name, i) => { div({ role: "tabpanel", id: `panel-${i}`, ariaLabelledBy: `tab-${i}`, hidden: $(() => index.value !== i) }, () => { p(name); }); });
}
/** A combobox · correct */
export function Combobox() {
  const cities = ["Athens", "Paris", "Rome"];
  label("City", { htmlFor: "city" });
  input({
    id: "city", type: "text", role: "combobox", ariaExpanded: open, ariaControls: "cities", ariaAutoComplete: "list", ariaActiveDescendant: $(() => `city-${index.value}`),
    oninput: (e) => { query.value = e.currentTarget.value; open.value = true; },
    onkeydown: (e) => { if (e.key === "ArrowDown") index.value++; if (e.key === "ArrowUp") index.value--; if (e.key === "Enter") pick(index.value); if (e.key === "Escape") open.value = false; },
  });
  ul({ id: "cities", role: "listbox", ariaLabel: "Cities", hidden: $(() => !open.value) }, () => { cities.forEach((city, i) => { li(city, { id: `city-${i}`, role: "option", ariaSelected: $(() => index.value === i), onclick: () => pick(i) }); }); });
}
/** A native dialog · correct */
export function NativeDialog() { const sure = dialog({ ariaLabelledBy: "sure" }, () => { h2("Delete the file?", { id: "sure" }); button("Cancel", () => { sure.close(); }); }); button("Delete", () => { sure.showModal(); }); }
/** Text from translations · correct */
export function Translated() { button(t("save"), save); img({ src: "/a.png", alt: t("logo") }); h2(t("title")); }
/** A status that is there before its text · correct */
export function EarlyStatus() { div({ role: "status" }, () => { Show(open, () => { p("Saved"); }); }); button("Save", () => { open.value = true; }); }
/** A sortable column · correct */
export function Sortable() { table(() => { caption("People"); thead(() => { tr(() => { th({ scope: "col", ariaSort: $(() => (open.value ? "ascending" : "descending")) }, () => { button("Name", () => { open.value = !open.value; }); }); }); }); tbody(() => { tr(() => { td("Ana"); }); }); }); }
/** An error its field points at · correct */
export function LinkedError() { label("Email", { htmlFor: "linked" }); input({ id: "linked", type: "email", autocomplete: "email", ariaInvalid: open, ariaDescribedBy: $(() => (open.value ? "linked-err" : undefined)) }); Show(open, () => { p("Enter an email like ana@example.org", { id: "linked-err", role: "alert" }); }); }
/** An icon button · correct */
export function IconButton() { button({ ariaLabel: "Close", onclick: save }, () => { svg({ ariaHidden: true, viewBox: "0 0 10 10" }, () => { svgPath({ d: "M0 0L10 10" }); }); }); }
/** Each row's button says which row · correct */
export function NamedRows() { ul(() => { Each(() => items.list, (item) => { li(() => { span(item); button("Delete", { ariaLabel: `Delete ${item}`, onclick: () => pick(item) }); }); }); }); }
/** A field named by its title (WCAG technique H65) · correct */
export function TitleAsLabel() { input({ type: "search", title: "Search the shop" }); button("Search", save); }
/** A card on a colored section, with a class of its own · correct */
export function Card() { section({ style: { backgroundColor: "#fff" } }, () => { div({ class: "card" }, () => { p("On the card", { style: { color: "#eee" } }); }); }); }
/** A skip link that works · correct */
export function SkipLink() { html({ lang: "en" }, () => { head(() => { title("Shop"); }); body(() => { a("#content", "Skip to content"); main({ id: "content", tabIndex: -1 }, () => { h1("Shop"); }); }); }); }

/** Markup with labels, a table and an icon · correct */
export function GoodMarkup() { const id = t("city"); div().innerHTML = `<label for="${id}">City</label><input id="${id}" autocomplete="address-level2"><button aria-label="Close"><svg aria-hidden="true"></svg></button><table><tr><th scope="col">Name</th></tr><tr><td>Ana</td></tr></table>`; }
/** An image made by hand, in an if and in a loop · correct */
export function GoodByHand() { const box = div(); for (const name of items.list) { const i = document.createElement("img"); i.src = name; i.alt = name; box.append(i, " and "); } if (open.value) { const b = document.createElement("button"); b.append("Save"); b.addEventListener("click", save); box.append(b); } }
/** Rows in a string, with text and a link each · correct */
export function GoodRows() { const row = (name: string): string => `<li><a href="/${name}">${name}</a></li>`; div().innerHTML = `<ul>${items.list.map(row).join("")}</ul>`; }
/** Markup from somewhere else · correct */
export function ForeignMarkup() { const box = div(); box.innerHTML = t("terms"); }
/** Text that only looks like a tag · correct */
export function NotMarkup() { p().innerHTML = "a &lt; b, and 3 < 4"; div({ textContent: "<img src=x>" }); }

// ── The check ────────────────────────────────────────────────────────────────

void $e;
interface Case { readonly name: string; readonly what: string; readonly caught: string; readonly from: number; readonly to: number }

const source = readFileSync(import.meta.path, "utf8");
const lines = source.split("\n");
const CASES: readonly Case[] = lines.flatMap((line, i): Case[] => {
  const about = /^\/\*\* (.*) · (W\d{3}|types|gap: (?:state|handlers|css|unseen|review)|correct) \*\/$/.exec(line);
  if (about === null) return [];
  const name = /^export function (\w+)\(\)/.exec(lines[i + 1] ?? "")?.[1];
  if (name === undefined) throw new Error(`no component under line ${i + 1}: ${line}`);
  const end = lines[i + 1]!.endsWith("}") ? i + 1 : lines.indexOf("}", i + 1);
  return [{ name, what: about[1]!, caught: about[2]!, from: i + 2, to: end + 1 }];
});

let dir: string;
let api: API | undefined;
let problems: readonly CheckProblem[] = [];

async function analyze(files: Readonly<Record<string, string>>): Promise<readonly CheckProblem[]> {
  const at = mkdtempSync(join(dir, "app-"));
  writeFileSync(join(at, "tsconfig.json"), JSON.stringify({
    compilerOptions: { strict: true, target: "ES2024", module: "ESNext", moduleResolution: "bundler", lib: ["ES2024", "DOM", "DOM.Iterable"], types: [], noEmit: true, skipLibCheck: true, allowImportingTsExtensions: true, paths: { fia: [resolve(import.meta.dir, "../mod.ts")] } },
    include: ["*.ts"],
  }));
  for (const [name, text] of Object.entries(files)) writeFileSync(join(at, name), text);
  return check({ api: api!, SyntaxKind, project: join(at, "tsconfig.json") });
}

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "fia-corpus-"));
  api = new API({ cwd: dir });
  // The components only: the same lines, without the test around them
  const end = lines.findIndex((l) => l.startsWith("// ── The check"));
  const app = lines.slice(0, end).join("\n").replace(/^import .* from "(?:bun:test|node:.*|typescript.*|\.\/analyzer)";$/gm, "").replace('from "../mod"', 'from "fia"');
  problems = await analyze({ "app.ts": app });
}, 30_000);
afterAll(async () => {
  await api?.close();
  rmSync(dir, { recursive: true, force: true });
});

const codesOf = (c: Case): readonly string[] => [...new Set(problems.filter((p) => p.line >= c.from && p.line <= c.to).map((p) => p.code))];

describe("accessibility corpus: what each mistake is caught by", () => {
  test("every component has a line that says what catches it, and nothing is reported outside them", () => {
    expect(CASES.length).toBe([...source.matchAll(/^export function /gm)].length);
    expect(problems.filter((p) => !CASES.some((c) => p.line >= c.from && p.line <= c.to)).map((p) => p.message)).toEqual([]);
  });
  test("mistakes fia-analyzer reports", () => {
    const reported = CASES.filter((c) => c.caught.startsWith("W"));
    expect(reported.map((c) => `${c.name} ${codesOf(c).join(" ")}`)).toEqual(reported.map((c) => `${c.name} ${c.caught}`));
  });
  test("mistakes the types reject", () => {
    for (const c of CASES) expect({ name: c.name, expectsError: lines.slice(c.from - 1, c.to).some((l) => l.includes("@ts-expect-error")) }).toEqual({ name: c.name, expectsError: c.caught === "types" });
  });
  test("known gaps are still gaps: change the line when a rule closes one", () => {
    const closed = CASES.filter((c) => c.caught.startsWith("gap")).filter((c) => codesOf(c).length > 0);
    expect(closed.map((c) => `${c.name}: now ${codesOf(c).join(" ")}`)).toEqual([]);
  });
  test("correct code passes", () => {
    const wrong = CASES.filter((c) => c.caught === "correct").filter((c) => codesOf(c).length > 0);
    expect(wrong.map((c) => `${c.name}: ${codesOf(c).join(" ")}`)).toEqual([]);
  });
  test("W263 leaves a field alone that only changes the hash: the page stays", async () => {
    const page = (to: string): string => `import { label, option, select } from "fia";\nexport function Tabs() { label("Tab", { htmlFor: "tab" }); select({ id: "tab", onchange: (e) => { ${to} = e.currentTarget.value; } }, () => { option("One", { value: "1" }); }); }\n`;
    const [hash, href] = await Promise.all([analyze({ "app.ts": page("location.hash") }), analyze({ "app.ts": page("location.href") })]);
    expect([hash.map((p) => p.code), href.map((p) => p.code)]).toEqual([[], ["W263"]]);
  });
  test("W242 leaves #names alone in an app that reads the hash itself", async () => {
    const page = `import { a, body, h1, head, html, main, title } from "fia";\nexport function Page() { html({ lang: "en" }, () => { head(() => { title("Shop"); }); body(() => { main(() => { h1("Shop"); a("#about", "About"); }); }); }); }\n`;
    const [plain, routed] = await Promise.all([analyze({ "app.ts": page }), analyze({ "app.ts": page, "router.ts": `export const route = (): string => location.hash;\n` })]);
    expect(plain.map((p) => p.code)).toEqual(["W242"]);
    expect(routed.map((p) => p.code)).toEqual([]);
  }, 30_000);
});
