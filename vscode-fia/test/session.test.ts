/**
 * The extension's session against TypeScript 7.1's real language server,
 * started the way the TypeScript 7 VS Code extension starts it: problems come
 * from the editor's unsaved text, follow each change, and only files in a
 * project that uses Fia are checked.
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { API } from "typescript-7-1/async";
import { SyntaxKind } from "typescript-7-1/ast";
import { summarizeComponents } from "../../src/core/analyzer/analyzer";
import { createSession, type FiaSession, type FileCheck } from "../src/session";
import { startLanguageServer, type LanguageServer } from "./lsp-server";

const TSC_71 = resolve(import.meta.dir, "../../node_modules/typescript-7-1/bin/tsc");
const FIA = resolve(import.meta.dir, "../../src/core/mod.ts");

const CLEAN = `import { $, Mut, p, div } from "fia";
const count = $(Mut(0));
export const App = () => div(() => {
  p(count);
});
`;
const BROKEN = CLEAN.replace("p(count);", "p(count.value);");

let dir = "";
let app = "";
let other = "";
let server: LanguageServer | undefined;
let session: FiaSession | undefined;
/** The stylesheet of the project in `styled/`, as the editor has it. */
let css: string | undefined;

const compilerOptions = {
  strict: true, target: "ES2024", module: "ESNext", moduleResolution: "bundler", lib: ["ES2024", "DOM"],
  types: [], noEmit: true, skipLibCheck: true, allowImportingTsExtensions: true,
};

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "fia-vscode-"));
  // A project that uses Fia, and one that doesn't
  mkdirSync(join(dir, "app"));
  writeFileSync(join(dir, "app/tsconfig.json"), JSON.stringify({ compilerOptions: { ...compilerOptions, paths: { fia: [FIA] } }, include: ["*.ts"] }));
  app = join(dir, "app/app.ts");
  writeFileSync(app, CLEAN);
  mkdirSync(join(dir, "other"));
  writeFileSync(join(dir, "other/tsconfig.json"), JSON.stringify({ compilerOptions, include: ["*.ts"] }));
  other = join(dir, "other/main.ts");
  writeFileSync(other, `const values = [1, 2, 3];\nexport const total = values.map((v) => v * 2);\n`);

  // A package the app has installed, with the summary of its components
  mkdirSync(join(dir, "ui"));
  mkdirSync(join(dir, "app/node_modules/ui"), { recursive: true });
  writeFileSync(join(dir, "ui/tsconfig.json"), JSON.stringify({ compilerOptions: { ...compilerOptions, paths: { fia: [FIA] } }, include: ["*.ts"] }));
  writeFileSync(join(dir, "ui/index.ts"), `import { button } from "fia";\nexport function Icon(name: string): void { button({ onclick: () => {} }, name); }\n`);
  const own = new API({ cwd: join(dir, "ui") });
  const { text } = await summarizeComponents({ api: own, SyntaxKind, project: "tsconfig.json", root: join(dir, "ui"), entries: { ".": join(dir, "ui/index.ts") }, versions: ["1.0.0"] });
  await own.close();
  writeFileSync(join(dir, "app/node_modules/ui/fia-analyzer.components.json"), text);
  writeFileSync(join(dir, "app/node_modules/ui/package.json"), JSON.stringify({ name: "ui", version: "1.0.0", types: "./index.d.ts" }));
  writeFileSync(join(dir, "app/node_modules/ui/index.d.ts"), "export declare function Icon(name: string): void;\n");
  mkdirSync(join(dir, "styled"));
  writeFileSync(join(dir, "styled/tsconfig.json"), JSON.stringify({ compilerOptions: { ...compilerOptions, paths: { fia: [FIA] } }, include: ["*.ts"] }));
  writeFileSync(join(dir, "styled/css.d.ts"), 'declare module "*.css";\n');
  writeFileSync(join(dir, "styled/app.ts"), STYLED);

  server = await startLanguageServer(TSC_71, dir);
  server.open(join(dir, "styled/app.ts"), STYLED);
  server.open(app, BROKEN); // unsaved: the file on disk is still CLEAN
  server.open(other, `const values = [1, 2, 3];\nexport const total = values.map((v) => v * 2);\n`);
  const api = await API.fromLSPConnection({ pipe: await server.initializeAPISession() });
  session = createSession(api, SyntaxKind, (file) => {
    if (file !== join(dir, "styled/style.css")) return readFile(file, "utf8");
    return css !== undefined ? Promise.resolve(css) : Promise.reject(new Error(`no ${file}`));
  });
}, 60_000);

afterAll(async () => {
  await session?.close();
  await server?.stop();
  rmSync(dir, { recursive: true, force: true });
});

/** Check until the language server has the expected text (it applies a change a few ms after the editor sends it). */
async function checkWhenCaughtUp(file: string, text: string): Promise<FileCheck> {
  for (let attempt = 0; attempt < 50; attempt++) {
    const result = await session!.checkFile(file);
    if (result.kind !== "checked" || result.text === text) return result;
    await Bun.sleep(10);
  }
  throw new Error("the language server never had the editor's text");
}

const STYLED = `import "./style.css";\nimport { p } from "fia";\nexport const Note = () => p("A note", { class: "note" });\n`;

describe("the extension's session on TypeScript 7.1's language server", () => {
  test("a file is checked with the CSS it imports, as the editor has it", async () => {
    const codes = async (text: string | undefined): Promise<string[]> => {
      css = text;
      const result = await checkWhenCaughtUp(join(dir, "styled/app.ts"), STYLED);
      return result.kind === "checked" ? result.problems.map((p) => p.code) : [result.kind];
    };
    expect(await codes(".note { color: #bbb; background: #fff }")).toEqual(["W224"]);
    expect(await codes(".note { color: #333; background: #fff }")).toEqual([]);
    expect(await codes(undefined)).toEqual([]);
  });
  test("problems come from the editor's unsaved text, with the range to underline", async () => {
    const result = await checkWhenCaughtUp(app, BROKEN);
    if (result.kind !== "checked") throw new Error("app.ts wasn't checked");
    expect(result.text).toBe(BROKEN);
    expect(result.problems.map((p) => `${p.code} ${p.line}:${p.column}-${p.endLine}:${p.endColumn}`)).toEqual(["W104 4:5-4:16"]);
  }, 30_000);
  test("a change in the editor shows in the next check: the fix clears the problem", async () => {
    server!.change(app, CLEAN);
    const fixed = await checkWhenCaughtUp(app, CLEAN);
    expect(fixed.kind === "checked" ? fixed.problems : undefined).toEqual([]);
    server!.change(app, BROKEN);
    const broken = await checkWhenCaughtUp(app, BROKEN);
    expect(broken.kind === "checked" ? broken.problems.map((p) => p.code) : undefined).toEqual(["W104"]);
  }, 30_000);
  test("a file in a project that doesn't use Fia isn't checked, nor is Fia's own source", async () => {
    expect(await session!.checkFile(other)).toEqual({ kind: "skipped" });
    expect(await session!.checkFile(resolve(FIA, "../reactivity/reactivity.ts"))).toEqual({ kind: "skipped" });
  }, 30_000);
  test("several quick changes, with no other request to the language server between them, are each seen", async () => {
    for (const text of [CLEAN, BROKEN, CLEAN.replace("p(count);", "p(count());"), BROKEN]) {
      server!.change(app, text);
      // The change and the check travel on different channels: allow the notification a moment to land
      const result = await checkWhenCaughtUp(app, text);
      expect(result.kind === "checked" ? result.text : undefined).toBe(text);
    }
  }, 30_000);
  test("checking the open projects reports each file of the Fia projects, and only those", async () => {
    const byFile = await session!.checkOpenProjects();
    expect(byFile.get(app)?.map((p) => p.code)).toEqual(["W104"]);
    expect(byFile.has(other)).toBe(false);
    // Only this test's folder: opening Fia's own source above loads this repo's project too, whose apps may have problems of their own
    const here = [...byFile].filter(([file]) => file.startsWith(dir + "/"));
    expect(here.flatMap(([, problems]) => problems).map((p) => p.code)).toEqual(["W104"]);
  }, 120_000); // that repo project takes nearly 30 s by itself
  test("a call to a package's component is checked with the package's summary", async () => {
    const wrong = `import { Icon } from "ui";\nimport { div } from "fia";\nexport const App = () => div(() => { Icon(""); });\n`;
    server!.change(app, wrong);
    const result = await checkWhenCaughtUp(app, wrong);
    expect(result.kind === "checked" ? result.problems.map((p) => `${p.code} ${p.line}:${p.column}`) : undefined).toEqual(["W203 3:38"]);
    server!.change(app, BROKEN);
    await checkWhenCaughtUp(app, BROKEN);
  }, 30_000);
  test("one check of a file, as the editor runs it after a keystroke, takes milliseconds", async () => {
    const started = performance.now();
    for (let i = 0; i < 10; i++) await session!.checkFile(app);
    const each = (performance.now() - started) / 10;
    console.log(`checkFile on a warm language server: ${each.toFixed(1)} ms`);
    expect(each).toBeLessThan(250);
  }, 30_000);
});
