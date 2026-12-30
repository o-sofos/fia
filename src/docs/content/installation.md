# Installation

Fia is published on [JSR](https://jsr.io/@fia/core) as `@fia/core`. It ships as TypeScript source and works with Deno, Bun and any Node-based bundler.

## Requirements

- Deno 2.9+, Bun 1.5+ or Node.js 26+
- TypeScript in `strict` mode. Fia's types (immutability, typed events, exhaustive `Match`) assume it.

## Start a new app

The starter template sets up a Bun app with strict TypeScript, a component and its tests (using the [test harness](guide/testing.md)), dev diagnostics, and an `AGENTS.md` with the rules for coding agents. It has no HTML file: `src/main.ts` describes the whole page.

```bash
bun create fia my-app
cd my-app
bun install
bun run dev     # dev server with hot reload
bun run check   # type-check and test
bun run build   # prerender and bundle into dist/
```

To add Fia to an existing project instead, install the package.

## Install the package

```bash
# Deno
deno add jsr:@fia/core

# Bun
bunx jsr add @fia/core

# npm, pnpm or Yarn
npx jsr add @fia/core
pnpm dlx jsr add @fia/core
yarn dlx jsr add @fia/core
```

Run the same command again to update to the latest version.

### Packages made for Fia

A package such as [`@fia/ui`](https://o-sofos.github.io/fia-ui/) must use the same copy of Fia as your app. Bun and npm install a second copy for it by default, and then its components land in the wrong place and don't see your app's state. Tell them to share one, then install again:

```toml title="bunfig.toml"
[install]
linker = "isolated"
```

With npm, put `install-strategy=linked` in `.npmrc`. pnpm shares one copy already. Apps made with `create-fia` 0.20.1 or later have the setting.

## Import as `fia`

The examples in these docs import from `"fia"`. Either write `"@fia/core"` instead, or install the package under the name `fia`:

```bash
# npm-compatible package managers: point @jsr at JSR's registry, then install with an alias
echo "@jsr:registry=https://npm.jsr.io" >> .npmrc
bun add fia@npm:@jsr/fia__core     # or: npm install fia@npm:@jsr/fia__core
```

With Deno, map the name in `deno.json`:

```json
{
  "imports": {
    "fia": "jsr:@fia/core",
    "fia/": "jsr:/@fia/core/"
  }
}
```

## Your first page

A Fia app can be one file. At the top level of `main.ts`, `html()`, `head()` and `body()` render the page itself, so there's no HTML to write:

```ts title="main.ts"
import { $, Mut, body, button, h1, head, html, main, title } from "fia";

const count = $(Mut(0));

html({ lang: "en" }, () => {
  head(() => title("Hello, Fia!"));
  body(() => {
    main(() => {
      h1("Hello, Fia!");
      button({ textContent: $(() => `Clicked ${count.value} times`), onclick: () => count.value++ });
    });
  });
});
```

In a starter app, `bun run dev` serves it and `bun run build` prerenders it into `dist/index.html`. [Dev server and build](guide/dev-and-build.md) shows how they work and how to add them to an existing project.

Without them, Bun can serve a small HTML file that loads `main.ts`:

```html title="index.html"
<!doctype html>
<meta charset="utf-8">
<script type="module" src="./main.ts"></script>
```

```bash
bun ./index.html
```

Vite works the same way: create a `vanilla-ts` project with `npm create vite@latest`, install Fia, and replace `src/main.ts`.

## Mounting

`mount(component, target)` clears `target`, renders the component inside its own scope and returns a function that unmounts it. Unmounting removes the app's element and disposes every effect, computed value and control-flow block the app created. Passing an `HTMLElement` returns `unmount` directly; passing a CSS selector string returns a [`Result`](guide/type-safety.md#result) (`E101`/`E102` if the selector fails).

```ts
declare const App: () => HTMLElement; // @hide
const mounted = mount(App, "#app");
if (mounted.ok) {
  // Later, e.g. in a test or before hot-reloading
  mounted.value();
}
```

`mount` renders into a container that's already in the page. When `main.ts` owns the whole page, use [`body()`](guide/elements.md#the-page-html-head-and-body) instead, which renders into `<body>` the same way.

## Entry points

`fia` exports everything. Smaller entry points exist to say what a module uses:

| Import | Contains | Use it for |
|---|---|---|
| `fia` | Everything | Apps |
| `fia/signals` | `$`, `$e`, `batch`, `Mut`, `untrack`, `onCleanup`, `root`, `selector`, context and `resource` | Reactive state without the DOM |
| `fia/result` | `ok`, `err`, `isOk`, `isErr`, `mapResult`, `mapErr`, `andThen`, `unwrapOr`, `tryCatch`, `tryAsync`, `Result`, `Ok`, `Err`, `FiaError` | Error-first values without DOM or signals |
| `fia/elements` | Signals, HTML elements and `mount` | UI code that doesn't need control flow |
| `fia/control` | Signals and `Show`, `Each`, `Match`, `Catch`, `Portal` | Control-flow helpers |
| `fia/svg` | SVG elements, under their tag names (`svgTitle`, `svgMask`, `svgFilter`, `svgSwitch`, `svgSet` keep a prefix) | Graphics |
| `fia/testing` | `render`, `fire`, `expectAccessible`, `expectNoLeaks`, `checkProperty` and the rest of the [test harness](guide/testing.md) | Tests |
| `fia/dev` | `enableDiagnostics` ([dev diagnostics](errors.md#dev-diagnostics), including the live accessibility audit) | Development builds only |
| `fia/a11y` | `audit`, `accessibleName`, `contrastRatio`, `A11Y_RULES` ([accessibility](guide/accessibility.md)) | Tests, CI scripts, development tools |
| `fia/server` | `renderToString`, `renderToStringAsync` ([server rendering](guide/server-rendering.md)) | Rendering HTML on the server |
| `fia/analyzer` | `run` (the [`fia-analyzer` command](guide/type-safety.md#fia-check-command)), `check`, `checkProject`, `formatProblem`, `formatSummary`, `applyEdits`; for editors `checkFile`, `explain`, `CheckCache` ([what types can't see](guide/type-safety.md#fia-check)) | fia-analyzer, a build step after `tsc`: fails on mistakes that type-check but misbehave, and on what it can't prove accessible |
| `fia/build` | `dev`, `build`, `run` ([dev server and build](guide/dev-and-build.md)) | Serving and building an app with no HTML file, in Bun |
| `fia/devtools` | `startInspector` (the reactive graph and owner tree as JSON, see [Debugging](guide/debugging.md)) | Development builds only |

```ts nocheck
import { $, $e, batch } from "fia/signals";
import { svg, circle } from "fia/svg";
```

All entry points tree-shake the same way: a bundle contains only what you use, whichever one you import from.

## TypeScript settings

A `tsconfig.json` for a Fia app. `strict` is required; the flags after it are what Fia itself and `bun create fia` projects compile with, and each turns a class of runtime errors into compile errors:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "noPropertyAccessFromIndexSignature": true,
    "noImplicitOverride": true,
    "noImplicitReturns": true,
    "allowUnreachableCode": false,
    "noEmit": true
  }
}
```

| Flag | What it catches |
|---|---|
| `noUncheckedIndexedAccess` | `items[i]` and `record[key]` read as possibly `undefined`, so an out-of-range read is handled before it crashes |
| `exactOptionalPropertyTypes` | An optional prop can be left out, but not set to `undefined` unless its type says so |
| `noPropertyAccessFromIndexSignature` | `record.key` on an index signature must be written `record["key"]`, so a typo in a known property isn't silently a lookup |
| `noImplicitOverride` | A method that replaces an inherited one says `override` |
| `noImplicitReturns`, `allowUnreachableCode: false` | Every path returns a value, and dead code is an error |
