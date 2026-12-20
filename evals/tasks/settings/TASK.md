# Task: reader settings

Build a reader-settings panel in `src/App.ts` with Fia (`@fia/core`). Use only the Fia docs (https://o-sofos.github.io/fia/llms-full.txt) and the installed package.

Export exactly this function, and keep `mount(App, "#app")` in `src/main.ts` working:

```ts
export function App(): HTMLElement;
```

## Behaviour

1. A heading **Reader settings**.
2. The text `Font size: 16px` shows the current font size, 16 at first. Buttons **Smaller** and **Larger** change it by 2, staying within 12 to 24: **Smaller** is disabled at 12 and **Larger** at 24.
3. A checkbox labelled **Dark mode**, off at first.
4. A preview paragraph with the text `The quick brown fox jumps over the lazy dog.` Its inline `font-size` style is the current size (`18px`), and it has the class `dark` while dark mode is on.
5. The settings are saved to `localStorage` under the key `reader-settings`, as JSON like `{"fontSize":18,"dark":true}`, whenever they change. The app starts from the saved settings when there are any. Saved data that isn't valid (not JSON, missing fields, a size outside 12 to 24 or not a multiple of 2) is ignored: the app starts from the defaults.
6. A button **Reset** restores the defaults (16, dark mode off), and saves them.

## Done when

- `bun run check` passes (strict type-check, Fia's check and your tests).
- Unmounting the app disposes everything it created (test it with `expectNoLeaks` from `@fia/core/testing`).
- No `any`, `as any`, `@ts-ignore` or `@ts-expect-error` in your code.
