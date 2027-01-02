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
import { hydrate, div, h1 } from "@fia/core";

// The server sent renderToString(App) as the body's content
const App = () => div(() => h1("Hello, Fia!"));
const unmount = hydrate(App, document.body); // an HTMLElement returns the unmount function
```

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

```ts nocheck
import { hydrate, div, h1 } from "@fia/core";

const App = () => div(() => h1("Hello, Fia!"));

// Takes an element or a selector: the return type is the union of both
function resume(target: HTMLElement | string): void {
  const hydrated = hydrate(App, target);
  if (typeof hydrated !== "function" && !hydrated.ok) console.error(hydrated.error.message);
}
```

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/mount.ts#L195)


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

const App = () => div(() => h1("Hello, Fia!"));
const root = document.createElement("main");
document.body.append(root);
const unmount = mount(App, root); // an HTMLElement returns the unmount function
unmount();
```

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

```ts nocheck
import { mount, div, h1 } from "@fia/core";

const App = () => div(() => h1("Hello, Fia!"));

// Takes an element or a selector: the return type is the union of both
function start(target: HTMLElement | string): (() => void) | undefined {
  const mounted = mount(App, target);
  if (typeof mounted === "function") return mounted;
  if (!mounted.ok) console.error(mounted.error.message);
  return mounted.ok ? mounted.value : undefined;
}
```

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/mount.ts#L120)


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

function respond(App: () => void): Response {
  const html = renderToString(() => App(), { window: new Window() });
  return new Response(`<!doctype html><main id="app">${html}</main>`, {
    headers: { "content-type": "text/html" },
  });
}
```

```ts nocheck
import { renderToString } from "@fia/core/server";

// No window: renders through the global document and returns a Result
const rendered = renderToString(() => p("Hello from the server"));
if (rendered.ok) console.log(rendered.value);
else console.error(rendered.error.message);
```

Exported from `fia/server` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/server/server.ts#L127)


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
import { div, p, resource, Match, $ } from "@fia/core";

const UserPage = () => div(() => {
  const user = resource(async () => "Ada");
  Match(user, "status", {
    loading: () => p("Loading…"),
    ready: (u) => p($(() => `Hello, ${u.value.data}`)),
    error: () => p("Could not load"),
  });
});

const html = await renderToStringAsync(UserPage, { window: new Window(), timeout: 5000 });
```

```ts nocheck
import { renderToStringAsync } from "@fia/core/server";
import { p } from "@fia/core";

// No window: returns a Promise of a Result
const page = await renderToStringAsync(() => p("Hello"));
if (page.ok) console.log(page.value);
else console.error(page.error.message);
```

Exported from `fia/server` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/server/server.ts#L193)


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
import type { BuildRuntime } from "@fia/core/build"; // @hide
declare const Bun: BuildRuntime; // @hide
declare const process: { cwd(): string; exit(code: number): never }; // @hide

const built = await build({ bun: Bun, dom: GlobalRegistrator, cwd: process.cwd() });
if (!built.ok || !built.value.success) process.exit(1);
```

```ts nocheck
import { build } from "@fia/core/build";
import type { BuildRuntime } from "@fia/core/build"; // @hide
declare const Bun: BuildRuntime; // @hide
declare const process: { cwd(): string }; // @hide

// No prerendering: the page is only bundled, into out/
const built = await build({ bun: Bun, cwd: process.cwd(), prerender: false, outdir: "out" });
if (built.ok) for (const file of built.value.files) console.log(file.path, file.size);
```

Exported from `fia/build` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/build/build.ts#L394)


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
import type { BuildRuntime } from "@fia/core/build"; // @hide
declare const Bun: BuildRuntime; // @hide
declare const process: { cwd(): string }; // @hide

const started = await dev({ bun: Bun, cwd: process.cwd() });
if (started.ok) console.log(`Serving at ${started.value.url}`);
```

```ts nocheck
import { dev } from "@fia/core/build";
import type { BuildRuntime } from "@fia/core/build"; // @hide
declare const Bun: BuildRuntime; // @hide
declare const process: { cwd(): string }; // @hide

// Another entry, port 4000, and no hot reload
const started = await dev({ bun: Bun, cwd: process.cwd(), entry: "src/app.ts", port: 4000, hmr: false });
if (!started.ok) console.error(started.error.message);
else started.value.stop(); // stops serving when the script is done
```

Exported from `fia/build` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/build/build.ts#L319)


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
import type { BuildRuntime } from "@fia/core/build"; // @hide
declare const Bun: BuildRuntime; // @hide
declare const process: { argv: string[]; cwd(): string; exitCode?: number }; // @hide

process.exitCode = await run({ bun: Bun, dom: GlobalRegistrator, cwd: process.cwd(), argv: process.argv.slice(2) });
```

```ts nocheck
// scripts/build-static.ts — builds without prerendering, whatever the arguments
import { run } from "@fia/core/build";
import type { BuildRuntime } from "@fia/core/build"; // @hide
declare const Bun: BuildRuntime; // @hide
declare const process: { cwd(): string; exitCode?: number }; // @hide

process.exitCode = await run({ bun: Bun, cwd: process.cwd(), argv: ["build", "--no-prerender"] });
```

Exported from `fia/build` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/build/build.ts#L447)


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
// A computed: recomputed when count changes, cached until then
const count = $(Mut(0));
const double = $(() => count.value * 2);
p($(() => `Double: ${double.value}`));
```

```ts nocheck
// A shallow writable signal: replace the array, don't mutate it
const rows = $(Shallow<{ id: number }[]>([]));
rows.value = [...rows.value, { id: 1 }];
```

```ts nocheck
// A writable signal holding a Result
import type { Result } from "fia";
const parsed = $(Mut<Result<number, string>>(ok(1)));
parsed.value = err("not a number");
```

```ts nocheck
// A read-only signal holding a Result
const lookup = $(ok("Ada"));
// lookup.value = err("gone"); // ❌ compile error: without Mut(), a Result signal is read-only
```

```ts nocheck
// A writable primitive
const name = $(Mut("Ada"));
name.value = "Grace";
```

```ts nocheck
// Computed text keeps its pattern: this is a Signal<`row-${number}`>
const row = $(Mut(1));
const id = $(() => `row-${row.value}`);
p("Selected", { id });
```

```ts nocheck
// A writable array: a store whose array methods update it
const todos = $(Mut(["write docs"]));
todos.push("ship it");
```

```ts nocheck
// A writable object: every top-level key can be written
const user = $(Mut({ name: "Ada", age: 36 }));
user.age++;
user.name = "Grace";
```

```ts nocheck
// A read-only object: reads are reactive, writes don't compile
const user = $({ name: "Ada", age: 36 });
p($(() => user.name));
// user.age = 37; // ❌ compile error: no key of this store is writable
```

```ts nocheck
// An object with some keys writable: only "age" can change
const state = $({ name: "Ada", age: 36 }, "age");
state.age++;
// state.name = "Grace"; // ❌ compile error: "name" wasn't listed, so it's read-only
```

```ts nocheck
// A read-only primitive: a Signal<string>
const title = $("Inbox");
p(title);
```

```ts nocheck
// A read-only array: a store that can't be written
const colors = $(["red", "green", "blue"]);
p($(() => colors.join(", ")));
```

Exported from `fia`, `fia/signals`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L1974)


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
const count = $(Mut(0));
const stop = $e(() => {
  document.title = `Count: ${count.value}`;
});
stop(); // never runs again
```

```ts nocheck
// Runs at once, then again on every change
const online = $(Mut(true));
$e(() => console.log(online.value ? "back online" : "offline")); // logs "back online"
online.value = false; // logs "offline"
```

Exported from `fia`, `fia/signals`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L765)


### `batch` {#batch}

```ts nocheck
function batch(fn: () => void): void;
```

Batch multiple signal updates into a single effect run: effects that
depend on the written signals run once, after `fn` returns.

**Parameters**

- `fn`: The function containing state updates to batch

```ts nocheck
const count = $(Mut(0));
const name = $(Mut("Ada"));
$e(() => console.log(`${count.value} ${name.value}`));
batch(() => {
  count.value = 1;
  name.value = "John";
});
// The effect logged once, after both writes: "1 John"
```

```ts nocheck
// A nested batch waits for the outermost one to finish
const width = $(Mut(100));
const height = $(Mut(50));
batch(() => {
  batch(() => (width.value = 200)); // nothing runs yet
  height.value = 120;
}); // effects run here, once
```

Exported from `fia`, `fia/signals`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L729)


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
// Without a default: reads give `T | undefined`
const UserContext = createContext<{ name: string }>("User");
provide(UserContext, { name: "Ada" }, () => {
  const user = useContext(UserContext); // { name: string } | undefined
});
```

```ts nocheck
// With a default: reads always give `T`
const ThemeContext = createContext<"light" | "dark">("Theme", "light");
provide(ThemeContext, "dark", () => {
  const theme = useContext(ThemeContext); // "dark"
});
```

Exported from `fia`, `fia/signals` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L354)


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

```ts nocheck
// Accept either a value or a signal, and read it either way
const title: MaybeSignal<string> = "Inbox";
const text = isSignal(title) ? title.value : title; // "Inbox"
```

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L2071)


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
// fixed.value++; // ❌ compile error: $(0) has no writable value, and it throws at runtime
```

```ts nocheck
// Mut on an object: a store whose top-level keys are all writable
const user = $(Mut({ name: "Ada", age: 36 }));
user.age++;
user.name = "Grace";
```

Exported from `fia`, `fia/signals`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L1328)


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
const delay = $(Mut(1000));
$e(() => {
  const id = setInterval(() => console.log("tick"), delay.value);
  onCleanup(() => clearInterval(id)); // runs before the effect re-runs
});
```

```ts nocheck
// Inside a root: runs when the root is disposed
const stop = root((dispose) => {
  const onResize = () => console.log(window.innerWidth);
  window.addEventListener("resize", onResize);
  onCleanup(() => window.removeEventListener("resize", onResize));
  return dispose;
});
stop(); // removes the listener
```

Exported from `fia`, `fia/signals`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L237)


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
function Toolbar() {
  const theme = useContext(ThemeContext); // "dark" when provided
  p(`Theme: ${theme}`);
}
provide(ThemeContext, "dark", () => {
  Toolbar();
});
```

```ts nocheck
// `provide` returns what `fn` returns
const UserContext = createContext<string>("User", "guest");
const greeting = provide(UserContext, "Ada", () => `Hello, ${useContext(UserContext)}`);
```

Exported from `fia`, `fia/signals` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L389)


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
type User = { name: string };
const isUser = (value: unknown): value is User =>
  typeof value === "object" && value !== null && "name" in value && typeof value.name === "string";
const user = resource((signal) => fetchJson("/api/me", isUser, { signal }));

Match(user, "status", {
  loading: () => p("Loading…"),
  ready: (u) => p($(() => u.value.data.name)),
  error: (u) => p($(() => `Failed: ${u.value.error.kind}`)),
});
```

```ts nocheck
// A source: the fetcher runs again whenever `userId` changes
declare const isUser: (value: unknown) => value is { name: string };
const userId = $(Mut(1));
const user = resource(userId, (id, signal) => fetchJson(`/api/users/${id}`, isUser, { signal }));
userId.value = 2; // aborts request 1, loads user 2
```

```ts nocheck
// A plain fetcher: any value or promise, no Result needed
const space = resource(() => navigator.storage.estimate());
space.refetch(); // runs the fetcher again
```

```ts nocheck
// A source with a plain fetcher
declare const readFile: (name: string, signal: AbortSignal) => Promise<string>;
const name = $(Mut("a.txt"));
const text = resource(name, (file, signal) => readFile(file, signal));
name.value = "b.txt"; // aborts reading a.txt, reads b.txt
```

Exported from `fia`, `fia/signals` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/resource.ts#L107)


### `root` {#root}

```ts nocheck
function root<T>(fn: (dispose: () => void) => T): T;
```

Create an independent scope. Everything created inside `fn` (effects,
computeds, control flow, cleanups) is disposed by the `dispose` function
passed to `fn`, and not by any enclosing scope. Reads inside `fn` are not
tracked.

```ts nocheck
const count = $(Mut(0));
const stop = root((dispose) => {
  $e(() => console.log(count.value));
  return dispose;
});
stop(); // the effect stops
```

```ts nocheck
// The root's return value is what `root` returns
const count = $(Mut(0));
const area = root(() => $(() => count.value * count.value));
console.log(area.value); // 0
count.value = 3;
console.log(area.value); // 9
```

Exported from `fia`, `fia/signals`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L275)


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
const rows = $(Shallow([{ id: 1, label: "one" }, { id: 7, label: "seven" }]));

Each(() => rows.value, (row) => {
  tr({ class: $(() => (isSelected(row.id) ? "danger" : "")) }, () => {
    td(row.label);
  });
});
selected.value = 7; // updates the row that was selected and row 7, no others
```

```ts nocheck
// A selector over a function: `isActive` tracks each key it is asked about
const route = $(Mut("home"));
const isActive = selector(() => route.value);
p($(() => (isActive("home") ? "Home (current)" : "Home")));
route.value = "about"; // only the "home" and "about" links update
```

Exported from `fia`, `fia/signals`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L1247)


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

```ts nocheck
// Effects still track the signal: assign a new array to update them
const selectedRows = $(Shallow<number[]>([]));
$e(() => console.log(`${selectedRows.value.length} selected`));
selectedRows.value = [1, 4]; // logs "2 selected"
```

Exported from `fia`, `fia/signals` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L1355)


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
// A computed: recomputed when count changes, cached until then
const count = $(Mut(0));
const double = $(() => count.value * 2);
p($(() => `Double: ${double.value}`));
```

```ts nocheck
// A shallow writable signal: replace the array, don't mutate it
const rows = $(Shallow<{ id: number }[]>([]));
rows.value = [...rows.value, { id: 1 }];
```

```ts nocheck
// A writable signal holding a Result
import type { Result } from "fia";
const parsed = $(Mut<Result<number, string>>(ok(1)));
parsed.value = err("not a number");
```

```ts nocheck
// A read-only signal holding a Result
const lookup = $(ok("Ada"));
// lookup.value = err("gone"); // ❌ compile error: without Mut(), a Result signal is read-only
```

```ts nocheck
// A writable primitive
const name = $(Mut("Ada"));
name.value = "Grace";
```

```ts nocheck
// Computed text keeps its pattern: this is a Signal<`row-${number}`>
const row = $(Mut(1));
const id = $(() => `row-${row.value}`);
p("Selected", { id });
```

```ts nocheck
// A writable array: a store whose array methods update it
const todos = $(Mut(["write docs"]));
todos.push("ship it");
```

```ts nocheck
// A writable object: every top-level key can be written
const user = $(Mut({ name: "Ada", age: 36 }));
user.age++;
user.name = "Grace";
```

```ts nocheck
// A read-only object: reads are reactive, writes don't compile
const user = $({ name: "Ada", age: 36 });
p($(() => user.name));
// user.age = 37; // ❌ compile error: no key of this store is writable
```

```ts nocheck
// An object with some keys writable: only "age" can change
const state = $({ name: "Ada", age: 36 }, "age");
state.age++;
// state.name = "Grace"; // ❌ compile error: "name" wasn't listed, so it's read-only
```

```ts nocheck
// A read-only primitive: a Signal<string>
const title = $("Inbox");
p(title);
```

```ts nocheck
// A read-only array: a store that can't be written
const colors = $(["red", "green", "blue"]);
p($(() => colors.join(", ")));
```

Exported from `fia`, `fia/signals`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L1974)


### `untrack` {#untrack}

```ts nocheck
function untrack<T>(fn: () => T): T;
```

Run `fn` without tracking any reactive reads: inside an effect or computed,
signals read in `fn` don't become dependencies.

```ts nocheck
const query = $(Mut("fia"));
const settings = $(Mut("en"));
$e(() => {
  // Re-runs when `query` changes, not when `settings` does
  console.log(query.value, untrack(() => settings.value));
});
```

```ts nocheck
// In a computed: it updates when `price` changes, not when `taxRate` does
const price = $(Mut(10));
const taxRate = $(Mut(0.2));
const total = $(() => price.value * untrack(() => taxRate.value));
```

Exported from `fia`, `fia/signals`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L495)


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
// A key with a default: the result is always T
const ThemeContext = createContext<"light" | "dark">("Theme", "light");
function Page() {
  const theme = useContext(ThemeContext); // "light" when nothing provides it
  p(`Theme: ${theme}`);
}
```

```ts nocheck
// A key without a default: the result may be undefined
const UserContext = createContext<{ name: string; avatarUrl: string }>("User");
function Avatar() {
  const user = useContext(UserContext); // undefined outside a provide
  if (!user) return p("Sign in");
  return img({ src: user.avatarUrl, alt: user.name });
}
```

```ts nocheck
// A key whose default is only known at run time (a boolean): T | undefined
import type { ContextKey } from "fia";
function readTheme(key: ContextKey<"light" | "dark", boolean>) {
  return useContext(key); // "light" | "dark" | undefined
}
```

Exported from `fia`, `fia/signals` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L462)


## Control flow {#control-flow}

### `Catch` {#Catch}

```ts nocheck
function Catch(render: (() => void) & NotASignal, fallback: ((error: unknown, reset: () => void) => void) & NotASignal): void;
```

Error boundary: renders `render`, and if it throws, or an effect, binding
or control-flow block inside it throws later, replaces it with
`fallback(error, reset)`. `reset()` renders the content again.

Errors in event handlers, timers and promises happen outside the render
tree and aren't caught (handle them where they occur; `resource` turns
request failures into its `error` state). An error in the fallback goes to
the next `Catch` up; with none, it's thrown as usual.

```ts nocheck
// JSON.parse throws on bad input, and Catch shows the fallback instead
const Chart = (raw: string): void => {
  const readings: unknown[] = JSON.parse(raw);
  p(`${readings.length} readings`);
};
Catch(
  () => Chart("not json"),
  (error, reset) => div(() => {
    p(`The chart failed: ${String(error)}`);
    button("Try again", reset);
  }),
);
```

```ts nocheck
// A binding that throws when a signal changes: the fallback replaces the content
const json = $(Mut("[1, 2]"));
Catch(
  () => div(() => {
    button("Break it", () => (json.value = "oops"));
    p($(() => {
      const items: unknown[] = JSON.parse(json.value);
      return `Items: ${items.length}`;
    }));
  }),
  (error, reset) => div(() => {
    p(String(error));
    button("Reset", () => {
      json.value = "[1, 2]";
      reset();
    });
  }),
);
```

Exported from `fia`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/control/control.ts#L329)


### `Each` {#Each}

```ts nocheck
function Each<T>(items: readonly T[] | (() => readonly T[]), render: ((item: T, index: number) => void) & NotASignal, keyFn?: (item: T, index: number) => string | number): void;
```

High-performance keyed list rendering with efficient reconciliation.
Minimizes DOM operations by reusing existing nodes when possible.

**Parameters**

- `items`: Reactive list or static array
- `render`: Render function for each item
- `keyFn`: Optional function to extract unique key from item **Automatic Key Assignment:** The key function is **optional**. When not provided, Each automatically assigns stable keys: - **Objects/Arrays**: Each reference gets a unique stable internal ID via WeakMap (no memory leaks) - **Primitives**: Keyed by `type:value` (e.g., "number:42", "string:hello") - **Custom**: Provide keyFn for explicit control (e.g., database IDs) **When Automatic Keying Works:** - ✅ Object arrays (each object gets unique ID) - ✅ Unique primitive values ([1, 2, 3]) - ✅ Arrays of arrays (each array reference gets unique ID) **When to Provide Custom keyFn:** - ⚠️ Duplicate primitive values ([1, 2, 1] - both 1's share key "number:1") - ⚠️ Same object reference multiple times ([obj, obj] - duplicate keys) - 🎯 Explicit control needed (database IDs, debugging) The key function isn't tracked: the list re-renders when the array changes, not when a field the key reads changes, so key by something stable. Performance: - Add 1 item to 1000: O(1) - creates 1 node (~0.5ms) - Remove 1 item from 1000: O(1) - removes 1 node (~0.3ms) - Move 1 item in 1000: O(1) - moves 1 node (~0.2ms) - Preserves component state, focus, scroll position

```ts nocheck
// ✅ Automatic keying - objects get unique stable IDs
const todos = $({ items: [{ text: "Write docs" }, { text: "Ship it" }] });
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
const todos = $({ items: [{ id: 1, text: "Write docs" }] });
Each(() => todos.items, (todo) => {
  li({ textContent: todo.text });
}, (todo) => todo.id);
```

Exported from `fia`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/control/control.ts#L560)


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
type Status = "idle" | "loading" | "error";
const request = $(Mut<Status>("idle"));
Match(() => request.value, {
  idle: () => p("Ready"),
  loading: () => p("Loading..."),
  error: () => p("Something went wrong"),
});
```

```ts nocheck
// Open types need a default; the result type is inferred
const age = $(Mut(30));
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
const state = $(Mut<{ load: Load }>({ load: { status: "loading" } }));

Match(() => state.load, "status", {
  loading: () => p("Loading..."),
  ready: (s) => p($(() => `${s.value.items.length} items`)),
  error: (s) => p(s.value.message),
});
```

Exported from `fia`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/control/control.ts#L1190)


### `Portal` {#Portal}

```ts nocheck
function Portal(target: Element, render: (() => void) & NotASignal): void;
function Portal<const S extends SelectorText>(target: CheckSelector<S>, render: (() => void) & NotASignal): Result<void, FiaError<"E103">>;
function Portal<const S extends SelectorText>(target: Element | CheckSelector<S>, render: (() => void) & NotASignal): void | Result<void, FiaError<"E103">>;
```

Render `render`'s content into another element, such as `document.body`
for a modal or a toast, while it stays part of the component that called
`Portal`: it sees that component's context, and it's removed when that
component is (a Show branch swapped out, a list item removed, the app
unmounted).

Passing an `Element` returns `void`. Passing a CSS selector string returns
a {@link Result} (`E103` when nothing matches the selector).

```ts nocheck
const state = $(Mut({ open: true }));
Show(() => state.open, () => {
  Portal(document.body, () => div({ class: "modal" }, () => p("Hello")));
});
```

```ts nocheck
// A selector returns a Result: E103 when nothing matches it
const state = $(Mut({ open: true }));
Show(() => state.open, () => {
  const placed = Portal("#modals", () => p("Hello"));
  if (!placed.ok) console.error(placed.error.message);
});
```

```ts nocheck
// An Element or a selector: the return type is the union of both
function modal(target: Element | string): void {
  const placed = Portal(target, () => p("Hello"));
  if (placed && !placed.ok) console.error(placed.error.message);
}
```

Exported from `fia`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/control/control.ts#L422)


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
type User = { name: string };
const state = $(Mut<{ user: User | null }>({ user: null }));
Show(() => state.user, (u) => p($(() => `Hello, ${u.value.name}`)));
```

```ts nocheck
// A type predicate narrows to what it guards
type User = { readonly name: string; readonly role: "user" | "admin"; readonly permissions: readonly string[] };
type Admin = User & { readonly role: "admin" };
const state = $(Mut<{ user: User | null }>({ user: null }));
const isAdmin = (u: User | null): u is Admin => u?.role === "admin";
Show(() => state.user, isAdmin, (admin) => p(admin.value.permissions.join(", ")));
```

```ts nocheck
const loading = $(Mut(true));
const items = ["Ada", "Grace"];
Show(() => loading.value, {
  then: () => p("Loading..."),
  else: () => ul(() => items.forEach((i) => li(i))),
});
```

Exported from `fia`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/control/control.ts#L226)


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

```ts nocheck
div(() => {
  button("Inspect the context", () => debugContext());
});
```

Exported from `fia`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/context/context.ts#L159)


### `fragment` {#fragment}

```ts nocheck
function fragment(children: (() => void) & NotASignal): DocumentFragment;
```

Execute a callback with a DocumentFragment as the context.
All elements created inside the callback are batched into the fragment,
then appended to the current parent context in a single DOM operation.

This avoids layout thrashing when creating many sibling elements.

```ts nocheck
const items = Array.from({ length: 100 }, (_, i) => `Item ${i + 1}`);
ul(() => {
  fragment(() => {
    // These 100 items are batched into one DOM insertion
    items.forEach((item) => li(item));
  });
});
```

```ts nocheck
// A helper that adds two siblings: its caller gets both, in one insertion
function Stats(): void {
  fragment(() => {
    dt("Users");
    dd("42");
  });
}
dl(() => Stats());
```

Exported from `fia`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/context/context.ts#L202)


## Element utilities {#element-utilities}

### `A11Y_RULES` {#A11Y_RULES}

```ts nocheck
const A11Y_RULES: readonly A11yRule[];
```

Every rule {@link audit} runs: code, id, WCAG criterion, level and title.
Use it to build a report, or to pick ids for `disable`.

```ts nocheck
import { A11Y_RULES } from "fia/a11y";
const aaRules = A11Y_RULES.filter((r) => r.level === "AA").map((r) => r.id);
```

```ts nocheck
import { A11Y_RULES } from "fia/a11y";
const titles = A11Y_RULES.map((r) => `${r.code}: ${r.title}`);
```

Exported from `fia/a11y` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/a11y/audit.ts#L1429)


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
import { accessibleName } from "fia/a11y";
const close = button({ "aria-label": "Close dialog" }, () => span("×"));
accessibleName(close); // "Close dialog"
```

```ts nocheck
import { accessibleName } from "fia/a11y";
const logo = img({ src: "/logo.svg", alt: "Fia logo" });
accessibleName(logo); // "Fia logo"
```

Exported from `fia/a11y` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/a11y/audit.ts#L501)


### `andThen` {#andThen}

```ts nocheck
function andThen<T, U, E, F>(result: Result<T, E>, fn: (value: T) => Result<U, F>): Result<U, E | F>;
```

Chain a fallible operation onto an {@link Ok} value, short-circuiting on {@link Err}.

```ts nocheck
import { ok, err, andThen, type Result } from "fia/result";

const half = (n: number): Result<number, string> => (n % 2 === 0 ? ok(n / 2) : err("odd"));
const res = andThen(ok(10), half); // Ok<number> (5)
```

```ts nocheck
import { ok, err, andThen, type Result } from "fia/result";

const parse = (text: string): Result<number, string> => (Number.isNaN(Number(text)) ? err("not a number") : ok(Number(text)));
const checked = andThen(parse("7"), (n): Result<number, string> => (n > 0 ? ok(n) : err("must be positive")));
```

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/result.ts#L234)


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

```ts nocheck
import { applyEdits, type CheckEdit } from "fia/analyzer";

const source = "const greeting = 'hi';\n";
// replace 'hi' (columns 18 to 22, the end just past it) with "hello"
const edits: CheckEdit[] = [{ line: 1, column: 18, endLine: 1, endColumn: 22, text: '"hello"' }];
console.log(applyEdits(source, edits)); // const greeting = "hello";
```

```ts nocheck
import { applyEdits, type CheckProblem } from "fia/analyzer";

// Apply the safe fix of every problem in one file, given the file's text
function fixSafely(source: string, problems: readonly CheckProblem[]): string {
  const edits = problems.flatMap((p) => p.fixes?.find((f) => f.applicability === "safe")?.edits ?? []);
  return applyEdits(source, edits);
}
```

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L1147)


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
import { audit } from "fia/a11y";
const problems = audit(document.body);
for (const v of problems) console.warn(v.message, v.element);
```

```ts nocheck
import { audit } from "fia/a11y";
// Hold the page to AAA, but skip the contrast rule (by id) in this report
const report = audit(document, { level: "AAA", disable: ["color-contrast"] });
console.log(`${report.length} problems`);
```

Exported from `fia/a11y` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/a11y/audit.ts#L1479)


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
- **W123**: `className.includes("main")`, which finds text and not a class,
  and `classList.contains("mian")`, which nothing adds, or a class the
  element always has there.
- **W124**: `query("dialog")` when nothing the project creates can match.
- **W125**: `querySelector()` and the DOM's other lookups, whose `null` is
  easy to miss: `query()` gives a `Result` (off with `strictErrors: false`).
- **W126**: `fetch()`, which gives a 500 as a normal answer: `fetchJson()`
  and `fetchOk()` give a `Result` (off with `strictErrors: false`).
- **W127**: `query("main")` when every `<main>` was removed before it runs, or
  isn't on the page yet, through calls, `await`, promises, frames and timers.
- **W128**: `remove()` on an element in its own children callback: it gets its
  place only once that has ended.
- **W129**: anything done with an element that was removed and never comes
  back: reading it, changing it, listening to it.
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

```ts nocheck
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { check, formatProblem } from "fia/analyzer";

const api = new API({ cwd: "." });
const problems = await check({ api, SyntaxKind, project: "tsconfig.json" });
await api.close();
for (const problem of problems) console.error(formatProblem(problem));
```

```ts nocheck
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { check } from "fia/analyzer";

const api = new API({ cwd: "." });
// Only the accessibility problems the source proves; leave out Result-style throws (W110, W111)
const proven = await check({ api, SyntaxKind, project: "tsconfig.json", accessibility: "proven", strictErrors: false });
await api.close();
console.log(`${proven.length} problems the source proves`);
```

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L583)


### `CheckCache` {#CheckCache}

```ts nocheck
class CheckCache {
  private readonly entries = new Map<string, Entry>();
  /** What each declaration file of the project imports: it can take types from the project and give them to every file. */
  private readonly declared = new Map<string, readonly string[]>();
  /** The text of every file of the project itself. */
  private texts = new Map<string, string>();
  private names = "";
  /** @internal The component summaries of the packages the project uses. */
  packages: Packages | undefined;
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
  // … see source
    return new Map([...this.entries].map(([name, { read }]) => [name, read]));
```

What {@link checkFile} may keep between checks of one project, so that a
check after a keystroke reads only what the keystroke changed. Make one per
project, pass it to every check, and drop it when a `tsconfig.json` or
`package.json` changes. The problems are the same with and without it.

```ts nocheck
import { CheckCache } from "fia/analyzer";

// One cache per project, shared by every check of that project
const cache = new CheckCache();
```

```ts nocheck
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { CheckCache, checkFile } from "fia/analyzer";

const api = new API({ cwd: "." });
const snapshot = await api.updateSnapshot({ openProject: "tsconfig.json" });
const project = snapshot.getProjects()[0]!;
const cache = new CheckCache(); // one per project; drop it when tsconfig.json changes
const file = "/project/src/app.ts";
await checkFile({ project, SyntaxKind, file, cache }); // reads the whole file
await checkFile({ project, SyntaxKind, file, cache }); // after a keystroke, only what changed
await snapshot.dispose();
await api.close();
```

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/cache.ts#L72)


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

```ts nocheck
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { checkFile, formatProblem } from "fia/analyzer";

const api = new API({ cwd: "." });
const snapshot = await api.updateSnapshot({ openProject: "tsconfig.json" });
const project = snapshot.getProjects()[0]!;
for (const problem of await checkFile({ project, SyntaxKind, file: "/project/src/app.ts" })) console.error(formatProblem(problem));
await snapshot.dispose();
await api.close();
```

```ts nocheck
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { CheckCache, checkFile } from "fia/analyzer";

const api = new API({ cwd: "." });
const snapshot = await api.updateSnapshot({ openProject: "tsconfig.json" });
const project = snapshot.getProjects()[0]!;
const cache = new CheckCache();
// the editor runs this on every change; the second check reuses what the first kept
const file = "/project/src/app.ts";
await checkFile({ project, SyntaxKind, file, cache });
const problems = await checkFile({ project, SyntaxKind, file, cache, accessibility: "proven" });
console.log(problems.map((p) => p.code).join(", "));
await snapshot.dispose();
await api.close();
```

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L844)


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

```ts nocheck
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { checkProject, formatProblem, formatSummary } from "fia/analyzer";

const api = new API({ cwd: "." });
const report = await checkProject({ api, SyntaxKind, project: "tsconfig.json" });
await api.close();
for (const problem of report.problems) console.error(formatProblem(problem));
console.log(formatSummary(report));
```

```ts nocheck
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { checkProject } from "fia/analyzer";

const api = new API({ cwd: "." });
// The HTML file the app is mounted into: lookups are compared with its elements too
const page = `<!doctype html><html lang="en"><body><div id="app"></div></body></html>`;
const report = await checkProject({ api, SyntaxKind, project: "tsconfig.json", pages: [page] });
await api.close();
for (const { selector, why } of report.lookups) console.log(`not checked: ${selector} (${why})`);
```

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L626)


### `classNamesAt` {#classNamesAt}

```ts nocheck
async function classNamesAt(options: CheckFileOptions & { readonly line: number; readonly column: number }): Promise<CheckClassNames | undefined>;
```

The classes that make sense in the string at a position, when it is given to
a `classList` method: for `remove()` and `contains()` the ones the element
has by then, for `add()` the ones it was seen to have at another time and
doesn't have then. It follows what the code does before the call: `add()`,
`remove()`, `toggle()`, `replace()`, `className` and the `class` attribute.
This is what an editor suggests as you type.

**Parameters**

- `options`: As for {@link checkFile}, with the 1-based `line` and `column` in the string

**Returns** The classes, or undefined when the position is in no such string, or nothing is known about the element

```ts nocheck
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { classNamesAt } from "fia/analyzer";

const api = new API({ cwd: "." });
const snapshot = await api.updateSnapshot({ openProject: "tsconfig.json" });
const project = snapshot.getProjects()[0]!;
// main({ class: "old ninja" }, (el) => {
//   el.classList.add("bro");
//   el.classList.remove("ninja");
//   el.classList.contains("");   <- line 4, column 25
const found = await classNamesAt({ project, SyntaxKind, file: "/project/src/app.ts", line: 4, column: 25 });
console.log(found?.names.map((c) => c.name)); // ["bro", "old"]
await snapshot.dispose();
await api.close();
```

```ts nocheck
import { CheckCache, classNamesAt, type CheckFileOptions } from "fia/analyzer";

const cache = new CheckCache();
async function complete(at: Pick<CheckFileOptions, "project" | "SyntaxKind" | "file">, line: number, column: number) {
  const found = await classNamesAt({ ...at, cache, line, column });
  return found?.names.map(({ name, has }) => ({ label: name, detail: has === "maybe" ? "may be there" : "" })) ?? [];
}
```

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L985)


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

```ts nocheck
import { button, closest, dialog, p } from "@fia/core";

// `from` itself counts too, and "not found" is a value to handle
dialog({ id: "help", ariaLabel: "Help" }, () => {
  p("Press Close to go back.");
  button("Close", (e) => {
    const around = closest("dialog", e.currentTarget);
    if (around.ok) around.value.close();
    else console.error(around.error.kind);
  });
});
```

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/query.ts#L156)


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
import { contrastRatio } from "fia/a11y";
contrastRatio("#767676", "#ffffff"); // 4.54: passes AA
contrastRatio("#999", "white");      // 2.85: fails
```

```ts nocheck
import { contrastRatio } from "fia/a11y";
const brand = contrastRatio("#0b5cad", "#f4f4f4");
if (brand !== undefined && brand >= 4.5) console.log("body text passes AA");
```

Exported from `fia/a11y` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/a11y/audit.ts#L531)


### `err` {#err}

```ts nocheck
function err<E>(error: E): Err<E>;
```

Construct a failure {@link Result}.

```ts nocheck
import { err } from "fia/result";

const missing = err("not-found" as const); // Err<"not-found">
if (!missing.ok) console.error(missing.error);
```

```ts nocheck
import { ok, err, type Result } from "fia/result";

function divide(a: number, b: number): Result<number, string> {
  return b === 0 ? err("division by zero") : ok(a / b);
}
const failed = divide(1, 0);
if (!failed.ok) console.error(failed.error);
```

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/result.ts#L113)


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

```ts nocheck
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { explain } from "fia/analyzer";

const api = new API({ cwd: "." });
const snapshot = await api.updateSnapshot({ openProject: "tsconfig.json" });
const project = snapshot.getProjects()[0]!;
const hover = await explain({ project, SyntaxKind, file: "/project/src/app.ts", line: 12, column: 6 });
console.log(hover?.lines.join("\n") ?? "nothing to say here");
// e.g. "Hears it from <ul>, and from <li> and <button> inside."
await snapshot.dispose();
await api.close();
```

```ts nocheck
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { CheckCache, explain } from "fia/analyzer";

const api = new API({ cwd: "." });
const snapshot = await api.updateSnapshot({ openProject: "tsconfig.json" });
const project = snapshot.getProjects()[0]!;
const cache = new CheckCache();
// line and column are 1-based; the result is undefined where there is nothing to say
const hover = await explain({ project, SyntaxKind, file: "/project/src/app.ts", cache, line: 8, column: 3 });
for (const line of hover?.lines ?? []) console.log(line);
await snapshot.dispose();
await api.close();
```

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L912)


### `fetchJson` {#fetchJson}

```ts nocheck
function fetchJson<T, Errors extends ErrorData = {}, Signal extends AbortSignal | null | undefined = undefined>(url: string | URL, shape: Shape<T> & (IsLoose<T> extends true ? unknown : never), options?: FetchJsonOptions<Errors, Signal>): Promise<Result<Proven<T>, FetchError<NoInfer<Errors>, Signal>>>;
function fetchJson<T, Signal extends AbortSignal | null | undefined = undefined>(url: string | URL, shape: Shape<T>, options?: FetchJsonOptions<{}, Signal>): Promise<Result<T, FetchError<{}, Signal>>>;
function fetchJson<T, Errors extends ErrorData, Signal extends AbortSignal | null | undefined = undefined>(url: string | URL, shape: Shape<T>, options: FetchJsonOptions<Errors, Signal> & { readonly errors: ErrorShapes<Errors> }): Promise<Result<T, FetchError<NoInfer<Errors>, Signal>>>;
function fetchJson<T>(url: string | URL, shape: Shape<T>, options: FetchJsonOptions): Promise<Result<T, FetchError>>;
```

`fetch()` for JSON. The data has the type its {@link Shape} proves, never one
you only claimed, and every failure is an error to handle: an error status,
which `fetch()` lets through, an answer that isn't JSON, or one of another
shape. After a 204 or 205, which have no body, the shape gets `undefined`.
A shape that throws is a mistake in it, and makes the promise reject.

**Parameters**

- `url`: Where to send the request
- `shape`: A type predicate or a schema for the data
- `options`: `fetch()`'s options, and `errors`

**Returns** `Ok` with the data, or `Err<FetchError>`

```ts nocheck
import { fetchJson } from "fia/result";

interface User { readonly name: string }
const isUser = (value: unknown): value is User =>
  typeof value === "object" && value !== null && "name" in value && typeof value.name === "string";

const user = await fetchJson("/api/users/1", isUser);
if (user.ok) console.log(user.value.name);
else if (user.error.kind === "status" && user.error.status === 404) console.log("No such user");
else console.error(user.error);
```

```ts nocheck
import { fetchJson } from "fia/result";

// What this API sends with a 422, so that failure has it as `data`
const isId = (value: unknown): value is number => typeof value === "number";
const isMessages = (value: unknown): value is readonly string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

const added = await fetchJson("/api/users", isId, { method: "POST", body: "{}", errors: { 422: isMessages } });
if (!added.ok && added.error.kind === "status" && added.error.status === 422) console.log(added.error.data.join(", "));
```

```ts nocheck
import { fetchJson } from "fia/result";

// Array.isArray says nothing about what is in the list: its items are unknown
const list = await fetchJson("/api/tags", Array.isArray);
if (list.ok) console.log(list.value.length);
```

```ts nocheck
import { fetchJson } from "fia/result";

// A time limit
const isText = (value: unknown): value is string => typeof value === "string";
const motto = await fetchJson("/api/motto", isText, { signal: AbortSignal.timeout(5000) });
if (!motto.ok && motto.error.kind === "timeout") console.log("That took too long");
```

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/fetch.ts#L368)


### `fetchOk` {#fetchOk}

```ts nocheck
function fetchOk<Signal extends AbortSignal | null | undefined = undefined>(url: string | URL, options?: FetchOptions<{}, Signal>): Promise<Result<OkResponse, FetchOkError<{}, Signal>>>;
function fetchOk<Errors extends ErrorData, Signal extends AbortSignal | null | undefined = undefined>(url: string | URL, options: FetchOptions<Errors, Signal> & { readonly errors: ErrorShapes<Errors> }): Promise<Result<OkResponse, FetchOkError<NoInfer<Errors>, Signal>>>;
```

`fetch()` for anything but JSON: a request whose answer you don't read, or
text, a file or a stream. Gives the response once its status is good, and
every failure as an error to handle: an error status too, which `fetch()`
lets through. An answer to `mode: "no-cors"` or `redirect: "manual"` is given
as it is: nobody can see its status.

**Parameters**

- `url`: Where to send the request
- `options`: `fetch()`'s options, and `errors`

**Returns** `Ok<OkResponse>` for a good status, or `Err<FetchOkError>`

```ts nocheck
import { fetchOk } from "fia/result";

const saved = await fetchOk("/api/draft", { method: "PUT", body: "Dear Ada" });
if (!saved.ok) console.error(saved.error.kind);
```

```ts nocheck
import { fetchOk, tryAsync } from "fia/result";

const answer = await fetchOk("/notes.txt");
if (answer.ok) {
  // Reading the body can still break off
  const text = await tryAsync(() => answer.value.text());
  if (text.ok) console.log(text.value);
}
```

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/fetch.ts#L298)


### `formatProblem` {#formatProblem}

```ts nocheck
function formatProblem(problem: CheckProblem, cwd?: string, level: "error" | "warning" | "review" = problem.review === true ? "review" : "error"): string;
```

Format a problem the way compilers do, `file:line:column - error W104: message`,
so editors and terminals link to the place. The lines below it, if any, are
the other code it is about and the changes that settle it.

**Parameters**

- `problem`: A problem from {@link check}
- `cwd`: Print paths relative to this directory (default: absolute)
- `level`: What to call it: `"warning"` for one that doesn't fail the check (default: `"error"`)

**Returns** One line of text, then one for each related place and each fix

```ts nocheck
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { check, formatProblem } from "fia/analyzer";

const api = new API({ cwd: "." });
const problems = await check({ api, SyntaxKind, project: "tsconfig.json" });
await api.close();
for (const problem of problems) console.error(formatProblem(problem, "/project"));
```

```ts nocheck
import { formatProblem, type CheckProblem } from "fia/analyzer";

const problem: CheckProblem = {
  code: "W104",
  file: "/project/src/app.ts",
  line: 7,
  column: 5,
  endLine: 7,
  endColumn: 11,
  message: "[Fia W104] count.value is read once while rendering",
  fixes: [{ title: "Pass the signal itself: count", applicability: "safe", edits: [] }],
};
console.error(formatProblem(problem, "/project"));
// /project/src/app.ts:7:5 - error W104: [Fia W104] count.value is read once while rendering
//   fix: Pass the signal itself: count
```

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L1046)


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

```ts nocheck
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { checkProject, formatSummary } from "fia/analyzer";

const api = new API({ cwd: "." });
console.log(formatSummary(await checkProject({ api, SyntaxKind, project: "tsconfig.json" })));
// fia-analyzer: no problems in 14 files
//   not seen: the content of 2 calls the project's source doesn't show: Icon, Chart (first at src/App.ts:12:5)
await api.close();
```

```ts nocheck
import { formatSummary } from "fia/analyzer";

// Paths in the summary are printed relative to the second argument
const report = { problems: [], files: ["/project/src/App.ts"], unfollowed: [], lookups: [] };
console.log(formatSummary(report, "/project")); // fia-analyzer: no problems in 1 file
```

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L1087)


### `isErr` {#isErr}

```ts nocheck
function isErr<T, E>(result: Result<T, E>): result is Err<E>;
```

Type guard: `true` when `result` is {@link Err}.

```ts nocheck
import { ok, err, isErr, type Result } from "fia/result";

const items: Result<number, string>[] = [ok(1), err("bad")];
const errors = items.filter(isErr).map((r) => r.error); // ["bad"]
```

```ts nocheck
import { err, isErr, type Result } from "fia/result";

const outcome: Result<number, string> = err("offline");
if (isErr(outcome)) console.error(`Request failed: ${outcome.error}`);
```

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/result.ts#L159)


### `isOk` {#isOk}

```ts nocheck
function isOk<T, E>(result: Result<T, E>): result is Ok<T>;
```

Type guard: `true` when `result` is {@link Ok}.

```ts nocheck
import { ok, err, isOk, type Result } from "fia/result";

const items: Result<number, string>[] = [ok(1), err("bad"), ok(2)];
const values = items.filter(isOk).map((r) => r.value); // [1, 2]
```

```ts nocheck
import { ok, err, isOk, type Result } from "fia/result";

const lookup: Result<string, string> = ok("Ada");
if (isOk(lookup)) console.log(lookup.value.toUpperCase()); // "ADA"
```

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/result.ts#L136)


### `mapErr` {#mapErr}

```ts nocheck
function mapErr<T, E, F>(result: Result<T, E>, fn: (error: E) => F): Result<T, F>;
```

Transform the error value of a {@link Result}, leaving an {@link Ok} untouched.

```ts nocheck
import { err, mapErr } from "fia/result";

const message = mapErr(err(404), (code) => `HTTP ${code}`); // Err<string>
```

```ts nocheck
import { ok, mapErr, type Result } from "fia/result";

const listen = (): Result<number, string> => ok(8080);
const same = mapErr(listen(), (msg) => msg.toUpperCase()); // still Ok: the callback never runs
```

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/result.ts#L211)


### `mapResult` {#mapResult}

```ts nocheck
function mapResult<T, U, E>(result: Result<T, E>, fn: (value: T) => U): Result<U, E>;
```

Transform the success value of a {@link Result}, leaving an {@link Err} untouched.

```ts nocheck
import { ok, mapResult } from "fia/result";

const doubled = mapResult(ok(21), (n) => n * 2); // Ok<number> (42)
```

```ts nocheck
import { ok, err, mapResult, type Result } from "fia/result";

const parse = (text: string): Result<number, string> => (Number(text) ? ok(Number(text)) : err("bad input"));
const still = mapResult(parse("oops"), (n) => n * 2); // still the same Err: the callback never runs
```

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/result.ts#L189)


### `ok` {#ok}

```ts nocheck
function ok(): Ok<void>;
function ok<T>(value: T): Ok<T>;
```

Construct a success {@link Result}. Call with no arguments for `Ok<void>`.

```ts nocheck
import { ok, err, type Result } from "fia/result";

const save = (draft: string): Result<void, string> => (draft ? ok() : err("empty draft"));
```

```ts nocheck
import { ok } from "fia/result";

const done = ok(42); // Ok<number>
if (done.ok) console.log(done.value);
```

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/result.ts#L85)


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

// A known HTML tag name narrows the element type
const first = query("button"); // Result<HTMLButtonElement, QueryError>
if (first.ok) first.value.disabled = true;
```

```ts nocheck
import { query } from "@fia/core";

// A known SVG tag name narrows to the SVG element type
const dot = query("circle"); // Result<SVGCircleElement, QueryError>
if (dot.ok) console.log(dot.value.cx.baseVal.value);
```

```ts nocheck
import { query } from "@fia/core";

const target = query("#app");
if (target.ok) console.log(target.value.tagName);
else console.error(target.error.kind, target.error.selector);
```

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/query.ts#L50)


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

```ts nocheck
import { queryAll } from "@fia/core";

const dots = queryAll("circle"); // Result<SVGCircleElement[], ...>
if (dots.ok) console.log(dots.value.length);
```

```ts nocheck
import { query, queryAll } from "@fia/core";

// The selector's tag gives the type; the second argument is where to search
const form = query("form");
if (form.ok) {
  const inputs = queryAll("input[name]", form.value);
  if (inputs.ok) console.log(inputs.value.map((input) => input.name));
}
```

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/query.ts#L102)


### `run` {#run}

```ts nocheck
async function run(options: RunOptions): Promise<number>;
```

The `fia-analyzer` command. It reads `fia-analyzer.json` if there is one,
checks the project, prints each problem and a summary, and returns the exit
code: `0` when there are no errors, `1` when there are, and `2` when it
couldn't check, such as for an unknown option or a mistake in the config.

| Option | |
|---|---|
| `--project <tsconfig>` | Check this project; repeat it for several |
| `--config <file>` | Read the settings from another file |
| `--fix` | Make every change that is safe without a second look, then check again |
| `--format text\|json\|sarif` | How to print the problems |
| `--output <file>` | Write that format to a file, and print text |
| `--update-baseline` | Accept today's problems, so that only new ones fail |
| `--no-baseline` | Report the problems the baseline knows too |
| `--components` | For a package: write `fia-analyzer.components.json`, with which the apps that use it can check their calls to its components |

**Parameters**

- `options`: The TypeScript compiler's API, `node:fs/promises`, and the arguments

**Returns** The exit code

```ts nocheck
// scripts/fia-analyzer.ts, run with `bun scripts/fia-analyzer.ts --fix`
import * as fs from "node:fs/promises";
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { run } from "@fia/core/analyzer";

process.exitCode = await run({ API, SyntaxKind, fs, cwd: process.cwd(), argv: process.argv.slice(2) });
```

```ts nocheck
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { run, type CheckerFiles } from "fia/analyzer";

// The problems as JSON, for a program to read
async function report(fs: CheckerFiles, cwd: string): Promise<string> {
  const lines: string[] = [];
  await run({ API, SyntaxKind, fs, cwd, argv: ["--format", "json"], log: (line) => lines.push(line) });
  return lines.join("\n");
}
```

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/command.ts#L192)


### `summarizeComponents` {#summarizeComponents}

```ts nocheck
async function summarizeComponents(options: SummarizeOptions): Promise<ComponentSummary>;
```

Describe the components a package exports, so that `fia-analyzer` can check
the calls to them in an app. An app sees only the package's declaration
files, which say what a component takes and not what it renders:
`PrimaryButton("")` type-checks, and is a button without a name.

Write the text to `fia-analyzer.components.json` in the package's folder and
publish it with the package: the `fia-analyzer --components` command does
both steps. It holds the components' code without types and comments, with
what the compiler says about it, and no path outside the package.

**Parameters**

- `options`: The TypeScript API, the package's tsconfig, and its entry points

**Returns** The summary's text, and what it describes

```ts nocheck
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { summarizeComponents } from "fia/analyzer";

const api = new API({ cwd: "/ui" });
const { text, components } = await summarizeComponents({
  api, SyntaxKind, project: "tsconfig.json",
  root: "/ui", entries: { ".": "/ui/src/index.ts" }, versions: ["1.4.0"],
});
await api.close();
console.log(`${components.join(", ")}: ${text.length} bytes`);
```

```ts nocheck
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { summarizeComponents, type CheckerFiles } from "fia/analyzer";

// In a build script, for a package with two entry points
async function writeComponents(fs: CheckerFiles, root: string, version: string): Promise<void> {
  const api = new API({ cwd: root });
  const entries = { ".": `${root}/src/index.ts`, "./icons": `${root}/src/icons.ts` };
  const { text } = await summarizeComponents({ api, SyntaxKind, project: "tsconfig.json", root, entries, versions: [version] });
  await api.close();
  await fs.writeFile(`${root}/fia-analyzer.components.json`, text);
}
```

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L737)


### `tryAsync` {#tryAsync}

```ts nocheck
function tryAsync<T>(fn: () => Promise<T> | T): Promise<Result<T, unknown>>;
function tryAsync<T, E>(fn: () => Promise<T> | T, mapError: (error: unknown) => E): Promise<Result<T, E>>;
```

Run an async (or sync) function that may throw or reject and capture its
outcome as a `Promise<Result<T, E>>`. Use at the boundary around throwing
async APIs. For a request, {@link fetchJson} and {@link fetchOk} know more:
`fetch()` doesn't throw for a 404 or a 500.

```ts nocheck
import { tryAsync } from "fia/result";

const copied = await tryAsync(() => navigator.clipboard.readText());
if (copied.ok) console.log(copied.value);
```

```ts nocheck
import { tryAsync } from "fia/result";

const module = await tryAsync(() => import("./chart.js" as string) as Promise<unknown>, String);
if (!module.ok) console.error(module.error);
```

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/result.ts#L316)


### `tryCatch` {#tryCatch}

```ts nocheck
function tryCatch<T>(fn: () => T): Result<T, unknown>;
function tryCatch<T, E>(fn: () => T, mapError: (error: unknown) => E): Result<T, E>;
```

Run a synchronous function that may throw and capture its outcome as a
{@link Result}. Use at the boundary around throwing JS or Web APIs such as
`JSON.parse`, `new URL`, or `localStorage`.

```ts nocheck
import { tryCatch } from "fia/result";

const text = '{"port": 3000}';
const config = tryCatch(() => JSON.parse(text) as unknown);
if (config.ok) console.log(config.value);
```

```ts nocheck
import { tryCatch } from "fia/result";

const url =tryCatch(() => new URL("https://example.com"), () => "Invalid URL");
if (url.ok) console.log(url.value.hostname);
```

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/result.ts#L281)


### `unwrapOr` {#unwrapOr}

```ts nocheck
function unwrapOr<T, E>(result: Result<T, E>, fallback: T): T;
```

Extract the value from an {@link Ok}, or return `fallback` on {@link Err}.

```ts nocheck
import { err, unwrapOr } from "fia/result";

const port = unwrapOr(err("missing"), 3000); // 3000
```

```ts nocheck
import { ok, unwrapOr } from "fia/result";

const name = unwrapOr(ok("Ada"), "guest"); // "Ada"
```

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/result.ts#L255)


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
import { assertRuntimeIdle } from "@fia/core/testing";

// In your runner's afterEach hook: fails the test that left a batch open or an effect queued
assertRuntimeIdle();
```

```ts nocheck
import { assertRuntimeIdle } from "@fia/core/testing";

const count = $(Mut(0));
batch(() => {
  count.value = 1;
  assertRuntimeIdle(); // throws: the batch is still open (batch depth is 1)
});
```

Exported from `fia/testing` · [Source](https://github.com/o-sofos/fia/blob/main/src/testing/runtime.ts#L69)


### `checkProperty` {#checkProperty}

```ts nocheck
function checkProperty<C>(name: string, spec: PropertySpec<C>): void;
```

Check a property over many generated cases. On failure the case is shrunk
and an error is thrown carrying the replay seed and the minimal case.

```ts nocheck
import { checkProperty, fire, render, trackLeaks } from "@fia/core/testing";
import { $, Mut, button } from "fia";

checkProperty("property: a view disposes everything it created", {
  runs: 50,
  generate: (r) => r.int(10), // how many clicks to fire
  check: (clicks) => {
    const leaks = trackLeaks();
    const count = $(Mut(0));
    const view = render(() => button($(() => `Clicked ${count.value}`), () => count.value++));
    const el = view.get("button");
    for (let i = 0; i < clicks; i++) fire.click(el);
    view.dispose();
    leaks.expectNone(); // throws, with creation stacks, if an effect or computed is still subscribed
  },
  show: (clicks) => `${clicks} clicks`,
});
```

```ts nocheck
import { checkProperty, expectAccessible, render } from "@fia/core/testing";
import { button } from "fia";

checkProperty("property: every button label is accessible", {
  runs: 50, // cases to try
  seed: 1, // base seed; FIA_FUZZ_SEED overrides it to replay a failure
  generate: (r) => r.pick(["Save", "Send", "Delete", "Close"]),
  check: (label) => {
    const view = render(() => button(label, () => {}));
    expectAccessible(view);
    view.dispose();
  },
  show: (label) => JSON.stringify(label),
});
```

Exported from `fia/testing` · [Source](https://github.com/o-sofos/fia/blob/main/src/testing/fuzz.ts#L282)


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
import { render, expectAccessible } from "@fia/core/testing";
import { button, main } from "fia";

const view = render(() => main(() => button("Save", () => {})));
expectAccessible(view); // WCAG 2.2 AA
view.dispose();
```

```ts nocheck
import { render, expectAccessible } from "@fia/core/testing";
import { button } from "fia";

const view = render(() => button("Save", () => {}));
expectAccessible(view, { level: "AAA" }); // stricter contrast
view.dispose();
```

```ts nocheck
import { expectAccessible } from "@fia/core/testing";

expectAccessible(document); // also checks the page: <html lang>, <title>, landmarks
```

Exported from `fia/testing` · [Source](https://github.com/o-sofos/fia/blob/main/src/testing/a11y.ts#L46)


### `expectNoLeaks` {#expectNoLeaks}

```ts nocheck
function expectNoLeaks(fn: () => Promise<void>): Promise<void>;
function expectNoLeaks(fn: () => void): void;
```

Run `fn` with leak tracking, then assert nothing leaked. `fn` must tear
down what it created (e.g. call `view.dispose()`). An async `fn` is
awaited before the check: `await expectNoLeaks(async () => { ... })`.

```ts nocheck
import { expectNoLeaks, render, fire, nextFrame } from "@fia/core/testing";
import { $, Mut, button } from "fia";

await expectNoLeaks(async () => {
  const count = $(Mut(0));
  const view = render(() => button($(() => `Clicked ${count.value}`), () => count.value++));
  fire.click(view.get("button"));
  await nextFrame();
  view.dispose(); // expectNoLeaks checks after the awaited function has torn down
});
```

```ts nocheck
import { expectNoLeaks, render, fire } from "@fia/core/testing";
import { $, Mut, button } from "fia";

expectNoLeaks(() => {
  const count = $(Mut(0));
  const view = render(() => button($(() => `Clicked ${count.value}`), () => count.value++));
  fire.click(view.get("button"));
  view.dispose();
});
```

Exported from `fia/testing` · [Source](https://github.com/o-sofos/fia/blob/main/src/testing/leaks.ts#L160)


### `fire` {#fire}

```ts nocheck
function fire(target: Target, type: string, init: EventInit = {}): Event;
```

Dispatch an arbitrary bubbling event.

```ts nocheck
import { render, fire } from "@fia/core/testing";

const view = render(() => dialog({ open: true, ariaLabel: "Saved" }, () => p("Saved")));
fire(view.get("dialog"), "close"); // any event type
view.dispose();
```

```ts nocheck
import { render, fire } from "@fia/core/testing";
import { $, Mut, button } from "fia";

const count = $(Mut(0));
const view = render(() => button($(() => `Clicked ${count.value}`), () => count.value++));
fire.click(view.get("button")); // or a typed helper
// view.text() is now "Clicked 1"
view.dispose();
```

```ts nocheck
import { render, fire } from "@fia/core/testing";
import { $, Mut, input, label } from "fia";

const name = $(Mut(""));
const view = render(() => {
  label("Your name", { htmlFor: "name" });
  input({ id: "name", type: "text", oninput: (e) => (name.value = e.currentTarget.value) });
});
fire.input(view.get("input"), "Ada"); // sets the value, then fires input
fire.keydown(view.get("input"), "Enter");
view.dispose();
```

Exported from `fia/testing` · [Source](https://github.com/o-sofos/fia/blob/main/src/testing/fire.ts#L58)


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
import { render, nextFrame } from "@fia/core/testing";
import { div } from "fia";

const view = render(() => div((el, onMount) => onMount(() => el.focus())));
await nextFrame(); // onMount callbacks have run
view.dispose();
```

```ts nocheck
import { render, nextFrame } from "@fia/core/testing";
import { p } from "fia";

const view = render(() => p("Hello"));
await nextFrame(); // the first frame has been painted
view.dispose();
```

Exported from `fia/testing` · [Source](https://github.com/o-sofos/fia/blob/main/src/testing/render.ts#L122)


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

Exported from `fia/testing` · [Source](https://github.com/o-sofos/fia/blob/main/src/testing/fuzz.ts#L193)


### `render` {#render}

```ts nocheck
function render(ui: () => unknown, options: { container?: HTMLElement } = {}): RenderResult;
```

Render `ui` into a fresh container attached to `document.body`, under its
own scope. `dispose()` tears down every effect, binding and control-flow
block the UI created, and removes the container.

```ts nocheck
import { render, fire } from "@fia/core/testing";
import { $, Mut, button } from "fia";

const count = $(Mut(0));
const view = render(() => button($(() => `Clicked ${count.value}`), () => count.value++));
fire.click(view.get("button"));
const text = view.text(); // "Clicked 1"
view.dispose();
```

```ts nocheck
import { render } from "@fia/core/testing";
import { p } from "fia";

const host = document.createElement("section");
const view = render(() => p("Mounted"), { container: host }); // into your own element
view.dispose(); // removes the UI from host, but not host itself
```

Exported from `fia/testing` · [Source](https://github.com/o-sofos/fia/blob/main/src/testing/render.ts#L65)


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
import { resetDom } from "@fia/core/testing";

// In your runner's beforeEach hook, when it has no Fia preload:
resetDom();
```

```ts nocheck
import { render, resetDom } from "@fia/core/testing";

const view = render(() => button("Save", () => {}));
view.dispose();
resetDom(); // empties <body> and <head> and clears the attributes on <html>
```

Exported from `fia/testing` · [Source](https://github.com/o-sofos/fia/blob/main/src/testing/runtime.ts#L35)


### `rng` {#rng}

```ts nocheck
function rng(seed: number): Rng;
```

mulberry32 — fast, decent distribution, 32-bit state.

```ts nocheck
import { rng } from "@fia/core/testing";

const r = rng(42);
const size = r.int(10);
const order = r.shuffle([1, 2, 3]);
```

```ts nocheck
import { rng } from "@fia/core/testing";

const r = rng(7);
const event = r.weighted([[3, "click"], [1, "keydown"]]); // "click" about three times in four
const enabled = r.bool(0.9);
const pick = r.pick(["Ada", "Grace", "Linus"]);
```

Exported from `fia/testing` · [Source](https://github.com/o-sofos/fia/blob/main/src/testing/fuzz.ts#L61)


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
import { checkProperty, expectAccessible, render, shrinkArray } from "@fia/core/testing";
import { button, div } from "fia";

checkProperty("property: a view of any number of buttons is accessible", {
  generate: (r) => Array.from({ length: r.int(30) }, (_, i) => `Item ${i + 1}`),
  check: (labels) => {
    const view = render(() => div(() => {
      for (const label of labels) button(label, () => {});
    }));
    expectAccessible(view); // throws with every violation, if any
    view.dispose();
  },
  shrink: shrinkArray, // tries shorter lists first
});
```

```ts nocheck
import { shrinkArray, shrinkInt } from "@fia/core/testing";

[...shrinkArray([3, 1, 2])]; // [1, 2], [3, 2], [3, 1]: each list with one element removed
[...shrinkArray([40, 7], (n) => shrinkInt(n))]; // also shrinks each element
```

Exported from `fia/testing` · [Source](https://github.com/o-sofos/fia/blob/main/src/testing/fuzz.ts#L142)


### `shrinkInt` {#shrinkInt}

```ts nocheck
function* shrinkInt(n: number, toward = 0): Generator<number>;
```

Candidate smaller integers, closest-to-zero first.

```ts nocheck
import { shrinkInt } from "@fia/core/testing";

[...shrinkInt(40)]; // 0, 20, 30, 35, 38, 39
```

```ts nocheck
import { shrinkInt } from "@fia/core/testing";

[...shrinkInt(9, 5)]; // toward 5 instead of 0: 5, 7, 8
```

Exported from `fia/testing` · [Source](https://github.com/o-sofos/fia/blob/main/src/testing/fuzz.ts#L178)


### `trackLeaks` {#trackLeaks}

```ts nocheck
function trackLeaks(options: { stacks?: boolean } = {}): LeakTracker;
```

Start recording reactive nodes. Trackers nest: an inner tracker forwards to
the outer one, so both see the nodes created while it's active.

```ts nocheck
import { trackLeaks, render } from "@fia/core/testing";
import { button } from "fia";

const tracker = trackLeaks();
const view = render(() => button("Save", () => {}));
view.dispose();
tracker.expectNone(); // throws, with creation stacks, if anything leaked
```

```ts nocheck
import { trackLeaks, render } from "@fia/core/testing";
import { $, Mut, p } from "fia";

const count = $(Mut(0)); // long-lived state is created before tracking starts
const leaks = trackLeaks({ stacks: false }); // no creation stacks: faster
const view = render(() => p($(() => `Count: ${count.value}`)));
view.dispose();
console.log(`${leaks.created} nodes recorded, ${leaks.leaked().length} still subscribed`);
leaks.stop();
```

Exported from `fia/testing` · [Source](https://github.com/o-sofos/fia/blob/main/src/testing/leaks.ts#L86)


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
import { enableDiagnostics } from "@fia/core/dev";

const stopDiagnostics = enableDiagnostics(); // warnings go to console.warn
// ... later, to turn them off again:
stopDiagnostics();
```

```ts nocheck
import { enableDiagnostics } from "@fia/core/dev";

enableDiagnostics({
  a11y: { level: "AAA" }, // stricter accessibility checks
  onWarning: (diagnostic) => console.warn(diagnostic.code, diagnostic.subject),
});
```

Exported from `fia/dev` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/dev/dev.ts#L122)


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
import { mount, button } from "fia";

const inspector = startInspector({ global: "__fia" });
mount(() => button("Save", () => {}), document.body);

// later, e.g. from the browser console or an agent's page.evaluate():
const { nodes, owners } = inspector.snapshot();
const unowned = nodes.filter((n) => n.subscribed && n.owner === null);
console.log(JSON.stringify(owners, null, 2));
```

```ts nocheck
import { startInspector } from "@fia/core/devtools";

const inspector = startInspector({ stacks: false }); // no creation stacks: lighter
const { nodes } = inspector.snapshot();
console.log(`${nodes.length} reactive nodes, ${nodes.filter((n) => n.subscribed).length} still listening`);
inspector.stop(); // releases every node it held
```

Exported from `fia/devtools` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/devtools/devtools.ts#L147)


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


### `Aborted` {#Aborted}

```ts nocheck
interface Aborted {
  /** Tells the failures apart. */
  readonly kind: "aborted";
  /** What `abort(reason)` was called with; a `DOMException` when it was nothing. */
  readonly reason: unknown;
}
```

The request's `signal` was aborted.

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/fetch.ts#L130)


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

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/elements.ts#L328)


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

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L2043)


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

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/attributes/html-attributes.ts#L784)


### `CheckClassName` {#CheckClassName}

```ts nocheck
interface CheckClassName {
  /** The class. */
  readonly name: string;
  /** Whether the element has it when the code gets there: every time, some of the time, or not. */
  readonly has: "yes" | "maybe" | "no";
}
```

A class to suggest in a `classList` call; see {@link classNamesAt}.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L923)


### `CheckClassNames` {#CheckClassNames}

```ts nocheck
interface CheckClassNames {
  /** 1-based line of the text. */
  readonly line: number;
  /** 1-based column where it starts. */
  readonly column: number;
  /** 1-based line where it ends. */
  readonly endLine: number;
  /** 1-based column just past its end. */
  readonly endColumn: number;
  /** The classes, by name. */
  readonly names: readonly CheckClassName[];
}
```

What {@link classNamesAt} suggests, and the text it replaces: what is between the quotes.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L931)


### `CheckCode` {#CheckCode}

```ts nocheck
type CheckCode =
  | "W101" | "W102" | "W103" | "W104" | "W106" | "W109" | "W110" | "W111" | "W112" | "W113" | "W114" | "W115" | "W116" | "W117" | "W118" | "W119" | "W120" | "W121" | "W122" | "W123" | "W124" | "W125" | "W126" | "W127" | "W128" | "W129"
  | "W201" | "W202" | "W203" | "W204" | "W205" | "W206" | "W207" | "W208" | "W209"
  | "W210" | "W211" | "W213" | "W214" | "W215" | "W216" | "W217" | "W218" | "W219"
  | "W220" | "W221" | "W222" | "W223" | "W224" | "W225" | "W226" | "W227" | "W228" | "W229"
  | "W230" | "W231" | "W232" | "W233" | "W234" | "W235" | "W236" | "W237" | "W238" | "W239"
  | "W240" | "W241" | "W242" | "W243" | "W244" | "W245" | "W246" | "W247" | "W248" | "W249"
  | "W250" | "W251" | "W252" | "W253" | "W254" | "W255" | "W256" | "W257" | "W258" | "W259"
  | "W260" | "W261" | "W262" | "W263" | "W264" | "W265" | "W266" | "W267" | "W268" | "W269"
  | "W270" | "W271" | "W272" | "W273" | "W274" | "W275" | "W276" | "W277" | "W278" | "W279"
  | "W280" | "W281" | "W282" | "W283" | "W284" | "W285" | "W286" | "W287" | "W288" | "W289"
  | "P301" | "P302";
```

The code of a mistake `fia-analyzer` finds; see the errors page.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/codes.ts#L8)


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


### `CheckerApi` {#CheckerApi}

```ts nocheck
type CheckerApi = new (options: { cwd: string }) => TsApi & {
  /** End the compiler's process. */
  close(): Promise<void>;
};
```

The `API` class of TypeScript 7.0 (`typescript/unstable/async`) or 7.1 (`typescript/async`), as {@link run} uses it.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/command.ts#L20)


### `CheckerFiles` {#CheckerFiles}

```ts nocheck
interface CheckerFiles {
  /** Read a text file; it rejects when there is none. */
  readFile(path: string, encoding: "utf8"): Promise<string>;
  /** Write a text file. */
  writeFile(path: string, text: string): Promise<void>;
}
```

The two functions of `node:fs/promises` that {@link run} uses.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/command.ts#L26)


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
   * and `try`/`catch` statements (W111), the DOM's own lookups (W125) and
   * `fetch()` (W126).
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

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L764)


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

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L858)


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

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L359)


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
  /** Which of those files to leave out: `(file) => file.includes("/legacy/")`. */
  readonly exclude?: (fileName: string) => boolean;
  /**
   * Reads a text file by its absolute path, for the CSS files the project
   * imports or links to and the `index.html` its app is mounted into:
   * `(file) => readFile(file, "utf8")`. It rejects for a file that isn't
   * there. With it, the check also reads the component summary of each
   * package the project uses (`fia-analyzer.components.json`, see
   * {@link summarizeComponents}) and follows calls to its components like
   * calls to your own. Without it, the check knows only the CSS in `style`
   * and `style()`, no HTML file and nothing of what a package's components
   * render, and leaves out what those could change.
   */
  readonly readFile?: (fileName: string) => Promise<string>;
  /**
   * Enforce strict error-first style by reporting `throw` statements (W110)
   * and `try`/`catch` statements (W111) in app code. A `throw` the types
   * prove unreachable (`default: throw new Error(String(x))` with every case
   * handled) and `try`/`finally` without `catch` are fine. Default `true`; set
   * to `false` to opt out. `W109` (discarded `Result`) is always on. It also
   * reports the DOM's own lookups, such as `querySelector()`, which give `null`
   * for a missing element where `query()` gives a `Result` (W125), and
   * `fetch()`, where `fetchJson()` and `fetchOk()` give one (W126).
   */
  readonly strictErrors?: boolean;
  /**
  // … see source
}
```

What {@link check} needs: the TypeScript API, its `SyntaxKind` enum, and the project to read.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L232)


### `CheckPackage` {#CheckPackage}

```ts nocheck
interface CheckPackage {
  /** Its name, as it is installed: `@acme/ui`. */
  readonly name: string;
  /** What the project's files use from it that the check could follow, sorted. */
  readonly components: readonly string[];
  /** Why its summary wasn't used, if it wasn't: `is for version 1.3.0, and 1.4.0 is installed`. */
  readonly problem?: string;
}
```

A package with a component summary that {@link checkProject} came across.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/packages.ts#L19)


### `CheckProblem` {#CheckProblem}

```ts nocheck
interface CheckProblem {
  /**
   * The mistake's code; see the errors page. A `W1xx` code is a correctness
   * mistake (W101–W106 are also reported by `fia/dev` at run time; W109–W111
   * enforce error-first `Result` handling); a `P3xx` code is a performance
   * mistake, reported only here.
   */
  readonly code: CheckCode;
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

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L296)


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

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L329)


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
  /** The packages whose component summary it used, or found and couldn't use. */
  readonly packages?: readonly CheckPackage[];
}
```

What {@link checkProject} found, and how much of the project it saw.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L345)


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

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L380)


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

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/elements.ts#L308)


### `ChildrenCallback` {#ChildrenCallback}

```ts nocheck
type ChildrenCallback<E> = ((el: E, onMount: OnMountCallback) => void) & NotASignal;
```

Callback for creating child elements within a parent.
Receives the parent element reference and an onMount helper.
A signal isn't one, though it can be called: pass it as the text, which goes first.

```ts nocheck
div((el, onMount) => {
  p({ textContent: "Child element" });
  onMount(() => console.log("Mounted!"));
});
```

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/elements.ts#L302)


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


### `ComponentSummary` {#ComponentSummary}

```ts nocheck
interface ComponentSummary {
  /** The text of `fia-analyzer.components.json`. */
  readonly text: string;
  /** The functions and values it describes, by the name they are exported with, sorted. */
  readonly components: readonly string[];
}
```

What {@link summarizeComponents} made.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L685)


### `Context` {#Context}

```ts nocheck
// exported as Context
interface ExecutionContext {
  appendChild(node: Node): Node;
}
```

Interface for any object that can act as a parent context.
Usually an HTMLElement, but can be a proxy for reactive blocks.

Exported from `fia`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/context/context.ts#L17)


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

Exported from `fia`, `fia/signals` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L319)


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

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/elements.ts#L93)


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

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/elements.ts#L416)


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

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/attributes/html-attributes.ts#L700)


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

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/result.ts#L47)


### `ErrorData` {#ErrorData}

```ts nocheck
type ErrorData = { readonly [Status in HttpErrorStatus]?: unknown };
```

The type of what an API sends with a status, by status: `{ 422: InvalidFields }`.

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/fetch.ts#L111)


### `ErrorShapes` {#ErrorShapes}

```ts nocheck
type ErrorShapes<Errors> =
  & { readonly [Status in keyof Errors]-?: Status extends HttpErrorStatus | `${HttpErrorStatus}` ? Shape<Errors[Status]> : never }
  & ([keyof Errors] extends [never] ? { readonly [status: string]: never } : unknown);
```

The {@link Shape} of each status in `Errors`. Any other key is an error, and
so is one that may be missing: its failure would have `data` or not.

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/fetch.ts#L117)


### `FetchError` {#FetchError}

```ts nocheck
type FetchError<Errors = {}, Signal = AbortSignal> = FetchOkError<Errors, Signal> | NotJson | WrongShape;
```

Every way {@link fetchJson} can fail, told apart by `kind`. On its own it is
the type for a function that takes any of them.

```ts nocheck
import type { FetchError } from "fia/result";

function explain(error: FetchError): string {
  switch (error.kind) {
    case "status": return error.status === 404 ? "There is no such page" : `The server said ${error.code}`;
    case "network": return "Check your connection";
    case "timeout": return "That took too long";
    case "aborted": return "Stopped";
    case "invalid-request": case "not-json": case "wrong-shape": return "Something is wrong on our side";
  }
}
```

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/fetch.ts#L253)


### `FetchJsonOptions` {#FetchJsonOptions}

```ts nocheck
type FetchJsonOptions<Errors extends ErrorData = {}, Signal extends AbortSignal | null | undefined = AbortSignal | null | undefined> =
  & FetchOptions<Errors, Signal>
  & { readonly mode?: "cors" | "same-origin"; readonly redirect?: "follow" | "error" };
```

What {@link fetchJson} takes: {@link FetchOptions} without the two that give
an answer nobody can read, `mode: "no-cors"` and `redirect: "manual"`.

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/fetch.ts#L43)


### `FetchOkError` {#FetchOkError}

```ts nocheck
type FetchOkError<Errors = {}, Signal = AbortSignal> =
  | InvalidRequest
  | SignalFailures<Signal>
  | NetworkFailure
  | StatusFailures<Errors>
  | ([keyof Errors] extends [never] ? never : NotJson | WrongShape);
```

Every way {@link fetchOk} can fail, told apart by `kind`. `Errors` are the
bodies declared in its `errors`, and `Signal` the type of its `signal`.

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/fetch.ts#L227)


### `FetchOptions` {#FetchOptions}

```ts nocheck
type FetchOptions<Errors extends ErrorData = {}, Signal extends AbortSignal | null | undefined = AbortSignal | null | undefined> =
  & Omit<RequestInit, "method" | "body" | "signal">
  & MethodAndBody
  & {
    /** Aborts the request: `resource` passes one to its fetcher. For a time limit, `AbortSignal.timeout(5000)`. */
    readonly signal?: Signal;
    /** What this API sends with a status, by status: that failure then has it as `data`, checked. */
    readonly errors?: ErrorShapes<Errors>;
  };
```

What {@link fetchOk} takes: `fetch()`'s options with a `method` that exists,
no body on a `GET`, and in `errors` the {@link Shape} of what this API sends
with a status, such as `{ 422: isInvalidFields }`.

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/fetch.ts#L29)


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

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/attributes/html-attributes.ts#L845)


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


### `HttpErrorStatus` {#HttpErrorStatus}

```ts nocheck
type HttpErrorStatus =
  | 400 | 401 | 402 | 403 | 404 | 405 | 406 | 407 | 408 | 409 | 410 | 411 | 412 | 413 | 414 | 415 | 416 | 417
  | 421 | 422 | 423 | 424 | 425 | 426 | 428 | 429 | 431 | 451
  | 500 | 501 | 502 | 503 | 504 | 505 | 506 | 507 | 508 | 510 | 511;
```

The status codes a request can fail with: every 4xx and 5xx code in IANA's
registry. One that isn't here, such as `440`, doesn't compile.

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/fetch.ts#L102)


### `HttpMethod` {#HttpMethod}

```ts nocheck
type HttpMethod = "GET" | "HEAD" | "POST" | "PUT" | "PATCH" | "DELETE" | "OPTIONS" | "QUERY";
```

The HTTP methods a page can send, in the capitals servers expect. `fetch()`
itself takes any string, and sends `"patch"` as a method no server knows.

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/fetch.ts#L16)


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

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/attributes/html-attributes.ts#L842)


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
  (text: TextContent, onclick: Handler<E<K>, PointerEvent>): E<K>;

  /** Create element with text content and props */
  <const P extends LooseElementProps<K>>(
    text: TextContent,
    props: P & ContextualValidateProps<P, DeclaredProps<K>, K>,
  ): SmartElement<K, P>;

  /** Create element with text content, props and click handler shorthand */
  <const P extends LooseElementProps<K>>(
    text: TextContent,
    props: P & ContextualValidateProps<P, DeclaredProps<K>, K>,
    onclick: Handler<E<K>, PointerEvent>,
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


### `InvalidRequest` {#InvalidRequest}

```ts nocheck
interface InvalidRequest {
  /** Tells the failures apart. */
  readonly kind: "invalid-request";
  /** What the browser threw. */
  readonly cause: unknown;
}
```

The request can't be sent as written: a URL that isn't one, or a header with a line break in it.

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/fetch.ts#L122)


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

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/attributes/html-attributes.ts#L839)


### `MaybeSignal` {#MaybeSignal}

```ts nocheck
type MaybeSignal<T> = T | Signal<T>;
```

A value that can be either a static value `T` or a `Signal<T>`.
Used for reactive properties and content.

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L2037)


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

Exported from `fia`, `fia/signals`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L1305)


### `NetworkFailure` {#NetworkFailure}

```ts nocheck
interface NetworkFailure {
  /** Tells the failures apart. */
  readonly kind: "network";
  /** What the browser threw, for a log. */
  readonly cause: unknown;
}
```

No answer, or one that broke off: no connection, an unknown host, a bad
certificate, or a request CORS, a content security policy or an ad blocker
stopped. Browsers don't tell a page which, so neither can Fia.

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/fetch.ts#L148)


### `NotJson` {#NotJson}

```ts nocheck
interface NotJson {
  /** Tells the failures apart. */
  readonly kind: "not-json";
  /** The answer's status code. */
  readonly code: number;
  /** The answer's `Content-Type`. */
  readonly contentType: string | null;
  /** The text that isn't JSON. */
  readonly text: string;
}
```

The answer should be JSON and isn't: often an HTML page from a proxy or a login.

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/fetch.ts#L176)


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

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/result.ts#L35)


### `OkResponse` {#OkResponse}

```ts nocheck
interface OkResponse extends Response {
  /** The body as JSON, of whatever shape it has. */
  json(): Promise<unknown>;
  /** A copy, for reading the body twice. */
  clone(): OkResponse;
}
```

A `Response` with a good status. Its `json()` is `unknown`, not `any`: {@link fetchJson} checks it for you.

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/fetch.ts#L256)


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

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/elements.ts#L287)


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

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/elements.ts#L242)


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

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/result.ts#L65)


### `RetryFailure` {#RetryFailure}

```ts nocheck
interface RetryFailure<Status extends 429 | 503 = 429 | 503> extends StatusFailure<Status> {
  /** Milliseconds to wait, from `Retry-After`. Another origin has to expose that header. */
  readonly retryAfter: number | undefined;
}
```

A {@link StatusFailure} that may say when to try again.

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/fetch.ts#L170)


### `RunOptions` {#RunOptions}

```ts nocheck
interface RunOptions {
  /** `API` from `typescript/unstable/async` (7.0) or `typescript/async` (7.1). */
  readonly API: CheckerApi;
  /** `SyntaxKind` from `typescript/unstable/ast` (7.0) or `typescript/ast` (7.1). */
  readonly SyntaxKind: TsSyntaxKind;
  /** `node:fs/promises`. */
  readonly fs: CheckerFiles;
  /** The folder to run in, `process.cwd()`: paths in the arguments and the output are relative to it. */
  readonly cwd: string;
  /** The arguments after the script: `["--fix"]`, `["--format", "sarif", "--output", "fia.sarif"]`. */
  readonly argv: readonly string[];
  /** Where to print the summary, and a report in another format. Default `console.log`. */
  readonly log?: (line: string) => void;
  /** Where to print problems, and what kept the check from running. Default `console.error`. */
  readonly error?: (line: string) => void;
}
```

What {@link run} needs: the TypeScript compiler, the file system, and the command's arguments.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/command.ts#L34)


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

Exported from `fia`, `fia/signals` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L1333)


### `Shape` {#Shape}

```ts nocheck
type Shape<T> = ((value: unknown) => value is T) | StandardShape<T>;
```

What tells whether data from outside is a `T`: a type predicate, or a schema
from Zod, Valibot, ArkType or any other library that follows Standard Schema.

```ts nocheck
import type { Shape } from "fia/result";

interface User { readonly name: string }
const isUser: Shape<User> = (value: unknown): value is User =>
  typeof value === "object" && value !== null && "name" in value && typeof value.name === "string";
```

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/fetch.ts#L87)


### `ShapeIssue` {#ShapeIssue}

```ts nocheck
interface ShapeIssue {
  /** What is wrong. */
  readonly message: string;
  /** The keys that lead to it, empty for the value itself. */
  readonly path: readonly PropertyKey[];
}
```

One thing wrong with a value, and where in it: `["address", "city"]`.

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/fetch.ts#L52)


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

Exported from `fia`, `fia/signals`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L958)


### `SmartSVGElement` {#SmartSVGElement}

```ts nocheck
type SmartSVGElement<K extends keyof SVGElementPropsMap, P> = Omit<SVGWithClasses<SVGElementOf<K>, P>, AttributeMethods> &
    TypedAttributes<SVGAttributesOf<P> & ClassText<P>> &
    (P extends { id: infer I } ? { id: I extends Signal<infer U> ? (U extends string ? U : "") : I } : unknown);
```

An SVG element's DOM type, with the `id`, the classes and the attributes it was created with.

Exported from `fia/svg` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/svg/svg.ts#L962)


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


### `StandardShape` {#StandardShape}

```ts nocheck
interface StandardShape<T> {
  /** The schema's validator, under the name the standard gives it. */
  readonly "~standard": {
    readonly validate: (value: unknown) => StandardResult<T> | Promise<StandardResult<T>>;
  };
}
```

The part of the [Standard Schema](https://standardschema.dev) interface Fia
uses. Zod, Valibot and ArkType schemas have it, so they work as they are.

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/fetch.ts#L63)


### `StatusFailure` {#StatusFailure}

```ts nocheck
interface StatusFailure<Status extends HttpErrorStatus | "other" = HttpErrorStatus | "other"> {
  /** Tells the failures apart. */
  readonly kind: "status";
  /** The status code, or `"other"` for one that isn't a registered error, such as Cloudflare's 520 or a 304. */
  readonly status: Status;
  /** The status code as a number, whatever it is: match ranges on it, `"[500..600)"`. */
  readonly code: number;
  /** The answer's headers. */
  readonly headers: Headers;
  /** The answer's text; empty if it broke off. */
  readonly body: string;
}
```

The server answered with an error status.

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/fetch.ts#L156)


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


### `SummarizeOptions` {#SummarizeOptions}

```ts nocheck
interface SummarizeOptions extends Pick<CheckOptions, "api" | "SyntaxKind" | "project"> {
  /** The package's folder, an absolute path: the summary goes there, next to its `package.json`. */
  readonly root: string;
  /** The TypeScript file of each entry point, by an absolute path: `{ ".": "/ui/src/index.ts", "./icons": "/ui/src/icons.ts" }`. */
  readonly entries: Readonly<Record<string, string>>;
  /** The version in the package's `package.json` or `jsr.json`; both, when they differ. An app that has another one installed doesn't use the summary. */
  readonly versions: readonly string[];
}
```

What {@link summarizeComponents} needs: the compiler, the package's project, and what the package exports.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L675)


### `SVGAnimationEventHandlers` {#SVGAnimationEventHandlers}

```ts nocheck
interface SVGAnimationEventHandlers<E extends Element = SVGElement> {
    onbegin?: Handler<E, Event>;
    onend?: Handler<E, Event>;
    onrepeat?: Handler<E, Event>;
}
```

SMIL timing events on animate/animateMotion/animateTransform/set

Exported from `fia/svg` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/svg/svg.ts#L245)


### `SVGElementFactory` {#SVGElementFactory}

```ts nocheck
interface SVGElementFactory<K extends keyof SVGElementPropsMap> {
    <const P extends SVGProps<K>>(props: P & CheckSVGProps<K, P>, children: (() => void) & NotASignal): SmartSVGElement<K, P>;
    (children: (() => void) & NotASignal): SVGElementOf<K>;
    <const P extends SVGProps<K>>(props: P & CheckSVGProps<K, P>): SmartSVGElement<K, P>;
    (): SVGElementOf<K>;
}
```

An SVG container element factory (`svg`, `g`, `defs`, …): call it with
props, a children callback, both, or nothing. Creates the element in the
SVG namespace and appends it to the current parent.

Exported from `fia/svg` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/svg/svg.ts#L971)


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
    <const P extends SVGProps<K>>(props: P & CheckSVGProps<K, P>, children: (() => void) & NotASignal): SmartSVGElement<K, P>;
    <const P extends SVGProps<K>>(props: P & CheckSVGProps<K, P>): SmartSVGElement<K, P>;
    (text: string | number | Signal<unknown>): SVGElementOf<K>;
    (): SVGElementOf<K>;
}
```

An SVG element factory for elements that hold text (`text`, `tspan`,
`title`, …): pass the text (or a signal of it) with or without props.

Exported from `fia/svg` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/svg/svg.ts#L988)


### `SVGVoidElementFactory` {#SVGVoidElementFactory}

```ts nocheck
interface SVGVoidElementFactory<K extends keyof SVGElementPropsMap> {
    (): SVGElementOf<K>;
    <const P extends SVGProps<K>>(props: P & CheckSVGProps<K, P>): SmartSVGElement<K, P>;
}
```

An SVG element factory that takes props only (`circle`, `rect`, `path`, …).

Exported from `fia/svg` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/svg/svg.ts#L979)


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
Supports static strings, numbers, or signals of them. For a signal of
something else, derive what people read: `$(() => (on.value ? "On" : "Off"))`.

Exported from `fia`, `fia/elements` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/elements/elements.ts#L249)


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


### `TimedOut` {#TimedOut}

```ts nocheck
interface TimedOut {
  /** Tells the failures apart. */
  readonly kind: "timeout";
}
```

The request's `signal` came from `AbortSignal.timeout()`, and the time ran out.

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/fetch.ts#L138)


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

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L200)


### `TsApi70` {#TsApi70}

```ts nocheck
interface TsApi70 {
  /** Open a project; check() opens the one you name. */
  updateSnapshot(params: { openProject: string }): Promise<TsSnapshot>;
}
```

An instance of `API` from TypeScript 7.0's `typescript/unstable/async`.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L188)


### `TsApi71` {#TsApi71}

```ts nocheck
interface TsApi71 {
  /** Open projects; check() opens the one you name. */
  createSnapshot(params: { openProjects: readonly string[] }): Promise<TsSnapshot>;
}
```

An instance of `API` from TypeScript 7.1's `typescript/async`.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L194)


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
  /** The property of a type with this name, its own or inherited. */
  getPropertyOfType(type: TsType, name: string): Promise<TsSymbol | undefined>;
  /** Follow all aliases to the original target symbol. */
  getAliasedSymbol(symbol: TsSymbol): Promise<TsSymbol>;
  /** What a module exports, `export *` included. */
  getExportsOfModule(symbol: TsSymbol): Promise<readonly TsSymbol[]>;
  /** Whether the symbol is the checker's unknown sentinel (e.g. an unresolved alias). */
  isUnknownSymbol(symbol: TsSymbol): Promise<boolean>;
}
```

The type checker of a TypeScript project.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L147)


### `TsIntersectionType` {#TsIntersectionType}

```ts nocheck
interface TsIntersectionType extends TsType {
  /** The types it combines. */
  getTypes(): Promise<readonly TsType[]>;
}
```

An intersection type from the TypeScript compiler API.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L141)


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

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L67)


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

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L167)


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

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L180)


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

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L83)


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

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L95)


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
    | "PlusPlusToken" | "MinusMinusToken" | "AsteriskToken" | "DefaultClause" | "DeleteExpression" | "ElementAccessExpression" | "StringLiteral"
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

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L203)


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

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L105)


### `TsUnionType` {#TsUnionType}

```ts nocheck
interface TsUnionType extends TsType {
  /** The constituent members of the union. */
  getTypes(): Promise<readonly TsType[]>;
}
```

A union type from the TypeScript compiler API.

Exported from `fia/analyzer`, `fia/check` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/analyzer/analyzer.ts#L135)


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
  /** Only in the types: what a read-only `Signal` lacks, so it can't be passed as a writable one. */
  readonly [WRITABLE]: true;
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

Exported from `fia`, `fia/signals`, `fia/elements`, `fia/control` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/reactivity/reactivity.ts#L992)


### `WrongShape` {#WrongShape}

```ts nocheck
interface WrongShape {
  /** Tells the failures apart. */
  readonly kind: "wrong-shape";
  /** The answer's status code. */
  readonly code: number;
  /** What is wrong with it. */
  readonly issues: readonly ShapeIssue[];
  /** The JSON as it came. */
  readonly value: unknown;
}
```

The answer is JSON, and not of the {@link Shape} it should have.

Exported from `fia`, `fia/result` · [Source](https://github.com/o-sofos/fia/blob/main/src/core/result/fetch.ts#L188)


### SVG attribute types {#svg-attribute-types}

Props accepted by each SVG element factory, exported from `fia/svg`:

`SVGAAttributes` `SVGAnimateAttributes` `SVGAnimateMotionAttributes` `SVGAnimateTransformAttributes` `SVGCircleAttributes` `SVGClipPathAttributes` `SVGConditionalProcessingAttributes` `SVGCoreAttributes` `SVGDefsAttributes` `SVGEllipseAttributes` `SVGFeBlendAttributes` `SVGFeColorMatrixAttributes` `SVGFeCompositeAttributes` `SVGFeDropShadowAttributes` `SVGFeGaussianBlurAttributes` `SVGFeOffsetAttributes` `SVGFilterAttributes` `SVGFilterPrimitiveAttributes` `SVGForeignObjectAttributes` `SVGGAttributes` `SVGImageAttributes` `SVGLinearGradientAttributes` `SVGLineAttributes` `SVGMarkerAttributes` `SVGMaskAttributes` `SVGPathAttributes` `SVGPatternAttributes` `SVGPolygonAttributes` `SVGPolylineAttributes` `SVGPresentationAttributes` `SVGRadialGradientAttributes` `SVGRectAttributes` `SVGSetAttributes` `SVGStopAttributes` `SVGSvgAttributes` `SVGSymbolAttributes` `SVGTextAttributes` `SVGTextPathAttributes` `SVGTspanAttributes` `SVGUseAttributes` `SVGViewAttributes`

## HTML elements {#html-elements}

One factory per HTML tag, all with the call shapes described in [Elements](guide/elements.md). Exported from `fia` and `fia/elements`.

`a` `abbr` `address` `area` `article` `aside` `audio` `b` `base` `bdi` `bdo` `blockquote` `body` `br` `button` `canvas` `caption` `cite` `code` `col` `colgroup` `data` `datalist` `dd` `del` `details` `dfn` `dialog` `div` `dl` `dt` `em` `embed` `fieldset` `figcaption` `figure` `footer` `form` `h1` `h2` `h3` `h4` `h5` `h6` `head` `header` `hgroup` `hr` `html` `i` `iframe` `img` `input` `ins` `kbd` `label` `legend` `li` `link` `main` `map` `mark` `menu` `meta` `meter` `nav` `noscript` `object` `ol` `optgroup` `option` `output` `p` `picture` `pre` `progress` `q` `rp` `rt` `ruby` `s` `samp` `script` `search` `section` `select` `slot` `small` `source` `span` `strong` `style` `sub` `summary` `sup` `table` `tbody` `td` `template` `textarea` `tfoot` `th` `thead` `time` `title` `tr` `track` `u` `ul` `var_` `video` `wbr`

## SVG elements {#svg-elements}

Exported from `fia/svg` under their tag names. See [SVG](guide/svg.md).

`a` `animate` `animateMotion` `animateTransform` `circle` `clipPath` `defs` `desc` `ellipse` `feBlend` `feColorMatrix` `feComponentTransfer` `feComposite` `feConvolveMatrix` `feDiffuseLighting` `feDisplacementMap` `feDistantLight` `feDropShadow` `feFlood` `feFuncA` `feFuncB` `feFuncG` `feFuncR` `feGaussianBlur` `feImage` `feMerge` `feMergeNode` `feMorphology` `feOffset` `fePointLight` `feSpecularLighting` `feSpotLight` `feTile` `feTurbulence` `foreignObject` `g` `image` `line` `linearGradient` `marker` `metadata` `mpath` `path` `pattern` `polygon` `polyline` `radialGradient` `rect` `stop` `svg` `svgFilter` `svgMask` `svgSet` `svgSwitch` `svgTitle` `symbol` `text` `textPath` `tspan` `use` `view`

The main `fia` entry re-exports common ones with an `svg` prefix, so they don't clash with HTML names:

`svgAnimate` `svgAnimateMotion` `svgAnimateTransform` `svgCircle` `svgClipPath` `svgDefs` `svgDesc` `svgEllipse` `svgFeBlend` `svgFeColorMatrix` `svgFeDropShadow` `svgFeGaussianBlur` `svgFeMerge` `svgFeMergeNode` `svgFeOffset` `svgForeignObject` `svgG` `svgImage` `svgLine` `svgLinearGradient` `svgMarker` `svgMetadata` `svgPath` `svgPattern` `svgPolygon` `svgPolyline` `svgRadialGradient` `svgRect` `svgStop` `svgSymbol` `svgText` `svgTextPath` `svgTspan` `svgUse`
