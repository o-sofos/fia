# API reference

Everything the public entry points export, generated from the JSDoc in `src/core` on every docs build. To change an entry, edit the comment on its declaration.

| Entry point | Contents |
|---|---|
| `fia` | Everything below |
| `fia/signals` | Reactivity only, no DOM |
| `fia/elements` | Reactivity, HTML elements and `mount` |
| `fia/control` | Reactivity and `Show`, `Each`, `Match` |
| `fia/svg` | SVG elements and their types |

All entry points tree-shake the same way, so pick the one that reads best. See [Installation](installation.md#entry-points).

## Mounting {#mounting}

### `hydrate` {#hydrate}

```ts nocheck
function hydrate(component: () => HTMLElement, target: HTMLElement | string = document.body): () => void;
```

Mount a Fia application over the HTML the server rendered for it
(`renderToString`), keeping the server's nodes: each element adopts the
node already in the page, gets its event handlers and bindings, and text
that's already right isn't written again. Text the user typed into a
field before the script ran is kept, and reported with an `input` event
(`change` for a checkbox), so handlers see it.

Render the same component with the same data as the server. Where the
client renders something else (a different tag, text or branch), the rest
of that element or block is rendered fresh, and `fia/dev` warns W108.
Returns a function that unmounts, as {@link mount} does.

**Parameters**

- `component`: The component the server rendered
- `target`: CSS selector string or HTMLElement holding the server's HTML

**Returns** A function that unmounts the app

```ts nocheck
import { hydrate, div, h1, button, $, Mut } from "@fia/core";

// The server sent renderToString(App) inside <main id="app">
const App = () => div(() => {
  const count = $(Mut(0));
  h1("Hello, Fia!");
  button($(() => `Clicked ${count.value} times`), () => count.value++);
});

hydrate(App, "#app");
```

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/mount.ts#L111)


### `mount` {#mount}

```ts nocheck
function mount(component: () => HTMLElement, target: HTMLElement | string = document.body): () => void;
```

Mount a Fia application to a DOM element.

Clears the target element's contents, renders the component inside its own
root scope and appends it. Returns a function that unmounts: it disposes
every effect, computed, control-flow block and cleanup the app created,
and removes the app's element. To take over HTML the server rendered
without building it again, use {@link hydrate}.

**Parameters**

- `component`: A function that returns the root element
- `target`: CSS selector string or HTMLElement to mount into

**Returns** A function that unmounts the app

```ts nocheck
import { mount, div, h1 } from "@fia/core";

const App = () => div(() => {
  h1("Hello, Fia!");
});

const unmount = mount(App, "#app");
// later
unmount();
```

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/mount.ts#L69)


### `renderToString` {#renderToString}

```ts nocheck
function renderToString(component: () => unknown, options: RenderToStringOptions = {}): string;
```

Render a component to HTML. Everything runs once, synchronously: effects
and bindings produce their current values, then the whole tree is
disposed. No event handlers are registered and `onMount` callbacks don't
run. A `resource` still loading renders its loading state; use
{@link renderToStringAsync} to wait for data.

Control-flow blocks leave comment markers (`<!--Show-->`) in the output.
Elements are created through the global `document` while it runs, so
create one `window` at startup and use it for every render.

**Parameters**

- `component`: Renders the UI, as you'd pass it to `mount`
- `options`: The DOM window to render with, if there's no global `document`

**Returns** The rendered HTML

```ts nocheck
import { Window } from "happy-dom";
import { renderToString } from "@fia/core/server";

const html = renderToString(() => App(), { window: new Window() });
return new Response(`<!doctype html><main id="app">${html}</main>`, {
  headers: { "content-type": "text/html" },
});
```

Exported from `fia/server` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/server/server.ts#L112)


### `renderToStringAsync` {#renderToStringAsync}

```ts nocheck
async function renderToStringAsync(component: () => unknown, options: RenderToStringAsyncOptions = {}): Promise<string>;
```

Render a component to HTML once its data has loaded: like
{@link renderToString}, but waits until every `resource` request started
while rendering (including ones started as the data arrives) has settled,
so async data renders in its `ready` or `error` state.

**Parameters**

- `component`: Renders the UI, as you'd pass it to `mount`
- `options`: The DOM window, and how long to wait for data

**Returns** The rendered HTML

```ts nocheck
import { Window } from "happy-dom";
import { renderToStringAsync } from "@fia/core/server";

const html = await renderToStringAsync(() => UserPage(), { window: new Window(), timeout: 5000 });
```

Exported from `fia/server` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/server/server.ts#L142)


## Dev server and build {#dev-server-and-build}

### `build` {#build}

```ts nocheck
async function build(options: BuildOptions): Promise<BuildResult>;
```

Build the app for production into `dist/`: prerender the page by running
the entry once in `dom` (so the HTML has its title, metadata and content
before any script runs), then bundle and minify it with Bun.

**Parameters**

- `options`: `Bun`, the project folder, the DOM to prerender in, and optionally the entry and output folder

**Returns** Whether it succeeded, and the files written

```ts nocheck
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { build } from "@fia/core/build";

const result = await build({ bun: Bun, dom: GlobalRegistrator, cwd: process.cwd() });
if (!result.success) process.exit(1);
```

Exported from `fia/build` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/build/build.ts#L331)


### `dev` {#dev}

```ts nocheck
async function dev(options: DevOptions): Promise<DevServer>;
```

Serve the app with hot reload: generates the page for the entry in
`.fia/index.html` and serves it with Bun's bundler, which follows the
entry's imports (TypeScript, CSS, assets).

**Parameters**

- `options`: `Bun`, the project folder, and optionally the entry, port and hot reload

**Returns** The running server, and whether hot reload is on

```ts nocheck
import { dev } from "@fia/core/build";

const server = await dev({ bun: Bun, cwd: process.cwd() });
console.log(`Serving at ${server.url}`);
```

Exported from `fia/build` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/build/build.ts#L272)


### `run` {#run}

```ts nocheck
async function run(options: RunOptions): Promise<number>;
```

The `fia` command line: `dev` serves the app, `build` builds it. Prints
what it did and returns the exit code (the dev server keeps running).

**Parameters**

- `options`: Those of {@link build}, plus the arguments

**Returns** 0 on success, 1 on failure

```ts nocheck
// scripts/fia.ts — `bun scripts/fia.ts dev`, `bun scripts/fia.ts build`
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { run } from "@fia/core/build";

process.exitCode = await run({ bun: Bun, dom: GlobalRegistrator, cwd: process.cwd(), argv: process.argv.slice(2) });
```

Exported from `fia/build` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/build/build.ts#L366)


## Reactivity {#reactivity}

### `$` {#$}

```ts nocheck
function $<T>(compute: () => T): Signal<T>;
function $<const T extends string | number | boolean | null | undefined>(initial: Mutable<T>): WritableSignal<Widen<T>>;
function $<const T extends readonly unknown[]>(initial: Mutable<T>): ReactiveStore<T extends readonly (infer U)[] ? U[] : T, AllKeys<T extends readonly (infer U)[] ? U[] : T>>;
function $<const T extends Record<string, unknown>>(initial: Mutable<T>): ReactiveStore<T, AllKeys<T>>;
function $<const T extends object>(initial: T): ReactiveStore<T>;
function $<const T extends object, M extends AllKeys<T>>(initial: T, ...mutable: M[]): ReactiveStore<T, M>;
function $<const T extends string | number | boolean | null | undefined>(initial: T): Signal<Widen<T>>;
function $<const T extends readonly unknown[]>(initial: T): ReactiveStore<Readonly<T extends readonly (infer U)[] ? U[] : T>>;
```

Create a signal, a computed value, or a reactive store. Everything is
read-only unless you opt in.

- `$(primitive)` → a read-only `Signal<T>`
- `$(Mut(primitive))` → a `WritableSignal<T>`
- `$(() => expr)` → a computed `Signal<T>`, cached and recomputed lazily
- `$(object)` → a frozen `ReactiveStore`; each property is reactive
- `$(object, "key", …)` → a store whose listed keys are writable
- `$(Mut(object))` → a store whose top-level keys are all writable

**Parameters**

- `initial`: The initial value, object, or computation function

**Returns** A signal for primitives and functions, a store for objects

```ts nocheck
const count = $(Mut(0));
count.value++;

const double = $(() => count.value * 2);

const state = $({ name: "Ada", age: 36 }, "age");
state.age++;         // ✅ listed as writable
state.name = "Grace"; // ❌ compile error; throws at runtime
```

Exported from `fia`, `fia/signals`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L1708)


### `$e` {#$e}

```ts nocheck
function $e(fn: EffectFn): () => void;
```

Create a reactive effect: runs `fn` now, and again (synchronously)
whenever a signal it read changes.

Effects created inside another effect (or inside a Show/Each/Match branch)
are owned by it and disposed automatically when it re-runs or is disposed.

**Parameters**

- `fn`: The effect function to run

**Returns** A dispose function to stop the effect

```ts nocheck
const stop = $e(() => {
  document.title = `Count: ${count.value}`;
});
stop(); // never runs again
```

Exported from `fia`, `fia/signals`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L663)


### `batch` {#batch}

```ts nocheck
function batch(fn: () => void): void;
```

Batch multiple signal updates into a single effect run: effects that
depend on the written signals run once, after `fn` returns.

**Parameters**

- `fn`: The function containing state updates to batch

```ts nocheck
batch(() => {
  count.value = 1;
  name.value = "John";
});
// Effects run only once here
```

Exported from `fia`, `fia/signals`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L636)


### `createContext` {#createContext}

```ts nocheck
function createContext<T>(name: string): ContextKey<T>;
function createContext<T>(name: string, defaultValue: T): ContextKey<T>;
```

Create a context: a typed value that components read with `useContext`
from whatever `provide` call encloses them.

Without a default, reading a context nothing provides throws (E005), so a
missing provider is never a silent `undefined`. With a default, that value
is returned instead.

```ts nocheck
type Theme = "light" | "dark";
const ThemeContext = createContext<Theme>("Theme", "light");
const UserContext = createContext<User>("User"); // must be provided

provide(UserContext, currentUser, () => {
  const user = useContext(UserContext);   // User
  const theme = useContext(ThemeContext); // "light": the default
});
```

Exported from `fia`, `fia/signals` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L323)


### `isSignal` {#isSignal}

```ts nocheck
function isSignal(value: unknown): value is Signal<unknown>;
```

Checks if a value is a Signal.

**Parameters**

- `value`: The value to check

**Returns** True if the value is a Signal

```ts nocheck
isSignal($(Mut(0))); // true
isSignal(() => 0);    // false: a plain function
```

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L1784)


### `Mut` {#Mut}

```ts nocheck
function Mut<T>(value: T): Mutable<T>;
```

Opt in to mutability: `$(Mut(primitive))` creates a writable signal, and
`$(Mut(object))` a store whose top-level keys are writable.

```ts nocheck
const count = $(Mut(0));
count.value++; // ✅

const fixed = $(0);
fixed.value++; // ❌ compile error; throws at runtime
```

Exported from `fia`, `fia/signals`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L1185)


### `onCleanup` {#onCleanup}

```ts nocheck
function onCleanup(fn: () => void): void;
```

Run `fn` when the current scope is torn down: before an effect re-runs or
when it's disposed, when a Show/Match branch is swapped out, when an Each
item leaves the list, or when a `root`/`mount` is disposed. Use it to
release timers, subscriptions and listeners a component set up.

Outside any scope there is nothing to attach to and `fn` never runs.

```ts nocheck
$e(() => {
  const id = setInterval(tick, delay.value);
  onCleanup(() => clearInterval(id));
});
```

Exported from `fia`, `fia/signals`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L223)


### `provide` {#provide}

```ts nocheck
function provide<T, R>(context: ContextKey<T>, value: NoInfer<T>, fn: () => R): R;
```

Run `fn` with `context` set to `value` for everything created inside it,
however deeply nested (components, control-flow branches, list items,
effects). Returns what `fn` returns. An inner `provide` of the same
context overrides it for its own subtree.

To change the value over time, provide a signal or a store and read it
inside bindings.

```ts nocheck
const ThemeContext = createContext<"light" | "dark">("Theme", "light");

provide(ThemeContext, "dark", () => {
  Toolbar(); // useContext(ThemeContext) is "dark" in here
});
```

Exported from `fia`, `fia/signals` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L347)


### `resource` {#resource}

```ts nocheck
function resource<T>(fetcher: (signal: AbortSignal) => Promise<T> | T): Resource<T>;
function resource<S, T>(source: Signal<S> | (() => S), fetcher: (source: S, signal: AbortSignal) => Promise<T> | T): Resource<T>;
```

Load async data into a signal of `loading | ready | error`.

- With a source, the fetcher runs again whenever the source changes. Only
  the latest request counts: the previous one is aborted through the
  `AbortSignal` passed to the fetcher, and its result is ignored if it
  still arrives.
- When the enclosing scope is disposed (a component removed, a root
  disposed), the request in flight is aborted and its result ignored.
- While a new request loads, `previous` holds the last data, for showing
  stale content during a refresh.

The fetcher's own reads aren't tracked: only the source is.

```ts nocheck
const userId = $(Mut(1));
const user = resource(userId, (id, signal) =>
  fetch(`/api/users/${id}`, { signal }).then((r) => r.json() as Promise<User>),
);

Match(user, "status", {
  loading: () => p("Loading…"),
  ready: (u) => p($(() => u.value.data.name)),
  error: (u) => p($(() => `Failed: ${String(u.value.error)}`)),
});

userId.value = 2; // aborts request 1, loads user 2
```

Exported from `fia`, `fia/signals` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/resource.ts#L66)


### `root` {#root}

```ts nocheck
function root<T>(fn: (dispose: () => void) => T): T;
```

Create an independent scope. Everything created inside `fn` (effects,
computeds, control flow, cleanups) is disposed by the `dispose` function
passed to `fn`, and not by any enclosing scope. Reads inside `fn` are not
tracked.

```ts nocheck
const stop = root((dispose) => {
  $e(() => console.log(count.value));
  return dispose;
});
stop(); // the effect stops
```

Exported from `fia`, `fia/signals`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L250)


### `selector` {#selector}

```ts nocheck
function selector<T>(source: () => T): (key: T) => boolean;
```

Ask "is this key the current value?" for many keys, at O(1) per change.

Returns a function `is(key)`: true when `key` equals what `source` returns
(`Object.is`). A binding or computed that calls `is(key)` depends on that
key only, so when the value moves from `a` to `b` exactly the readers of `a`
and `b` update, not every reader. Use it for a selected row, an active tab,
or a hovered item in a long list, where `$(() => selected.value === id)` in
every row would re-check all rows on each change.

The selector belongs to the scope it's created in and stops with it.

**Parameters**

- `source`: The current value: a signal, or a function that reads signals

**Returns** `is(key)`, which tracks `key` alone

```ts nocheck
const selected = $(Mut(0));
const isSelected = selector(selected);

Each(() => rows, (row) => {
  tr({ class: $(() => (isSelected(row.id) ? "danger" : "")) }, () => {
    td(row.label);
  });
});
selected.value = 7; // updates the row that was selected and row 7, no others
```

Exported from `fia`, `fia/signals`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L1113)


### `signal` {#signal}

```ts nocheck
// exported as signal
function $<T>(compute: () => T): Signal<T>;
function $<const T extends string | number | boolean | null | undefined>(initial: Mutable<T>): WritableSignal<Widen<T>>;
function $<const T extends readonly unknown[]>(initial: Mutable<T>): ReactiveStore<T extends readonly (infer U)[] ? U[] : T, AllKeys<T extends readonly (infer U)[] ? U[] : T>>;
function $<const T extends Record<string, unknown>>(initial: Mutable<T>): ReactiveStore<T, AllKeys<T>>;
function $<const T extends object>(initial: T): ReactiveStore<T>;
function $<const T extends object, M extends AllKeys<T>>(initial: T, ...mutable: M[]): ReactiveStore<T, M>;
function $<const T extends string | number | boolean | null | undefined>(initial: T): Signal<Widen<T>>;
function $<const T extends readonly unknown[]>(initial: T): ReactiveStore<Readonly<T extends readonly (infer U)[] ? U[] : T>>;
```

Create a signal, a computed value, or a reactive store. Everything is
read-only unless you opt in.

- `$(primitive)` → a read-only `Signal<T>`
- `$(Mut(primitive))` → a `WritableSignal<T>`
- `$(() => expr)` → a computed `Signal<T>`, cached and recomputed lazily
- `$(object)` → a frozen `ReactiveStore`; each property is reactive
- `$(object, "key", …)` → a store whose listed keys are writable
- `$(Mut(object))` → a store whose top-level keys are all writable

**Parameters**

- `initial`: The initial value, object, or computation function

**Returns** A signal for primitives and functions, a store for objects

```ts nocheck
const count = $(Mut(0));
count.value++;

const double = $(() => count.value * 2);

const state = $({ name: "Ada", age: 36 }, "age");
state.age++;         // ✅ listed as writable
state.name = "Grace"; // ❌ compile error; throws at runtime
```

Exported from `fia`, `fia/signals`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L1708)


### `untrack` {#untrack}

```ts nocheck
function untrack<T>(fn: () => T): T;
```

Run `fn` without tracking any reactive reads: inside an effect or computed,
signals read in `fn` don't become dependencies.

```ts nocheck
$e(() => {
  // Re-runs when `query` changes, not when `settings` does
  search(query.value, untrack(() => settings.value));
});
```

Exported from `fia`, `fia/signals`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L416)


### `useContext` {#useContext}

```ts nocheck
function useContext<T>(context: ContextKey<T>): T;
```

Read the nearest value `provide`d for `context`, or its default. Throws
E005 when nothing provides it and it has no default.

Call it while rendering (in a component's body or a children callback),
not later in an event handler, timer or computed: those run outside the
component tree. Read it once and keep the value.

```ts nocheck
function Avatar() {
  const user = useContext(UserContext); // User, never undefined
  return img({ src: user.avatarUrl, alt: user.name });
}
```

Exported from `fia`, `fia/signals` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L389)


## Control flow {#control-flow}

### `Catch` {#Catch}

```ts nocheck
function Catch(render: () => void, fallback: (error: unknown, reset: () => void) => void): void;
```

Error boundary: renders `render`, and if it throws, or an effect, binding
or control-flow block inside it throws later, replaces it with
`fallback(error, reset)`. `reset()` renders the content again.

Errors in event handlers, timers and promises happen outside the render
tree and aren't caught (handle them where they occur; `resource` turns
request failures into its `error` state). An error in the fallback goes to
the next `Catch` up; with none, it's thrown as usual.

```ts nocheck
Catch(
  () => Chart(data),
  (error, reset) => div(() => {
    p(`The chart failed: ${String(error)}`);
    button("Try again", reset);
  }),
);
```

Exported from `fia`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/control/control.ts#L264)


### `Each` {#Each}

```ts nocheck
function Each<T>(items: readonly T[] | (() => readonly T[]), render: (item: T, index: number) => void, keyFn?: (item: T, index: number) => string | number): void;
```

High-performance keyed list rendering with efficient reconciliation.
Minimizes DOM operations by reusing existing nodes when possible.

**Parameters**

- `items`: Reactive list or static array
- `render`: Render function for each item
- `keyFn`: Optional function to extract unique key from item **Automatic Key Assignment:** The key function is **optional**. When not provided, Each automatically assigns stable keys: - **Objects/Arrays**: Each reference gets a unique stable internal ID via WeakMap (no memory leaks) - **Primitives**: Keyed by `type:value` (e.g., "number:42", "string:hello") - **Custom**: Provide keyFn for explicit control (e.g., database IDs) **When Automatic Keying Works:** - ✅ Object arrays (each object gets unique ID) - ✅ Unique primitive values ([1, 2, 3]) - ✅ Arrays of arrays (each array reference gets unique ID) **When to Provide Custom keyFn:** - ⚠️ Duplicate primitive values ([1, 2, 1] - both 1's share key "number:1") - ⚠️ Same object reference multiple times ([obj, obj] - duplicate keys) - 🎯 Explicit control needed (database IDs, debugging) The key function isn't tracked: the list re-renders when the array changes, not when a field the key reads changes, so key by something stable. Performance: - Add 1 item to 1000: O(1) - creates 1 node (~0.5ms) - Remove 1 item from 1000: O(1) - removes 1 node (~0.3ms) - Move 1 item in 1000: O(1) - moves 1 node (~0.2ms) - Preserves component state, focus, scroll position

```ts nocheck
// ✅ Automatic keying - objects get unique stable IDs
Each(() => todos.items, (todo) => {
  li({ textContent: todo.text });
});
```

```ts nocheck
// ✅ Automatic keying - unique primitives work great
Each(() => [1, 2, 3], (num) => {
  div({ textContent: num });
});
```

```ts nocheck
// ⚠️ Duplicate primitives - provide keyFn to distinguish them
const tags = ["react", "vue", "react"];  // Duplicate "react"
Each(() => tags, (tag) => {
  span({ textContent: tag });
}, (tag, index) => `${tag}-${index}`);  // Make keys unique
```

```ts nocheck
// 🎯 Explicit key function (optional, useful for DB objects)
Each(() => todos.items, (todo) => {
  li({ textContent: todo.text });
}, (todo) => todo.id);
```

Exported from `fia`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/control/control.ts#L456)


### `Match` {#Match}

```ts nocheck
function Match<T extends object, D extends MatchDiscriminant<T>, Rs>(when: Signal<T> | (() => T), discriminant: D, cases: MatchCases<T, D, Rs>): Signal<Rs[keyof Rs]>;
function Match<T, Rs>(when: Signal<T> | (() => T), cases: MatchCases<T, null, Rs>): Signal<Rs[keyof Rs]>;
```

Reactive pattern matching: renders the case that matches the current value
and returns a signal of that case's result.

Type-checked like a `switch` over a union:
- case names must be values of the matched type (a misspelled case is an error);
- a finite union (`"a" | "b"`, `boolean`, `0 | 1`) must list every value unless
  `_` handles the rest; an open type (`string`, `number`) always needs `_`;
- the result type is the union of what the cases return.

Each case receives a signal of the matched value, narrowed to that case
(`_` receives the full type). A case re-renders only when the matched case
changes; read the signal inside a binding to follow changes within a case.

For numbers, besides exact values, case names can be comparisons
(`"<18"`, `">=65"`) or ranges (`"18..64"` inclusive; `"[18..65)"` with
`[`/`]` inclusive and `(`/`)` exclusive ends). Exact names are tried first,
then patterns in the order they are written.

Pass a field name to match a discriminated union by its tag; each case then
receives a signal of that union member. Replace the union value to change
its tag rather than assigning the tag in place on a mutable store object:
a case's signal holds the object itself, so an in-place change is visible
through it before the case is replaced.

```ts nocheck
// Every status must be handled: leaving one out is a compile error
Match(() => status.value, {
  idle: () => p("Ready"),
  loading: () => p("Loading..."),
  error: () => p("Something went wrong"),
});
```

```ts nocheck
// Open types need a default; the result type is inferred
const label = Match(age, {             // Signal<string>
  "<18": () => "Minor",
  "[18..65)": () => "Adult",
  _: () => "Senior",
});
```

```ts nocheck
// Discriminated union: each case sees its own member
type Load =
  | { status: "loading" }
  | { status: "ready"; items: string[] }
  | { status: "error"; message: string };

Match(load, "status", {
  loading: () => p("Loading..."),
  ready: (s) => p($(() => `${s.value.items.length} items`)),
  error: (s) => p(s.value.message),
});
```

Exported from `fia`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/control/control.ts#L819)


### `Portal` {#Portal}

```ts nocheck
function Portal(target: Element | string, render: () => void): void;
```

Render `render`'s content into another element, such as `document.body`
for a modal or a toast, while it stays part of the component that called
`Portal`: it sees that component's context, and it's removed when that
component is (a Show branch swapped out, a list item removed, the app
unmounted).

```ts nocheck
Show(() => state.open, () => {
  Portal(document.body, () => div({ class: "modal" }, () => p("Hello")));
});
```

Exported from `fia`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/control/control.ts#L338)


### `Show` {#Show}

```ts nocheck
function Show<T, U extends T>(when: Signal<T> | (() => T), is: (value: T) => value is U, branches: ShowBranches<U>): void;
function Show<T>(when: Signal<T> | (() => T), branches: ShowBranches<Truthy<T>>): void;
```

Reactive conditional rendering.
Swaps branches only when the condition flips between shown and hidden;
reads inside a branch update through their own bindings, not a re-render.

The `then` branch receives a signal of the value, narrowed: without its
falsy members (`null`, `undefined`, `false`, `0`, `""`), or to the type a
predicate guards. Read it inside a binding to follow changes while the
branch stays shown. After the branch is removed it keeps its last value.

```ts nocheck
// A nullable value: `u` is a Signal<User>, never null
Show(() => state.user, (u) => p($(() => `Hello, ${u.value.name}`)));
```

```ts nocheck
// A type predicate narrows to what it guards
const isAdmin = (u: User | null): u is Admin => u?.role === "admin";
Show(() => state.user, isAdmin, (admin) => p(admin.value.permissions.join(", ")));
```

```ts nocheck
Show(() => data.loading, {
  then: () => p("Loading..."),
  else: () => ul(() => items.forEach((i) => li(i))),
});
```

Exported from `fia`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/control/control.ts#L186)


## Execution context {#execution-context}

### `debugContext` {#debugContext}

```ts nocheck
function debugContext(): void;
```

Debug the current execution context stack
Logs the current stack state to the console

```ts nocheck
div(() => {
  debugContext(); // logs the stack: the div, then whatever encloses it
});
```

Exported from `fia`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/context/context.ts#L151)


### `fragment` {#fragment}

```ts nocheck
function fragment(children: () => void): DocumentFragment;
```

Execute a callback with a DocumentFragment as the context.
All elements created inside the callback are batched into the fragment,
then appended to the current parent context in a single DOM operation.

This avoids layout thrashing when creating many sibling elements.

```ts nocheck
ul(() => {
  fragment(() => {
    // These 100 items are batched into one DOM insertion
    items.forEach(item => li(item.name));
  });
});
```

Exported from `fia`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/context/context.ts#L181)


## Element utilities {#element-utilities}

### `accessibleName` {#accessibleName}

```ts nocheck
function accessibleName(el: Element): string;
```

The accessible name a screen reader announces for `el`: from
`aria-labelledby`, `aria-label`, `alt`, an associated `<label>`, its text
content (for buttons, links, headings and the like), `title`, or, for
inputs, the placeholder as a last resort.

**Parameters**

- `el`: The element to name

**Returns** The name, with whitespace collapsed; `""` if it has none

```ts nocheck
const close = button({ "aria-label": "Close dialog" }, () => span("×"));
accessibleName(close); // "Close dialog"
```

Exported from `fia/a11y` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/a11y/audit.ts#L476)


### `audit` {#audit}

```ts nocheck
function audit(root: Element | Document = document, options: AuditOptions = {}): A11yViolation[];
```

Check rendered DOM for accessibility problems against WCAG 2.2 (level AA
by default) and return each one as a violation with a `[Fia W2xx]`
message saying what is wrong and how to fix it.

Audit `document` to include the page-level rules (`<html lang>`, `<title>`,
zoom, a main landmark, focus styles in stylesheets); audit an element to
check only that subtree. Hidden content (`hidden`, `display: none`,
`aria-hidden`) is skipped where the rule allows.

Automated checks find a large share of real problems, but not all of them:
whether alt text is *accurate*, focus order is *logical* or an error
message is *helpful* still needs a person. See the accessibility guide.

**Parameters**

- `root`: The document or element to check. Default: `document`.
- `options`: Level, best-practice rules, and rules to skip

**Returns** The violations, in rule order then document order

```ts nocheck
const problems = audit(document.body);
for (const v of problems) console.warn(v.message, v.element);
```

Exported from `fia/a11y` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/a11y/audit.ts#L1148)


### `check` {#check}

```ts nocheck
async function check(options: CheckOptions): Promise<CheckProblem[]>;
```

Check a TypeScript project for the Fia mistakes that type-check but
misbehave at run time, and return each one with its code, place and fix.

Reported (each is also a `fia/dev` runtime warning; see the errors page):

- **W101**: `$e()` at the top level of a module, outside any owner.
- **W102**: a computed `$(() => ...)` that writes a signal.
- **W103**: an element or `Show`/`Each`/`Match`/`Portal` at the top level of a module, with no parent
  (`head()` and `body()` are meant for the top level, so they aren't reported).
- **W104**: a writable signal read in the arguments of an element or
  control-flow call (`p(count.value)`), which shows its first value forever.
- **W106**: an effect that writes a signal it also reads.

And the performance mistakes, which only this check reports:

- **P301**: `delete` of a property the object's type declares, which makes
  V8 store the object as a slow dictionary.
- **P302**: a signal or store property read on every iteration of a loop
  (or array callback) in an effect or computed, though nothing in the loop
  writes it: read it once before the loop.

It reports only what it can prove from the source, so it never flags
correct code; `enableDiagnostics()` in `fia/dev` still catches the cases
that only show at run time.

**Parameters**

- `options`: The TypeScript API, its `SyntaxKind` enum, and the tsconfig to check

**Returns** The problems found, in file and position order

````ts nocheck
```ts nocheck
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { check, formatProblem } from "@fia/core/check";

const api = new API({ cwd: process.cwd() });
const problems = await check({ api, SyntaxKind, project: "tsconfig.json" });
await api.close();
for (const problem of problems) console.error(formatProblem(problem));
```
````

Exported from `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/check/check.ts#L263)


### `checkFile` {#checkFile}

```ts nocheck
async function checkFile(options: CheckFileOptions): Promise<CheckProblem[]>;
```

Check one file of a project that is already open, for the same mistakes as
{@link check}. This is what an editor runs as you type: it reads the
snapshot you pass, so it sees unsaved changes when that snapshot is the
language server's, and opens nothing itself.

Declaration files, files under `node_modules` and Fia's own modules give no
problems, as in {@link check}.

**Parameters**

- `options`: The project, its `SyntaxKind` enum, and the file to check

**Returns** The file's problems, in position order

````ts nocheck
```ts nocheck
import { API } from "typescript/async";
import { SyntaxKind } from "typescript/ast";
import { checkFile } from "@fia/core/check";

const api = await API.fromLSPConnection({ pipe }); // the editor's language server
const snapshot = await api.getCurrentLanguageServerSnapshot();
const project = await snapshot.getDefaultProjectForFile(fileName);
if (project) for (const problem of await checkFile({ project, SyntaxKind, file: fileName })) show(problem);
await snapshot.dispose();
```
````

Exported from `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/check/check.ts#L329)


### `contrastRatio` {#contrastRatio}

```ts nocheck
function contrastRatio(foreground: string, background: string): number | undefined;
```

The WCAG contrast ratio between two CSS colours, from 1 (none) to 21
(black on white). WCAG AA asks for 4.5 for body text and 3 for large text
(24px, or 18.66px bold); AAA asks for 7 and 4.5. A translucent
foreground is blended over the background first.

**Parameters**

- `foreground`: Text colour: hex, rgb(), hsl() or a common named colour
- `background`: Background colour, in the same forms

**Returns** The ratio, or `undefined` if either colour can't be parsed

```ts nocheck
contrastRatio("#767676", "#ffffff"); // 4.54: passes AA
contrastRatio("#999", "white");      // 2.85: fails
```

Exported from `fia/a11y` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/a11y/audit.ts#L568)


### `formatProblem` {#formatProblem}

```ts nocheck
function formatProblem(problem: CheckProblem, cwd?: string): string;
```

Format a problem the way compilers do, `file:line:column - error W104: message`,
so editors and terminals link to the place.

**Parameters**

- `problem`: A problem from {@link check}
- `cwd`: Print the path relative to this directory (default: absolute)

**Returns** One line of text

````ts nocheck
```ts nocheck
for (const problem of await check(options)) console.error(formatProblem(problem, process.cwd()));
```
````

Exported from `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/check/check.ts#L353)


## Testing {#testing}

### `assertRuntimeIdle` {#assertRuntimeIdle}

```ts nocheck
function assertRuntimeIdle(): void;
```

Throw if the runtime isn't idle: an unbalanced push/pop of the execution
context, an unclosed batch, queued effects, or a leaked tracking/owner
scope. Always leaves the context stack drained so one failure doesn't
cascade into the following tests.

```ts nocheck
afterEach(() => {
  assertRuntimeIdle(); // fails the test that left a batch open or an effect queued
});
```

Exported from `fia/testing` · [Source](https://github.com/o-sofos/fia/blob/main/src/testing/runtime.ts#L45)


### `checkProperty` {#checkProperty}

```ts nocheck
function checkProperty<C>(name: string, spec: PropertySpec<C>): void;
```

Check a property over many generated cases. On failure the case is shrunk
and an error is thrown carrying the replay seed and the minimal case.

```ts nocheck
checkProperty("property: sum is order-independent", {
  generate: (r) => Array.from({ length: r.int(20) }, () => r.int(19) - 9),
  check: (xs) => {
    const total = xs.reduce((a, b) => a + b, 0);
    expect([...xs].reverse().reduce((a, b) => a + b, 0)).toBe(total);
  },
  shrink: shrinkArray,
});
```

Exported from `fia/testing` · [Source](https://github.com/o-sofos/fia/blob/main/src/testing/fuzz.ts#L217)


### `expectAccessible` {#expectAccessible}

```ts nocheck
function expectAccessible(target: { readonly container: Element } | Element | Document, options?: AuditOptions): void;
```

Fail the test if the rendered UI has any accessibility problem that
`audit` from `@fia/core/a11y` can find (WCAG 2.2 AA by default). The error
lists every violation: its code, the element, what is wrong and how to fix it.

Pass a `render()` result, an element, or `document` (which adds the
page-level rules: `<html lang>`, `<title>`, zoom, a main landmark).

**Parameters**

- `target`: What to check: a `render()` result, an element or a document
- `options`: Level, best-practice rules, and rules to skip

```ts nocheck
const view = render(() => App());
expectAccessible(view);                       // WCAG 2.2 AA
expectAccessible(view, { level: "AAA" });     // stricter contrast
view.dispose();
```

Exported from `fia/testing` · [Source](https://github.com/o-sofos/fia/blob/main/src/testing/a11y.ts#L27)


### `expectNoLeaks` {#expectNoLeaks}

```ts nocheck
function expectNoLeaks(fn: () => Promise<void>): Promise<void>;
function expectNoLeaks(fn: () => void): void;
```

Run `fn` with leak tracking, then assert nothing leaked. `fn` must tear
down what it created (e.g. call `view.dispose()`). An async `fn` is
awaited before the check: `await expectNoLeaks(async () => { ... })`.

```ts nocheck
expectNoLeaks(() => {
  const view = render(() => Counter());
  fire.click(view.get("button"));
  view.dispose();
});
```

Exported from `fia/testing` · [Source](https://github.com/o-sofos/fia/blob/main/src/testing/leaks.ts#L126)


### `fire` {#fire}

```ts nocheck
function fire(target: Target, type: string, init: EventInit = {}): Event;
```

Dispatch an arbitrary bubbling event.

```ts nocheck
fire(view.get("dialog"), "close");  // any event type
fire.click(view.get("button"));      // or a typed helper
```

Exported from `fia/testing` · [Source](https://github.com/o-sofos/fia/blob/main/src/testing/fire.ts#L28)


### `LeakedNode` {#LeakedNode}

```ts nocheck
interface LeakedNode {
    kind: "effect" | "computed";
    /** Remaining subscription count */
    deps: number;
    /** Creation stack, harness/runtime frames removed */
    stack: string;
}
```

An effect or computed still subscribed after its scope was disposed.

Exported from `fia/testing` · [Source](https://github.com/o-sofos/fia/blob/main/src/testing/leaks.ts#L25)


### `LeakTracker` {#LeakTracker}

```ts nocheck
interface LeakTracker {
    /** Nodes created since tracking started that are still subscribed. */
    leaked(): LeakedNode[];
    /** Total nodes recorded. */
    readonly created: number;
    /** Stop recording (idempotent). Already-recorded nodes are kept. */
    stop(): void;
    /** Stop, then throw a descriptive error if anything leaked. */
    expectNone(): void;
}
```

Records the reactive nodes created while active; see `trackLeaks`.

Exported from `fia/testing` · [Source](https://github.com/o-sofos/fia/blob/main/src/testing/leaks.ts#L34)


### `nextFrame` {#nextFrame}

```ts nocheck
function nextFrame(): Promise<void>;
```

Resolve after the next animation frame (for `onMount` callbacks).

```ts nocheck
const view = render(() => div((el, onMount) => onMount(() => el.focus())));
await nextFrame(); // onMount callbacks have run
```

Exported from `fia/testing` · [Source](https://github.com/o-sofos/fia/blob/main/src/testing/render.ts#L84)


### `PropertySpec` {#PropertySpec}

```ts nocheck
interface PropertySpec<C> {
    /** Build a case from a seeded generator. */
    generate(rng: Rng): C;
    /** Throw (e.g. via `expect`) if the case violates the property. */
    check(c: C): void;
    /** Smaller variants of a failing case, tried greedily. */
    shrink?(c: C): Iterable<C>;
    /** Pretty-print a case for the failure message. */
    show?(c: C): string;
    /** Cases to run (scaled by FIA_FUZZ_SCALE, overridden by FIA_FUZZ_RUNS). */
    runs?: number;
    /** Base seed (overridden by FIA_FUZZ_SEED). */
    seed?: number;
    /** Run before every attempt, including shrink attempts. Default: `resetDom`. */
    reset?(): void;
    /** Max shrink attempts. */
    shrinkBudget?: number;
}
```

How `checkProperty` builds, checks, shrinks and prints cases of type `C`.

Exported from `fia/testing` · [Source](https://github.com/o-sofos/fia/blob/main/src/testing/fuzz.ts#L155)


### `render` {#render}

```ts nocheck
function render(ui: () => unknown, options: { container?: HTMLElement } = {}): RenderResult;
```

Render `ui` into a fresh container attached to `document.body`, under its
own scope. `dispose()` tears down every effect, binding and control-flow
block the UI created, and removes the container.

```ts nocheck
const view = render(() => Counter());
fire.click(view.get("button"));
expect(view.text()).toContain("1");
view.dispose();
```

Exported from `fia/testing` · [Source](https://github.com/o-sofos/fia/blob/main/src/testing/render.ts#L41)


### `RenderResult` {#RenderResult}

```ts nocheck
interface RenderResult {
    /** The `<div data-testid="root">` the UI was rendered into. */
    readonly container: HTMLElement;
    /** Dispose all owned effects/computeds and detach the container. */
    dispose(): void;
    /** `container.textContent` */
    text(): string;
    /** `container.innerHTML` */
    html(): string;
    /** First match or throw — keeps tests from silently asserting on `null`. */
    get<E extends Element = HTMLElement>(selector: string): E;
    /** First match or `null`. */
    query<E extends Element = HTMLElement>(selector: string): E | null;
    /** All matches. */
    all<E extends Element = HTMLElement>(selector: string): E[];
}
```

What `render` returns: the container, queries over it, and `dispose()`.

Exported from `fia/testing` · [Source](https://github.com/o-sofos/fia/blob/main/src/testing/render.ts#L11)


### `resetDom` {#resetDom}

```ts nocheck
function resetDom(): void;
```

Drain the execution-context stack, dispose what a top-level `html()`,
`head()` or `body()` rendered, and empty the document (attributes on
`<html>` included).

```ts nocheck
afterEach(() => resetDom()); // when your runner has no Fia preload
```

Exported from `fia/testing` · [Source](https://github.com/o-sofos/fia/blob/main/src/testing/runtime.ts#L23)


### `rng` {#rng}

```ts nocheck
function rng(seed: number): Rng;
```

mulberry32 — fast, decent distribution, 32-bit state.

```ts nocheck
const r = rng(42);
const size = r.int(10);
const order = r.shuffle([1, 2, 3]);
```

Exported from `fia/testing` · [Source](https://github.com/o-sofos/fia/blob/main/src/testing/fuzz.ts#L49)


### `Rng` {#Rng}

```ts nocheck
interface Rng {
    readonly seed: number;
    /** Float in [0, 1) */
    next(): number;
    /** Integer in [0, n) */
    int(n: number): number;
    /** Integer in [min, max] */
    range(min: number, max: number): number;
    bool(probability?: number): boolean;
    pick<T>(items: readonly T[]): T;
    /** Pick by relative weight: `weighted([[3, "a"], [1, "b"]])` */
    weighted<T>(choices: readonly (readonly [number, T])[]): T;
    /** Fisher–Yates copy */
    shuffle<T>(items: readonly T[]): T[];
    /** A random subset (order preserved) */
    subset<T>(items: readonly T[], probability?: number): T[];
}
```

A seeded random generator, so a failing case can be replayed from its seed.

Exported from `fia/testing` · [Source](https://github.com/o-sofos/fia/blob/main/src/testing/fuzz.ts#L21)


### `shrinkArray` {#shrinkArray}

```ts nocheck
function* shrinkArray<T>(items: readonly T[], shrinkItem?: (item: T) => Iterable<T>): Generator<T[]>;
```

Smaller variants of an array: big chunks removed first (so a 200-op case
collapses fast), then single elements, then per-element shrinks.

```ts nocheck
checkProperty("property: a list renders every item", {
  generate: (r) => Array.from({ length: r.int(30) }, (_, i) => i),
  check: (items) => expect(items.length).toBeLessThan(31),
  shrink: shrinkArray, // tries shorter lists first
});
```

Exported from `fia/testing` · [Source](https://github.com/o-sofos/fia/blob/main/src/testing/fuzz.ts#L113)


### `shrinkInt` {#shrinkInt}

```ts nocheck
function* shrinkInt(n: number, toward = 0): Generator<number>;
```

Candidate smaller integers, closest-to-zero first.

```ts nocheck
[...shrinkInt(40)]; // smaller candidates, e.g. 0, 20, 30, 39
```

Exported from `fia/testing` · [Source](https://github.com/o-sofos/fia/blob/main/src/testing/fuzz.ts#L140)


### `trackLeaks` {#trackLeaks}

```ts nocheck
function trackLeaks(options: { stacks?: boolean } = {}): LeakTracker;
```

Start recording reactive nodes. Trackers nest: an inner tracker forwards to
the outer one, so both see the nodes created while it's active.

```ts nocheck
const tracker = trackLeaks();
const view = render(() => Counter());
view.dispose();
tracker.expectNone(); // throws, with creation stacks, if anything leaked
```

Exported from `fia/testing` · [Source](https://github.com/o-sofos/fia/blob/main/src/testing/leaks.ts#L70)


## Diagnostics {#diagnostics}

### `Diagnostic` {#Diagnostic}

```ts nocheck
interface Diagnostic {
  /** The warning code, e.g. `"W101"`; see the errors page. */
  code: string;
  /** The full message: code, what went wrong, how to fix it, and a docs link. */
  message: string;
  /**
   * The value the warning is about: the signal read or written, the effect
   * function, the element at fault (accessibility warnings, W2xx), or `undefined`.
   */
  subject: unknown;
  /** Where it happened, captured when the warning fired. */
  stack: string;
}
```

A diagnostic Fia reported.

Exported from `fia/dev` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/dev/dev.ts#L13)


### `DiagnosticsOptions` {#DiagnosticsOptions}

```ts nocheck
interface DiagnosticsOptions {
  /**
   * Warn when a writable signal is read once inside a render scope where a binding was
   * probably meant (W104). Default `true`.
   */
  untrackedReads?: boolean;
  /**
   * Audit the page for accessibility problems (W201–W232) after each render
   * and DOM change, against WCAG 2.2 AA. Default `true`. Pass audit options
   * to change the level or skip rules: `{ a11y: { level: "AAA" } }`, or
   * `false` to turn it off.
   */
  a11y?: boolean | AuditOptions;
  /**
   * Receives each diagnostic instead of the default `console.warn`. A given
   * code at a given call site is reported once.
   */
  onWarning?: (diagnostic: Diagnostic) => void;
}
```

Options for {@link enableDiagnostics}.

Exported from `fia/dev` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/dev/dev.ts#L28)


### `enableDiagnostics` {#enableDiagnostics}

```ts nocheck
function enableDiagnostics(options: DiagnosticsOptions = {}): () => void;
```

Turn on dev-mode warnings (`[Fia W1xx]`) for common mistakes:

- **W101**: an effect created outside any owner, which leaks.
- **W102**: a write inside a computed.
- **W103**: an element created with no parent context (it lands in `document.body`).
- **W104**: a writable signal read once while rendering where a reactive binding was meant.
- **W105**: a deprecated call shape (children after text on `button` and the other interactive elements).
- **W106**: an effect that writes a signal it read in the same run (it re-runs itself).
- **W107**: `Show`, `Each` or `Match` over something that reads no signals (static structure).
- **W108**: `hydrate` (or a prerendered `body()`) found server HTML the client renders differently;
  the diagnostic's `subject` is the node where they part.
- **W201–W232**: accessibility problems in the rendered page, checked against
  WCAG 2.2 AA after every DOM change (see `audit` in `fia/a11y`). Each is
  reported once per element, with the element as the diagnostic's `subject`.

Each code is reported once per call site. Returns a function that turns
the warnings off again.

Load it only in development, so production bundles leave it out:

**Parameters**

- `options`: Which checks to run and where warnings go

**Returns** A function that disables diagnostics

```ts nocheck
if (import.meta.env?.DEV) {
  const { enableDiagnostics } = await import("@fia/core/dev");
  enableDiagnostics();
}
```

Exported from `fia/dev` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/dev/dev.ts#L99)


### `InspectedNode` {#InspectedNode}

```ts nocheck
interface InspectedNode {
  /** Id within this inspector, the same in every snapshot. Sources and owners share the id space; an effect's owner entry has its node's id. */
  id: number;
  kind: "effect" | "computed";
  /** Id of the owner it was created under (see `owners`), or `null` if none: an effect with no owner is never disposed. */
  owner: number | null;
  /** `false` once it no longer listens to anything: disposed, or a computed nobody reads. */
  subscribed: boolean;
  /** Ids of what it read on its last run: sources and computeds. */
  deps: number[];
  /** How many times it has run, the first run included. */
  runs: number;
  /** Ids of the dependencies that had changed when it last re-ran: why it ran. Empty for the first run. */
  cause: number[];
  /** Where it was created (empty with `stacks: false`). */
  stack: string;
}
```

An effect or computed the inspector saw created.

Exported from `fia/devtools` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/devtools/devtools.ts#L20)


### `InspectedOwner` {#InspectedOwner}

```ts nocheck
interface InspectedOwner {
  id: number;
  /** `"effect"` when the owner is an effect; `"scope"` for every other owner. */
  kind: "effect" | "scope";
  /** Owners created under this one. */
  children: InspectedOwner[];
  /** Ids of the effects and computeds created directly under it. */
  nodes: number[];
}
```

A scope in the owner tree: a `root`/`mount`/`render`, a control-flow branch or list item, or an effect.

Exported from `fia/devtools` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/devtools/devtools.ts#L49)


### `InspectedSource` {#InspectedSource}

```ts nocheck
interface InspectedSource {
  id: number;
  kind: "source";
  /** Bumped on every write. */
  version: number;
  /** How many effects and computeds currently depend on it. */
  subscribers: number;
}
```

Something effects and computeds read: a signal or a store key. Computeds appear in `nodes` instead.

Exported from `fia/devtools` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/devtools/devtools.ts#L39)


### `Inspector` {#Inspector}

```ts nocheck
interface Inspector {
  /** The graph and owner tree right now, as plain JSON-safe data. */
  snapshot(): InspectorSnapshot;
  /** Stop recording and release every node it held. Idempotent. */
  stop(): void;
}
```

A running inspector; see {@link startInspector}.

Exported from `fia/devtools` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/devtools/devtools.ts#L72)


### `InspectorOptions` {#InspectorOptions}

```ts nocheck
interface InspectorOptions {
  /** Capture a creation stack for each node. Default `true`. */
  stacks?: boolean;
  /**
   * Also expose the inspector as `globalThis[global]`, so a browser console
   * or an agent driving the page can call `snapshot()` on it.
   */
  global?: string;
}
```

Options for {@link startInspector}.

Exported from `fia/devtools` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/devtools/devtools.ts#L80)


### `InspectorSnapshot` {#InspectorSnapshot}

```ts nocheck
interface InspectorSnapshot {
  /** The scheduler's global state; between operations every count is 0 and every flag false. */
  runtime: ReturnType<typeof inspectRuntime>;
  /** Every effect and computed created since the inspector started, in creation order. */
  nodes: InspectedNode[];
  /** Every source those nodes currently read. */
  sources: InspectedSource[];
  /** The owner tree: the outermost owners of the nodes, each with its subtree. */
  owners: InspectedOwner[];
}
```

One JSON-serializable picture of the reactive runtime.

Exported from `fia/devtools` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/devtools/devtools.ts#L60)


### `startInspector` {#startInspector}

```ts nocheck
function startInspector(options: InspectorOptions = {}): Inspector;
```

Start recording effects and computeds as they're created and run. Call it
before mounting the app; `snapshot()` then returns the reactive graph and
owner tree as JSON: who reads what, who owns whom, how often each node
ran, and which dependency change caused its last run.

It holds every node it saw until `stop()`, so use it in development only.

**Parameters**

- `options`: Stack capture, and a global name to expose it under

**Returns** The inspector: `snapshot()` and `stop()`

```ts nocheck
import { startInspector } from "@fia/core/devtools";

const inspector = startInspector({ global: "__fia" });
mount(App, "#app");

// later, e.g. from the browser console or an agent's page.evaluate():
const { nodes, owners } = inspector.snapshot();
const unowned = nodes.filter((n) => n.subscribed && n.owner === null);
console.log(JSON.stringify(owners, null, 2));
```

Exported from `fia/devtools` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/devtools/devtools.ts#L136)


## Types {#types}

### `A11yRule` {#A11yRule}

```ts nocheck
interface A11yRule {
  /** The warning code, e.g. `"W201"`; see the errors page. */
  readonly code: string;
  /** A short stable id, e.g. `"img-alt"`. */
  readonly id: string;
  /** The WCAG 2.2 success criterion it checks, e.g. `"1.1.1"`. */
  readonly wcag: string;
  /** The criterion's level, or `"best-practice"` for checks beyond WCAG. */
  readonly level: WcagLevel | "best-practice";
  /** One line on what the rule requires. */
  readonly title: string;
}
```

What an audit rule checks.

Exported from `fia/a11y` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/a11y/audit.ts#L23)


### `A11yViolation` {#A11yViolation}

```ts nocheck
interface A11yViolation {
  /** The warning code, e.g. `"W201"`. */
  readonly code: string;
  /** The rule id, e.g. `"img-alt"`. */
  readonly rule: string;
  /** The WCAG success criterion, e.g. `"1.1.1"`. */
  readonly wcag: string;
  /** The criterion's level, or `"best-practice"`. */
  readonly level: WcagLevel | "best-practice";
  /** The element at fault. */
  readonly element: Element;
  /** The full message: code, element, what is wrong, how to fix it, and a docs link. */
  readonly message: string;
}
```

One accessibility problem found by {@link audit}.

Exported from `fia/a11y` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/a11y/audit.ts#L37)


### `AnchorElementFactory` {#AnchorElementFactory}

```ts nocheck
interface AnchorElementFactory {
  /** Create an empty anchor */
  (): HTMLAnchorElement;


  /** Create anchor with children callback only */
  (children: ChildrenCallback<HTMLAnchorElement>): HTMLAnchorElement;


  /** Create anchor with href shorthand */
  (href: string): HTMLAnchorElement;

  /** Create anchor with href and text shorthand */
  (href: string, text: TextContent): HTMLAnchorElement;

  /** Create anchor with props only (generic, for SmartElement inference) */
  <const P extends LooseElementProps<"a">>(
    props: P & ContextualValidateProps<P, LooseElementProps<"a">, "a">,
  ): SmartElement<"a", P>;

  /** Create anchor with props and children (generic) */
  <const P extends LooseElementProps<"a">>(
    props: P & ContextualValidateProps<P, LooseElementProps<"a">, "a">,
    children: ChildrenCallback<SmartElement<"a", P>>,
  ): SmartElement<"a", P>;

  /** Create anchor with href, text, and additional props */
  <const P extends Omit<LooseElementProps<"a">, "href">>(
    href: string,
    text: TextContent,
    props: P &
      ContextualValidateProps<P, Omit<LooseElementProps<"a">, "href">, "a">,
  ): SmartElement<"a", P & { href: string }>;
}
```

Factory for anchor elements with href/text shorthand.
Overloads: a(), a(href), a(href, text), a(href, text, props), plus existing patterns

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/AnchorElementFactory.ts#L21)


### `AssignableString` {#AssignableString}

```ts nocheck
type AssignableString = string & {
  readonly __assignable?: unique symbol;
};
```

Branded string type that prevents union simplification.
This allows `"1rem" | AssignableString` to remain as-is instead of
being simplified to just `string` or `CSSLength`.

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/elements.ts#L198)


### `AuditOptions` {#AuditOptions}

```ts nocheck
interface AuditOptions {
  /**
   * The WCAG level to hold the UI to. `"AA"` (the default) is the level laws
   * and procurement rules ask for; `"AAA"` also raises the contrast minimum
   * to 7:1; `"A"` skips the AA rules.
   */
  level?: WcagLevel;
  /** Include best-practice rules (heading order, a main landmark). Default `true`. */
  bestPractices?: boolean;
  /** Rule ids or codes to skip, e.g. `["color-contrast"]` or `["W224"]`. */
  disable?: readonly string[];
}
```

Options for {@link audit}.

Exported from `fia/a11y` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/a11y/audit.ts#L53)


### `Bindable` {#Bindable}

```ts nocheck
type Bindable<T> = T | Signal<T | null | undefined>;
```

An attribute/property value: a static value, or a signal that may also be
`null`/`undefined` — which removes the attribute (or resets the property).

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L1763)


### `BuildOptions` {#BuildOptions}

```ts nocheck
interface BuildOptions {
  /** The `Bun` global. */
  readonly bun: BuildRuntime;
  /** The project folder (`process.cwd()`); the entry, `.fia/` and `dist/` are in it. */
  readonly cwd: string;
  /** The DOM to prerender in: `GlobalRegistrator` from `@happy-dom/global-registrator`. Omit it, or set `prerender: false`, to build without prerendering. */
  readonly dom?: PrerenderDom;
  /** The app's entry, relative to `cwd`. Default: `src/main.ts` if it exists, else `main.ts`. */
  readonly entry?: string;
  /** Output folder, relative to `cwd`. Default `dist`. */
  readonly outdir?: string;
  /** Run `main.ts` once at build time and put its head and body in the HTML. Default true when `dom` is given. */
  readonly prerender?: boolean;
  /** The page's URL while prerendering (what `location` says). Default `http://localhost/`. */
  readonly url?: string;
  /** Give up waiting for `resource` data while prerendering after this many milliseconds. Default 10000. */
  readonly timeout?: number;
}
```

Options for {@link build}.

Exported from `fia/build` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/build/build.ts#L82)


### `BuildResult` {#BuildResult}

```ts nocheck
interface BuildResult {
  /** Whether bundling succeeded. When it didn't, `logs` says why. */
  readonly success: boolean;
  /** The files written, with their sizes in bytes. */
  readonly files: readonly { readonly path: string; readonly size: number }[];
  /** The bundler's messages. */
  readonly logs: readonly unknown[];
}
```

What {@link build} produced.

Exported from `fia/build` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/build/build.ts#L102)


### `BuildRuntime` {#BuildRuntime}

```ts nocheck
interface BuildRuntime {
  /** `Bun.serve`: serves the generated page (an HTML import) with hot reload. */
  serve(options: {
    port?: number;
    routes: Record<string, HtmlBundle>;
    development: boolean | { hmr: boolean; console: boolean };
  }): { readonly url: URL; stop(): unknown };
  /** `Bun.build`: bundles the generated page, its script, CSS and assets. */
  build(options: { entrypoints: string[]; outdir: string; minify: boolean; throw: boolean }): Promise<{
    readonly success: boolean;
    readonly logs: readonly unknown[];
    readonly outputs: readonly { readonly path: string; readonly size: number }[];
  }>;
  /** `Bun.write`: writes the generated page (creating its folder). */
  write(path: string, data: string): Promise<number>;
  /** `Bun.file`: finds the entry. */
  file(path: string): { exists(): Promise<boolean> };
}
```

The part of the `Bun` global the dev server and build use. Typed
structurally so Fia needs no Bun types: pass `Bun` itself.

Exported from `fia/build` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/build/build.ts#L26)


### `CheckFileOptions` {#CheckFileOptions}

```ts nocheck
interface CheckFileOptions {
  /**
   * The project the file belongs to, from a snapshot you hold: in an editor,
   * `snapshot.getDefaultProjectForFile(file)` on the language server's
   * current snapshot, which includes unsaved changes.
   */
  readonly project: TsProject;
  /** `SyntaxKind` from `typescript/unstable/ast` (7.0) or `typescript/ast` (7.1). */
  readonly SyntaxKind: TsSyntaxKind;
  /** The file's absolute path. */
  readonly file: string;
}
```

What {@link checkFile} needs: a project that is already open, its `SyntaxKind` enum, and the file to check.

Exported from `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/check/check.ts#L291)


### `CheckOptions` {#CheckOptions}

```ts nocheck
interface CheckOptions {
  /** `new API({ cwd })` from `typescript/unstable/async` (7.0) or `typescript/async` (7.1). check() doesn't close it. */
  readonly api: TsApi;
  /** `SyntaxKind` from `typescript/unstable/ast` (7.0) or `typescript/ast` (7.1). */
  readonly SyntaxKind: TsSyntaxKind;
  /** The tsconfig to check, relative to the API's `cwd`. */
  readonly project: string;
  /**
   * Which of the project's files to check. Default: every file but
   * declaration files, `node_modules` and Fia's own source.
   */
  readonly include?: (fileName: string) => boolean;
}
```

What {@link check} needs: the TypeScript API, its `SyntaxKind` enum, and the project to read.

Exported from `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/check/check.ts#L149)


### `CheckProblem` {#CheckProblem}

```ts nocheck
interface CheckProblem {
  /**
   * The mistake's code; see the errors page. A `W1xx` code is also what
   * `fia/dev` warns with at run time; a `P3xx` code is a performance mistake,
   * reported only here.
   */
  readonly code: "W101" | "W102" | "W103" | "W104" | "W106" | "P301" | "P302";
  /** The file's absolute path. */
  readonly file: string;
  /** 1-based line. */
  readonly line: number;
  /** 1-based column. */
  readonly column: number;
  /** 1-based line where the code the problem is about ends. */
  readonly endLine: number;
  /** 1-based column just past the end of the code the problem is about, so an editor can underline it. */
  readonly endColumn: number;
  /** What is wrong and how to fix it, starting with `[Fia W1xx]` and ending with a link to the errors page. */
  readonly message: string;
}
```

One mistake found by {@link check}.

Exported from `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/check/check.ts#L164)


### `Child` {#Child}

```ts nocheck
type Child =
  | string
  | number
  | boolean
  | Signal<Renderable>
  | (() => void)
  | HTMLElement
  | Child[]
  | null
  | undefined;
```

Valid child types for element content.
Can be text, numbers, booleans, reactive signals, elements, or render callbacks.

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/elements.ts#L178)


### `ChildrenCallback` {#ChildrenCallback}

```ts nocheck
type ChildrenCallback<E> = (el: E, onMount: OnMountCallback) => void;
```

Callback for creating child elements within a parent.
Receives the parent element reference and an onMount helper.

```ts nocheck
div((el, onMount) => {
  p({ textContent: "Child element" });
  onMount(() => console.log("Mounted!"));
});
```

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/elements.ts#L172)


### `Context` {#Context}

```ts nocheck
// exported as Context
interface ExecutionContext {
  appendChild(node: Node): Node;
}
```

Interface for any object that can act as a parent context.
Usually an HTMLElement, but can be a proxy for reactive blocks.

Exported from `fia`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/context/context.ts#L16)


### `ContextKey` {#ContextKey}

```ts nocheck
interface ContextKey<T> {
  readonly id: symbol;
  /** Shown in errors */
  readonly name: string;
  /** Whether `useContext` falls back to `defaultValue` when nothing provides the context */
  readonly hasDefault: boolean;
  readonly defaultValue: T | undefined;
}
```

A value passed down the component tree without threading it through every
call: `provide` it around a subtree, read it anywhere inside with
`useContext`. Create one with `createContext`.

Exported from `fia`, `fia/signals` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L294)


### `ContextualValidateProps` {#ContextualValidateProps}

```ts nocheck
type ContextualValidateProps<P, Target, K = never> = {
  [Key in keyof P]: Key extends keyof Target
  ? Key extends "style"
    ? ValidateStyle<P[Key], Target[Key]>
    : Target[Key]
  : Key extends `data-${string}`
  ? P[Key]
  : never;
} & AriaRoleRequirements<K, P>;
```

Validates that all properties in P are present in Target or match allowable
patterns (data-*). Non-matching keys map to `never`, poisoning the
intersection so excess props are rejected.

Event handlers deliberately pass through the Target type untouched: the
generic constraint is then the single contextual source for handler
parameters, which keeps editor hovers clean — re-typing handlers here
would union a second, near-identical event type onto the parameter.

K (the tag) enables role checks: a literal `role` must come with the ARIA
attributes WAI-ARIA requires for it, unless the element supplies them
natively — see AriaRoleRequirements.

Style objects are validated one level deeper: `const P` inference means the
object is checked by assignability, not as a fresh literal, so without this
misspelled CSS properties (`colr`, `widht`) would slip through silently.

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/elements.ts#L80)


### `DevOptions` {#DevOptions}

```ts nocheck
interface DevOptions {
  /** The `Bun` global. */
  readonly bun: BuildRuntime;
  /** The project folder (`process.cwd()`); the entry and `.fia/` are in it. */
  readonly cwd: string;
  /** The app's entry, relative to `cwd`. Default: `src/main.ts` if it exists, else `main.ts`. */
  readonly entry?: string;
  /** Port to listen on. Default 3000. */
  readonly port?: number;
  /**
   * Hot reload. Default true. When the system has no file watcher left to
   * give it, `dev` serves without it and warns with W002.
   */
  readonly hmr?: boolean;
  /** Where to print warnings. Default `console.warn`. */
  readonly warn?: (message: string) => void;
}
```

Options for {@link dev}.

Exported from `fia/build` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/build/build.ts#L63)


### `DevServer` {#DevServer}

```ts nocheck
interface DevServer {
  /** Where it serves the app. */
  readonly url: URL;
  /** Whether hot reload is on: false when turned off, or when the system had no file watcher for it (W002). */
  readonly hmr: boolean;
  /** Stop serving. */
  stop(): void;
}
```

A running dev server.

Exported from `fia/build` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/build/build.ts#L112)


### `DistributiveOmit` {#DistributiveOmit}

```ts nocheck
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, K>
  : never;
```

Helper to make Omit distributive over unions.
This ensures that keys unique to specific union members (like 'capture' on file input)
are preserved, and discriminated unions stay discriminated.

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/elements.ts#L49)


### `DocumentElementFactory` {#DocumentElementFactory}

```ts nocheck
interface DocumentElementFactory<K extends DocumentTag> extends ElementFactory<K> {}
```

The type of `html`, `head` and `body`. Called at the top level of a
program (no parent, or `head`/`body` inside a top-level `html()`), they
render into `document.documentElement` / `document.head` /
`document.body` instead of creating a new element, and return it. Inside
any other parent they create a new element like any other element
function (a whole document in a server render, for example).

Its own name lets `fia/check` tell them apart from other element
functions: they're meant to be called at the top level, so W103 doesn't
apply to them.

```ts nocheck
html({ lang: "en" }, () => {
  head(() => title("My app"));
  body(() => h1("Hello"));
});
```

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/DocumentElementFactory.ts#L37)


### `DOMPropertyKey` {#DOMPropertyKey}

```ts nocheck
type DOMPropertyKey =
  | "value"
  | "checked"
  | "selected"
  | "muted"
  | "currentTime"
  | "volume"
  | "indeterminate"
  | "defaultValue"
  | "defaultChecked"
  | "textContent"
  | "innerText";
```

Properties that should be set as DOM properties rather than attributes.
These properties have special behavior and must be set directly on the element.

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/elements.ts#L283)


### `ElementFactory` {#ElementFactory}

```ts nocheck
interface ElementFactory<K extends keyof HTMLElementTagNameMap> {
  /**
   * Create an empty element.
   * @example div()
   */
  (): E<K>;

  /**
   * Create element with props only.
   * @param props - Element attributes, styles, and event handlers
   * @example div({ style: { color: "red" } })
   * @example input({ type: "email", placeholder: "Enter email" })
   */
  <const P extends LooseElementProps<K>>(
    props: P & ContextualValidateProps<P, LooseElementProps<K>, K>,
  ): SmartElement<K, P>;

  /**
   * Create element with children callback only.
   * @param children - Function that creates child elements (runs in parent context)
   * @example div(() => { h2("Title"); p("Content"); })
   */
  (children: ChildrenCallback<E<K>>): E<K>;

  /**
   * Create element with props and children (most common pattern).
   * @param props - Element attributes, styles, and event handlers
   * @param children - Function that creates child elements
   * @example div({ class: "card" }, () => { h3("Title"); p("Body"); })
   */
  <const P extends LooseElementProps<K>>(
    props: P & ContextualValidateProps<P, LooseElementProps<K>, K>,
    children: ChildrenCallback<SmartElement<K, P>>,
  ): SmartElement<K, P>;
}
```

Factory function for creating HTML elements with auto-mounting to parent context.

Provides 8 flexible overloads covering all common element creation patterns.
Supports reactive content, type-safe props, and nested children.

```ts nocheck
// 1. Empty element
div();
```

```ts nocheck
// 2. Text content (static or reactive)
h1("Hello World");
h1($(() => `Count: ${count.value}`));
```

```ts nocheck
// 3. Props only (with full type safety and IntelliSense)
div({
  id: "main",
  class: "container",
  style: { color: "red", padding: "1rem" }
});
```

```ts nocheck
// 4. Children callback (automatic parent context)
div(() => {
  h2("Nested heading");
  p("Nested paragraph");
});
```

```ts nocheck
// 5. Props + children (most common pattern)
div({ class: "card" }, () => {
  h3("Card Title");
  p("Card content");
});

// 6. Content + props - Use textContent prop
button({
  textContent: "Click me",
  onclick: () => alert("Clicked!"),
  class: "btn-primary"
});
```

```ts nocheck
// 7. Content + children - Use textContent prop
section({ textContent: "Header" }, () => {
  p({ textContent: "Additional content" });
});
```

```ts nocheck
// 8. All three: content + props + children - Use textContent prop
article({ textContent: "Title", class: "post" }, () => {
  p({ textContent: "Post body" });
  span({ textContent: "Footer" });
});
```

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/ElementFactory.ts#L74)


### `ElementProps` {#ElementProps}

```ts nocheck
type ElementProps<K extends keyof HTMLElementTagNameMap> =
    & (K extends keyof ElementPropsMap ? ElementPropsMap[K] : GlobalAttributes)
    & EventHandlers<HTMLElementTagNameMap[K]>
    & DataAttributes
    & AriaAttributes;
```

Union of all attributes and event handlers for a given element.

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/attributes/html-attributes.ts#L530)


### `HtmlBundle` {#HtmlBundle}

```ts nocheck
interface HtmlBundle {
  /** The HTML file's path. */
  readonly index: string;
}
```

What importing an HTML file gives in Bun (`HTMLBundle`): a page `serve` can route to.

Exported from `fia/build` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/build/build.ts#L46)


### `ImgElementFactory` {#ImgElementFactory}

```ts nocheck
interface ImgElementFactory {
  /** Create img with src and alt shorthand */
  (src: string, alt: string): HTMLImageElement;

  /** Create img with props only; `alt` is required (generic, for SmartElement inference) */
  <const P extends ImgProps>(
    props: P & ContextualValidateProps<P, LooseElementProps<"img">, "img">,
  ): SmartElement<"img", P>;

  /** Create img with src, alt, and additional props */
  <const P extends Omit<LooseElementProps<"img">, "src" | "alt">>(
    src: string,
    alt: string,
    props: P &
      ContextualValidateProps<
        P,
        Omit<LooseElementProps<"img">, "src" | "alt">,
        "img"
      >,
  ): SmartElement<"img", P & { src: string; alt: string }>;
}
```

Factory for img elements with src/alt shorthand. Every form requires `alt`
(WCAG 1.1.1): describe what the image shows or does, or pass `alt: ""` for
a purely decorative image so screen readers skip it.
Overloads: img(src, alt), img(src, alt, props), img(props with alt)

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/ImgElementFactory.ts#L17)


### `InteractiveElementFactory` {#InteractiveElementFactory}

```ts nocheck
interface InteractiveElementFactory<
  K extends keyof HTMLElementTagNameMap,
> {
  /** Create an empty element */
  (): E<K>;

  /** Create element with children callback only */
  (children: ChildrenCallback<E<K>>): E<K>;

  /** Create element with text content */
  (text: TextContent): E<K>;

  /** Create element with text and click handler shorthand */
  (text: TextContent, onclick: (e: TypedEvent<E<K>, PointerEvent>) => void): E<K>;

  /** Create element with props only (generic, for SmartElement inference) */
  <const P extends LooseElementProps<K>>(
    props: P & ContextualValidateProps<P, LooseElementProps<K>, K>,
  ): SmartElement<K, P>;

  /** Create element with props and children (generic) */
  <const P extends LooseElementProps<K>>(
    props: P & ContextualValidateProps<P, LooseElementProps<K>, K>,
    children: ChildrenCallback<SmartElement<K, P>>,
  ): SmartElement<K, P>;

  /** Create element with text content and props */
  <const P extends LooseElementProps<K>>(
    text: TextContent,
    props: P & ContextualValidateProps<P, LooseElementProps<K>, K>,
  ): SmartElement<K, P>;

  /** Create element with text content, props and click handler shorthand */
  <const P extends LooseElementProps<K>>(
    text: TextContent,
    props: P & ContextualValidateProps<P, LooseElementProps<K>, K>,
    onclick: (e: TypedEvent<E<K>, PointerEvent>) => void,
  ): SmartElement<K, P>;
}
```

Factory for interactive elements with text + handler shorthand.
Adds: el(text), el(text, onclick), el(text, props), el(text, props, onclick)

After text, a function is the click handler. To give the element children
as well, use the props form: `button({ class: "icon" }, () => { … })`.

Elements: button, summary, option, optgroup

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/InteractiveElementFactory.ts#L31)


### `MaybeSignal` {#MaybeSignal}

```ts nocheck
type MaybeSignal<T> = T | Signal<T>;
```

A value that can be either a static value `T` or a `Signal<T>`.
Used for reactive properties and content.

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L1757)


### `Mutable` {#Mutable}

```ts nocheck
type Mutable<T> = { value: T;[MUTABLE]: true };
```

Wrapper for mutable primitive values

Exported from `fia`, `fia/signals`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L1170)


### `OnMountCallback` {#OnMountCallback}

```ts nocheck
type OnMountCallback = (cb: () => void | (() => void)) => void;
```

Callback that executes after an element is mounted to the DOM.
Use this to access layout properties like `offsetHeight`.

```ts nocheck
div((el, onMount) => {
  onMount(() => console.log(el.offsetHeight));
});
```

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/elements.ts#L158)


### `PrerenderDom` {#PrerenderDom}

```ts nocheck
interface PrerenderDom {
  /** Install `window`, `document` and the other DOM globals. */
  register(options?: { url?: string }): void;
  /** Remove them again. */
  unregister(): Promise<unknown>;
}
```

A DOM to prerender in, installed as globals while `main.ts` runs once:
`GlobalRegistrator` from `@happy-dom/global-registrator`.

Exported from `fia/build` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/build/build.ts#L55)


### `Renderable` {#Renderable}

```ts nocheck
type Renderable = string | number | boolean | null | undefined;
```

Types that can be rendered as text content in an element.
Includes primitives that will be converted to strings.

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/elements.ts#L114)


### `RenderToStringAsyncOptions` {#RenderToStringAsyncOptions}

```ts nocheck
interface RenderToStringAsyncOptions extends RenderToStringOptions {
  /** Give up waiting for resources after this many milliseconds and render what's there. Default 10000. */
  timeout?: number;
}
```

Options for {@link renderToStringAsync}.

Exported from `fia/server` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/server/server.ts#L34)


### `RenderToStringOptions` {#RenderToStringOptions}

```ts nocheck
interface RenderToStringOptions {
  /**
   * A DOM window to build the elements in, e.g. `new Window()` from
   * happy-dom or `parseHTML("")` from linkedom. Omit it where a global
   * `document` already exists (a browser, or tests with a DOM).
   */
  window?: ServerWindow;
}
```

Options for {@link renderToString} and {@link renderToStringAsync}.

Exported from `fia/server` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/server/server.ts#L24)


### `Resource` {#Resource}

```ts nocheck
interface Resource<T> extends Signal<ResourceState<T>> {
  /** Run the fetcher again with the current source; the request in flight is aborted. */
  refetch(): void;
}
```

A signal of a request's state, plus `refetch()` to run the fetcher again.
Read it like any signal; `Match(users, "status", { ... })` renders each state.

Exported from `fia`, `fia/signals` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/resource.ts#L20)


### `ResourceState` {#ResourceState}

```ts nocheck
type ResourceState<T> =
  | { readonly status: "loading"; readonly previous: T | undefined }
  | { readonly status: "ready"; readonly data: T }
  | { readonly status: "error"; readonly error: unknown };
```

The state of a `resource`: loading (with the last data, if any), ready
with its data, or failed with the error. Match it by `status`.

Exported from `fia`, `fia/signals` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/resource.ts#L11)


### `RunOptions` {#RunOptions}

```ts nocheck
interface RunOptions extends BuildOptions {
  /** The arguments after the script: `["dev"]`, `["build", "src/main.ts", "--outdir", "out"]`. */
  readonly argv: readonly string[];
  /** Where to print. Default `console.log` / `console.error`. */
  readonly log?: (line: string) => void;
  /** Where to print errors. Default `console.error`. */
  readonly error?: (line: string) => void;
}
```

Options for {@link run}: those of {@link build} plus the command line.

Exported from `fia/build` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/build/build.ts#L122)


### `ServerWindow` {#ServerWindow}

```ts nocheck
interface ServerWindow {
  readonly document: object;
}
```

The part of a DOM `window` server rendering uses: its `document`, which
becomes the global `document` while rendering. Typed loosely so windows
from happy-dom, linkedom or jsdom fit without casts.

Exported from `fia/server` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/server/server.ts#L19)


### `Signal` {#Signal}

```ts nocheck
interface Signal<T> {
  /** Call the signal as a function to read its value (tracks dependencies). */
  (): Readable<T>;
  /** Read the current value (tracks dependencies). */
  readonly value: Readable<T>;
  /** Read the current value without tracking dependencies. */
  peek(): Readable<T>;
}
```

A read-only reactive signal.

Signals track their dependencies automatically and update when dependencies change.
Read the value by calling the signal or accessing `.value`.

```ts nocheck
const count = $(Mut(0));
const double = $(() => count.value * 2); // Signal<number>

double.value; // 0
count.value = 5;
double.value; // 10
```

Exported from `fia`, `fia/signals`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L853)


### `SVGAnimationEventHandlers` {#SVGAnimationEventHandlers}

```ts nocheck
interface SVGAnimationEventHandlers<E extends Element = SVGElement> {
    onbegin?: (event: TypedEvent<E, Event>) => void;
    onend?: (event: TypedEvent<E, Event>) => void;
    onrepeat?: (event: TypedEvent<E, Event>) => void;
}
```

SMIL timing events on animate/animateMotion/animateTransform/set

Exported from `fia/svg` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/svg/svg.ts#L240)


### `SVGElementFactory` {#SVGElementFactory}

```ts nocheck
interface SVGElementFactory<K extends keyof SVGElementPropsMap> {
    (props: SVGProps<K>, children: () => void): SVGElementOf<K>;
    (children: () => void): SVGElementOf<K>;
    (props: SVGProps<K>): SVGElementOf<K>;
    (): SVGElementOf<K>;
}
```

An SVG container element factory (`svg`, `g`, `defs`, …): call it with
props, a children callback, both, or nothing. Creates the element in the
SVG namespace and appends it to the current parent.

Exported from `fia/svg` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/svg/svg.ts#L943)


### `SVGElementOf` {#SVGElementOf}

```ts nocheck
type SVGElementOf<K extends keyof SVGElementPropsMap> = K extends keyof SVGElementTagNameMap
    ? SVGElementTagNameMap[K]
    : SVGElement;
```

The DOM element type for an SVG tag (SVGCircleElement for "circle", ...)

Exported from `fia/svg` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/svg/svg.ts#L929)


### `SVGEventHandlers` {#SVGEventHandlers}

```ts nocheck
type SVGEventHandlers<E extends Element = SVGElement> = PreciseEventHandlers<E>;
```

UI event handlers for an SVG element: the same map as HTML elements
(SVGElementEventMap = element + global event maps), element-typed.

Exported from `fia/svg` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/svg/svg.ts#L237)


### `SVGProps` {#SVGProps}

```ts nocheck
type SVGProps<K extends keyof SVGElementPropsMap> = SVGElementPropsMap[K] &
    (SVGElementPropsMap[K] extends SVGEventTarget ? SVGEventHandlers<SVGElementOf<K>> : unknown) &
    (SVGElementPropsMap[K] extends SVGAnimationTarget ? SVGAnimationEventHandlers<SVGElementOf<K>> : unknown);
```

Props for an SVG tag: its attributes plus element-typed event handlers

Exported from `fia/svg` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/svg/svg.ts#L934)


### `SVGTextElementFactory` {#SVGTextElementFactory}

```ts nocheck
interface SVGTextElementFactory<K extends keyof SVGElementPropsMap> {
    (props: SVGProps<K>, text: string | number | Signal<unknown>): SVGElementOf<K>;
    (props: SVGProps<K>, children: () => void): SVGElementOf<K>;
    (props: SVGProps<K>): SVGElementOf<K>;
    (text: string | number | Signal<unknown>): SVGElementOf<K>;
    (): SVGElementOf<K>;
}
```

An SVG element factory for elements that hold text (`text`, `tspan`,
`title`, …): pass the text (or a signal of it) with or without props.

Exported from `fia/svg` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/svg/svg.ts#L959)


### `SVGVoidElementFactory` {#SVGVoidElementFactory}

```ts nocheck
interface SVGVoidElementFactory<K extends keyof SVGElementPropsMap> {
    (props?: SVGProps<K>): SVGElementOf<K>;
}
```

An SVG element factory that takes props only (`circle`, `rect`, `path`, …).

Exported from `fia/svg` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/svg/svg.ts#L951)


### `TextContent` {#TextContent}

```ts nocheck
type TextContent = string | number | Signal<string | number>;
```

Text content that can be passed as a shorthand first argument.
Supports static strings, numbers, or reactive signals.

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/elements.ts#L120)


### `TextElementFactory` {#TextElementFactory}

```ts nocheck
interface TextElementFactory<K extends keyof HTMLElementTagNameMap> {
  /** Create an empty element */
  (): E<K>;


  /** Create element with children callback only */
  (children: ChildrenCallback<E<K>>): E<K>;


  /** Create element with text content */
  (text: TextContent): E<K>;

  /** Create element with text content and children */
  (text: TextContent, children: ChildrenCallback<E<K>>): E<K>;

  /** Create element with props only (generic, for SmartElement inference) */
  <const P extends LooseElementProps<K>>(
    props: P & ContextualValidateProps<P, LooseElementProps<K>, K>,
  ): SmartElement<K, P>;

  /** Create element with props and children (generic) */
  <const P extends LooseElementProps<K>>(
    props: P & ContextualValidateProps<P, LooseElementProps<K>, K>,
    children: ChildrenCallback<SmartElement<K, P>>,
  ): SmartElement<K, P>;

  /** Create element with text content and props */
  <const P extends LooseElementProps<K>>(
    text: TextContent,
    props: P & ContextualValidateProps<P, LooseElementProps<K>, K>,
  ): SmartElement<K, P>;

  /** Create element with text content, props, and children */
  <const P extends LooseElementProps<K>>(
    text: TextContent,
    props: P & ContextualValidateProps<P, LooseElementProps<K>, K>,
    children: ChildrenCallback<SmartElement<K, P>>,
  ): SmartElement<K, P>;
}
```

Factory for elements that commonly hold text content.
Adds text shorthand overloads: el(text), el(text, props), el(text, children), el(text, props, children)

Elements: h1-h6, p, div, span, article, section, aside, header, footer,
          main, blockquote, figcaption, label, legend, caption, strong,
          em, small, mark, code, pre, samp, kbd, var_, i, b, u, s, del,
          ins, sub, sup, li, td, th, output

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/TextElementFactory.ts#L27)


### `TsApi` {#TsApi}

```ts nocheck
type TsApi = TsApi70 | TsApi71;
```

An instance of `API` from TypeScript 7.0 (`typescript/unstable/async`) or 7.1 (`typescript/async`).

Exported from `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/check/check.ts#L128)


### `TsApi70` {#TsApi70}

```ts nocheck
interface TsApi70 {
  /** Open a project; check() opens the one you name. */
  updateSnapshot(params: { openProject: string }): Promise<TsSnapshot>;
}
```

An instance of `API` from TypeScript 7.0's `typescript/unstable/async`.

Exported from `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/check/check.ts#L116)


### `TsApi71` {#TsApi71}

```ts nocheck
interface TsApi71 {
  /** Open projects; check() opens the one you name. */
  createSnapshot(params: { openProjects: readonly string[] }): Promise<TsSnapshot>;
}
```

An instance of `API` from TypeScript 7.1's `typescript/async`.

Exported from `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/check/check.ts#L122)


### `TsChecker` {#TsChecker}

```ts nocheck
interface TsChecker {
  /** The types of the nodes. */
  getTypeAtLocation(nodes: readonly TsNode[]): Promise<readonly (TsType | undefined)[]>;
  /** The symbols the nodes refer to. */
  getSymbolAtLocation(nodes: readonly TsNode[]): Promise<readonly (TsSymbol | undefined)[]>;
}
```

The type checker of a TypeScript project.

Exported from `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/check/check.ts#L87)


### `TsNode` {#TsNode}

```ts nocheck
interface TsNode {
  /** The node's `SyntaxKind`. */
  readonly kind: number;
  /** The enclosing node; undefined only on a source file. */
  readonly parent: TsNode | undefined;
  /** Visit each direct child; stops at the first visitor result that isn't undefined. */
  forEachChild<T>(visit: (node: TsNode) => T): T | undefined;
  /** Where the node's text starts, without leading trivia. */
  getStart(sourceFile?: TsSourceFile): number;
  /** Where the node's text ends. */
  readonly end: number;
  /** The node's source text. */
  getText(sourceFile?: TsSourceFile): string;
}
```

A syntax node from the TypeScript compiler API.

Exported from `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/check/check.ts#L41)


### `TsProject` {#TsProject}

```ts nocheck
interface TsProject {
  /** The tsconfig's absolute path; undefined for a project with no tsconfig (TypeScript 7.1). */
  readonly configFileName?: string | undefined;
  /** The project's program: its source files. */
  readonly program: {
    getSourceFileNames(): Promise<readonly string[]>;
    getSourceFile(fileName: string): Promise<TsSourceFile | undefined>;
  };
  /** The project's type checker. */
  readonly checker: TsChecker;
}
```

A TypeScript project opened from a tsconfig.

Exported from `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/check/check.ts#L95)


### `TsSnapshot` {#TsSnapshot}

```ts nocheck
interface TsSnapshot {
  /** The projects in the snapshot. */
  getProjects(): readonly TsProject[];
  /** Release the snapshot; check() does once it has read it. */
  dispose(): Promise<void>;
}
```

A snapshot of the projects a TypeScript API has open.

Exported from `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/check/check.ts#L108)


### `TsSourceFile` {#TsSourceFile}

```ts nocheck
interface TsSourceFile extends TsNode {
  /** The file's absolute path. */
  readonly fileName: string;
  /** Whether it is a `.d.ts` file. */
  readonly isDeclarationFile: boolean;
  /** A 0-based line and column for a position in the file. */
  getLineAndCharacterOfPosition(position: number): { readonly line: number; readonly character: number };
}
```

A parsed source file from the TypeScript compiler API.

Exported from `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/check/check.ts#L57)


### `TsSymbol` {#TsSymbol}

```ts nocheck
interface TsSymbol {
  /** The symbol's name. */
  readonly name: string;
  /** Where it is declared. */
  readonly declarations: readonly { readonly path: string }[];
  /** The symbol it is a member of, e.g. `Array` for `map`. */
  getParent(): Promise<TsSymbol | undefined>;
}
```

A symbol from the TypeScript compiler API.

Exported from `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/check/check.ts#L67)


### `TsSyntaxKind` {#TsSyntaxKind}

```ts nocheck
type TsSyntaxKind = Readonly<
  Record<
    | "Identifier" | "PropertyAccessExpression" | "CallExpression" | "BinaryExpression"
    | "PrefixUnaryExpression" | "PostfixUnaryExpression" | "ArrowFunction" | "FunctionExpression"
    | "FunctionDeclaration" | "MethodDeclaration" | "Constructor" | "GetAccessor" | "SetAccessor"
    | "PropertyDeclaration" | "EqualsToken" | "FirstCompoundAssignment" | "LastCompoundAssignment"
    | "PlusPlusToken" | "MinusMinusToken" | "DeleteExpression" | "ElementAccessExpression" | "StringLiteral"
    | "ForStatement" | "ForInStatement" | "ForOfStatement" | "WhileStatement" | "DoStatement"
    | "VariableDeclaration" | "Parameter" | "BindingElement" | "Block" | "IfStatement"
    | "SwitchStatement" | "TryStatement" | "ConditionalExpression" | "BreakStatement"
    | "ContinueStatement" | "ReturnStatement" | "ThrowStatement" | "AmpersandAmpersandToken"
    | "BarBarToken" | "QuestionQuestionToken" | "AmpersandAmpersandEqualsToken" | "BarBarEqualsToken"
    | "QuestionQuestionEqualsToken",
    number
  >
>;
```

The members of TypeScript's `SyntaxKind` enum that check() reads.

Exported from `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/check/check.ts#L131)


### `TsType` {#TsType}

```ts nocheck
interface TsType {
  /** The type's id, unique within a snapshot. */
  readonly id: number;
  /** The symbol of the class, interface or alias the type comes from. */
  getSymbol(): Promise<TsSymbol | undefined>;
  /** The symbol of the type alias the type was written with, e.g. `ReactiveStore`. */
  getAliasSymbol(): Promise<TsSymbol | undefined>;
}
```

A type from the TypeScript compiler API.

Exported from `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/check/check.ts#L77)


### `TypedEvent` {#TypedEvent}

```ts nocheck
type TypedEvent<E, Ev extends Event = Event> = Ev & {
    readonly currentTarget: E;
    /**
     * On childless elements (input, textarea, img) `target` is the element
     * itself — `e.target.value` is sound. Everywhere else the target may be
     * any descendant, so it is `Element`; narrow with `instanceof`.
     */
    readonly target: E extends NarrowableTarget ? EventTarget & E : Element;
};
```

The event an element's `on*` handler receives: the DOM event `Ev` with
`currentTarget` typed as the element `E` itself, so handlers read
`e.currentTarget.value` without a cast.

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/attributes/html-attributes.ts#L345)


### `VoidElementFactory` {#VoidElementFactory}

```ts nocheck
interface VoidElementFactory<K extends keyof HTMLElementTagNameMap> {
  /**
   * Create an empty void element.
   * @example br()
   */
  (): E<K>;

  /**
   * Create a void element with props.
   * @param props - Element attributes and event handlers
   * @example input({ type: "email", placeholder: "you@example.com" })
   */
  <const P extends LooseElementProps<K>>(
    props: P & ContextualValidateProps<P, LooseElementProps<K>, K>,
  ): SmartElement<K, P>;
}
```

Factory function for void elements (no children).

Uses the same smart-props typing as `ElementFactory`: literal props are
captured (`const P`), excess keys are rejected, event handlers are
contextually typed with the concrete element, and the returned element
reflects the narrowed props.

The `P extends LooseElementProps<K>` constraint (unlike the rich factories)
is what enforces discriminated-union checking for elements like `input` —
e.g. `input({ type: "checkbox", checked: true })` narrows to the checkbox
variant, while `input({ type: "email", value: 123 })` is rejected.

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/VoidElementFactory.ts#L24)


### `WcagLevel` {#WcagLevel}

```ts nocheck
type WcagLevel = "A" | "AA" | "AAA";
```

A WCAG conformance level.

Exported from `fia/a11y` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/a11y/audit.ts#L20)


### `WritableSignal` {#WritableSignal}

```ts nocheck
interface WritableSignal<T> extends Signal<T> {
  /** Call with a value to update the signal. */
  (newValue: Widen<T>): void;
  /** Get: returns readable type (mutable arrays, literal primitives). Set: accepts widened type. */
  get value(): Readable<T>;
  set value(v: Widen<T>);
}
```

A writable reactive signal for primitives.

Create with `$(Mut(initialValue))`, where the initial value is a primitive
(string, number, boolean, null or undefined); `$(value)` alone is read-only.
Write by setting `.value` or by calling the signal with a new value.

```ts nocheck
const name = $(Mut("Ada"));
name.value = "Grace"; // update via .value
name("Hedy");         // or call with the new value
name.value;           // "Hedy"
```

Exported from `fia`, `fia/signals`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L879)


### SVG attribute types {#svg-attribute-types}

Props accepted by each SVG element factory, exported from `fia/svg`:

`SVGAAttributes` `SVGAnimateAttributes` `SVGAnimateMotionAttributes` `SVGAnimateTransformAttributes` `SVGCircleAttributes` `SVGClipPathAttributes` `SVGConditionalProcessingAttributes` `SVGCoreAttributes` `SVGDefsAttributes` `SVGEllipseAttributes` `SVGFeBlendAttributes` `SVGFeColorMatrixAttributes` `SVGFeCompositeAttributes` `SVGFeDropShadowAttributes` `SVGFeGaussianBlurAttributes` `SVGFeOffsetAttributes` `SVGFilterAttributes` `SVGFilterPrimitiveAttributes` `SVGForeignObjectAttributes` `SVGGAttributes` `SVGImageAttributes` `SVGLinearGradientAttributes` `SVGLineAttributes` `SVGMarkerAttributes` `SVGMaskAttributes` `SVGPathAttributes` `SVGPatternAttributes` `SVGPolygonAttributes` `SVGPolylineAttributes` `SVGPresentationAttributes` `SVGRadialGradientAttributes` `SVGRectAttributes` `SVGSetAttributes` `SVGStopAttributes` `SVGSvgAttributes` `SVGSymbolAttributes` `SVGTextAttributes` `SVGTextPathAttributes` `SVGTspanAttributes` `SVGUseAttributes` `SVGViewAttributes`

## HTML elements {#html-elements}

One factory per HTML tag, all with the call shapes described in [Elements](guide/elements.md). Exported from `fia` and `fia/elements`.

`a` `A11Y_RULES` `abbr` `address` `area` `article` `aside` `audio` `b` `base` `bdi` `bdo` `blockquote` `body` `br` `button` `canvas` `caption` `cite` `code` `col` `colgroup` `data` `datalist` `dd` `del` `details` `dfn` `dialog` `div` `dl` `dt` `em` `embed` `fieldset` `figcaption` `figure` `footer` `form` `h1` `h2` `h3` `h4` `h5` `h6` `head` `header` `hgroup` `hr` `html` `i` `iframe` `img` `input` `ins` `kbd` `label` `legend` `li` `link` `main` `map` `mark` `menu` `meta` `meter` `nav` `noscript` `object` `ol` `optgroup` `option` `output` `p` `picture` `pre` `progress` `q` `rp` `rt` `ruby` `s` `samp` `script` `search` `section` `select` `slot` `small` `source` `span` `strong` `style` `sub` `summary` `sup` `table` `tbody` `td` `template` `textarea` `tfoot` `th` `thead` `time` `title` `tr` `track` `u` `ul` `var_` `video` `wbr`

## SVG elements {#svg-elements}

Exported from `fia/svg` under their tag names. See [SVG](guide/svg.md).

`a` `animate` `animateMotion` `animateTransform` `circle` `clipPath` `defs` `desc` `ellipse` `feBlend` `feColorMatrix` `feComponentTransfer` `feComposite` `feConvolveMatrix` `feDiffuseLighting` `feDisplacementMap` `feDistantLight` `feDropShadow` `feFlood` `feFuncA` `feFuncB` `feFuncG` `feFuncR` `feGaussianBlur` `feImage` `feMerge` `feMergeNode` `feMorphology` `feOffset` `fePointLight` `feSpecularLighting` `feSpotLight` `feTile` `feTurbulence` `foreignObject` `g` `image` `line` `linearGradient` `marker` `metadata` `mpath` `path` `pattern` `polygon` `polyline` `radialGradient` `rect` `stop` `svg` `svgFilter` `svgMask` `svgSet` `svgSwitch` `svgTitle` `symbol` `text` `textPath` `tspan` `use` `view`

The main `fia` entry re-exports common ones with an `svg` prefix, so they don't clash with HTML names:

`svgAnimate` `svgAnimateMotion` `svgAnimateTransform` `svgCircle` `svgClipPath` `svgDefs` `svgDesc` `svgEllipse` `svgFeBlend` `svgFeColorMatrix` `svgFeDropShadow` `svgFeGaussianBlur` `svgFeMerge` `svgFeMergeNode` `svgFeOffset` `svgForeignObject` `svgG` `svgImage` `svgLine` `svgLinearGradient` `svgMarker` `svgMetadata` `svgPath` `svgPattern` `svgPolygon` `svgPolyline` `svgRadialGradient` `svgRect` `svgStop` `svgSymbol` `svgText` `svgTextPath` `svgTspan` `svgUse`
