# 5. Components

A component in Fia is a function that creates elements. There's no base class, no special return type and no hooks to order correctly: the function runs once, and the bindings it creates keep the DOM up to date.

## Extract a component

Move a piece of UI into a function and pass what it needs as an argument. Typing the argument gives you a typed "props" object for free:

```ts
interface Task { id: number; title: string; done: boolean } // @hide
function TaskItem(props: { task: Task; onToggle: () => void; onRemove: () => void }) {
  const { task } = props;
  return li({ class: task.done ? "done" : "" }, () => {
    input({ type: "checkbox", ariaLabel: `Done: ${task.title}`, checked: task.done, onchange: props.onToggle });
    span(task.title);
    button({ textContent: "×", ariaLabel: `Delete ${task.title}`, onclick: props.onRemove });
  });
}
```

**Return the root element.** Callers can then hold a reference to it, and `mount` needs it.

Destructuring `props` is fine here because `task` is a plain value that never changes for this row. If a prop is a signal, pass the signal itself and read `.value` inside a binding.

## Local state

A component can own state. `TaskInput` keeps its own draft, and reports new titles through a callback:

```ts
function TaskInput(props: { onAdd: (title: string) => void }) {
  const draft = $(Mut(""));
  return form(
    {
      onsubmit: (e) => {
        e.preventDefault();
        const title = draft.value.trim();
        if (title) props.onAdd(title);
        draft.value = "";
      },
    },
    () => {
      input({ type: "text", ariaLabel: "New task", value: draft, oninput: (e) => (draft.value = e.currentTarget.value) });
      button({ type: "submit", textContent: "Add" });
    },
  );
}
```

State lives where it's used. Each `TaskInput` gets its own `draft` because each call creates one.

## Pass signals down

To let a child both read and write shared state, pass the signal. Its type documents the contract: `Signal<T>` to read, `WritableSignal<T>` to write.

```ts
type Filter = "all" | "active" | "done"; // @hide
function FilterBar(props: { filter: WritableSignal<Filter> }) {
  return div({ class: "filters" }, () => {
    for (const f of ["all", "active", "done"] as const) {
      button({
        textContent: f,
        class: $(() => (props.filter.value === f ? "active" : "")),
        onclick: () => (props.filter.value = f),
      });
    }
  });
}
```

## Layout components

A wrapper takes a children callback and calls it where the content belongs, the same convention the element functions use:

```ts
function Card(title: string, children: () => void) {
  return section({ class: "card" }, () => {
    h1(title);
    children();
  });
}

Card("My tasks", () => {
  p("Anything created here lands inside the card.");
});
```

## The result

The same app, now as small functions. Behaviour is unchanged.

:::demo tutorial-5

Next: saving tasks across reloads, in [6. Effects and cleanup](6-effects.md).
