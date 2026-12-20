/**
 * Build the docs site (src/docs) into docs/, which GitHub Pages serves.
 *
 *   bun run build:docs            build docs/
 *   bun run dev:docs              serve on :4001 from a temp dir, rebuild + reload on change
 *
 * Everything in docs/ is generated here; never edit it by hand. Facts the
 * site shows come from the repository at build time (`__SITE__`): the version
 * (jsr.json), size budgets (size-limits.json), the API reference (JSDoc in
 * src/core) and the demo sources (src/docs/demos).
 */

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, watch, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { SECTIONS } from "../src/docs/content/pages";
import { apiMarkdown } from "../src/docs/lib/api-md";
import { visibleCode } from "../src/docs/lib/markdown";
import { buildPages } from "../src/docs/lib/site-model";
import type { SiteData } from "../src/docs/site-data";
import { ROOT, extractApi } from "./docs/api";

export const SITE_URL = "https://o-sofos.github.io/fia/";
const REPO = "https://github.com/o-sofos/fia";
const RAW = "https://raw.githubusercontent.com/o-sofos/fia/main";

const read = (path: string) => readFileSync(join(ROOT, path), "utf8");

/** Files and folders in docs/ that this build owns */
export const OUTPUTS = ["index.html", "main.js", "styles.css", "assets", "llms.txt", "llms-full.txt"];

export function siteData(): SiteData {
  const demosDir = join(ROOT, "src/docs/demos");
  return {
    version: JSON.parse(read("jsr.json")).version,
    repo: REPO,
    sizes: (JSON.parse(read("size-limits.json")) as { name: string; gzip: number }[]).map(({ name, gzip }) => ({ name, gzip })),
    // Element factories are listed by name only on the reference page
    api: extractApi().entries.map((e) =>
      e.kind === "element" ? { ...e, signature: "", doc: "", params: [], returns: "", examples: [], source: "" } : e,
    ),
    demos: Object.fromEntries(
      readdirSync(demosDir)
        .filter((f) => f.endsWith(".ts") && f !== "index.ts")
        .sort()
        .map((f) => [f.slice(0, -3), readFileSync(join(demosDir, f), "utf8")]),
    ),
  };
}

/** llms.txt (an index for coding agents) and llms-full.txt (every page as Markdown) */
function llmsFiles(site: SiteData): { index: string; full: string } {
  const pages = buildPages(SECTIONS, { api: apiMarkdown(site.api, REPO) });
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
      const url = page.file ? `${RAW}/${page.file}` : `${SITE_URL}#/${page.slug}`;
      const lead = page.blocks.find((b) => b.type === "paragraph");
      const summary = lead && lead.type === "paragraph" ? `: ${lead.text.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")}` : "";
      index.push(`- [${page.title}](${url})${summary}`);
    }
    index.push("");
  }
  const full = pages
    .map((p) => {
      const md = p.source.replace(/```(\w*)[^\n]*\n([\s\S]*?)```/g, (_m, lang: string, code: string) => "```" + lang + "\n" + visibleCode(code, lang) + "```");
      return `<!-- ${p.file ?? `generated: ${SITE_URL}#/${p.slug}`} -->\n\n${md.trim()}\n`;
    })
    .join("\n---\n\n");
  return { index: index.join("\n"), full };
}

/** Build the site into `outDir` (default docs/). Throws on a bundling error. */
export async function buildDocs(outDir = join(ROOT, "docs"), extraHead = ""): Promise<void> {
  const site = siteData();
  mkdirSync(outDir, { recursive: true });
  for (const name of OUTPUTS) rmSync(join(outDir, name), { recursive: true, force: true });

  const result = await Bun.build({
    entrypoints: [join(ROOT, "src/docs/main.ts")],
    outdir: outDir,
    target: "browser",
    minify: true,
    define: { __SITE__: JSON.stringify(site) },
  });
  if (!result.success) {
    throw new Error(`docs build failed:\n${result.logs.map(String).join("\n")}`);
  }

  const html = read("src/docs/index.html").replace("</head>", `${extraHead}</head>`);
  writeFileSync(join(outDir, "index.html"), html);
  cpSync(join(ROOT, "src/docs/styles.css"), join(outDir, "styles.css"));
  cpSync(join(ROOT, "src/docs/assets"), join(outDir, "assets"), {
    recursive: true,
    filter: (src) => !src.includes(":Zone.Identifier"),
  });
  const llms = llmsFiles(site);
  writeFileSync(join(outDir, "llms.txt"), llms.index);
  writeFileSync(join(outDir, "llms-full.txt"), llms.full);
}

if (import.meta.main) {
  const serve = process.argv.includes("--serve");
  // Serving builds elsewhere so docs/ never ships the reload script
  const outDir = serve ? join(tmpdir(), "fia-docs-dev") : join(ROOT, "docs");
  const reload = `<script>new WebSocket("ws://" + location.host + "/_reload").onmessage = () => location.reload();</script>`;

  const t0 = performance.now();
  await buildDocs(outDir, serve ? reload : "");
  console.log(`${serve ? outDir : "docs/"} built in ${Math.round(performance.now() - t0)}ms`);

  if (serve) {
    const server = Bun.serve({
      port: Number(process.env.PORT ?? 4001),
      fetch(req, srv) {
        const url = new URL(req.url);
        if (url.pathname === "/_reload") return srv.upgrade(req) ? undefined : new Response("upgrade failed", { status: 400 });
        const path = join(outDir, url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname));
        return path.startsWith(outDir) && existsSync(path) ? new Response(Bun.file(path)) : new Response("Not found", { status: 404 });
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
          await buildDocs(outDir, reload);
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
