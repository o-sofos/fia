# Type safety

Fia is designed so that the compiler catches UI mistakes: a typo in a prop, a write to state that shouldn't change, a missing case, an event handler that assumes the wrong element. This page tours what's checked.

## Typed elements and props

Each element function knows its tag, so props are checked against that element's attributes and properties:

```ts
input({ type: "email", ariaLabel: "Email", autocomplete: "email", required: true, maxLength: 120 });
a({ href: "/docs", target: "_blank", rel: "noopener", textContent: "Docs" });

// @ts-expect-error
img({ src: "/a.png", href: "/b" }); // ❌ img has no href
```

An editor offers what the types accept: `html({ })` suggests `lang` and `class` but no ARIA props, because a page takes none, and `div({ })` has no `href` and no `onload`.

What you have written decides what comes next. An input's `type`, a link's `rel` and a button's `type` each bring their own props, and rule out the others':

```ts
input({ type: "number", min: 0, max: 10, ariaLabel: "Guests" });
button({ type: "submit", textContent: "Save", formMethod: "post" });

// @ts-expect-error
input({ type: "checkbox", ariaLabel: "Agree", maxLength: 3 }); // ❌ a checkbox has no text to limit
// @ts-expect-error
button({ type: "button", textContent: "Save", formMethod: "post" }); // ❌ this button submits nothing
// @ts-expect-error
link({ rel: "stylesheet", href: "/app.css", sizes: "32x32" }); // ❌ sizes is for icons
```

When a signal decides, only the props that every possible value allows compile:

```ts
const shown = $(Mut(false)); // @hide
input({ type: $(() => (shown.value ? "text" : "password")), minLength: 8, ariaLabel: "Password" });
```

To pass props through a component, type them with `ElementProps`:

```ts
import { section, h2, type ElementProps } from "fia";

interface CardProps extends ElementProps<"section"> { heading: string }

const Card = ({ heading, ...rest }: CardProps, children: () => void) =>
  section(rest, () => {
    h2(heading);
    children();
  });
```

The element functions return the specific element type (`HTMLInputElement`, `HTMLAnchorElement`, …), so references need no casts.

## Typed events

An element takes handlers for the events that reach it: its own, and those that bubble up from what is inside it. A `div` has `onsubmit`, since a form in it may be submitted, but not `onload`.

Handlers are typed for the element they're on. `e.currentTarget` is that element, and the event is the right subtype:

```ts
input({
  ariaLabel: "Search",
  oninput: (e) => console.log(e.currentTarget.value),     // HTMLInputElement
  onkeydown: (e) => console.log(e.key),                    // KeyboardEvent
});
form({ onsubmit: (e) => e.preventDefault() });           // SubmitEvent
```

## CSS values

`style` objects are typed per property, with autocomplete for keywords and checked units:

```ts
div({
  style: {
    display: "grid",
    gridTemplateColumns: "1fr 2fr",
    gap: "1rem",
    justifyContent: "center",
  },
});
```

## ARIA

`aria*` props take the values the ARIA spec allows, and roles are checked against their requirements. A role that needs an accessible name, such as `progressbar` or `dialog`, must get one:

```ts
const open = $(Mut(false)); // @hide
button({ textContent: "Menu", ariaExpanded: $(() => (open.value ? "true" : "false")), ariaHasPopup: "menu" });
div({ role: "progressbar", ariaLabel: "Upload", ariaValueNow: 40 });
```

Each element takes only the roles [ARIA in HTML](https://www.w3.org/TR/html-aria/) allows on it, and the ARIA props its role supports. Write the role first, and the editor offers the rest:

```ts
declare function toggle(): void; // @hide
button("Dark mode", { role: "switch", ariaChecked: true }, toggle);

// @ts-expect-error
button("Dark mode", { role: "switch", ariaChecked: true, ariaPressed: true }, toggle); // ❌ a switch isn't pressed
// @ts-expect-error
button("Bold", { ariaChecked: true }); // ❌ a toggle button has ariaPressed
// @ts-expect-error
a({ href: "/", role: "heading", textContent: "Home" }); // ❌ a link can't be a heading
```

`img` requires `alt` the same way. The types catch what can be known from one call. [`fia-analyzer`](#names) follows names and labels through your components, and the [accessibility audit](accessibility.md) checks the rendered page for the rest, such as contrast.

## Classes, attributes and lookups {#dom}

The props say how an element starts. From there you can change its classes and attributes as in the DOM. Only the `id` stays, because labels, links and lookups refer to it:

```ts
declare const wide: boolean; // @hide
main({ id: "page", class: ["main", wide && "wide"], ariaBusy: false }, (el) => {
  el.classList.add("ready"); // any class
  el.classList.remove("wide");
  el.setAttribute("aria-busy", "true");
  el.title = "Loading";
  el.getAttribute("id"); // "page"
  // @ts-expect-error
  el.setAttribute("id", "other"); // ❌ an id stays
});
```

A name with a part known at run time keeps its pattern, so ids that count along with a list are checked too:

```ts
for (let i = 0; i < 3; i++) {
  li({ id: `item-${i}`, class: `item item-${i}` }, (el) => {
    if (el.id === "item-2") el.classList.add("last"); // ✅ `item-${number}`
    // @ts-expect-error
    if (el.id === "item-x") return; // ❌ not a number
  });
}
```

`class` takes a string, an array or an object, whichever reads best. They say where the element starts, and `classList` and `className` change it from there:

```ts
main({ class: "card old" }, (el) => {
  el.classList.add("new");
  el.classList.remove("old");
  button("Seen", () => { el.classList.remove("new"); });
  button("Rename", () => {
    if (el.classList.contains("new")) el.title = "New"; // suggested: "card" and "new"
  });
});
```

Inside the quotes, the [VS Code extension](#fia-check-editor) suggests the classes the element has by then. It follows what your code did before: `classList`, `className` and `setAttribute("class", …)`, in branches and handlers too. So `contains()` and `remove()` offer the classes the element has or may have, and `add()` those it doesn't have now but has elsewhere in your code. Without the extension the editor suggests none, since no type can follow what ran before.

A class name isn't empty and has no spaces. The browser throws at `add("")` and `add("card new")`, so neither compiles:

```ts
div({ class: "card" }, (el) => {
  el.classList.add("new", "wide"); // ✅ each one by itself
  // @ts-expect-error
  el.classList.add("new wide"); // ❌ has a space
});
```

When a signal decides the classes or an attribute, change the signal. It writes the whole value again each time, so what you changed by hand would be lost, and that doesn't compile:

```ts
const open = $(Mut(false));
div({ class: { card: true, open } }, (el) => {
  open.value = true; // ✅ now "card open"
  // @ts-expect-error
  el.classList.add("open"); // ❌ a signal decides these classes: change the signal
  // @ts-expect-error
  el.classList.contains("opne"); // ❌ not one the signal can give
});
```

Asking for a class the element can't have by then, or always has, is a mistake the types can't see. [`fia-analyzer`](#fia-check) follows the element and reports it ([W123](../errors.md#w123)):

```ts
main({ class: "card old" }, (el) => {
  el.classList.remove("old");
  if (el.classList.contains("old")) return; // ❌ W123: always false, it was just removed
  if (el.classList.contains("card")) el.title = "Card"; // ❌ W123: always true, nothing takes it away
});
```

What can change is typed as the DOM has it: `getAttribute("title")` is `string | null`, also when a prop gave the title. An `id`, and what a signal decides, are as precise as what you wrote: with `ariaBusy: busy`, a signal of booleans, `getAttribute("aria-busy")` is `"true" | "false"`. What the browser or a person changes isn't, even with a signal: an input's `value`, a checkbox's `checked`, a `dialog`'s `open`, and an `href` or `src`, which reads back as a full address.

Elements with different ids or attributes have different types. A list or a `let` that holds several kinds needs the plain one: `const tabs: HTMLElement[] = [...]`.

A form gives its controls as members, `el.email`, but the DOM's type for that is `any`, for every name. Fia leaves it out, so a misspelled member is an error. Look the control up instead: `query("input[name=email]", el)`.

### Looking something up {#query}

`query()`, `queryAll()` and `closest()` return a [`Result`](#result): you can't reach the element without handling that it isn't there. The selector decides its type:

```ts
const settings = query("dialog.settings"); // Result<HTMLDialogElement, QueryError>
if (settings.ok) settings.value.showModal();

const fields = queryAll("form input, form select"); // (HTMLInputElement | HTMLSelectElement)[]

ul({
  onclick: (e) => {
    const row = closest("li", e.target); // Result<HTMLLIElement, QueryError>
    if (row.ok) console.log(row.value.dataset["id"]);
  },
}, () => { li({ "data-id": "a" }, () => button("Open")); });

// @ts-expect-error
query("buton.save"); // ❌ there is no <buton>
```

A selector with no tag, such as `"#save"`, gives an `Element`. Name the tag, `"button#save"`, to get a `HTMLButtonElement`: there is no cast to write, and none to get wrong. [`fia-analyzer`](#fia-check) then checks that something in your project creates such an element, and reports a lookup that can never find one ([W124](../errors.md#w124)). It also follows when elements come and go, through timers, frames, promises and `await`: a lookup after the last one was removed is reported too ([W127](../errors.md#w127)).

### What is written in a prop {#grammars}

Many attributes take text with rules of its own. When it is written in the source, or put together from parts with known shapes, it is checked:

```ts
input({ id: "born", type: "date", autocomplete: "bday", min: "1900-01-01", ariaLabel: "Born" });
time("Launch", { dateTime: "2026-03-01" });

// @ts-expect-error
div({ id: "my panel" }); // ❌ an id has no spaces
// @ts-expect-error
a({ href: "/", target: "_blnk", textContent: "Docs" }); // ❌ _blank
// @ts-expect-error
time("Launch", { dateTime: "March 1" }); // ❌ not a date a browser can read
```

This covers ids and the props that refer to them, languages, dates, colours, MIME types, `autocomplete`, `sandbox`, `srcset`, `sizes`, `integrity` and an SVG `viewBox`. Text known only at run time passes. URLs, `pattern` and SVG path data aren't checked.

## Immutability in the types

Read-only state is read-only in the types, not just at runtime: signals without `Mut` have a read-only `.value`, and stores mark every key you didn't opt in as `readonly`, including array methods like `push`.

```ts
const count = $(0);
// @ts-expect-error
count.value = 1; // ❌ read-only

const list = $({ items: [1, 2, 3] as number[] });
// @ts-expect-error
list.items.push(4); // ❌ readonly array
```

A read-only signal can't be passed to code that writes it either. A function that takes a `WritableSignal<T>` accepts only signals made with `Mut` or `Shallow`:

```ts
const add = (signal: WritableSignal<number>) => { signal.value += 1; };

add($(Mut(0))); // ✅
// @ts-expect-error
add($(0)); // ❌ read-only
```

## Exhaustive matching

`Match` checks case names against the matched type, requires every member of a finite union, and infers the result type. See [Control flow](control-flow.md#match).

## Error-first values: `Result` {#result}

Expected failures don't have to throw. Fia ships a small `Result<T, E>` union (`Ok<T> | Err<E>`) from `fia` and `fia/result` whose values carry both `ok: true | false` (for `if (r.ok)` narrowing) and `status: "ok" | "err"` (for exhaustive `Match`):

```ts
import { $, Match, Mut, err, ok, p, type Result } from "fia";
type ParseError = "empty" | "not-a-number";

function parseCount(raw: string): Result<number, ParseError> {
  if (raw.trim() === "") return err("empty");
  const n = Number(raw);
  return Number.isFinite(n) ? ok(n) : err("not-a-number");
}

const current = $(Mut<Result<number, ParseError>>(parseCount("42")));
Match(current, "status", {
  ok: (r) => p($(() => `Count: ${r.value.value}`)),
  err: (r) => p($(() => `Error: ${r.value.error}`)),
});
```

- Construct values with `ok(value)` (or `ok()` for `Ok<void>`) and `err(error)`, and filter arrays with `isOk` and `isErr`.
- Transform or chain without throwing using `mapResult`, `mapErr`, `andThen`, and `unwrapOr`.
- Wrap throwing JS, DOM, or third-party APIs at the boundary with `tryCatch` and `tryAsync`:

```ts
const parsed = tryCatch(() => JSON.parse('{"port":3000}') as { port: number }, () => "bad-json" as const);
const port = unwrapOr(mapResult(parsed, (cfg) => cfg.port), 8080);

const copied = await tryAsync(() => navigator.clipboard.readText(), String);
const summary = mapErr(andThen(copied, (text) => (text ? ok(text) : err("empty"))), (e) => `Failed: ${e}`);
const all = [ok(1), err("x")];
const values = all.filter(isOk);
const errors = all.filter(isErr);
```

Fia's own fallible APIs return `Result<..., FiaError<...>>` when their target can fail at run time: `mount`/`hydrate` with a CSS selector (`E101`/`E102`), `Portal` with a selector (`E103`), `renderToString`/`renderToStringAsync` without `{ window }` (`E104`), and `fia/build`'s `dev`/`build` (`E105`/`E106`). Passing an `HTMLElement`, `Element`, or `{ window }` stays infallible. [`query()`, `queryAll()` and `closest()`](#query) find elements without a `null` or a thrown `SyntaxError`. `Catch` remains as the render-tree boundary for unexpected defects and third-party widget crashes.

## Requests: `fetchJson` and `fetchOk` {#requests}

`fetch()` hides most of its failures. A 404 or a 500 is a normal answer to it, `json()` is `any`, and what it throws has no type. `fetchJson` and `fetchOk` send the same request and return a `Result`, so the compiler asks about every failure before you get to the data:

```ts
interface User { readonly name: string }
const isUser = (value: unknown): value is User =>
  typeof value === "object" && value !== null && "name" in value && typeof value.name === "string";

const user = await fetchJson("/api/users/1", isUser);
if (user.ok) console.log(user.value.name);
else console.error(user.error.kind);

const saved = await fetchOk("/api/draft", { method: "PUT", body: "Dear Ada" });
if (!saved.ok) console.error(saved.error.kind);
```

Use `fetchJson` for JSON, and `fetchOk` for the rest: an answer you don't read, text, a file, a stream. `fetchOk` gives an `OkResponse`, a `Response` whose `json()` is `unknown`. [`fia-analyzer`](#fia-check) reports a plain `fetch()` as [W126](../errors.md#w126).

### The shape of the data {#shapes}

What a server sends is `unknown` until something checks it, so `fetchJson` takes a `Shape<T>` and gives you a `T`. A shape is a type predicate, as above, or a schema of any library that follows [Standard Schema](https://standardschema.dev), such as Zod, Valibot or ArkType:

```ts nocheck
import { z } from "zod";

const User = z.object({ name: z.string() });
const user = await fetchJson("/api/users/1", User); // Result<{ name: string }, …>
```

`fetchJson<User>("/api/me")` doesn't compile, and neither does a function that returns a plain `boolean`: neither proves anything about the type. TypeScript doesn't check what a predicate looks at, though. One that says `value is User` and returns `true` lets anything through, so check every field you use, or use a schema.

`Array.isArray` proves a list and nothing about its items, so `fetchJson(url, Array.isArray)` gives `readonly unknown[]`. Written as `(value) => Array.isArray(value)` it is TypeScript's `any[]`, which nothing checks: check the items too, `(value): value is string[] => Array.isArray(value) && value.every((item) => typeof item === "string")`.

A shape that throws is a mistake in the shape, not a failed request: the promise rejects. In a `resource`, `{ onThrow: "panic" }` hands that to the nearest `Catch`.

After a 204 or 205, which have no body, the shape gets `undefined`.

### What can go wrong {#fetch-errors}

`FetchError` is a union told apart by `kind`:

| `kind` | When | It holds |
|---|---|---|
| `"status"` | the server answered with an error status | `status`, `code`, `headers`, `body` |
| `"network"` | no answer, or one that broke off: offline, an unknown host, a bad certificate, CORS, a content security policy, an ad blocker | `cause` |
| `"timeout"` | an `AbortSignal.timeout()` ran out | |
| `"aborted"` | the `signal` was aborted | `reason`, whatever `abort()` was given |
| `"invalid-request"` | the request can't be sent: a URL that isn't one | `cause` |
| `"not-json"` | the answer isn't JSON, often a login page or a proxy's error | `code`, `contentType`, `text` |
| `"wrong-shape"` | it is JSON of another shape | `code`, `issues`, `value` |

Browsers don't tell a page why there was no answer, so that other sites can't be probed. That is why those causes share `"network"`.

The type has only what can happen to that request. Without a `signal` there is no `"aborted"` and no `"timeout"`, and `fetchOk` has no `"not-json"` and no `"wrong-shape"`. `Match` and `switch` make you handle the rest:

```ts
const saved = await fetchOk("/api/draft", { method: "PUT", body: "Dear Ada" });

function message(): string {
  if (saved.ok) return "Saved";
  const { error } = saved;
  switch (error.kind) {
    case "status": return error.status === 409 ? "Somebody else changed it" : `The server said ${error.code}`;
    case "network": return "Check your connection";
    case "invalid-request": return "Something is wrong on our side";
  }
}
```

A function that explains the failure of any request takes a `FetchError`: every narrower one fits it. [Loading data](../examples.md#loading-data) has one.

### Status codes {#status-codes}

`status` is a union of the registered error codes, `HttpErrorStatus`, so one that doesn't exist is a compile error. Servers do send others, such as Cloudflare's 520: their `status` is `"other"`, and so is a 304 after your own `If-None-Match`. `code` is always the number, for a range:

```ts
const saved = await fetchOk("/api/draft");
if (!saved.ok && saved.error.kind === "status") {
  const { error } = saved;
  if (error.status === 404) console.log("No such draft");
  if (error.code >= 500) console.log("The server has a problem");
  // 429 and 503 may say when to try again, in milliseconds
  if (error.status === 429) console.log(error.retryAfter ?? 1000);
  // @ts-expect-error
  if (error.status === 440) console.log("Sign in again"); // ❌ not a status
}
```

In a component, match on either. `Match` rejects a code that doesn't exist here too:

```ts
declare const failure: Signal<StatusFailure>; // @hide
Match(() => failure.value.status, {
  401: () => a("/login", "Sign in"),
  404: () => p("There is no such page"),
  _: () => p("Try again later"),
});

Match(() => failure.value.code, {
  "[500..600)": () => p("The server has a problem"),
  _: () => p("That didn't work"),
});
```

### Errors an API describes {#declared-errors}

Many APIs send details with an error. Say what comes with which status in `errors`, and that failure has it as `data`, checked like any other:

```ts
interface Invalid { readonly fields: readonly string[] }
declare const isInvalid: (value: unknown) => value is Invalid; // @hide
declare const isId: (value: unknown) => value is number; // @hide
const added = await fetchJson("/api/users", isId, {
  method: "POST",
  body: JSON.stringify({ name: "Ada" }),
  errors: { 422: isInvalid },
});

if (!added.ok && added.error.kind === "status" && added.error.status === 422) {
  console.log(added.error.data.fields.join(", ")); // readonly string[]
}
```

A 422 with another body is `"wrong-shape"` or `"not-json"`, with `code` 422. Every other status has its text in `body`.

### Options

They are `fetch()`'s, minus some that can't work: `method` is one of `HttpMethod` (`fetch()` sends `"patch"` as it is, and servers don't know it), a `GET` has no `body`, and `fetchJson` takes neither `mode: "no-cors"` nor `redirect: "manual"`, whose answers nobody can read. A stream as a `body` needs `duplex: "half"`, as in `fetch()`.

Options you keep in a variable need their type, or `method` is any `string`:

```ts
const options: FetchOptions = { method: "POST", body: "Dear Ada" };
const saved = await fetchOk("/api/draft", options);
```

For a time limit, pass a signal. In a `resource`, join it with the one the fetcher gets:

```ts
declare const isUser: (value: unknown) => value is { name: string }; // @hide
const user = resource((signal) =>
  fetchJson("/api/me", isUser, { signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]) }),
);
```

## Literal types are kept

`Mut` keeps literal unions, so a signal of a union stays a union:

```ts
type Theme = "light" | "dark";
const theme = $(Mut<Theme>("light"));

theme.value = "dark";  // ✅
// @ts-expect-error
theme.value = "blue";  // ❌ not a Theme
```

## Recommended compiler settings

Use `"strict": true`: Fia's guarantees about `null`, read-only state and narrowing depend on it. Add the flags Fia itself compiles with, `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes` above all, so reading past the end of an array or setting an optional prop to `undefined` is a compile error rather than a runtime one. Projects from `bun create fia` have them on. See [Installation](../installation.md#typescript-settings) for the full list and what each catches.

Fia's own types are tested under the same flags. A store holding an array is typed as an array, so its reads are `T | undefined` too:

```ts
const tags = $(["fia", "signals"]);
const first = tags[0]; // string | undefined
p(first ?? "no tags");
```

## What types can't see: `fia-analyzer` {#fia-check}

Some mistakes have the right types and still misbehave, because the problem is *when* the code runs. `p(count.value)` passes a valid string, but the string is read once, so the paragraph shows the first count forever. `fia-analyzer` finds these at compile time. It reads your project with the TypeScript compiler's own type information, and reports each mistake with the code the runtime would warn with ([how many it catches, measured](../measured.md)):

| Code | It reports |
|---|---|
| [W101](../errors.md#w101) | an effect that nothing owns or disposes: created at the top level of a module, in a timer, promise or event callback, in a computed or after an `await`, itself or by a function called there |
| [W102](../errors.md#w102) | a computed `$(() => ...)` that writes a signal or a store, itself or in a function it calls |
| [W103](../errors.md#w103) | an element, `Show`, `Each` or `Match` with no parent: created at the top level of a module, in a timer, promise, event or `onMount` callback, or after an `await`, itself or by a function called there |
| [W104](../errors.md#w104) | a signal, computed or store property read once while rendering, where the page shows it or depends on it: `p(count.value)`, `const { name } = store; p(name)`, `if (open.value) p(...)`, `store.items.forEach(...)` |
| [W106](../errors.md#w106) | an effect that writes a signal or a store key it has read in the same run, itself or in a function it calls |
| [W109](../errors.md#w109) | a `Result` or `Promise<Result>` discarded without handling (including `void`) |
| [W110](../errors.md#w110) | a `throw` statement (return `err(...)` as a `Result` instead), unless the types prove it can't run |
| [W111](../errors.md#w111) | a `try`/`catch` statement (use `tryCatch` or `tryAsync` at the boundary instead); `try`/`finally` is fine |
| [W112](../errors.md#w112) | a button on a page that nothing listens to |
| [W113](../errors.md#w113) | a `<head>`-only element (`title`, `base`, `meta`, `link`) called outside `head()`, directly or via a helper function, or illegal `head()`/`body()`/`html()` nesting |
| [W114](../errors.md#w114) | invalid HTML5/SVG parent–child, ancestor–descendant, namespace, or ordering nesting (including through helper functions) |
| [W115](../errors.md#w115) | a handler whose event can't start on its element or anything inside it: `onfocus` on a `div`, `onclick` on a disabled button |
| [W116](../errors.md#w116) | a native listener whose `stopPropagation()` keeps events from Fia's handlers inside it |
| [W117](../errors.md#w117) | a handler that waits for events from a `Portal`, which renders somewhere else in the document |
| [W118](../errors.md#w118) | `closest()` or `matches()` in a handler, with a selector nothing it covers matches |
| [W119](../errors.md#w119) | two click handlers on one button |
| [W120](../errors.md#w120) | a button in a form that runs its click handler and submits too |
| [W121](../errors.md#w121) | a `document` or `window` listener a component never removes |
| [W122](../errors.md#w122) | an `@fia-allow` comment with no reason, or with nothing to allow |
| [W123](../errors.md#w123) | `className.includes("main")`, which finds text and not a class, and `classList.contains()` whose answer is always the same |
| [W124](../errors.md#w124) | `query()`, `queryAll()` or `closest()` for an element, id or class nothing in the project creates |
| [W125](../errors.md#w125) | `querySelector()`, `getElementById()` and the DOM's other lookups, whose `null` is easy to miss |
| [W126](../errors.md#w126) | `fetch()`, which gives a 404 or a 500 as a normal answer |
| [W127](../errors.md#w127) | `query()` or `queryAll()` at a time when nothing it looks for is on the page: it was removed before, or isn't there yet |
| [W128](../errors.md#w128) | `remove()` on an element in its own children callback, before it has its place |
| [W129](../errors.md#w129) | anything read from, changed in or listened to on an element that was removed and is never put back |
| [W201](../errors.md#w201), [W202](../errors.md#w202) | an image, image button, drawing, `object` or `embed` with no text alternative, or with a file name as one |
| [W251](../errors.md#w251) | alt text that repeats the link, button or caption it is in |
| [W249](../errors.md#w249) | words a quick fix wrote for you to replace, such as `"Say what it does"` |
| [W203](../errors.md#w203), [W204](../errors.md#w204) | a button, `summary` or link that has, or may have, no accessible name |
| [W205](../errors.md#w205) | a form field that has, or may have, no label |
| [W206](../errors.md#w206), [W211](../errors.md#w211), [W232](../errors.md#w232) | a frame, heading, dialog or custom widget that has, or may have, no name |
| [W207](../errors.md#w207)–[W209](../errors.md#w209), [W231](../errors.md#w231), [W234](../errors.md#w234) | a page without a title, `main` or `h1`, or a `lang` that isn't a language; for an app that calls `mount()`, its `index.html` |
| [W215](../errors.md#w215), [W216](../errors.md#w216), [W220](../errors.md#w220), [W226](../errors.md#w226), [W229](../errors.md#w229) | in markup and elements made by hand, what the types reject in Fia's own: a role or ARIA attribute that doesn't exist, a role without its state, a positive `tabindex`, sound that starts by itself, `marquee` |
| [W250](../errors.md#w250) | content of a page outside `main`, `header`, `nav`, `aside` and `footer` |
| [W210](../errors.md#w210) | heading order (`h2`–`h6` before `h1`, or skipped levels like `h1` → `h3`), across nested elements, control flow, and imported helpers |
| [W223](../errors.md#w223) | an interactive control nested inside `<a>` or `<button>`, directly or through helper functions |
| [W213](../errors.md#w213), [W225](../errors.md#w225), [W227](../errors.md#w227), [W228](../errors.md#w228) | a table without headers or with an empty one, a video without captions, a page that can't be zoomed or refreshes itself |
| [W214](../errors.md#w214), [W217](../errors.md#w217), [W241](../errors.md#w241) | an id used twice, a reference to an id nothing has, a label for nothing |
| [W236](../errors.md#w236), [W242](../errors.md#w242) | a role the element can't have or ARIA has withdrawn, a link to nowhere or to an id nothing has |
| [W218](../errors.md#w218) | a control that can take focus while hidden from screen readers |
| [W252](../errors.md#w252) | a box that scrolls and has nothing in it a keyboard can get to |
| [W253](../errors.md#w253), [W254](../errors.md#w254) | a control that doesn't say whether it is on, or says it is disabled and still acts |
| [W255](../errors.md#w255), [W256](../errors.md#w256) | a button that takes focus with it when it goes, a dialog that doesn't take focus or close on Escape |
| [W257](../errors.md#w257), [W258](../errors.md#w258) | an error its field doesn't point at, a message no screen reader reads out |
| [W259](../errors.md#w259), [W260](../errors.md#w260), [W261](../errors.md#w261) | Tab that doesn't leave an element, a timer that leaves the page or takes a control away, something that moves and can't be paused |
| [W262](../errors.md#w262), [W263](../errors.md#w263) | a gesture for two fingers only, a field that leaves the page or sends the form on focus or change |
| [W264](../errors.md#w264), [W265](../errors.md#w265) | a password that can't be pasted or filled in, something shown on hover that Escape doesn't close |
| [W222](../errors.md#w222), [W224](../errors.md#w224) | CSS that removes the focus outline, or makes text unreadable |
| [W266](../errors.md#w266), [W273](../errors.md#w273), [W274](../errors.md#w274) | content only `:hover` shows, controls shown in another order than Tab goes through them, a bar over what has focus |
| [W267](../errors.md#w267), [W268](../errors.md#w268), [W275](../errors.md#w275) | a field whose edges can't be seen, a link in a text that only its color tells apart, something too small to press |
| [W269](../errors.md#w269), [W270](../errors.md#w270), [W271](../errors.md#w271) | text that zooming doesn't make larger, a box wider than a small screen, text that is cut off |
| [W272](../errors.md#w272) | an animation that flashes |
| [W233](../errors.md#w233) | an accessible name that leaves out the text people see |
| [W235](../errors.md#w235) | more than one guaranteed level-1 heading (`<h1>`, or `role: "heading"` with `ariaLevel: 1`) rendered together across nested elements and imported helpers |

The error-first rules (`W109`, `W110`, `W111`, `W125`, `W126`) are on by default. Set `"strictErrors": false` in [`fia-analyzer.json`](#fia-check-config) to allow `throw`, `try`/`catch`, `fetch()` and the DOM's own lookups.

```text
src/App.ts:12:7 - error W104: [Fia W104] count.value is read once while rendering, so p() shows its first value and never updates. Pass the signal itself (count), or derive the value: $(() => ...count.value...). See https://o-sofos.github.io/fia/#/errors#w104
```

The `W1xx` and `P3xx` rules only report what they can prove from the source, so correct code never fails them. The accessibility rules are [stricter](#names). A read in a handler, a computed, an effect, `Show`'s condition or `untrack` isn't reported, because those run later or again, or read once on purpose; a function is judged by where it is called. All `fia-analyzer` rules run strictly at compile time with **zero runtime overhead** in production bundles; `enableDiagnostics()` from `fia/dev` still catches the cases the source alone can't show.

### Valid DOM nesting & implicit scopes {#dom-nesting}

Fia validates HTML5 and SVG 2 structure at compile time without requiring explicit scope parameters or changing your code:

- **Implicit `<head>` scopes (`W113`).** `title()`, `base()`, `meta()`, and `link()` are only valid inside `head(() => ...)` (microdata `itemProp` is allowed in `body()`), and `head()`, `body()`, and `html()` cannot be illegally nested. Extracted helper functions (e.g. `function seo() { title(...); }`) are inferred automatically via call-graph propagation, with no error on the helper itself.
- **Parent–child, ancestor–descendant & namespace rules (`W114`, `W223`).** `fia-analyzer` enforces direct-child allowlists (`ul`/`ol`/`dl`/`table`/`tr`/`select`/`optgroup`/`picture`/`hgroup`/`head`/`svgFilter`/`svgClipPath`), orphan checks (`li`, `td`, `th`, `option`, `summary`, `legend`, `source`, `stop`, `feMergeNode`, …), phrasing-only and `<p>` auto-closing rules (including transparent `<a>`/`<ins>`/`<del>` pass-through), forbidden ancestors (`form`, `a`, `button`, headings, `label`, `header`/`footer`/`main`), nested interactive controls (`W223`), HTML↔SVG boundaries (`svg()` vs `svgForeignObject()`), and ordering/cardinality (`summary`, `legend`, `figcaption`, `source`/`img`, `caption`/`thead`/`tfoot`). Checks propagate through helper functions and reset cleanly at `Portal()`, `template()`, and `svgForeignObject()`.
- **Project-wide heading order & single `<h1>` (`W210`, `W235`).** Tracks heading hierarchy across nested elements (`mount`, `body`, `main`, `div`, …), control flow (`Show`, `Match`, `Each`, `Catch`, `if/else`, `switch`, ternaries), static `role: "heading"` + `ariaLevel`, and imported helpers across files. Catches `h2`–`h6` before `h1`, skipped levels (`h1` → `h3`), and duplicate guaranteed `<h1>`s without flagging mutually exclusive branches.
- **Strict element-level type locks.** `textarea`, `title`, `style`, and `script` reject child callbacks directly in `tsc`, `colgroup` rejects children when `span` is set, and `h1`–`h6` reject empty calls.

Because invalid HTML is silently rewritten by the browser parser during SSR/prerendering, catching these at compile time prevents `W108` hydration mismatches, broken layouts, and inaccessible controls before the code runs.

### Events that can't work {#events}

For every handler, `fia-analyzer` works out where it is attached, how its event travels, and which rendered elements it can start on. It follows components, their callbacks, branches, lists and portals, and it runs the handler's own code to see which events it stops and which elements it looks for. So it knows that this is right, with one handler for every item:

```ts
declare function remove(id: string): void; // @hide
const items = $(Mut(["a", "b"]));
ul({
  onclick: (event) => {
    const hit = closest("button", event.target);
    if (hit.ok) remove(hit.value.dataset["id"] ?? "");
  },
}, () => {
  Each(() => items, (id) => li(() => button("Delete", { ariaLabel: `Delete ${id}`, "data-id": id })));
});
```

and reports a handler nothing can reach (`W115`), one an inner listener silences (`W116`), one whose events come from a `Portal` (`W117`), and one that looks for an element that isn't there (`W118`). Buttons get three more checks: that something handles the click (`W112`), that only one handler does (`W119`), and that it doesn't submit a form by accident (`W120`).

### Names and labels {#names}

Every button, link, field, image, frame, heading and dialog needs a name that assistive technology can announce. For these rules `fia-analyzer` doesn't wait for a proven mistake: it asks for proof that the name is there. TypeScript treats `undefined` the same way. Code passes when the source shows the name, and otherwise the error says what is missing:

```ts
declare const user: { name: string; nickname?: string }; // @hide
declare function open(): void; // @hide
const photo = () => img("/ada.png", ""); // @hide
button(user.name, open); // ✅ a string is your text
button({ ariaLabel: user.nickname ?? "", onclick: open }, photo); // ❌ W203: silences the compiler, not the problem
button({ ariaLabel: user.nickname ?? user.name, onclick: open }, photo); // ✅
```

```text
src/Card.ts:4:1 - error W203: [Fia W203] Can't prove that button() has an accessible name: aria-label may be empty. Give it text (button("Save", save)), or ariaLabel when it shows only an icon. (WCAG 4.1.2) ...
```

It computes names as browsers do, from labels, `ariaLabelledBy`, `ariaLabel`, alt text and content, and follows them through your components. When a component leaves the name to its caller, the call that doesn't give one is reported, not the component:

```ts
function IconButton(name: string, onPress: () => void) {
  button({ ariaLabel: name, onclick: onPress }, () => span("×", { ariaHidden: true }));
}
function SearchBox() {
  input({ type: "search" });
}
function App() {
  IconButton("Close", () => {});
  IconButton("", () => {}); // ❌ W203: no name
  label(() => { span("Search"); SearchBox(); });
  SearchBox(); // ❌ W205: no label around this one
}
```

An empty string is a mistake, except as the `alt` of a decorative image. A `string` counts as text, because no compiler can tell whether it is a good name: [check that by hand](accessibility.md#by-hand).

Sometimes you know something the source can't show. Say so in a comment on the line above, with the rule and the reason:

```ts
declare const iconFont: (el: Element) => void; // @hide
declare function save(): void; // @hide
// @fia-allow W203: the icon font gives each icon an accessible name
button({ onclick: save }, (el) => iconFont(el));
```

An `@fia-allow` with no reason, or with nothing left to allow, is an error itself ([W122](../errors.md#w122)). To adopt the rules step by step in an existing app, pass `accessibility: "proven"` to `check()`: it then reports only names that are certainly missing.

### What only you can judge {#review}

A tool can see that a link has text, and not whether "click here" helps anyone. With `"review": true` in [`fia-analyzer.json`](#fia-check-config), it also points at places where a person should look:

| Code | Asks about |
|---|---|
| [W276](../errors.md#w276), [W277](../errors.md#w277), [W278](../errors.md#w278) | a link that says "click here", controls that all have the same name, a name that is only a symbol |
| [W279](../errors.md#w279) | words in another language than the page |
| [W280](../errors.md#w280), [W281](../errors.md#w281) | alt text that may not describe the image, a canvas, sound or video with no alternative |
| [W282](../errors.md#w282), [W283](../errors.md#w283) | text that only looks like a heading or a list, choices with no question |
| [W284](../errors.md#w284), [W285](../errors.md#w285) | a label and a field that disagree, a field that browsers could fill in |
| [W286](../errors.md#w286), [W287](../errors.md#w287) | instructions that take seeing the page, a Tab stop at plain text |
| [W288](../errors.md#w288), [W289](../errors.md#w289) | a message that is gone in seconds, a title any page could have |

```text
src/Files.ts:9:5 - review W277: [Fia W277] button() is called "Delete" for every item of a list, so by ear, or by voice, one can't be told from the next. ...
```

These are questions, never errors, so the check passes with them. Apps made with `bun create fia` have the setting on. To make one count, give its code a level in `rules`. If your own script calls `check()`, turn the option on and fail only on the rest:

```ts nocheck
const problems = await check({ api, SyntaxKind, project: "tsconfig.json", review: true });
for (const problem of problems) console.error(formatProblem(problem, process.cwd()));
if (problems.some((problem) => problem.review !== true)) process.exit(1);
```

When the answer is "it's fine", an `@fia-allow` comment with the reason settles the question for the next reader too.

### Roles, ids and pages {#structure}

The same strictness holds for structure. A `tab` must be in a `tablist`, a `listbox` must have options, an ARIA attribute must fit its element's role, and everything `ariaControls`, `ariaDescribedBy` or `htmlFor` points at must exist. The rules come from [WAI-ARIA 1.2](https://www.w3.org/TR/wai-aria-1.2/) and [ARIA in HTML](https://www.w3.org/TR/html-aria/). Ids are compared by what they are made of, so tabs and their panels may come from two lists:

```ts
declare const tabs: readonly { id: string; name: string }[]; // @hide
declare function select(id: string): void; // @hide
declare function moveWithArrows(e: KeyboardEvent): void; // @hide
div({ role: "tablist", ariaLabel: "Account", onkeydown: moveWithArrows }, () => {
  Each(tabs, (t) => button(t.name, { role: "tab", id: `tab-${t.id}`, ariaControls: `panel-${t.id}` }, () => select(t.id)));
});
Each(tabs, (t) => div({ role: "tabpanel", id: `panel-${t.id}`, ariaLabelledBy: `tab-${t.id}` }, () => p(t.name)));
```

### Mouse and keyboard {#keyboard}

Every handler is run for each element its event can start on, following `closest()`, `matches()` and the functions it calls, to see what it changes. If a pointer can change something and no key, focus or submitted form can, that is an error. Event delegation passes, because Enter on a button is a click that bubbles:

```ts
declare const files: readonly { id: string; name: string }[]; // @hide
declare function open(id: string): void; // @hide
ul({
  onclick: (e) => {
    const row = closest("li", e.target);
    if (row.ok) open(row.value.id);
  },
}, () => {
  Each(files, (file) => {
    li({ id: file.id }, () => {
      button(file.name); // without a button here, no key opens the row: W219
    });
  });
});
```

The same analysis finds actions that need a hover ([W244](../errors.md#w244)), a press with no way back ([W245](../errors.md#w245)) or a drag ([W247](../errors.md#w247)), one-letter shortcuts for the whole page ([W246](../errors.md#w246)), and custom widgets without their arrow keys ([W248](../errors.md#w248)). A click listener on `document` isn't checked: the source rarely says what it is about.

### Colours and focus {#colours}

Colours, sizes and focus outlines mostly live in CSS. The check reads your `style` props, your `style()` rules, and the CSS files your app imports (`import "./style.css"`) or links to with a relative path, when your own script gives `check()` a `readFile`: the command always does. It works out what applies to each element: which rule wins, nesting, `@layer`, `@media`, custom properties and dark mode. An element with a class none of that CSS mentions, as with Tailwind, is left to the [audit](accessibility.md), which looks at the rendered page.

### Code that works but is slow {#fia-check-performance}

`fia-analyzer` also fails the build on code that is correct but provably slow, and says what to change:

| Code | It reports |
|---|---|
| [P301](../errors.md#p301) | `delete obj.key` on a property the type declares: V8 then stores the object as a dictionary, and every later property access on it is slower |
| [P302](../errors.md#p302) | a signal or store property read on every iteration of a loop, or every call of a `.map()`-style callback, inside an effect or computed, though nothing the loop runs could write a signal |

Each rule is there because the slowdown was measured, in V8 (Chrome, Edge, Node) and JavaScriptCore (Safari, Bun), not because a style guide says so; the errors page gives the numbers. Most engine slowdowns depend on values the source can't show (whether a number stays a small integer, how many object shapes reach one call), so `fia-analyzer` doesn't guess at those.

### The `fia-analyzer` command {#fia-check-command}

Apps made with `bun create fia` run it in `bun run check`, between `tsc` and the tests, and on its own with `bun run analyze`. To add it to another project, save this script:

```ts nocheck
// scripts/fia-analyzer.ts: run with `bun scripts/fia-analyzer.ts` after `tsc --noEmit`
import * as fs from "node:fs/promises";
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { run } from "@fia/core/analyzer";

process.exitCode = await run({ API, SyntaxKind, fs, cwd: process.cwd(), argv: process.argv.slice(2) });
```

| Option | What it does |
|---|---|
| `--fix` | Makes every change that is safe without a second look (the ones printed as `fix:`), then checks again |
| `--project <tsconfig>` | Checks this project instead of `tsconfig.json`; repeat it for several |
| `--config <file>` | Reads the [settings](#fia-check-config) from another file |
| `--format text\|json\|sarif` | Prints the problems for people, for a program, or for [code scanning](#fia-check-ci) |
| `--output <file>` | Writes that format to a file, and prints text |
| `--update-baseline` | Accepts today's problems, so that [only new ones fail](#fia-check-baseline) |
| `--no-baseline` | Reports the accepted ones too |
| `--components` | For a package: writes the [summary of its components](#fia-check-packages) that the apps using it need |

It ends with `0` when there are no errors, `1` when there are, and `2` when it couldn't check, as for an unknown option or a mistake in the settings.

`--fix` leaves a `possible fix:` alone, because it takes your judgement: what an image shows, or which of two changes you meant. Two safe fixes that touch the same code are made one after the other, never half of each.

### Settings {#fia-check-config}

Without settings, every rule is an error, and [questions](#review) aren't asked. To change that, put a `fia-analyzer.json` next to your `tsconfig.json`. Its paths are relative to the folder it is in.

```json
{
  "projects": ["tsconfig.json", "admin/tsconfig.json"],
  "exclude": ["src/generated", "**/*.stories.ts"],
  "pages": ["index.html"],
  "rules": { "P302": "warning", "W110": "off" }
}
```

| Setting | Default | |
|---|---|---|
| `projects` | `["tsconfig.json"]` | The projects to check |
| `exclude` | `[]` | Files, folders and patterns to leave out. `*` stands for part of a name, `**` for any folders |
| `accessibility` | `"strict"` | `"proven"` reports only the accessibility mistakes the source proves |
| `review` | `false` | `true` also [asks about](#review) what only a person can judge. The questions are printed and never fail the check |
| `strictErrors` | `true` | `false` allows `throw`, `try`/`catch`, `fetch()` and the DOM's own lookups |
| `pages` | `[]` | The HTML files your app is mounted into, so that lookups are compared with their elements too ([W124](../errors.md#w124), [W127](../errors.md#w127)) |
| `components` | the manifest's `exports` | For a package: the TypeScript file of each entry point, for [`--components`](#fia-check-packages) |
| `rules` | `{}` | `"error"`, `"warning"` or `"off"` for single codes. A warning is printed and doesn't fail the check |

A misspelt setting or code is an error, not something that is skipped. And the summary of every run names what is off or left out, so a check that passes says what it passed:

```text
fia-analyzer: no problems in 14 files
  off: W110
  excluded: 3 files
```

To allow one accessibility problem in one place, use a [`@fia-allow` comment](../errors.md#w122) rather than turning the rule off.

### An app that already has problems {#fia-check-baseline}

Turn the check on today and fix the old problems later: `--update-baseline` writes the present ones to `fia-analyzer.baseline.json`. Commit that file. From then on only new problems fail, and the summary counts the known ones:

```text
fia-analyzer: no problems in 212 files
  known: 48 more problems in fia-analyzer.baseline.json
```

A problem is known by its file, its code and the source it is about, so it stays known when lines move above it. If a file gets a second problem just like a known one, both are reported, because nothing says which is new. When you have fixed some, the summary says how many are gone: run `--update-baseline` again to take them out, so that they can't come back unnoticed.

### Components from a package {#fia-check-packages}

A package ships declaration files, which say what a component takes and not what it renders. `PrimaryButton("")` type-checks, and is a button without a name. So that the check can see it, a package can publish a summary of its components, and an app's check then follows them as it follows the app's own: names, nesting, signals read once, events.

**In an app** there is nothing to set up. The command and the editor read the summary of each package you import from. A problem is reported at your call, because that is the code you can change:

```text
src/App.ts:12:5 - error W203: [Fia W203] PrimaryButton() → button() has no accessible name. …
```

A package without a summary stays [not seen](#fia-check-coverage), and the check says so. So does one whose summary is for another version than the one installed: it is left out rather than trusted.

**In a package of components**, write the summary just before you publish, after the version is set:

```json
{
  "scripts": { "prepack": "bun scripts/fia-analyzer.ts --components" },
  "files": ["dist", "fia-analyzer.components.json"]
}
```

```text
fia-analyzer: no problems in 24 files
  wrote: fia-analyzer.components.json, with 31 exports of 2 entry points
```

- It is written only when your own check has no errors, because an app can't fix a mistake inside your component. One you allowed with [`@fia-allow`](../errors.md#w122) or accepted in a baseline counts as settled, and the apps don't hear of it. What your component leaves to its caller, such as a label it is passed, is checked in the app.
- The entry points come from the `exports` of `jsr.json`, `deno.json` or `package.json`, where those name TypeScript files. If yours name what was built, say which files they come from in `fia-analyzer.json`: `"components": { ".": "src/index.ts", "./icons": "src/icons.ts" }`.
- Publish the file: add it to `files` in `package.json`, or to `publish.include` in `jsr.json`. The command says so when it's missing. No bundle includes it, so it costs your users nothing in the browser.
- It holds the code of your components and of what they use, without comments and types, and no path outside the package. That is about what your compiled files hold, so don't publish it for a package whose code you hide.
- What a package takes from another package is looked up where that one is installed, in its own summary.

For a build script of your own, `summarizeComponents()` gives a `ComponentSummary` with the text to write. It takes the same compiler API as `check()`:

```ts
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { summarizeComponents, type SummarizeOptions } from "@fia/core/analyzer";

const api = new API({ cwd: "/ui" });
const options: SummarizeOptions = {
  api, SyntaxKind, project: "tsconfig.json",
  root: "/ui", entries: { ".": "/ui/src/index.ts" }, versions: ["1.4.0"],
};
const { text, components } = await summarizeComponents(options);
await api.close();
console.log(`${components.length} components in ${text.length} characters`);
```

### In CI {#fia-check-ci}

`bun run check` is enough to stop a mistake. To see the problems on the lines of a pull request, upload them to GitHub's code scanning as [SARIF](https://docs.github.com/en/code-security/reference/code-scanning/sarif-files/sarif-support):

```yaml
- run: bun run analyze --format sarif --output fia.sarif
- uses: github/codeql-action/upload-sarif@v4
  if: ${{ !cancelled() }}
  with:
    sarif_file: fia.sarif
```

The job needs the `security-events: write` permission. Run the command at the root of the repository, with `--config app/fia-analyzer.json` for an app in a folder, so that GitHub finds the files. Known problems are in the file too, marked as suppressed.

`--format json` is for your own tools. It has every problem with its level, place, message and fixes, and the calls the check couldn't follow. Its `version` changes only when a field changes its meaning or goes away.

### From your own code {#fia-check-api}

`checkProject()` gives you the problems themselves, for a tool the command doesn't cover:

```ts
import { readFile } from "node:fs/promises";
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { checkProject, formatProblem, formatSummary, type CheckCode } from "@fia/core/analyzer";

const stale: CheckCode = "W104";
const api = new API({ cwd: "." });
const report = await checkProject({
  api, SyntaxKind, project: "tsconfig.json",
  exclude: (file) => file.includes("/legacy/"),
  readFile: (file) => readFile(file, "utf8"), // the CSS files your app imports, and its index.html
});
await api.close();

for (const problem of report.problems) if (problem.code === stale) console.error(formatProblem(problem));
console.log(formatSummary(report));
```

The command always reads those files. A script of your own that calls `checkProject()` without `readFile` keeps working, and doesn't check them until you add that line.

The same line lets it follow the components of packages. `report.packages` then has a `CheckPackage` for each package whose summary it used, or found and couldn't use, with the reason.

### What it didn't see {#fia-check-coverage}

No problems means none in the code it could follow, so the summary says how much that was:

```text
fia-analyzer: no problems in 14 files
  not seen: the content of 2 calls the project's source doesn't show: Icon, Chart (first at src/App.ts:12:5)
  not used: the component summary of @acme/ui, which is for version 1.3.0, and 1.4.0 is installed
```

Lookups that only an HTML file, content set as `innerHTML` or a package could answer are listed too, as `not checked` ([W124](../errors.md#w124)). `report.lookups` has every one as a `CheckLookup`, and [`pages`](#fia-check-config) takes the HTML files your app is mounted into, so those are checked as well. An element of an `index.html` the check finds by itself counts as created. A lookup that isn't answered there stays listed until you set `pages`, as only you know whether there are other pages.

A call is listed when it may render something and its source isn't in the project, such as a component from a package that publishes no [summary](#fia-check-packages), or when the components around it nest more than about sixty deep or render many thousands of elements. A mistake behind such a call isn't reported, so check that part in the running page with the [accessibility audit](accessibility.md). `report.unfollowed` has every one, with its place. `check()` returns the problems alone.

A `tsconfig.json` with no files of its own, only `references`, is an error rather than a pass. List the projects it refers to in [`projects`](#fia-check-config) instead. A project that has files *and* references is checked for its own files only; the summary's file count shows it.

Before 0.15 the import was `@fia/core/check`. That name still works, with the same exports, but new code should use `@fia/core/analyzer`.

Fia doesn't depend on TypeScript: you pass in the compiler's API, which your project already has. `run()` and `check()` take TypeScript 7.0's API (`typescript/unstable/async` and `typescript/unstable/ast`, as above) or 7.1's, which moved to `typescript/async` and `typescript/ast`: on 7.1, change the two import paths and nothing else. The [errors page](../errors.md#caught-by) lists, for every code, whether the compiler, `fia-analyzer` or only the running app catches it.

### In your editor {#fia-check-editor}

The [Fia extension for VS Code](https://github.com/o-sofos/fia/tree/main/vscode-fia) shows the same problems as you type. Each one is underlined on the exact code, with the fix in the hover and the code linking to its errors-page entry. Accessibility problems are errors, mistakes are warnings and slow spots are information, and so are [questions for you](#review); settings change each, and `fia.check.review` turns the questions off. The project's [`fia-analyzer.json`](#fia-check-config) applies here too, so what is off for the command is off in the editor. Problems the baseline knows still show, since the file you have open is a good place to fix them.

- **Copy the answer**: the hover of a problem shows your own line with the fix in it, and the example from the code's entry on the [errors page](../errors.md), each with a **Copy** link.
- **Quick fixes** write the change for you: pass the signal instead of its value, put an `li()` in a `ul()`, remove a listener with its component, move focus between tabs with the arrow keys. Where a fix needs your words, such as alt text, it puts the cursor on them, and the words it wrote are an error ([W249](../errors.md#w249)) until you replace them. `"source.fixAll.fia"` in `editor.codeActionsOnSave` applies the ones that need no judgement.
- **When only you can decide**, such as what a drag does without a mouse (W247), there is no edit to offer. Every problem's quick fix menu can still copy an example of correct code. For an accessibility rule it can also add the [`// @fia-allow`](#names) comment.
- **Related places**: an error about two pieces of code links to the other one, such as the `form()` around a button, or the value that may be `undefined`.
- **Classes as you type**: a `classList` call suggests the classes the element has at that point, or for `add()` the ones it doesn't have ([how](#dom)).
- **Hover an element** for its role, its accessible name and where the name comes from: `<button> · role button · name "Remove …", from its text`.
- **Hover a handler** (`onclick`, the function passed to `button()`, or `addEventListener`) to see which elements it hears the event from, which control reaches it from the keyboard, and what stops the event on the way.

It runs on the language server of the [TypeScript 7 extension](https://marketplace.visualstudio.com/items?itemName=TypeScriptTeam.native-preview), version 1.1 or later, the server that already gives you completions and type errors. So it sees your unsaved changes and starts no second compiler. TypeScript 7 has no in-editor plugins, which is why this is an extension rather than a `tsconfig.json` entry. It needs TypeScript 7.1 or later as the editor's TypeScript version. The TypeScript 7 extension's bundled version is recent enough, and your project can keep building with 7.0.

Every other editor tool can do the same with `checkFile()`. It checks one file of a project the language server already has open. Keep a `CheckCache` for each project: a check after a keystroke then reads only what the keystroke changed.

```ts nocheck
import { API } from "typescript/async";
import { SyntaxKind } from "typescript/ast";
import { CheckCache, checkFile } from "@fia/core/analyzer";

const cache = new CheckCache();
// The pipe comes from the language server's custom/initializeAPISession request
const api = await API.fromLSPConnection({ pipe });
// Naming the file in openFiles brings the editor's latest changes to it into the snapshot
const snapshot = await api.getCurrentLanguageServerSnapshot({ openFiles: [fileName] });
const project = await snapshot.getDefaultProjectForFile(fileName);
const problems = project ? await checkFile({ project, SyntaxKind, file: fileName, cache }) : [];
await snapshot.dispose();
```

Each problem has `line`, `column`, `endLine` and `endColumn` (1-based, the end just past the code), so an editor can underline exactly the code it is about. `related` lists the other code it is about. `fixes` lists the changes that settle it as `CheckFix` objects, each marked `"safe"` to apply as it is or `"needs-input"`; `applyEdits()` writes them into the file's text. `explain()` takes a position and returns what a hover shows, and `classNamesAt()` the classes to suggest in a `classList` call.
