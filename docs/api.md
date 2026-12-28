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
function hydrate(component: () => HTMLElement, target?: HTMLElement): () => void;
function hydrate<const S extends SelectorText>(component: () => HTMLElement, target: CheckSelector<S>): Result<() => void, FiaError<"E101" | "E102">>;
function hydrate<const S extends SelectorText>(component: () => HTMLElement, target?: HTMLElement | CheckSelector<S>): (() => void) | Result<() => void, FiaError<"E101" | "E102">>;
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
Passing an `HTMLElement` returns the unmount function directly; passing a
CSS selector string returns a {@link Result} (`E101` or `E102`), as
{@link mount} does.

**Parameters**

- `component`: The component the server rendered
- `target`: CSS selector string or HTMLElement holding the server's HTML

**Returns** An unmount function (for an HTMLElement target) or a Result of it (for a selector string)

```ts nocheck
import { hydrate, div, h1, button, $, Mut } from "@fia/core";

// The server sent renderToString(App) inside <main id="app">
const App = () => div(() => {
  const count = $(Mut(0));
  h1("Hello, Fia!");
  button($(() => `Clicked ${count.value} times`), () => count.value++);
});

const hydrated = hydrate(App, "#app");
if (!hydrated.ok) console.error(hydrated.error.message);
```

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/mount.ts#L147)


### `mount` {#mount}

```ts nocheck
function mount(component: () => HTMLElement, target?: HTMLElement): () => void;
function mount<const S extends SelectorText>(component: () => HTMLElement, target: CheckSelector<S>): Result<() => void, FiaError<"E101" | "E102">>;
function mount<const S extends SelectorText>(component: () => HTMLElement, target?: HTMLElement | CheckSelector<S>): (() => void) | Result<() => void, FiaError<"E101" | "E102">>;
```

Mount a Fia application to a DOM element.

Clears the target element's contents, renders the component inside its own
root scope and appends it. Returns a function that unmounts: it disposes
every effect, computed, control-flow block and cleanup the app created,
and removes the app's element. To take over HTML the server rendered
without building it again, use {@link hydrate}.

Passing an `HTMLElement` (or omitting `target`, which mounts into
`document.body`) returns the unmount function directly. Passing a CSS
selector string returns a {@link Result} (`E101` if nothing matches, `E102`
if the matched node is not an `HTMLElement`).

**Parameters**

- `component`: A function that returns the root element
- `target`: CSS selector string or HTMLElement to mount into

**Returns** An unmount function (for an HTMLElement target) or a Result of it (for a selector string)

```ts nocheck
import { mount, div, h1 } from "@fia/core";

const App = () => div(() => {
  h1("Hello, Fia!");
});

const mounted = mount(App, "#app");
if (mounted.ok) {
  // later
  mounted.value();
}
```

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/mount.ts#L94)


### `renderToString` {#renderToString}

```ts nocheck
function renderToString(component: () => unknown, options: RenderToStringOptions & { readonly window: ServerWindow }): string;
function renderToString(component: () => unknown, options?: RenderToStringOptions): Result<string, FiaError<"E104">>;
```

Render a component to HTML. Everything runs once, synchronously: effects
and bindings produce their current values, then the whole tree is
disposed. No event handlers are registered and `onMount` callbacks don't
run. A `resource` still loading renders its loading state; use
{@link renderToStringAsync} to wait for data.

Control-flow blocks leave comment markers (`<!--Show-->`) in the output.
Elements are created through the global `document` while it runs, so
create one `window` at startup and use it for every render.

Passing `{ window }` returns the HTML `string` directly. Omitting it
returns a {@link Result} (`E104` when there is no global `document`).

**Parameters**

- `component`: Renders the UI, as you'd pass it to `mount`
- `options`: The DOM window to render with, if there's no global `document`

**Returns** The rendered HTML (when `{ window }` is passed) or a Result of it

```ts nocheck
import { Window } from "happy-dom";
import { renderToString } from "@fia/core/server";

const html = renderToString(() => App(), { window: new Window() });
return new Response(`<!doctype html><main id="app">${html}</main>`, {
  headers: { "content-type": "text/html" },
});
```

Exported from `fia/server` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/server/server.ts#L115)


### `renderToStringAsync` {#renderToStringAsync}

```ts nocheck
function renderToStringAsync(component: () => unknown, options: RenderToStringAsyncOptions & { readonly window: ServerWindow }): Promise<string>;
function renderToStringAsync(component: () => unknown, options?: RenderToStringAsyncOptions): Promise<Result<string, FiaError<"E104">>>;
```

Render a component to HTML once its data has loaded: like
{@link renderToString}, but waits until every `resource` request started
while rendering (including ones started as the data arrives) has settled,
so async data renders in its `ready` or `error` state.

Passing `{ window }` returns `Promise<string>`. Omitting it returns
`Promise<Result<string, FiaError<"E104">>>`.

**Parameters**

- `component`: Renders the UI, as you'd pass it to `mount`
- `options`: The DOM window, and how long to wait for data

**Returns** The rendered HTML (when `{ window }` is passed) or a Result of it

```ts nocheck
import { Window } from "happy-dom";
import { renderToStringAsync } from "@fia/core/server";

const html = await renderToStringAsync(() => UserPage(), { window: new Window(), timeout: 5000 });
```

Exported from `fia/server` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/server/server.ts#L160)


## Dev server and build {#dev-server-and-build}

### `build` {#build}

```ts nocheck
async function build(options: BuildOptions): Promise<Result<BuildResult, FiaError<"E105" | "E106" | "E107">>>;
```

Build the app for production into `dist/`: prerender the page by running
the entry once in `dom` (so the HTML has its title, metadata and content
before any script runs), check that page with the accessibility audit, then
bundle and minify it with Bun.

**Parameters**

- `options`: `Bun`, the project folder, the DOM to prerender in, and optionally the entry and output folder

**Returns** A Result of the build output, or `E105` (no entry), `E106` (the entry threw) or `E107` (the page has accessibility problems)

```ts nocheck
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { build } from "@fia/core/build";

const built = await build({ bun: Bun, dom: GlobalRegistrator, cwd: process.cwd() });
if (!built.ok || !built.value.success) process.exit(1);
```

Exported from `fia/build` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/build/build.ts#L363)


### `dev` {#dev}

```ts nocheck
async function dev(options: DevOptions): Promise<Result<DevServer, FiaError<"E105">>>;
```

Serve the app with hot reload: generates the page for the entry in
`.fia/index.html` and serves it with Bun's bundler, which follows the
entry's imports (TypeScript, CSS, assets).

**Parameters**

- `options`: `Bun`, the project folder, and optionally the entry, port and hot reload

**Returns** A Result of the running server, or `E105` when there's no entry

```ts nocheck
import { dev } from "@fia/core/build";

const started = await dev({ bun: Bun, cwd: process.cwd() });
if (started.ok) console.log(`Serving at ${started.value.url}`);
```

Exported from `fia/build` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/build/build.ts#L303)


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

Exported from `fia/build` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/build/build.ts#L402)


## Reactivity {#reactivity}

### `$` {#$}

```ts nocheck
function $<T extends string | null | undefined>(compute: () => T): Signal<T>;
function $<T>(compute: () => T): Signal<T>;
function $<T>(initial: ShallowValue<T>): WritableSignal<T>;
function $<T, E>(initial: Mutable<Result<T, E>>): WritableSignal<Result<T, E>>;
function $<T, E>(initial: Result<T, E>): Signal<Result<T, E>>;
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

Exported from `fia`, `fia/signals`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L1754)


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

Exported from `fia`, `fia/signals`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L671)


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

Exported from `fia`, `fia/signals`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L644)


### `createContext` {#createContext}

```ts nocheck
function createContext<T>(name: string): ContextKey<T, false>;
function createContext<T>(name: string, defaultValue: T): ContextKey<T, true>;
```

Create a context: a typed value that components read with `useContext`
from whatever `provide` call encloses them.

With a default value, `useContext(key)` always returns `T`. Without a
default, `useContext(key)` returns `T | undefined`, so a missing provider
is handled at compile time instead of throwing at run time.

```ts nocheck
type Theme = "light" | "dark";
const ThemeContext = createContext<Theme>("Theme", "light");
const UserContext = createContext<User>("User");

provide(UserContext, currentUser, () => {
  const user = useContext(UserContext);   // User | undefined
  const theme = useContext(ThemeContext); // "light": the default
});
```

Exported from `fia`, `fia/signals` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L324)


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

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L1844)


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

Exported from `fia`, `fia/signals`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L1194)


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

Exported from `fia`, `fia/signals`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L224)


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

Exported from `fia`, `fia/signals` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L349)


### `resource` {#resource}

```ts nocheck
function resource<T, E>(fetcher: (signal: AbortSignal) => Promise<Result<T, E>> | Result<T, E>, options?: ResourceOptions): Resource<T, E>;
function resource<S, T, E>(source: Signal<S> | (() => S), fetcher: (source: S, signal: AbortSignal) => Promise<Result<T, E>> | Result<T, E>, options?: ResourceOptions): Resource<T, E>;
function resource<T>(fetcher: (signal: AbortSignal) => Promise<T> | T, options?: ResourceOptions): Resource<T, unknown>;
function resource<S, T>(source: Signal<S> | (() => S), fetcher: (source: S, signal: AbortSignal) => Promise<T> | T, options?: ResourceOptions): Resource<T, unknown>;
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
- When the fetcher returns a `Result<T, E>` (for example via `tryAsync`),
  `ok(data)` transitions to `ready` and `err(error)` transitions to `error`
  with a strictly typed `error: E`. Unexpected throws on a `Result` resource
  (or when `{ onThrow: "panic" }` is set) propagate to the nearest `Catch`.

The fetcher's own reads aren't tracked: only the source is.

```ts nocheck
const userId = $(Mut(1));
const user = resource(userId, (id, signal) =>
  tryAsync(
    () => fetch(`/api/users/${id}`, { signal }).then((r) => r.json() as Promise<User>),
    () => "network" as const,
  ),
);

Match(user, "status", {
  loading: () => p("Loading…"),
  ready: (u) => p($(() => u.value.data.name)),
  error: (u) => p($(() => `Failed: ${u.value.error}`)),
});

userId.value = 2; // aborts request 1, loads user 2
```

Exported from `fia`, `fia/signals` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/resource.ts#L87)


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

Exported from `fia`, `fia/signals`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L251)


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

Exported from `fia`, `fia/signals`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L1121)


### `Shallow` {#Shallow}

```ts nocheck
function Shallow<T>(value: T): ShallowValue<T>;
```

Opt in to a shallow writable signal: `$(Shallow(value))` stores an object or
array reference directly in a `WritableSignal<T>` without wrapping it or its
entries in `Proxy` stores. Use it for large arrays where per-row reactivity
already lives in signals (avoiding per-item `Proxy` overhead).

```ts nocheck
const rows = $(Shallow<Array<{ id: number }>>([]));
rows.value = [...rows.value, { id: 1 }]; // ✅ replaces reference, no deep Proxy
```

Exported from `fia`, `fia/signals` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L1213)


### `signal` {#signal}

```ts nocheck
// exported as signal
function $<T extends string | null | undefined>(compute: () => T): Signal<T>;
function $<T>(compute: () => T): Signal<T>;
function $<T>(initial: ShallowValue<T>): WritableSignal<T>;
function $<T, E>(initial: Mutable<Result<T, E>>): WritableSignal<Result<T, E>>;
function $<T, E>(initial: Result<T, E>): Signal<Result<T, E>>;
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

Exported from `fia`, `fia/signals`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L1754)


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

Exported from `fia`, `fia/signals`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L424)


### `useContext` {#useContext}

```ts nocheck
function useContext<T>(context: ContextKey<T, true>): T;
function useContext<T>(context: ContextKey<T, false>): T | undefined;
function useContext<T, D extends boolean>(context: ContextKey<T, D>): D extends true ? T : T | undefined;
```

Read the nearest value `provide`d for `context`, or its default. Returns
`T` when the context was created with a default, and `T | undefined` when
it has no default and nothing provides it.

Call it while rendering (in a component's body or a children callback),
not later in an event handler, timer or computed: those run outside the
component tree. Read it once and keep the value.

```ts nocheck
function Avatar() {
  const user = useContext(UserContext); // User | undefined when created without a default
  if (!user) return p("Sign in");
  return img({ src: user.avatarUrl, alt: user.name });
}
```

Exported from `fia`, `fia/signals` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L401)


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

Exported from `fia`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/control/control.ts#L296)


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

Exported from `fia`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/control/control.ts#L509)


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

Exported from `fia`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/control/control.ts#L1135)


### `Portal` {#Portal}

```ts nocheck
function Portal(target: Element, render: () => void): void;
function Portal<const S extends SelectorText>(target: CheckSelector<S>, render: () => void): Result<void, FiaError<"E103">>;
function Portal<const S extends SelectorText>(target: Element | CheckSelector<S>, render: () => void): void | Result<void, FiaError<"E103">>;
```

Render `render`'s content into another element, such as `document.body`
for a modal or a toast, while it stays part of the component that called
`Portal`: it sees that component's context, and it's removed when that
component is (a Show branch swapped out, a list item removed, the app
unmounted).

Passing an `Element` returns `void`. Passing a CSS selector string returns
a {@link Result} (`E103` when nothing matches the selector).

```ts nocheck
Show(() => state.open, () => {
  Portal(document.body, () => div({ class: "modal" }, () => p("Hello")));
});
```

Exported from `fia`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/control/control.ts#L373)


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

Exported from `fia`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/control/control.ts#L218)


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

Exported from `fia/a11y` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/a11y/audit.ts#L493)


### `andThen` {#andThen}

```ts nocheck
function andThen<T, U, E, F>(result: Result<T, E>, fn: (value: T) => Result<U, F>): Result<U, E | F>;
```

Chain a fallible operation onto an {@link Ok} value, short-circuiting on {@link Err}.

```ts nocheck
import { ok, err, andThen, type Result } from "@fia/core/result";

const half = (n: number): Result<number, string> => (n % 2 === 0 ? ok(n / 2) : err("odd"));
const res = andThen(ok(10), half); // Ok<number> (5)
```

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/result.ts#L170)


### `applyEdits` {#applyEdits}

```ts nocheck
function applyEdits(source: string, edits: readonly CheckEdit[]): string;
```

Apply edits to a file's text: those of one {@link CheckFix}, or of several
fixes of the same file. An edit that overlaps one before it, or repeats it
(two fixes that import the same name), is left out.

**Parameters**

- `source`: The file's text, as it was checked
- `edits`: The edits, in any order

**Returns** The new text

````ts nocheck
```ts nocheck
const problems = await checkFile({ project, SyntaxKind, file });
// the changes that need nobody's judgement
const safe = problems.flatMap((p) => p.fixes?.find((f) => f.applicability === "safe")?.edits ?? []);
await writeFile(file, applyEdits(source, safe));
```
````

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L814)


### `audit` {#audit}

```ts nocheck
function audit(root: Element | Document = document, options: AuditOptions = {}): A11yViolation[];
```

Check rendered DOM for accessibility problems against WCAG 2.2 (level AA
by default) and return each one as a violation with a `[Fia W2xx]`
message saying what is wrong and how to fix it.

Audit `document` to include the page-level rules (`<html lang>`, `<title>`,
zoom, landmarks, focus styles in stylesheets); audit an element to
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

Exported from `fia/a11y` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/a11y/audit.ts#L1447)


### `check` {#check}

```ts nocheck
async function check(options: CheckOptions): Promise<CheckProblem[]>;
```

Check a TypeScript project for the Fia mistakes that type-check but
misbehave at run time, and return each one with its code, place and fix.

Reported (each is also a `fia/dev` runtime warning; see the errors page):

- **W101**: an effect created outside any owner, by `$e()` itself or by a function
  that is called: at the top level of a module, in the callback of a timer, a
  promise or an event, in a computed, or after an `await`. Outside the top
  level, one whose dispose function something keeps isn't reported.
- **W102**: a computed `$(() => ...)` that writes a signal or a store, itself
  or in a function it calls, and the same in the functions `Show`, `Each`,
  `Match` and `selector` run for their value.
- **W103**: an element or `Show`/`Each`/`Match` created with no parent, itself or by a
  function that is called: at the top level of a module (`head()` and `body()` are
  meant for the top level, so they aren't reported), in the callback of a timer
  (`setTimeout`, `setInterval`, `requestAnimationFrame`, `queueMicrotask`), a
  promise, an event or `onMount`, or after an `await`: rendering has ended by then.
  An element that code with a reference to it may place isn't reported.
- **W104**: a signal, computed or store property read once while rendering,
  where the page shows it or depends on it, directly (`p(count.value)`) or
  through variables, conditions, loops and functions
  (`const { name } = store; p(name)`, `if (open.value) p("open")`).
- **W106**: an effect that writes a signal or a store key it has read in the
  same run, itself, in a function it calls or in a callback that runs at once.
- **W113**: a `<head>`-only element (`title()`, `base()`, `meta()`, `link()`)
  called outside `head()`, directly or through helper functions (including
  across imported files), or illegal `head()`/`body()`/`html()` nesting.
- **W114**: invalid HTML5/SVG parent–child or ancestor–descendant nesting
  (e.g. `div()` inside `p()`, `tr()` directly inside `table()`, orphan
  `li()`/`td()`/`option()`, HTML inside `svg()`, SVG shapes outside `svg()`,
  nested `form()`/`a()`/`button()`, or misordered `summary()`/`source()`/`caption()`),
  including across imported helper functions.
- **W112**: a button on a page that nothing listens to.
- **W115**: a handler whose event can't start on its element or inside it.
- **W116**: a native listener that stops an event before Fia's handlers.
- **W117**: a handler that waits for events from a `Portal`.
- **W118**: `closest()` or `matches()` for something nothing rendered matches.
- **W119**: two click handlers on one button; **W120**: a button that also
  submits its form; **W121**: a `document` or `window` listener a component
  never removes.
- **W123**: `className.includes("main")`, which finds text and not a class.
- **W124**: `query("dialog")` when nothing the project creates can match.
- **W125**: `querySelector()` and the DOM's other lookups, whose `null` is
  easy to miss: `query()` gives a `Result` (off with `strictErrors: false`).
- **W223**: interactive control nested inside `<a>` or `<button>`, directly
  or through helper functions (including across imported files).
- **W210** and **W235**: headings that skip a level or come before the
  `h1`, and a second `h1`.

From W112 on, the rules follow what components render: each call runs the
component on that call's arguments, so content passed as a callback
(`Card("Title", () => { ... })`) is checked where the component puts it.

And the performance mistakes, which only this check reports:

- **P301**: `delete` of a property the object's type declares, which makes
  V8 store the object as a slow dictionary.
- **P302**: a signal or store property read on every iteration of a loop
  (or array callback) in an effect or computed, though nothing the loop
  runs could write a signal: read it once before the loop.

These report only what the source proves, so they never flag correct code;
`enableDiagnostics()` in `fia/dev` still catches the cases that only show at
run time. The accessibility rules ask for proof instead, unless
`accessibility` is `"proven"`:

- **W201** to **W206**, **W211** and **W232**: an image, button, link,
  field, frame, heading, dialog or widget whose name is missing, or may be
  (`ariaLabel: user.nickname ?? ""`). What a component
  leaves to its caller is reported at the call that doesn't settle it.
- **W233**: an accessible name that leaves out the visible text.
- **W251**: alt text that repeats the text next to the image.
- **W213**, **W214**, **W217**, **W218**, **W225** and **W236** to **W243**:
  roles, ARIA attributes, ids, tables, media, links and landmarks.
- **W252**: a box that scrolls, with nothing in it a keyboard can get to.
- **W253**: a control that turns something on and off and doesn't say which it is.
- **W254**: ARIA that says the opposite of what the element is or does.
- **W255**: a control that is gone once it is pressed, and focus with it.
- **W256**: a dialog that opens without taking focus, or that Escape doesn't close.
- **W257**: a field and its error that don't point at each other.
- **W258**: a message that comes up and no screen reader reads out.
- **W259**: a handler that keeps Tab from leaving an element.
- **W260**: a timer that leaves the page, or takes a control away.
- **W261**: something that moves or changes by itself, and can't be paused.
- **W262**: a gesture that takes two fingers, with nothing else that does it.
- **W263**: a field that leaves the page or sends the form on focus or change.
- **W264**: a password that can't be pasted or filled in.
- **W265**: something shown on hover that Escape doesn't close, or that
  goes away when the pointer moves onto it.
- **W266**: content only `:hover` shows.
- **W267**: a field whose edges can't be seen.
- **W268**: a link in a line of text that only its color tells apart.
- **W269**: text sized by the window alone, which zooming doesn't make larger.
- **W270**: a box wider than a small screen.
- **W271**: a height that cuts off text when it takes more room.
- **W272**: an animation that flashes more than three times a second.
- **W273**: controls that show in another order than Tab goes through them.
- **W274**: a bar that stays on the screen, over what has focus.
- **W275**: something to press that is smaller than 24 by 24 pixels.
- **W207** to **W209**, **W227**, **W228**, **W231** and **W234**: the page's
  language, title, zoom, `main` and `h1`. For an app that calls `mount()`,
  `readFile` reads its `index.html`, which is checked with the app in it.
- **W215**, **W216**, **W220**, **W226** and **W229**: in strings of HTML and
  elements made with `document.createElement()`, what the types reject in
  Fia's own: roles and ARIA attributes that don't exist, a role without its
  state, a positive `tabindex`, sound that starts by itself, `marquee`.
- **W250**: content of a page that is certainly outside every landmark.
- **W219**, **W221** and **W244** to **W248**: what a mouse can do and a
  keyboard can't, from running each handler for every element its event can
  start on: event delegation passes.
- **W222** and **W224**: a focus outline or a contrast that CSS breaks: in
  a `style`, a `style()`, or a CSS file the project imports, which
  `readFile` reads.
- **W249**: words a quick fix wrote for you to replace, still there.
- **W122**: a `// @fia-allow W203: reason` comment, which allows one
  accessibility rule on the next line, without a reason or a problem.

With `review: true` it also asks about what only a person can judge, marked
{@link CheckProblem.review}: a link that says only "click here" (**W276**),
controls with the same name (**W277**), a name that is only a symbol
(**W278**), words in another language (**W279**), alt text (**W280**), a
canvas, sound or video with no alternative (**W281**), text that only looks
like a heading or a list (**W282**), choices with no question (**W283**), a
field and a label that disagree (**W284**), a field browsers could fill in
(**W285**), instructions by color or place (**W286**), a Tab stop at plain
text (**W287**), a message gone in seconds (**W288**), and a title any page
could have (**W289**).

**Parameters**

- `options`: The TypeScript API, its `SyntaxKind` enum, and the tsconfig to check

**Returns** The problems found, in file and position order

````ts nocheck
```ts nocheck
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { check, formatProblem } from "@fia/core/analyzer";

const api = new API({ cwd: process.cwd() });
const problems = await check({ api, SyntaxKind, project: "tsconfig.json" });
await api.close();
for (const problem of problems) console.error(formatProblem(problem));
```
````

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L540)


### `CheckCache` {#CheckCache}

```ts nocheck
class CheckCache {
  private readonly entries = new Map<string, Entry>();
  /** What each declaration file of the project imports: it can take types from the project and give them to every file. */
  private readonly declared = new Map<string, readonly string[]>();
  /** The text of every file of the project itself. */
  private texts = new Map<string, string>();
  private names = "";
  /** @internal The CSS files, as they were last read. */
  readonly sheets: SheetCache = new Map();

  /** @internal The facts that still hold, after dropping those of files that changed or import one that did. */
  async refresh(project: TsProject, K: TsSyntaxKind, fileNames: readonly string[]): Promise<ReadonlyMap<string, ReadFile>> {
    const names = fileNames.join("\n");
    const own = fileNames.filter((f) => !INSTALLED.test(f));
    const files = await Promise.all(own.map((name) => project.program.getSourceFile(name)));
    const texts = new Map<string, string>();
    /** By lower-case name, as the compiler's paths may be on a file system that ignores case. */
    const changed = new Set<string>();
    /** The changed files that look the same to the others, with where their declarations went. */
    const moved = new Map<string, ReadonlyMap<string, string>>();
    // A new or removed file can change what any import means
    let all = names !== this.names;
    for (const file of files) {
      if (file === undefined) continue;
      const { fileName, text } = file;
      texts.set(fileName, text);
      const before = this.texts.get(fileName);
      if (before === text) continue;
      const entry = this.entries.get(fileName);
      if (before === undefined || entry === undefined || isGlobal(before) || isGlobal(text)) {
        all = true;
        continue;
      }
      const keys = movedKeys(surfaceOf(entry.read.tree.file, K), surfaceOf(file, K));
      if (keys === undefined) changed.add(fileName.toLowerCase());
      else moved.set(fileName, keys);
    }
    if (!all && moved.size > 0) {
  // … see source
    return new Map([...this.entries].map(([name, { read }]) => [name, read]));
```

What {@link checkFile} may keep between checks of one project, so that a
check after a keystroke reads only what the keystroke changed. Make one per
project, pass it to every check, and drop it when a `tsconfig.json` or
`package.json` changes. The problems are the same with and without it.

````ts nocheck
```ts nocheck
const cache = new CheckCache();
// on every change, with the language server's current snapshot:
const problems = await checkFile({ project, SyntaxKind, file, cache });
```
````

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/cache.ts#L53)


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
import { checkFile } from "@fia/core/analyzer";

const api = await API.fromLSPConnection({ pipe }); // the editor's language server
const snapshot = await api.getCurrentLanguageServerSnapshot();
const project = await snapshot.getDefaultProjectForFile(fileName);
if (project) for (const problem of await checkFile({ project, SyntaxKind, file: fileName })) show(problem);
await snapshot.dispose();
```
````

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L665)


### `checkProject` {#checkProject}

```ts nocheck
async function checkProject(options: CheckOptions): Promise<CheckReport>;
```

Check a project like {@link check}, and say how much of it was checked: the
files, and the calls whose source or size kept it from seeing what they
render. No problems in a report means none in what it saw, so print that
part too, with {@link formatSummary}.

It throws when the tsconfig has no files to check, as one with only
`references` has: finding nothing there would say nothing about the app.

**Parameters**

- `options`: As for {@link check}

**Returns** The problems, the files checked and the calls it couldn't follow

````ts nocheck
```ts nocheck
const report = await checkProject({ api, SyntaxKind, project: "tsconfig.json" });
for (const problem of report.problems) console.error(formatProblem(problem, process.cwd()));
console.log(formatSummary(report, process.cwd()));
```
````

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L563)


### `closest` {#closest}

```ts nocheck
function closest<const S extends SelectorText>(selector: CheckSelector<S>, from: Element): Result<SelectedElement<S>, QueryError>;
```

Find the nearest element around `from`, `from` itself included, that matches
a selector, as a {@link Result}: `Element.closest()` with a missing element
as a value to handle instead of `null`. The selector decides the element's
type, as in {@link query}.

**Parameters**

- `selector`: CSS selector string
- `from`: The element to start at, such as an event's `target`

**Returns** `Ok<Element>` on match, or `Err<QueryError>` when missing or invalid

```ts nocheck
import { closest, ul, li, button } from "@fia/core";

ul({
  onclick: (e) => {
    const row = closest("li", e.target);
    if (row.ok) console.log(row.value.dataset["id"]);
  },
}, () => {
  li({ "data-id": "a" }, () => button("Open", { type: "button" }));
});
```

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/query.ts#L103)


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

Exported from `fia/a11y` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/a11y/audit.ts#L515)


### `err` {#err}

```ts nocheck
function err<E>(error: E): Err<E>;
```

Construct a failure {@link Result}.

```ts nocheck
import { err } from "@fia/core/result";

const missing = err("not-found" as const); // Err<"not-found">
if (!missing.ok) console.error(missing.error);
```

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/result.ts#L89)


### `explain` {#explain}

```ts nocheck
async function explain(options: CheckFileOptions & { readonly line: number; readonly column: number }): Promise<CheckHover | undefined>;
```

What the check knows about the code at a position, for an editor's hover.
On an element's name: its role, its accessible name and where that comes
from. On a handler: which elements it hears the event from, which control
a keyboard reaches it with, and what stops the event on the way.

**Parameters**

- `options`: As for {@link checkFile}, with the 1-based `line` and `column` to explain

**Returns** What to show, or undefined where there is nothing to say

````ts nocheck
```ts nocheck
const hover = await explain({ project, SyntaxKind, file, cache, line: 12, column: 6 });
// hover.lines, on the onclick of a list:
// `click` · Fia's one listener on `document` calls it
// Hears it from `<ul>`, and from `<li>` and `<button>` inside.
// Keyboard: Enter or Space on `<button>`.
```
````

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L710)


### `formatProblem` {#formatProblem}

```ts nocheck
function formatProblem(problem: CheckProblem, cwd?: string): string;
```

Format a problem the way compilers do, `file:line:column - error W104: message`,
so editors and terminals link to the place. The lines below it, if any, are
the other code it is about and the changes that settle it.

**Parameters**

- `problem`: A problem from {@link check}
- `cwd`: Print paths relative to this directory (default: absolute)

**Returns** One line of text, then one for each related place and each fix

````ts nocheck
```ts nocheck
for (const problem of await check(options)) console.error(formatProblem(problem, process.cwd()));
// app.ts:7:5 - error W104: [Fia W104] count.value is read once while rendering, ...
//   fix: Pass the signal itself: count
```
````

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L741)


### `formatSummary` {#formatSummary}

```ts nocheck
function formatSummary(report: CheckReport, cwd?: string): string;
```

Say how much a check covered, in a line for people to read after the
problems: how many files, how many problems, how many questions to review,
and what it couldn't follow.

**Parameters**

- `report`: A report from {@link checkProject}
- `cwd`: Print paths relative to this directory (default: absolute)

**Returns** One line of text, then up to two for each kind of call it couldn't follow

````ts nocheck
```ts nocheck
console.log(formatSummary(await checkProject(options), process.cwd()));
// fia-analyzer: no problems in 14 files
//   not seen: the content of 2 calls the project's source doesn't show: Icon, Chart (first at src/App.ts:12:5)
```
````

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L767)


### `isErr` {#isErr}

```ts nocheck
function isErr<T, E>(result: Result<T, E>): result is Err<E>;
```

Type guard: `true` when `result` is {@link Err}.

```ts nocheck
import { ok, err, isErr, type Result } from "@fia/core/result";

const items: Result<number, string>[] = [ok(1), err("bad")];
const errors = items.filter(isErr).map((r) => r.error); // ["bad"]
```

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/result.ts#L119)


### `isOk` {#isOk}

```ts nocheck
function isOk<T, E>(result: Result<T, E>): result is Ok<T>;
```

Type guard: `true` when `result` is {@link Ok}.

```ts nocheck
import { ok, err, isOk, type Result } from "@fia/core/result";

const items: Result<number, string>[] = [ok(1), err("bad"), ok(2)];
const values = items.filter(isOk).map((r) => r.value); // [1, 2]
```

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/result.ts#L104)


### `mapErr` {#mapErr}

```ts nocheck
function mapErr<T, E, F>(result: Result<T, E>, fn: (error: E) => F): Result<T, F>;
```

Transform the error value of a {@link Result}, leaving an {@link Ok} untouched.

```ts nocheck
import { err, mapErr } from "@fia/core/result";

const message = mapErr(err(404), (code) => `HTTP ${code}`); // Err<string>
```

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/result.ts#L155)


### `mapResult` {#mapResult}

```ts nocheck
function mapResult<T, U, E>(result: Result<T, E>, fn: (value: T) => U): Result<U, E>;
```

Transform the success value of a {@link Result}, leaving an {@link Err} untouched.

```ts nocheck
import { ok, mapResult } from "@fia/core/result";

const doubled = mapResult(ok(21), (n) => n * 2); // Ok<number> (42)
```

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/result.ts#L141)


### `ok` {#ok}

```ts nocheck
function ok(): Ok<void>;
function ok<T>(value: T): Ok<T>;
```

Construct a success {@link Result}. Call with no arguments for `Ok<void>`.

```ts nocheck
import { ok } from "@fia/core/result";

const done = ok(42); // Ok<number>
if (done.ok) console.log(done.value);
```

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/result.ts#L72)


### `query` {#query}

```ts nocheck
function query<const S extends SelectorText>(selector: CheckSelector<S>, root?: ParentNode): Result<SelectedElement<S>, QueryError>;
```

Query a single DOM element as a {@link Result}, turning both missing nodes
(`"not-found"`) and invalid CSS selector syntax (`"invalid-selector"`) into
typed error values instead of `null` or a thrown `DOMException`.

The selector decides the element's type: `query("ul.list > li")` gives a
`Result<HTMLLIElement, QueryError>`, and a selector without a tag, like
`"#app"`, an `Element`. A tag no element has (`"buton"`) and a selector the
browser would throw on (`"ul >"`) don't compile.

**Parameters**

- `selector`: CSS selector string
- `root`: Document or element to search within (default `document`)

**Returns** `Ok<Element>` on match, or `Err<QueryError>` when missing or invalid

```ts nocheck
import { query } from "@fia/core";

const target = query("#app");
if (target.ok) console.log(target.value.tagName);
else console.error(target.error.kind, target.error.selector);
```

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/query.ts#L32)


### `queryAll` {#queryAll}

```ts nocheck
function queryAll<const S extends SelectorText>(selector: CheckSelector<S>, root?: ParentNode): Result<SelectedElement<S>[], Extract<QueryError, { readonly kind: "invalid-selector" }>>;
```

Query every matching DOM element as a {@link Result}, typed by the selector
as in {@link query}, turning invalid CSS
selector syntax (`"invalid-selector"`) into a typed error instead of throwing
a `DOMException`. Returns `ok([])` when nothing matches.

**Parameters**

- `selector`: CSS selector string
- `root`: Document or element to search within (default `document`)

**Returns** `Ok<Element[]>` of matches, or `Err` when the selector syntax is invalid

```ts nocheck
import { queryAll } from "@fia/core";

const buttons = queryAll("button");
if (buttons.ok) console.log(buttons.value.length);
```

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/query.ts#L64)


### `tryAsync` {#tryAsync}

```ts nocheck
function tryAsync<T>(fn: () => Promise<T> | T): Promise<Result<T, unknown>>;
function tryAsync<T, E>(fn: () => Promise<T> | T, mapError: (error: unknown) => E): Promise<Result<T, E>>;
```

Run an async (or sync) function that may throw or reject and capture its
outcome as a `Promise<Result<T, E>>`. Use at the boundary around `fetch` and
other throwing async APIs.

```ts nocheck
import { tryAsync } from "@fia/core/result";

const res = await tryAsync(() => fetch("/api/health").then((r) => r.text()), String);
if (res.ok) console.log(res.value);
```

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/result.ts#L227)


### `tryCatch` {#tryCatch}

```ts nocheck
function tryCatch<T>(fn: () => T): Result<T, unknown>;
function tryCatch<T, E>(fn: () => T, mapError: (error: unknown) => E): Result<T, E>;
```

Run a synchronous function that may throw and capture its outcome as a
{@link Result}. Use at the boundary around throwing JS or Web APIs such as
`JSON.parse`, `new URL`, or `localStorage`.

```ts nocheck
import { tryCatch } from "@fia/core/result";

const url = tryCatch(() => new URL("https://example.com"), () => "Invalid URL");
if (url.ok) console.log(url.value.hostname);
```

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/result.ts#L201)


### `unwrapOr` {#unwrapOr}

```ts nocheck
function unwrapOr<T, E>(result: Result<T, E>, fallback: T): T;
```

Extract the value from an {@link Ok}, or return `fallback` on {@link Err}.

```ts nocheck
import { err, unwrapOr } from "@fia/core/result";

const port = unwrapOr(err("missing"), 3000); // 3000
```

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/result.ts#L184)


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
page-level rules: `<html lang>`, `<title>`, zoom, landmarks).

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

Exported from `fia/testing` · [Source](https://github.com/o-sofos/fia/blob/main/src/testing/render.ts#L94)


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

Exported from `fia/testing` · [Source](https://github.com/o-sofos/fia/blob/main/src/testing/render.ts#L51)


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
    /**
     * First match or throw — keeps tests from silently asserting on `null`.
     * The selector decides the type: `get("form input")` is an `HTMLInputElement`.
     */
    get<const S extends SelectorText>(selector: CheckSelector<S>): SelectedElement<S, HTMLElement>;
    /** First match or throw, as the type you name. Nothing checks it: prefer a tag in the selector. */
    get<E extends Element = HTMLElement>(selector: string): E;
    /** First match or `null`, typed by the selector. */
    query<const S extends SelectorText>(selector: CheckSelector<S>): SelectedElement<S, HTMLElement> | null;
    /** First match or `null`, as the type you name. */
    query<E extends Element = HTMLElement>(selector: string): E | null;
    /** All matches, typed by the selector. */
    all<const S extends SelectorText>(selector: CheckSelector<S>): SelectedElement<S, HTMLElement>[];
    /** All matches, as the type you name. */
    all<E extends Element = HTMLElement>(selector: string): E[];
}
```

What `render` returns: the container, queries over it, and `dispose()`.

Exported from `fia/testing` · [Source](https://github.com/o-sofos/fia/blob/main/src/testing/render.ts#L12)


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

Exported from `fia/dev` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/dev/dev.ts#L14)


### `DiagnosticsOptions` {#DiagnosticsOptions}

```ts nocheck
interface DiagnosticsOptions {
  /**
   * Warn when a writable signal is read once inside a render scope where a binding was
   * probably meant (W104). Default `true`.
   */
  untrackedReads?: boolean;
  /**
   * Audit the page for accessibility problems (W2xx) after each render
   * and DOM change, against WCAG 2.2 AA. Default `true`. Pass audit options
   * to change the level or skip rules: `{ a11y: { level: "AAA" } }`, or
   * `false` to turn it off.
   */
  a11y?: boolean | AuditOptions;
  /**
   * Warn when a `<button>` has no behavior (no click/key handler on itself or
   * a wrapping ancestor, not disabled, not a form submit/reset button with an
   * associated form, and no `popovertarget`/`commandfor`). Default `true`.
   */
  deadButtons?: boolean;
  /**
   * Receives each diagnostic instead of the default `console.warn`. A given
   * code at a given call site is reported once.
   */
  onWarning?: (diagnostic: Diagnostic) => void;
}
```

Options for {@link enableDiagnostics}.

Exported from `fia/dev` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/dev/dev.ts#L29)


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
- **W112**: a `<button>` has no behavior on itself or its wrapping context
  (no handler, no associated form for `submit`/`reset`, not `disabled`, no
  `popovertarget`/`commandfor`).
- **W2xx**: accessibility problems in the rendered page, checked against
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

Exported from `fia/dev` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/dev/dev.ts#L111)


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

Exported from `fia/a11y` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/a11y/audit.ts#L64)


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

Exported from `fia/a11y` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/a11y/audit.ts#L78)


### `AnchorElementFactory` {#AnchorElementFactory}

```ts nocheck
interface AnchorElementFactory {
  // The order matters. An editor takes its suggestions from the first overload
  // with enough parameters while the call is incomplete, and an error message
  // from the last: both are the ones with props.

  /** Create anchor with props and children (generic) */
  <const P extends LooseElementProps<"a">>(
    props: P & ContextualValidateProps<P, DeclaredProps<"a">, "a">,
    children: ChildrenCallback<SmartElement<"a", P>>,
  ): SmartElement<"a", P>;

  /** Create anchor with children callback only */
  (children: ChildrenCallback<HTMLAnchorElement>): HTMLAnchorElement;

  /** Create anchor with href and text shorthand */
  (href: string, text: TextContent): HTMLAnchorElement;

  /** Create anchor with href, text, and additional props */
  <const P extends LinkProps>(
    href: string,
    text: TextContent,
    props: P &
      ContextualValidateProps<P, Omit<DeclaredProps<"a">, "href">, "a">,
  ): SmartElement<"a", P & { href: string }>;

  /** Create anchor with props only (generic, for SmartElement inference) */
  <const P extends LooseElementProps<"a">>(
    props: P & ContextualValidateProps<P, DeclaredProps<"a">, "a">,
  ): SmartElement<"a", P>;
}
```

Factory for anchor elements with href/text shorthand.
Overloads: a(href, text), a(href, text, props), a(props), a(children), a(props, children).
Every form gives the link content: a link with no text has no name (WCAG 2.4.4).

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/AnchorElementFactory.ts#L23)


### `AssignableString` {#AssignableString}

```ts nocheck
type AssignableString = string & {
  readonly __assignable?: unique symbol;
};
```

Branded string type that prevents union simplification.
This allows `"1rem" | AssignableString` to remain as-is instead of
being simplified to just `string` or `CSSLength`.

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/elements.ts#L325)


### `AuditOptions` {#AuditOptions}

```ts nocheck
interface AuditOptions {
  /**
   * The WCAG level to hold the UI to. `"AA"` (the default) is the level laws
   * and procurement rules ask for; `"AAA"` also raises the contrast minimum
   * to 7:1; `"A"` skips the AA rules.
   */
  level?: WcagLevel;
  /** Include best-practice rules (heading order, landmarks). Default `true`. */
  bestPractices?: boolean;
  /** Rule ids or codes to skip, e.g. `["color-contrast"]` or `["W224"]`. */
  disable?: readonly string[];
}
```

Options for {@link audit}.

Exported from `fia/a11y` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/a11y/audit.ts#L94)


### `BaseElementFactory` {#BaseElementFactory}

```ts nocheck
interface BaseElementFactory {
  // Props first: an editor takes its suggestions from the first overload while
  // the call is incomplete.

  /** Create `<base>` with props (`href`, `target`, or both required). */
  <const P extends BaseProps>(
    props: P & ContextualValidateProps<P, BaseProps, "base">,
  ): SmartElement<"base", P>;

  /** Create `<base>` with `href` shorthand. */
  <const H extends string>(href: H): SmartElement<"base", { href: H }>;

  /** Create `<base>` with `href` and additional props. */
  <const H extends string, const P extends BaseWithoutHref>(
    href: H,
    props: P & ContextualValidateProps<P, BaseWithoutHref, "base">,
  ): SmartElement<"base", P & { href: H }>;
}
```

Factory for `<base>`: requires `href`, `target`, or both.

```ts nocheck
base("https://example.com/");
base({ href: "https://example.com/", target: "_blank" });
```

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/HeadElementFactory.ts#L141)


### `Bindable` {#Bindable}

```ts nocheck
type Bindable<T> = T | Signal<T | null | undefined>;
```

An attribute/property value: a static value, or a signal that may also be
`null`/`undefined` — which removes the attribute (or resets the property).

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L1823)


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
  /**
   * Check the prerendered page with the accessibility audit (`fia/a11y`),
   * and stop with `E107` when it finds something. Default true. Pass the
   * audit's options to change what it checks (`{ disable: ["W231"] }`), or
   * `false` to skip it. The rules about colors, focus styles, sizes and
   * order on the screen need a real browser, so they don't run here.
   */
  readonly audit?: boolean | AuditOptions;
  /** The page's URL while prerendering (what `location` says). Default `http://localhost/`. */
  readonly url?: string;
  /** Give up waiting for `resource` data while prerendering after this many milliseconds. Default 10000. */
  readonly timeout?: number;
}
```

Options for {@link build}.

Exported from `fia/build` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/build/build.ts#L85)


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

Exported from `fia/build` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/build/build.ts#L113)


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

Exported from `fia/build` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/build/build.ts#L29)


### `ByVariant` {#ByVariant}

```ts nocheck
type ByVariant<Variants, D extends PropertyKey> =
    & Mark
    & Common<Variants, D>
    & (EachVariant<Variants, D, D | keyof OnlyValid<Variants>> | AnyVariant<Variants, D>);
```

What an editor offers for an element whose props depend on some of them (D):
one member per variant, told apart by D, and one for when D isn't written (an
input is a text input). This is where the names come from before anything is
written, and the values always: inside `role: "…"` an editor looks at nothing
else, so what `UnlockedAria` and `VariantCheck` add comes too late for it.

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/attributes/html-attributes.ts#L780)


### `CheckEdit` {#CheckEdit}

```ts nocheck
interface CheckEdit {
  /** 1-based line where the replaced text starts. */
  readonly line: number;
  /** 1-based column where the replaced text starts. */
  readonly column: number;
  /** 1-based line where the replaced text ends; the same place as the start to insert. */
  readonly endLine: number;
  /** 1-based column just past the replaced text. */
  readonly endColumn: number;
  /** What to write there. */
  readonly text: string;
  /** The part of `text` to replace with your own words, e.g. `Describe the image`. */
  readonly placeholder?: string;
}
```

A piece of a source file to replace; `line` and `column` are 1-based, and the end is just past the last character.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/fixes.ts#L18)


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
  /** What to keep from one check to the next, so that a check after a keystroke is fast. */
  readonly cache?: CheckCache;
  /**
   * Reads a text file by its absolute path, for the CSS files the project
   * imports or links to and the `index.html` its app is mounted into:
   * `(file) => readFile(file, "utf8")`. It rejects for a file that isn't
   * there. Without it, the check knows only the CSS in `style` and `style()`
   * and no HTML file, and leaves out what those could change.
   */
  readonly readFile?: (fileName: string) => Promise<string>;
  /**
   * Enforce strict error-first style by reporting `throw` statements (W110)
   * and `try`/`catch` statements (W111), and the DOM's own lookups (W125).
   * Default `true`; set to `false` to opt out.
   */
  readonly strictErrors?: boolean;
  /** As in {@link CheckOptions.pages}. */
  readonly pages?: readonly string[];
  /** As in {@link CheckOptions.accessibility}. */
  readonly accessibility?: "strict" | "proven";
  /** As in {@link CheckOptions.review}. */
  readonly review?: boolean;
}
```

What {@link checkFile} needs: a project that is already open, its `SyntaxKind` enum, and the file to check.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L605)


### `CheckFix` {#CheckFix}

```ts nocheck
interface CheckFix {
  /** What it does, e.g. `Add type: "button"`. */
  readonly title: string;
  /**
   * `"safe"`: apply it as it is, also many at once. `"needs-input"`: it takes
   * a person's (or an agent's) judgement, such as what an image shows.
   */
  readonly applicability: "safe" | "needs-input";
  /** The edits, all in the problem's file. */
  readonly edits: readonly CheckEdit[];
}
```

A change that settles a problem.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/fixes.ts#L34)


### `CheckHover` {#CheckHover}

```ts nocheck
interface CheckHover {
  /** 1-based line where the code it is about starts. */
  readonly line: number;
  /** 1-based column where it starts. */
  readonly column: number;
  /** 1-based line where it ends. */
  readonly endLine: number;
  /** 1-based column just past its end. */
  readonly endColumn: number;
  /** What to show, a line each, in Markdown. */
  readonly lines: readonly string[];
}
```

What {@link explain} says about a piece of code.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L679)


### `CheckLookup` {#CheckLookup}

```ts nocheck
interface CheckLookup {
  /** The file's absolute path. */
  readonly file: string;
  /** 1-based line. */
  readonly line: number;
  /** 1-based column. */
  readonly column: number;
  /** The selector, as it is written. */
  readonly selector: string;
  /**
   * Where the element may come from: `"html-file"`, an HTML file the app is
   * mounted into (see {@link CheckOptions.pages}); `"no-page"`, the page of an
   * app that uses this project; `"html"`, content set as HTML; `"element"`, an
   * element whose tag isn't fixed; `"external"`, code outside the project;
   * `"limit"`, components that nest too deep to follow. Or what isn't known
   * about the lookup itself: its `"selector"`, or the `"root"` it looks in.
   */
  readonly why: "html-file" | "no-page" | "html" | "element" | "external" | "limit" | "selector" | "root";
}
```

A `query()`, `queryAll()` or `closest()` that {@link checkProject} couldn't check.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L338)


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
  /**
   * Reads a text file by its absolute path, for the CSS files the project
   * imports or links to and the `index.html` its app is mounted into:
   * `(file) => readFile(file, "utf8")`. It rejects for a file that isn't
   * there. Without it, the check knows only the CSS in `style` and `style()`
   * and no HTML file, and leaves out what those could change.
   */
  readonly readFile?: (fileName: string) => Promise<string>;
  /**
   * Enforce strict error-first style by reporting `throw` statements (W110)
   * and `try`/`catch` statements (W111) in app code. A `throw` the types
   * prove unreachable (`default: throw new Error(String(x))` with every case
   * handled) and `try`/`finally` without `catch` are fine. Default `true`; set
   * to `false` to opt out. `W109` (discarded `Result`) is always on. It also
   * reports the DOM's own lookups, such as `querySelector()`, which give `null`
   * for a missing element where `query()` gives a `Result` (W125).
   */
  readonly strictErrors?: boolean;
  /**
   * The text of each HTML file the app is mounted into: `[await readFile("index.html", "utf8")]`.
   * A `query()` may find an element of it, so without them a lookup that
   * nothing in the source matches is listed as unchecked instead of reported
   * (W124). Pass them even when {@link CheckOptions.readFile} finds the
   * `index.html`: this also says that there are no other pages. An app whose
   * page is `body()` needs none.
   */
  // … see source
}
```

What {@link check} needs: the TypeScript API, its `SyntaxKind` enum, and the project to read.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L220)


### `CheckProblem` {#CheckProblem}

```ts nocheck
interface CheckProblem {
  /**
   * The mistake's code; see the errors page. A `W1xx` code is a correctness
   * mistake (W101–W106 are also reported by `fia/dev` at run time; W109–W111
   * enforce error-first `Result` handling); a `P3xx` code is a performance
   * mistake, reported only here.
   */
  readonly code: "W101" | "W102" | "W103" | "W104" | "W106" | "W109" | "W110" | "W111" | "W112" | "W113" | "W114" | "W115" | "W116" | "W117" | "W118" | "W119" | "W120" | "W121" | "W122" | "W123" | "W124" | "W125" | "W201" | "W202" | "W203" | "W204" | "W205" | "W206" | "W207" | "W208" | "W209" | "W210" | "W211" | "W213" | "W214" | "W215" | "W216" | "W217" | "W218" | "W219" | "W220" | "W221" | "W222" | "W223" | "W224" | "W225" | "W226" | "W227" | "W228" | "W229" | "W230" | "W231" | "W232" | "W233" | "W234" | "W235" | "W236" | "W237" | "W238" | "W239" | "W240" | "W241" | "W242" | "W243" | "W244" | "W245" | "W246" | "W247" | "W248" | "W249" | "W250" | "W251" | "W252" | "W253" | "W254" | "W255" | "W256" | "W257" | "W258" | "W259" | "W260" | "W261" | "W262" | "W263" | "W264" | "W265" | "W266" | "W267" | "W268" | "W269" | "W270" | "W271" | "W272" | "W273" | "W274" | "W275" | "W276" | "W277" | "W278" | "W279" | "W280" | "W281" | "W282" | "W283" | "W284" | "W285" | "W286" | "W287" | "W288" | "W289" | "P301" | "P302";
  /**
   * It asks a person to look, rather than report a mistake: correct code may
   * have it, so a build shouldn't fail on it. Only with
   * {@link CheckOptions.review}.
   */
  readonly review?: true;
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
  /** Other code the problem is about: what stops the event, the element around it, the value that may be missing. */
  readonly related?: readonly CheckRelated[];
  /** Changes that settle it, the best one first. */
  readonly fixes?: readonly CheckFix[];
}
```

One mistake found by {@link check}.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L277)


### `CheckRelated` {#CheckRelated}

```ts nocheck
interface CheckRelated {
  /** The file's absolute path. */
  readonly file: string;
  /** 1-based line. */
  readonly line: number;
  /** 1-based column. */
  readonly column: number;
  /** 1-based line where the code ends. */
  readonly endLine: number;
  /** 1-based column just past the end of the code. */
  readonly endColumn: number;
  /** What it has to do with the problem, e.g. `<form> is rendered here`. */
  readonly message: string;
}
```

Code a {@link CheckProblem} is about, besides the place it is reported at.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L310)


### `CheckReport` {#CheckReport}

```ts nocheck
interface CheckReport {
  /** The problems, in file and position order. */
  readonly problems: readonly CheckProblem[];
  /** The files it checked, by absolute path. */
  readonly files: readonly string[];
  /** The calls it couldn't follow, in file and position order: a mistake behind one of them isn't reported. */
  readonly unfollowed: readonly CheckUnfollowed[];
  /** The lookups nothing in the source matches, whose element may come from somewhere it doesn't show. */
  readonly lookups: readonly CheckLookup[];
}
```

What {@link checkProject} found, and how much of the project it saw.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L326)


### `CheckUnfollowed` {#CheckUnfollowed}

```ts nocheck
interface CheckUnfollowed {
  /** The file's absolute path. */
  readonly file: string;
  /** 1-based line. */
  readonly line: number;
  /** 1-based column. */
  readonly column: number;
  /** What is called, as it is written: `Icon`. */
  readonly name: string;
  /**
   * `"unknown"`: the project's source doesn't show the function, such as a
   * component from a package. `"limit"`: the components around it nest too
   * deep, or render too much, so the check stopped here.
   */
  readonly why: "unknown" | "limit";
}
```

A call {@link checkProject} couldn't follow to what it renders.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L359)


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

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/elements.ts#L305)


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

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/elements.ts#L299)


### `ColgroupElementFactory` {#ColgroupElementFactory}

```ts nocheck
interface ColgroupElementFactory {
  /** Create an empty `<colgroup>`. */
  (): HTMLTableColElement;

  /** Create `<colgroup>` with props only (including `span`). */
  <const P extends LooseElementProps<"colgroup">>(
    props: P & ContextualValidateProps<P, DeclaredProps<"colgroup">, "colgroup">,
  ): SmartElement<"colgroup", P>;

  /** Create `<colgroup>` with `<col>` children. */
  (children: ChildrenCallback<HTMLTableColElement>): HTMLTableColElement;

  /** Create `<colgroup>` with props (no `span`) and `<col>` children. */
  <const P extends ColgroupWithoutSpan>(
    props: P & ContextualValidateProps<P, ColgroupWithoutSpan, "colgroup">,
    children: ChildrenCallback<SmartElement<"colgroup", P>>,
  ): SmartElement<"colgroup", P>;
}
```

Factory for `<colgroup>`: matches {@link ElementFactory} except children
callbacks are rejected when `span` is provided (WHATWG content model).

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/ElementFactory.ts#L132)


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
interface ContextKey<T, HasDefault extends boolean = boolean> {
  readonly id: symbol;
  /** Shown in diagnostics */
  readonly name: string;
  /** Whether `useContext` falls back to `defaultValue` when nothing provides the context */
  readonly hasDefault: HasDefault;
  readonly defaultValue: HasDefault extends true ? T : undefined;
}
```

A value passed down the component tree without threading it through every
call: `provide` it around a subtree, read it anywhere inside with
`useContext`. Create one with `createContext`.

Exported from `fia`, `fia/signals` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L295)


### `ContextualValidateProps` {#ContextualValidateProps}

```ts nocheck
type ContextualValidateProps<P, Target, K = never> = IsOffered<P> extends true
  ? AlwaysNeeded<K> & AnyProp
  : ValidateKeys<P, Target, K extends keyof Discriminants ? Exclude<keyof P, Discriminants[K]> : keyof P>
    & Reject<P, Exclude<keyof P, keyof Target | `data-${string}`>>
    & ([P] extends [infer Written] ? Requirements<K, Written, Target> : unknown);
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

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/elements.ts#L92)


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

Exported from `fia/build` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/build/build.ts#L66)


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

Exported from `fia/build` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/build/build.ts#L123)


### `DistributiveOmit` {#DistributiveOmit}

```ts nocheck
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, K>
  : never;
```

Helper to make Omit distributive over unions.
This ensures that keys unique to specific union members (like 'capture' on file input)
are preserved, and discriminated unions stay discriminated.

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/elements.ts#L48)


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

Its own name lets `fia-analyzer` tell them apart from other element
functions: they're meant to be called at the top level, so W103 doesn't
apply to them.

```ts nocheck
html({ lang: "en" }, () => {
  head(() => title("My app"));
  body(() => h1("Hello"));
});
```

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/DocumentElementFactory.ts#L38)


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

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/elements.ts#L413)


### `ElementFactory` {#ElementFactory}

```ts nocheck
interface ElementFactory<K extends keyof HTMLElementTagNameMap> {
  // The order matters. An editor takes its suggestions from the first overload
  // with enough parameters while the call is incomplete, and an error message
  // from the last: both are the ones with props.

  /**
   * Create an empty element.
   * @example div()
   */
  (): E<K>;

  /**
   * Create element with props and children (most common pattern).
   * @param props - Element attributes, styles, and event handlers
   * @param children - Function that creates child elements
   * @example div({ class: "card" }, () => { h3("Title"); p("Body"); })
   */
  <const P extends LooseElementProps<K>>(
    props: P & ContextualValidateProps<P, DeclaredProps<K>, K>,
    children: ChildrenCallback<SmartElement<K, P>>,
  ): SmartElement<K, P>;

  /**
   * Create element with children callback only.
   * @param children - Function that creates child elements (runs in parent context)
   * @example div(() => { h2("Title"); p("Content"); })
   */
  (children: ChildrenCallback<E<K>>): E<K>;

  /**
   * Create element with props only.
   * @param props - Element attributes, styles, and event handlers
   * @example div({ style: { color: "red" } })
   * @example input({ type: "email", placeholder: "Enter email" })
   */
  <const P extends LooseElementProps<K>>(
    props: P & ContextualValidateProps<P, DeclaredProps<K>, K>,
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
    & OwnAttributes<K>
    & EventHandlers<K>
    & DataAttributes
    & FlatAria<RowsOf<K>>;
```

The props an element function takes: the element's own attributes, `data-*`,
the roles it may have, the ARIA props it takes with one of them, and the
handlers of the events that can reach it.

Use it to type a component that passes props on:

```ts nocheck
type CardProps = ElementProps<"section"> & { heading: string };
const Card = ({ heading, ...props }: CardProps) => section(props, () => h2(heading));
```

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/attributes/html-attributes.ts#L696)


### `Err` {#Err}

```ts nocheck
interface Err<E> {
  /** `false` on failure; narrow with `if (!result.ok)`. */
  readonly ok: false;
  /** `"err"` on failure; match exhaustively with `Match(result, "status", { ok, err })`. */
  readonly status: "err";
  /** The failure value. */
  readonly error: E;
  /** @internal */
  readonly [RESULT_BRAND]?: true;
}
```

The failure variant of a {@link Result}.

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/result.ts#L41)


### `FiaError` {#FiaError}

```ts nocheck
interface FiaError<C extends string = string> {
  /** Fia's error code, e.g. `"E101"`. */
  readonly code: C;
  /** The formatted diagnostic message starting with `[Fia E###]` and linking to the errors page. */
  readonly message: string;
  /** Underlying error when Fia wrapped an external failure (such as `E106`). */
  readonly cause?: unknown;
}
```

Structured error returned inside a `Result` by Fia's own fallible APIs
(`mount`/`hydrate`/`Portal` with a selector, `renderToString` without a
window, `fia/build`'s `dev`/`build`).

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/errors.ts#L16)


### `HeadingElementFactory` {#HeadingElementFactory}

```ts nocheck
interface HeadingElementFactory<K extends "h1" | "h2" | "h3" | "h4" | "h5" | "h6"> {
  // The order matters. An editor takes its suggestions from the first overload
  // with enough parameters while the call is incomplete, and an error message
  // from the last: both are the ones with props.

  /** Create heading with props and children (generic) */
  <const P extends LooseElementProps<K>>(
    props: P & ContextualValidateProps<P, DeclaredProps<K>, K>,
    children: ChildrenCallback<SmartElement<K, P>>,
  ): SmartElement<K, P>;

  /** Create heading with children callback only */
  (children: ChildrenCallback<E<K>>): E<K>;

  /** Create heading with text content */
  (text: TextContent): E<K>;

  /** Create heading with text content and children */
  (text: TextContent, children: ChildrenCallback<E<K>>): E<K>;

  /** Create heading with text content and props */
  <const P extends LooseElementProps<K>>(
    text: TextContent,
    props: P & ContextualValidateProps<P, DeclaredProps<K>, K>,
  ): SmartElement<K, P>;

  /** Create heading with text content, props, and children */
  <const P extends LooseElementProps<K>>(
    text: TextContent,
    props: P & ContextualValidateProps<P, DeclaredProps<K>, K>,
    children: ChildrenCallback<SmartElement<K, P>>,
  ): SmartElement<K, P>;

  /** Create heading with props (`textContent` required when there are no children) */
  <const P extends HeadingProps<K>>(
    props: P & ContextualValidateProps<P, DeclaredProps<K>, K>,
  ): SmartElement<K, P>;
}
```

Factory for heading elements (`h1`–`h6`). Matches {@link TextElementFactory}
except empty headings are rejected at compile time (WCAG 2.4.6 / W211):
pass text, a children callback, or props with `textContent`.

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/TextElementFactory.ts#L80)


### `HeadProps` {#HeadProps}

```ts nocheck
type HeadProps<K extends keyof HTMLElementTagNameMap, Attrs> = Attrs & EventHandlers<K> & DataAttributes;
```

Props of an element in `<head>` whose variants its own factory declares: as offered, or with every variant's keys. @internal

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/attributes/html-attributes.ts#L824)


### `HtmlBundle` {#HtmlBundle}

```ts nocheck
interface HtmlBundle {
  /** The HTML file's path. */
  readonly index: string;
}
```

What importing an HTML file gives in Bun (`HTMLBundle`): a page `serve` can route to.

Exported from `fia/build` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/build/build.ts#L49)


### `HtmlElementFactory` {#HtmlElementFactory}

```ts nocheck
interface HtmlElementFactory {
  /** Create or render into `<html>`; `lang` is its language, e.g. `"en"`. */
  <const P extends LooseElementProps<"html">>(
    props: P & ContextualValidateProps<P, DeclaredProps<"html">, "html">,
    children?: ChildrenCallback<SmartElement<"html", P>>,
  ): SmartElement<"html", P>;
}
```

The type of `html`: a {@link DocumentElementFactory} that always takes
props, because a page has to declare its language (WCAG 3.1.1).

```ts nocheck
html({ lang: "en" }, () => {
  body(() => h1("Hello"));
});
```

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/DocumentElementFactory.ts#L51)


### `IframeElementFactory` {#IframeElementFactory}

```ts nocheck
interface IframeElementFactory {
  /** Create a frame; `title` says what it holds. */
  <const P extends LooseElementProps<"iframe">>(
    props: P & ContextualValidateProps<P, DeclaredProps<"iframe">, "iframe">,
  ): SmartElement<"iframe", P>;
}
```

The type of `iframe`: like {@link ElementFactory}, but always with props,
because a frame needs a `title` (WCAG 4.1.2).

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/ElementFactory.ts#L118)


### `ImageProps` {#ImageProps}

```ts nocheck
type ImageProps = Mark & LiteralStyle<Omit<ImgAttrs, "src" | "alt">> & OfferedAria<"img"> & EventHandlers<"img"> & DataAttributes;
```

The props of `img(src, alt, props)`. @internal

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/attributes/html-attributes.ts#L821)


### `ImgElementFactory` {#ImgElementFactory}

```ts nocheck
interface ImgElementFactory {
  // Props first: an editor takes its suggestions from the first overload while
  // the call is incomplete.

  /** Create img with props only; `alt` is required (generic, for SmartElement inference) */
  <const P extends ImgProps>(
    props: P & ContextualValidateProps<P, DeclaredProps<"img">, "img">,
  ): SmartElement<"img", P>;

  /** Create img with src and alt shorthand */
  (src: string, alt: string): HTMLImageElement;

  /** Create img with src, alt, and additional props */
  <const P extends ImageProps>(
    src: string,
    alt: string,
    props: P &
      ContextualValidateProps<
        P,
        Omit<DeclaredProps<"img">, "src" | "alt">,
        "img"
      >,
  ): SmartElement<"img", P & { src: string; alt: string }>;
}
```

Factory for img elements with src/alt shorthand. Every form requires `alt`
(WCAG 1.1.1): describe what the image shows or does, or pass `alt: ""` for
a purely decorative image so screen readers skip it.
Overloads: img(src, alt), img(src, alt, props), img(props with alt)

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/ImgElementFactory.ts#L19)


### `ImportMap` {#ImportMap}

```ts nocheck
interface ImportMap {
    /** Top-level bare-specifier to URL mappings. */
    readonly imports?: Readonly<Record<string, string>>;
    /** Path-scoped specifier overrides. */
    readonly scopes?: Readonly<Record<string, Readonly<Record<string, string>>>>;
    /** Subresource integrity metadata keyed by resolved module URL. */
    readonly integrity?: Readonly<Record<string, string>>;
}
```

Structured payload for `<script type="importmap">`.

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/attributes/elements/head.ts#L925)


### `InteractiveElementFactory` {#InteractiveElementFactory}

```ts nocheck
interface InteractiveElementFactory<
  K extends keyof HTMLElementTagNameMap,
> {
  // The order matters. An editor takes its suggestions from the first overload
  // with enough parameters while the call is incomplete, and an error message
  // from the last: both are the ones with props.

  /** Create element with props and children (generic) */
  <const P extends LooseElementProps<K>>(
    props: P & ContextualValidateProps<P, DeclaredProps<K>, K>,
    children: ChildrenCallback<SmartElement<K, P>>,
  ): SmartElement<K, P>;

  /** Create element with children callback only */
  (children: ChildrenCallback<E<K>>): E<K>;

  /** Create element with text content */
  (text: TextContent): E<K>;

  /** Create element with text and click handler shorthand */
  (text: TextContent, onclick: (e: TypedEvent<E<K>, PointerEvent>) => void): E<K>;

  /** Create element with text content and props */
  <const P extends LooseElementProps<K>>(
    text: TextContent,
    props: P & ContextualValidateProps<P, DeclaredProps<K>, K>,
  ): SmartElement<K, P>;

  /** Create element with text content, props and click handler shorthand */
  <const P extends LooseElementProps<K>>(
    text: TextContent,
    props: P & ContextualValidateProps<P, DeclaredProps<K>, K>,
    onclick: (e: TypedEvent<E<K>, PointerEvent>) => void,
  ): SmartElement<K, P>;

  /** Create element with props only (generic, for SmartElement inference) */
  <const P extends LooseElementProps<K>>(
    props: P & ContextualValidateProps<P, DeclaredProps<K>, K>,
  ): SmartElement<K, P>;
}
```

Factory for interactive elements with text + handler shorthand.
Adds: el(text), el(text, onclick), el(text, props), el(text, props, onclick)

There is no empty form: a button or option with no text has no name.
After text, a function is the click handler. To give the element children
as well, use the props form: `button({ class: "icon" }, () => { … })`.

Elements: button, summary, option, optgroup

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/InteractiveElementFactory.ts#L32)


### `JsonLd` {#JsonLd}

```ts nocheck
interface JsonLd {
    /** JSON-LD context URI (typically `"https://schema.org"`). */
    readonly "@context": "https://schema.org" | (string & {});
    /** Schema.org entity type (e.g. `"WebSite"`, `"Article"`, `"Organization"`). */
    readonly "@type": string;
    /** Additional Schema.org fields. */
    readonly [key: string]: JsonValue | undefined;
}
```

Structured payload for `<script type="application/ld+json">` (Schema.org JSON-LD).

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/attributes/elements/head.ts#L1047)


### `JsonValue` {#JsonValue}

```ts nocheck
type JsonValue =
    | string
    | number
    | boolean
    | null
    | readonly JsonValue[]
    | { readonly [key: string]: JsonValue | undefined };
```

JSON-serializable value for structured `<script>` data blocks.

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/attributes/elements/head.ts#L914)


### `LinkElementFactory` {#LinkElementFactory}

```ts nocheck
interface LinkElementFactory {
  /** Create `<link>` with `rel`-narrowed props. */
  <const P extends LooseLinkProps>(
    props: P & ContextualValidateProps<P, HeadProps<"link", StrictLinkAttrs>, "link"> & ValidateLink<P>,
  ): SmartElement<"link", P>;
}
```

Factory for `<link>`: void element requiring valid `rel`-discriminated props.

```ts nocheck
link({ rel: "stylesheet", href: "/app.css" });
link({ rel: "preload", as: "font", href: "/inter.woff2", crossOrigin: "anonymous" });
```

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/HeadElementFactory.ts#L198)


### `LinkProps` {#LinkProps}

```ts nocheck
type LinkProps = Mark & LiteralStyle<Omit<AnchorAttrs, "href">> & OfferedAria<"a[href]"> & EventHandlers<"a"> & DataAttributes;
```

The props of `a(href, text, props)`: a link's, without the `href` it already has. @internal

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/attributes/html-attributes.ts#L818)


### `MaybeSignal` {#MaybeSignal}

```ts nocheck
type MaybeSignal<T> = T | Signal<T>;
```

A value that can be either a static value `T` or a `Signal<T>`.
Used for reactive properties and content.

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L1817)


### `MetaElementFactory` {#MetaElementFactory}

```ts nocheck
interface MetaElementFactory {
  /** Create `<meta>` with discriminated and content-narrowed props. */
  <const P extends LooseElementProps<"meta">>(
    props: P & ContextualValidateProps<P, DeclaredProps<"meta">, "meta"> & ValidateMeta<P>,
  ): SmartElement<"meta", P>;
}
```

Factory for `<meta>`: void element requiring one of `charset`, `name`,
`httpEquiv`, `property`, or `itemProp` with narrowed `content`.

```ts nocheck
meta({ charset: "utf-8" });
meta({ name: "description", content: "My app" });
meta({ name: "theme-color", content: "#000", media: "(prefers-color-scheme: dark)" });
meta({ property: "og:title", content: "My app" });
```

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/HeadElementFactory.ts#L254)


### `Mutable` {#Mutable}

```ts nocheck
type Mutable<T> = { value: T;[MUTABLE]: true };
```

Wrapper for mutable primitive values

Exported from `fia`, `fia/signals`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L1179)


### `Ok` {#Ok}

```ts nocheck
interface Ok<T> {
  /** `true` on success; narrow with `if (result.ok)`. */
  readonly ok: true;
  /** `"ok"` on success; match exhaustively with `Match(result, "status", { ok, err })`. */
  readonly status: "ok";
  /** The success value. */
  readonly value: T;
  /** @internal */
  readonly [RESULT_BRAND]?: true;
}
```

The success variant of a {@link Result}.

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/result.ts#L29)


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

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/elements.ts#L285)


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

Exported from `fia/build` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/build/build.ts#L58)


### `QueryError` {#QueryError}

```ts nocheck
type QueryError =
  | { readonly kind: "not-found"; readonly selector: string }
  | { readonly kind: "invalid-selector"; readonly selector: string; readonly cause: unknown };
```

Failure returned by {@link query} and {@link closest} when a CSS selector is invalid or matches nothing.

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/query.ts#L5)


### `Renderable` {#Renderable}

```ts nocheck
type Renderable = string | number | boolean | null | undefined;
```

Types that can be rendered as text content in an element.
Includes primitives that will be converted to strings.

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/elements.ts#L241)


### `RenderToStringAsyncOptions` {#RenderToStringAsyncOptions}

```ts nocheck
interface RenderToStringAsyncOptions extends RenderToStringOptions {
  /** Give up waiting for resources after this many milliseconds and render what's there. Default 10000. */
  timeout?: number;
}
```

Options for {@link renderToStringAsync}.

Exported from `fia/server` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/server/server.ts#L35)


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

Exported from `fia/server` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/server/server.ts#L25)


### `Resource` {#Resource}

```ts nocheck
interface Resource<T, E = unknown> extends Signal<ResourceState<T, E>> {
  /** Run the fetcher again with the current source; the request in flight is aborted. */
  refetch(): void;
}
```

A signal of a request's state, plus `refetch()` to run the fetcher again.
Read it like any signal; `Match(users, "status", { ... })` renders each state.

Exported from `fia`, `fia/signals` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/resource.ts#L21)


### `ResourceOptions` {#ResourceOptions}

```ts nocheck
interface ResourceOptions {
  /**
   * How to handle an unexpected throw or rejected promise from the fetcher.
   *
   * - `"error"` (default for plain fetchers): capture into `{ status: "error", error }`.
   * - `"panic"`: route unexpected throws/rejections to the nearest enclosing `Catch`
   *   boundary (so `Result<T, E>` fetchers keep `error` strictly typed as `E`).
   *   A resource that has already returned a `Result` switches to `"panic"` automatically.
   */
  readonly onThrow?: "error" | "panic";
}
```

Options for {@link resource}.

Exported from `fia`, `fia/signals` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/resource.ts#L27)


### `ResourceState` {#ResourceState}

```ts nocheck
type ResourceState<T, E = unknown> =
  | { readonly status: "loading"; readonly previous: T | undefined }
  | { readonly status: "ready"; readonly data: T }
  | { readonly status: "error"; readonly error: E };
```

The state of a `resource`: loading (with the last data, if any), ready
with its data, or failed with the error. Match it by `status`.

Exported from `fia`, `fia/signals` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/resource.ts#L12)


### `Result` {#Result}

```ts nocheck
type Result<T, E> = Ok<T> | Err<E>;
```

Either a success ({@link Ok}) or an expected failure ({@link Err}).

Narrow with `if (result.ok)` in TypeScript, or render both branches
exhaustively with `Match(signal, "status", { ok, err })`. `fia-analyzer`
reports a discarded `Result` as `W109`.

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/result.ts#L59)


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

Exported from `fia/build` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/build/build.ts#L133)


### `ScriptElementFactory` {#ScriptElementFactory}

```ts nocheck
interface ScriptElementFactory {
  // The order matters. An editor takes its suggestions from the first overload
  // with enough parameters while the call is incomplete, and an error message
  // from the last: both know every kind of script.

  /**
   * Create a script that holds data, from a typed value: an {@link ImportMap},
   * {@link SpeculationRules}, {@link JsonLd} or any {@link JsonValue}, by its `type`.
   */
  <const P extends LooseScriptProps>(
    props: P & ContextualValidateProps<P, HeadProps<"script", StrictScriptAttrs>, "script"> & Reject<P, "textContent">,
    payload: ScriptPayload<P>,
  ): SmartElement<"script", P>;

  /** Create an inline `<script>` with code text (static or reactive). */
  (code: TextContent): HTMLScriptElement;

  /** Create an inline `<script>` with code text and inline-only props. */
  <const P extends HeadProps<"script", ByVariant<ScriptInlineAttrs, "type" | "src">>>(
    code: TextContent,
    props: P & ContextualValidateProps<P, HeadProps<"script", ScriptInlineAttrs>, "script">,
  ): SmartElement<"script", P>;

  /** Create an external `<script src="...">`, or an inline one with `textContent`. */
  <const P extends LooseScriptProps>(
    props: P & ContextualValidateProps<P, HeadProps<"script", StrictScriptAttrs>, "script"> & NeedsText<P>,
  ): SmartElement<"script", P>;
}
```

Factory for `<script>`: enforces external vs inline rules, forbids `defer`
and `noModule` on ES modules, and accepts typed structured payloads for
`importmap`, `speculationrules`, `application/ld+json`, and `application/json`.

```ts nocheck
script({ src: "/app.js", defer: true });
script({ type: "module", src: "/main.js" });
script({ type: "importmap" }, { imports: { fia: "/esm/fia.js" } });
script({ type: "application/ld+json" }, { "@context": "https://schema.org", "@type": "WebSite" });
```

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/HeadElementFactory.ts#L376)


### `ServerWindow` {#ServerWindow}

```ts nocheck
interface ServerWindow {
  readonly document: object;
}
```

The part of a DOM `window` server rendering uses: its `document`, which
becomes the global `document` while rendering. Typed loosely so windows
from happy-dom, linkedom or jsdom fit without casts.

Exported from `fia/server` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/server/server.ts#L20)


### `ShallowValue` {#ShallowValue}

```ts nocheck
type ShallowValue<T> = { value: T; [SHALLOW]: true };
```

Wrapper for shallow (non-proxied) writable signals

Exported from `fia`, `fia/signals` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L1199)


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

Exported from `fia`, `fia/signals`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L864)


### `SmartSVGElement` {#SmartSVGElement}

```ts nocheck
type SmartSVGElement<K extends keyof SVGElementPropsMap, P> = Omit<SVGWithClasses<SVGElementOf<K>, P>, AttributeMethods> &
    TypedAttributes<SVGAttributesOf<P> & ClassText<P>> &
    (P extends { id: infer I } ? { id: I extends Signal<infer U> ? (U extends string ? U : "") : I } : unknown);
```

An SVG element's DOM type, with the `id`, the classes and the attributes it was created with.

Exported from `fia/svg` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/svg/svg.ts#L959)


### `SpeculationDocumentRule` {#SpeculationDocumentRule}

```ts nocheck
type SpeculationDocumentRule = SpeculationRuleBase & {
    readonly urls?: never;
    readonly relative_to?: never;
} & (
    | {
        /** The rule applies to the document's links. */
        readonly source: "document";
        /** Which links (all of them when omitted). */
        readonly where?: SpeculationPredicate;
    }
    | {
        readonly source?: never;
        /** Which of the document's links. */
        readonly where: SpeculationPredicate;
    }
);
```

A speculation rule for the document's own links: `source: "document"`,
`where`, or both.

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/attributes/elements/head.ts#L1009)


### `SpeculationListRule` {#SpeculationListRule}

```ts nocheck
interface SpeculationListRule extends SpeculationRuleBase {
    /** The rule names its URLs (the default when `urls` is given). */
    readonly source?: "list";
    /** The URLs to load ahead of time. */
    readonly urls: readonly string[];
    /** What relative URLs in `urls` are relative to. */
    readonly relative_to?: "ruleset" | "document";
    readonly where?: never;
}
```

A speculation rule that names its URLs.

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/attributes/elements/head.ts#L995)


### `SpeculationPredicate` {#SpeculationPredicate}

```ts nocheck
type SpeculationPredicate = StrictUnion<
    | {
        /** Links that match all of these. */
        readonly and: readonly SpeculationPredicate[];
    }
    | {
        /** Links that match any of these. */
        readonly or: readonly SpeculationPredicate[];
    }
    | {
        /** Links that don't match this. */
        readonly not: SpeculationPredicate;
    }
    | {
        /** Links whose URL matches a pattern, e.g. `"/articles/*"`. */
        readonly href_matches: SpeculationUrlPattern | readonly SpeculationUrlPattern[];
        /** What the patterns are relative to. */
        readonly relative_to?: "ruleset" | "document";
    }
    | {
        /** Links that match a CSS selector. */
        readonly selector_matches: string | readonly string[];
    }
>;
```

Which of the document's links a rule applies to. Exactly one of `and`, `or`,
`not`, `href_matches` and `selector_matches`; nest them to combine.

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/attributes/elements/head.ts#L949)


### `SpeculationRule` {#SpeculationRule}

```ts nocheck
type SpeculationRule = SpeculationListRule | SpeculationDocumentRule;
```

Single rule entry for `<script type="speculationrules">`: a list of URLs, or
a match over the document's links. Browsers drop a rule that mixes the two.

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/attributes/elements/head.ts#L1030)


### `SpeculationRules` {#SpeculationRules}

```ts nocheck
interface SpeculationRules {
    /** Tag sent in `Sec-Speculation-Tags` for every rule. */
    readonly tag?: string;
    /** Rules for prefetching navigations. */
    readonly prefetch?: readonly SpeculationRule[];
    /** Rules for prerendering navigations. */
    readonly prerender?: readonly SpeculationRule[];
}
```

Structured payload for `<script type="speculationrules">`.

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/attributes/elements/head.ts#L1035)


### `SpeculationUrlPattern` {#SpeculationUrlPattern}

```ts nocheck
type SpeculationUrlPattern =
    | string
    | {
        readonly [Part in
            | "protocol" | "username" | "password" | "hostname" | "port"
            | "pathname" | "search" | "hash" | "baseURL"]?: string;
    };
```

A URL pattern of a document rule: a pattern string, or the parts of a `URLPattern`.

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/attributes/elements/head.ts#L937)


### `StyleElementFactory` {#StyleElementFactory}

```ts nocheck
interface StyleElementFactory {
  /** Create an empty `<style>` element (e.g. for `el.sheet.insertRule`). */
  (): HTMLStyleElement;

  // Props first: an editor takes its suggestions from the first overload while
  // the call is incomplete.

  /** Create `<style>` with props only. */
  <const P extends LooseElementProps<"style">>(
    props: P & ContextualValidateProps<P, DeclaredProps<"style">, "style">,
  ): SmartElement<"style", P>;

  /** Create `<style>` with static or reactive CSS text. */
  (css: TextContent): HTMLStyleElement;

  /** Create `<style>` with CSS text and props. */
  <const P extends LooseElementProps<"style">>(
    css: TextContent,
    props: P & ContextualValidateProps<P, DeclaredProps<"style">, "style">,
  ): SmartElement<"style", P>;

  /** Create `<style>` from a typed CSS rule object. */
  <const R extends StyleSheetInput>(rules: R & ValidateStyleSheet<R>): HTMLStyleElement;

  /** Create `<style>` from a typed CSS rule object and props. */
  <const R extends StyleSheetInput, const P extends LooseElementProps<"style">>(
    rules: R & ValidateStyleSheet<R>,
    props: P & ContextualValidateProps<P, DeclaredProps<"style">, "style">,
  ): SmartElement<"style", P>;
}
```

Factory for `<style>`: accepts raw/reactive CSS strings, typed CSS rule
objects, or props only. Child element callbacks are rejected.

```ts nocheck
style("body { margin: 0; }");
style({ body: { margin: 0, color: "CanvasText" } }, { media: "screen" });
```

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/HeadElementFactory.ts#L301)


### `StyleSheetInput` {#StyleSheetInput}

```ts nocheck
type StyleSheetInput = {
  [selector: string]: StrictCSSProperties | StyleSheetInput;
};
```

Recursive typed CSS rule map accepted by `style(rules)`.
Supports selectors, custom properties, color objects, and nested at-rules.

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/HeadElementFactory.ts#L269)


### `SVGAnimationEventHandlers` {#SVGAnimationEventHandlers}

```ts nocheck
interface SVGAnimationEventHandlers<E extends Element = SVGElement> {
    onbegin?: (event: TypedEvent<E, Event>) => void;
    onend?: (event: TypedEvent<E, Event>) => void;
    onrepeat?: (event: TypedEvent<E, Event>) => void;
}
```

SMIL timing events on animate/animateMotion/animateTransform/set

Exported from `fia/svg` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/svg/svg.ts#L245)


### `SVGElementFactory` {#SVGElementFactory}

```ts nocheck
interface SVGElementFactory<K extends keyof SVGElementPropsMap> {
    <const P extends SVGProps<K>>(props: P & CheckSVGProps<K, P>, children: () => void): SmartSVGElement<K, P>;
    (children: () => void): SVGElementOf<K>;
    <const P extends SVGProps<K>>(props: P & CheckSVGProps<K, P>): SmartSVGElement<K, P>;
    (): SVGElementOf<K>;
}
```

An SVG container element factory (`svg`, `g`, `defs`, …): call it with
props, a children callback, both, or nothing. Creates the element in the
SVG namespace and appends it to the current parent.

Exported from `fia/svg` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/svg/svg.ts#L968)


### `SVGElementOf` {#SVGElementOf}

```ts nocheck
type SVGElementOf<K extends keyof SVGElementPropsMap> = K extends keyof SVGElementTagNameMap
    ? SVGElementTagNameMap[K]
    : SVGElement;
```

The DOM element type for an SVG tag (SVGCircleElement for "circle", ...)

Exported from `fia/svg` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/svg/svg.ts#L934)


### `SVGEventHandlers` {#SVGEventHandlers}

```ts nocheck
type SVGEventHandlers<E extends Element = SVGElement> = Pick<PreciseEventHandlers<E>, SVGEvents>;
```

UI event handlers for an SVG element: the same map as HTML elements
(SVGElementEventMap = element + global event maps), element-typed.

Exported from `fia/svg` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/svg/svg.ts#L242)


### `SVGProps` {#SVGProps}

```ts nocheck
type SVGProps<K extends keyof SVGElementPropsMap> = SVGElementPropsMap[K] &
    (SVGElementPropsMap[K] extends SVGEventTarget ? SVGEventHandlers<SVGElementOf<K>> : unknown) &
    (SVGElementPropsMap[K] extends SVGAnimationTarget ? SVGAnimationEventHandlers<SVGElementOf<K>> : unknown);
```

Props for an SVG tag: its attributes plus element-typed event handlers

Exported from `fia/svg` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/svg/svg.ts#L939)


### `SVGTextElementFactory` {#SVGTextElementFactory}

```ts nocheck
interface SVGTextElementFactory<K extends keyof SVGElementPropsMap> {
    <const P extends SVGProps<K>>(props: P & CheckSVGProps<K, P>, text: string | number | Signal<unknown>): SmartSVGElement<K, P>;
    <const P extends SVGProps<K>>(props: P & CheckSVGProps<K, P>, children: () => void): SmartSVGElement<K, P>;
    <const P extends SVGProps<K>>(props: P & CheckSVGProps<K, P>): SmartSVGElement<K, P>;
    (text: string | number | Signal<unknown>): SVGElementOf<K>;
    (): SVGElementOf<K>;
}
```

An SVG element factory for elements that hold text (`text`, `tspan`,
`title`, …): pass the text (or a signal of it) with or without props.

Exported from `fia/svg` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/svg/svg.ts#L985)


### `SVGVoidElementFactory` {#SVGVoidElementFactory}

```ts nocheck
interface SVGVoidElementFactory<K extends keyof SVGElementPropsMap> {
    (): SVGElementOf<K>;
    <const P extends SVGProps<K>>(props: P & CheckSVGProps<K, P>): SmartSVGElement<K, P>;
}
```

An SVG element factory that takes props only (`circle`, `rect`, `path`, …).

Exported from `fia/svg` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/svg/svg.ts#L976)


### `TemplateElementFactory` {#TemplateElementFactory}

```ts nocheck
interface TemplateElementFactory {
  /** Create an empty `<template>`. */
  (): HTMLTemplateElement;

  /** Create `<template>` with props only. */
  <const P extends HeadProps<"template", ByVariant<StrictTemplateAttrs, "shadowRootMode">>>(
    props: P & ContextualValidateProps<P, HeadProps<"template", StrictTemplateAttrs>, "template">,
  ): SmartElement<"template", P>;

  /** Create `<template>` with inert children rendered into `element.content`. */
  (children: ChildrenCallback<HTMLTemplateElement>): HTMLTemplateElement;

  /** Create `<template>` with props and inert children rendered into `element.content`. */
  <const P extends HeadProps<"template", ByVariant<StrictTemplateAttrs, "shadowRootMode">>>(
    props: P & ContextualValidateProps<P, HeadProps<"template", StrictTemplateAttrs>, "template">,
    children: ChildrenCallback<SmartElement<"template", P>>,
  ): SmartElement<"template", P>;
}
```

Factory for `<template>`: renders children into `element.content` (the inert
`DocumentFragment`) so cloning works in real browsers and hydration matches
parsed markup. Shadow-root props require `shadowRootMode`.

```ts nocheck
template(() => {
  div("Reusable markup");
});
```

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/HeadElementFactory.ts#L424)


### `TextareaElementFactory` {#TextareaElementFactory}

```ts nocheck
interface TextareaElementFactory {
  /** Create an empty `<textarea>`. */
  (): HTMLTextAreaElement;

  /** Create `<textarea>` with props only. */
  <const P extends LooseElementProps<"textarea">>(
    props: P & ContextualValidateProps<P, DeclaredProps<"textarea">, "textarea">,
  ): SmartElement<"textarea", P>;

  /** Create `<textarea>` with initial text content. */
  (text: TextContent): HTMLTextAreaElement;

  /** Create `<textarea>` with initial text content and props. */
  <const P extends LooseElementProps<"textarea">>(
    text: TextContent,
    props: P & ContextualValidateProps<P, DeclaredProps<"textarea">, "textarea">,
  ): SmartElement<"textarea", P>;
}
```

Factory for `<textarea>`: escapable raw text — accepts text or props, never
child elements.

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/TextElementFactory.ts#L123)


### `TextContent` {#TextContent}

```ts nocheck
type TextContent = string | number | Signal<string | number>;
```

Text content that can be passed as a shorthand first argument.
Supports static strings, numbers, or reactive signals.

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/elements.ts#L247)


### `TextElementFactory` {#TextElementFactory}

```ts nocheck
interface TextElementFactory<K extends keyof HTMLElementTagNameMap> {
  // The order matters. An editor takes its suggestions from the first overload
  // with enough parameters while the call is incomplete, and an error message
  // from the last: both are the ones with props.

  /** Create an empty element */
  (): E<K>;

  /** Create element with props and children (generic) */
  <const P extends LooseElementProps<K>>(
    props: P & ContextualValidateProps<P, DeclaredProps<K>, K>,
    children: ChildrenCallback<SmartElement<K, P>>,
  ): SmartElement<K, P>;

  /** Create element with children callback only */
  (children: ChildrenCallback<E<K>>): E<K>;

  /** Create element with text content */
  (text: TextContent): E<K>;

  /** Create element with text content and children */
  (text: TextContent, children: ChildrenCallback<E<K>>): E<K>;

  /** Create element with text content and props */
  <const P extends LooseElementProps<K>>(
    text: TextContent,
    props: P & ContextualValidateProps<P, DeclaredProps<K>, K>,
  ): SmartElement<K, P>;

  /** Create element with text content, props, and children */
  <const P extends LooseElementProps<K>>(
    text: TextContent,
    props: P & ContextualValidateProps<P, DeclaredProps<K>, K>,
    children: ChildrenCallback<SmartElement<K, P>>,
  ): SmartElement<K, P>;

  /** Create element with props only (generic, for SmartElement inference) */
  <const P extends LooseElementProps<K>>(
  // … see source
}
```

Factory for elements that commonly hold text content.
Adds text shorthand overloads: el(text), el(text, props), el(text, children), el(text, props, children)

Elements: h1-h6, p, div, span, article, section, aside, header, footer,
          main, blockquote, figcaption, label, legend, caption, strong,
          em, small, mark, code, pre, samp, kbd, var_, i, b, u, s, del,
          ins, sub, sup, li, td, th, output

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/TextElementFactory.ts#L28)


### `TitleElementFactory` {#TitleElementFactory}

```ts nocheck
interface TitleElementFactory {
  // Props first: an editor takes its suggestions from the first overload while
  // the call is incomplete.

  /** Create `<title>` with props (`textContent` required). */
  <const P extends TitleProps>(
    props: P & ContextualValidateProps<P, DeclaredProps<"title">, "title"> & {
      textContent: RejectBlank<P["textContent"]>;
    },
  ): SmartElement<"title", P>;

  /** Create `<title>` with static or reactive text. */
  <const T extends TextContent>(text: T & RejectBlank<T>): HTMLTitleElement;

  /** Create `<title>` with text and props. */
  <const T extends TextContent, const P extends LooseElementProps<"title">>(
    text: T & RejectBlank<T>,
    props: P & ContextualValidateProps<P, DeclaredProps<"title">, "title">,
  ): SmartElement<"title", P>;
}
```

Factory for `<title>`: text-only (no child elements) and requires text
content (WCAG 2.4.2).

```ts nocheck
title("My App");
title($(() => `Inbox (${unread.value})`));
```

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/HeadElementFactory.ts#L101)


### `TsApi` {#TsApi}

```ts nocheck
type TsApi = TsApi70 | TsApi71;
```

An instance of `API` from TypeScript 7.0 (`typescript/unstable/async`) or 7.1 (`typescript/async`).

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L188)


### `TsApi70` {#TsApi70}

```ts nocheck
interface TsApi70 {
  /** Open a project; check() opens the one you name. */
  updateSnapshot(params: { openProject: string }): Promise<TsSnapshot>;
}
```

An instance of `API` from TypeScript 7.0's `typescript/unstable/async`.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L176)


### `TsApi71` {#TsApi71}

```ts nocheck
interface TsApi71 {
  /** Open projects; check() opens the one you name. */
  createSnapshot(params: { openProjects: readonly string[] }): Promise<TsSnapshot>;
}
```

An instance of `API` from TypeScript 7.1's `typescript/async`.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L182)


### `TsChecker` {#TsChecker}

```ts nocheck
interface TsChecker {
  /** The types of the nodes. */
  getTypeAtLocation(nodes: readonly TsNode[]): Promise<readonly (TsType | undefined)[]>;
  /** The symbols the nodes refer to. */
  getSymbolAtLocation(nodes: readonly TsNode[]): Promise<readonly (TsSymbol | undefined)[]>;
  /** The type arguments of a generic type reference, e.g. `T` in `Promise<T>`. */
  getTypeArguments(type: TsType): Promise<readonly TsType[]>;
  /** A type's call signatures (`kind` 0) or construct signatures (1). */
  getSignaturesOfType(type: TsType, kind: number): Promise<readonly unknown[]>;
  /** Follow all aliases to the original target symbol. */
  getAliasedSymbol(symbol: TsSymbol): Promise<TsSymbol>;
  /** Whether the symbol is the checker's unknown sentinel (e.g. an unresolved alias). */
  isUnknownSymbol(symbol: TsSymbol): Promise<boolean>;
}
```

The type checker of a TypeScript project.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L139)


### `TsIntersectionType` {#TsIntersectionType}

```ts nocheck
interface TsIntersectionType extends TsType {
  /** The types it combines. */
  getTypes(): Promise<readonly TsType[]>;
}
```

An intersection type from the TypeScript compiler API.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L133)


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

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L59)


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

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L155)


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

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L168)


### `TsSourceFile` {#TsSourceFile}

```ts nocheck
interface TsSourceFile extends TsNode {
  /** The file's absolute path. */
  readonly fileName: string;
  /** Whether it is a `.d.ts` file. */
  readonly isDeclarationFile: boolean;
  /** Its whole text. */
  readonly text: string;
  /** A 0-based line and column for a position in the file. */
  getLineAndCharacterOfPosition(position: number): { readonly line: number; readonly character: number };
}
```

A parsed source file from the TypeScript compiler API.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L75)


### `TsSymbol` {#TsSymbol}

```ts nocheck
interface TsSymbol {
  /** The symbol's name. */
  readonly name: string;
  /** Where it is declared. */
  readonly declarations: readonly { readonly path: string; readonly kind: number; resolve(): Promise<TsNode | undefined> }[];
  /** The symbol it is a member of, e.g. `Array` for `map`. */
  getParent(): Promise<TsSymbol | undefined>;
}
```

A symbol from the TypeScript compiler API.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L87)


### `TsSyntaxKind` {#TsSyntaxKind}

```ts nocheck
type TsSyntaxKind = Readonly<
  Record<
    | "ArrayBindingPattern" | "ArrayLiteralExpression" | "AsExpression" | "CaseBlock" | "CatchClause"
    | "ClassDeclaration" | "ClassExpression" | "EqualsEqualsEqualsToken" | "ExclamationEqualsEqualsToken" | "ExclamationToken"
    | "EqualsEqualsToken" | "ExclamationEqualsToken" | "InstanceOfKeyword" | "RegularExpressionLiteral"
    | "FalseKeyword" | "ImportDeclaration" | "InterfaceDeclaration" | "LabeledStatement" | "MinusToken"
    | "NewExpression" | "NoSubstitutionTemplateLiteral" | "NonNullExpression" | "NullKeyword" | "NumericLiteral"
    | "ObjectBindingPattern" | "PlusToken" | "SatisfiesExpression" | "ShorthandPropertyAssignment" | "SpreadAssignment"
    | "SpreadElement" | "TaggedTemplateExpression" | "TemplateExpression" | "ThisKeyword" | "ComputedPropertyName" | "TrueKeyword" | "TypeAliasDeclaration" | "TypeOfExpression" | "VariableDeclarationList"
    | "VariableStatement"
    | "Identifier" | "PropertyAccessExpression" | "CallExpression" | "BinaryExpression"
    | "PrefixUnaryExpression" | "PostfixUnaryExpression" | "ArrowFunction" | "FunctionExpression"
    | "FunctionDeclaration" | "MethodDeclaration" | "Constructor" | "GetAccessor" | "SetAccessor"
    | "PropertyDeclaration" | "EqualsToken" | "FirstCompoundAssignment" | "LastCompoundAssignment"
    | "PlusPlusToken" | "MinusMinusToken" | "AsteriskToken" | "DeleteExpression" | "ElementAccessExpression" | "StringLiteral"
    | "ForStatement" | "ForInStatement" | "ForOfStatement" | "WhileStatement" | "DoStatement"
    | "VariableDeclaration" | "Parameter" | "BindingElement" | "Block" | "IfStatement"
    | "SwitchStatement" | "TryStatement" | "ConditionalExpression" | "BreakStatement"
    | "ContinueStatement" | "ReturnStatement" | "ThrowStatement" | "ExpressionStatement"
    | "VoidExpression" | "ParenthesizedExpression" | "AwaitExpression" | "CommaToken"
    | "AmpersandAmpersandToken" | "BarBarToken" | "QuestionQuestionToken"
    | "AmpersandAmpersandEqualsToken" | "BarBarEqualsToken" | "QuestionQuestionEqualsToken"
    | "ExportAssignment" | "ImportClause" | "ImportSpecifier" | "NamespaceImport" | "SourceFile"
    | "ExportSpecifier" | "ImportEqualsDeclaration" | "ObjectLiteralExpression" | "PropertyAssignment",
    number
  >
>;
```

The members of TypeScript's `SyntaxKind` enum that check() reads.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L191)


### `TsType` {#TsType}

```ts nocheck
interface TsType {
  /** The type's id, unique within a snapshot. */
  readonly id: number;
  /** The symbol of the class, interface or alias the type comes from. */
  getSymbol(): Promise<TsSymbol | undefined>;
  /** The symbol of the type alias the type was written with, e.g. `ReactiveStore` or `Result`. */
  getAliasSymbol(): Promise<TsSymbol | undefined>;
  /** Whether this type is a union type (`A | B`). */
  isUnionType(): this is TsUnionType;
  /** Whether this type is an intersection (`A & B`). */
  isIntersectionType(): this is TsIntersectionType;
  /** Whether this type is an object type: an interface, a class, an array, a function. */
  isObjectType(): boolean;
  /** Whether this type is a string literal (`"p"`). */
  isStringLiteralType(): this is TsType & { readonly value: string };
  /** Whether this type is a number literal (`2`). */
  isNumberLiteralType(): this is TsType & { readonly value: number };
  /** Whether this type is `true` or `false`; `boolean` is the union of both. */
  isBooleanLiteralType(): this is TsType & { readonly value: boolean };
  /** Whether this type is built in: `string`, `undefined`. */
  isIntrinsicType(): this is TsType & { readonly intrinsicName: string };
  /** Whether this type is a template literal type (`` `item-${number}` ``). */
  isTemplateLiteralType(): boolean;
  /** Whether this type is a string mapping type (`Uppercase<T>`). */
  isStringMappingType(): boolean;
  /** Whether this type is a generic type reference (e.g. `Promise<T>`). */
  isTypeReference(): boolean;
}
```

A type from the TypeScript compiler API.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L97)


### `TsUnionType` {#TsUnionType}

```ts nocheck
interface TsUnionType extends TsType {
  /** The constituent members of the union. */
  getTypes(): Promise<readonly TsType[]>;
}
```

A union type from the TypeScript compiler API.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L127)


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

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/attributes/html-attributes.ts#L430)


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
    props: P & ContextualValidateProps<P, DeclaredProps<K>, K>,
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

Exported from `fia/a11y` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/a11y/audit.ts#L61)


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

Exported from `fia`, `fia/signals`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L890)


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
