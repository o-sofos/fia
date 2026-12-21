# Fia for VS Code

Shows [Fia](https://o-sofos.github.io/fia/)'s compile-time checks while you type. These are mistakes that TypeScript's types can't catch, such as `p(count.value)`, which renders the first value and never updates. Each one is underlined in the editor. Hover over it to read the fix, and click its code to open its entry on the [errors page](https://o-sofos.github.io/fia/#/errors).

```ts
import { $, Mut, p, div } from "@fia/core";

const count = $(Mut(0));
div(() => {
  p(count.value); // W104: read once while rendering, so p() never updates. Pass count instead.
});
```

The editor shows the same problems as `bun run check` (`fia/check`), with the same codes:

| Code | The mistake |
|---|---|
| W101 | `$e()` at the top level of a module, where nothing disposes it |
| W102 | a computed that writes a signal |
| W103 | an element or `Show`/`Each`/`Match` at the top level of a module |
| W104 | a writable signal read in an element's arguments, so the element shows its first value forever |
| W106 | an effect that writes a signal it also reads |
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
| `fia.check.severity.mistakes` | `warning` | How W1xx problems show: `error`, `warning`, `information` or `hint` |
| `fia.check.severity.performance` | `information` | How P3xx problems show |

## Commands

**Fia: Check Open Projects** checks every file of every project the language server has open, not just the open files, and lists the problems in the Problems panel.

## When nothing shows

Open the **Fia** output channel (**View: Toggle Output**, then pick Fia). It says whether Fia connected to TypeScript's language server, and if it didn't, why.
