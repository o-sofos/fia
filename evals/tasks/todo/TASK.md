# Task: todo list

Build a todo list in `src/App.ts` with Fia (`@fia/core`). Use only the Fia docs (https://o-sofos.github.io/fia/llms-full.txt) and the installed package.

Export exactly this function, and keep `mount(App, "#app")` in `src/main.ts` working:

```ts
export function App(): HTMLElement;
```

## Behaviour

1. A form with a text input labelled **New todo** (a `<label>` tied to it). Submitting the form adds a todo with the input's trimmed text and clears the input. Empty or whitespace-only text adds nothing.
2. Each todo is an `<li>` containing a checkbox labelled with the todo's text (wrap both in a `<label>`, or tie them with `for`/`id`) and a button **Delete** that removes it. Checking the box marks the todo done.
3. Three filter buttons, **All**, **Active** and **Done**, show all todos, those not done, or those done. The selected filter's button has `aria-pressed="true"`, the others `aria-pressed="false"`. **All** is selected at first.
4. A counter shows how many todos are not done: `1 item left`, `2 items left`, `0 items left`.
5. A button **Clear done** removes every done todo. It's disabled when no todo is done.

## Done when

- `bun run check` passes (strict type-check and your tests).
- Unmounting the app disposes everything it created (test it with `expectNoLeaks` from `@fia/core/testing`).
- No `any`, `as any`, `@ts-ignore` or `@ts-expect-error` in your code.
