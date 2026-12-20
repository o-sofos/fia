# 3. Stores and immutability

Pass an object to `$()` and you get a **store**: an object whose properties are each reactive. Read them like plain properties, with no `.value`.

```ts
const state = $({ draft: "", tasks: [] as string[] });

p($(() => `${state.tasks.length} tasks`)); // reactive read of one property
```

## Read-only unless you say so

Like signals, stores are **immutable by default**. Name the keys that may change as extra arguments:

```ts
interface Task {
  id: number;
  title: string;
  done: boolean;
}

const state = $({ draft: "", nextId: 1, tasks: [] as Task[] }, "draft", "nextId", "tasks");

state.draft = "Buy milk"; // ✅ listed as mutable
state.nextId++;           // ✅
```

A key you didn't list is read-only in the types, and assigning it at runtime throws an error that says how to opt in. To make every key writable, wrap the object instead: `$(Mut({ … }))`.

## Update by replacing

The tutorial treats each task as an immutable value: to change the list, assign a new array.

```ts
interface Task { id: number; title: string; done: boolean } // @hide
const state = $({ draft: "", nextId: 1, tasks: [] as Task[] }, "draft", "nextId", "tasks"); // @hide
state.tasks = [...state.tasks, { id: state.nextId, title: "Buy milk", done: false }];
```

Replacing is explicit and easy to follow: one assignment, one update. [Stores](../guide/stores.md) covers the alternatives, such as in-place `push` on a `Mut` store.

## Batch related writes

Adding a task writes three keys. Each write notifies its readers immediately, so wrap related writes in `batch` to run the effects once, after all of them:

```ts
interface Task { id: number; title: string; done: boolean } // @hide
const state = $({ draft: "", nextId: 1, tasks: [] as Task[] }, "draft", "nextId", "tasks"); // @hide
const add = () => {
  const title = state.draft.trim();
  if (!title) return;
  batch(() => {
    state.tasks = [...state.tasks, { id: state.nextId, title, done: false }];
    state.nextId++;
    state.draft = "";
  });
};
```

## Reactive props

Any prop can take a signal, including a computed one. Here the button disables itself while the draft is empty:

```ts
const state = $({ draft: "" }, "draft"); // @hide
button({ type: "submit", textContent: "Add", disabled: $(() => !state.draft.trim()) });
```

> [!WARNING]
> Don't destructure a store: `const { draft } = state` copies the current value, and that copy never updates. Read `state.draft` where you need it.

## The result

Submitting the form adds a task, so the count updates. The list itself comes in the next step.

:::demo tutorial-3

Next: [4. Lists and conditions](4-lists-and-conditions.md).
