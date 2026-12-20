# 6. Effects and cleanup

Bindings keep the DOM in sync. For everything else that should follow your state, such as saving it, logging it or syncing it to another API, use an **effect**.

## Run code when state changes

`$e(fn)` runs `fn` now, records the signals it reads, and runs it again whenever one of them changes:

```ts
interface Task { id: number; title: string; done: boolean } // @hide
const state = $({ tasks: [] as Task[] }, "tasks"); // @hide
$e(() => {
  localStorage.setItem("tasks", JSON.stringify(state.tasks));
});
```

That's the whole persistence layer: every change to `state.tasks`, from any component, is saved.

Effects run synchronously after each write. Use `batch` when several writes belong together (step 3) so the effect runs once.

## Clean up after yourself

Anything an effect starts, such as a timer, a subscription or a listener, must stop when the effect re-runs or goes away. Register that with `onCleanup`:

```ts
const tasks = $(Mut(0)); // @hide
const saved = $(Mut(false));

$e(() => {
  void tasks.value; // re-run when the tasks change
  saved.value = true;
  const timer = setTimeout(() => (saved.value = false), 1200);
  onCleanup(() => clearTimeout(timer));
});
```

`onCleanup` attaches to the current scope. That's the effect here; inside a component it's whatever owns the component: a `Show` branch, an `Each` row, or the `mount` root.

## Who owns what

Every effect, computed value and control-flow block belongs to the scope it was created in, and goes away with it:

- an `Each` row is disposed when its item leaves the list;
- a `Show` or `Match` branch is disposed when the branch switches;
- everything is disposed when you call the function `mount` returned.

So components don't need teardown code for their bindings, only `onCleanup` for resources they started themselves. Outside any scope (top-level module code), an effect lives until you call the dispose function `$e` returns.

## Read without subscribing

Sometimes an effect needs a value without re-running when it changes. Use `signal.peek()`, or wrap the reads in `untrack`:

```ts
const query = $(Mut("")); // @hide
const pageSize = $(Mut(20)); // @hide
$e(() => {
  // Re-runs when `query` changes, not when `pageSize` does
  console.log(`search "${query.value}", ${pageSize.peek()} per page`);
});
```

## The finished app

Add tasks, reload the page, and they're still here. The "Saved" note flashes after each change.

:::demo tutorial-6

## Where to go from here

You've used every core idea in Fia. From here:

- [Best practices](../best-practices.md): the conventions to keep, and the mistakes to avoid.
- [Reactivity](../guide/reactivity.md) and [Stores](../guide/stores.md): the details behind steps 2, 3 and 6.
- [Control flow](../guide/control-flow.md): keys, `Match` on numbers and ranges, and discriminated unions.
- [Examples](../examples.md): small, complete patterns to copy.
