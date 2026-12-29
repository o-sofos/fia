# Agent evals

How often does a coding agent, given only Fia's published docs, build a working app? This suite measures that instead of claiming it. Failures point at confusing APIs or docs.

## Tasks

| Task | What it exercises |
|---|---|
| [`todo`](tasks/todo/TASK.md) | Stores, `Each` with keys, derived counts, filters with `aria-pressed`, disabled state |
| [`signup`](tasks/signup/TASK.md) | Form validation, errors shown after input, a disabled submit, swapping the form for a message |
| [`users`](tasks/users/TASK.md) | Async data: loading, results, empty and error states, aborting stale requests, retry |
| [`settings`](tasks/settings/TASK.md) | Mistakes that type-check: one-time reads shown as text and styles, saving from an effect, validating `localStorage` data typed `unknown`, stores over shared objects |
| [`inbox`](tasks/inbox/TASK.md) | Event delegation: one click handler on the list, with everything a mouse does also done from the keyboard |
| [`tabs`](tasks/tabs/TASK.md) | A custom widget: ARIA tabs with their arrow keys, Home and End, one tab stop, and named panels |

Each task has a `TASK.md` (the only thing the agent is given, besides the starter template and the docs), the whole page around a solution (`main.ts`), hidden acceptance checks (`check.test.ts`, written with the published `@fia/core/testing` harness and querying by label and text, so any reasonable DOM passes), and a reference solution (`reference.ts`).

## Running

```bash
# Score an agent. {prompt} becomes a quoted instruction to do TASK.md; the
# command runs inside a fresh app directory scaffolded from create-fia.
bun run eval --agent 'claude -p {prompt} --permission-mode acceptEdits' --runs 3

# Options
#   --task todo        one task only
#   --runs N           repeat each task (agents vary run to run)
#   --timeout 20       minutes per run
#   --published        install @fia/core from JSR instead of linking this checkout
#   --keep             keep the workspaces (their paths are printed)
#   --out dir          where results go (default evals/results/)
```

A run **passes** when every hidden check passes, `tsc --noEmit` passes in strict mode (the checks are type-checked too, so they enforce the `App` signature), `fia-analyzer` reports nothing, Fia raised no warning or error while the checks ran, and the agent's code has no type escapes (`any`, `as unknown as`, `@ts-` directives, `@fia-allow` comments). The agent's own tests and the time taken are recorded but don't decide the result.

### Compiled but failed at run time

Fia aims to be a language where code that compiles works, the way Rust's compiler rules out whole classes of bugs. The number that measures it is **compiled but failed at run time**: runs that passed `tsc` and `fia-analyzer`, yet failed a hidden check or made Fia warn while the checks ran (every `fia/dev` warning but the accessibility ones is recorded, and every `[Fia E…]` error thrown). Each one is a bug the compiler let through, and its codes say which mistake to turn into a compile error next. The run prints it, with the codes, and `caught by fia-analyzer` for the mistakes found at compile time instead; the results file has both in `summary`. Results go to `evals/results/<timestamp>.json` with the Fia version; commit the results of the run for each release, so the pass rate can be compared over time.

The hidden checks are copied in only after the agent finishes, so it never sees them.

## The gate

`bun run check:evals` (CI, and the stop hook when evals or the template change) runs the reference solutions through the same scoring. Every task must pass: that proves each task is solvable with the current API and that its checks are sound. When a change to Fia breaks a reference, fix the reference and ask whether agents will trip on the same change.

## Planted mistakes: the numbers for each release

`bun run measure` answers the same question without an agent, for free and in about a minute: of the mistakes someone could make in these apps, how many are caught before the app runs? It plants one mistake at a time in the reference solutions (`mistakes.ts`), then asks `tsc`, `fia-analyzer` and the running app about each. The [docs page](../src/docs/content/measured.md) shows the newest release's results and says how to read them.

```bash
bun run measure                 # this checkout: writes numbers/<version>.json and the page's tables
bun run measure --ref v0.18.2   # a released version, from its tag
bun run measure --task todo     # one app; writes nothing
```

- One file per release, `numbers/<version>.json`, with a line per planted mistake: a diff between two runs shows which ones changed. A checkout whose version is released already writes nothing, since it may hold more than that release. `check:docs` fails when the version in `jsr.json` has no file.
- **Misses are the work list.** Those with a `raised` code are ones Fia sees when the app runs, so a rule for them may be possible. Add the general rule, never one for the planted line.
- **Don't fit the list to the results.** Add a kind to `mistakes.ts` when people or agents make it, and keep it whatever comes out. After a change to the kinds or the apps, measure the last release again too (`--ref`), or the two can't be compared.

## Adding a task

1. `tasks/<name>/TASK.md`: the behaviour, stated in what a user sees (labels, button text, messages), plus the exact `App` signature to export. Agents get only this.
2. `tasks/<name>/check.test.ts`: acceptance checks importing `../App` and `./check-helpers` (label and text queries). Include an `expectNoLeaks` check.
3. `tasks/<name>/reference.ts`: an idiomatic solution, and `main.ts`: the page that shows it. `bun run check:evals` must pass.

## Findings so far

- A store with mutable keys writes through to the object it was made from, so `$(load(), "fontSize")` where `load()` can return a shared `DEFAULTS` object changes `DEFAULTS` on the first write, and the next app starts from the changed value. It type-checks, and it was caught by the `settings` checks, in the reference solution itself. The stores guide now says to make a store from a copy; the compiler doesn't catch it yet.

- `input({ type })` props are typed per input type, so a `type` held in a variable of a union (`"email" | "password"`) doesn't type-check; you pass a literal per call. The `signup` reference does that, and agents writing a reusable field helper will hit the same error.
