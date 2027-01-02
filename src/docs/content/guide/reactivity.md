# Reactivity

Fia's reactivity is built from three things: **signals** hold values, **computed** signals derive values, and **effects** run code when values change. Everything reactive in the library, bindings and control flow included, is made of these.

## Signals

`$(value)` creates a signal for a primitive (string, number, boolean, `null`, `undefined`). Signals are read-only unless created with `Mut`:

```ts
const name = $("Ada");      // Signal<string>
const count = $(Mut(0));    // WritableSignal<number>

count.value++;              // write through .value
count(10);                  // or call with the new value
console.log(count.value);   // read
console.log(count());       // or call with no arguments
```

Writing to a read-only signal is a compile error, and throws at runtime.

Writes compare with `Object.is`: setting a signal to its current value notifies no one.

`$` is also exported as `signal`, if you prefer a word.

## Computed values

`$(() => …)` creates a read-only signal derived from others. It tracks what it reads, caches the result, and recalculates lazily: only when read after a dependency changed.

```ts
const price = $(Mut(100));
const quantity = $(Mut(2));
const total = $(() => price.value * quantity.value);

quantity.value = 3;
console.log(total.value); // 300
```

Computed values can read other computed values; Fia recomputes in the right order and skips work when an intermediate result didn't change.

## Selection: one value, many keys

A selected row, an active tab, a hovered item: one value, and many places asking "is it me?". Written as `$(() => selected.value === row.id)` in every row, each change re-checks every row. `selector(source)` answers the same question at O(1) per change: it returns `is(key)`, and a binding that calls `is(key)` depends on that key alone, so only the rows that gain or lose the selection update.

```ts
interface Row { id: number; label: string } // @hide
const state = $({ rows: [] as Row[], selected: 0 }, "rows", "selected"); // @hide
const isSelected = selector(() => state.selected);

tbody(() => {
  Each(() => state.rows, (row) => {
    tr({ class: $(() => (isSelected(row.id) ? "danger" : "")) }, () => {
      td(() => button(row.label, () => { state.selected = row.id; }));
    });
  }, (row) => row.id);
});
```

`source` is a signal or a function that reads signals; keys compare with `Object.is`. The selector belongs to the scope it's created in and stops with it.

## Effects

`$e(fn)` runs `fn` immediately and again whenever a signal it read changes. It returns a function that stops it.

```ts
const count = $(Mut(0));

const stop = $e(() => {
  document.title = `Count: ${count.value}`;
});

count.value = 1; // the effect runs again
stop();          // and never again
```

Effects run **synchronously** after each write. Dependencies are collected fresh on every run, so an effect that reads a signal only in one branch subscribes to it only while that branch runs.

Use effects for side effects: storage, logging, timers, imperative APIs. For values, use computed signals; for the DOM, use bindings.

## Batching

`batch(fn)` defers effects until `fn` returns, then runs each affected effect once:

```ts
const first = $(Mut("Ada")); // @hide
const last = $(Mut("Lovelace")); // @hide
batch(() => {
  first.value = "Grace";
  last.value = "Hopper";
}); // effects that read both run once, with both values new
```

## Reading without tracking

`signal.peek()` reads a value without subscribing. `untrack(fn)` does the same for every read inside `fn`:

```ts
const query = $(Mut("")); // @hide
const settings = $(Mut("default")); // @hide
$e(() => {
  // Re-runs when `query` changes; reads `settings` without depending on it
  console.log(query.value, settings.peek());
  untrack(() => console.log(settings.value));
});
```

## Cleanup

`onCleanup(fn)` registers `fn` with the current scope: it runs before an effect re-runs, when the effect is stopped, and when the `Show`/`Match` branch, `Each` row or `mount` root that owns it is disposed.

```ts
const delay = $(Mut(1000));

$e(() => {
  const id = setInterval(() => console.log("tick"), delay.value);
  onCleanup(() => clearInterval(id));
});
```

Outside any scope, `onCleanup` has nothing to attach to and does nothing.

## Scopes and ownership

Every effect and computed value is owned by the scope it was created in. Disposing a scope disposes everything it owns, so nested UI cleans itself up:

| Scope | Disposed when |
|---|---|
| An effect run | the effect re-runs or is stopped |
| A `Show` / `Match` branch | the branch switches |
| An `Each` row | its item leaves the list |
| `mount(...)` | you call the returned `unmount` |
| `root(fn)` | you call the `dispose` it passes to `fn` |

`root` creates an independent scope, for reactive code that lives outside any component:

```ts
const count = $(Mut(0)); // @hide
const stop = root((dispose) => {
  $e(() => console.log(count.value));
  return dispose;
});

stop(); // disposes the effect
```

## Async data

`resource(fetcher)` runs an async function and gives a signal of its state, a discriminated union you can `Match` on:

| `status` | Fields |
|---|---|
| `"loading"` | `previous`: the last data, while reloading (else `undefined`) |
| `"ready"` | `data` |
| `"error"` | `error` |

```ts
interface User { readonly name: string }
const isUser = (value: unknown): value is User =>
  typeof value === "object" && value !== null && "name" in value && typeof value.name === "string";
const userId = $(Mut(1));

const user = resource(userId, (id, signal) => fetchJson(`/api/users/${id}`, isUser, { signal }));

Match(user, "status", {
  loading: () => p("Loading…"),
  ready: (u) => h2($(() => u.value.data.name)),
  error: () => p("Couldn't load the user"),
});

userId.value = 2; // aborts request 1 and loads user 2
```

- [`fetchJson`](type-safety.md#requests) sends the request and checks the answer. An error status, a lost connection and data of another shape all end in `error`, which has the type of everything that can go wrong. `fetch()` itself would give a 500 as `ready` ([W126](../errors.md#w126)).
- With a source (a signal or a function), the fetcher runs again when the source changes. The fetcher's own reads aren't tracked.
- Only the latest request counts. The previous one is aborted through the `AbortSignal` the fetcher receives, and its result is ignored if it still arrives.
- When the scope that created the resource is disposed, the request in flight is aborted.
- `user.refetch()` runs the fetcher again.
- Return a [`Result<T, E>`](type-safety.md#result) (from `fetchJson`, or via `tryAsync`) from the fetcher to get a strictly typed `error: E` in `Match`. Pass `ResourceOptions` (`{ onThrow: "panic" }`) to route unexpected throws to the nearest `Catch` from the first run.

## Signals in props and text

Anywhere an element accepts a value, it accepts a signal of that value. Fia then binds that one spot:

```ts
const name = $(Mut("Ada"));
p(name);                                       // text
p($(() => `Hello, ${name.value}!`));           // derived text
input({ ariaLabel: "Name", value: name, oninput: (e) => (name.value = e.currentTarget.value) });
```

Pass the signal itself, not `name.value`: `p(name.value)` reads once and renders a constant.

A signal is a value, not a function that renders or handles an event, so it can't stand where one goes: `Show(open, name)` doesn't compile, `Show(open, () => p(name))` does.
