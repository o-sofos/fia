/**
 * The docs gate: fails when the official docs (src/docs → docs/) have fallen
 * behind the code. Run by CI, by the Claude Code stop hook, and by hand:
 *
 *   bun run check:docs
 *
 * Checks:
 *  1. Every page under src/docs/content is listed in pages.ts and has a title.
 *  2. Every internal link points at an existing page and heading.
 *  3. Every `:::demo` exists.
 *  4. The API extractor sees exactly the entry points' runtime exports, and
 *     every public export is documented: values need JSDoc and a mention in
 *     a hand-written page; types need JSDoc. `@internal` exports are exempt
 *     from those, but like every export (element factories too) they need a
 *     description: JSR's score counts it. Every entry point has an @module
 *     doc, and every type declared in an entry file has JSDoc.
 *  5. Every `ts` code sample type-checks against the current source
 *     (`nocheck` opts out; `// @hide` and `// @ts-expect-error` lines are
 *     checked but not shown).
 *  6. docs/ is exactly what `bun run build:docs` produces.
 *  7. Every error/warning code src/core uses (a "E001"/"W001" literal) has
 *     an entry on the errors page, and every entry is still used.
 *  8. The page of measured numbers shows the newest file in evals/numbers,
 *     and the version in jsr.json has one (`bun run measure` writes both).
 *  9. The docs site passes Fia's own accessibility audit on every page, in
 *     both themes (scripts/check-a11y.ts, in its own process: it needs a DOM).
 * 10. The tests in src/docs pass: the code each landing page example shows, run
 *     as a visitor's edit would be, renders what the example itself does.
 *
 * README.md is held to 2 and 5 as well: its samples type-check, and its
 * links into the site point at real pages.
 */

import { Glob } from "bun";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join, relative } from "path";
import { SECTIONS } from "../src/docs/content/pages";
import { demos } from "../src/docs/demos";
import { apiMarkdown } from "../src/docs/lib/api-md";
import { resolveLink } from "../src/docs/lib/links";
import { CHECKED_LANGS, collectLinks, parse, parseInline, type Block } from "../src/docs/lib/markdown";
import { buildPages, type Page } from "../src/docs/lib/site-model";
import { MISTAKES } from "../src/docs/ui/mistakes";
import { buildDocs } from "./build-docs";
import { PAGE, newest, withReport } from "../evals/numbers";

/** Files in docs/ that belong to GitHub Pages, not to the build */
const PAGES_FILES = new Set(["CNAME", ".nojekyll"]);
import { ENTRY_POINTS, ROOT, extractApi } from "./docs/api";
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { check } from "../src/core/analyzer/analyzer";

/** Start a command now and read its result later, so the slow checks overlap. */
const start = (cmd: string[]): Promise<{ readonly out: string; readonly exitCode: number }> => {
  const proc = Bun.spawn(cmd, { cwd: ROOT, stdout: "pipe", stderr: "pipe" });
  return Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited])
    .then(([stdout, stderr, exitCode]) => ({ out: stdout + stderr, exitCode }));
};
// Section 9 needs nothing from the others, and is the slowest after the samples
const siteAudit = start(["bun", join(ROOT, "scripts/check-a11y.ts")]);
const siteTests = start(["bun", "test", "src/docs"]);

const errors: string[] = [];
const fail = (where: string, message: string) => errors.push(`${where}: ${message}`);
const timings: string[] = [];
const time = async <T>(label: string, fn: () => T | Promise<T>): Promise<T> => {
  const t0 = performance.now();
  const result = await fn();
  timings.push(`${label} ${Math.round(performance.now() - t0)}ms`);
  return result;
};

const CONTENT = "src/docs/content";
const api = extractApi();
const builtPages = buildPages(SECTIONS, { api: apiMarkdown(api.entries, "https://github.com/o-sofos/fia") });
if (!builtPages.ok) throw new Error(builtPages.error);
const pages = builtPages.value;
const bySlug = new Map(pages.map((p) => [p.slug, p]));
const where = (p: Page, line?: number) => `${p.file ?? `#/${p.slug}`}${line ? `:${line}` : ""}`;
const SITE = "https://o-sofos.github.io/fia/";
const version = (JSON.parse(readFileSync(join(ROOT, "jsr.json"), "utf8")) as { version: string }).version;
const readme = readFileSync(join(ROOT, "README.md"), "utf8");
const readmeBlocks = parse(readme);

function walk(blocks: Block[], visit: (b: Block) => void) {
  for (const b of blocks) {
    visit(b);
    if (b.type === "list") b.items.forEach((item) => walk(item, visit));
    if (b.type === "quote") walk(b.blocks, visit);
  }
}

// ── 1. Pages ────────────────────────────────────────────────────────────────
await time("pages", () => {
  const listed = new Set(pages.filter((p) => p.file).map((p) => p.file));
  for (const f of new Glob("**/*.md").scanSync(join(ROOT, CONTENT))) {
    if (f.includes(":Zone.Identifier")) continue;
    const file = `${CONTENT}/${f}`;
    if (!listed.has(file)) fail(file, "not listed in src/docs/content/pages.ts, so the site doesn't show it");
  }
  for (const p of pages) {
    const first = p.blocks[0];
    if (!first || first.type !== "heading" || first.level !== 1) fail(where(p), "must start with a `# Title` heading");
  }
});

// ── 2. Links and 3. demos ───────────────────────────────────────────────────
await time("links", () => {
  for (const p of pages) {
    for (const href of collectLinks(p.blocks)) {
      const target = resolveLink(href, p.slug);
      if (target.kind === "external") continue;
      const page = bySlug.get(target.slug);
      if (!page) fail(where(p), `link "${href}" points at a page that doesn't exist (${target.slug})`);
      else if (target.anchor && !page.headings.some((h) => h.id === target.anchor)) {
        fail(where(p), `link "${href}": ${page.slug} has no heading #${target.anchor}`);
      }
    }
    walk(p.blocks, (b) => {
      if (b.type === "demo" && !demos[b.name]) fail(where(p), `:::demo ${b.name} isn't registered in src/docs/demos/index.ts`);
    });
  }
  // README links into the site
  for (const href of collectLinks(readmeBlocks)) {
    if (!href.startsWith(`${SITE}#/`)) continue;
    const [slug = "", anchor = ""] = href.slice(SITE.length + 2).split("#");
    const page = bySlug.get(slug);
    if (!page) fail("README.md", `link ${href} points at a page that doesn't exist`);
    else if (anchor && !page.headings.some((h) => h.id === anchor)) fail("README.md", `link ${href}: no heading #${anchor}`);
  }
});

// ── Error codes: every code src/core uses has an entry on the errors page ───
await time("errors", async () => {
  const used = new Map<string, string>(); // code → first file using it
  for (const file of new Glob("src/core/**/*.ts").scanSync(ROOT)) {
    if (file.endsWith(".test.ts") || file.includes(":")) continue;
    const source = readFileSync(join(ROOT, file), "utf8");
    // A code is a string literal like "E001": passed to fiaMessage directly
    // or through a helper that does
    for (const m of source.matchAll(/["'`]([EW]\d{3})["'`]/g)) if (!used.has(m[1]!)) used.set(m[1]!, file);
  }
  const page = bySlug.get("errors");
  if (!page) {
    fail("src/docs/content/errors.md", "the errors page is missing (src/core's messages link to it)");
    return;
  }
  const documented = new Set(page.headings.filter((h) => /^[ew]\d{3}$/.test(h.id)).map((h) => h.id.toUpperCase()));
  for (const [code, file] of used) {
    if (!documented.has(code)) fail(file, `${code} has no entry on the errors page: add "### ${code}" with its cause and fix to src/docs/content/errors.md`);
  }
  for (const code of documented) {
    if (!used.has(code)) fail(where(page), `${code} is documented but src/core never uses it: remove its entry`);
  }
});

// ── 4. API coverage ─────────────────────────────────────────────────────────
await time("api", async () => {
  // The extractor must see exactly what each entry point exports at runtime
  for (const [spec, file] of ENTRY_POINTS) {
    const runtime = new Set(Object.keys(await import(join(ROOT, file))));
    const parsed = new Set([...api.exports.get(spec)!].filter(([, v]) => !v.isType).map(([k]) => k));
    for (const n of runtime) if (!parsed.has(n)) fail(file, `scripts/docs/api.ts can't see the export "${n}" of ${spec}; fix the extractor`);
    for (const n of parsed) if (!runtime.has(n)) fail(file, `scripts/docs/api.ts reports "${n}" for ${spec}, which isn't a runtime export`);
  }

  // Names mentioned in code (inline or blocks) on hand-written pages. A name a
  // code block declares itself (`const count = ...`) isn't a mention of an
  // export that happens to share it.
  const mentioned = new Set<string>();
  const addCode = (text: string, own = new Set<string>()) => {
    for (const m of text.matchAll(/[A-Za-z_$][\w$]*/g)) if (!own.has(m[0])) mentioned.add(m[0]);
  };
  const declared = (code: string) =>
    new Set([...code.matchAll(/\b(?:const|let|var|function|class|interface|type|enum)\s+([A-Za-z_$][\w$]*)/g)].map((m) => m[1]!));
  for (const p of pages) {
    if (!p.file) continue;
    walk(p.blocks, (b) => {
      if (b.type === "code") addCode(b.code, declared(b.code));
      const texts = b.type === "paragraph" || b.type === "heading" ? [b.text] : b.type === "table" ? [...b.head, ...b.rows.flat()] : [];
      for (const t of texts) {
        const visit = (nodes: ReturnType<typeof parseInline>) => {
          for (const n of nodes) {
            if (n.type === "code") addCode(n.text);
            if ("children" in n) visit(n.children);
          }
        };
        visit(parseInline(t));
      }
    });
  }

  // JSR scores the package on these (jsr.io/@fia/core/score): every entry point
  // has a module doc, and every symbol it shows has a description. Hold 100%.
  for (const { name, source } of api.undescribed) {
    fail(source, `export ${name} has no description in its JSDoc, so JSR and editors show it undocumented. Write one; for @internal exports, put the sentence first and @internal on its own line`);
  }
  for (const [spec, file] of ENTRY_POINTS) {
    const src = readFileSync(join(ROOT, file), "utf8");
    const head = /^\s*\/\*\*([\s\S]*?)\*\//.exec(src);
    if (!head || !/@module\b/.test(head[1]!)) fail(file, `${spec} has no module doc: start the file with a JSDoc block that describes the entry point and has an @module tag`);
    // deno doc (JSR's docs) also lists the entry file's own types that its exports use
    const lines = src.split("\n");
    lines.forEach((line, i) => {
      const m = /^(?:declare\s+)?(?:type|interface)\s+([\w$]+)/.exec(line);
      if (!m) return;
      let j = i - 1;
      while (j >= 0 && lines[j]!.trim() === "") j--;
      if (j < 0 || !lines[j]!.trim().endsWith("*/")) fail(`${file}:${i + 1}`, `type ${m[1]} has no JSDoc; JSR lists it with the exports that use it`);
    });
  }

  for (const e of api.entries) {
    const loc = e.source || e.from.join(", ");
    if (e.kind === "type" || e.kind === "interface") continue;
    // Agents and editors show these examples on hover. Every overload of a
    // function gets one, and every function or element factory at least two:
    // a second call shows what the first one leaves out. (An element's
    // overloads are listed on its factory interface, with their own examples.)
    // Only a function has overloads: a class's signature lists its members
    const overloads = e.kind === "function" ? e.signature.split("\n").filter((l) => l.trim() && !l.startsWith("//")).length : 0;
    const need = Math.max(2, overloads);
    if (e.examples.length < need) {
      fail(loc, `export ${e.name} has ${e.examples.length} @example(s) in its JSDoc and needs ${need}: it has ${overloads} overload(s), and each gets one, with at least two in all. Add the missing examples`);
    }
    if (e.kind !== "element" && !mentioned.has(e.name)) {
      fail(loc, `export ${e.name} isn't mentioned in any guide (src/docs/content). Document it where it belongs, or tag it @internal`);
    }
  }
});

// ── 5. Code samples ─────────────────────────────────────────────────────────
await time("samples", async () => {
  const dir = join(ROOT, "node_modules/.cache/fia-docs-samples");
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });

  const valueExports = [...api.exports.get("fia")!].filter(([, v]) => !v.isType).map(([k]) => k);
  const GLOBAL_TYPES = ["Signal<T>", "WritableSignal<T>", "MaybeSignal<T>", "Bindable<T>", "Mutable<T>", "Child", "FetchError", "FetchOptions", "StatusFailure"];
  writeFileSync(
    join(dir, "fia-globals.d.ts"),
    [
      "// Generated by scripts/check-docs.ts: Fia's exports as globals, so samples can skip imports.",
      'import type * as Fia from "fia";',
      "declare global {",
      ...valueExports.map((n) => `  const ${n}: typeof Fia.${n};`),
      ...GLOBAL_TYPES.map((t) => `  type ${t} = Fia.${t.replace(/<T>/, "")}${t.includes("<T>") ? "<T>" : ""};`),
      "}",
      "export {};",
    ].join("\n"),
  );

  const paths: Record<string, string[]> = {};
  for (const [spec, file] of ENTRY_POINTS) {
    paths[spec] = [join(ROOT, file)];
    paths[spec.replace(/^fia/, "@fia/core")] = [join(ROOT, file)]; // the published name, as README uses it
  }
  writeFileSync(
    join(dir, "tsconfig.json"),
    JSON.stringify(
      {
        extends: join(ROOT, "tsconfig.json"),
        compilerOptions: {
          noUnusedLocals: false,
          noUnusedParameters: false,
          allowUnreachableCode: true,
          incremental: true,
          tsBuildInfoFile: join(dir, ".tsbuildinfo"),
          types: [],
          paths,
        },
        include: ["./*.ts"],
        exclude: [], // the base config excludes node_modules, where this folder lives
      },
      null,
      2,
    ),
  );

  const files = new Map<string, { page: Page; line: number }>();
  const valueSet = new Set(valueExports);
  let n = 0;
  // README is checked like a page
  const readmePage = { slug: "readme", file: "README.md", blocks: readmeBlocks } as Page;
  // So are the landing page's mistakes: each must still be one, and its fix must pass
  const homeBlocks = MISTAKES.flatMap(({ source, fixed }) => [source, fixed]).map((code): Block => ({ type: "code", lang: "ts", meta: "", code, line: 0 }));
  const homePage = { slug: "home", file: "src/docs/ui/mistakes.ts", blocks: homeBlocks } as Page;
  for (const p of [...pages, readmePage, homePage]) {
    if (!p.file) continue;
    walk(p.blocks, (b) => {
      if (b.type !== "code" || !CHECKED_LANGS.has(b.lang) || /\bnocheck\b/.test(b.meta)) return;
      const name = `${p.slug.replace(/\W+/g, "_")}__${++n}.ts`;
      writeFileSync(join(dir, name), `${b.code}\n`);
      files.set(name, { page: p, line: b.line });

      // A sample that imports from Fia must import everything of Fia it calls
      const imports = [...b.code.matchAll(/import\s+(?:type\s+)?\{([^}]*)\}\s*from\s*["'](?:fia|@fia\/core)(?:\/\w+)?["']/g)];
      if (imports.length) {
        const imported = new Set(imports.flatMap((m) => m[1]!.split(",").map((s) => s.trim().split(/\s+as\s+/).pop()!.replace(/^type\s+/, ""))));
        const declared = new Set([...b.code.matchAll(/(?:const|let|var|function|class)\s+([\w$]+)/g)].map((m) => m[1]!));
        for (const m of b.code.matchAll(/(?<![\w$.])([A-Za-z_$][\w$]*)\s*\(/g)) {
          const id = m[1]!;
          if (valueSet.has(id) && !imported.has(id) && !declared.has(id)) {
            fail(where(p, b.line), `sample calls ${id}() but doesn't import it`);
            imported.add(id);
          }
        }
      }
    });
  }

  // Every @example in the API reference is a sample too: one that doesn't
  // compile, or that fia-analyzer rejects, would teach the wrong call on hover
  for (const e of api.entries) {
    if (e.kind === "type" || e.kind === "interface") continue;
    const file = e.source.split("#")[0]!;
    e.examples.forEach((code, i) => {
      const name = `api_${e.name.replace(/\W+/g, "_")}__${++n}.ts`;
      writeFileSync(join(dir, name), `${code}\n`);
      // The line in the file is the example's own line, not the source's
      files.set(name, { page: { slug: `api-${e.name}`, file: `${file} (example ${i + 1} of ${e.name})`, blocks: [] as Block[] } as Page, line: 0 });
    });
  }

  const typeCheck = start(["bun", "tsc", "--noEmit", "-p", join(dir, "tsconfig.json")]);

  // fia-analyzer: what agents copy from the docs must not hold the mistakes it
  // reports. A deliberate one is marked like a deliberate type error: a line
  // with "❌ W104" must fail with that code, as @ts-expect-error must fail.
  // Samples are fragments of a component's body, so the rules about the top
  // level of a module (W101, and W103 there) don't apply to them.
  const PROJECT_WIDE: ReadonlySet<string> = new Set(["W123", "W124", "W127"]);
  const tsApi = new API({ cwd: ROOT });
  try {
    // The samples live under node_modules/.cache, which check() skips by default
    const include = (file: string): boolean => file.startsWith(dir + "/");
    const found = new Set<string>();
    for (const problem of await check({ review: true, api: tsApi, SyntaxKind, project: join(dir, "tsconfig.json"), include })) {
      if ((problem.code === "W101" || problem.code === "W103") && problem.message.includes("at the top level of the module")) continue;
      const name = problem.file.split(/[\\/]/).pop()!;
      const sample = files.get(name);
      if (!sample) continue;
      const lines = readFileSync(problem.file, "utf8").split("\n");
      const line = lines[problem.line - 1] ?? "";
      if (PROJECT_WIDE.has(problem.code)) continue; // see below
      if (line.includes(`❌ ${problem.code}`)) found.add(`${name}:${problem.line}:${problem.code}`);
      // What a sample shows on purpose is one mistake, not every improvement: the landing page's are cut to the bone
      else if (problem.review === true && (line.includes("❌") || sample.page === homePage)) continue;
      // The types reject the line already: that is the point of it
      else if (lines[problem.line - 2]?.includes("@ts-expect-error")) continue;
      else fail(where(sample.page, sample.line + problem.line), `sample fails fia-analyzer: ${problem.message} (if the mistake is the point, end the line with // ❌ ${problem.code}: why)`);
    }
    // These depend on everything a project renders and changes. A fragment looks up what is somewhere else, so only
    // a sample that shows such a mistake is held to them, as a project of its own.
    for (const [name, sample] of files) {
      if (!readFileSync(join(dir, name), "utf8").match(/❌ W12[347]\b/)) continue;
      const project = join(dir, `${name}.tsconfig.json`);
      writeFileSync(project, JSON.stringify({ extends: "./tsconfig.json", compilerOptions: { incremental: false, tsBuildInfoFile: null }, include: ["./fia-globals.d.ts", `./${name}`], exclude: [] }));
      for (const problem of await check({ api: tsApi, SyntaxKind, project, include })) {
        if (!PROJECT_WIDE.has(problem.code)) continue;
        const line = readFileSync(problem.file, "utf8").split("\n")[problem.line - 1] ?? "";
        if (line.includes(`❌ ${problem.code}`)) found.add(`${name}:${problem.line}:${problem.code}`);
        else fail(where(sample.page, sample.line + problem.line), `sample fails fia-analyzer: ${problem.message}`);
      }
    }
    for (const [name, sample] of files) {
      readFileSync(join(dir, name), "utf8").split("\n").forEach((text, i) => {
        const code = /❌ ((?:W[12]|P3)\d\d)\b/.exec(text)?.[1];
        if (code !== undefined && !found.has(`${name}:${i + 1}:${code}`)) {
          fail(where(sample.page, sample.line + i + 1), `sample marks a line "❌ ${code}" but fia-analyzer doesn't report ${code} there`);
        }
      });
    }
  } finally {
    await tsApi.close();
  }

  const { out, exitCode } = await typeCheck;
  for (const line of out.split("\n")) {
    const m = /^(.+?)\((\d+),(\d+)\): error (TS\d+): (.*)$/.exec(line.trim());
    if (!m) continue;
    // Every group of the tsc error pattern is mandatory
    const [, path = "", row = "", , code = "", message = ""] = m;
    const file = path.split(/[\\/]/).pop()!;
    const sample = files.get(file);
    if (sample) fail(where(sample.page, sample.line + Number(row)), `sample doesn't type-check: ${message} (${code})`);
    else fail(relative(ROOT, path), `${message} (${code})`);
  }
  if (exitCode !== 0 && !errors.some((e) => e.includes("type-check") || e.includes("TS"))) {
    fail("samples", `tsc failed:\n${out.trim().split("\n").slice(-20).join("\n")}`);
  }
  timings.push(`(${files.size} samples)`);
});

// ── 6. docs/ is fresh ───────────────────────────────────────────────────────
await time("build", async () => {
  const fresh = join(tmpdir(), `fia-docs-check-${process.pid}`);
  rmSync(fresh, { recursive: true, force: true });
  try {
    await buildDocs(fresh);
    // Every file in the folder, not just the build's outputs: GitHub Pages
    // serves a stray file as readily as a built one
    const list = (base: string): string[] =>
      existsSync(base)
        ? readdirSync(base, { recursive: true })
            .map(String)
            .filter((f) => !statSync(join(base, f)).isDirectory() && !f.includes(":Zone.Identifier") && !PAGES_FILES.has(f))
        : [];
    const want = list(fresh);
    const have = new Set(list(join(ROOT, "docs")));
    const stale = want.filter((f) => !have.has(f) || !readFileSync(join(fresh, f)).equals(readFileSync(join(ROOT, "docs", f))));
    const extra = [...have].filter((f) => !want.includes(f));
    if (stale.length || extra.length) {
      fail("docs/", `out of date with its sources (${[...stale, ...extra].join(", ")}). Run \`bun run build:docs\` and commit the result`);
    }
  } finally {
    rmSync(fresh, { recursive: true, force: true });
  }
});

// ── 8. The measured numbers are this version's ──────────────────────────────
{
  const numbers = newest();
  if (numbers.version !== version) fail("evals/numbers", `the newest file is for ${numbers.version}, but jsr.json says ${version}. Run \`bun run measure\` and commit what it writes`);
  if (withReport(readFileSync(PAGE, "utf8"), numbers) !== readFileSync(PAGE, "utf8")) fail(relative(ROOT, PAGE), "its tables aren't what evals/numbers holds. Run `bun run measure`; the text between the two comments is never edited by hand");
}

// ── 9. The site passes Fia's own accessibility audit ──────────────────────────
await time("a11y (after the rest)", async () => {
  const { out, exitCode } = await siteAudit;
  if (exitCode !== 0) fail("src/docs", out.trim());
});

// ── 10. The examples run as they are shown ───────────────────────────────────
await time("tests (after the rest)", async () => {
  const { out, exitCode } = await siteTests;
  if (exitCode !== 0) fail("src/docs", out.trim());
});

if (errors.length) {
  console.error(`✗ check:docs found ${errors.length} problem${errors.length === 1 ? "" : "s"}:\n`);
  for (const e of errors) console.error(`  ${e}`);
  console.error(`\nThe docs are part of the change: see src/docs/content/contributing.md. (${timings.join(", ")})`);
  process.exit(1);
}
console.log(`✓ docs are up to date (${timings.join(", ")})`);
