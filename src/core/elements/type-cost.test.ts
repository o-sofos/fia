/**
 * What the element types cost an app's type check, counted in the types the
 * compiler works out ("instantiations"). The count is the same on every run and
 * computer, which a time isn't. From 0.18.0 to 0.19.2 each kind of element an
 * app used cost about 50,000, and type-checking a small app took twice as long.
 * No other test noticed.
 */
import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "../../..");
const dir = mkdtempSync(join(tmpdir(), "fia-type-cost-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function tsc(name: string, config: object, ...args: readonly string[]): string {
  const file = join(dir, `tsconfig.${name}.json`);
  writeFileSync(file, JSON.stringify({ extends: join(ROOT, "tsconfig.json"), exclude: [], ...config }));
  const { stdout, stderr, exitCode } = Bun.spawnSync([process.execPath, join(ROOT, "node_modules/typescript/bin/tsc"), "-p", file, ...args]);
  const out = stdout.toString() + stderr.toString();
  if (exitCode !== 0) throw new Error(out);
  return out;
}

// Apps get declaration files, which aren't checked themselves
beforeAll(() => {
  tsc("declarations", {
    compilerOptions: { noEmit: false, incremental: false, declaration: true, emitDeclarationOnly: true, noCheck: true, rootDir: join(ROOT, "src"), outDir: join(dir, "fia") },
    include: [join(ROOT, "src/core/mod.ts")],
  });
}, 60_000);

/** How many types the compiler works out for an app with these lines in a component. */
function cost(name: string, lines: readonly string[]): number {
  const app = join(dir, name);
  mkdirSync(app);
  writeFileSync(join(app, "app.ts"), `import * as fia from "@fia/core";\nexport const App = (): void => {\n${lines.map((l) => `  fia.${l};`).join("\n")}\n};\n`);
  const out = tsc(name, {
    compilerOptions: { noEmit: true, incremental: false, skipLibCheck: true, paths: { "@fia/core": [join(dir, "fia/core/mod.d.ts")] } },
    include: [app],
  }, "--extendedDiagnostics", "--singleThreaded");
  const count = /^Instantiations:\s+(\d+)/m.exec(out)?.[1];
  if (count === undefined) throw new Error(`no count in:\n${out}`);
  return Number(count);
}

const TAGS = ["p", "span", "section", "article", "h2", "label", "td", "header", "strong", "em"];

test("each kind of element an app uses adds little to its type check", () => {
  const one = cost("one", [`div({ class: "a" })`]);
  const more = cost("more", [`div({ class: "a" })`, ...TAGS.map((tag) => `${tag}({ class: "a", textContent: "x" })`)]);
  // About 6,000 each; 51,000 when every tag went through the variants of all others
  expect((more - one) / TAGS.length).toBeLessThan(15_000);
  expect(one).toBeLessThan(220_000); // 148,000; it was 621,000
}, 60_000);

test("an input or a link is checked against its own ARIA row, not each of them", () => {
  const types = ["text", "checkbox", "email", "number", "radio"];
  const one = cost("plain", [`div({ class: "a" })`]);
  const inputs = cost("inputs", [...types.map((type) => `input({ type: "${type}", id: "${type}", ariaLabel: "x" })`), `div({ class: "a" })`]);
  const links = cost("links", [`a({ href: "/", textContent: "x" })`, `button({ textContent: "x", ariaExpanded: false })`, `div({ class: "a" })`]);
  // 40,000 and 21,000; with every row, 137,000 and 119,000
  expect(inputs - one).toBeLessThan(80_000);
  expect(links - one).toBeLessThan(45_000);
}, 60_000);
