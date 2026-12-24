# 1. Your first app

In this tutorial you'll build a small task list, one idea at a time: elements, signals, stores, lists, components and effects. Each step ends with the complete code running live, so you can compare it with yours.

You need a project with Fia installed; [Installation](../installation.md#your-first-page) sets one up in two files. Then open `main.ts`.

## Elements are functions

Every HTML tag has a function with the same name. Calling it creates the element and appends it to the current parent:

```ts
import { body, h1, main, p } from "fia";

body(() => {
  main(() => {
    h1("My tasks");
    p("Nothing is reactive yet.");
  });
});
```

`body()` renders into the page's own `<body>`. Everything created inside its callback is appended to it, and every element takes a callback the same way: pass a **children callback** to nest, as `main()` does here, and everything created inside it is appended to the new element.

```ts
div({ class: "tasks" }, () => {
  h1("My tasks");
  ul(() => {
    li("Read the tutorial");
    li("Build something small");
  });
});
```

Every element accepts the same shapes: nothing, props, a children callback, or props followed by a children callback. Text elements such as `h1`, `p` and `li` also take their text first, as above. [Elements](../guide/elements.md) covers the full set.

## Static structure is plain code

Nothing here needs a special loop or condition. Fia doesn't re-run this code, so ordinary `for` and `if` are the right tools for structure that doesn't change:

```ts
const titles = ["Read the tutorial", "Build something small"];

ul(() => {
  for (const title of titles) {
    li(title);
  }
});
```

You'll reach for reactive versions (`Each`, `Show`) only when the structure depends on state that changes, in step 4.

## Mount the app

Wrap the UI in a function that returns its root element, and `mount` it into the page:

```ts
const App = () =>
  div({ class: "tasks" }, () => {
    h1("My tasks");
  });

const mounted = mount(App, "#app");
if (!mounted.ok) console.error(mounted.error.message);
```

`mount` clears the target, renders `App` and returns a `Result` of the unmount function when given a CSS selector (or the unmount function directly when given an `HTMLElement`). Unmounting removes the app and disposes everything it set up.

## The result

:::demo tutorial-1

Next, the list needs state: [2. State with signals](2-signals.md).
