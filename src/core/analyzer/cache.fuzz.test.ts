/**
 * Property test: a check with a {@link CheckCache} reports what a check
 * without one does, after any sequence of edits.
 *
 * The project's files take what they render from each other: a component from
 * a barrel, a constant, a type, a global declared from another file's type.
 * Each edit picks another version of one or two files: some change only the
 * inside of a function, some what others see of it, some only where it is.
 */

import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join, resolve } from "path";
import { API } from "typescript-7-1/async";
import { SyntaxKind } from "typescript-7-1/ast";
import { checkProperty } from "../../testing/mod";
import { CheckCache, checkFile, type CheckProblem } from "./analyzer";

/** The versions of each file. */
const VERSIONS: Readonly<Record<string, readonly string[]>> = {
  "field.ts": [
    `import { input } from "fia";\nfunction Before() {}\nexport function Field() { Before(); input(); }\n`,
    `import { input } from "fia";\nfunction Before() { const text = "longer than before"; void text; }\nexport function Field() { input({ ariaLabel: "Name" }); }\n`,
    `import { input } from "fia";\nfunction Before() { const spread = "out"; void spread; }\nexport function Field() { Before(); input(); }\n`,
    `import { input, label } from "fia";\nexport function Field() { label(() => { input(); }); }\n`,
    `import { input } from "fia";\nexport function Field(): void { const extra = () => 1; extra(); input(); }\n`,
    `import { p } from "fia";\nfunction Other() { p("a"); }\nexport function Field() { Other(); }\n`,
    `import { p, tr } from "fia";\nexport function Field() { return p("a"); }\nexport function Row() { tr(); }\n`,
    `import { button } from "fia";\nexport const Field = () => { button(""); };\n`,
    `import { button } from "fia";\nexport const Field = () => { button("Go"); };\n`,
  ],
  "text.ts": [
    `export const TITLE = "Title";\nexport const LINK = "/a";\n`,
    `export const TITLE = "";\nexport const LINK = "#";\n`,
    `export const TITLE: string | undefined = undefined;\nexport const LINK = "/a";\n`,
    `export const LINK = "/a";\nexport const TITLE = "Title";\n`,
    `export function name() { return "x"; }\nexport const TITLE = name();\nexport const LINK = "/a";\n`,
    `export function name() { return ""; }\nexport const TITLE = name();\nexport const LINK = "/a";\n`,
  ],
  // What a function returns, seen only through its type
  "box.ts": [
    `export function box() { return new Map<string, { label: string }>().get("a")!; }\n`,
    `export function box() { return new Map<string, { label: "" }>().get("a")!; }\n`,
    `export const count = 1;\nexport function box() { return new Map<string, { label: "" | "Go" }>().get("a")!; }\n`,
    `export function box() { const n = 1; return new Map<string, { label: "Go" }>([]).get(String(n))!; }\n`,
  ],
  // Its facts are the types of others' values
  "mid.ts": [
    `import { box } from "./box";\nexport const HEAD = box().label;\n`,
    `import type { Shared } from "./types";\ndeclare const shared: Shared;\nexport const HEAD = shared.label;\n`,
    `export const HEAD = SHARED.label;\n`,
    `export * from "./box";\nimport { box } from "./box";\nexport const HEAD = [box()].map((b) => b.label)[0] ?? "";\n`,
  ],
  "types.ts": [
    `export interface Shared { readonly label: string }\n`,
    `export interface Shared { readonly label: string | undefined }\n`,
    `export interface Shared { readonly label: "" }\n`,
  ],
  "globals.d.ts": [
    `declare const SHARED: import("./types").Shared;\n`,
    `declare const SHARED: { readonly label: string };\n`,
  ],
  "ui.ts": [
    `export { Field } from "./field";\nexport * from "./text";\n`,
    `import { Field as Inner } from "./field";\nexport * from "./text";\nexport function Field() { Inner(); }\n`,
    `import { h2 } from "fia";\nexport * from "./text";\nexport function Field() { h2("a"); }\n`,
  ],
  "save.ts": [
    `import { button } from "fia";\nimport { HEAD } from "./mid";\nexport function Save() { button(HEAD ?? "", () => {}); }\n`,
    `import { button } from "fia";\nimport { HEAD } from "./mid";\nfunction Named(text: string | undefined) { button({ ariaLabel: text }); }\nexport function Save() { Named(HEAD); }\n`,
  ],
  "app.ts": [
    `import { a, button, div, h1, label } from "fia";\nimport { Field, LINK, TITLE } from "./ui";\nexport function App() {\n  div(() => { h1("Page"); Field(); label(() => { Field(); }); button(TITLE ?? "", () => {}); a(LINK, "Go"); button(SHARED.label ?? "", () => {}); });\n}\n`,
    `import { button, div, ul } from "fia";\nimport { Field, TITLE } from "./ui";\nexport function App() {\n  ul(() => { Field(); });\n  div({ onclick: () => {} }, () => { button({ ariaLabel: TITLE }); });\n}\n`,
    `import { label } from "fia";\nimport * as ui from "./ui";\nexport function App() { label(() => { ui.Field(); }); }\n`,
  ],
  "page.ts": [
    `import { main, h1 } from "fia";\nimport { App } from "./app";\nimport { Field } from "./field";\nexport function Page() { main(() => { h1("a"); App(); Field(); }); }\n`,
    `import { p } from "fia";\nimport { App } from "./app";\nexport function Page() { p(() => { App(); }); }\n`,
  ],
};
const NAMES = Object.keys(VERSIONS);

let dir = "";
let api: API | undefined;
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "fia-cache-"));
  mkdirSync(join(dir, "src"));
  writeFileSync(join(dir, "tsconfig.json"), JSON.stringify({
    compilerOptions: {
      strict: true, target: "ES2024", module: "ESNext", moduleResolution: "bundler", lib: ["ES2024", "DOM"], types: [], noEmit: true,
      skipLibCheck: true, allowImportingTsExtensions: true, paths: { fia: [resolve(import.meta.dir, "../mod.ts")] },
    },
    include: ["src"],
  }));
  api = new API({ cwd: dir });
});
afterAll(async () => {
  await api?.close();
  rmSync(dir, { recursive: true, force: true });
});

const show = (list: readonly CheckProblem[]): string[] => list.map((p) => `${p.file.slice(dir.length + 5)}:${p.line}:${p.column} ${p.code} ${p.message}`);

test("property: a check that keeps what it read reports what a fresh one does", async () => {
  /** A project's life: the version of each file after each edit. */
  type Life = { readonly edits: readonly (readonly [string, number])[]; readonly look: string }[];
  const steps = (look: string, ...edits: (readonly [string, number])[]): Life => edits.map((e) => ({ edits: [e], look }));
  const lives: Life[] = [
    // A type that reaches save.ts through a global, through what a function returns, and through an import
    steps("save.ts", ["mid.ts", 2], ["types.ts", 1], ["types.ts", 2], ["types.ts", 0], ["globals.d.ts", 1], ["globals.d.ts", 0]),
    steps("save.ts", ["mid.ts", 0], ["box.ts", 1], ["box.ts", 0], ["box.ts", 2], ["box.ts", 3], ["save.ts", 1], ["box.ts", 1]),
    steps("save.ts", ["mid.ts", 1], ["types.ts", 1], ["types.ts", 2], ["types.ts", 0]),
    // Bodies that nobody else sees change, and declarations that move
    [...steps("app.ts", ["field.ts", 1], ["field.ts", 0], ["field.ts", 3]), ...steps("page.ts", ["field.ts", 2], ["field.ts", 1], ["app.ts", 2], ["field.ts", 0], ["field.ts", 7], ["field.ts", 8])],
  ];
  let random = 0;
  checkProperty("edits", {
    runs: 4,
    // Half of the steps change what save.ts sees two files away, and look there
    generate: (r) => Array.from({ length: 14 }, () => {
      const far = r.bool(0.5);
      const names = far ? ["box.ts", "types.ts", "types.ts", "globals.d.ts", "mid.ts", "box.ts"] : NAMES;
      return {
        edits: Array.from({ length: r.bool(0.3) ? 2 : 1 }, () => { const name = r.pick(names); return [name, r.int(VERSIONS[name]!.length)] as const; }),
        look: far ? "save.ts" : r.pick(["field.ts", "ui.ts", "app.ts", "page.ts", "save.ts"]),
      };
    }),
    check: (life) => { lives.push(life); random++; },
  });
  let reported = 0;
  const directed = lives.length - random;
  const started = performance.now();
  for (const [i, life] of lives.entries()) {
    // Each step asks the compiler twice: at the deep fuzz's scale, as many random lives as a minute holds
    if (i > directed && performance.now() - started > 60_000) break;
    for (const name of NAMES) writeFileSync(join(dir, "src", name), VERSIONS[name]![0]!);
    const cache = new CheckCache();
    const past: string[] = [];
    for (const { edits, look } of [{ edits: [], look: "app.ts" }, ...life]) {
      for (const [name, version] of edits) writeFileSync(join(dir, "src", name), VERSIONS[name]![version]!);
      past.push(`${edits.map((e) => e.join("#")).join(" + ")} → ${look}`);
      const snapshot = await api!.createSnapshot({ openProjects: ["tsconfig.json"] });
      const project = snapshot.getProjects()[0]!;
      const file = join(dir, "src", look);
      const fresh = show(await checkFile({ project, SyntaxKind, file }));
      const kept = show(await checkFile({ project, SyntaxKind, file, cache }));
      reported += fresh.length;
      expect({ past, problems: kept }).toEqual({ past, problems: fresh });
      await snapshot.dispose();
    }
  }
  // The edits do change what is reported
  expect(reported).toBeGreaterThan(directed);
}, 120_000);
