/**
 * Dev server and production build for an app written as one `main.ts`, with
 * no HTML file: the page is generated. `html()`, `head()` and `body()` in
 * `main.ts` say what goes in it.
 *
 * - `dev()` serves the app with Bun's bundler and hot reload.
 * - `build()` runs `main.ts` once in a DOM implementation you provide
 *   (happy-dom) to prerender the page, checks that page's accessibility,
 *   then bundles it into `dist/`.
 * - `run()` is the command line: `fia dev`, `fia build`.
 *
 * Fia stays dependency-free and runtime-agnostic: you pass in `Bun` and
 * the DOM, as the starter template's `scripts/fia.ts` does.
 *
 * @module
 */

import { audit, type AuditOptions } from "../a11y/audit";
import { setServerRendering } from "../context/context";
import { HYDRATE, PRERENDERED, disposeDocument } from "../elements/DocumentElementFactory";
import { fiaError, fiaMessage, type FiaError } from "../errors";
import { resourcesInFlight } from "../reactivity/resource";
import { err, ok, type Result } from "../result/result";

/**
 * The part of the `Bun` global the dev server and build use. Typed
 * structurally so Fia needs no Bun types: pass `Bun` itself.
 */
export interface BuildRuntime {
  /** `Bun.serve`: serves the generated page (an HTML import) with hot reload. */
  serve(options: {
    port?: number;
    routes: Record<string, HtmlBundle>;
    development: boolean | { hmr: boolean; console: boolean };
  }): { readonly url: URL; stop(): unknown };
  /** `Bun.build`: bundles the generated page, its script, CSS and assets. */
  build(options: { entrypoints: string[]; outdir: string; minify: boolean; throw: boolean }): Promise<{
    readonly success: boolean;
    readonly logs: readonly unknown[];
    readonly outputs: readonly { readonly path: string; readonly size: number }[];
  }>;
  /** `Bun.write`: writes the generated page (creating its folder). */
  write(path: string, data: string): Promise<number>;
  /** `Bun.file`: finds the entry. */
  file(path: string): { exists(): Promise<boolean> };
}

/** What importing an HTML file gives in Bun (`HTMLBundle`): a page `serve` can route to. */
export interface HtmlBundle {
  /** The HTML file's path. */
  readonly index: string;
}

/**
 * A DOM to prerender in, installed as globals while `main.ts` runs once:
 * `GlobalRegistrator` from `@happy-dom/global-registrator`.
 */
export interface PrerenderDom {
  /** Install `window`, `document` and the other DOM globals. */
  register(options?: { url?: string }): void;
  /** Remove them again. */
  unregister(): Promise<unknown>;
}

/** Options for {@link dev}. */
export interface DevOptions {
  /** The `Bun` global. */
  readonly bun: BuildRuntime;
  /** The project folder (`process.cwd()`); the entry and `.fia/` are in it. */
  readonly cwd: string;
  /** The app's entry, relative to `cwd`. Default: `src/main.ts` if it exists, else `main.ts`. */
  readonly entry?: string;
  /** Port to listen on. Default 3000. */
  readonly port?: number;
  /**
   * Hot reload. Default true. When the system has no file watcher left to
   * give it, `dev` serves without it and warns with W002.
   */
  readonly hmr?: boolean;
  /** Where to print warnings. Default `console.warn`. */
  readonly warn?: (message: string) => void;
}

/** Options for {@link build}. */
export interface BuildOptions {
  /** The `Bun` global. */
  readonly bun: BuildRuntime;
  /** The project folder (`process.cwd()`); the entry, `.fia/` and `dist/` are in it. */
  readonly cwd: string;
  /** The DOM to prerender in: `GlobalRegistrator` from `@happy-dom/global-registrator`. Omit it, or set `prerender: false`, to build without prerendering. */
  readonly dom?: PrerenderDom;
  /** The app's entry, relative to `cwd`. Default: `src/main.ts` if it exists, else `main.ts`. */
  readonly entry?: string;
  /** Output folder, relative to `cwd`. Default `dist`. */
  readonly outdir?: string;
  /** Run `main.ts` once at build time and put its head and body in the HTML. Default true when `dom` is given. */
  readonly prerender?: boolean;
  /**
   * Check the prerendered page with the accessibility audit (`fia/a11y`),
   * and stop with `E107` when it finds something. Default true. Pass the
   * audit's options to change what it checks (`{ disable: ["W231"] }`), or
   * `false` to skip it. The rules about colors, focus styles, sizes and
   * order on the screen need a real browser, so they don't run here.
   */
  readonly audit?: boolean | AuditOptions;
  /** The page's URL while prerendering (what `location` says). Default `http://localhost/`. */
  readonly url?: string;
  /** Give up waiting for `resource` data while prerendering after this many milliseconds. Default 10000. */
  readonly timeout?: number;
}

/** What {@link build} produced. */
export interface BuildResult {
  /** Whether bundling succeeded. When it didn't, `logs` says why. */
  readonly success: boolean;
  /** The files written, with their sizes in bytes. */
  readonly files: readonly { readonly path: string; readonly size: number }[];
  /** The bundler's messages. */
  readonly logs: readonly unknown[];
}

/** A running dev server. */
export interface DevServer {
  /** Where it serves the app. */
  readonly url: URL;
  /** Whether hot reload is on: false when turned off, or when the system had no file watcher for it (W002). */
  readonly hmr: boolean;
  /** Stop serving. */
  stop(): void;
}

/** Options for {@link run}: those of {@link build} plus the command line. */
export interface RunOptions extends BuildOptions {
  /** The arguments after the script: `["dev"]`, `["build", "src/main.ts", "--outdir", "out"]`. */
  readonly argv: readonly string[];
  /** Where to print. Default `console.log` / `console.error`. */
  readonly log?: (line: string) => void;
  /** Where to print errors. Default `console.error`. */
  readonly error?: (line: string) => void;
}

/** Folder (in the project) for the generated page. */
const WORK = ".fia";

/** Join path segments with `/` (Bun accepts it on every platform). */
function join(...parts: string[]): string {
  return parts
    .map((p, i) => (i === 0 ? p.replace(/[\\/]+$/, "") : p.replace(/^[\\/]+|[\\/]+$/g, "")))
    .filter((p) => p !== "")
    .join("/");
}

/** `entry` without a leading `./`, with `/` separators. */
function normalize(entry: string): string {
  return entry.replace(/\\/g, "/").replace(/^\.\//, "");
}

/** The entry to use: the one given, else `src/main.ts`, else `main.ts`. Returns E105 when there's none. */
async function findEntry(bun: BuildRuntime, cwd: string, entry: string | undefined): Promise<Result<string, FiaError<"E105">>> {
  const candidates = entry !== undefined ? [normalize(entry)] : ["src/main.ts", "main.ts"];
  for (const candidate of candidates) {
    if (await bun.file(join(cwd, candidate)).exists()) return ok(candidate);
  }
  return err(
    fiaError(
      "E105",
      `found no entry: ${candidates.map((c) => join(cwd, c)).join(" or ")} doesn't exist. Create it, or name the entry: fia dev path/to/main.ts.`,
    ),
  );
}

/** Escape a value for an HTML attribute in double quotes. */
function escapeAttr(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
}

/** What a prerender put in the page. */
interface Prerendered {
  /** Attributes of `<html>`, as ` name="value"`. */
  readonly htmlAttrs: string;
  /** The head tags, each marked with {@link PRERENDERED}. */
  readonly head: string;
  /** Whether the app set a viewport itself. */
  readonly viewport: boolean;
  /** Attributes of `<body>`, as ` name="value"`, with {@link HYDRATE} when it has content. */
  readonly bodyAttrs: string;
  /** The body's content. */
  readonly body: string;
}

/** The page shell: the prerendered parts, and the entry as a module script. */
function page(entry: string, parts: Prerendered): string {
  // The page is written to .fia/, one folder down from the entry's root
  const src = `../${entry}`;
  const viewport = parts.viewport ? "" : `\n<meta name="viewport" content="width=device-width, initial-scale=1">`;
  return `<!doctype html>
<html${parts.htmlAttrs}>
<head>
<meta charset="utf-8">${viewport}${parts.head ? `\n${parts.head}` : ""}
<script type="module" src="${escapeAttr(src)}"></script>
</head>
<body${parts.bodyAttrs}>${parts.body}</body>
</html>
`;
}

const EMPTY: Prerendered = { htmlAttrs: "", head: "", viewport: false, bodyAttrs: "", body: "" };

/** An element's attributes, as ` name="value"`. */
function attributes(el: Element): string {
  let out = "";
  for (const attr of Array.from(el.attributes)) out += ` ${attr.name}="${escapeAttr(attr.value)}"`;
  return out;
}

/** The rules that read what only a browser works out: layout, and which color is where. */
const NEEDS_BROWSER: readonly string[] = ["focus-visible", "color-contrast", "scroll-focus", "field-contrast", "link-in-text", "visual-order", "target-size"];
/** The rules about content that an app rendering none at build time has only later. */
const NEEDS_CONTENT: readonly string[] = ["landmark-main", "page-has-heading-one", "landmark-content"];

/** What the audit finds in the prerendered page, a message each. */
function auditPage(options: AuditOptions): string[] {
  const disable = [...NEEDS_BROWSER, ...(document.body.childElementCount === 0 ? NEEDS_CONTENT : []), ...(options.disable ?? [])];
  return audit(document, { ...options, disable }).map((v) => v.message);
}

/** Prerenders so far: a new query each time makes the entry run again, not come from the module cache. */
let prerenders = 0;

/**
 * Run the entry once in `dom` and read back what `html()`, `head()` and
 * `body()` rendered. Event handlers and `onMount` stay off, as in
 * `renderToString`; `resource` data is awaited up to `timeout`.
 */
async function prerender(file: string, dom: PrerenderDom, url: string, timeout: number, check: AuditOptions | undefined): Promise<Result<Prerendered, FiaError<"E106" | "E107">>> {
  dom.register({ url });
  setServerRendering(true);
  try {
    try {
      await import(`${file}?prerender=${++prerenders}`);
    } catch (cause) {
      return err(
        fiaError(
          "E106",
          `prerendering ${file} threw: ${cause instanceof Error ? cause.message : String(cause)}. The build runs main.ts once outside the browser; move code that needs a real browser (layout, browser-only APIs) into onMount, or build with --no-prerender.`,
          cause,
        ),
      );
    }
    // Let bindings settle, and data load
    const deadline = Date.now() + timeout;
    do {
      await new Promise((resolve) => setTimeout(resolve, 0));
    } while (resourcesInFlight() > 0 && Date.now() < deadline);

    const problems = check !== undefined ? auditPage(check) : [];
    if (problems.length > 0) {
      return err(
        fiaError(
          "E107",
          `the page ${file} renders has ${problems.length === 1 ? "an accessibility problem" : `${problems.length} accessibility problems`}. Fix ${problems.length === 1 ? "it" : "them"}, or build with --no-audit.\n${problems.map((p) => `  ${p}`).join("\n")}\n`,
        ),
      );
    }

    const htmlAttrs = attributes(document.documentElement);
    const head: string[] = [];
    let viewport = false;
    for (const el of Array.from(document.head.children)) {
      if (el.localName === "meta" && el.getAttribute("name") === "viewport") viewport = true;
      // The page declares its own charset, first, where the browser reads it
      if (el.localName === "meta" && el.hasAttribute("charset")) continue;
      el.setAttribute(PRERENDERED, "");
      head.push(el.outerHTML);
    }
    // body() in the browser adopts the prerendered nodes instead of rendering them again
    const body = document.body.innerHTML;
    if (body !== "") document.body.setAttribute(HYDRATE, "");
    return ok({ htmlAttrs, head: head.join("\n"), viewport, bodyAttrs: attributes(document.body), body });
  } finally {
    disposeDocument();
    setServerRendering(false);
    await dom.unregister();
  }
}

/**
 * Serve the app with hot reload: generates the page for the entry in
 * `.fia/index.html` and serves it with Bun's bundler, which follows the
 * entry's imports (TypeScript, CSS, assets).
 *
 * @example
 * ```ts
 * import { dev } from "@fia/core/build";
 * import type { BuildRuntime } from "@fia/core/build"; // @hide
 * declare const Bun: BuildRuntime; // @hide
 * declare const process: { cwd(): string }; // @hide
 *
 * const started = await dev({ bun: Bun, cwd: process.cwd() });
 * if (started.ok) console.log(`Serving at ${started.value.url}`);
 * ```
 *
 * @example
 * ```ts
 * import { dev } from "@fia/core/build";
 * import type { BuildRuntime } from "@fia/core/build"; // @hide
 * declare const Bun: BuildRuntime; // @hide
 * declare const process: { cwd(): string }; // @hide
 *
 * // Another entry, port 4000, and no hot reload
 * const started = await dev({ bun: Bun, cwd: process.cwd(), entry: "src/app.ts", port: 4000, hmr: false });
 * if (!started.ok) console.error(started.error.message);
 * else started.value.stop(); // stops serving when the script is done
 * ```
 *
 * @param options - `Bun`, the project folder, and optionally the entry, port and hot reload
 * @returns A Result of the running server, or `E105` when there's no entry
 */
export async function dev(options: DevOptions): Promise<Result<DevServer, FiaError<"E105">>> {
  const { bun, cwd } = options;
  const entry = await findEntry(bun, cwd, options.entry);
  if (!entry.ok) return entry;
  const html = join(cwd, WORK, "index.html");
  await bun.write(html, page(entry.value, EMPTY));
  // Bun (1.2+; Fia needs 1.5) gives an HTMLBundle as an HTML file's default export
  const { default: bundle } = (await import(html)) as { readonly default: HtmlBundle };
  // `development: true` would still start the file watcher: say hmr: false
  const serve = (hmr: boolean) =>
    bun.serve({ port: options.port ?? 3000, routes: { "/*": bundle }, development: { hmr, console: true } });
  let hmr = options.hmr ?? true;
  let server: ReturnType<typeof serve>;
  try {
    server = serve(hmr);
  } catch (e) {
    const limit = hmr ? watcherLimit(e) : undefined;
    if (limit === undefined) throw e;
    const warn = options.warn ?? ((message: string) => console.warn(message));
    warn(
      fiaMessage(
        "W002",
        `hot reload is off: the system has no file watcher left for it (${limit}). The app is served without it, so reload the page to see a change. To get it back, close programs that watch files (editors, other dev servers), or raise the limit on Linux: sudo sysctl ${limit === "EMFILE" ? "fs.inotify.max_user_instances=1024" : "fs.inotify.max_user_watches=524288"}.`,
      ),
    );
    hmr = false;
    server = serve(false);
  }
  const running = server;
  return ok({ url: running.url, hmr, stop: () => void running.stop() });
}

/**
 * Whether `error` is Bun failing to start the dev server's file watcher
 * because the system ran out of them: `EMFILE` (no inotify instance left)
 * or `ENOSPC` (no watch left). Bun reports it only in the message.
 */
function watcherLimit(error: unknown): "EMFILE" | "ENOSPC" | undefined {
  if (!(error instanceof Error) || !/file watcher/i.test(error.message)) return undefined;
  return /\bEMFILE\b/.test(error.message) ? "EMFILE" : /\bENOSPC\b/.test(error.message) ? "ENOSPC" : undefined;
}

/**
 * Build the app for production into `dist/`: prerender the page by running
 * the entry once in `dom` (so the HTML has its title, metadata and content
 * before any script runs), check that page with the accessibility audit, then
 * bundle and minify it with Bun.
 *
 * @example
 * ```ts
 * import { GlobalRegistrator } from "@happy-dom/global-registrator";
 * import { build } from "@fia/core/build";
 * import type { BuildRuntime } from "@fia/core/build"; // @hide
 * declare const Bun: BuildRuntime; // @hide
 * declare const process: { cwd(): string; exit(code: number): never }; // @hide
 *
 * const built = await build({ bun: Bun, dom: GlobalRegistrator, cwd: process.cwd() });
 * if (!built.ok || !built.value.success) process.exit(1);
 * ```
 *
 * @example
 * ```ts
 * import { build } from "@fia/core/build";
 * import type { BuildRuntime } from "@fia/core/build"; // @hide
 * declare const Bun: BuildRuntime; // @hide
 * declare const process: { cwd(): string }; // @hide
 *
 * // No prerendering: the page is only bundled, into out/
 * const built = await build({ bun: Bun, cwd: process.cwd(), prerender: false, outdir: "out" });
 * if (built.ok) for (const file of built.value.files) console.log(file.path, file.size);
 * ```
 *
 * @param options - `Bun`, the project folder, the DOM to prerender in, and optionally the entry and output folder
 * @returns A Result of the build output, or `E105` (no entry), `E106` (the entry threw) or `E107` (the page has accessibility problems)
 */
export async function build(options: BuildOptions): Promise<Result<BuildResult, FiaError<"E105" | "E106" | "E107">>> {
  const { bun, cwd, dom } = options;
  const entry = await findEntry(bun, cwd, options.entry);
  if (!entry.ok) return entry;
  let parts = EMPTY;
  if (dom !== undefined && options.prerender !== false) {
    const rendered = await prerender(join(cwd, entry.value), dom, options.url ?? "http://localhost/", options.timeout ?? 10_000, options.audit === false ? undefined : typeof options.audit === "object" ? options.audit : {});
    if (!rendered.ok) return rendered;
    parts = rendered.value;
  }
  const html = join(cwd, WORK, "index.html");
  await bun.write(html, page(entry.value, parts));
  const out = await bun.build({ entrypoints: [html], outdir: join(cwd, options.outdir ?? "dist"), minify: true, throw: false });
  return ok({ success: out.success, logs: out.logs, files: out.outputs.map((o) => ({ path: o.path, size: o.size })) });
}

const USAGE = `Usage:
  fia dev [entry] [--port 3000] [--no-hmr]  serve the app with hot reload
  fia build [entry] [--outdir dist] [--no-prerender] [--no-audit]
                                            build for production

The entry defaults to src/main.ts, or main.ts.`;

/**
 * The `fia` command line: `dev` serves the app, `build` builds it. Prints
 * what it did and returns the exit code (the dev server keeps running).
 *
 * @example
 * ```ts
 * // scripts/fia.ts — `bun scripts/fia.ts dev`, `bun scripts/fia.ts build`
 * import { GlobalRegistrator } from "@happy-dom/global-registrator";
 * import { run } from "@fia/core/build";
 * import type { BuildRuntime } from "@fia/core/build"; // @hide
 * declare const Bun: BuildRuntime; // @hide
 * declare const process: { argv: string[]; cwd(): string; exitCode?: number }; // @hide
 *
 * process.exitCode = await run({ bun: Bun, dom: GlobalRegistrator, cwd: process.cwd(), argv: process.argv.slice(2) });
 * ```
 *
 * @example
 * ```ts
 * // scripts/build-static.ts — builds without prerendering, whatever the arguments
 * import { run } from "@fia/core/build";
 * import type { BuildRuntime } from "@fia/core/build"; // @hide
 * declare const Bun: BuildRuntime; // @hide
 * declare const process: { cwd(): string; exitCode?: number }; // @hide
 *
 * process.exitCode = await run({ bun: Bun, cwd: process.cwd(), argv: ["build", "--no-prerender"] });
 * ```
 *
 * @param options - Those of {@link build}, plus the arguments
 * @returns 0 on success, 1 on failure
 */
export async function run(options: RunOptions): Promise<number> {
  const log = options.log ?? ((line: string) => console.log(line));
  const error = options.error ?? ((line: string) => console.error(line));
  const [command, ...rest] = options.argv;
  let entry: string | undefined;
  let port: number | undefined;
  let outdir: string | undefined;
  let hmr = true;
  let prerenderOn = options.prerender ?? true;
  let check = options.audit ?? true;
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i]!;
    if (arg === "--port") port = Number(rest[++i]);
    else if (arg === "--outdir") outdir = rest[++i];
    else if (arg === "--no-hmr") hmr = false;
    else if (arg === "--no-prerender") prerenderOn = false;
    else if (arg === "--no-audit") check = false;
    else if (!arg.startsWith("-") && entry === undefined) entry = arg;
    else {
      error(`Unknown option ${arg}.\n\n${USAGE}`);
      return 1;
    }
  }
  if (port !== undefined && !(Number.isInteger(port) && port > 0)) {
    error(`--port needs a port number.\n\n${USAGE}`);
    return 1;
  }
  try {
    if (command === "dev") {
      const started = await dev({ bun: options.bun, cwd: options.cwd, hmr, warn: error, ...(entry !== undefined && { entry }), ...(port !== undefined && { port }) });
      if (!started.ok) {
        error(started.error.message);
        return 1;
      }
      log(`fia dev: serving at ${started.value.url}${started.value.hmr ? "" : " (hot reload off)"}`);
      return 0;
    }
    if (command === "build") {
      const built = await build({
        ...options,
        prerender: prerenderOn,
        audit: check,
        ...(entry !== undefined && { entry }),
        ...(outdir !== undefined && { outdir }),
      });
      if (!built.ok) {
        error(built.error.message);
        return 1;
      }
      const result = built.value;
      for (const message of result.logs) error(String(message));
      if (!result.success) {
        error("fia build: bundling failed.");
        return 1;
      }
      for (const file of result.files) {
        const name = file.path.startsWith(options.cwd) ? file.path.slice(options.cwd.length + 1) : file.path;
        log(`  ${name}  ${(file.size / 1024).toFixed(1)} kB`);
      }
      return 0;
    }
  } catch (e) {
    error(e instanceof Error ? e.message : String(e));
    return 1;
  }
  error(USAGE);
  return command === undefined || command === "help" || command === "--help" ? 0 : 1;
}
