# Elements

Every HTML tag has a function of the same name: `div`, `button`, `input`, `table`, … Calling one creates the element, applies its props, renders its children and appends it to the current parent.

## Call shapes

Elements that hold children accept four shapes (void elements, below, take props only):

```ts
section();                                 // empty
section({ id: "intro", class: "card" });   // props
section(() => {                            // children
  h2("Title");
});
section({ class: "card" }, () => {         // props, then children
  h2("Title");
});
```

A children callback makes the new element the parent of everything created inside it. It also receives the element itself and an `onMount` helper (see [Lifecycle](#lifecycle)).

### Text first

Elements that usually hold text (`h1`–`h6`, `p`, `span`, `div`, `li`, `td`, `label`, `strong`, `code`, …) also take text as the first argument, followed by props and children:

```ts
const count = $(Mut(0)); // @hide
h1("Hello");                                   // text
h1($(() => `Count: ${count.value}`));          // reactive text
h1("Hello", { class: "title" });               // text, props
h1("Main title", { class: "hero" }, () => {    // text, props, children
  span(" subtitle");
});
```

The text can be a signal of a string or a number, and it stays in front of the props. A signal after the props is a compile error, because that is where the children callback goes:

```ts
const name = $(Mut("Ada")); // @hide
p(name, { class: "greeting" });                // right
p({ class: "greeting", textContent: name });   // right, too
// p({ class: "greeting" }, name);             // doesn't compile
```

For a signal of anything else, say what people should read: `` p($(() => (online.value ? "Online" : "Offline"))) ``. `p(online)` doesn't compile, as it would show "true".

### Buttons and click handlers

`button`, `summary`, `option` and `optgroup` add one more shape: text followed by a click handler, with or without props in between.

```ts
const count = $(Mut(0)); // @hide
button("Increment", () => count.value++);
button("Reset", { class: "secondary" }, () => (count.value = 0));
```

The handler receives the click event, typed for the element:

```ts
button("Save", { type: "button" }, (e) => {
  e.currentTarget.disabled = true;
});
```

> [!NOTE]
> On these four elements, a function after text is always the **click handler**. To give a button children, use the props form, with the text in props or inside the callback: `button({ class: "icon", ariaLabel: "Close" }, () => { … })`. Text elements like `p` and `div` have no handler shorthand, so a function after their text is always children.

> [!WARNING]
> Deprecated: `button(text, (el, onMount) => …)` and `button(text, props, (el, onMount) => …)` still render children, told apart from a handler only by the parameter count. They'll be removed before 1.0, and [dev diagnostics](../errors.md#w105) flag them as W105.

### Void elements

Elements that can't have children (`input`, `img`, `br`, `hr`, `meta`, `link`, …) take props only:

```ts
input({ type: "email", ariaLabel: "Email", autocomplete: "email", required: true });
img({ src: "/photo.jpg", alt: "A photo", loading: "lazy" });
hr();
```

`img` requires `alt`, in the props and in the `img(src, alt)` shorthand: describe what the image shows or does, or pass `""` for a decorative image. See [Accessibility](accessibility.md).

## Props

Props set DOM properties or attributes, by name. Fia knows which names are properties (`value`, `checked`, `textContent`, …) and which are attributes.

- `class` takes a string, an array of names (`["card", wide && "wide"]`: what is `false`, `null` or `undefined` is left out), or an object of class names to booleans. The element [knows its classes](type-safety.md#dom).
- `style` takes an object of CSS properties, typed per property.
- `aria*` props (`ariaLabel`, `ariaExpanded`, …) become `aria-*` attributes, with typed values.
- `on*` props are event handlers (see below).

```ts
const active = $(Mut(false)); // @hide
section({
  id: "panel",
  class: { panel: true, active },
  style: { display: "flex", gap: "1rem" },
  ariaLabel: "Settings",
});
```

### Reactive props

Any prop can be a signal. Fia binds it, and updates only that property when the signal changes:

```ts
const progress = $(Mut(40));
const error = $(Mut(""));

div({
  class: $(() => (error.value ? "field invalid" : "field")),
  style: { width: $(() => `${progress.value}%`) },
  title: $(() => error.value || undefined), // undefined removes the attribute
});
```

A signal that yields `null` or `undefined` removes the attribute (or resets the property).

### The value of a `select`

`value` picks the option that has it, and follows a signal like any other prop:

```ts
const size = $(Mut("m"));

select({ ariaLabel: "Size", value: size, onchange: (e) => (size.value = e.currentTarget.value) }, () => {
  option("Small", { value: "s" });
  option("Medium", { value: "m" });
});
```

The options can come later, from an `Each` over data that is still loading: the `select` picks the right one when it arrives, or when an option gets the value from a signal. If your code doesn't store what the user picks, their option stays picked, even when its value changes. While no option has the value, it shows nothing instead of the first option, so the page never shows a choice your state doesn't hold. For a choice of several (`multiple`), set `selected` on each option instead.

## Events

Event handlers are props named `on` + the event name, in lower case:

```ts
input({
  type: "text",
  ariaLabel: "Search",
  oninput: (e) => console.log(e.currentTarget.value), // e.currentTarget: HTMLInputElement
  onkeydown: (e) => {
    if (e.key === "Escape") e.currentTarget.blur();
  },
});
```

Handlers are typed for the element, so `e.currentTarget` needs no cast. A handler is a function, never a signal: `onclick: open` doesn't compile when `open` is a signal. Write what the click does: `onclick: () => (open.value = true)`.

Common events (click, input, keydown, …) are **delegated**: Fia keeps one listener per event type on the document instead of one per element. See [Performance](performance.md#event-delegation).

That has two consequences:

- Listeners you add yourself with `addEventListener` run before all of Fia's, and one that calls `stopPropagation()` keeps the event from every Fia handler inside its element ([W116](../errors.md#w116)). Prefer the `on*` props.
- Handlers on SVG elements are native listeners, so they run before the handlers on the HTML around them.

In a form, a `button` submits unless you say otherwise. Give the ones that only run a handler `type: "button"` ([W120](../errors.md#w120)). To handle clicks for a whole list, put one `onclick` on the `ul` and ask `event.target` which button it was: [`fia-analyzer` follows the event](type-safety.md#events) and reports a handler that can't work.

## Lifecycle

A children callback receives the element and `onMount`. Callbacks passed to `onMount` run after the element is in the document, when layout can be measured. Return a function to clean up when the element's scope is disposed.

```ts
div((el, onMount) => {
  p("Measured after mount");
  onMount(() => {
    console.log(el.offsetHeight); // layout is available here
  });
});
```

For resources tied to a component rather than an element, use [`onCleanup`](reactivity.md#cleanup).

## The page: `html()`, `head()` and `body()`

At the top level of `main.ts`, `html`, `head` and `body` don't create new elements: they render into the page's own. The page's language, title, metadata and content all come from TypeScript:

```ts
import { $, Mut, html, head, body, title, meta, main, h1, button } from "fia";

const count = $(Mut(0));
const label = $(() => `Clicked ${count.value} times`);

html({ lang: "en" }, () => {
  head(() => {
    title(label); // the tab title follows the count
    meta({ name: "description", content: "A counter" });
    meta({ property: "og:title", content: "A counter" });
  });
  body({ class: "app" }, () => {
    main(() => {
      h1("Counter");
      button({ textContent: label, onclick: () => count.value++ });
    });
  });
});
```

- `html(props, children)` sets attributes on `<html>` (`lang` is how screen readers pick a voice) and runs its children with `<html>` as the parent. It's optional: `head()` and `body()` work at the top level on their own.
- `body()` replaces the body's content, as `mount()` replaces its target's, and applies its props to `<body>`.
- `head()` adds its tags to `<head>`. A `<title>` or `<base>`, a `<meta>` with the same `name` (plus `media`, so light and dark `theme-color` pairs both stay), `property`, `http-equiv`, `itemprop` or `charset`, and a `<link>` with the same `rel` and `href` replace the tag already in the page, so an HTML file can keep a fallback title. `<style>` and `<script>` are always added. Keep `<meta charset>` in the HTML file: the browser reads it from the first bytes of the page, before any script runs.
- Each renders under a root of its own, so effects inside have an owner, and each returns the page's element. Calling one again (when hot reload re-runs the module) disposes what the last call rendered and renders afresh.
- `bun run build` runs `main.ts` once to write the page's HTML ahead of time, and the browser's run of `main.ts` takes it over: see [Dev server and build](dev-and-build.md).
- Inside any other parent they're ordinary element functions: in a [server render](server-rendering.md), `html(() => { head(...); body(...) })` builds a whole document.

`fia-analyzer` and `fia/dev` don't report these three at the top level of a module: [W103](../errors.md#w103) is for the other elements.

### Head metadata elements

All eight elements valid inside `<head>` are strictly typed and narrowed:

```ts
head(() => {
  title("Prices | Acme"); // text-only, required (WCAG 2.4.2)
  base("https://example.com/", { target: "_blank" });
  link({ rel: "stylesheet", href: "/app.css" });
  link({ rel: "preload", as: "font", href: "/inter.woff2", crossOrigin: "anonymous" });
  meta({ name: "color-scheme", content: "light dark" });
  meta({ name: "theme-color", content: "#ffffff", media: "(prefers-color-scheme: light)" });
  meta({ name: "theme-color", content: "#111111", media: "(prefers-color-scheme: dark)" });
  meta({ httpEquiv: "content-security-policy", content: "default-src 'self'" });
  style({ body: { margin: 0, padding: "1rem" } }, { media: "screen" });
  script({ type: "importmap" }, { imports: { fia: "/esm/fia.js" } });
  script({ type: "application/ld+json" }, { "@context": "https://schema.org", "@type": "WebSite", name: "My app" });
  noscript("Enable JavaScript to use this app.");
  template(() => span("Reusable inert markup")); // renders into template.content
});
```

- `title` requires text (or `textContent`) that isn't an empty literal, and rejects element children.
- `base` requires `href`, `target`, or both, and accepts `base(href)` as shorthand.
- `link` is discriminated by `rel`: `stylesheet` / `alternate stylesheet` (requires `title`), `preload` (requires `as`, which decides the rest: see below), `modulepreload` (`as` optional), `icon` / `apple-touch-icon` (every size in `sizes` is checked), `mask-icon` (`color`), `preconnect` / `dns-prefetch`, `expect`, `alternate`, and the other link relations of [MDN's table](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel), such as `canonical`, `manifest` and `me`. `shortcut icon` is rejected, because browsers ignore `shortcut`: write `icon`. `prerender` still compiles but is deprecated: use speculation rules (`script`, below).
- `meta` requires exactly one of `charset` (`"utf-8"`), `name`, `httpEquiv`, `property`, or `itemProp`. Known `name`, `httpEquiv`, and `property` values narrow `content` (e.g. `color-scheme`, `referrer`, `robots`, `format-detection`, `twitter:card`, `refresh`, `og:type`), and `media` is restricted to `name: "theme-color"`. In a literal `robots`, `googlebot`, `viewport` or `format-detection`, every directive is checked, not only the first.
- `style` accepts CSS text, a reactive string signal, or a validated CSS rule object (supporting nested at-rules, custom properties, color objects, and auto-px numbers), plus props; child element callbacks are rejected.
- `script` separates external (`src`) from inline scripts, forbids `defer` and `noModule` on `type: "module"`, and accepts typed payloads for `importmap` (`ImportMap`), `speculationrules` (`SpeculationRules`: a rule either lists `urls` or matches the document's links with `where`), `application/ld+json` (`JsonLd`), and `application/json` (`JsonValue`), escaping `<` as `\u003c`.
- `noscript` accepts text shorthand, props, or children.
- `template` renders children into `element.content` (the inert `DocumentFragment`) so cloning and hydration work in real browsers, and requires `shadowRootMode` for declarative Shadow DOM attributes.

One prop decides which others are allowed, so tags the browser would silently ignore don't compile:

```ts
declare const viewport: string; // @hide
head(() => {
  // @ts-expect-error fonts are requested with CORS: without crossOrigin the font downloads twice
  link({ rel: "preload", as: "font", href: "/inter.woff2" });
  // @ts-expect-error type contradicts as
  link({ rel: "preload", as: "style", type: "font/woff2", href: "/app.css" });
  // @ts-expect-error only stylesheet and expect links can block rendering
  link({ rel: "canonical", href: "/", blocking: "render" });
  // @ts-expect-error "nofolow" isn't a directive
  meta({ name: "robots", content: "noindex, nofolow" });

  meta({ name: "viewport", content: viewport }); // a string known only at run time isn't checked
});
```

- A preload's `as` must be something browsers preload: `font` and `fetch` require `crossOrigin`, `image` allows `imageSrcset` (and `imageSizes` with it), and `type` must match `as`.
- `integrity` is for `stylesheet`, `preload` and `modulepreload`. `blocking` is for `stylesheet` and `expect`, which requires it. `canonical` takes no `media`, `hreflang` or `type`, because search engines ignore a canonical link that has them.
- For a wrong directive, the compile error lists the ones allowed at that place.

## Media queries in `media`

`link`, `style`, `source` and `meta({ name: "theme-color" })` take a media query in `media`. Editors suggest common ones, and a literal is parsed: a browser never applies a query it can't read, and nothing says so.

```ts
declare const query: string; // @hide
head(() => {
  link({ rel: "stylesheet", href: "/print.css", media: "print" });
  link({ rel: "stylesheet", href: "/wide.css", media: "screen and (width >= 60rem)" });
  style({ body: { color: "white" } }, { media: "(prefers-color-scheme: dark)" });

  // @ts-expect-error it's "prefers-color-scheme"
  link({ rel: "stylesheet", href: "/dark.css", media: "(prefer-color-scheme: dark)" });
  // @ts-expect-error a length needs a unit: 600px
  link({ rel: "stylesheet", href: "/wide.css", media: "(min-width: 600)" });
  // @ts-expect-error "and" needs a space before the parenthesis
  link({ rel: "stylesheet", href: "/wide.css", media: "screen and(min-width: 600px)" });

  link({ rel: "stylesheet", href: "/wide.css", media: query }); // known only at run time: not checked
});
```

The compile error names the fix: for `(min-width: 600)` it's `(min-width: 600px)`. Features and values are those of [Media Queries Level 5](https://www.w3.org/TR/mediaqueries-5/) and a few newer ones. Vendor-prefixed features, `env()` and `calc()` pass without a check. For a feature Fia doesn't know yet, pass a `string`: `const query: string = "(new-feature: on)"`.

## `rel` on links and forms

`a`, `area` and `form` take a list of words in `rel`, and every word of a literal is checked. A misspelled one does nothing in the browser, and nothing says so:

```ts
declare const fromCms: string; // @hide
a({ href: "https://example.com", rel: "noopener nofollow", textContent: "Example" });
form({ action: "/search", rel: "search" }, () => {});

// @ts-expect-error "nofolow" isn't a link type
a({ href: "https://example.com", rel: "noopener nofolow", textContent: "Example" });
// @ts-expect-error a stylesheet is loaded with link()
a({ href: "/app.css", rel: "stylesheet", textContent: "Styles" });
// @ts-expect-error a form can't be a bookmark
form({ action: "/search", rel: "bookmark" }, () => {});

a({ href: "https://example.com", rel: fromCms, textContent: "Example" }); // known only at run time: not checked
```

Each element takes the values [MDN lists for it](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel). `a` and `area` also take `ugc` and `sponsored`, which search engines read. For a value from another vocabulary, such as a microformat, pass a `string`: `const rel: string = "webmention"`.

## How nesting works

Fia keeps a stack of parents. An element function appends its element to the top of the stack; a children callback pushes the new element, runs, and pops it, and only then is the element appended to its parent. That's why code nesting is DOM nesting, and why an element created outside any callback lands in `document.body` (reported as [W103](../errors.md#w103): at the top level, put it in `body()`). (While the callback runs, its children are in the element but the element isn't in the document yet, so a layout read like `el.offsetHeight` belongs in `onMount`.) `fragment(fn)` gives the same batching to siblings created outside a children callback. When nesting surprises you, `debugContext()` logs the current stack to the console.

## Element types at a glance

| Kind | Examples | Extra shapes |
|---|---|---|
| Standard | `section`, `nav`, `form`, `ul`, `table`, `dialog` | none |
| Text | `h1`–`h6`, `p`, `div`, `span`, `li`, `td`, `label`, `code`, `noscript` | text first (`h1`–`h6` require text, children, or `textContent`) |
| Interactive | `button`, `summary`, `option`, `optgroup` | text + click handler |
| Void | `input`, `img`, `br`, `hr`, `meta`, `link`, `base` | props only (`base(href)`, `img(src, alt)`) |
| Metadata | `title`, `style`, `script`, `template` | text / CSS rules / JSON payloads / inert `content` |
| Document | `html`, `head`, `body` | the page's own at the top level |

The [API reference](../../../../docs/api.md#html-elements) lists every element function.
