/**
 * Build the docs site (src/docs) into docs/, which GitHub Pages serves.
 *
 *   bun run build:docs            build docs/
 *   bun run dev:docs              serve on :4001 from a temp dir, rebuild + reload on change
 *
 * Everything in docs/ is generated here; never edit it by hand. Facts the
 * site shows come from the repository at build time (`__SITE__`): the version
 * (jsr.json), size budgets (size-limits.json), the framework benchmark
 * (bench/frameworks/results.json) and the demo sources (src/docs/demos). The API reference (JSDoc in src/core) goes to
 * docs/api.md, which the site fetches only when #/api or search needs it.
 */

import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, watch, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join, resolve, sep } from "path";
import { Window } from "happy-dom";
import { renderToString } from "../src/core/server/server";
import { SECTIONS } from "../src/docs/content/pages";
import { apiMarkdown } from "../src/docs/lib/api-md";
import { visibleCode } from "../src/docs/lib/markdown";
import { buildPages } from "../src/docs/lib/site-model";
import { Page } from "../src/docs/page";
import { RunPage } from "../src/docs/run/page";
import type { SiteData } from "../src/docs/site-data";
import { summarize, type Results } from "../bench/frameworks/results";
import { ROOT, extractApi } from "./docs/api";

export const SITE_URL = "https://o-sofos.github.io/fia/";
const REPO = "https://github.com/o-sofos/fia";
const RAW = "https://raw.githubusercontent.com/o-sofos/fia/main";

const read = (path: string) => readFileSync(join(ROOT, path), "utf8");

/** Files and folders in docs/ that this build owns */
export const OUTPUTS = ["index.html", "main.js", "run.html", "run.js", "run.licenses.txt", "styles.css", "assets", "llms.txt", "llms-full.txt", "api.md"];

/**
 * How many of Fia's codes are found before the code runs, from the errors
 * page's "What catches each code" table. soundness.codes.test.ts holds that
 * table to the truth, so the landing page's numbers are true as well.
 */
function caught(codes: RegExp): number {
  const rows = [...read("src/docs/content/errors.md").matchAll(/^\| \[([EWP]\d{3})\]\(#\w+\) \| ([^|]+?) \|/gm)].filter(([, code = ""]) => codes.test(code));
  return rows.filter(([, , by]) => by === "Compiler" || by === "`fia-analyzer`").length;
}

export function siteData(): SiteData {
  const demosDir = join(ROOT, "src/docs/demos");
  return {
    version: JSON.parse(read("jsr.json")).version,
    repo: REPO,
    sizes: (JSON.parse(read("size-limits.json")) as { name: string; gzip: number }[]).map(({ name, gzip }) => ({ name, gzip })),
    caught: { all: caught(/./), accessibility: caught(/^W2/) },
    benchmark: summarize(JSON.parse(read("bench/frameworks/results.json")) as Results),
    demos: Object.fromEntries(
      readdirSync(demosDir)
        .filter((f) => f.endsWith(".ts") && f !== "index.ts")
        .sort()
        .map((f) => [f.slice(0, -3), readFileSync(join(demosDir, f), "utf8")]),
    ),
  };
}

/** The API reference page as Markdown: docs/api.md, which the site fetches for #/api */
export function apiPage(): string {
  // Element factories are listed by name only on the reference page
  const entries = extractApi().entries.map((e) =>
    e.kind === "element" ? { ...e, signature: "", doc: "", params: [], returns: "", examples: [], source: "" } : e,
  );
  return apiMarkdown(entries, REPO);
}

/**
 * llms.txt (an index for coding agents), llms-full.txt (every page as
 * Markdown) and api.md (the generated API reference as Markdown, which the
 * site shows as #/api and pages link to on GitHub)
 */
function llmsFiles(site: SiteData, api: string): { index: string; full: string } {
  const builtPages = buildPages(SECTIONS, { api });
  if (!builtPages.ok) throw new Error(builtPages.error);
  const pages = builtPages.value;
  const index = [
    "# Fia",
    "",
    "> Fia (@fia/core on JSR) is a zero-dependency, type-safe reactive UI library for TypeScript: fine-grained signals and typed element functions, with no JSX, no virtual DOM and no compiler. State is immutable by default.",
    "",
    `Version ${site.version}. The pages below are Markdown. All of them in one file: ${SITE_URL}llms-full.txt`,
    "Before writing Fia code, read the best practices page: it lists the idioms and the mistakes to avoid. The coding agents page has the working loop, how to read Fia's type errors, and how to test.",
    "",
  ];
  for (const section of SECTIONS) {
    index.push(`## ${section.title}`, "");
    for (const def of section.pages) {
      const page = pages.find((p) => p.slug === def.slug)!;
      // Generated pages are written next to the site as <slug>.md
      const url = page.file ? `${RAW}/${page.file}` : `${SITE_URL}${page.slug}.md`;
      const lead = page.blocks.find((b) => b.type === "paragraph");
      const summary = lead && lead.type === "paragraph" ? `: ${lead.text.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")}` : "";
      index.push(`- [${page.title}](${url})${summary}`);
    }
    index.push("");
  }
  const full = pages
    .map((p) => {
      const md = p.source.replace(/```(\w*)[^\n]*\n([\s\S]*?)```/g, (_m, lang: string, code: string) => "```" + lang + "\n" + visibleCode(code, lang) + "```");
      return `<!-- ${p.file ?? `generated: ${SITE_URL}${p.slug}.md`} -->\n\n${md.trim()}\n`;
    })
    .join("\n---\n\n");
  return { index: index.join("\n"), full };
}

/** A page of src/docs, rendered to HTML. */
async function shell(page: () => HTMLElement): Promise<string> {
  const window = new Window();
  try {
    return `<!doctype html>\n${renderToString(page, { window })}\n`;
  } finally {
    await window.happyDOM.close();
  }
}

/** The licenses of the packages in a bundle: they ask to be passed on with the code */
function licenses(inputs: readonly string[]): string {
  const names = new Set(inputs.flatMap((path) => /node_modules\/((?:@[^/]+\/)?[^/]+)\//.exec(path)?.[1] ?? []));
  return [...names]
    .sort()
    .map((name) => `${name}\n\n${read(`node_modules/${name}/LICENSE`).trim()}\n`)
    .join("\n---\n\n");
}

/** Build the site into `outDir` (default docs/); `preview` adds the reload script. Throws on a bundling error. */
export async function buildDocs(outDir = join(ROOT, "docs"), preview = false): Promise<void> {
  const site = siteData();
  // Bundle first, so a failed build leaves the previous docs/ in place
  const bundleDir = mkdtempSync(join(tmpdir(), "fia-docs-bundle-"));
  try {
    const result = await Bun.build({
      entrypoints: [join(ROOT, "src/docs/main.ts")],
      outdir: bundleDir,
      target: "browser",
      minify: true,
      define: { __SITE__: JSON.stringify(site) },
    });
    if (!result.success) {
      throw new Error(`docs build failed:\n${result.logs.map(String).join("\n")}`);
    }
    // The frame edited examples run in: a classic script of its own, loaded on the first Run
    const run = await Bun.build({
      entrypoints: [join(ROOT, "src/docs/run/main.ts")],
      outdir: bundleDir,
      naming: "run.js",
      target: "browser",
      format: "iife",
      minify: true,
      metafile: true,
      banner: "/*! Holds other packages: see run.licenses.txt */",
    });
    if (!run.success || !run.metafile) {
      throw new Error(`docs build failed:\n${run.logs.map(String).join("\n")}`);
    }
    writeFileSync(join(bundleDir, "run.licenses.txt"), licenses(Object.keys(run.metafile.inputs)));
    mkdirSync(outDir, { recursive: true });
    for (const name of OUTPUTS) rmSync(join(outDir, name), { recursive: true, force: true });
    cpSync(bundleDir, outDir, { recursive: true });
  } finally {
    rmSync(bundleDir, { recursive: true, force: true });
  }

  writeFileSync(join(outDir, "index.html"), await shell(() => Page(preview)));
  writeFileSync(join(outDir, "run.html"), await shell(RunPage));
  cpSync(join(ROOT, "src/docs/styles.css"), join(outDir, "styles.css"));
  cpSync(join(ROOT, "src/docs/assets"), join(outDir, "assets"), {
    recursive: true,
    filter: (src) => !src.includes(":Zone.Identifier"),
  });
  const api = apiPage();
  const llms = llmsFiles(site, api);
  writeFileSync(join(outDir, "llms.txt"), llms.index);
  writeFileSync(join(outDir, "llms-full.txt"), llms.full);
  writeFileSync(join(outDir, "api.md"), api);
}

if (import.meta.main) {
  const serve = process.argv.includes("--serve");
  // Serving builds elsewhere so docs/ never ships the reload script
  const outDir = serve ? join(tmpdir(), "fia-docs-dev") : join(ROOT, "docs");

  const t0 = performance.now();
  await buildDocs(outDir, serve);
  console.log(`${serve ? outDir : "docs/"} built in ${Math.round(performance.now() - t0)}ms`);

  if (serve) {
    const root = resolve(outDir);
    const server = Bun.serve({
      // Local preview only: not reachable from other machines
      hostname: "127.0.0.1",
      port: Number(process.env["PORT"] ?? 4001),
      fetch(req, srv) {
        const url = new URL(req.url);
        if (url.pathname === "/_reload") return srv.upgrade(req) ? undefined : new Response("upgrade failed", { status: 400 });
        let path: string;
        try {
          path = resolve(join(root, url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname)));
        } catch {
          return new Response("Bad request", { status: 400 });
        }
        // Inside the output folder itself, not a sibling that shares its name as a prefix
        const inside = path.startsWith(root + sep);
        // Any origin, as on GitHub Pages: the frame examples run in has one of its own
        return inside && existsSync(path) ? new Response(Bun.file(path), { headers: { "Access-Control-Allow-Origin": "*" } }) : new Response("Not found", { status: 404 });
      },
      websocket: {
        open: (ws) => {
          ws.subscribe("reload");
        },
        message() {},
      },
    });
    console.log(`Serving the docs at http://localhost:${server.port} (rebuilds on change). Run \`bun run build:docs\` to update docs/.`);

    let timer: ReturnType<typeof setTimeout> | undefined;
    const rebuild = () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        try {
          await buildDocs(outDir, true);
          server.publish("reload", "reload");
          console.log("rebuilt");
        } catch (e) {
          console.error(e instanceof Error ? e.message : e);
        }
      }, 80);
    };
    for (const dir of ["src/docs", "src/core"]) watch(join(ROOT, dir), { recursive: true }, rebuild);
  }
}
