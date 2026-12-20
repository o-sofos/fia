# Task: async search list

Build a searchable user list in `src/App.ts` with Fia (`@fia/core`). Use only the Fia docs (https://o-sofos.github.io/fia/llms-full.txt) and the installed package.

Export exactly this function, and make `src/main.ts` mount it with a `search` that filters a hard-coded list after a short delay:

```ts
export function App(props: { search: (query: string, signal: AbortSignal) => Promise<string[]> }): HTMLElement;
```

## Behaviour

1. A text input labelled **Search** (a `<label>` tied to it), empty at first.
2. On mount, call `search("", signal)` once. Each time the input's value changes (an `input` event), call `search(value, signal)` with the new value right away (no debounce).
3. Only the latest call counts: starting a new search aborts the previous call's `AbortSignal`, and a result that arrives for an older call is never shown.
4. While a call is pending, show `Loading…`.
5. When it resolves, show each name as an `<li>` in a `<ul>`, in the order returned. An empty result shows `No results` instead.
6. When it rejects, show `Something went wrong` and a button **Retry** that calls `search` again with the current value.
7. Unmounting aborts the call in flight.

## Done when

- `bun run check` passes (strict type-check and your tests).
- Unmounting the app disposes everything it created (test it with `expectNoLeaks` from `@fia/core/testing`).
- No `any`, `as any`, `@ts-ignore` or `@ts-expect-error` in your code.
