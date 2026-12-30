# Introduction

Fia is a small library for building reactive user interfaces in TypeScript. You describe the DOM with plain functions (`div`, `button`, `ul`, …), keep state in signals, and Fia updates exactly the nodes that read the state that changed.

```ts
import { $, Mut, button, div, p } from "fia";

const count = $(Mut(0));

div(() => {
  p($(() => `Clicked ${count.value} times`));
  button("Click me", () => count.value++);
});
```

There's no JSX to compile, no virtual DOM to diff and no component re-render. The `p` above holds one binding to `count`; a click updates that one text node and nothing else runs.

> [!WARNING]
> Fia is under active development. APIs may change between minor versions until 1.0.

## Why Fia

- **Plain functions.** Elements are functions, components are functions, and static structure is ordinary `if` and `for`. Nothing to compile, nothing to learn twice.
- **Fine-grained reactivity.** `$()` creates signals, computed values and stores. Effects track what they read and re-run only when that changes.
- **Immutable by default.** State is read-only until you opt in, with `Mut()` or by naming the keys that may change. The types and the runtime both enforce it. See [Stores and immutability](guide/stores.md).
- **Error-first by default.** Expected failures return `Result<T, E>` (`ok`, `err`, `tryCatch`, `tryAsync`, `fetchJson`, `query`) instead of throwing, and `resource` carries typed errors straight into exhaustive `Match`. `fia-analyzer` and the VS Code extension catch discarded `Result` values (`W109`), `throw` (`W110`), `try`/`catch` (`W111`) and a `fetch()` whose failures nothing checks (`W126`) at compile time. See [Type safety](guide/type-safety.md#result).
- **A typed DOM.** Props, attributes, ARIA, CSS values, `<head>` metadata (`title`, `base`, `link`, `meta`, `style`, `script`), non-empty headings (`h1`–`h6`), `textarea`, `colgroup({ span })` and event handlers are typed per element. In an `input`'s `oninput`, `e.currentTarget` is an `HTMLInputElement`.
- **Zero-overhead DOM & nesting validation.** `fia-analyzer` enforces valid HTML5/SVG parent–child and ancestor–descendant nesting (`W114`), implicit `<head>` scopes (`W113`), heading order (`W210`), and nested interactive controls (`W223`) at compile time — including through helper functions — preventing parser rewrites, hydration mismatches (`W108`), and broken markup with zero production runtime cost.
- **Exhaustive control flow.** `Match` checks at compile time that every member of a union is handled.
- **Accessible by default.** The types reject images without `alt`, empty headings, and invalid ARIA; development builds audit every render against WCAG 2.2 AA (including page `<h1>` via `W234`); and `expectAccessible()` turns accessibility into a test. See [Accessibility](guide/accessibility.md).
- **Small, with no dependencies.** About 14.5 KB gzipped for everything and under 3 KB for signals alone. CI fails if a bundle outgrows its budget.

## How it works

Three ideas carry the library:

1. **Signals hold state.** Reading `signal.value` inside an effect, a computed value or a reactive prop subscribes to it; writing it notifies the subscribers.
2. **Elements append themselves.** Calling `div()` creates a `<div>` and appends it to the current parent. A children callback, `div(() => { … })`, makes the new element the parent of everything created inside it, so nesting in code is nesting in the DOM.
3. **Bindings, not re-renders.** When you pass a signal as text or as a prop, Fia binds that one property to it. Your component function runs once.

## Compared with other libraries

| | Fia | React | Solid | Svelte |
|---|---|---|---|---|
| Templates | Function calls | JSX | JSX | Compiled templates |
| Updates | Fine-grained signals | Re-render and diff a virtual DOM | Fine-grained signals | Compiled fine-grained updates |
| Build step | None required | JSX transform | JSX compiler | Compiler |
| Changing state | Read-only unless opted in | `setState` with new values | Setter functions | Assigning to `$state` |
| Error handling | `Result<T, E>` + compile-time `W109`–`W111`, `W126` | Exceptions + ErrorBoundary | Exceptions + ErrorBoundary | Exceptions + `<svelte:boundary>` |
| DOM nesting checks | Compile-time `W113`–`W114`, `W210`, `W223` (0 B runtime) | Dev-only runtime warnings | None built in | Limited compiler checks |

## Where to go next

- New to Fia? Start the [tutorial](tutorial/1-first-app.md): it builds a small app in six steps.
- Setting up a project? See [Installation](installation.md).
- Coming from another framework? There is a guide for [React](migrate/from-react.md), [Vue](migrate/from-vue.md) and [Solid](migrate/from-solid.md): what each thing is called here, which habits to drop, and how to move an app piece by piece.
- Looking for a function? The [API reference](../../../docs/api.md) lists every export.
