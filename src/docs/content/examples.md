# Examples

Small, complete patterns. Each one type-checks against the current version of Fia.

## Counter

```ts
const count = $(Mut(0));

div(() => {
  button("−", { ariaLabel: "One less", onclick: () => count.value-- });
  span(count);
  button("+", { ariaLabel: "One more", onclick: () => count.value++ });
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

label("Your name", { htmlFor: "name" });
input({ id: "name", type: "text", value: name, oninput: (e) => (name.value = e.currentTarget.value) });
p($(() => `Hello, ${name.value || "stranger"}!`));
```

## Conditional classes

```ts
const active = $(Mut(false));

button({
  textContent: "Toggle",
  class: { btn: true, active },
  ariaPressed: active,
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
    label("Email", { htmlFor: "email" });
    input({ id: "email", type: "email", autocomplete: "email", value: $(() => form$.email), oninput: (e) => (form$.email = e.currentTarget.value) });
    label("Password", { htmlFor: "password" });
    input({ id: "password", type: "password", autocomplete: "current-password", value: $(() => form$.password), oninput: (e) => (form$.password = e.currentTarget.value) });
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
    ariaLabel: "New task",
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

A literal union for the active tab makes `Match` check that every tab has content. Tab goes to the active tab, and the arrow keys move between tabs, as people expect of a tab list ([W248](errors.md#w248)):

```ts
const tabs = ["Home", "About", "Contact"] as const;
type Tab = (typeof tabs)[number];
const active = $(Mut<Tab>("Home"));

function onArrow(e: KeyboardEvent) {
  const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
  const next = tabs.at((tabs.indexOf(active.value) + step) % tabs.length);
  if (step === 0 || next === undefined) return;
  active.value = next;
  const tab = query(`button#tab-${next}`);
  if (tab.ok) tab.value.focus();
}

div(() => {
  div({ role: "tablist", ariaLabel: "Sections", onkeydown: onArrow }, () => {
    for (const tab of tabs) {
      button({
        role: "tab",
        id: `tab-${tab}`,
        textContent: tab,
        tabIndex: $(() => (active.value === tab ? 0 : -1)),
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

`resource` turns a request into a signal of `loading | ready | error`, and `Match` renders each state. Changing the search aborts the request in flight and starts a new one:

```ts
const isNames = (value: unknown): value is readonly string[] =>
  Array.isArray(value) && value.every((name) => typeof name === "string");

const query = $(Mut(""));

const users = resource(query, (q, signal) => fetchJson(`/api/users?q=${encodeURIComponent(q)}`, isNames, { signal }));

input({ type: "search", ariaLabel: "Search users", oninput: (e) => (query.value = e.currentTarget.value) });
button("Reload", () => users.refetch());

Match(users, "status", {
  loading: () => p("Loading…"),
  ready: (u) => ul(() => u.value.data.forEach((name) => li(name))),
  error: (u) => p({ class: "error", textContent: $(() => explain(u.value.error)) }),
});

function explain(error: FetchError): string {
  switch (error.kind) {
    case "network": return "Check your connection.";
    case "timeout": return "The server took too long.";
    case "status": return error.code >= 500 ? "The server has a problem. Try again later." : "This search doesn't work.";
    case "aborted": return "Stopped.";
    case "invalid-request": case "not-json": case "wrong-shape": return "Something is wrong on our side.";
  }
}
```

[Requests](guide/type-safety.md#requests) lists every way one can fail, and what each failure holds.

For state that isn't a request, the same shape works by hand: hold a discriminated union in a store field and replace it as things change ([Unions](guide/stores.md#unions)).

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
