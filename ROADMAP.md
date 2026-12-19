# Fia roadmap

Goal: make Fia the best UI library for **type safety** and for **agentic engineering** (people and coding agents writing apps with Fia, and agents working on Fia itself).

Both goals point the same way. An agent writes correct code when the compiler rejects wrong code, when the API has one way to do each thing, and when errors say how to fix them. Every item below makes at least one of those more true.

Status as of 2026-12-20. The evidence for each gap is in the current code or in a type-check probe.

## Where Fia stands

Strengths to build on:

- **Immutable by default**, enforced in types and at runtime (Proxy traps, `Object.freeze`).
- **Typed DOM.** Per-element attributes, ARIA, branded CSS values, and event handlers typed with the element as `currentTarget`.
- **Narrowing.** `SmartElement` narrows element props to what the DOM returns, and `Mut` keeps literal unions and brands (`soundness.types.test.ts`).
- **Few escape hatches.** `src/core` has 6 uses of `any`, 6 of `as unknown as` and 1 `@ts-` directive.
- **Strong gates for contributors.** Type tests, coverage ratchet, size budgets, tree-shaking guard, property-based fuzzing, leak tracking, and agent guidance in `AGENTS.md`.

Gaps found:

| Area | Gap | Evidence |
|---|---|---|
| `Match` | Case names are not checked: a typo like `loadng` compiles | `MatchPattern<T>` is `string` for non-numbers |
| `Match` | No exhaustiveness check: a missing case compiles without `_` | cases are a `Partial<Record<…>>` |
| `Match` | Wrong result type: `Match(…, { idle: () => 1 })` is typed `Signal<void \| undefined>` | `R` defaults to `void` instead of being inferred |
| `Show` | The branch can't see the narrowed value: `user.value` is still `T \| null` inside | `when: () => boolean`, branches take no arguments |
| Elements | Overloads are picked by guessing: a function with 0–1 parameters is a click handler, with 2 a children callback; string shape decides `href`/`src` | `isClickHandler` (`fn.length <= 1`), `looksLikeHref`, `looksLikeImgSrc` |
| Elements | `button("Save", props, fn)` type-checks, but `fn` runs once at render, not on click | found while building the drawing app |
| Errors | Read-only signal writes throw `"Cannot update a read-only signal."`, with no `[Fia]` prefix and no fix hint (store errors have both) | `reactivity.ts`, two places |
| Features | No context (dependency injection), async data, error boundary, portal or server rendering | not in `src/core` |
| Testing | The test harness (`render`, `fire`, `trackLeaks`, `checkProperty`) exists but isn't published for app authors | `src/testing` is excluded from `jsr.json` |
| Agent docs | No docs written for agents that *use* Fia: no `llms.txt`, no drop-in `AGENTS.md` for app repos | `AGENTS.md` targets contributors only |

## Now: small changes, high leverage

1. **Type-safe `Match`.**
   - Case names must be values of the input type when it is a literal union: typos become compile errors.
   - Missing cases are a compile error unless `_` is given.
   - Fix the inference of `R`.
   - For discriminated unions, pass the narrowed variant to the case: `Match(() => state, { ready: (s) => s.value })`.
   - Done when: type tests cover typos, missing cases, `R` inference and variant narrowing.
2. **Narrowing `Show`.**
   - Pass the value to the branch: `Show(() => user.value, (u) => …)` with `u` non-null.
   - Accept a type predicate: `Show(() => isAdmin(user), (admin) => …)`.
   - Done when: the probe above compiles without `!` or casts.
3. **No guessing in element overloads.**
   - Make `button(text, props, fn)` a type error. Better: give every element one unambiguous signature for handlers and children.
   - Keep the arity and string-shape heuristics only behind deprecated overloads, then remove them before 1.0.
   - Done when: every call shape means one thing, checked by type tests.
4. **Actionable errors with codes.**
   - Every thrown error and dev warning gets `[Fia E###]`, what went wrong, how to fix it, and a link to a docs page per code. Start with the read-only signal error.
   - Agents fix themselves from error text; a code they can search for makes that reliable.
5. **Type-escape budget.**
   - A CI gate like `size-limits.json`: count `any`, `as unknown as` and `@ts-` directives in `src/core`, and fail if the count grows.
   - Today's 6 / 6 / 1 becomes the ratchet.
6. **Docs for agents using Fia.**
   - Generate `llms.txt` and `llms-full.txt` (API reference plus idioms) on the docs site.
   - Ship a short `AGENTS.md` snippet for app repos: conventions, the plain-`if` vs `Show` rule, immutability, common mistakes.
7. **Release.** Publish the `signals`, `elements` and `control` entry points on JSR (already in `jsr.json`, not released yet).

## Next: features that complete the model

8. **Typed context.**
   - `createContext<T>()` plus `use(ctx)`. Reading a context with no provider is a typed error or a coded runtime error, never a silent `undefined`.
9. **Async data as a discriminated union.**
   - `resource(fetcher)` returns `loading | ready<T> | error`, with cancellation of stale requests and owner cleanup.
   - Designed to pair with the exhaustive `Match` from item 1.
10. **Error boundary and portal.**
    - `Catch(fn, fallback)` scoped to the owner tree.
    - `Portal(target, fn)` that keeps ownership and cleanup.
11. **Publish the test harness** as `@fia/core/testing`: `render`, `fire`, `trackLeaks`/`expectNoLeaks`, `checkProperty`.
    - App authors and their agents can then check their own work, including leaks, which few UI libraries offer.
12. **Dev-mode diagnostics.**
    - Warnings for the common mistakes:
      - effect created outside an owner (a leak);
      - write inside a computed;
      - element created with no parent context;
      - reading a signal's value once where a reactive binding was meant.
    - Stripped from production builds without breaking `sideEffects: false`.
13. **JSDoc with an example on every export.** Agents read hover docs and `.d.ts` files; JSR scores it. Gate it in CI.

## Later: larger bets

14. **Inspection API** (`@fia/core/devtools`).
    - Dump the signal graph and owner tree of a running app as JSON (builds on `inspectRuntime` and `setDevHook`).
    - An agent driving a browser can then see *why* something re-rendered or leaked.
15. **Server rendering and hydration.** Render to string, resume on the client. Needed for "best in class", but large: design it after context and resources.
16. **Agent eval suite.**
    - A fixed set of app tasks (todo list, form with validation, async list) that coding agents solve using only the published docs.
    - The suite is run per release, scoring how often the result passes the published test harness.
    - Failures point at confusing APIs or docs. This measures "agentic engineering" instead of claiming it.
17. **Starter template** (`bun create fia`): app skeleton with strict tsconfig, the agent snippet, the test harness and gates, ready for an agent to work in.
18. **Lint rules** for what types can't catch (e.g. `Show` used for static structure, effects that write signals they read).

## Principles for every item

- **The compiler is the first reviewer.** Prefer a type error over a runtime error, and a coded runtime error over silence.
- **One way to say each thing.** No overloads decided by function arity or string shape.
- **Every change ships with its gate:** a type test, a property test, a size budget or a ratchet, so the guarantee can't silently regress.
- **Fia is 0.x,** so breaking changes for safety are allowed. Batch them, document each with a migration note, and keep the deprecated form for one release where practical.
