# Fia roadmap

Goal: make Fia the best UI library for **type safety** and for **agentic engineering** (people and coding agents writing apps with Fia, and agents working on Fia itself).

Both goals point the same way. An agent writes correct code when the compiler rejects wrong code, when the API has one way to do each thing, and when errors say how to fix them. Every item below makes at least one of those more true.

Status as of 2026-12-20. The evidence for each gap is in the current code or in a type-check probe.

## Where Fia stands

Strengths to build on:

- **Immutable by default**, enforced in types and at runtime (Proxy traps, `Object.freeze`).
- **Typed DOM.** Per-element attributes, ARIA, branded CSS values, and event handlers typed with the element as `currentTarget`.
- **Narrowing.** `SmartElement` narrows element props to what the DOM returns, and `Mut` keeps literal unions and brands (`soundness.types.test.ts`).
- **Few escape hatches.** `src/core` has no `any` and no `@ts-` directive, and 5 `as unknown as` casts at internal boundaries, held there by a CI ratchet (`bun run check:escapes`).
- **Strong gates for contributors.** Type tests, coverage ratchet, size budgets, tree-shaking guard, property-based fuzzing, leak tracking, and agent guidance in `AGENTS.md`.

Gaps found:

| Area | Gap | Evidence |
|---|---|---|
| ~~`Match`~~ | ~~Case names not checked, no exhaustiveness check, wrong result type~~ | Fixed, see item 1 |
| ~~Stores~~ | ~~A store holding a union merges its members, so a union-typed state can't be read with its fields~~ | Fixed, see item 8 |
| ~~Stores~~ | ~~Replacing an object held in a writable store field doesn't type-check; existing tests use `as any`~~ | Fixed, see item 8 |
| ~~`Show`~~ | ~~The branch can't see the narrowed value: `user.value` is still `T \| null` inside~~ | Fixed, see item 2 |
| ~~Elements~~ | ~~Overloads are picked by guessing: a function with 0–1 parameters is a click handler, with 2 a children callback; string shape decides `href`/`src`~~ | Fixed, see item 3 (the arity rule survives only behind deprecated overloads) |
| ~~Elements~~ | ~~`button("Save", props, fn)` type-checks, but `fn` runs once at render, not on click~~ | Fixed: after text, a 0–1 parameter function is the click handler in both shapes |
| ~~Errors~~ | ~~Read-only signal writes throw with no `[Fia]` prefix and no fix hint~~ | Fixed, see item 4 |
| Features | ~~No context (dependency injection), async data, error boundary, portal, server rendering~~; no hydration | Items 9–11 and 16 (server rendering); hydration is designed in item 16 |
| ~~Testing~~ | ~~The test harness isn't published for app authors~~ | Fixed, see item 12 |
| ~~Agent docs~~ | ~~No docs written for agents that *use* Fia~~ | Fixed, see item 6 |

## Now: small changes, high leverage

1. **Type-safe `Match`.** ✅ Done.
   - Case names must be values of the matched type: a misspelling is a compile error that names it.
   - A finite union must list every value unless `_` is given (the error names the missing case); open types (`string`, `number`) always need `_`.
   - The result type is the union of what the cases return.
   - Each case receives a signal narrowed to that case; `Match(when, "status", cases)` matches a discriminated union by its tag.
   - Gates: `src/core/control/match.types.test.ts` (type claims) and the `Match` tests in `control.test.ts` (runtime, including leaks).
   - Holding the union in a store works too (item 8).
2. **Narrowing `Show`.** ✅ Done.
   - The branch receives a signal of the value: `Show(() => user.value, (u) => …)` with `u: Signal<User>`, falsy members removed.
   - A type predicate goes before the branches: `Show(() => user.value, isAdmin, (admin) => …)`. (A zero-argument `() => isAdmin(user)` carries no narrowing, so the predicate takes the value.)
   - Gates: `src/core/control/show.types.test.ts` and the `Show` tests in `control.test.ts` (runtime, including leaks).
3. **No guessing in element overloads.** ✅ Done.
   - `button(text, props, fn)` ran `fn` at render: fixed, it is the click handler like `button(text, fn)`.
   - On `button`/`summary`/`option`/`optgroup`, a function after text is always the click handler; children go with props (`button({ textContent: "Save" }, () => …)`). On text elements a function after text is always children. A signal is always text, whatever it holds (the factories no longer peek at its value), and the unused href/src string guessers are gone.
   - The only remaining arity rule is behind the two `@deprecated` overloads (`button(text, (el, onMount) => …)` and the same with props); dev diagnostics flag them as W105. Remove them before 1.0.
   - Gate: `src/core/elements/overloads.types.test.ts` (each call shape's types and runtime meaning).
4. **Actionable errors with codes.** ✅ Done.
   - Every thrown error and logged warning goes through `fiaMessage()` (`src/core/errors.ts`): `[Fia E###]`, what went wrong, how to fix it, and a link to its entry on the [errors page](https://o-sofos.github.io/fia/#/errors).
   - Agents fix themselves from error text; a code they can search for makes that reliable.
   - Gates: `src/core/errors.test.ts` (each code's message and link) and `check:docs` (every code used has an entry, and every entry is used).
5. **Type-escape budget.** ✅ Done.
   - `bun run check:escapes` (CI, stop hook) counts `any`, `as unknown as` and `@ts-` directives in `src/core` code (comments and strings don't count) and fails if a count grows past `type-escapes.json`. `--update` only lowers it.
   - Removing the avoidable ones first took the budget to 0 / 5 / 0.
6. **Docs for agents using Fia.** ✅ Done: the docs site publishes `llms.txt` and `llms-full.txt`, and the [For coding agents](https://o-sofos.github.io/fia/#/agents) page has the drop-in snippet.
   - Generate `llms.txt` and `llms-full.txt` (API reference plus idioms) on the docs site.
   - Ship a short `AGENTS.md` snippet for app repos: conventions, the plain-`if` vs `Show` rule, immutability, common mistakes.
7. **Release.** 🟡 Ready, waiting for the maintainer. Publishes every entry point added since 0.3.16: `signals`, `elements`, `control`, plus `testing`, `dev`, `devtools` and `server`.
   - All release gates pass (types, coverage, size, check:pure, check:escapes, check:docs, check:template, check:evals, deep fuzz ×20), and `jsr publish --dry-run` lists only `src/core`, `src/testing`, the README and `jsr.json`.
   - Proposed version: 0.4.0 (new entry points; behaviour changes: a signal is always text content, `button(text, (el, onMount) => …)` is deprecated).
   - Steps (release skill): bump `jsr.json` and `create-fia/package.json`, `bun run build:docs`, commit, tag `v0.4.0`, push the tag (publishes to JSR, irreversible), then `npm publish` in `create-fia/` so `bun create fia` works.

8. **Stores that hold unions and objects.** ✅ Done.
   - Make `ReactiveStore<T>` split unions, so a store field holding `A | B` keeps each member's fields (and narrows on its tag like any union).
   - Let a writable object field accept a plain object of its type, so replacing nested state needs no `as any`.
   - Then `Match(() => store.state, "status", …)` works on store state directly; today the `Match` tests keep the union outside a store.
   - Done when: type tests cover reading, narrowing and replacing union and object fields, and the `as any` writes in `reactivity.test.ts` are gone.
   - Gates: `src/core/reactivity/store-unions.types.test.ts`. Nested stores are typed without `$raw` (it stays on the store `$()` returns), recursive types now type-check, and generic code can read a `ReactiveStore<T>`'s fields.

## Next: features that complete the model

9. **Typed context.** ✅ Done.
   - `createContext<T>(name, default?)`, `provide(key, value, fn)` and `useContext(key)`. Reading a context with no provider and no default throws E005, never a silent `undefined`.
   - Named `useContext` rather than `use`: `fia/svg` exports the SVG `use` element.
   - Owners now link to their parent for lookups, so content `Show`/`Each`/`Match` render later and effect re-runs see the values provided where they were created. Gate: `reactivity/tests/context.test.ts`.
10. **Async data as a discriminated union.** ✅ Done.
   - `resource(fetcher)` / `resource(source, fetcher)` returns a signal of `loading (previous) | ready (data) | error (error)` plus `refetch()`. A source change aborts the previous request (an `AbortSignal` goes to the fetcher) and late results are ignored; disposal aborts the request in flight.
   - Pairs with the exhaustive `Match` from item 1. Gate: `reactivity/tests/resource.test.ts` (ordering, aborts, disposal, leaks). `expectNoLeaks` now awaits async test bodies.
11. **Error boundary and portal.** ✅ Done.
    - `Catch(fn, fallback)` scoped to the owner tree: errors thrown while rendering, and later by effects, bindings and control flow inside it, render `fallback(error, reset)`. Effects hand an error to the nearest boundary up the owner chain; with none it propagates as before.
    - `Portal(target, fn)` renders elsewhere but keeps ownership, context and cleanup (E103 for a missing target). Gate: `control/catch-portal.test.ts`.
12. **Publish the test harness** as `@fia/core/testing`: `render`, `fire`, `trackLeaks`/`expectNoLeaks`, `checkProperty`. ✅ Done (ships with the next release).
    - App authors and their agents can then check their own work, including leaks, which few UI libraries offer.
    - The harness type-checks under the library's no-Bun config, so it runs in any runner with a DOM; only the repo's `bun:test` preload stays out of the package. The docs gate covers it like the other entry points ([Testing guide](https://o-sofos.github.io/fia/#/guide/testing)).
13. **Dev-mode diagnostics.** ✅ Done.
    - `enableDiagnostics()` from `fia/dev` warns, once per call site and with the stack: W101 effect created outside an owner (a leak), W102 write inside a computed, W103 element created with no parent context, W104 a writable signal read once while rendering where a binding was meant (`untrack()` marks a deliberate read; read-only signals and the branch signals of `Show`/`Match` aren't reported).
    - The library keeps one unset hook (`diagnoseHook` in `errors.ts`) and an `undefined` check at each hook point; the warning text lives only in `fia/dev`, so production bundles that don't import it carry none of it. `mount()` now makes its target the parent context, so a normal app raises no W103.
    - Gate: `src/core/dev/dev.test.ts` (each warning, and no warning for the correct form of each).
14. **JSDoc with an example on every export.** ✅ Done.
    - Every public function and value has JSDoc with an `@example` (inline samples moved into `@example` tags so editors and the API reference show them as examples); every type has JSDoc.
    - Gate: `check:docs` fails on a public function or value without an `@example`. Element factories are exempt: they share their factory's docs and are covered by the Elements and SVG guides.
    - Not yet: type-checking the `@example` blocks themselves, as `check:docs` does for guide samples.

## Later: larger bets

15. **Inspection API** (`@fia/core/devtools`). ✅ Done.
    - `startInspector({ global?, stacks? })` records every effect and computed; `snapshot()` returns JSON: nodes (owner, deps, run count, the deps whose change caused the last run, still subscribed, creation stack), sources (version, subscriber count), the owner tree, and the scheduler state. Ids are stable across snapshots.
    - With `global`, an agent driving a browser reads `__fia.snapshot()` to see *why* something re-ran or leaked. Builds on the internal dev hook, which gained a `"run"` event (an `undefined` check per run when no inspector is installed).
    - Gate: `src/core/devtools/devtools.test.ts`. Docs: [Debugging guide](https://o-sofos.github.io/fia/#/guide/debugging).
16. **Server rendering and hydration.** 🟡 Server rendering done; hydration designed, not built.
    - Done: `fia/server` with `renderToString(component, { window })` and `renderToStringAsync` (waits for every `resource` request, including ones started as data arrives, with a timeout). The DOM implementation is the caller's (happy-dom, linkedom), so Fia stays dependency-free. While rendering, event handlers aren't registered (the delegated listener can't land on the server's document) and `onMount` doesn't run; the tree is disposed afterwards. E104 when there's no DOM. Gate: `src/core/server/server.test.ts`. Docs: [Server rendering guide](https://o-sofos.github.io/fia/#/guide/server-rendering).
    - On the client, `mount` renders again over the server HTML (takeover, not hydration), and resources fetch again.
    - Hydration design (next):
      1. `hydrate(component, target)` sets a module-level cursor over the server DOM. While it's set, element factories claim the next existing node of the expected tag instead of `createElement`, apply props that differ, and register handlers (cheap with delegation: a `handlerMap` entry). Bindings run as usual and write the values already there.
      2. Control flow claims its region markers, which `renderToString` already emits (`<!--Show-->`), and the branch content between them.
      3. `renderToStringAsync` serializes settled resource data into the page (a JSON script keyed by creation order); on the client a resource's first run reads it instead of fetching.
      4. A mismatch (wrong tag, missing node) warns in dev with a new W-code and renders that subtree fresh.
      5. Gate: a property test that renders random trees on the server, hydrates them, and checks the DOM equals a client render and that the server's nodes were kept.
17. **Agent eval suite.** ✅ Done (the harness and three tasks; scoring real agents is a per-release run).
    - `evals/`: tasks `todo`, `signup` (form validation) and `users` (async search), each a `TASK.md` spec, hidden checks on the published harness, and a reference solution. `bun run eval --agent '<cmd>' --runs N` scaffolds a fresh app per run from the starter template, runs the agent with only the task and the docs, then scores hidden checks + strict type-check + no type escapes, and writes JSON results.
    - Gate: `bun run check:evals` (CI, stop hook): every reference passes, so each task is solvable and its checks sound.
    - First finding: `input` props typed per `type` reject a union-typed `type` (see evals/README.md).
18. **Starter template** (`bun create fia`). ✅ Done in the repo; reaches users when `create-fia` is published to npm (with the next release, see the release skill).
    - `create-fia/`: a dependency-free scaffolder (`index.js`, runs under Node and Bun) and a template: strict tsconfig, a todo app using stores, `Show`, `Each` and labelled inputs, its tests with `@fia/core/testing` (including a leak check), a happy-dom preload that fails tests leaving the runtime dirty, dev diagnostics on localhost, `bun run check` as the gate, and `AGENTS.md` with the docs' agent snippet.
    - Gate: `bun run check:template` (CI, stop hook) scaffolds an app, links it to this checkout, and runs its type-check, tests and production build; it also fails when create-fia's version drifts from jsr.json or the template's `AGENTS.md` from the docs' snippet.
19. **Lint rules** for what types can't catch. ✅ Done as runtime checks in `fia/dev`; a static linter plugin is still open.
    - W106: an effect writes a signal or store key it read in the same run (it re-runs itself). W107: `Show`/`Each`/`Match` over a condition or list that reads no signals (static structure; use plain `if`/`for`). Both are exact at runtime, where a static rule would have to guess what is reactive.
    - Why not an ESLint plugin yet: it would add a dependency on a linter and on its parser to a zero-dependency library, and it would still miss the dynamic cases. If one is added, ship it as a separate package.
    - Gate: the W106/W107 tests in `src/core/dev/dev.test.ts`, including the correct forms that must not warn.

## Principles for every item

- **The compiler is the first reviewer.** Prefer a type error over a runtime error, and a coded runtime error over silence.
- **One way to say each thing.** No overloads decided by function arity or string shape.
- **Every change ships with its gate:** a type test, a property test, a size budget or a ratchet, so the guarantee can't silently regress.
- **Fia is 0.x,** so breaking changes for safety are allowed. Batch them, document each with a migration note, and keep the deprecated form for one release where practical.
