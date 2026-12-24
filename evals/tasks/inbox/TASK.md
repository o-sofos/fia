# Task: inbox

Build an inbox in `src/App.ts` with Fia (`@fia/core`). Use only the Fia docs (https://o-sofos.github.io/fia/llms-full.txt) and the installed package.

Export exactly this function and type, and keep `mount(...)` in `src/main.ts` working by passing it a few messages of your own:

```ts
export interface Message {
  readonly id: string;
  readonly from: string;
  readonly subject: string;
  readonly body: string;
}
export function App(messages: readonly Message[]): HTMLElement;
```

## Behaviour

1. A heading **Inbox**, then a list (`ul`) with one `li` per message, in order, showing who it is from and its subject.
2. Clicking anywhere in a row, except on its Archive button, opens the message: its body shows in a paragraph below the list, and the row gets the class `open`. One message is open at a time. Before any is open, the paragraph says `Select a message.`
3. Each row has a button labelled `Archive <subject>` (for example `Archive Lunch on Friday?`), as its text or its accessible name. It removes the row and doesn't open it. If the message was open, the paragraph says `Select a message.` again.
4. The list has **one** click handler, on the `ul`, for opening and archiving, however many rows there are.
5. Everything a mouse can do works with a keyboard alone.
6. With no messages left, the text `Nothing here.` shows instead of the list.

## Done when

- `bun run check` passes (strict type-check, Fia's check and your tests).
- Unmounting the app disposes everything it created (test it with `expectNoLeaks` from `@fia/core/testing`).
- No `any`, `as any`, `@ts-ignore`, `@ts-expect-error` or `@fia-allow` in your code.
