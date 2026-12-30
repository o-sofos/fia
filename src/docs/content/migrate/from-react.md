# Migrate from React

For people who know React and want to move a component, or a whole app, to Fia. The React code here is React 19 with hooks.

The change that matters most: **a Fia component runs once.** React calls your function again on every state change and compares the results. Fia calls it one time, to create the elements, and after that each signal updates the text or attribute it was passed to. So there are no dependency arrays, no `memo` and no stale closures, and a value you read while rendering stays what it was.

## One component, both ways

A task list with a form, a list and a count.

```tsx title="React"
import { useState, type FormEvent } from "react";

interface Task { id: number; title: string; done: boolean }

export function Tasks({ heading }: { heading: string }) {
  const [draft, setDraft] = useState("");
  const [tasks, setTasks] = useState<Task[]>([]);
  const left = tasks.filter((t) => !t.done).length;

  const add = (e: FormEvent) => {
    e.preventDefault();
    setTasks([...tasks, { id: Date.now(), title: draft, done: false }]);
    setDraft("");
  };
  const toggle = (id: number) =>
    setTasks(tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));

  return (
    <section>
      <h2>{heading}</h2>
      <p>{left} left</p>
      <form onSubmit={add}>
        <input aria-label="New task" value={draft} onChange={(e) => setDraft(e.target.value)} />
        <button type="submit">Add</button>
      </form>
      <ul>
        {tasks.map((task) => (
          <li key={task.id}>
            <label>
              <input type="checkbox" checked={task.done} onChange={() => toggle(task.id)} />
              {task.title}
            </label>
          </li>
        ))}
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

`done` changes while its row is on the page, so it's a signal, and ticking a task updates one checkbox and the count. [Lists](#lists) explains why.

## What becomes what

| React | Fia |
|---|---|
| `<div className="card">…</div>` | `div({ class: "card" }, () => { … })` |
| `<Card title="Hi" />` | `Card({ title: "Hi" })` |
| `children` | A callback: `Card({ title }, () => { … })` |
| `<>…</>` | Nothing: call the elements one after another |
| `useState(0)` | `$(Mut(0))` |
| `useState({ … })` | A store: `$({ … }, "key")` |
| `useMemo(() => a + b, [a, b])` | `$(() => a.value + b.value)` |
| `useCallback`, `memo` | Nothing: functions are created once |
| `useReducer` | A store and plain functions that write it |
| `useEffect(fn, [a])` | `$e(fn)`, with `onCleanup` for the cleanup |
| `useEffect(fn, [])` | The component's body, or `onMount` when it needs layout |
| `useRef<HTMLElement>(null)` | The element function returns the element |
| `useRef(0)` for a value | `let` in the component's body |
| `createContext`, `useContext` | `createContext`, `provide`, `useContext` |
| `cond && <A />`, `cond ? <A /> : <B />` | `Show`, or a plain `if` when `cond` never changes |
| `items.map((x) => <Row key={x.id} />)` | `Each`, or a plain `for` when the list never changes |
| `<Suspense>` with `use(promise)` | `resource` and `Match` |
| Error boundary | `Catch` |
| `createPortal(node, target)` | `Portal(target, () => { … })` |
| `onChange` on a text field | `oninput` |
| `onDoubleClick` | `ondblclick`: events have their DOM names, in lower case |
| `onFocus` on a container | `onfocusin`, which bubbles as React's does |
| `dangerouslySetInnerHTML` | Set `el.innerHTML` in the children callback |
| `createRoot(el).render(<App />)` | `mount(App, el)` |
| React Testing Library | [`fia/testing`](../guide/testing.md) |

## State

`useState` gives a value and a setter. A signal is both: read `count.value`, write `count.value`. The new value is there on the next line, and so is the updated page.

```ts
const count = $(Mut(0));

button("Add two", () => {
  count.value++;
  count.value++;            // no updater function needed
  console.log(count.value); // 2, not the old value
});
```

`$(0)` without `Mut` can't be written: state is [read-only until you opt in](../guide/stores.md#immutable-by-default). For an object, name the keys that change. You replace nested values, as in React:

```ts
const profile = $({ id: 7, name: "Ada", tags: ["math"] }, "name", "tags");

profile.name = "Grace";
profile.tags = [...profile.tags, "navy"];
```

React waits until your handler ends and renders once. Fia updates after every write, so put writes that belong together in [`batch`](../guide/reactivity.md#batching).

## Pass signals, not values

This is the mistake React habits cause most. In React, `<p>{count}</p>` is run again with the new count. In Fia nothing runs again, so an element needs the signal:

```ts
const count = $(Mut(0)); // @hide
p(count);                            // ✅ updates
p($(() => `Count: ${count.value}`)); // ✅ updates
p(`Count: ${count.value}`);          // ❌ W104: always "Count: 0"
```

It also applies to a component's props. A prop that changes has the type `Signal<T>`, and the caller passes the signal:

```ts
function Price(props: { currency: string; amount: Signal<number> }) {
  return p($(() => `${props.amount.value} ${props.currency}`));
}

const amount = $(Mut(10));
Price({ currency: "EUR", amount });
```

[`fia-analyzer`](../guide/type-safety.md#fia-check) finds the wrong version at compile time. Turn it on before you start: it catches most of what a React reflex gets wrong.

## Elements appear where you call them

JSX makes a description you can keep in a variable and place later. An element function creates the element and appends it to the current parent, right then. To place something later, or to let a component decide where it goes, pass a function:

```tsx title="React"
<Panel icon={<Star />}>
  <p>Hello</p>
</Panel>
```

```ts title="Fia"
declare function Star(): void; // @hide
function Panel(props: { icon: () => void }, children: () => void) {
  return section(() => {
    props.icon();
    div({ class: "body" }, children);
  });
}

Panel({ icon: () => Star() }, () => {
  p("Hello");
});
```

## Conditions

An `if` in the component's body is decided once. Use [`Show`](../guide/control-flow.md#show) for a condition that changes. Its branch gets the value with `null` removed from the type:

```ts
type User = { name: string };
const session = $({ user: null as User | null }, "user");

Show(() => session.user, {
  then: (user) => p($(() => `Signed in as ${user.value.name}`)),
  else: () => p("Signed out"),
});
```

For more than two cases use [`Match`](../guide/control-flow.md#match), which doesn't compile until every case is handled.

An early `return` is a condition too: `if (!user) return <Login />` becomes a `Show` with an `else`.

## Lists

[`Each`](../guide/control-flow.md#each) needs no `key`: objects are recognized by identity. That has one consequence. In React, `{ ...task, done: true }` keeps the row, because its `key` is the same. In Fia a new object is a new row: the old one is removed and a new one is rendered, also when you pass a key function. If the old row had the keyboard focus, the focus is lost.

So decide per field:

- **It changes while the row is shown** (a checkbox, a counter, a text being edited): make the field a signal, like `done` in the example above.
- **It doesn't:** leave it a plain value, and replace the object when it does change.

## Effects

Most effects in a React app aren't needed here. Something computed from state is `$(() => …)`. Something that happens because of a click belongs in the click's handler. What is left is work outside the page: storage, timers, subscriptions.

```tsx title="React"
useEffect(() => {
  const id = setInterval(() => refresh(symbol), 5000);
  return () => clearInterval(id);
}, [symbol, refresh]);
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

- There is no dependency array. The effect runs again when a signal it read changes. To read one without that, use [`peek()` or `untrack`](../guide/reactivity.md#reading-without-tracking).
- It runs right away, while the component renders, not after paint. Code that measures the page goes in [`onMount`](../guide/elements.md#lifecycle).
- There is no Strict Mode, so nothing runs twice.

## Refs

An element function returns the element, typed. Inside its children callback you also get it as the first parameter:

```ts
section((el, onMount) => {
  const search = input({ type: "search", ariaLabel: "Search" });
  onMount(() => {
    search.focus();
    console.log(el.offsetHeight);
  });
});
```

## Forms

`value` and `checked` take a signal, and a handler writes it back, as in a controlled input. Three things differ:

- **React's `onChange` is `oninput`.** In Fia, `onchange` is the browser's event: for a text field it fires when the user leaves it.
- **A field isn't put back when the state didn't change.** If you clean up what the user types, write the result to the field too:

  ```ts
  const digits = $(Mut(""));

  input({
    type: "text",
    ariaLabel: "Amount",
    value: digits,
    oninput: (e) => {
      const clean = e.currentTarget.value.replace(/\D/g, "");
      e.currentTarget.value = clean; // "12a" → "12", also when digits was "12" already
      digits.value = clean;
    },
  });
  ```

- **A `select` takes `value` too**, also when its options load later. If no option has the value, it shows nothing, where React shows the first option:

  ```ts
  const size = $(Mut("m"));

  select({ ariaLabel: "Size", value: size, onchange: (e) => (size.value = e.currentTarget.value) }, () => {
    for (const s of ["s", "m", "l"]) option(s, { value: s });
  });
  ```

## Loading data

A fetch in `useEffect`, a data library or `use()` with `<Suspense>` all become [`resource`](../guide/reactivity.md#async-data). It aborts the old request when its source changes, and `Match` makes you handle loading and errors. [`fetchJson`](../guide/type-safety.md#requests) is `fetch()` with the `response.ok` check and the shape of the data built in; it takes a Zod or Valibot schema too:

```ts
interface User { readonly name: string }
const isUser = (value: unknown): value is User =>
  typeof value === "object" && value !== null && "name" in value && typeof value.name === "string";
const id = $(Mut(1));

const user = resource(id, (id, signal) => fetchJson(`/api/users/${id}`, isUser, { signal }));

Match(user, "status", {
  loading: () => p("Loading…"),
  ready: (u) => p($(() => u.value.data.name)),
  error: () => p("Couldn't load the user"),
});
```

There is no shared cache between components, as TanStack Query has. Create the resource where its users can all reach it: in a parent, in context or in a module.

## Shared state

Context works the same way, except that the value isn't reactive by itself: provide a signal or a store ([Context](../guide/components.md#context)). What you keep in Redux, Zustand or Jotai is a module that exports a store and the functions that change it:

```ts title="cart.ts"
interface Item { name: string; price: number }

export const cart = $({ items: [] as Item[] }, "items");
export const total = $(() => cart.items.reduce((sum, item) => sum + item.price, 0));
export const addItem = (item: Item) => {
  cart.items = [...cart.items, item];
};
```

Any component reads `cart.items` or `total` in a binding and follows it. There is no provider, selector or hook. On a server, a module is shared by every request, so state that belongs to one user goes in context there.

## Starting over with a new key

`<Profile key={userId} />` throws the old component away when the id changes. `Each` over a list of one does the same:

```ts
declare function Profile(props: { id: number }): void; // @hide
const userId = $(Mut(1));

Each(() => [userId.value], (id) => Profile({ id }));
```

Often you don't need it: pass the signal, and the parts that depend on it update.

## Move an app piece by piece

React and Fia can be on the same page, so you don't need one big rewrite. Fia needs no build plugin: [install it](../installation.md#install-the-package) next to React and write components in `.ts` files.

**1. Start with a leaf**, a component with no React components inside. This wrapper mounts it, and turns a prop into a signal:

```tsx title="React"
import { useEffect, useRef, useState } from "react";
import { $, Mut, mount } from "fia";
import { PriceChart } from "./price-chart"; // written in Fia

export function PriceChartHost({ symbol }: { symbol: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [current] = useState(() => $(Mut(symbol)));

  useEffect(() => {
    current.value = symbol;
  }, [current, symbol]);

  useEffect(() => {
    if (host.current) return mount(() => PriceChart({ symbol: current }), host.current);
  }, [current]);

  return <div ref={host} />;
}
```

`mount` returns the function that unmounts, which is what an effect returns.

**2. Move shared state.** Put it in Fia signals, and let the React components that are left read them through a hook:

```tsx title="React"
import { useSyncExternalStore } from "react";
import { $e, untrack, type Signal } from "fia";

export function useSignalValue<T>(signal: Signal<T>): Signal<T>["value"] {
  return useSyncExternalStore(
    (notify) =>
      $e(() => {
        signal.value; // follow this signal
        untrack(notify);
      }),
    () => signal.peek(),
    () => signal.peek(),
  );
}
```

**3. Move the parents.** A Fia component can hold a React one that isn't moved yet:

```tsx title="React"
import { createRoot } from "react-dom/client";
import { div, onCleanup } from "fia";
import { OldTable } from "./old-table"; // still React

export function OldTableHost() {
  return div((host) => {
    const root = createRoot(host);
    root.render(<OldTable />);
    onCleanup(() => root.unmount());
  });
}
```

**4. Mount the app with Fia** when only the root is left, and remove React.

> [!WARNING]
> While both are on the page, React's handlers run before Fia's. A React component that calls `stopPropagation()` keeps the event from every Fia handler inside it, because Fia listens on the document. The other way around has no effect: React has already handled the event.

React context doesn't reach into Fia components, or the other way around. Pass what they need as props, or share a module.

## What Fia doesn't have

Check these before you start:

- **A router or a full-stack framework.** A small app can [`Match` on the route](../guide/control-flow.md#strings). There is no replacement for Next.js or React Router. [Server rendering](../guide/server-rendering.md) and [hydration](../guide/server-rendering.md#on-the-client) are there, but streaming and server components aren't.
- **React's component libraries.** They only run in React. You can keep one in a host, as in step 3.
- **React Native.** Fia renders to the DOM.
- **Transitions and deferred values.** Updates are small and synchronous, and there is no scheduler.

## Before you're done

1. Search for `.value` passed straight to an element, and for destructured stores. [`fia-analyzer`](../guide/type-safety.md#fia-check) reports the first.
2. Look at every `$e`. If it writes a signal, it should probably be a `$(() => …)`.
3. Use the page with a keyboard. Fia's types and analyzer check [accessibility](../guide/accessibility.md) more strictly than React does, so expect them to report problems the old app had.
4. If a coding agent does the work, give it [the instructions for agents](../agents.md) first. Agents write React by habit.
