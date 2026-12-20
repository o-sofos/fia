# Examples

Small, complete patterns. Each one type-checks against the current version of Fia.

## Counter

```ts
const count = $(Mut(0));

div(() => {
  button("−", () => count.value--);
  span(count);
  button("+", () => count.value++);
});
```

## Toggle

```ts
const open = $(Mut(false));

button({
  textContent: $(() => (open.value ? "Hide details" : "Show details")),
  ariaExpanded: $(() => (open.value ? "true" : "false")),
  onclick: () => (open.value = !open.value),
});
Show(open, () => p("Here are the details."));
```

## Input binding

```ts
const name = $(Mut(""));

input({ type: "text", placeholder: "Your name", value: name, oninput: (e) => (name.value = e.currentTarget.value) });
p($(() => `Hello, ${name.value || "stranger"}!`));
```

## Conditional classes

```ts
const active = $(Mut(false));

button({
  textContent: "Toggle",
  class: { btn: true, active },
  onclick: () => (active.value = !active.value),
});
```

## Form with a store

```ts
const form$ = $({ email: "", password: "" }, "email", "password");
const valid = $(() => form$.email.includes("@") && form$.password.length >= 8);

form(
  {
    onsubmit: (e) => {
      e.preventDefault();
      console.log({ ...form$ }); // a plain snapshot, not the proxy
    },
  },
  () => {
    input({ type: "email", value: $(() => form$.email), oninput: (e) => (form$.email = e.currentTarget.value) });
    input({ type: "password", value: $(() => form$.password), oninput: (e) => (form$.password = e.currentTarget.value) });
    button({ type: "submit", textContent: "Sign in", disabled: $(() => !valid.value) });
  },
);
```

## Derived totals

```ts
const cart = $({ price: 100, quantity: 2 }, "quantity");
const total = $(() => cart.price * cart.quantity);

div(() => {
  p($(() => `${cart.quantity} × $${cart.price} = $${total.value}`));
  button("Add one", () => cart.quantity++);
});
```

## Theme switch

```ts
type Theme = "light" | "dark";
const theme = $(Mut<Theme>("light"));

div(
  {
    style: {
      background: Match(theme, { light: () => "#fff", dark: () => "#111" }),
      color: Match(theme, { light: () => "#111", dark: () => "#eee" }),
      padding: "2rem",
    },
  },
  () => {
    button("Toggle theme", () => (theme.value = theme.value === "dark" ? "light" : "dark"));
  },
);
```

## Todo list

```ts
interface Todo {
  id: number;
  text: string;
}

const state = $({ draft: "", nextId: 1, todos: [] as Todo[] }, "draft", "nextId", "todos");

const add = () => {
  const text = state.draft.trim();
  if (!text) return;
  batch(() => {
    state.todos = [...state.todos, { id: state.nextId++, text }];
    state.draft = "";
  });
};

div(() => {
  input({
    value: $(() => state.draft),
    oninput: (e) => (state.draft = e.currentTarget.value),
    onkeydown: (e) => e.key === "Enter" && add(),
  });
  button("Add", add);
  ul(() => {
    Each(() => state.todos, (todo) => {
      li(() => {
        span(todo.text);
        button({ textContent: "×", ariaLabel: `Remove ${todo.text}`, onclick: () => (state.todos = state.todos.filter((t) => t.id !== todo.id)) });
      });
    });
  });
});
```

## Tabs

A literal union for the active tab makes `Match` check that every tab has content:

```ts
const tabs = ["Home", "About", "Contact"] as const;
type Tab = (typeof tabs)[number];
const active = $(Mut<Tab>("Home"));

div(() => {
  div({ role: "tablist", ariaLabel: "Sections" }, () => {
    for (const tab of tabs) {
      button({
        role: "tab",
        textContent: tab,
        ariaSelected: $(() => (active.value === tab ? "true" : "false")),
        onclick: () => (active.value = tab),
      });
    }
  });
  Match(active, {
    Home: () => p("Welcome home."),
    About: () => p("About Fia."),
    Contact: () => p("Write to us."),
  });
});
```

## Loading data

Model the request as a discriminated union, derive it from plain state, and match on its tag:

```ts
type Users =
  | { status: "loading" }
  | { status: "ready"; names: string[] }
  | { status: "error"; message: string };

// The raw parts of the request...
const request = $({ done: false, names: [] as string[], error: "" }, "done", "names", "error");

// ...and the union, derived: each status carries exactly its own fields
const users = $((): Users => {
  if (request.error) return { status: "error", message: request.error };
  if (!request.done) return { status: "loading" };
  return { status: "ready", names: [...request.names] };
});

fetch("/api/users")
  .then((r) => r.json() as Promise<string[]>)
  .then((names) =>
    batch(() => {
      request.names = names;
      request.done = true;
    }),
  )
  .catch((e: unknown) => (request.error = String(e)));

Match(users, "status", {
  loading: () => p("Loading…"),
  ready: (u) => ul(() => u.value.names.forEach((name) => li(name))),
  error: (u) => p({ class: "error", textContent: $(() => `Failed: ${u.value.message}`) }),
});
```

## Modal dialog

The native `dialog` element handles focus, Escape and the backdrop:

```ts
const modal = dialog({ ariaLabel: "Confirm" }, (el) => {
  p("Delete this item?");
  button("Cancel", () => el.close());
  button("Delete", () => {
    console.log("deleted");
    el.close();
  });
});

button("Delete…", () => modal.showModal());
```

## Timer with cleanup

```ts
function Stopwatch() {
  const seconds = $(Mut(0));
  const running = $(Mut(false));

  $e(() => {
    if (!running.value) return;
    const id = setInterval(() => seconds.value++, 1000);
    onCleanup(() => clearInterval(id));
  });

  return div(() => {
    span($(() => `${seconds.value}s`));
    button({ textContent: $(() => (running.value ? "Stop" : "Start")), onclick: () => (running.value = !running.value) });
  });
}
```
