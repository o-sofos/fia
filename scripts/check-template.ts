/**
 * Gate for the starter template (create-fia/): scaffold an app into a temp
 * directory, point its @fia/core at this checkout, and run the app's own
 * gates (type-check, tests, production build). Also checks that the template
 * stays in step with the repo:
 *
 * - create-fia's version is jsr.json's, so a new app depends on the current release;
 * - the template's AGENTS.md carries the docs' agent snippet (src/docs/content/agents.md).
 *
 * Run: bun run check:template
 */

import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { scaffold } from "../create-fia/index.js";

const ROOT = join(import.meta.dir, "..");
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
  const proc = Bun.spawnSync(cmd, { cwd: app, stdout: "pipe", stderr: "pipe", env: { ...process.env, FORCE_COLOR: "0" } });
  if (proc.exitCode !== 0) {
    problems.push(`${what} failed in the scaffolded app (${cmd.join(" ")}):\n${proc.stdout.toString()}${proc.stderr.toString()}`.trim());
  }
}

try {
  scaffold(app);

  for (const f of [".gitignore", ".npmrc", "AGENTS.md", "src/App.ts", "src/App.test.ts"]) {
    if (!existsSync(join(app, f))) problems.push(`the scaffolded app has no ${f}`);
  }
  const leftovers = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? leftovers(join(dir, e.name)) : readFileSync(join(dir, e.name), "utf8").includes("{{") ? [join(dir, e.name)] : [],
    );
  for (const f of leftovers(app)) problems.push(`unfilled {{placeholder}} in ${f.slice(app.length + 1)}`);
  const pkg = JSON.parse(readFileSync(join(app, "package.json"), "utf8"));
  if (pkg.dependencies["@fia/core"] !== `npm:@jsr/fia__core@^${jsrVersion}`) {
    problems.push(`the app depends on ${pkg.dependencies["@fia/core"]}, not the current release ${jsrVersion}`);
  }

  // Instead of installing: this checkout as @fia/core, the repo's dev dependencies for the rest
  const modules = join(app, "node_modules");
  mkdirSync(join(modules, "@fia"), { recursive: true });
  symlinkSync(ROOT, join(modules, "@fia/core"), "dir");
  for (const entry of readdirSync(join(ROOT, "node_modules"))) {
    if (entry.startsWith(".")) continue;
    symlinkSync(join(ROOT, "node_modules", entry), join(modules, entry), "dir");
  }

  if (problems.length === 0) {
    run([join(ROOT, "node_modules/.bin/tsc"), "--noEmit", "-p", "."], "type-check");
    run(["bun", "test"], "tests");
    run(["bun", "run", "build"], "production build");
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

if (problems.length > 0) {
  console.error(`✗ check:template found ${problems.length} problem(s):\n\n${problems.map((p) => `  ${p.replaceAll("\n", "\n  ")}`).join("\n\n")}`);
  process.exit(1);
}
console.log("✓ starter template: scaffolds, type-checks, tests and builds against this checkout");
