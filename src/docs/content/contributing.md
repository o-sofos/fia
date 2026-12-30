# Contributing

Fia is developed in the open at [github.com/o-sofos/fia](https://github.com/o-sofos/fia). This page covers the parts of contributing that are about this site. The repository's `AGENTS.md` covers the library itself: architecture, tests, benchmarks and release.

## The docs rule

**A change isn't done until the docs describe it.** If a change adds, removes or alters anything a user can observe (an export, a signature, a behaviour, an error message they might search for), update the docs in the same commit:

- the JSDoc on the declaration, which becomes the [API reference](../../../docs/api.md);
- the guide page that explains the feature, and any tutorial step or example that uses it;
- the built site in `docs/`, with `bun run build:docs`.

`bun run check:docs` enforces what a machine can check, in CI and in the agent hooks. Judging whether the prose still matches the behaviour is on the author and the reviewer.

## Where things live

| Path | What |
|---|---|
| `src/docs/content/*.md` | Every page, as Markdown. Readable on GitHub as-is. |
| `src/docs/content/pages.ts` | The page list and sidebar order |
| `src/docs/demos/*.ts` | Live demos embedded with `:::demo <name>` |
| `src/docs/page.ts` | The page around the site, rendered to `docs/index.html` |
| `src/docs/ui`, `src/docs/lib` | The site itself, written in Fia |
| `src/docs/run` | The sandboxed page that runs an example a visitor edited on the landing page |
| `scripts/build-docs.ts` | Builds the site into `docs/` (GitHub Pages) |
| `scripts/check-docs.ts` | The docs gate |
| `docs/` | Build output. Never edit it by hand. |

The API reference is generated: it comes from the JSDoc on each export in `src/core`, so to change it, edit the comment.

## Commands

```bash
bun run dev:docs     # serve the site on :4001, rebuild and reload on change
bun run build:docs   # rebuild docs/ (commit the result)
bun run check:docs   # what CI checks (below)
```

## What `check:docs` checks

- **Every code sample type-checks** against the current source. TypeScript fences (`ts`) are compiled as modules; Fia's exports are available as globals, so samples can skip their imports.
- **Every public export is documented.** Functions and other values need JSDoc with an `@example` and a mention in a guide; types need JSDoc. Element factories need a one-line description; the Elements and SVG guides cover how to use them. Exports tagged `@internal` are left out of the reference but still need a description before the tag, because JSR counts them.
- **Every entry point starts with an `@module` doc**, and every type declared in an entry file has JSDoc. Together these keep the package's [JSR score](https://jsr.io/@fia/core/score) at 100%.
- **Every link resolves**, to an existing page and heading.
- **Every page is listed** in `pages.ts`, and every `:::demo` exists.
- **`docs/` is up to date** with its sources.
- **The landing page's examples run as shown.** Visitors can edit them and press Run, so the code in the editor has to be complete: whatever it uses is declared inside the demo's `div()`.
- **Every error code is documented.** A message thrown or logged with `fiaMessage("E…", …)` in `src/core` needs a `### E…` entry on the [errors page](errors.md) with its cause and fix, and an entry whose code is no longer used fails too.

## Writing code samples

Samples are compiled, so they can't drift. A few markers help:

| In a fence | Effect |
|---|---|
| Language `ts` | Type-checked |
| `ts nocheck` | Shown as-is, not checked. Use sparingly, e.g. for import lists. |
| `ts title="main.ts"` | Shows a file name instead of the language |
| a line ending in `// @hide` | Checked but not shown: setup a fragment needs, like `declare const user: …` |
| `// @ts-expect-error` on its own line | Not shown; the next line **must** be a type error. Use it to show what the compiler rejects. |

```md
const count = $(0);
// @ts-expect-error
count.value = 1; // ❌ read-only
```

## Style

- Write for someone who knows TypeScript and the DOM but not Fia. Lead with what the reader can do, then how.
- Short sentences, active voice, present tense. Code beats prose: show the call, then explain it.
- One idea per section. Use `##` and `###` headings; they feed the outline and search.
- Link to the page that owns a topic rather than repeating it.
- Use callouts (`> [!NOTE]`, `> [!TIP]`, `> [!WARNING]`, `> [!CAUTION]`) for things readers must not miss, and only for those.
- Samples follow the [best practices](best-practices.md): immutable by default, signals passed to bindings, handlers in props.

## Adding a page

1. Write `src/docs/content/<section>/<name>.md`, starting with a `# Title`.
2. Import it in `pages.ts` and add it to a section.
3. Run `bun run dev:docs` to preview, then `bun run check:docs` and `bun run build:docs`.

## Measuring the docs with agents

The repository's `evals/` suite gives coding agents app tasks (a todo list, a validated form, an async search) with only these docs to go on, and scores the result against hidden tests written with `fia/testing`. A task agents keep failing points at a page or an API to improve. `bun run eval --agent '<command>'` runs it; `evals/README.md` explains the tasks and the scoring.

`bun run measure` plants mistakes in the same apps and counts how many are caught before they run. [What is caught, measured](measured.md) shows the results for the newest release.
