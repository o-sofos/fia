# Migrate from Solid

For people who know Solid and want to move a component, or a whole app, to Fia. It covers Solid 2 and Solid 1: where they differ, both names are given.

This is the shortest of the moves. Both libraries have signals, components that run once and updates that touch only the DOM nodes concerned. What you lose is the JSX compiler, and with it one thing it did for you: **it made expressions reactive.** In Solid, `{count() * 2}` updates. In Fia you write that wrapper yourself: `$(() => count.value * 2)`.

## One component, both ways

A task list with a form, a list and a count.

```tsx title="Solid 2"
import { createSignal, createStore, For } from "solid-js";

interface Task { id: number; title: string; done: boolean }

export function Tasks(props: { heading: string }) {
  const [draft, setDraft] = createSignal("");
  const [tasks, setTasks] = createStore<Task[]>([]);
  const left = () => tasks.filter((t) => !t.done).length;

  const add = (e: SubmitEvent) => {
    e.preventDefault();
    setTasks((list) => { list.push({ id: Date.now(), title: draft(), done: false }); });
    setDraft("");
  };
  const toggle = (id: number) =>
    setTasks((list) => {
      const task = list.find((t) => t.id === id);
      if (task) task.done = !task.done;
    });

  return (
    <section>
      <h2>{props.heading}</h2>
      <p>{left()} left</p>
      <form onSubmit={add}>
        <input aria-label="New task" value={draft()} onInput={(e) => setDraft(e.currentTarget.value)} />
        <button type="submit">Add</button>
      </form>
      <ul>
        <For each={tasks}>
          {(task) => (
            <li>
              <label>
                <input type="checkbox" checked={task.done} onChange={() => toggle(task.id)} />
                {task.title}
              </label>
            </li>
          )}
        </For>
      </ul>
    </section>
  );
}
```

```ts title="Fia"
import { $, Each, Mut, button, form, h2, input, label, li, p, section, span, ul } from "fia";
import type { WritableSignal } from "fia";

interface Task { id: number; title: string; done: WritableSignal<boolean> }

export function Tasks(props: { heading: string }) {
  const draft = $(Mut(""));
  const state = $({ tasks: [] as Task[] }, "tasks");
  const left = $(() => state.tasks.filter((t) => !t.done.value).length);

  const add = (e: SubmitEvent) => {
    e.preventDefault();
    state.tasks = [...state.tasks, { id: Date.now(), title: draft.value, done: $(Mut(false)) }];
    draft.value = "";
  };

  return section(() => {
    h2(props.heading);
    p($(() => `${left.value} left`));
    form({ onsubmit: add }, () => {
      input({ type: "text", ariaLabel: "New task", value: draft, oninput: (e) => (draft.value = e.currentTarget.value) });
      button({ type: "submit", textContent: "Add" });
    });
    ul(() => {
      Each(() => state.tasks, (task) => {
        li(() => {
          label(() => {
            input({ type: "checkbox", checked: task.done, onchange: (e) => (task.done.value = e.currentTarget.checked) });
            span(task.title);
          });
        });
      });
    });
  });
}
```

`done` is a signal because a Fia store isn't deep. [Stores](#stores) explains why.

## What becomes what

| Solid | Fia |
|---|---|
| `const [n, setN] = createSignal(0)` | `const n = $(Mut(0))` |
| `n()`, `setN(1)`, `setN((x) => x + 1)` | `n.value`, `n.value = 1`, `n.value++` |
| `createMemo(() => …)` | `$(() => …)` |
| `createStore({ … })` | `$({ … }, "key")` |
| `createEffect` | `$e` |
| `batch` (Solid 1) | `batch` |
| `flush()` (Solid 2) | Nothing: updates are synchronous |
| `untrack` | `untrack`, or `n.peek()` |
| `onMount` (1), `onSettled` (2) | `onMount`, from an element's children callback |
| `onCleanup` | `onCleanup` |
| `createRoot` | `root` |
| `createSelector` (1), `createProjection` for a selection (2) | `selector` |
| `<Show when={…} fallback={…}>` | `Show(when, { then, else })` |
| `<For each={…}>` | `Each(items, render)` |
| `<For keyed={false}>` (2), `<Index>` (1) | Nothing direct: see [Lists](#lists) |
| `<Switch>`, `<Match>` | `Match` |
| `<Errored>` (2), `<ErrorBoundary>` (1) | `Catch` |
| `<Loading>` (2), `<Suspense>` (1) | `resource` and `Match` |
| `createMemo(async)` (2), `createResource` (1) | `resource` |
| `<Portal mount={el}>` | `Portal(el, () => { … })` |
| `<Theme value={…}>` (2), `<Theme.Provider>` (1) | `provide(Theme, value, () => { … })` |
| `useContext` | `useContext` |
| `merge`, `omit` (2), `mergeProps`, `splitProps` (1) | Spread and rest: props are a plain object |
| `children(() => props.children)` | Nothing: children are a callback |
| `ref={el}` | The element function returns the element |
| `ref={tooltip()}` (2), `use:tooltip` (1) | Call the function with the element |
| `class={{ on: active() }}` (2), `classList` (1) | `class: { on: active }` |
| `onClick`, `onInput` | `onclick`, `oninput`: DOM names, in lower case |
| `render(() => <App />, el)` | `mount(App, el)` |

## Wrap expressions yourself

Solid's compiler turns every expression in JSX into a small effect. Fia has no compiler, so an element updates only when you pass it a signal:

```ts
const count = $(Mut(0));

p(count);                             // {count()}
p($(() => `Count: ${count.value}`));  // Count: {count()}
p({ class: { high: $(() => count.value > 9) }, textContent: count });
p(`Count: ${count.value}`);           // ❌ W104: read once, always "Count: 0"
```

The last line is the mistake to watch for. [`fia-analyzer`](../guide/type-safety.md#fia-check) reports it at compile time.

A signal is also callable, so `count()` reads and `count(5)` writes. That can help while you move code, but `count((x) => x + 1)` doesn't call the function: write `count.value++`.

## Props

Solid's props are getters: `<Price amount={amount()} />` passes something that updates, and destructuring breaks it. Fia's props are the plain object you pass. A prop that changes has the type `Signal<T>`, and you pass the signal, not its value:

```ts
function Price(props: { currency: string; amount: Signal<number> }) {
  const { currency, amount } = props; // fine: amount is still a signal
  return p($(() => `${amount.value} ${currency}`));
}

const amount = $(Mut(10));
Price({ currency: "EUR", amount });
```

So `mergeProps` and `splitProps` have no counterpart: `{ size: "m", ...props }` and `const { label, ...rest } = props` do the job. Stores are the exception: destructuring one still copies its values.

Children are a callback, because an element is appended to the current parent when you call it. That's also why a component takes a function, not an element, for something it places itself:

```ts
function Panel(props: { icon: () => void }, children: () => void) {
  return section(() => {
    props.icon();
    div({ class: "body" }, children);
  });
}

Panel({ icon: () => span("★", { ariaHidden: "true" }) }, () => {
  p("Hello");
});
```

## Stores

Both have stores that track each property. Fia's differ in two ways.

**You name the keys that change.** There is no setter function. The object itself can be written, for the keys you named, and everything else is a compile error ([Immutable by default](../guide/stores.md#immutable-by-default)):

```ts
const filters = $({ query: "", page: 1, pageSize: 20 }, "query", "page");

filters.page++;          // ✅ named
// @ts-expect-error
filters.pageSize = 50;   // ❌ not named
```

**They aren't deep.** Solid lets you write `user.address.city` through the setter. In Fia, a nested object's own keys are read-only, and you replace the object:

```ts
const state = $({ user: { name: "Ada", city: "London" } }, "user");

// Solid 2: setState((s) => { s.user.city = "Paris"; })
// Solid 1: setState("user", "city", "Paris")
state.user = { ...state.user, city: "Paris" };
```

When one field of an item in a list changes while its row is shown, such as `task.done`, make that field a signal. `produce`, `reconcile` and path setters have no counterpart. `unwrap` (1) and `snapshot` (2) are described in [Snapshots and raw values](../guide/stores.md#snapshots-and-raw-values).

## Effects

Fia's effect has one function, like Solid 1's. Solid 2 code goes back from two functions to one:

```tsx title="Solid 2"
createEffect(
  () => symbol(),
  (current) => {
    const id = setInterval(() => refresh(current), 5000);
    return () => clearInterval(id);
  },
);
```

```ts title="Fia"
declare const symbol: Signal<string>; // @hide
declare function refresh(symbol: string): void; // @hide
$e(() => {
  const current = symbol.value;
  const id = setInterval(() => refresh(current), 5000);
  onCleanup(() => clearInterval(id));
});
```

- **Everything the function reads is followed**, also what Solid 2 would have read in the second function. Put what should only be read, not followed, in [`untrack`](../guide/reactivity.md#reading-without-tracking). The same replaces Solid 1's `on()`.
- **It runs right away**, while the component renders. Solid waits until rendering is done. Code that needs the element in the page goes in [`onMount`](../guide/elements.md#lifecycle).
- **Writes are synchronous.** In Solid 2, `count()` returns the old value until the next microtask or `flush()`. In Fia, the value and the page are new on the next line, as in Solid 1. Two writes are two updates, so use [`batch`](../guide/reactivity.md#batching) for writes that belong together.

## Conditions

`Show` looks alike. Its branch gets a signal of the value, with `null` removed from the type:

```ts
type User = { name: string };
const session = $({ user: null as User | null }, "user");

Show(() => session.user, {
  then: (user) => p($(() => `Signed in as ${user.value.name}`)),
  else: () => p("Signed out"),
});
```

It keeps its content while the value stays truthy, as Solid's does without `keyed`. For the `keyed` behavior, where a new value starts the content over, use `Each` over a list of one: `Each(() => [id.value], (id) => Profile({ id }))`.

Solid's `<Switch>` renders the first condition that holds. Fia's [`Match`](../guide/control-flow.md#match) looks at one value, usually a union, and doesn't compile until every case is handled. For unrelated conditions, compute a union first:

```ts
declare const failed: Signal<boolean>; // @hide
declare const items: Signal<readonly string[]>; // @hide
const view = $((): "error" | "empty" | "list" =>
  failed.value ? "error" : items.value.length === 0 ? "empty" : "list",
);

Match(view, {
  error: () => p("Something went wrong"),
  empty: () => p("Nothing here yet"),
  list: () => ul(() => Each(items, (item) => li(item))),
});
```

## Lists

`Each` recognizes objects by identity, like `<For>`: a new object is a new row. There are two differences:

- **`index` is a number, not a function.** It's the position when the row was rendered, and doesn't change when rows move.
- **There is no `<Index>`** (`keyed={false}` in Solid 2), which keeps a row and changes its item. When the items are values that change in place, such as the fields of a form, make each one a signal in the array.

There is no `fallback` either: use `Show` for the empty list, or a `Match` as above.

## Async data

[`resource`](../guide/reactivity.md#async-data) keeps the name of Solid 1's `createResource`, but its value is a state you match on: loading, ready or error. There is no boundary further up that waits for it:

```tsx title="Solid 2"
const user = createMemo(() => fetchUser(id()));

<Errored fallback={<p>Couldn't load the user</p>}>
  <Loading fallback={<p>Loading…</p>}>
    <p>{user().name}</p>
  </Loading>
</Errored>
```

```ts title="Fia"
type User = { name: string }; // @hide
declare const id: Signal<number>; // @hide
declare function fetchUser(id: number, signal: AbortSignal): Promise<User>; // @hide
const user = resource(id, (id, signal) => fetchUser(id, signal));

Match(user, "status", {
  loading: () => p("Loading…"),
  ready: (u) => p($(() => u.value.data.name)),
  error: () => p("Couldn't load the user"),
});
```

To keep showing the old data during a reload, read `previous` in the loading state. `refresh(user)` (2) and `refetch()` (1) are `user.refetch()`. There is no `mutate` and no optimistic store: keep such a value in a signal of your own.

## Refs and directives

An element function returns the element. A directive is a function you call with it, in the children callback:

```ts
function autofocus(el: HTMLElement, onMount: (fn: () => void) => void) {
  onMount(() => el.focus());
}

form((el, onMount) => {
  const search = input({ type: "search", ariaLabel: "Search" });
  autofocus(search, onMount);
});
```

## Forms

`value` and `checked` take a signal, and a handler writes it back. As in Solid, a field isn't put back when the state didn't change, so if you clean up what the user types, write the result to `e.currentTarget.value` too.

For a `select`, set `selected` on the option, not `value` on the `select`, because the options don't exist yet when the props are set:

```ts
const size = $(Mut("m"));

select({ ariaLabel: "Size", onchange: (e) => (size.value = e.currentTarget.value) }, () => {
  for (const s of ["s", "m", "l"]) option(s, { value: s, selected: $(() => size.value === s) });
});
```

## Move an app piece by piece

Solid and Fia can be on the same page, so you don't need one big rewrite. Fia needs no build plugin: [install it](../installation.md#install-the-package) next to Solid and write components in `.ts` files.

**1. Start with a leaf**, a component with no Solid components inside. This wrapper mounts it, and turns a prop into a Fia signal:

```tsx title="Solid 2"
import { createEffect, onSettled, untrack } from "solid-js";
import { $, Mut, mount } from "fia";
import { PriceChart } from "./price-chart"; // written in Fia

export function PriceChartHost(props: { symbol: string }) {
  let host!: HTMLDivElement;
  const current = $(Mut(untrack(() => props.symbol)));

  createEffect(() => props.symbol, (symbol) => { current.value = symbol; });
  onSettled(() => mount(() => PriceChart({ symbol: current }), host));

  return <div ref={host} />;
}
```

```tsx title="Solid 1"
import { createEffect, onCleanup, onMount } from "solid-js";
import { $, Mut, mount } from "fia";
import { PriceChart } from "./price-chart"; // written in Fia

export function PriceChartHost(props: { symbol: string }) {
  let host!: HTMLDivElement;
  const current = $(Mut(props.symbol));

  createEffect(() => { current.value = props.symbol; });
  onMount(() => onCleanup(mount(() => PriceChart({ symbol: current }), host)));

  return <div ref={host} />;
}
```

**2. Move shared state.** Put it in Fia signals, and let the Solid components that are left read them through an accessor:

```tsx title="Solid 2"
import { createSignal, onSettled } from "solid-js";
import { $e, type Signal } from "fia";

export function fromFia<T>(signal: Signal<T>) {
  const [value, setValue] = createSignal({ now: signal.peek() });
  onSettled(() => $e(() => { setValue({ now: signal.value }); }));
  return () => value().now;
}
```

In Solid 1, replace the `onSettled` line with `onCleanup($e(() => { setValue({ now: signal.value }); }));`.

**3. Move the parents.** A Fia component can hold a Solid one that isn't moved yet:

```tsx title="Solid"
import { render } from "@solidjs/web"; // Solid 1: "solid-js/web"
import { div, onCleanup } from "fia";
import { OldTable } from "./old-table"; // still Solid

export function OldTableHost() {
  return div((host) => {
    onCleanup(render(() => <OldTable />, host));
  });
}
```

**4. Mount the app with Fia** when only the root is left, and remove Solid and its compiler plugin.

> [!WARNING]
> While both are on the page, a Solid 2 component that calls `stopPropagation()` keeps the event from every Fia handler inside it: Solid 2 listens on its root element, and Fia on the document, which the event reaches later. Solid 1 listens on the document too, so there both handlers run, and neither can stop the other.

Solid context doesn't reach into Fia components, or the other way around. Pass what they need as props, or share a module.

## What Fia doesn't have

Check these before you start:

- **A router or a full-stack framework.** A small app can [`Match` on the route](../guide/control-flow.md#strings). There is no replacement for SolidStart or Solid Router. [Server rendering](../guide/server-rendering.md) and [hydration](../guide/server-rendering.md#on-the-client) are there, but streaming and server functions aren't.
- **Transitions and optimistic updates.** Nothing holds the old page while new data loads, except `previous` in a resource.
- **Deep stores**, as described [above](#stores).
- **Solid's component libraries.** They only run in Solid. You can keep one in a host, as in step 3.

## Before you're done

1. Search for `.value` passed straight to an element, and for destructured stores. [`fia-analyzer`](../guide/type-safety.md#fia-check) reports the first.
2. Look at every `$e`. If it writes a signal, it should probably be a `$(() => …)`.
3. Use the page with a keyboard. Fia's types and analyzer check [accessibility](../guide/accessibility.md) more strictly than Solid does, so expect them to report problems the old app had.
4. If a coding agent does the work, give it [the instructions for agents](../agents.md) first.
