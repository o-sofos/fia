# Agent instructions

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
- Handlers go in props (`onclick: save`). `button`, `summary`, `option` and
  `optgroup` also take a click handler after the text: `button("Save", save)`
  or `button("Save", props, save)`.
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
- Load async data with `resource(source, (value, signal) => tryAsync(() =>
  fetch(..., { signal }), toError))` and render it with `Match(res, "status",
  { loading, ready, error })`. Don't track requests by hand with flags.
- Expected failures use `Result<T, E>` (`ok`, `err`, `tryCatch`, `tryAsync`):
  handle `!result.ok` (never discard a `Result`; `fia/check` reports `W109`)
  and avoid `throw` / `try`/`catch` in app code (`W110` / `W111`).
- Values many components need (user, theme, services) go through context:
  `createContext<T>(name)` (returns `T | undefined` without a default, `T` with
  one), `provide(key, value, () => ...)`, and `useContext(key)` in the
  component body, never in a handler.
- Accessible by default (WCAG 2.2 AA): `button` for actions and `a` for
  navigation (never `onclick` on a `div`), a `label` for every input,
  `ariaLabel` on icon-only buttons, real `alt` text on every `img` (`""` only
  if decorative), headings in order, `role: "status"` for live updates.

### Testing
- Test components with `@fia/core/testing`: `render(() => App())`, `fire.click(view.get("button"))`, assert on `view.text()`, call `expectAccessible(view)` after each state change, then `view.dispose()`. Wrap stateful tests in `expectNoLeaks`.
- In development, call `enableDiagnostics()` from `@fia/core/dev` and fix every `[Fia W…]` warning, including the accessibility ones (W2xx). To see why something re-ran or leaked in a running page, use `startInspector({ global: "__fia" })` from `@fia/core/devtools` and read `__fia.snapshot()`.

### Before finishing
- `bun run check` passes: `tsc --noEmit` in strict mode, then Fia's check
  (`scripts/fia-check.ts`: the mistakes types can't see, like `p(count.value)`,
  as errors with a `W1xx` code, and slow code, like a signal read inside a
  `.map()` callback in a computed, with a `P3xx` code), then the tests. Fix
  errors at their cause.
