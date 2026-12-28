# create-fia

Scaffold a [Fia](https://o-sofos.github.io/fia/) app:

```bash
bun create fia my-app     # or: npm create fia my-app
cd my-app
bun install
bun run dev
```

The app comes with:

- strict TypeScript (`bun run typecheck`);
- a component (`src/App.ts`) and its tests using `@fia/core/testing`, including a leak check (`bun run test`);
- `bun run check`, which runs both and `fia-analyzer`: the gate before every commit. `bun run analyze --fix` makes the changes that are safe to make;
- dev diagnostics, loaded only on localhost;
- `AGENTS.md`: the rules coding agents follow when they write Fia code.

In the Fia repository, `bun run check:template` scaffolds an app from `template/` and runs its gates against the local checkout. The package version follows `@fia/core`'s (jsr.json), so a new app depends on the current release.
