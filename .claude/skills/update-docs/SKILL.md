---
name: update-docs
description: Update Fia's official docs (src/docs → the GitHub Pages site) for a change to the library, or write/restructure a docs page. Use whenever a change adds, removes or alters something users can observe (an export, a signature, a behaviour, an error message), when check:docs fails, or when the user asks for docs, a tutorial step, an example or a guide.
---

# Updating the official docs

The docs site is the user-facing source of truth. **A library change isn't done until the docs describe it**, in the same commit. `bun run check:docs` (CI and the stop hook) enforces the mechanical parts; this recipe covers the rest.

## 1. Find what the change touches

List the user-observable changes in the diff: new or removed exports, changed signatures or defaults, new behaviour, changed error text. For each name, find every page and sample that mentions it:

```bash
git diff HEAD --stat
grep -rn "nameOfTheThing" src/docs/content src/docs/demos README.md
```

## 2. Update the source of each kind of doc

| What changed | Update |
|---|---|
| An export's contract | Its JSDoc in `src/core` (description, `@param`, `@returns`, `@example`). The API reference page is generated from it (scripts/docs/api.ts). |
| How a feature works or is used | The guide in `src/docs/content/guide/` that owns the topic |
| Something the tutorial uses | The tutorial step's text and its demo in `src/docs/demos/tutorial-N.ts` |
| A recommended pattern or a pitfall | `src/docs/content/best-practices.md`, and the `AGENTS.md` block in `src/docs/content/agents.md` if agents should know it |
| A new export | JSDoc with an `@example` (check:docs requires one on every function and value), plus a mention in the guide where users would look for it. Purely internal export: a one-sentence description, then `@internal` on its own line. |
| A new entry point | A module doc at the top of the file with an `@module` tag, plus the wiring in AGENTS.md's Publishing section. |
| A removed or renamed export | Every sample and mention; the gate's type-check finds stale samples |
| A new topic | A new page: write the `.md` (starting with `# Title`), import it in `src/docs/content/pages.ts` and add it to a section |

Keep README.md's short overview consistent too; it links into the site rather than duplicating it.

## 3. Write samples that compile

Every `ts` fence is type-checked against the current source, with Fia's exports available as globals:

- Prefer complete, runnable snippets. For a fragment, declare what it needs on a line ending in `// @hide` (checked, not shown): `declare const user: Signal<User>; // @hide`.
- To show a compile error, put `// @ts-expect-error` on the line before it; the line must fail.
- Samples also go through `fia-analyzer` (W102, W104, W106, P301, P302). To show one of those mistakes on purpose, end the line with `// ❌ W104: why`; the line must then be reported with that code.
- ` ```ts nocheck ` only when a sample can't compile by design (e.g. a bare import list).
- A sample with an explicit `import … from "fia"` must import everything of Fia it calls.
- Follow the best practices: immutable by default, signals passed to bindings, handlers in props.

Links between pages are relative Markdown paths with anchors (`../guide/stores.md#keep-stores-flat`); the gate checks they resolve. Headings get ids from their text, or `{#custom-id}`.

## 4. Check and build

```bash
bun run dev:docs      # preview at http://localhost:4001 with live reload
bun run check:docs    # samples, links, API coverage, freshness
bun run build:docs    # regenerate docs/ and commit it with the change
```

Never edit `docs/` by hand (the guard hook blocks it). If check:docs reports "docs/ out of date", run `bun run build:docs`.

## 5. Say what you did

In the summary to the user, list the pages you changed, or state why the change needs no docs update (e.g. an internal refactor with no observable effect).
