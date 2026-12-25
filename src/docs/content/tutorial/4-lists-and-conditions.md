# 4. Lists and conditions

So far the structure of the page never changed. A task list does: tasks come and go, and an empty list needs a message. That's what Fia's three control-flow helpers are for.

| Helper | Renders | Instead of |
|---|---|---|
| `Each` | One block per item, kept in sync with an array | `for` |
| `Show` | One of two blocks, by a condition | `if` / `else` |
| `Match` | The block for the current case of a value | `switch` |

Use them only when the structure depends on state that changes. Static structure stays plain `for` and `if`.

## Render a list with `Each`

`Each` takes the items (an array, or a function or signal that returns one) and a function that renders one item:

```ts
interface Task { id: number; title: string; done: boolean } // @hide
const state = $({ tasks: [] as Task[] }, "tasks"); // @hide
ul(() => {
  Each(() => state.tasks, (task) => {
    li(task.title);
  });
});
```

When the array changes, `Each` reconciles by key: items that stayed keep their DOM nodes (and their input state); only new items render and only removed items are destroyed. Objects are keyed by identity and unique primitives by value, so you rarely need a key function. See [Control flow](../guide/control-flow.md#each).

## Update items immutably

To toggle a task, replace it with a new object. Its old row is removed and a fresh row renders with the new state; every other row is untouched.

```ts
interface Task { id: number; title: string; done: boolean } // @hide
const state = $({ tasks: [] as Task[] }, "tasks"); // @hide
const toggle = (id: number) => {
  state.tasks = state.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
};
const remove = (id: number) => {
  state.tasks = state.tasks.filter((t) => t.id !== id);
};
```

Use the task's `id`, not its index: the `index` argument `Each` passes is the position when the row rendered, and it doesn't change when rows move.

## Filter with a computed list

`Each` also accepts a signal, so a computed list is all a filter needs:

```ts
interface Task { id: number; title: string; done: boolean } // @hide
const state = $({ tasks: [] as Task[] }, "tasks"); // @hide
type Filter = "all" | "active" | "done";
const filter = $(Mut<Filter>("all"));

const visible = $(() => {
  const f = filter.value;
  return state.tasks.filter((t) => f === "all" || t.done === (f === "done"));
});

ul(() => Each(visible, (task) => li(task.title)));
```

Read `filter.value` once, before `filter()`, not inside the callback: the callback runs once per task, and each signal read runs dependency tracking again. The computed still depends on `filter` either way; `fia-analyzer` reports the slow version as [P302](../errors.md#p302).

## Conditions with `Show`

`Show` renders its block while the condition is true, and removes it (disposing its bindings) when it turns false. Pass `{ then, else }` for two branches.

```ts
declare const visible: Signal<readonly unknown[]>; // @hide
Show(() => visible.value.length === 0, () => {
  p("No tasks yet.");
});
```

## Cases with `Match`

The empty message should depend on the filter. `Match` picks a case by value, and because `Filter` is a union, it must handle every member: leave one out and it's a compile error.

```ts
type Filter = "all" | "active" | "done"; // @hide
const filter = $(Mut<Filter>("all")); // @hide
p(
  Match(filter, {
    all: () => "No tasks yet.",
    active: () => "Nothing left to do.",
    done: () => "Nothing finished yet.",
  }),
);
```

`Match` returns a signal of the case's result, so here it's simply the paragraph's text.

## The result

Add a few tasks, tick them off, and switch filters. Watch the empty message change with the filter.

:::demo tutorial-4

`App` is getting long. Next: [5. Components](5-components.md).
