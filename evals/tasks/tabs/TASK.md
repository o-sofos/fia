# Task: product tabs

Build a tab widget in `src/App.ts` with Fia (`@fia/core`). Use only the Fia docs (https://o-sofos.github.io/fia/llms-full.txt) and the installed package.

Export exactly this function, and keep `mount(App, "#app")` in `src/main.ts` working:

```ts
export function App(): HTMLElement;
```

## Behaviour

1. A heading **Desk lamp**, then three tabs named **Overview**, **Specs** and **Reviews**, with these panels:
   - Overview: `A lamp for late nights.`
   - Specs: `9 W, 2700 K, 1.2 kg.`
   - Reviews: `Bright enough, and it stays put.`
2. **Overview** is selected at first. Only the selected tab's panel shows.
3. The widget follows the [ARIA tabs pattern](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/) with automatic activation:
   - the roles `tablist`, `tab` and `tabpanel`; the tab list has a name; `aria-selected` says which tab is selected, `aria-controls` points at its panel, and the panel is named by its tab
   - only the selected tab is in the tab order (`tabindex` 0, the rest −1)
   - Right and Left arrow move to the next and previous tab, wrapping around; Home and End go to the first and last. Moving focuses the tab and selects it.
4. Clicking a tab selects it.

## Done when

- `bun run check` passes (strict type-check, Fia's check and your tests).
- Unmounting the app disposes everything it created (test it with `expectNoLeaks` from `@fia/core/testing`).
- No `any`, `as any`, `@ts-ignore`, `@ts-expect-error` or `@fia-allow` in your code.
