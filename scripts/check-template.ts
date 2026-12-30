/**
 * Gate for the starter template (create-fia/): scaffold an app into a temp
 * directory, point its @fia/core at this checkout, and run the app's own
 * gates (type-check, tests, production build, which prerenders the page
 * from src/main.ts: there's no index.html). Then it plants mistakes in the app,
 * which its fia-analyzer has to report. Also checks that the template
 * stays in step with the repo:
 *
 * - create-fia's version is jsr.json's, so a new app depends on the current release;
 * - the template's AGENTS.md carries the docs' agent snippet (src/docs/content/agents.md).
 *
 * Run: bun run check:template
 */

import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT, linkedApp, sh } from "./lib/workspace";
const problems: string[] = [];

// ── In step with the repo ───────────────────────────────────────────────────
const jsrVersion = JSON.parse(readFileSync(join(ROOT, "jsr.json"), "utf8")).version as string;
const createVersion = JSON.parse(readFileSync(join(ROOT, "create-fia/package.json"), "utf8")).version as string;
if (jsrVersion !== createVersion) {
  problems.push(`create-fia/package.json version is ${createVersion}, jsr.json is ${jsrVersion}: bump create-fia with each release`);
}

const agentsPage = readFileSync(join(ROOT, "src/docs/content/agents.md"), "utf8");
const start = agentsPage.indexOf("```md\n") + "```md\n".length;
const snippet = agentsPage.slice(start, agentsPage.indexOf("### Before finishing", start));
const templateAgents = readFileSync(join(ROOT, "create-fia/template/AGENTS.md"), "utf8");
if (!templateAgents.includes(snippet)) {
  problems.push("create-fia/template/AGENTS.md differs from the agent snippet in src/docs/content/agents.md: copy the block over (up to \"### Before finishing\")");
}

// ── Scaffold and run the app's gates ────────────────────────────────────────
const tmp = mkdtempSync(join(tmpdir(), "fia-template-"));
const app = join(tmp, "my-app");

function run(cmd: string[], what: string): void {
  const { ok, out } = sh(cmd, app);
  if (!ok) problems.push(`${what} failed in the scaffolded app (${cmd.join(" ")}):\n${out}`.trim());
}

try {
  linkedApp(app);

  for (const f of [".gitignore", ".npmrc", "AGENTS.md", "src/App.ts", "src/App.test.ts", "src/css.d.ts", "fia-analyzer.json", "scripts/fia-analyzer.ts", "scripts/fia.ts"]) {
    if (!existsSync(join(app, f))) problems.push(`the scaffolded app has no ${f}`);
  }
  // Without it, a package made for Fia gets a second copy of @fia/core, and its components don't see the app's state
  if (!/^\[install\]\n(?:#.*\n)*linker = "isolated"$/m.test(readFileSync(join(app, "bunfig.toml"), "utf8"))) problems.push('the scaffolded app\'s bunfig.toml has no [install] linker = "isolated"');
  // The page is generated from src/main.ts (fia/build), not written by hand
  if (existsSync(join(app, "index.html"))) problems.push("the scaffolded app has an index.html: src/main.ts describes the page");
  const leftovers = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).filter((e) => e.name !== "node_modules").flatMap((e) =>
      e.isDirectory() ? leftovers(join(dir, e.name)) : readFileSync(join(dir, e.name), "utf8").includes("{{") ? [join(dir, e.name)] : [],
    );
  for (const f of leftovers(app)) problems.push(`unfilled {{placeholder}} in ${f.slice(app.length + 1)}`);
  const pkg = JSON.parse(readFileSync(join(app, "package.json"), "utf8"));
  if (pkg.dependencies["@fia/core"] !== `npm:@jsr/fia__core@^${jsrVersion}`) {
    problems.push(`the app depends on ${pkg.dependencies["@fia/core"]}, not the current release ${jsrVersion}`);
  }

  if (problems.length === 0) {
    run([join(ROOT, "node_modules/.bin/tsc"), "--noEmit", "-p", "."], "type-check");
    run(["bun", "scripts/fia-analyzer.ts"], "fia-analyzer");
    run(["bun", "test"], "tests");
    run(["bun", "run", "build"], "production build");
    // The build prerendered the page from src/main.ts: its language, title and content are in the HTML
    const built = existsSync(join(app, "dist/index.html")) ? readFileSync(join(app, "dist/index.html"), "utf8") : "";
    for (const expected of ['<html lang="en">', '<title data-fia-head="">my-app</title>', "<h1>Todos</h1>"]) {
      if (!built.includes(expected)) problems.push(`the production build's dist/index.html has no ${expected}: did the prerender run?`);
    }
  }

  // The app's own check finds mistakes in it: passing a clean app says nothing when it also passes a broken one
  if (problems.length === 0) {
    writeFileSync(join(app, "src/planted.ts"), `import { $, Mut, dialog, div, p, query } from "@fia/core";

export function Planted(): void {
  const open = $(Mut(false));
  div(() => { if (open.value) p("Details"); });
  dialog({ id: "settings", ariaLabel: "Settings" }, () => p("Nothing yet."));
  const found = query("dialog#setings");
  if (found.ok) found.value.showModal();
}
`);
    const main = readFileSync(join(app, "src/main.ts"), "utf8");
    writeFileSync(join(app, "src/main.ts"), `${main}\nimport { Planted } from "./planted";\nPlanted();\n`);
    const { ok, out } = sh(["bun", "scripts/fia-analyzer.ts"], app);
    for (const expected of ["src/planted.ts:5:19 - error W104", "src/planted.ts:7:23 - error W124"]) {
      if (ok || !out.includes(expected)) problems.push(`the scaffolded app's fia-analyzer doesn't report "${expected}", a mistake planted in it:\n${out}`.trim());
    }
  }

  // `bun run analyze --fix` makes the change its output calls a fix, and fia-analyzer.json is read
  if (problems.length === 0) {
    writeFileSync(join(app, "src/main.ts"), readFileSync(join(app, "src/main.ts"), "utf8").replace(/\nimport \{ Planted \}[^]*$/, ""));
    writeFileSync(join(app, "src/planted.ts"), `import { $, Mut, div, p } from "@fia/core";

export function Planted(): void {
  const count = $(Mut(0));
  div(() => { p(count.value); });
}
`);
    const warned = sh(["bun", "run", "analyze", "--format", "json", "--output", "report.json"], app);
    const fixed = sh(["bun", "run", "analyze", "--fix"], app);
    if (warned.ok || JSON.parse(readFileSync(join(app, "report.json"), "utf8")).errors !== 1) problems.push(`the scaffolded app's \`bun run analyze --format json\` doesn't report the one mistake planted in it:\n${warned.out}`.trim());
    if (!fixed.ok || !readFileSync(join(app, "src/planted.ts"), "utf8").includes("p(count);")) problems.push(`the scaffolded app's \`bun run analyze --fix\` doesn't fix a planted p(count.value):\n${fixed.out}`.trim());
    writeFileSync(join(app, "fia-analyzer.json"), `{ "rules": { "W999": "off" } }`);
    const { ok, out } = sh(["bun", "run", "analyze"], app);
    if (ok || !out.includes('"W999"')) problems.push(`the scaffolded app's fia-analyzer passes with a mistake in fia-analyzer.json:\n${out}`.trim());
  }

  // `bun create fia` and `npm create fia` start the scaffolder through a
  // symlink in node_modules/.bin: run it that way, under Node and Bun
  const bin = join(tmp, "bin");
  mkdirSync(bin);
  symlinkSync(join(ROOT, "create-fia/index.js"), join(bin, "create-fia"));
  for (const runtime of ["node", "bun"]) {
    const name = `via-${runtime}`;
    const { ok, out } = sh([runtime, join(bin, "create-fia"), name], tmp);
    if (!ok || !existsSync(join(tmp, name, "package.json"))) {
      problems.push(`create-fia run through a bin symlink under ${runtime} didn't scaffold an app:\n${out}`.trim());
    }
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

if (problems.length > 0) {
  console.error(`✗ check:template found ${problems.length} problem(s):\n\n${problems.map((p) => `  ${p.replaceAll("\n", "\n  ")}`).join("\n\n")}`);
  process.exit(1);
}
console.log("✓ starter template: scaffolds, type-checks, tests and builds against this checkout");
