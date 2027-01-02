# Coding agents

This page is for anyone who has an AI coding agent write Fia code. It covers where an agent finds the docs, the instructions to put in your repository, and the loop an agent should follow. Nothing here depends on a particular agent, model or vendor: it works with any tool that can read files or fetch a URL and run a command.

Fia suits agents well. There's no compiler step or framework runtime to reason about, the API is small, and the types reject most UI mistakes before the code runs, so `tsc` gives an agent fast, precise feedback.

## Give it the docs

Agents trained mostly on React and similar libraries will guess at Fia from habit. Give yours the docs before it writes code. To have it port an existing app, point it at the migration guide too: from [React](migrate/from-react.md), [Vue](migrate/from-vue.md) or [Solid](migrate/from-solid.md).

| Source | What it is | Use it when |
|---|---|---|
| [`llms.txt`](https://o-sofos.github.io/fia/llms.txt) | An index: one line per page, each linking to the page's Markdown | The agent fetches pages on demand |
| [`llms-full.txt`](https://o-sofos.github.io/fia/llms-full.txt) | Every page in one Markdown file, with the API reference | The agent should read everything once |
| The installed package | Fia's type declarations, with the same JSDoc as the [API reference](../../../docs/api.md) | The project pins a version other than the latest |

The site always describes the latest version; `llms.txt` states which one. Fia is before 1.0 and APIs can change between minor versions, so when the project's installed version differs, the installed types win.

For an agent without web access, keep a copy in the repository and point at it from your instructions:

```bash
curl -o docs/fia.md https://o-sofos.github.io/fia/llms-full.txt
```

Refresh it when you update Fia.

## Add instructions to your repository

Most coding agents read an `AGENTS.md` file at the repository root. If yours reads a different file, make that file say "Follow AGENTS.md" (or include the block below in it too), so every agent works from one set of rules.

Paste this block into `AGENTS.md` and adjust the commands at the end to your project:

```md
## UI: Fia (@fia/core)

The UI is built with Fia: signals plus typed element functions. There is no JSX,
no virtual DOM, no hooks and no re-render.

Docs: https://o-sofos.github.io/fia/llms-full.txt (every page as Markdown). Read
it, or at least the "Best practices" page, before writing UI code. If the
installed version of Fia differs from the docs, its type declarations win.

### How Fia works
- Element functions (`div`, `button`, `input`, ...) create an element and append
  it to the current parent. `div(() => { ... })` nests: everything created in the
  callback goes inside the div.
- A component is a function that runs once and returns its root element.
  Bindings update the DOM afterwards; nothing re-renders.
- State is read-only by default: `$(0)` and `$({ ... })` can't be written.
  `$(Mut(0))` is a writable signal, `$(obj, "key")` makes only `key` writable,
  `$(Mut(obj))` makes every top-level key writable.
- `$(() => ...)` is a computed value, `$e(() => ...)` an effect, `batch(fn)` groups
  writes, `onCleanup(fn)` releases what a scope started.
- `Show`, `Each` and `Match` render structure that changes with state. Plain
  `if` and `for` render structure that doesn't.

### Rules
- No JSX, no hooks, no virtual-DOM patterns. Never rebuild elements in an
  effect: bind the one property that changes.
- Pass signals to elements, not their values: `p(count)` or
  ``p($(() => `Total: ${count.value}`))``. `p(count.value)` renders a constant.
- Read store keys where they're used (`store.name` in the binding). Don't
  destructure stores.
- A store writes through to the object it's made from: make it from a copy
  (`$({ ...DEFAULTS }, "size")`), never from a shared constant.
- Derive values with `$(() => ...)`. Never keep one signal in sync with another
  through an effect, and never write a signal in an effect that reads it.
- Use `$e` only for side effects (storage, network, timers, imperative APIs).
  Give timers, listeners and subscriptions an `onCleanup`.
- A type error on a write means the state isn't declared mutable: opt in where
  it's declared. Never write `any` (`: any`, `as any`, or an untyped parameter
  that is implicitly `any`) or `@ts-ignore`: use the real type, or `unknown`
  and narrow it. Treat type errors like Rust compiler errors: fix the cause.
- `items[i]` and `record[key]` are `T | undefined`: handle the missing case
  with a check, `??`, or a default when destructuring. Use `!` only where a
  loop bound proves the index is in range.
- Look elements up with `query("button#save")`, `queryAll("li", list)` and
  `closest("li", e.target)`, never `querySelector` or `getElementById` (`W125`).
  They give a `Result` typed by the selector's tag: check `.ok`. Look only for
  what the app renders (`W124`), while it is on the page (`W127`), and test
  classes with `classList.contains()`, not `className.includes()` (`W123`).
  Dynamic classes go in a string or an array, not in an object's key:
  ``class: `item item-${i}` ``.
- An element gets its place when its children callback has ended. Call
  `remove()` on it after that: on what the call returns, or in `onMount`
  (`W128`). Don't read, change or listen to an element you removed for good
  (`W129`).
- Handlers go in props (`onclick: save`). `button`, `summary`, `option` and
  `optgroup` also take a click handler after the text: `button("Save", save)`
  or `button("Save", props, save)`. A handler is a function, never a signal.
- Text elements are **text-first, props-second**: `p("Text", props)`. Passing
  text or a signal after props (`p(props, "Text")`, `p(props, signal)`) is
  invalid — the second argument after props must be a children callback.
- Preferred typed shorthands: `a("#link", "Text", props)`, `button("Text", props)`,
  `h1("Text", props)`, `p("Text", props)`.
- `class` and `className` are identical in type and runtime behavior
  (`className` aliases `class`). Both accept `Bindable<string>`,
  `Bindable<string[]>`, or `Record<string, Bindable<boolean>>` — reactive
  signals work on either (`class: $(() => active.value ? "on" : "")` or
  `class: { on: active }`).

### Element overloads
| Element | Overloads |
|---|---|
| `a` | `a(children)`, `a(href, text)`, `a(props)`, `a(props, children)`, `a(href, text, props)` |
| `button` | `button(children)`, `button(text)`, `button(text, onclick)`, `button(props)`, `button(props, children)`, `button(text, props)`, `button(text, props, onclick)` |
| `h1`, `p`, `span`, `div` | `el()`, `el(children)`, `el(text)`, `el(text, children)`, `el(props)`, `el(props, children)`, `el(text, props)`, `el(text, props, children)` |

`a(href, props)` is not in the TypeScript overloads; pass `href` inside `props`
(`a({ href, class: "nav" }, () => ...)`). For `button`, a function after text
is the click handler — use `button(props, () => ...)` for child elements.

### Accessibility (WCAG 2.2 AA) & valid DOM nesting
- Use `button` for actions and `a` for navigation. `onclick` on a container is
  only for clicks on the controls inside it: one handler for a list, with a
  `button` in every item (`W219`). A clickable card needs its title to be a
  button or link.
- What a pointer does, a key must do too: nothing only on hover (`W244`) or by
  dragging (`W247`), act on `onclick` and not `onmousedown` (`W245`), and no
  one-letter shortcuts on `document` (`W246`). A `tablist`, `listbox`, `menu` or
  `slider` handles its arrow keys (`W248`); buttons with `ariaPressed`, `select`
  and `input({ type: "range" })` have theirs.
- Events: in a `form`, give a `button` that isn't for submitting `type:
  "button"` (`W120`). Prefer `on*` props to `addEventListener`: a native
  `stopPropagation()` silences Fia's handlers inside (`W116`). Remove `document`
  and `window` listeners in `onCleanup` (`W121`).
- `fia-analyzer` rejects what it can't prove accessible: a name that may be
  empty or missing needs a real fallback (`user.nick ?? user.name`, not `?? ""`). Fix the cause; don't
  add `// @fia-allow`.
- Give every input a `label` (`W205`), icon-only buttons an `ariaLabel`
  (`W203`), dialogs a name (`W232`), every `iframe` a `title`, and every `img`
  real `alt` text (`""` only if decorative). An `svg` is either `ariaHidden:
  true` or `role: "img"` with an `ariaLabel` (`W201`).
- Prefer native elements to roles. With roles, `fia-analyzer` holds you to the spec:
  `tab` in `tablist` (`W239`, `W240`), ARIA attributes only where the role has
  them (`W238`), `ariaLabel` only on elements that can be named, so not a plain
  `div` or `span` (`W237`), and every id you point at exists (`W217`) and is
  unique, also in lists (`W214`). Links go somewhere: no `href: "#"` (`W242`).
- A page has one `main`, one `h1` and a `title` (`W231`, `W234`, `W209`), and its content is in `main`, `header`, `nav`, `aside` or `footer` (`W250`).
- Build elements with Fia, not with `innerHTML` or `document.createElement()`:
  `fia-analyzer` holds markup in strings to the same rules, and the types can't
  help there. An app that calls `mount()` needs `lang`, a `<title>` and a `main`
  in its `index.html` or its components. `fia build` stops at accessibility
  problems in the page it prerenders (`E107`): fix them.
- Tell screen readers what a click changes. A button that shows and hides
  something has `ariaExpanded: open` and an on/off setting `ariaPressed`
  (`W253`). Use `dialog()` with `showModal()` (`W256`). When a pressed button
  goes away, focus what replaces it (`W255`). A wrong field has `ariaInvalid`,
  and `ariaDescribedBy` pointing at its error (`W257`). Put messages in a
  `role: "status"` (or `"alert"`) element that is always rendered, with the
  `Show` inside it (`W258`).
- Leave people their time and their keys. Never stop Tab without a way out
  (`W259`), leave the page or take away a control on a timer (`W260`), or move
  things nobody can pause (`W261`). Navigate or send a form from a button, not
  from `onfocus` or `onchange` (`W263`). A pinch has buttons too (`W262`).
  Passwords can be pasted and have `autocomplete: "current-password"` or
  `"new-password"` (`W264`). Escape closes what hovering shows (`W265`).
- Let everyone see and reach it. Text has a contrast of 4.5:1, in dark mode too
  (`W224`), and the edges of a field 3:1 (`W267`). Keep the focus outline
  (`W222`) and the underline of links in text (`W268`). What `:hover` shows,
  `:focus-within` shows too (`W266`). Anything to press is 24 by 24 pixels or
  more (`W275`). Size text in `rem`, not `vw` alone (`W269`), and boxes with
  `max-width` and `min-height`, not fixed sizes (`W270`, `W271`). Don't reorder
  controls with `row-reverse` or `order` (`W273`). With a sticky header, set
  `scroll-padding-top` (`W274`). Nothing flashes (`W272`).
- `review` lines from `fia-analyzer` are questions, not errors: read each one and
  improve the code when it is right. Links say where they go, not "click here"
  (`W276`); a button in a list names its item: ``ariaLabel: `Delete ${file.name}` ``
  (`W277`); no name is only a symbol (`W278`); text in another language has `lang`
  (`W279`); radio buttons are in a `fieldset` with a `legend` (`W283`); fields
  about the user have `autocomplete` (`W285`); the `title` names the page (`W289`).
- Keep headings non-empty and in order (`h1` → `h2` → `h3`; never jump from `h1` to `h3` or place `h2` before `h1`, `W210`; one `h1` per page, `W234`).
- Match visible text and `ariaLabel` / `aria-label`: when an element has visible
  text, its accessible name must contain that text (`W233`, Label in Name).
- Keep HTML5/SVG nesting valid: metadata tags (`title`, `base`, `meta`, `link`) inside `head()` (`W113`); no block tags in `p()` or phrasing tags, no bare `tr()` in `table()`, no nested `form()`/`a()`/`button()`, SVG children inside `svg()`, HTML inside `svgForeignObject()` (`W114`); no interactive controls inside `a()`/`button()` (`W223`). `fia-analyzer` enforces these at compile time with zero runtime overhead.
- `Each` keys objects by identity. A key function is for values that collide
  (duplicates); it doesn't keep rows for recreated objects. Never key or
  identify items by index.
- Use `Match` over a union instead of several `Show`s; for a discriminated
  union, `Match(value, "tag", { ... })`.
- `Show`'s branch receives the value narrowed: `Show(() => state.user, (u) =>
  ...)` gives `u: Signal<User>`, so don't add `!`. A type predicate narrows
  further: `Show(value, isAdmin, (admin) => ...)`.
- Replace nested objects and unions as a whole (`state.load = { status:
  "ready", items }`); their own keys are read-only.
- Load async data with `resource(source, (value, signal) => fetchJson(url,
  shape, { signal }))` and render it with `Match(res, "status", { loading,
  ready, error })`. Don't track requests by hand with flags.
- Send requests with `fetchJson(url, shape, options)`, or `fetchOk(url, options)`
  when the answer isn't JSON, never with `fetch()` (`W126`): it gives a 500 as a
  normal answer. `shape` is a type predicate `(value: unknown): value is User`
  that really checks, or a Zod/Valibot schema. Never cast what a server sends.
  Both return a `Result`; `error.kind` is `"status"` (with `error.status`),
  `"network"`, `"timeout"`, `"aborted"`, `"invalid-request"`, `"not-json"` or
  `"wrong-shape"`.
- Expected failures use `Result<T, E>` (`ok`, `err`, `tryCatch`, `tryAsync`):
  handle `!result.ok` (never discard a `Result`; `fia-analyzer` reports `W109`)
  and avoid `throw` / `try`/`catch` in app code (`W110` / `W111`).
- Values many components need (user, theme, services) go through context:
  `createContext<T>(name)` (returns `T | undefined` without a default, `T` with
  one), `provide(key, value, () => ...)`, and `useContext(key)` in the
  component body, never in a handler.

### Inspecting installed declarations
When the website docs and the installed version differ, read the installed
package directly instead of guessing from docs examples:
- Check the installed version: `node -p "require('./node_modules/@fia/core/package.json').version"` (or check `deno.json` / `package.json`).
- Search the element factory declarations: `node_modules/@fia/core` (`AnchorElementFactory`, `InteractiveElementFactory`, `TextElementFactory`, and `GlobalAttributes` for `class`/`className`).

### Testing
- Test components with `@fia/core/testing`: `render(() => App())`, `fire.click(view.get("button"))`, assert on `view.text()`, call `expectAccessible(view)` after each state change, then `view.dispose()`. Wrap stateful tests in `expectNoLeaks`.
- In development, call `enableDiagnostics()` from `@fia/core/dev` and fix every `[Fia W…]` warning, including the accessibility ones (W2xx). To see why something re-ran or leaked in a running page, use `startInspector({ global: "__fia" })` from `@fia/core/devtools` and read `__fia.snapshot()`.

### Before finishing
- `npx tsc --noEmit` passes in strict mode. Fix errors at their cause.
- `fia-analyzer` passes, if the project has one (apps from `bun create fia` run
  `scripts/fia-analyzer.ts` in `bun run check`). It reports, as `W1xx` errors, the
  mistakes that type-check but misbehave, like `p(count.value)`, as `W2xx`
  errors what isn't proven accessible, and as `P3xx` errors code that works but is slow, like a signal read inside a `.map()`
  callback in a computed: read it once before the loop. A `fix:` line under
  an error is a change that is right as it stands: the `--fix` option
  makes them all. Never turn a rule off in `fia-analyzer.json`, or add to its
  baseline, to make an error go away.
- The tests pass: `npm test`.
```

Keep the block short. It's a reminder of the rules an agent most often breaks, not a copy of the docs; the docs link carries the rest.

## The loop

Whatever the tool, an agent writing Fia code should work in this order.

1. **Check the installed types first.** Load `llms-full.txt`, or the pages for the task from `llms.txt`. Compare the version against your installed `@fia/core`; when they differ, inspect the installed declarations (`AnchorElementFactory`, `InteractiveElementFactory`, `TextElementFactory`, `GlobalAttributes`) directly.
2. **Plan the state.** Decide what changes and what's derived before writing elements: which keys are mutable, which values are computed, which unions drive `Match`. This is where most Fia designs go right or wrong.
3. **Skeleton first, then type-check.** Write a small component skeleton using the idioms (components run once, signals go to elements, structure that changes goes through `Show`, `Each` or `Match`) and run `tsc --noEmit` **before** adding large CSS or full content. Catching an overload mistake in 20 lines is far cheaper than in 300.
4. **Type-check as you build.** Run `tsc --noEmit` and read the errors as design feedback, not obstacles (see below).
5. **Run it.** Mount the UI in a test or a page and exercise it (see [Testing](#testing)).

### Reading type errors

Fia's types encode its rules, so its errors usually point at the fix. An agent should never silence one with a cast.

| Error | What it means | Fix |
|---|---|---|
| `Cannot assign to 'x' because it is a read-only property` | The state wasn't declared mutable | `Mut(...)`, or list the key: `$(obj, "x")` |
| `Property '[WRITABLE]' is missing in type 'Signal<…>'` | A read-only signal was passed to code that writes it | Make it with `$(Mut(value))` where it's declared; for a derived value, take a `Signal<T>` instead |
| A `Match` case is missing (`property 'error' is missing`) | The union gained a member, or a case was forgotten | Handle the case, or add `_` for open types |
| A prop name or value is rejected | A typo, or a prop that element doesn't have | Use the element's real prop; check the [API reference](../../../docs/api.md) |
| An ARIA prop or role is rejected | Invalid `aria-*` value, or a role missing a required name | Fix the markup |

At runtime, a write to a read-only store throws an error that starts with `[Fia]` and says how to opt in. Writing a signal made with `$(value)` throws `[Fia E001] Cannot write a read-only signal.`; create it with `$(Mut(value))` instead.

## Testing

Fia needs only a DOM: run tests in a browser, or in Node or Bun with happy-dom or jsdom. Mount the component into a container, act on it, check the DOM, and unmount, which disposes every effect the component created:

```ts
const Counter = () => {
  const count = $(Mut(0));
  return div(() => {
    span(count);
    button("+1", () => count.value++);
  });
};

const container = document.createElement("div");
document.body.append(container);
const unmount = mount(Counter, container);

const plus = query("button", container);
const shown = query("span", container);
if (plus.ok && shown.ok) {
  plus.value.click();
  console.assert(shown.value.textContent === "1");
}

unmount();
container.remove();
```

Two details trip agents up:

- **Events must bubble to the document.** Fia delegates common events to one listener per type on `document`, so the container must be attached to the document, and synthetic events need `{ bubbles: true }`. `element.click()` already bubbles.
- **Updates are synchronous.** A write updates the DOM before the next line runs, so there's nothing to await between acting and asserting.

## Reviewing agent-written code

When you review Fia code an agent wrote, these are the patterns worth searching for:

- `.value` passed straight to an element function or prop: renders a constant.
- `$e` that assigns a signal: should usually be a computed value.
- `as any`, `@ts-ignore` or `@ts-expect-error` near state: a mutability opt-in was skipped.
- `setInterval`, `addEventListener` or `new …Observer` without `onCleanup`: leaks after unmount.
- `Each` with an index key, or `Show` around a condition that never changes.

The full list is in [Common mistakes](best-practices.md#common-mistakes).

## Working on Fia itself

To have an agent change the library rather than an app, point it at the repository's [`AGENTS.md`](https://github.com/o-sofos/fia/blob/main/AGENTS.md). It covers the architecture, the commands and the checks every change must pass, and it is written for any agent.
