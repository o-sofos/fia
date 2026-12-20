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

## Warnings

### W001

**`Each` got the same key twice.** Keys must be unique within one list. The duplicate is rendered without a key, so it's recreated on every update. Return a unique id from the key function, or remove the duplicates:

```ts
type Row = { id: number; label: string };
const rows = $({ list: [] as Row[] }, "list");

Each(() => rows.list, (row) => li(row.label), (row) => row.id);
```
