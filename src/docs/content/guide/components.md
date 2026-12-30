# Components

A component is a function that creates elements. There's no component type, no lifecycle class and no re-render: the function runs once, and its bindings keep the DOM current.

```ts
function Greeting(props: { name: string }) {
  return p(`Hello, ${props.name}!`);
}

div(() => {
  Greeting({ name: "Ada" });
  Greeting({ name: "Grace" });
});
```

## Conventions

- **Name components in PascalCase** so they read differently from element functions.
- **Take one typed `props` object** (or a few plain arguments for very small components).
- **Return the root element.** Callers can keep a reference, and `mount` needs one.
- **Accept signals for values that change**, and plain values for those that don't. The type says which: `Signal<T>` to read, `WritableSignal<T>` to read and write. Passing a read-only signal where a `WritableSignal<T>` is asked for is a compile error.

```ts
function Field(props: { label: string; value: WritableSignal<string>; error?: Signal<string> }) {
  return label({ class: "field" }, () => {
    span(props.label);
    input({ value: props.value, oninput: (e) => (props.value.value = e.currentTarget.value) });
    if (props.error) {
      const error = props.error;
      Show(() => error.value !== "", () => small({ class: "error", textContent: error }));
    }
  });
}
```

### Values or signals

To accept either a plain value or a signal, type the prop as `MaybeSignal<T>` and pass it straight to an element, which handles both. When you need to tell them apart in your own code, use `isSignal`:

```ts
function Badge(props: { count: MaybeSignal<number> }) {
  const { count } = props;
  const label = isSignal(count) ? $(() => `${count.value} new`) : `${count} new`;
  return span({ class: "badge" }, () => {
    span(label);
  });
}

Badge({ count: 3 });
Badge({ count: $(Mut(0)) });
```

## Children

A layout component takes a callback and calls it where the content goes, just like the element functions do. [`fia-analyzer`](type-safety.md#fia-check) follows it, so content that isn't allowed where the component puts it is an error at compile time:

```ts
function Card(props: { title: string }, children: () => void) {
  return section({ class: "card" }, () => {
    h2({ class: "card-title", textContent: props.title });
    div({ class: "card-body" }, children);
  });
}

Card({ title: "Profile" }, () => {
  p("Ada Lovelace");
  button("Edit", () => console.log("edit"));
});
```

## Local state and events up

State a component alone uses lives inside it. To report changes, take callbacks:

```ts
function Counter(props: { onChange?: (n: number) => void }) {
  const count = $(Mut(0));
  const set = (n: number) => {
    count.value = n;
    props.onChange?.(n);
  };
  return div({ class: "counter" }, () => {
    button("−", { ariaLabel: "One less", onclick: () => set(count.value - 1) });
    span(count);
    button("+", { ariaLabel: "One more", onclick: () => set(count.value + 1) });
  });
}
```

Shared state can live in a module, a store passed down as a prop, or a signal created by the parent. For values many components deep in the tree need (the signed-in user, a theme, a service), use context.

## Context

`createContext` makes a typed key. `provide(key, value, fn)` sets the value for everything `fn` renders, however deep, and `useContext(key)` reads the nearest one:

```ts
type User = { name: string };
const UserContext = createContext<User>("User");                        // returns User | undefined
const ThemeContext = createContext<"light" | "dark">("Theme", "light"); // has a default

function Greeting() {
  const user = useContext(UserContext); // User | undefined
  return p(user ? `Hello, ${user.name}` : "Hello, guest");
}

provide(UserContext, { name: "Ada" }, () => {
  div(() => {
    Greeting();
    p(useContext(ThemeContext)); // "light": nothing provides it, so the default
  });
});
```

- A context with a default always returns `T`. A context without a default returns `T | undefined`, so a missing provider is handled in the types rather than throwing at run time.
- An inner `provide` of the same key overrides it for its subtree. Content rendered later by `Show`, `Each` and `Match`, and effects as they re-run, see the values provided where they were created.
- Call `useContext` while rendering: in a component's body or a children callback. Event handlers, timers and computeds run outside the tree; read the value during render and use it there.
- The value itself isn't reactive. To share changing state, provide a signal or a store and read it in bindings.

## Cleanup

Bindings, effects and control-flow blocks a component creates are owned by the scope that rendered it, and disposed with it. For resources the component starts itself, register a cleanup:

```ts
function Clock() {
  const now = $(Mut(new Date().toLocaleTimeString()));
  const id = setInterval(() => (now.value = new Date().toLocaleTimeString()), 1000);
  onCleanup(() => clearInterval(id));
  return time(now);
}

const visible = $(Mut(true));
Show(visible, () => Clock()); // hiding the clock stops its timer
```

## Factories

Components are values, so ordinary functional patterns apply:

```ts
const buttonVariant = (className: string) => (text: string, onclick: () => void) =>
  button({ class: className, textContent: text, onclick });

const PrimaryButton = buttonVariant("btn primary");
const DangerButton = buttonVariant("btn danger");

div(() => {
  PrimaryButton("Save", () => console.log("save"));
  DangerButton("Delete", () => console.log("delete"));
});
```

## Components in a package

Components are functions, so sharing them takes nothing special: export them, and publish the package. Its declaration files don't say what a component renders, though, so publish the [summary](type-safety.md#fia-check-packages) that `fia-analyzer --components` writes too. Then a mistake in how an app calls your component, such as a button without a name, fails the app's check instead of reaching its users.

## Mounting an app

The top-level component goes to [`mount`](../installation.md#mounting), which gives the whole app one root scope and returns `unmount`:

```ts
declare function Header(): HTMLElement; // @hide
declare function Main(): HTMLElement; // @hide
const App = () =>
  div({ class: "app" }, () => {
    Header();
    Main();
  });

const mounted = mount(App, "#app");
if (!mounted.ok) console.error(mounted.error.message);
```
