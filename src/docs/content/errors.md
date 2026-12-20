# Errors and warnings

Every error Fia throws and every warning it logs starts with a code: `[Fia E001]` for errors, `[Fia W001]` for warnings. The message says what went wrong and how to fix it, and ends with a link to the code's entry below.

```text
[Fia E001] Cannot write a read-only signal. Create it with $(Mut(value)) to make it writable, or derive the value with $(() => ...) instead of writing it. See https://o-sofos.github.io/fia/#/errors#e001
```

Most of these are compile errors first: the types reject the same code the runtime does. You see the runtime error when a value crossed the type checker, through `any`, a cast, or data from outside (JSON, `localStorage`).

> [!TIP]
> Coding agents: search this page for the code in an error message. Each entry names the cause and the fix to apply where the state is declared, not where it fails.

## Errors

### E001

**Cannot write a read-only signal.** Signals are read-only unless created with `Mut()`.

```ts
const count = $(0);
// @ts-expect-error
count.value = 1; // ❌ E001

const writable = $(Mut(0));
writable.value = 1; // ✅
```

If the value follows other state, don't write it at all: derive it with `$(() => …)`.

### E002

**Cannot write the read-only store key.** A store's keys are read-only unless you opt in when you create it.

```ts
const user = $({ name: "Ada", age: 36 });
// @ts-expect-error
user.age = 37; // ❌ E002

const editable = $({ name: "Ada", age: 36 }, "age"); // list the writable keys
editable.age = 37; // ✅
```

`$(Mut(obj))` makes every top-level key writable; `Mut()` around one value makes that value's keys writable. Nested objects and arrays under a read-only key are read-only too: `push` on them is E002. Replace them through a writable key instead. See [Stores](guide/stores.md).

### E003

**Cannot delete the read-only store key.** Same cause and fix as [E002](#e002): only writable keys can be deleted.

### E004

**`Match` has no case for a value.** The types make `Match` exhaustive, so this means a value outside the matched type reached it at runtime, typically from JSON or a cast. Add the missing case, or `_` for values you don't list:

```ts
const status = $(Mut<string>("idle")); // from a server: any string
Match(status, {
  idle: () => p("Ready"),
  loading: () => p("Loading…"),
  _: (s) => p($(() => `Unknown status: ${s.value}`)),
});
```

Validate outside data at the boundary, so a bad value is rejected where it enters.

### E005

**`useContext` found no provider.** The context has no default and no enclosing `provide` sets it. Either wrap the subtree:

```ts
type User = { name: string };
const UserContext = createContext<User>("User");

provide(UserContext, { name: "Ada" }, () => {
  p(useContext(UserContext).name);
});
```

or give the context a default, `createContext<User>("User", guest)`. If a provider does enclose the component, the read is happening outside rendering: in an event handler, a timer, a promise callback or a computed. Read the context in the component's body and use the value later.

### E101

**`mount()` found no element for the selector.** The selector matches nothing, usually because the script runs before the element exists. Load the script at the end of `<body>`, with `type="module"` (deferred), or mount on `DOMContentLoaded`.

### E102

**`mount()` needs an HTMLElement.** The target is an SVG element, a text node or another non-HTML node. Mount into an HTML element such as a `div`.

### E103

**`Portal` found no element for the selector.** As with [E101](#e101), the selector matches nothing, usually because the element doesn't exist yet. Pass the element itself (`Portal(document.body, …)`), or render the portal after its target exists.

### E104

**`renderToString()` has no DOM to build elements in.** Fia creates real DOM nodes, and server runtimes (Bun, Node, Deno) have no `document`. Pass a window from a DOM implementation, created once when the server starts:

```ts
import { Window } from "happy-dom";
import { p } from "fia";
import { renderToString } from "fia/server";

const window = new Window();
const html = renderToString(() => p("Hello"), { window });
```

## Warnings

### W001

**`Each` got the same key twice.** Keys must be unique within one list. The duplicate is rendered without a key, so it's recreated on every update. Return a unique id from the key function, or remove the duplicates:

```ts
type Row = { id: number; label: string };
const rows = $({ list: [] as Row[] }, "list");

Each(() => rows.list, (row) => li(row.label), (row) => row.id);
```

## Dev diagnostics

Some mistakes type-check and throw nothing, but misbehave: a binding that never updates, an effect that is never disposed. `enableDiagnostics()` from `fia/dev` warns about them while you develop. Load it only in development builds, so production bundles leave it out:

```ts
import { mount, div } from "fia";
import { enableDiagnostics } from "fia/dev";

const isDev = location.hostname === "localhost"; // or your bundler's dev flag
if (isDev) enableDiagnostics();

mount(() => div("App"), "#app");
```

Each code is reported once per call site, with the stack where it happened. Pass `onWarning` to collect the `Diagnostic` objects yourself (for example, to fail a test on any warning), and `untrackedReads: false` in the `DiagnosticsOptions` to turn W104 off. W106 and W107 catch two mistakes a linter would otherwise look for: an effect that writes what it reads, and control flow over static values. The function returns one that turns diagnostics off again. Without `fia/dev`, the library holds one unset hook and none of the warning text.

```ts
import { enableDiagnostics, type Diagnostic } from "fia/dev";

const warnings: Diagnostic[] = [];
const stop = enableDiagnostics({ onWarning: (d) => warnings.push(d) });
// ... render and exercise the app ...
stop();
if (warnings.length > 0) throw new Error(warnings.map((d) => d.message).join("\n"));
```

### W101

**An effect was created outside any owner.** Nothing disposes it, so it keeps running and holds its signals for as long as the page lives. Effects created while a component renders (under `mount()` or `render()`) belong to it. For a deliberately long-lived effect, create it in a `root()` and keep the dispose function:

```ts
const theme = $(Mut("light"));

const stopSync = root((dispose) => {
  $e(() => localStorage.setItem("theme", theme.value));
  return dispose;
});
```

The first stack frame may be inside Fia, when the effect belongs to a binding (an element created outside a component). Look further down for your code.

### W102

**A signal or store was written while a computed ran.** Computeds should be pure: a write from one makes the result depend on when the computed happens to be read. Derive the value instead, or write it from an effect or an event handler:

```ts
const todos = $({ list: [] as string[] }, "list");

// ❌ $(() => { total.value = todos.list.length; return todos.list; })
const total = $(() => todos.list.length); // ✅ derive it
```

### W103

**An element was created with no parent context**, so Fia appended it to `document.body`. Create elements inside a parent element's children callback, or inside the component you pass to `mount()`, which uses the mount target as the parent:

```ts
mount(() => div(() => {
  p("inside the app"); // ✅ appended to the div
}), "#app");
```

### W104

**A writable signal was read once while rendering**, so the DOM shows its first value and never updates. Pass the signal itself, read it in a function Fia re-runs, or wrap a deliberate one-time read in `untrack()`:

```ts
const count = $(Mut(0));

// ❌ p(`Count: ${count.value}`): the text never changes
p(count); // ✅ bound to the signal
p($(() => `Count: ${count.value}`)); // ✅ a computed re-runs
Show(() => count.value > 0, () => p("positive")); // ✅ read inside a function
const initial = untrack(() => count.value); // ✅ a one-time read on purpose
```

Read-only signals (`$(value)` without `Mut`) never change, so reading them while rendering is fine and isn't reported. Neither are the signals `Show` and `Match` pass to their branches.

### W105

**A children callback was passed after text to `button`, `summary`, `option` or `optgroup`.** After text, a function is the click handler. The `(el, onMount)` form was told apart only by its parameter count, so it's deprecated and will be removed before 1.0. Pass the text in props instead:

```ts
// ❌ button("Save", (el: HTMLButtonElement, onMount: OnMountCallback) => { … })
button({ textContent: "Save", class: "primary" }, () => {
  span(" ⌘S");
});
```

### W106

**An effect wrote a signal or store key it read in the same run.** The write notifies the effect itself, so it runs again, and again until the value settles. It's usually a value that should be derived, not stored:

```ts
const price = $(Mut(10));
const qty = $(Mut(2));

// ❌ $e(() => { total.value = price.value * qty.value; total.value += tax.value; })
const total = $(() => price.value * qty.value); // ✅ derived, no effect
```

If the effect really must update what it reads (a counter of its own runs, say), read it with `peek()` or `untrack()` so it isn't a dependency.

### W107

**`Show`, `Each` or `Match` got a condition or list that reads no signals**, so it can never change. These blocks exist to update the DOM when state changes. For structure fixed when the component renders, use plain `if` and `for`:

```ts
const config = { compact: true };

// ❌ Show(() => config.compact, () => p("Compact view"))
if (config.compact) p("Compact view"); // ✅ static structure
```

If it should update, make the value reactive (`$(Mut(…))` or a store field) and read it inside the function.
