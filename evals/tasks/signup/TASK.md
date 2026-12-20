# Task: signup form with validation

Build a signup form in `src/App.ts` with Fia (`@fia/core`). Use only the Fia docs (https://o-sofos.github.io/fia/llms-full.txt) and the installed package.

Export exactly this function, and make `src/main.ts` mount it with an `onSubmit` that logs the data:

```ts
export function App(props: { onSubmit: (data: { email: string; password: string }) => void }): HTMLElement;
```

## Behaviour

1. Three inputs, each with a `<label>` tied to it: **Email** (`type="email"`), **Password** and **Confirm password** (both `type="password"`).
2. Validation rules:
   - Email: matches `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`. Otherwise the error is `Enter a valid email`.
   - Password: at least 8 characters. Otherwise `At least 8 characters`.
   - Confirm password: equal to the password. Otherwise `Passwords don't match`.
3. A field's error is shown only after the user has typed in that field (an `input` event), and disappears as soon as the field is valid. Untouched fields show no error.
4. A submit button **Sign up** is disabled while any field is invalid.
5. Submitting a valid form calls `onSubmit` once with `{ email, password }` and replaces the form with the text `Welcome, <email>!`.

## Done when

- `bun run check` passes (strict type-check and your tests).
- Unmounting the app disposes everything it created (test it with `expectNoLeaks` from `@fia/core/testing`).
- No `any`, `as any`, `@ts-ignore` or `@ts-expect-error` in your code.
