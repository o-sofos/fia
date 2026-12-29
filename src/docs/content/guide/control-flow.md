# Control flow

`Show`, `Each` and `Match` change the **structure** of the page when state changes. Each drops a marker into the DOM and re-renders only its own region.

> [!TIP]
> Use them only for structure that depends on reactive state. For structure that's fixed once rendered, plain `if`, `for` and `forEach` are simpler and faster.

```ts
const items = ["Apple", "Banana", "Cherry"];
const showFooter = true;

ul(() => items.forEach((item) => li(item))); // static list: plain loop
if (showFooter) p("Thanks for visiting");     // static condition: plain if
```

## Show

`Show(when, render)` renders `render` while `when()` is truthy. With `{ then, else }`, it switches between two branches:

```ts
const loggedIn = $(Mut(false));

Show(loggedIn, () => p("Welcome back"));

Show(() => loggedIn.value, {
  then: () => button("Log out", () => (loggedIn.value = false)),
  else: () => button("Log in", () => (loggedIn.value = true)),
});
```

A branch re-renders only when the condition flips between truthy and falsy. Changes inside a branch flow through that branch's own bindings. When a branch is removed, its effects and cleanups are disposed.

### The shown value

The branch receives a signal of the value, **narrowed**: `null`, `undefined`, `false`, `0` and `""` are removed from its type, so a nullable value needs no `!`:

```ts
type User = { name: string; role: "admin" | "member" };
const session = $({ user: null as User | null }, "user");

Show(() => session.user, (user) => {
  p($(() => `Signed in as ${user.value.name}`)); // user: Signal<User>
});
```

It's a signal rather than a plain value because the branch doesn't re-render while the value stays truthy: when `session.user` changes to another user, bindings that read `user.value` update. After the branch is removed, the signal keeps its last value.

### Narrowing with a type predicate

Pass a type predicate before the branches to show only values it accepts, narrowed to the type it guards:

```ts
type User = { name: string; role: "admin" | "member" }; // @hide
const session = $({ user: null as User | null }, "user"); // @hide
type Admin = User & { role: "admin" };
const isAdmin = (u: User | null): u is Admin => u?.role === "admin";

Show(() => session.user, isAdmin, {
  then: (admin) => p($(() => `${admin.value.name} can manage users`)), // admin: Signal<Admin>
  else: () => p("Ask an admin for access"),
});
```

## Each

`Each(items, render, key?)` renders one block per item and keeps the blocks in sync with the array. `items` can be an array, a function that returns one, or a signal.

```ts
interface Todo { id: number; text: string } // @hide
const todos = $({ items: [] as Todo[] }, "items");

ul(() => {
  Each(() => todos.items, (todo) => {
    li(todo.text);
  });
});
```

### Keys

`Each` reconciles by key. Items whose key is still present keep their DOM nodes and aren't re-rendered, so their input state and running transitions are kept. Only new items render, and only removed items are disposed. A kept row that moves is re-inserted, which in browsers can drop focus inside it; rows that stay in place keep focus and scroll position.

Keys are automatic:

- **Objects** are keyed by identity. A new object (for example after `{ ...todo, done: true }`) is a new item.
- **Primitives** are keyed by value: `"apple"` and `42` are their own keys.

Pass a key function when the automatic keys collide: duplicate primitive values, or the same object listed more than once. Keys must be unique.

```ts
interface Todo { id: number; text: string } // @hide
const todos = $({ items: [] as Todo[] }, "items"); // @hide
Each(
  () => todos.items,
  (todo) => li(todo.text),
  (todo) => todo.id,
);

const tags = ["new", "sale", "new"]; // duplicate primitive values
Each(tags, (tag) => span(tag), (tag, index) => `${tag}-${index}`);
```

The key function isn't tracked: `Each` re-runs when the array changes, not when a field the key reads changes. Key by something that stays the same for the item's lifetime, such as an id.

With a key function, an item whose key matches but whose object changed is re-rendered, so rows never show stale data. This means a key function doesn't keep rows for refetched data: objects recreated from a server response re-render even when their ids match. To keep those rows, keep the objects that didn't change (reuse the previous object for an id whose fields are the same).

> [!NOTE]
> The `index` argument is the item's position when its row rendered. Rows that are kept aren't re-rendered when they move, so don't use `index` to identify an item later; use the item or its id.

| Good keys | Bad keys |
|---|---|
| `(item) => item.id` | `(item, index) => index` (rows follow positions, not items) |
| `(item) => item.uuid` | `() => Math.random()` (nothing is ever reused) |
| `(item) => item.category + "/" + item.slug` | `(item) => item.category` (collides) |

Reconciliation moves the fewest nodes it can (it keeps the longest run of items already in order). Adding or removing one item among thousands touches one row.

To highlight the selected row of a long list, use [`selector`](reactivity.md#selection-one-value-many-keys): a selection change then updates two rows, not every row.

## Match

`Match(value, cases)` renders the case that matches the current value, and returns a signal of that case's result. `value` is a signal or a function. Matching is checked like a `switch` over a union:

- Case names must be values of the matched type. A misspelled case is a compile error.
- A finite union (`"a" | "b"`, `boolean`, `0 | 1 | 2`, `T | null`) must handle every value, unless `_` handles the rest. A missing case is a compile error that names it.
- Open types (`string`, `number`) always need `_`.
- The result type is the union of what the cases return.

### Unions

```ts
type Status = "idle" | "loading" | "error";
const status = $(Mut<Status>("idle"));

Match(status, {
  idle: () => p("Ready"),
  loading: () => p("Loading…"),
  error: () => p("Something went wrong"),
});

// @ts-expect-error
Match(status, { idle: () => p("Ready"), loading: () => p("…") }); // ❌ property 'error' is missing
```

### Strings

A plain `string` is open, so `_` is required:

```ts
declare function Home(): HTMLElement; // @hide
declare function Docs(): HTMLElement; // @hide
declare function NotFound(): HTMLElement; // @hide
const route = $(Mut("#home"));

Match(route, {
  "#home": () => Home(),
  "#docs": () => Docs(),
  _: () => NotFound(),
});
```

### Booleans

Booleans are matched by name:

```ts
const online = $(Mut(true));

const label = Match(online, {
  true: () => "Online",
  false: () => "Offline",
}); // Signal<string>
```

### Numbers and ranges

Besides exact values, number cases can be comparisons (`"<18"`, `">=65"`) or ranges: `"18..64"` is inclusive, and interval notation picks each end with `[`/`]` (inclusive) or `(`/`)` (exclusive). Exact values are tried first, then patterns in the order written. A malformed pattern is a compile error.

```ts
const age = $(Mut(25));

Match(age, {
  "<13": () => "Child",
  "[13..18)": () => "Teen",
  "[18..65)": () => "Adult",
  _: () => "Senior",
});
```

### Discriminated unions

Pass the name of the tag field before the cases. Each case receives a signal of its own member, so its fields are typed without casts:

```ts
type Load =
  | { status: "loading" }
  | { status: "ready"; items: string[] }
  | { status: "error"; message: string };

declare const load: Signal<Load>; // @hide
Match(load, "status", {
  loading: () => p("Loading…"),
  ready: (s) => ul(() => s.value.items.forEach((item) => li(item))),
  error: (s) => p(s.value.message),
});
```

`load` can be any signal or function that returns a `Load`, including a store field: `Match(() => page.load, "status", { … })`, where `page.load` holds the union ([Unions](stores.md#unions)). [Loading data](../examples.md#loading-data) shows the pattern.

When the value changes to a different tag, the case switches. Replace the value to change its tag (`page.load = { status: "ready", items }`); don't change the tag of an object in place.

### The case's value

Every case receives a signal of the matched value, narrowed to that case (`_` receives the full type). A case re-renders only when the **matched case** changes, so read the signal inside a binding to follow changes within the same case:

```ts
const age = $(Mut(25)); // @hide
Match(age, {
  "[18..65)": (a) => p($(() => `Adult, ${a.value}`)), // updates as age changes within 18..64
  _: (a) => p(a),
});
```

### Match as a value

Because `Match` returns a signal, it works anywhere a reactive value does. It still drops its markers into the current parent where it's called, so call it inside the element it belongs to:

```ts
const score = $(Mut(10));

p({
  textContent: Match(score, {
    10: () => "Perfect score!",
    0: () => "Maybe next time…",
    _: (s) => `Score: ${s.value}`,
  }),
});
```

## Catch

`Catch(render, fallback)` is an error boundary. If `render` throws, or an effect, binding or control-flow block inside it throws later, the content is disposed and `fallback(error, reset)` renders in its place. `reset()` tries the content again:

```ts
type Point = { x: number; y: number };
declare function Chart(points: Point[]): void; // @hide
const data = $({ points: [] as Point[] }, "points");

Catch(
  () => Chart(data.points),
  (error, reset) =>
    div({ class: "error" }, () => {
      p(`The chart failed: ${String(error)}`);
      button("Try again", reset);
    }),
);
```

- The nearest boundary handles the error. An error thrown by a fallback goes to the next `Catch` up.
- Without a boundary, an error thrown during an update propagates to the code that wrote the signal, as before.
- Event handlers, timers and promise callbacks run outside the render tree, so `Catch` doesn't see their errors. Handle those where they happen; for requests, [`resource`](reactivity.md#async-data) turns failures into its `error` state.
- [`fia-analyzer`](type-safety.md) checks the content and the fallback, and takes them for two states of the page that are never there together. What has to be there always, such as a label or the button in a clickable card, may be in the content, but then the fallback needs its own.

## Portal

`Portal(target, render)` renders content into another element, typically `document.body` for modals, toasts and menus that must escape `overflow: hidden` or a stacking context. The content still belongs to the component that rendered it: it sees that component's [context](components.md#context), and it's removed when the component is. Events are the exception: they go up through the document, so a handler around the `Portal` doesn't hear them. Put the handler inside ([W117](../errors.md#w117)).

```ts
const ui = $({ open: false }, "open");

button("Open", () => (ui.open = true));
Show(() => ui.open, () => {
  Portal(document.body, () =>
    div({ class: "modal", role: "dialog", ariaModal: true, ariaLabel: "Example" }, () => {
      p("Rendered at the end of <body>");
      button("Close", () => (ui.open = false));
    }),
  );
});
```

`target` can also be a selector string, in which case `Portal` returns a `Result<void, FiaError<"E103">>` ([E103](../errors.md#e103) when nothing matches). Passing an `Element` returns `void`.
