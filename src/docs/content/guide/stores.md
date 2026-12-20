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

todos.items.push("Buy milk");  // reactive: readers of items update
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

**Mutate in place** with a `Mut` store: `push`, `splice` and nested assignments are reactive. It's convenient for forms and large collections where copying would be wasteful. Prefer one style per piece of state.

## Keep stores flat

Nested objects and arrays are reactive too: they're wrapped lazily, when first read, and the same object always yields the same proxy, so `===` comparisons work.

In the types, though, a nested **object** is read-only whatever the store's mutability, and assigning a new object to a key that holds one doesn't type-check yet. (At runtime both work when the key is mutable. Typing them is [on the roadmap](https://github.com/o-sofos/fia/blob/main/ROADMAP.md).) So keep stores flat: primitives and arrays at the top level, objects inside arrays.

```ts
// ✅ flat: every field is a top-level key
const profile = $({ name: "Ada", email: "", newsletter: true }, "email", "newsletter");
profile.newsletter = false;

// ✅ objects inside an array: replace the array
interface Todo { id: number; done: boolean } // @hide
const todos = $({ items: [] as Todo[] }, "items");
todos.items = todos.items.map((t) => (t.id === 1 ? { ...t, done: true } : t));

const nested = $(Mut({ settings: { theme: "dark" } }));
// @ts-expect-error
nested.settings.theme = "light"; // ❌ nested objects are read-only in the types
```

## Snapshots and raw values

Spreading a store gives a plain, non-reactive snapshot of its current values:

```ts
const user = $({ name: "Ada", age: 36 });
const snapshot = { ...user };     // plain object
const copy = $({ ...user });      // a new, independent store
```

`store.$raw` returns the underlying object, for passing to code that shouldn't see a proxy (serialisers, third-party libraries, debugging).

## Pitfalls

> [!WARNING]
> **Destructuring breaks reactivity.** `const { name } = user` copies the current value once. Read `user.name` where you need it, inside the binding or effect.

- A store tracks **keys**, not deep equality. Assigning an equal-but-new object notifies readers.
- A store's type merges the members of a union, keeping only the keys they share. For state that is one of several shapes (`loading | ready | error`), derive the union with a computed signal; see [`Match` on discriminated unions](control-flow.md#discriminated-unions).
