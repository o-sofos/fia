/**
 * check() reads the tag an element function creates from its type. Every
 * element function Fia exports must give the tag it creates at run time.
 */
import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join, resolve } from "path";
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import * as elements from "../elements/elements";
import * as svg from "../svg/svg";
import { TypeFacts, readTreeFile } from "./tree-file";

let dir = "";
beforeAll(() => { dir = mkdtempSync(join(tmpdir(), "fia-tags-")); });
afterAll(() => rmSync(dir, { recursive: true, force: true }));

/** The tag each export creates, by running it. */
function created(module: object, prefix: string): Map<string, string> {
  const tags = new Map<string, string>();
  for (const [name, value] of Object.entries(module)) {
    if (typeof value !== "function") continue;
    let node: unknown;
    try {
      node = (value as () => unknown)();
    } catch {
      continue; // not an element function
    }
    if (node instanceof Element) tags.set(`${prefix}.${name}`, `${prefix === "svg" ? "svg" : "html"}:${node.localName}`);
  }
  return tags;
}

test("every element function's type gives the tag it creates", async () => {
  const actual = new Map([...created(elements, "elements"), ...created(svg, "svg")]);
  expect(actual.size).toBeGreaterThan(150);
  const core = resolve(import.meta.dir, "..");
  writeFileSync(join(dir, "tsconfig.json"), JSON.stringify({
    compilerOptions: { strict: true, target: "ES2024", module: "ESNext", moduleResolution: "bundler", lib: ["ES2024", "DOM"], types: [], noEmit: true, skipLibCheck: true, allowImportingTsExtensions: true },
    include: ["all.ts"],
  }));
  writeFileSync(join(dir, "all.ts"), `import * as elements from "${core}/elements/elements.ts";\nimport * as svg from "${core}/svg/svg.ts";\n${[...actual.keys()].map((name) => `${name}();`).join("\n")}\n`);
  const api = new API({ cwd: dir });
  try {
    const snapshot = await api.updateSnapshot({ openProject: "tsconfig.json" });
    const project = snapshot.getProjects()[0]!;
    const file = (await project.program.getSourceFile(join(dir, "all.ts")))!;
    const { tree } = await readTreeFile(file, project, SyntaxKind, new TypeFacts(project, SyntaxKind));
    const read = new Map([...tree.tagOf].map(([call, tag]) => [call.expression.getText(file), tag as string]));
    expect(Object.fromEntries(read)).toEqual(Object.fromEntries(actual));
  } finally {
    await api.close();
  }
}, 60_000);
