# Accessibility

Fia checks accessibility at every stage: the types reject inaccessible markup as you write it, development builds audit the rendered page after every change, and tests fail when the UI breaks WCAG. The standard is **WCAG 2.2 level AA**, the level the European Accessibility Act, the ADA and Section 508 point to.

| Stage | What checks it | What it catches |
|---|---|---|
| Writing code | The types | Images without `alt`, frames without a title, pages without a language, roles and ARIA props an element can't have, invalid ARIA values, roles missing a required name or state |
| Writing code | [`fia-analyzer`](type-safety.md#names) | Buttons, links, fields, headings and dialogs that aren't sure to have a name, through your components |
| Developing | `enableDiagnostics()` from `fia/dev` | Every rule below, live in the console, after each DOM change |
| Building | [`fia build`](dev-and-build.md#fia-build) | Most rules below, on the prerendered page: the build stops |
| Testing | `expectAccessible()` from `fia/testing` | Every rule below, as a failing test |
| Anywhere | `audit()` from `fia/a11y` | Every rule below, as data |

None of it reaches production: the audit lives in its own entry point, so it adds nothing to your bundle.

## In the types

Many accessibility mistakes are compile errors in Fia.

`img` requires `alt` in every form. Say what the image shows or does, or pass `""` for a purely decorative image so screen readers skip it:

```ts
img({ src: "/team.jpg", alt: "The team at the 2025 offsite" });
img("/avatar.png", "Your profile picture");
img({ src: "/divider.svg", alt: "" }); // decorative

// @ts-expect-error - an image needs alt text
img({ src: "/team.jpg" });
```

These don't compile either:

```ts
// @ts-expect-error - a button needs content or a name
button();
// @ts-expect-error - so does a link
a("/pricing");
// @ts-expect-error - a frame needs a title
iframe({ src: "/map" });
// @ts-expect-error - a page needs a language
html({ class: "dark" });
// @ts-expect-error - a positive tabIndex breaks the focus order
button("Next", { tabIndex: 2 });
// @ts-expect-error - sound may not start by itself: add muted
video({ src: "/intro.mp4", autoplay: true });
```

Each element takes only the roles it may have and the ARIA props its role supports, with the values the spec allows. A role gets the attributes it requires: a `listbox`, `dialog` or `slider` without a name doesn't compile, nor does a `checkbox` role without `aria-checked`.

```ts
// @ts-expect-error - a plain div can't have a name: give it a role
div({ ariaLabel: "Tools" });
// @ts-expect-error - only the button that opens a panel is expanded
div({ role: "region", ariaLabel: "Filters", ariaExpanded: true });
// @ts-expect-error - a button can't be a heading
button("Details", { role: "heading", ariaLevel: 2 });
```

 See [Type safety](type-safety.md#aria).

## At compile time

Types see one call at a time. Whether a field has a label often depends on the component around it, so [`fia-analyzer`](type-safety.md#names) works out what your components render and checks it there: names and labels, roles and what belongs in them, ids and what points at them, headings, tables, landmarks, the page itself, and whether everything [a mouse can do](type-safety.md#keyboard) works from the keyboard too. It rejects what it can't prove: a button whose only text may be empty, or is there only some of the time, is an error, and the message says which value to fix. Apps made with `bun create fia` run it in `bun run check`, and the [VS Code extension](type-safety.md#fia-check-editor) shows its errors as you type.

It also checks what isn't written with Fia's functions:

- **Markup in strings**, in `innerHTML` and `insertAdjacentHTML()`: templates, `rows.map(...).join("")`, and functions of your project that return markup. A problem is reported at the tag, inside the string.
- **Elements made by hand**, with `document.createElement()`, `append()` and `setAttribute()`.
- **The `index.html` your app is mounted into.** It is found by itself, next to the entry, above it, or in `public/`, and checked with the app inside, so `main` can be in either file. `<!-- @fia-allow W231: reason -->` on the line above allows a rule there.

```ts
const list = ul();
list.innerHTML = `<li><button><svg viewBox="0 0 8 8"></svg></button></li>`; // ❌ W203: the button has no name
```

What it can't follow is markup from somewhere else, such as a Markdown renderer or a package's component. The audit covers those when they are on the page.

## While you develop

`enableDiagnostics()` from `fia/dev` audits the page after every render and DOM change, and logs each problem once, with the element, so you can reveal it in the browser's inspector:

```ts
import { enableDiagnostics } from "fia/dev";

if (location.hostname === "localhost") enableDiagnostics();
```

```text
[Fia W219] <div class="card"> ("Project Apollo") has a click handler but isn't a control, so keyboard and screen-reader users can't use it. Use button() for actions and a() for navigation: they take focus and fire click on Enter and Space by themselves. ... (WCAG 2.1.1) See https://o-sofos.github.io/fia/#/errors#w219
```

The audit is on by default. The `a11y` option takes the same options as `audit()`, or `false` to turn it off:

```ts
import { enableDiagnostics } from "fia/dev"; // @hide
enableDiagnostics({ a11y: { level: "AAA" } });           // stricter contrast
enableDiagnostics({ a11y: { disable: ["heading-order"] } });
enableDiagnostics({ a11y: false });
```

Projects made with `bun create fia` turn diagnostics on in development already.

## In tests

`expectAccessible()` from `fia/testing` fails the test with every violation, each with its fix. Check each state of a component, not only the first render:

```ts
import { expectAccessible, fire, render } from "fia/testing";
declare function test(name: string, fn: () => void): void; // @hide
declare function App(): HTMLElement; // @hide

test("the todo list is accessible", () => {
  const view = render(() => App());
  expectAccessible(view);

  fire.input(view.get("input[type=text]"), "Write tests");
  fire.submit(view.get("form"));
  expectAccessible(view); // with a todo in the list

  view.dispose();
});
```

Pass `document` instead of a render result to add the page-level rules (`<html lang>`, `<title>`, zoom, landmarks, focus styles in stylesheets).

## Running the audit yourself

`audit(root, options)` from `fia/a11y` returns the violations as data, for a custom report, a CI script, or a browser extension of your own. Each `A11yViolation` has the `code`, `rule` id, `wcag` criterion, `level`, `element` and the full `message`:

```ts
import { audit } from "fia/a11y";

for (const v of audit(document)) {
  console.warn(`${v.code} ${v.rule} (WCAG ${v.wcag})`, v.element);
}
```

`AuditOptions` has three settings:

- `level`: a `WcagLevel`, `"A"`, `"AA"` (the default) or `"AAA"`. AAA raises the contrast minimum to 7:1.
- `bestPractices`: run the rules marked as best practice below. Default `true`.
- `disable`: rule ids or codes to skip, such as `["color-contrast"]` or `["W224"]`.

`A11Y_RULES` lists every rule as an `A11yRule` with its code, id, criterion, level and title. Two helpers are exported too. `contrastRatio(foreground, background)` measures a colour pair the way WCAG does, so you can check a palette before it ships. `accessibleName(element)` returns what a screen reader announces for an element.

```ts
import { accessibleName, contrastRatio } from "fia/a11y";
import { query } from "fia";

contrastRatio("#767676", "#ffffff"); // 4.54: passes AA for body text
const close = query("dialog button");
if (close.ok) accessibleName(close.value); // "Close dialog"
```

## The rules

Each rule links to its entry on the [errors page](../errors.md#accessibility), which explains the problem and the fix. The page also lists [which of them fail the build](../errors.md#caught-by) before the page ever renders.

| Code | Rule | WCAG | What it requires |
|---|---|---|---|
| [W201](../errors.md#w201) | `img-alt` | 1.1.1 A | Images, image buttons, image-map areas, objects, embeds and `role="img"` have a text alternative; drawings have one or are hidden |
| [W202](../errors.md#w202) | `alt-text-quality` | 1.1.1 A | Alt text isn't a file name or a placeholder word |
| [W203](../errors.md#w203) | `button-name` | 4.1.2 A | Buttons and `summary` have an accessible name |
| [W204](../errors.md#w204) | `link-name` | 2.4.4 A | Links have an accessible name |
| [W205](../errors.md#w205) | `form-label` | 3.3.2 A | Form fields have a label; a placeholder isn't one |
| [W206](../errors.md#w206) | `frame-title` | 4.1.2 A | Frames have a title |
| [W207](../errors.md#w207) | `html-lang` | 3.1.1 A | The page declares a valid language |
| [W208](../errors.md#w208) | `lang-valid` | 3.1.2 AA | `lang` attributes are valid language tags |
| [W209](../errors.md#w209) | `document-title` | 2.4.2 A | The page has a title |
| [W210](../errors.md#w210) | `heading-order` | 1.3.1, best practice | Heading levels go down one at a time |
| [W211](../errors.md#w211) | `empty-heading` | 2.4.6 AA | Headings have text |
| [W212](../errors.md#w212) | `list-structure` | 1.3.1 A | Lists contain list items, and list items sit in lists |
| [W213](../errors.md#w213) | `table-headers` | 1.3.1 A | Data tables have header cells with text and a valid scope, and a `caption` for a title |
| [W214](../errors.md#w214) | `duplicate-id` | 4.1.2 A | Ids are unique |
| [W215](../errors.md#w215) | `aria-valid` | 4.1.2 A | Roles and ARIA attributes exist and have valid values |
| [W216](../errors.md#w216) | `aria-required` | 4.1.2 A | Roles have the states they require |
| [W217](../errors.md#w217) | `aria-idref` | 1.3.1 A | ARIA, `label for` and `headers` references point at existing ids |
| [W218](../errors.md#w218) | `aria-hidden-focus` | 4.1.2 A | Content hidden from screen readers can't take focus |
| [W219](../errors.md#w219) | `keyboard-click` | 2.1.1 A | Anything with a click handler is a control, or contains one |
| [W220](../errors.md#w220) | `tabindex-positive` | 2.4.3 A | No positive `tabindex` |
| [W221](../errors.md#w221) | `role-focusable` | 2.1.1 A | Elements with a widget role can take focus |
| [W222](../errors.md#w222) | `focus-visible` | 2.4.7 AA | Focus outlines aren't removed without a replacement |
| [W223](../errors.md#w223) | `nested-interactive` | 4.1.2 A | Buttons and links don't contain other controls |
| [W224](../errors.md#w224) | `color-contrast` | 1.4.3 AA (1.4.6 AAA) | Text contrasts enough with its background |
| [W225](../errors.md#w225) | `media-captions` | 1.2.2 A | Videos have captions |
| [W226](../errors.md#w226) | `media-autoplay` | 1.4.2 A | Nothing plays sound by itself |
| [W227](../errors.md#w227) | `meta-viewport` | 1.4.4 AA | The page can be zoomed |
| [W228](../errors.md#w228) | `meta-refresh` | 2.2.1 A | The page doesn't refresh or redirect on a timer |
| [W229](../errors.md#w229) | `no-blink` | 2.2.2 A | Nothing blinks or scrolls without a way to stop it |
| [W230](../errors.md#w230) | `autocomplete-valid` | 1.3.5 AA | `autocomplete` uses valid autofill tokens |
| [W231](../errors.md#w231) | `landmark-main` | 2.4.1, best practice | The page has a main landmark |
| [W232](../errors.md#w232) | `aria-name` | 4.1.2 A | Dialogs and custom widgets have an accessible name |
| [W233](../errors.md#w233) | `label-in-name` | 2.5.3 A | A control's accessible name contains its visible label |
| [W234](../errors.md#w234) | `page-has-heading-one` | 1.3.1, best practice | The page has a level-1 heading |
| [W235](../errors.md#w235) | `multiple-h1` | 1.3.1, best practice | The page has at most one level-1 heading |
| [W236](../errors.md#w236) | `aria-allowed-role` | 4.1.2, best practice | Elements have a role they may have, and one ARIA still has |
| [W237](../errors.md#w237) | `aria-name-allowed` | 4.1.2 A | Only elements that can have a name are given one |
| [W238](../errors.md#w238) | `aria-allowed-attr` | 4.1.2 A | ARIA attributes fit the element's role |
| [W239](../errors.md#w239) | `aria-required-parent` | 1.3.1 A | Roles such as `tab` and `option` are inside the role they belong to |
| [W240](../errors.md#w240) | `aria-required-children` | 1.3.1 A | Roles such as `tablist` and `menu` contain what they are made of |
| [W241](../errors.md#w241) | `label-control` | 1.3.1 A | Labels label a control |
| [W242](../errors.md#w242) | `link-href` | 4.1.2, best practice | Links go somewhere, a skip link too |
| [W243](../errors.md#w243) | `landmark-unique` | 1.3.1, best practice | Landmarks of a kind have different names |
| [W250](../errors.md#w250) | `landmark-content` | 1.3.1, best practice | Content is in a landmark |
| [W251](../errors.md#w251) | `alt-repeats-text` | 1.1.1, best practice | Alt text doesn't repeat the text next to it |
| [W252](../errors.md#w252) | `scroll-focus` | 2.1.1 A | A keyboard can scroll what scrolls |
| [W254](../errors.md#w254) | `aria-conflict` | 4.1.2 A | ARIA doesn't contradict the element |
| [W264](../errors.md#w264) | `password-manager` | 3.3.8 AA | Password managers can fill in passwords |
| [W267](../errors.md#w267) | `field-contrast` | 1.4.11 AA | People can see where a field is |
| [W268](../errors.md#w268) | `link-in-text` | 1.4.1 A | More than color tells links in text apart |
| [W273](../errors.md#w273) | `visual-order` | 2.4.3 A | Tab follows the order people see |
| [W275](../errors.md#w275) | `target-size` | 2.5.8 AA | What people press is large enough |

These depend on what a handler does, which the rendered page doesn't show. `fia-analyzer` reads it from the source:

| Code | WCAG | What it requires |
|---|---|---|
| [W244](../errors.md#w244) | 2.1.1 A | What hovering does, focus or a press does too |
| [W245](../errors.md#w245) | 2.5.2 A | Actions wait for the release, so people can slide off to cancel |
| [W246](../errors.md#w246) | 2.1.4 A | One-character shortcuts for the whole page can be turned off |
| [W247](../errors.md#w247) | 2.5.7 AA | What dragging does, a button or key does too |
| [W248](../errors.md#w248) | 2.1.1, best practice | Custom widgets have the keys their role promises |
| [W253](../errors.md#w253) | 4.1.2 A | A control that turns something on and off says which it is |
| [W254](../errors.md#w254) | 4.1.2 A | A control that says it is disabled doesn't act |
| [W255](../errors.md#w255) | 2.4.3 A | A button that is gone once pressed hands focus on |
| [W256](../errors.md#w256) | 2.4.3 A | Dialogs take focus and close on Escape |
| [W257](../errors.md#w257) | 3.3.1 A | A field says when it is wrong, and points at its error |
| [W258](../errors.md#w258) | 4.1.3 AA | Messages that come up are read out |
| [W259](../errors.md#w259) | 2.1.2 A | Tab leaves every element |
| [W260](../errors.md#w260) | 2.2.1 A | No timer leaves the page, or takes a control away |
| [W261](../errors.md#w261) | 2.2.2 A | What moves by itself can be paused |
| [W262](../errors.md#w262) | 2.5.1 A | What two fingers do, a button does too |
| [W263](../errors.md#w263) | 3.2.1 and 3.2.2 A | Focus and changes don't leave the page |
| [W264](../errors.md#w264) | 3.3.8 AA | Passwords can be pasted and filled in |
| [W265](../errors.md#w265) | 1.4.13 AA | What shows on hover can be closed and pointed at |

And these it reads from your CSS, in `style`, `style()` and the files your app imports. The page shows them only at some sizes or in some states:

| Code | WCAG | What it requires |
|---|---|---|
| [W266](../errors.md#w266) | 2.1.1 A | What `:hover` shows, focus shows too |
| [W269](../errors.md#w269) | 1.4.4 AA | Text grows when people zoom in |
| [W270](../errors.md#w270) | 1.4.10 AA | Content fits a screen of 320 pixels |
| [W271](../errors.md#w271) | 1.4.12 AA | Text isn't cut off when it takes more room |
| [W272](../errors.md#w272) | 2.3.1 A | Nothing flashes more than three times a second |
| [W274](../errors.md#w274) | 2.4.11 AA | Bars don't cover what has focus |

It also reports the words a quick fix left for you to replace, which on the page look like any other text:

| Code | WCAG | What it requires |
|---|---|---|
| [W249](../errors.md#w249) | 2.4.6 AA, 1.1.1 A | Names, labels and headings are your words, not a quick fix's |

Last, it [asks about](type-safety.md#review) what no tool can judge. These are questions for you, and never fail a build:

| Code | WCAG | What it asks for |
|---|---|---|
| [W276](../errors.md#w276) | 2.4.4 A | Links say where they go |
| [W277](../errors.md#w277) | 2.4.6 AA, 2.4.4 A | Controls that do different things have different names |
| [W278](../errors.md#w278) | 2.4.6 AA | Names are words that say what a control does |
| [W279](../errors.md#w279) | 3.1.2 AA | Words in another language say which |
| [W280](../errors.md#w280) | 1.1.1 A | Alt text says what the image shows |
| [W281](../errors.md#w281) | 1.1.1, 1.2.1 and 1.2.2 A | Drawings, sound and video have an alternative |
| [W282](../errors.md#w282) | 1.3.1 A | What looks like a heading, list or paragraph is one |
| [W283](../errors.md#w283) | 1.3.1 A | Choices say what they are for |
| [W284](../errors.md#w284) | 3.3.2 and 2.5.3 A | A field and its label agree |
| [W285](../errors.md#w285) | 1.3.5 AA | Browsers can fill in what they know about people |
| [W286](../errors.md#w286) | 1.3.3 A | Instructions don't take seeing the page |
| [W287](../errors.md#w287) | 2.4.3 A | Tab stops only where there is something to do |
| [W288](../errors.md#w288) | 2.2.1 A | People have time to read messages |
| [W289](../errors.md#w289) | 2.4.2 A | Titles tell pages apart |

Content that is hidden (`hidden`, `display: none`, `aria-hidden="true"`, `inert`) is skipped wherever the rule allows. Fia registers every `on*` handler itself, so the audit knows which elements react to clicks (W219). A handler on a container that holds a real control is [event delegation](../errors.md#w219), and passes.

## What no tool can check {#by-hand}

An automated audit catches the mistakes a machine can see. Many WCAG criteria need a person's judgement, and passing the audit is where testing starts, not where it ends. Before you ship, check by hand:

- **Alt text is accurate.** The audit can tell that alt text exists, not that it describes the image. `fia-analyzer` [asks](type-safety.md#review) when it has a reason to doubt it.
- **Keyboard flow.** Tab through every screen: the order follows the reading order, focus is always visible, nothing traps it, and dialogs move focus in and give it back when they close.
- **Screen reader.** Use the main tasks with VoiceOver, NVDA or TalkBack. Listen for changes that happen silently, and announce them with `role: "status"` or `ariaLive: "polite"`.
- **Zoom and reflow.** At 200% zoom and at a 320px-wide viewport, nothing is cut off and nothing needs scrolling in two directions.
- **Colour alone.** Errors, required fields and states are not shown by colour alone.
- **Motion.** Animations respect `prefers-reduced-motion`.
- **Errors and help.** Form errors say what is wrong and how to fix it, next to the field, and link to it with `ariaDescribedBy`.
- **Contrast the audit can't measure**, such as text over images and gradients, and the contrast of icons and focus rings against what's next to them (3:1, WCAG 1.4.11).

## Patterns

Prefer native elements: `button`, `a`, `input`, `select`, `dialog` and `details` come with focus, keyboard support and screen-reader semantics. Use an ARIA role only when no element fits.

```ts
const open = $(Mut(false));

button({
  textContent: "Menu",
  ariaExpanded: $(() => (open.value ? "true" : "false")),
  ariaControls: "main-menu",
  onclick: () => (open.value = !open.value),
});
nav({ id: "main-menu", ariaLabel: "Main", hidden: $(() => !open.value) }, () => {
  ul(() => {
    li(() => a("/", "Home"));
    li(() => a("/docs", "Docs"));
  });
});
```

Announce changes that happen without a page load, such as a saved form or a filtered list, in a status region that exists before the change:

```ts
const results = $(Mut(12));
p($(() => `${results.value} results`), { role: "status" });
```
