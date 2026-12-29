# Dev server and build

A Fia app needs no HTML file. `html()`, `head()` and `body()` at the top level of `main.ts` say what goes in the page (see [Elements](elements.md#the-page-html-head-and-body)), and `fia/build` generates the rest: it serves the app while you work and builds it for production. Import CSS from `main.ts` (`import "./style.css"`) and the bundler adds it to the page.

```ts title="src/main.ts"
import { body, h1, head, html, main, title } from "fia";

html({ lang: "en" }, () => {
  head(() => title("Hello | Acme"));
  body(() => main(() => h1("Hello, Fia!")));
});
```

In an app made with `bun create fia`, `bun run dev` serves it and `bun run build` builds it. Both run `scripts/fia.ts`, which hands `Bun` and happy-dom to `run`:

```ts title="scripts/fia.ts"
import type { BuildRuntime } from "fia/build"; // @hide
declare const Bun: BuildRuntime; // @hide
declare const process: { argv: string[]; cwd(): string; exitCode?: number }; // @hide
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { run } from "fia/build";

process.exitCode = await run({ bun: Bun, dom: GlobalRegistrator, cwd: process.cwd(), argv: process.argv.slice(2) });
```

To add the same to an existing Bun project, copy that file, install `@happy-dom/global-registrator` as a dev dependency, and add the scripts:

```json title="package.json"
{
  "scripts": {
    "dev": "bun scripts/fia.ts dev",
    "build": "bun scripts/fia.ts build"
  }
}
```

Fia itself stays dependency-free: it takes `Bun` and the DOM as arguments, typed structurally (`BuildRuntime`, `PrerenderDom`), so nothing in the library depends on Bun's types or on happy-dom.

## `fia dev`

```bash
bun run dev                  # src/main.ts, else main.ts
bun run dev app/page.ts      # another entry
bun run dev --port 8080      # default 3000
bun run dev --no-hmr         # reload by hand; watches no files
```

It writes the page for the entry to `.fia/index.html` (add `.fia` to `.gitignore`) and serves it with Bun's bundler, which follows `main.ts`'s imports: TypeScript, CSS and assets. Every path serves the app, so a client-side router can take over. With hot reload on, `import.meta.hot` is defined, which is how the template loads [`fia/dev`](debugging.md) only while developing:

```ts
declare global { interface ImportMeta { readonly hot?: object } } // @hide
export {}; // @hide
if (import.meta.hot) {
  void import("fia/dev").then(({ enableDiagnostics }) => enableDiagnostics());
}
```

A production build has no `import.meta.hot`, so Bun leaves that code, and the diagnostics chunk, out of `dist/`.

Hot reload needs a file watcher from the system. When none is left (Bun reports `EMFILE` or `ENOSPC`, common on Linux with an editor and other dev servers open), `fia dev` serves the app without hot reload, prints [W002](../errors.md#w002) with the limit to raise, and says `(hot reload off)` after the URL.

## `fia build`

```bash
bun run build                  # into dist/
bun run build --outdir public
bun run build --no-prerender
bun run build --no-audit
```

The build runs `main.ts` once in happy-dom, as [server rendering](server-rendering.md) does, and writes what `html()`, `head()` and `body()` rendered into `dist/index.html`: the language, the title and metadata that search engines and link previews read, and the content, there before any script loads. Then Bun bundles and minifies the script, CSS and assets next to it.

While it prerenders, event handlers aren't registered and `onMount` callbacks don't run, and `resource` data is awaited (up to `timeout`, 10 seconds by default). Code that needs a real browser, like layout reads, belongs in `onMount`; if `main.ts` throws while prerendering, the build stops with [E106](../errors.md#e106).

The build then checks the prerendered page with the [accessibility audit](accessibility.md#the-rules), and stops with [E107](../errors.md#e107) and the list of problems when it finds any. The rules about colors, focus styles, sizes and the order on the screen need a real browser, so they don't run here. `--no-audit` skips the check.

In the browser, `main.ts` runs again and takes over: `head()` replaces the tags the build wrote (it marks them `data-fia-head`), and `body()` [hydrates](server-rendering.md#on-the-client) the prerendered content (the build marks the body `data-fia-hydrate`). It keeps the page's nodes and attaches handlers and bindings to them, and text typed into a field before the script loaded stays. Where `main.ts` renders something else in the browser, the rest of that element is rendered fresh, with a [W108](../errors.md#w108) warning. With `--no-prerender` the page starts empty, and `body()` renders it.

## From code

`run` is the command line. `dev` and `build` do the same from code:

```ts
import type { BuildRuntime } from "fia/build"; // @hide
declare const Bun: BuildRuntime; // @hide
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { build, dev } from "fia/build";

const started = await dev({ bun: Bun, cwd: "/path/to/app", port: 8080 });
if (started.ok) {
  console.log(`Serving at ${started.value.url}`);
  started.value.stop();
}

const built = await build({ bun: Bun, dom: GlobalRegistrator, cwd: "/path/to/app", outdir: "public" });
if (built.ok) {
  for (const file of built.value.files) console.log(file.path, file.size);
}
```

- `DevOptions`: `bun`, `cwd`, and optionally `entry`, `port`, `hmr`, and `warn` to print [W002](../errors.md#w002) somewhere other than `console.warn`. `dev` returns a `Result<DevServer, FiaError<"E105">>` whose `DevServer` holds `url`, `hmr` (whether hot reload is on) and `stop()`.
- `BuildOptions`: `bun`, `cwd`, `dom`, and optionally `entry`, `outdir`, `prerender`, `audit` (`false`, or the [options](accessibility.md#running-the-audit-yourself) of the audit, such as `{ disable: ["W231"] }`), `url` (what `location` says while prerendering) and `timeout`. `build` returns a `Result<BuildResult, FiaError<"E105" | "E106" | "E107">>`, where `BuildResult` holds `success`, the `files` written, and the bundler's `logs`. A failed bundle doesn't throw; check `success`.
- `RunOptions`: those of `build`, plus `argv`, and `log` and `error` to print somewhere other than the console.

With no entry file, `dev` and `build` return an [E105](../errors.md#e105) `Result` and `run` prints it and returns `1`.
