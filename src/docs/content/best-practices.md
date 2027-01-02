# Best practices

The conventions that keep Fia apps fast, typed and free of leaks. Most of them follow from two rules: **state is read-only unless you say otherwise**, and **component code runs once**.

This page doubles as a brief for coding agents: point yours at it, or at [`llms-full.txt`](https://o-sofos.github.io/fia/llms-full.txt), before it writes Fia code. [Coding agents](agents.md) has instructions to drop into your repository.

## State

**Opt in to mutability per key.** `$(obj, "a", "b")` documents exactly what changes. Reach for `$(Mut(obj))` when most of an object changes, such as a form or a large mutable collection.

**Derive, don't synchronise.** If a value can be computed from other state, make it a computed signal. Never keep two signals in step with an effect.

```ts
const items = $(Mut([1, 2, 3])); // @hide
// ✅ derived: always correct, cached, lazy
const total = $(() => items.reduce((sum, n) => sum + n, 0));

// ❌ synchronised by hand: an extra signal, an extra effect, and a window where they disagree
const totalCopy = $(Mut(0));
$e(() => (totalCopy.value = items.reduce((sum, n) => sum + n, 0)));
```

**Update one way per piece of state.** Either replace values (`state.items = [...]`) or mutate a `Mut` store in place, not both. Replacing is the default in these docs: one assignment, one notification, and `Each` sees changed items as new.

**Batch writes that belong together.** Effects run synchronously after every write; `batch` runs them once, after the last.

**Replace nested objects; don't patch them.** A nested object's keys are read-only like the store's. Assign a new object to the mutable key that holds it (`state.user = { ...state.user, name }`), or wrap it in `Mut()` when its keys really change one by one (see [Stores](guide/stores.md#nested-objects)).

**Model shapes as unions.** A value that is one of several shapes (`loading | ready | error`) is a discriminated union in a mutable store field, replaced as a whole and read with `Match(() => state.load, "status", …)`. See [Loading data](examples.md#loading-data).

**Don't cast away read-only.** A compile error on a write means the state wasn't declared mutable. Opt in where it's declared; `as any` hides the runtime error until a user hits it.

## Rendering

**Plain code for static structure, control flow for reactive structure.** A list rendered once is a `for` loop; a list that changes is `Each`. A condition fixed at render time is `if`; one that changes is `Show` or `Match`.

**Pass signals, not values.** Elements bind signals; a `.value` read at render time is a constant.

```ts
const count = $(Mut(0)); // @hide
p(count);                              // ✅ updates
p($(() => `Count: ${count.value}`));   // ✅ updates
p(`Count: ${count.value}`);            // ❌ W104: renders "Count: 0" forever
```

**Prefer `Match` to chains of `Show`.** `Match` is exhaustive: add a status to a union and every `Match` on it fails to compile until handled.

**Bind narrowly.** Bind the one property that changes (`textContent`, a `class`, one `style` property). Rebuilding elements inside an effect throws away Fia's main advantage.

**Key lists by identity or id, never by index.** `Each` keys objects by identity already; give a key function only when keys would collide (duplicate values). The `index` argument is the position at render time, not a stable identity.

**One way to attach a click handler per call.** On `button`, `summary`, `option` and `optgroup`, a function after the text is the click handler: `button("Save", save)` or `button("Save", { class: "primary" }, save)`. Everywhere else, and for any other event, use `on*` props. Pick one per element: an element keeps one click handler, so a handler argument replaces an `onclick` prop.

## Components

- **Functions in PascalCase** that take one typed props object and **return their root element**.
- **Signals for changing inputs** (`Signal<T>` to read, `WritableSignal<T>` to read and write); plain values for fixed ones.
- **State lives where it's used.** Lift it only as far as the nearest component that needs it.
- **No effects for DOM work.** If an effect sets `textContent`, `className` or `style`, it should be a binding.
- **Clean up what you start.** Timers, subscriptions, observers and global listeners get an `onCleanup`. Bindings and effects don't need one: their scope disposes them.

## Effects

- **For side effects only**: storage, network, logging, imperative APIs. Keep each one small and focused.
- **Never write a signal the same effect reads.** It re-triggers itself. If you're computing a value, use a computed signal.
- **Untrack deliberately.** `peek()` and `untrack` are for values an effect needs but shouldn't re-run for. Comment why.
- **Own long-lived effects.** Outside a component, keep the dispose function `$e` returns, or create effects inside `root`.

## Errors

- **Return `Result<T, E>` for expected failures.** Use `ok(value)` and `err(error)` instead of `throw` (`W110`). `Result` carries both `ok: true | false` for `if (res.ok)` narrowing and `status: "ok" | "err"` for exhaustive `Match(res, "status", { ok, err })`.
- **Wrap throwing JS and Web APIs at the boundary.** Use `tryCatch` and `tryAsync` around `JSON.parse`, `new URL`, `localStorage` and third-party libraries instead of `try`/`catch` (`W111`).
- **Send requests with `fetchJson` and `fetchOk`,** not with `fetch` (`W126`). `fetch` gives a 404 or a 500 as a normal answer, and `(await r.json()) as User` is a claim nobody checks. Theirs is a `Result` with every failure typed, and data of the shape you asked for. See [Requests](guide/type-safety.md#requests).
- **Never discard a `Result`.** Always branch on `result.ok` or return it to the caller; `fia-analyzer` flags ignored `Result` and `Promise<Result>` values (including `void`) as `W109`.
- **Look elements up with `query`, `queryAll` and `closest`,** not with `querySelector` or `getElementById` (`W125`). A missing element is a `Result` to handle instead of a `null` to forget. Name the tag, `query("button#save")`, and the result has its type; `fia-analyzer` reports a lookup for something nothing creates (`W124`).
- **Reserve `Catch` for unexpected panics.** Keep `Catch` around risky subtrees or third-party widgets so an unexpected defect degrades locally instead of taking down the page.

## Accessibility

- Use the element for the job: `button` for actions, `a` for navigation, `label` around or for every input, headings in order (`h1` → `h2` → `h3`, never empty, one `h1` per page: `W210`, `W211`, `W234`).
- Keep DOM nesting valid: metadata tags (`title`, `base`, `meta`, `link`) inside `head()` (`W113`); no block tags in `p()` or phrasing tags, no bare `tr()` in `table()`, no nested `form()`/`a()`/`button()`, SVG children inside `svg()` and HTML inside `svgForeignObject()` (`W114`); no interactive controls inside `a()` or `button()` (`W223`). `fia-analyzer` verifies all of these at compile time with zero runtime cost.
- Give icon-only buttons an `ariaLabel`.
- Fia's ARIA types reject roles without required names (`listbox`, `dialog`, …) and invalid `aria-*` values. Fix the markup rather than casting.
- Prefer native `dialog`, `details` and form validation to hand-built versions.
- Put `onclick` on a `button` or `a`, which work from the keyboard. On a container, use it only to handle clicks on the controls inside it, for example one handler for a list.
- Give every `img` meaningful `alt` text, or `alt: ""` if it is decorative.
- Announce changes that happen without a page load in a `role: "status"` region.
- Fix every `[Fia W2xx]` warning, and call `expectAccessible(view)` in component tests. Then check what no tool can: tab through each screen and try it with a screen reader. See [Accessibility](guide/accessibility.md).

## TypeScript

- Compile with `"strict": true` plus `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes` (see [TypeScript settings](installation.md#typescript-settings)), and run `tsc --noEmit` in CI. Most Fia mistakes are type errors.
- Annotate literal unions when creating signals, `$(Mut<Theme>("light"))`, so the signal accepts every member.
- Type component props explicitly; let everything else infer.

## Common mistakes

| Mistake | What happens | Fix |
|---|---|---|
| `p(count.value)` | The text never updates | `p(count)` or `p($(() => …))` |
| `p({ class: "note" }, signal)` | Compile error: children go after props, and a signal isn't a callback | `p(signal, { class: "note" })` |
| `button("Open", open)`, with a signal | Compile error: a click would write the event into it | `button("Open", () => (open.value = true))` |
| `const { name } = store` | `name` is frozen at its first value | Read `store.name` in the binding |
| `button("Save", props, () => { span("…") })` | The callback is the click handler, so nothing renders | `button({ ...props, textContent: "Save" }, () => …)` |
| Writing a read-only signal or key | Compile error; throws at runtime | `Mut(...)` or list the key in `$(obj, "key")` |
| An effect writes what it reads | It re-runs itself | Derive with `$(() => …)` |
| Using `Each`'s `index` as identity | The wrong item changes after a reorder | Use the item or its id |
| A timer without `onCleanup` | It keeps running after the component is gone | `onCleanup(() => clearInterval(id))` |
| `Show` for a condition that never changes | Needless bookkeeping | Plain `if` |
| Ignoring a returned `Result` (`mount(App, "#app")` or `void res`) | Error is silently dropped (`W109`) | Assign and check `if (!res.ok)` or return it |
| `fetch(url).then((r) => r.json() as Promise<User>)` | A 500 is shown as a user (`W126`) | `fetchJson(url, isUser)` |
| `throw` or `try`/`catch` in app code | Untyped failure path (`W110` / `W111`) | Return `err(...)`, wrap boundaries in `tryCatch` / `tryAsync` |
| `title()` / `meta()` / `link()` / `base()` outside `head()`, or `head()` in `body()` | Invalid document structure (`W113`) | Call metadata tags inside `head(() => ...)` |
| `div()` in `p()`, bare `tr()` in `table()`, `svgCircle()` outside `svg()`, nested `form()` | Parser rewrites DOM and breaks hydration (`W114`) | Follow HTML5/SVG nesting (`span()`, `tbody()`, `svg()`, `svgForeignObject()`) |
| A plain `button` with a handler inside a `form` | It submits the form too (`W120`) | `type: "button"` |
| `addEventListener` with `stopPropagation()` around Fia elements | Fia's handlers inside never run (`W116`) | An `on*` prop |
| A `document` listener without `onCleanup` | One more is added on every render (`W121`) | `onCleanup(() => document.removeEventListener(...))` |
| `button()` / `input()` inside `a()` or `button()` | Unreachable nested control (`W223`) | Move the inner control out as a sibling |

In development, [`enableDiagnostics()`](errors.md#dev-diagnostics) from `fia/dev` warns about the first row, effects that write what they read, `Show` over a condition that never changes, and other mistakes the types can't catch: effects nobody disposes, writes inside computeds, elements with no parent.

## For coding agents

[Coding agents](agents.md) has a block of these rules to paste into your repository's `AGENTS.md`, along with where agents find the docs, how they should check their work, and what to look for when reviewing their code.
