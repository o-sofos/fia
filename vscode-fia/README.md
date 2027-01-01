# Fia for VS Code

Shows [Fia](https://o-sofos.github.io/fia/)'s compile-time checks while you type. These are mistakes that TypeScript's types can't catch, such as `p(count.value)`, which renders the first value and never updates. Each one is underlined in the editor. Hover over it to read the fix, and click its code to open its entry on the [errors page](https://o-sofos.github.io/fia/#/errors).

```ts
import { $, Mut, p, div } from "@fia/core";

const count = $(Mut(0));
div(() => {
  p(count.value); // W104: read once while rendering, so p() never updates. Pass count instead.
});
```

It also reports what it can't prove accessible, such as a field with no label or a click no key can make, across your components.

- **Copy the answer** from the hover of anything underlined: your own line with the fix in it, and an example of the correct code. Each has a **Copy** link.
- **Quick fixes** write the change. Where it takes your words, such as alt text, the cursor is on them, and the words it wrote are an error until you replace them. `"source.fixAll.fia"` in `editor.codeActionsOnSave` applies the ones that need no judgement. Where only you can decide what to write, the menu still copies an example of correct code.
- **Classes as you type**: in `el.classList.contains("")` and `remove("")` you get the classes the element has at that point, and in `add("")` those it doesn't have. It follows the `add()`, `remove()` and `className` before it.
- **Hover an element** for its role, its accessible name, and where the name comes from.
- **Hover a handler** for the elements it hears the event from, the control a keyboard reaches it with, and what stops the event on the way.

The editor shows the same problems as `bun run check` (`fia-analyzer`), with the same codes:

| Code | The mistake |
|---|---|
| W101 | an effect nothing disposes: created at the top level of a module, in a timer, promise or event callback, in a computed or after an `await` |
| W102 | a computed that writes a signal or a store, itself or in a function it calls |
| W103 | an element or `Show`/`Each`/`Match` with no parent: created at the top level of a module, in a timer, promise, event or `onMount` callback, or after an `await` |
| W104 | a signal, computed or store property read once while rendering, so the page shows its first value forever |
| W106 | an effect that writes a signal or a store key it has just read, itself or in a function it calls |
| W109–W111 | a `Result` nobody looks at; `throw` and `try`/`catch` |
| W112–W121 | elements where they can't be, and handlers that can't work: a `stopPropagation()` that silences them, a button that also submits its form, a listener never removed |
| W123–W125 | looking for a class, an element or an id that nothing creates, testing for a class that is always there, and the DOM's own lookups, whose `null` is easy to miss |
| W126 | `fetch()`, which gives a 404 or a 500 as a normal answer |
| W127–W129 | looking for an element, or changing it, after it was removed; removing it before it has its place |
| W2xx | [accessibility](https://o-sofos.github.io/fia/#/guide/accessibility): what the source doesn't prove everyone can use |
| P301 | `delete` of a property the type declares, which makes V8 store the object as a slow dictionary |
| P302 | a signal or store property read on every iteration of a loop in an effect or computed |

## Requirements

- The [TypeScript 7](https://marketplace.visualstudio.com/items?itemName=TypeScriptTeam.native-preview) extension (`TypeScriptTeam.native-preview`), version 1.1 or later, turned on. Fia reads your code through its language server, the one that already powers your editor's TypeScript, so it doesn't start a second compiler or re-read your files.
- TypeScript 7.1 or later as the editor's TypeScript version. The TypeScript 7 extension's bundled version is recent enough. If you picked your workspace's version and it is 7.0, Fia asks you to switch with **TypeScript: Select Version** and pick **Use TypeScript 7**. If that entry still shows 7.0, the TypeScript 7 extension was updated without a reload: run **Developer: Reload Window** first. The version your project builds with doesn't change.

Fia checks a file only if its project uses Fia (`@fia/core`, whether installed from JSR with npm, Bun or Deno, or mapped with `paths`). Other TypeScript projects aren't affected.

## Settings

| Setting | Default | |
|---|---|---|
| `fia.check.enable` | `true` | Check files as you type |
| `fia.check.hover` | `true` | Explain elements and handlers on hover, and show code to copy for each problem |
| `fia.check.strictErrors` | `true` | Report `throw` and `try`/`catch` |
| `fia.check.accessibility` | `strict` | `strict` reports what the source leaves open too; `proven` only what it proves wrong |
| `fia.check.severity.accessibility` | `error` | How W2xx problems show |
| `fia.check.severity.mistakes` | `warning` | How W1xx problems show: `error`, `warning`, `information` or `hint` |
| `fia.check.severity.performance` | `information` | How P3xx problems show |
| `fia.check.severity.review` | `information` | How questions (W276 to W289) show |
| `fia.check.review` | `true` | Also ask about what only a person can judge, such as a "click here" link |

A project's [`fia-analyzer.json`](https://o-sofos.github.io/fia/#/guide/type-safety#fia-check-config) comes before these settings: files it excludes and codes it turns off show nothing, and a code it makes a warning is never an error. Its `review` setting turns the questions on or off. Known problems from `fia-analyzer.baseline.json` still show.

Calls to a package's components are checked too, when the package publishes a [summary of them](https://o-sofos.github.io/fia/#/guide/type-safety#fia-check-packages).

## Commands

**Fia: Check Open Projects** checks every file of every project the language server has open, not just the open files, and lists the problems in the Problems panel.

## When nothing shows

Open the **Fia** output channel (**View: Toggle Output**, then pick Fia). It says whether Fia connected to TypeScript's language server, and if it didn't, why.
