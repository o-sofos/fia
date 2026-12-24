# 2. State with signals

A **signal** holds a value and remembers who reads it. When the value changes, everything that read it updates, and nothing else does.

## Create a signal

`$()` creates one. Signals are **read-only by default**; wrap the initial value in `Mut()` to get a signal you can write:

```ts
const title = $("My tasks"); // Signal<string>: read-only
const draft = $(Mut(""));    // WritableSignal<string>

draft.value = "Buy milk";    // ✅
// @ts-expect-error
title.value = "Other";       // ❌ compile error, and it throws at runtime
```

Read-only by default makes every place that changes state explicit. You'll see the same rule for objects in the next step.

## Show a signal

Pass a signal where an element expects text or a prop value, and Fia keeps that spot up to date:

```ts
const draft = $(Mut(""));

p(draft);                                 // text follows the signal
input({ ariaLabel: "Task", value: draft }); // so does the value property
```

## Derive values

`$(() => …)` creates a **computed** signal from other signals. It recalculates when something it read changes, and only when you read it:

```ts
const draft = $(Mut(""));
const length = $(() => draft.value.trim().length);
const message = $(() => (length.value === 0 ? "Type a task above." : `Next up: ${draft.value.trim()}`));

p(message);
```

Prefer a computed signal to a hand-built string: it's cached, and it can't drift out of date.

## Handle events

Event handlers are props named `on` + the event: `onclick`, `oninput`, `onsubmit`, and so on. They're typed per element, so `e.currentTarget` is the element itself:

```ts
const draft = $(Mut(""));

input({
  type: "text",
  ariaLabel: "New task",
  value: draft,
  oninput: (e) => (draft.value = e.currentTarget.value), // e.currentTarget: HTMLInputElement
});
```

Together, `value: draft` and `oninput` form a two-way binding: explicit, and no magic.

## The result

The input below drives two computed values. Only the two paragraphs update as you type; `App` itself ran once.

:::demo tutorial-2

Next: one signal per value doesn't scale to a whole app. [3. Stores and immutability](3-stores.md) groups state into an object.
