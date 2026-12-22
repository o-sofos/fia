# Stores and immutability

Pass an object or array to `$()` and you get a **store**: a proxy whose properties are each reactive. Reading `store.key` inside a binding, computed value or effect subscribes to that key alone.

```ts
const user = $({ name: "Ada", role: "admin" });

p($(() => `${user.name} (${user.role})`)); // subscribes to name and role
```

There's no `.value` on a store: read and write its properties directly.

## Immutable by default

Fia makes state read-only until you opt in. This is deliberate: every place that changes state is visible in the code, and TypeScript catches accidental writes before they ship.

| You write | You get | Writable |
|---|---|---|
| `$({ a: 1, b: 2 })` | A frozen store | Nothing |
| `$({ a: 1, b: 2 }, "a")` | A store with named mutable keys | `a` only |
| `$(Mut({ a: 1, b: 2 }))` | A fully mutable store | Every top-level key, and array methods |
| `$([1, 2, 3])` | A read-only array store | Nothing |
| `$(Mut([1, 2, 3]))` | A mutable array store | Items, `push`, `splice`, … |
| `$(Shallow([1, 2, 3]))` | A shallow writable signal (no deep `Proxy`) | `.value` reference |

Writes to read-only keys are compile errors. At runtime they throw, and the message says how to opt in:

```ts
const config = $({ theme: "dark", version: 1 });
// @ts-expect-error
config.theme = "light"; // ❌ [Fia] Cannot mutate immutable store property "theme". Opt in with $(obj, "theme") or wrap the value in Mut().
```

### Named mutable keys

List the keys that may change. Everything else stays read-only, which documents the shape of your state:

```ts
const form = $({ email: "", password: "", submittedAt: 0 }, "email", "password");

form.email = "ada@example.com"; // ✅
// @ts-expect-error
form.submittedAt = Date.now();   // ❌ not listed
```

### Fully mutable stores

`Mut` makes every top-level key writable and enables in-place array methods:

```ts
const todos = $(Mut({ items: [] as string[] }));

todos.items.push("Buy milk");  // reactive: readers of its items and length update
todos.items.splice(0, 1);
```

## Two ways to update

**Replace values** (the default style in these docs): assign a new object or array to a mutable key.

```ts
const state = $({ items: [] as string[] }, "items");
state.items = [...state.items, "Buy milk"];
state.items = state.items.filter((item) => item !== "Buy milk");
```

Replacing is explicit and works with `Each`'s keying out of the box: a replaced object is a new item.

**Mutate in place** with a `Mut` store: `push`, `splice` and item assignments are reactive. It's convenient for forms and large collections where copying would be wasteful. Prefer one style per piece of state.

## Nested objects

Nested objects and arrays are reactive too: they're wrapped lazily, when first read, and within a store the same object always yields the same proxy, so `===` comparisons work.

A nested object follows the same rule as the store: its own keys are read-only. To change it, **replace it**: assign a plain object of its type to a mutable key. Readers of any of its fields update.

```ts
const state = $({ user: { name: "Ada", address: { city: "London" } } }, "user");

state.user = { name: "Grace", address: { city: "Arlington" } }; // ✅ replace the object
// @ts-expect-error
state.user.name = "Grace"; // ❌ its own keys are read-only

// Objects inside an array: replace the array
interface Todo { id: number; done: boolean } // @hide
const todos = $({ items: [] as Todo[] }, "items");
todos.items = todos.items.map((t) => (t.id === 1 ? { ...t, done: true } : t));

// Or make one object's keys writable with Mut()
const prefs = $({ settings: Mut({ theme: "dark" }) });
prefs.settings.theme = "light";
```

Literal types widen at a mutable key, as they do for primitives: `state.user.name` is a `string`, so any name can be assigned. A declared union of literals is kept.

## Unions

A store is typed like the plain object it wraps, so a field that holds a union keeps each member's fields and narrows on its tag:

```ts
type Load =
  | { status: "loading" }
  | { status: "ready"; items: string[] }
  | { status: "error"; message: string };

const page = $({ load: { status: "loading" } as Load }, "load");

if (page.load.status === "ready") {
  console.log(page.load.items.length); // narrowed: items exists here
}
page.load = { status: "error", message: "Offline" }; // replace the whole value
```

Change a union by replacing the value, never by writing its tag: a member's keys are read-only, so `page.load.status = "ready"` is a compile error. `Match` reads a union straight from a store field; see [discriminated unions](control-flow.md#discriminated-unions).

## Snapshots and raw values

Spreading a store gives a non-reactive snapshot of its top-level values. Nested objects in it are still the store's proxies:

```ts
const user = $({ name: "Ada", age: 36 });
const snapshot = { ...user };     // plain object, not reactive
const copy = $({ ...user });      // a new store over the same values
```

`store.$raw` returns the object the store wraps. A fully read-only store (`$(obj)` with no mutable keys) **freezes the object you pass in** and replaces its nested objects with read-only proxies, so its `$raw` still contains proxies. Stores with mutable keys leave the object as it is, and write through to it: a store made from a shared object changes that object. Make it from a copy:

```ts
const DEFAULTS = { fontSize: 16, dark: false };

const settings = $({ ...DEFAULTS }, "fontSize", "dark"); // ✅ DEFAULTS stays 16
settings.fontSize = 18;
// ❌ $(DEFAULTS, "fontSize", "dark"): the write would change DEFAULTS too, so the next store made from it starts at 18
```

For a plain deep copy to hand to other code, use `JSON.parse(JSON.stringify(store))`.

## Pitfalls

> [!WARNING]
> **Destructuring breaks reactivity.** `const { name } = user` copies the current value once. Read `user.name` where you need it, inside the binding or effect.

- A store tracks **keys**, not deep equality. Assigning an equal-but-new object notifies readers.
