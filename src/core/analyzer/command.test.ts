/**
 * The `fia-analyzer` command, run as an app's script runs it: with the real
 * compiler, on real files.
 */
import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import * as fs from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { API as API71 } from "typescript-7-1/async";
import { SyntaxKind as SyntaxKind71 } from "typescript-7-1/ast";
import { run, type CheckProblem } from "./analyzer";
import { compare, keyOf, parseBaseline, writeBaseline } from "./baseline";
import { TITLES } from "./codes";
import { excludes, normalize, parseConfig, relativeTo, resolvePath } from "./config";
import { mergeSafeFixes } from "./fixes";

// Each run starts the compiler, which takes a while on a busy machine
setDefaultTimeout(60_000);

let root = "";
beforeAll(() => { root = mkdtempSync(join(tmpdir(), "fia-command-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));

const TSCONFIG = JSON.stringify({
  compilerOptions: { strict: true, target: "ES2024", module: "ESNext", moduleResolution: "bundler", lib: ["ES2024", "DOM"], types: [], noEmit: true, skipLibCheck: true, allowImportingTsExtensions: true, paths: { fia: [resolve(import.meta.dir, "../mod.ts")] } },
  include: ["src"],
});

let apps = 0;
/** An app with these files, and the command in it. */
function appWith(files: Readonly<Record<string, string>>) {
  const cwd = join(root, `app${apps++}`);
  const write = (name: string, text: string): void => {
    mkdirSync(dirname(join(cwd, name)), { recursive: true });
    writeFileSync(join(cwd, name), text);
  };
  for (const [name, text] of Object.entries({ "tsconfig.json": TSCONFIG, ...files })) write(name, text);
  return {
    cwd, write,
    read: (name: string): string => readFileSync(join(cwd, name), "utf8"),
    async run(...argv: string[]): Promise<{ readonly code: number; readonly out: string; readonly err: string }> {
      const out: string[] = [];
      const err: string[] = [];
      const code = await run({ API, SyntaxKind, fs, cwd, argv, log: (line) => out.push(line), error: (line) => err.push(line) });
      return { code, out: out.join("\n"), err: err.join("\n") };
    },
  };
}

const STALE = `import { $, Mut, p } from "fia";
export function App(): void {
  const count = $(Mut(0));
  p(count.value);
}
`;
const CLEAN = STALE.replace("count.value", "count");
/** A slow loop, whose fix is safe, and a stale read, whose fix is too. */
const LOOP = `import { $, $e, Mut } from "fia";
export function log(rows: readonly number[]): void {
  const by = $(Mut(1));
  $e(() => { for (const row of rows) console.log(row * by.value); });
}
`;

describe("the exit code says what happened", () => {
  test("0 for no problems, 1 for problems, with the summary on its own", async () => {
    const app = appWith({ "src/app.ts": CLEAN });
    expect(await app.run()).toEqual({ code: 0, out: "fia-analyzer: no problems in 1 file", err: "" });
    app.write("src/app.ts", STALE);
    const { code, out, err } = await app.run();
    expect(code).toBe(1);
    expect(out).toBe("fia-analyzer: 1 problem in 1 file");
    expect(err).toStartWith("src/app.ts:4:5 - error W104: [Fia W104]");
  });

  test("TypeScript 7.1 gives the same", async () => {
    const app = appWith({ "src/app.ts": STALE });
    const lines: string[] = [];
    expect(await run({ API: API71, SyntaxKind: SyntaxKind71, fs, cwd: app.cwd, argv: ["--fix"], log: (line) => lines.push(line) })).toBe(0);
    expect(lines).toEqual(["fia-analyzer: no problems in 1 file\n  fixed: 1 problem in 1 file"]);
  });

  test("2 when it couldn't check, and why", async () => {
    const app = appWith({ "src/app.ts": CLEAN, "empty.json": `{ "files": [], "references": [] }` });
    const failing: readonly (readonly [argv: readonly string[], says: string])[] = [
      [["--fxi"], "Unknown option --fxi."],
      [["src/app.ts"], "Unknown option src/app.ts."],
      [["--format", "xml"], 'There is no format "xml".'],
      [["--format"], "--format needs text, json or sarif."],
      [["--output", "--fix"], "--output needs a file."],
      [["--fix=yes"], "--fix takes no value."],
      [["--update-baseline", "--no-baseline"], "can't go together"],
      [["--config", "nope.json"], "there is no nope.json."],
      [["--project", "nope.json"], "there is no nope.json."],
      [["--project", "empty.json"], "nothing was checked"],
    ];
    for (const [argv, says] of failing) {
      const { code, out, err } = await app.run(...argv);
      expect([argv, code, out]).toEqual([argv, 2, ""]);
      expect(err).toStartWith("fia-analyzer: ");
      expect(err).toContain(says);
    }
  });

  test("--help prints the options and checks nothing", async () => {
    const { code, out } = await appWith({}).run("--help");
    expect(code).toBe(0);
    for (const option of ["--project", "--config", "--fix", "--format", "--output", "--update-baseline", "--no-baseline"]) expect(out).toContain(option);
  });
});

describe("--fix", () => {
  test("makes the safe changes, checks again, and says how many", async () => {
    const app = appWith({ "src/app.ts": STALE, "src/log.ts": LOOP });
    const { code, out, err } = await app.run("--fix");
    expect([code, err]).toEqual([0, ""]);
    expect(out).toBe("fia-analyzer: no problems in 2 files\n  fixed: 2 problems in 2 files");
    expect(app.read("src/app.ts")).toBe(CLEAN);
    expect(app.read("src/log.ts")).not.toBe(LOOP);
    // Nothing is left to fix, so nothing is written
    const fixed = app.read("src/log.ts");
    expect((await app.run("--fix")).out).toBe("fia-analyzer: no problems in 2 files");
    expect(app.read("src/log.ts")).toBe(fixed);
  });

  test("leaves what takes judgement, and what is off", async () => {
    const button = `import { button, div } from "fia";\nexport function App(): void {\n  div(() => { button({ onclick: () => console.log(1) }); });\n}\n`;
    const app = appWith({ "src/app.ts": STALE, "src/button.ts": button, "fia-analyzer.json": `{ "rules": { "W104": "off" } }` });
    const { code, err } = await app.run("--fix");
    expect(code).toBe(1);
    expect(err).toContain("error W203");
    expect([app.read("src/app.ts"), app.read("src/button.ts")]).toEqual([STALE, button]);
  });

  test("keeps a file's line breaks and its byte order mark, and doesn't touch one it can't count the lines of", async () => {
    const windows = `\uFEFF${STALE.replaceAll("\n", "\r\n")}`;
    const odd = `// one\u2028// two\n${STALE}`;
    const app = appWith({ "src/windows.ts": windows, "src/odd.ts": odd });
    const { code, out } = await app.run("--fix");
    expect(app.read("src/windows.ts")).toBe(windows.replace("count.value", "count"));
    expect(app.read("src/odd.ts")).toBe(odd);
    expect(code).toBe(1);
    expect(out).toContain("fixed: 1 problem in 1 file\n  not fixed: src/odd.ts has line breaks other than");
  });

  test("a fix is made whole or not at all", () => {
    const edit = (line: number, column: number, endColumn: number, text: string) => ({ line, column, endLine: line, endColumn, text });
    const fix = (...edits: ReturnType<typeof edit>[]) => ({ fixes: [{ title: "", applicability: "safe" as const, edits }] });
    // The second meets the first at 1:5, so its other edit isn't made either
    expect(mergeSafeFixes([fix(edit(1, 1, 5, "a")), fix(edit(1, 4, 8, "b"), edit(9, 1, 2, "c")), fix(edit(3, 1, 2, "d"))]))
      .toEqual({ edits: [edit(1, 1, 5, "a"), edit(3, 1, 2, "d")], count: 2 });
  });
});

describe("the baseline", () => {
  test("accepts today's problems, wherever they move, and fails on new ones", async () => {
    const app = appWith({ "src/app.ts": STALE });
    const accepted = await app.run("--update-baseline");
    expect(accepted).toEqual({ code: 0, out: "fia-analyzer: fia-analyzer.baseline.json now has 1 problem in 1 file", err: "" });
    expect(JSON.parse(app.read("fia-analyzer.baseline.json"))).toEqual({ version: 1, problems: { "src/app.ts": { "W104 count.value": 1 } } });

    app.write("src/app.ts", `// Lines above it\n\n${STALE}`);
    expect(await app.run()).toEqual({ code: 0, out: "fia-analyzer: no problems in 1 file\n  known: 1 more problem in fia-analyzer.baseline.json", err: "" });
    expect((await app.run("--no-baseline")).code).toBe(1);

    app.write("src/new.ts", STALE);
    const { code, err } = await app.run();
    expect(code).toBe(1);
    expect(err).toStartWith("src/new.ts:4:5");
    expect(err).not.toContain("src/app.ts");
  });

  test("a second problem like a known one brings back both: nothing says which is new", async () => {
    const app = appWith({ "src/app.ts": STALE });
    await app.run("--update-baseline");
    app.write("src/app.ts", STALE.replace("  p(count.value);\n", "  p(count.value);\n  p(count.value);\n"));
    const { code, out } = await app.run();
    expect([code, out]).toEqual([1, "fia-analyzer: 2 problems in 1 file"]);
  });

  test("says when a known problem is gone, and takes it out when asked", async () => {
    const app = appWith({ "src/app.ts": STALE });
    await app.run("--update-baseline");
    app.write("src/app.ts", CLEAN);
    const { code, out } = await app.run();
    expect(code).toBe(0);
    expect(out).toContain("solved: 1 problem in fia-analyzer.baseline.json is gone; run it with --update-baseline to take it out");
    await app.run("--update-baseline");
    expect(JSON.parse(app.read("fia-analyzer.baseline.json"))).toEqual({ version: 1, problems: {} });
  });

  test("isn't written for a project without problems, and a broken one stops the check", async () => {
    const app = appWith({ "src/app.ts": CLEAN });
    expect((await app.run("--update-baseline")).out).toBe("fia-analyzer: no problems, so there is nothing to accept");
    expect(() => app.read("fia-analyzer.baseline.json")).toThrow();
    for (const text of ["{", "[]", `{ "version": 2, "problems": {} }`, `{ "version": 1, "problems": { "a.ts": { "W104 x": "1" } } }`]) {
      app.write("fia-analyzer.baseline.json", text);
      const { code, err } = await app.run();
      expect([text, code]).toEqual([text, 2]);
      expect(err).toContain("Write it again with --update-baseline.");
      // Which works, whatever is in it
      expect((await app.run("--update-baseline")).code).toBe(0);
    }
  });

  test("what is written is read back as it was", () => {
    const at = (code: CheckProblem["code"], line: number, column: number, endLine: number, endColumn: number): CheckProblem => ({ code, file: "/a/x.ts", line, column, endLine, endColumn, message: "" });
    const source = `p(count.value);\nbutton({\n  onclick: save,\n});\n${"x".repeat(200)}`;
    const problems = [at("W203", 2, 1, 4, 3), at("W104", 1, 3, 1, 14), at("W250", 5, 1, 5, 201)];
    expect(problems.map((p) => keyOf(p, source))).toEqual(["W203 button({", "W104 count.value", `W250 ${"x".repeat(100)}`]);
    const nameOf = (file: string): string => relativeTo("/a", file);
    const read = parseBaseline(writeBaseline(problems, nameOf, () => source));
    if (!read.ok) throw new Error(read.error);
    expect(compare(read.value, problems, nameOf, () => source)).toEqual({ known: new Set(problems), gone: 0 });
  });
});

describe("the config", () => {
  test("sets the level of a code, and the summary says what is off", async () => {
    const app = appWith({ "src/app.ts": STALE, "src/log.ts": LOOP, "fia-analyzer.json": `{ "rules": { "W104": "warning", "P302": "off" } }` });
    const { code, out, err } = await app.run();
    expect(code).toBe(0);
    expect(err).toStartWith("src/app.ts:4:5 - warning W104: ");
    expect(out).toBe("fia-analyzer: 1 problem in 2 files\n  it is a warning, so the check passes\n  off: P302");
  });

  test("leaves files out, loosens the check and names the projects, and says so", async () => {
    const app = appWith({
      "src/app.ts": CLEAN, "src/old/app.ts": STALE, "src/risky.ts": `export function parse(text: string): unknown {\n  if (text === "") throw new Error("empty");\n  return text;\n}\n`,
      "fia-analyzer.json": `{ "$schema": "x", "projects": ["./tsconfig.json"], "exclude": ["src/old"], "strictErrors": false, "accessibility": "proven" }`,
    });
    const { code, out } = await app.run();
    expect(code).toBe(0);
    expect(out).toBe("fia-analyzer: no problems in 2 files\n  accessibility: only what the source proves wrong\n  strictErrors is off: throw, try/catch and the DOM's own lookups aren't reported\n  excluded: 1 file");
  });

  test("its paths are relative to it, and the output's to where the command runs", async () => {
    const app = appWith({ "web/tsconfig.json": TSCONFIG, "web/src/app.ts": STALE, "web/fia-analyzer.json": `{ "exclude": ["src/gone/**"] }` });
    const { code, err } = await app.run("--config", "web/fia-analyzer.json");
    expect(code).toBe(1);
    expect(err).toStartWith("web/src/app.ts:4:5");
    await app.run("--config", "web/fia-analyzer.json", "--update-baseline");
    // The same file from either folder
    expect(Object.keys(JSON.parse(app.read("web/fia-analyzer.baseline.json")).problems)).toEqual(["src/app.ts"]);
  });

  test("a problem two projects find is one problem", async () => {
    const app = appWith({ "src/app.ts": STALE, "other.json": TSCONFIG });
    expect((await app.run("--project", "tsconfig.json", "--project=other.json")).out).toBe("fia-analyzer: 1 problem in 1 file");
  });

  test("the HTML files it lists answer a query(), and one that isn't there stops the check", async () => {
    const page = `import { body, p, query } from "fia";\nbody(() => { p("Hello"); });\nexport const root = query("#root");\n`;
    const app = appWith({ "src/app.ts": page, "index.html": `<div id="root"></div>`, "fia-analyzer.json": `{ "pages": ["index.html"], "accessibility": "proven" }` });
    expect((await app.run()).err).not.toContain("W124");
    app.write("index.html", `<div id="app"></div>`);
    expect((await app.run()).err).toContain("error W124");
    app.write("fia-analyzer.json", `{ "pages": ["home.html"] }`);
    expect(await app.run()).toMatchObject({ code: 2, err: "fia-analyzer: fia-analyzer.json lists the page home.html, which isn't there." });
  });

  test("without HTML files listed, a lookup one may answer isn't reported, and the summary asks for it", async () => {
    const app = appWith({ "src/app.ts": `import { mount, p, query } from "fia";\nexport const app = mount(() => p("Hello"), "#app");\nexport const dialog = query("dialog");\n` });
    const { err, out } = await app.run();
    expect(err).not.toContain("W124");
    expect(out).toContain('so it must be in the HTML file the app is mounted into (give that file in `pages`): "dialog"');
  });

  test("a mistake in it stops the check, and every one is named", async () => {
    const app = appWith({ "src/app.ts": CLEAN, "fia-analyzer.json": `{ "rule": {}, "rules": { "W999": "off", "W104": "warn" }, "accessibility": "loose", "exclude": "src", "projects": [] }` });
    const { code, err } = await app.run();
    expect(code).toBe(2);
    for (const says of ['"rule" isn\'t a setting', '"W999", which isn\'t a code', 'W104 to "error", "warning" or "off"', '"accessibility" must be', '"exclude" must be', '"projects" must be']) expect(err).toContain(says);
    expect(parseConfig("{").ok).toBe(false);
    expect(parseConfig("[]").ok).toBe(false);
  });

  test("excludes paths, folders and patterns", () => {
    const out = excludes(["src/old", "./src/a.ts", "**/*.test.ts", "src/*/gen?.ts", "../shared/**"], "/app");
    for (const file of ["/app/src/old/deep/x.ts", "/app/src/a.ts", "/app/a.test.ts", "/app/src/b/c.test.ts", "/app/src/b/gen1.ts", "/shared/x/y.ts"]) expect([file, out(file)]).toEqual([file, true]);
    for (const file of ["/app/src/older/x.ts", "/app/src/xa.ts", "/app/src/aXts", "/app/src/b/c/gen1.ts", "/app/src/b/gen12.ts", "/app/shared/x.ts"]) expect([file, out(file)]).toEqual([file, false]);
    expect(excludes([], "/app")("/app/a.ts")).toBe(false);
  });

  test("paths are joined as a shell would", () => {
    expect(["/a/./b/../c", "a//b/", "../x", "../../x/..", "C:\\a\\b", "/.."].map(normalize)).toEqual(["/a/c", "a/b", "../x", "../..", "C:/a/b", "/.."]);
    expect([resolvePath("/a/b", "../c"), resolvePath("/a", "/d/e"), resolvePath("C:/a", "D:\\e")]).toEqual(["/a/c", "/d/e", "D:/e"]);
  });
});

describe("what it asks, and the files next to the code", () => {
  const VAGUE = `import { a } from "fia";\nexport function More(): void {\n  a("/report", "Click here");\n}\n`;

  test("questions are asked only when the config says so, and never fail the check", async () => {
    const app = appWith({ "src/app.ts": VAGUE });
    expect(await app.run()).toEqual({ code: 0, out: "fia-analyzer: no problems in 1 file", err: "" });
    app.write("fia-analyzer.json", `{ "review": true }`);
    const { code, out, err } = await app.run();
    expect(code).toBe(0);
    expect(err).toStartWith("src/app.ts:3:3 - review W276: [Fia W276]");
    expect(out).toContain("1 to review");
    expect(JSON.parse((await app.run("--format", "json")).out)).toMatchObject({ errors: 0, warnings: 0, reviews: 1, problems: [{ code: "W276", level: "review", review: true }] });
    expect(JSON.parse((await app.run("--format", "sarif")).out).runs[0].results).toMatchObject([{ ruleId: "W276", level: "note" }]);
    // A warning next to it: only the warning is one
    app.write("src/log.ts", LOOP);
    app.write("fia-analyzer.json", `{ "review": true, "rules": { "P302": "warning" } }`);
    const both = await app.run();
    expect(both.code).toBe(0);
    expect(both.out).toContain("it is a warning, so the check passes");
  });

  test("a config can make a question count, or drop it, and can't set one that isn't asked", async () => {
    const app = appWith({ "src/app.ts": VAGUE, "fia-analyzer.json": `{ "review": true, "rules": { "W276": "error" } }` });
    const { code, out, err } = await app.run();
    expect(code).toBe(1);
    expect(err).toStartWith("src/app.ts:3:3 - error W276:");
    expect(out).toBe("fia-analyzer: 1 problem in 1 file");
    app.write("fia-analyzer.json", `{ "review": true, "rules": { "W276": "off" } }`);
    expect(await app.run()).toEqual({ code: 0, out: "fia-analyzer: no problems in 1 file\n  off: W276", err: "" });
    app.write("fia-analyzer.json", `{ "rules": { "W276": "error" } }`);
    expect(await app.run()).toMatchObject({ code: 2, err: expect.stringContaining(`"rules" sets W276, which is a question it only asks with "review": true`) });
    expect(parseConfig(`{ "rules": { "W276": "off" } }`).ok).toBe(true);
    expect(parseConfig(`{ "review": "yes" }`).ok).toBe(false);
  });

  test("the baseline takes questions too", async () => {
    const app = appWith({ "src/app.ts": VAGUE, "fia-analyzer.json": `{ "review": true }` });
    await app.run("--update-baseline");
    const { code, out, err } = await app.run();
    expect([code, err]).toEqual([0, ""]);
    expect(out).toContain("known: 1 more problem");
  });

  test("the CSS an app imports is checked, and its index.html unless it is excluded", async () => {
    const app = appWith({
      "src/css.d.ts": `declare module "*.css";\n`,
      "src/style.css": `.note { color: #bbb; background: #fff; }\n`,
      "src/app.ts": `import "./style.css";\nimport { main, mount, p, h1 } from "fia";\nexport const app = mount(() => main(() => { h1("Hi"); p("Pale", { class: "note" }); }), "#app");\n`,
      "index.html": `<!doctype html>\n<html>\n<head><title>Pale words</title></head>\n<body><div id="app"></div><script type="module" src="/src/app.ts"></script></body>\n</html>\n`,
    });
    const { code, err } = await app.run();
    expect(code).toBe(1);
    expect(err).toContain("error W224");
    expect(err).toContain("index.html:2:1 - error W207");
    app.write("fia-analyzer.json", `{ "exclude": ["index.html"] }`);
    const without = await app.run();
    expect(without.err).toContain("error W224");
    expect(without.err).not.toContain("W207");
    expect(without.out).toContain("excluded: 1 file");
  });
});

describe("--format", () => {
  test("json has every problem with its level, and what wasn't seen", async () => {
    const app = appWith({ "src/app.ts": STALE, "src/log.ts": LOOP, "src/known.ts": STALE.replaceAll("count", "known") });
    app.write("fia-analyzer.json", `{ "rules": { "P302": "warning" } }`);
    app.write("fia-analyzer.baseline.json", `{ "version": 1, "problems": { "src/known.ts": { "W104 known.value": 1 } } }`);
    const { code, out, err } = await app.run("--format", "json");
    expect(code).toBe(1);
    const report = JSON.parse(out);
    expect(report).toMatchObject({ version: 1, errors: 1, warnings: 1, known: 1, fixed: 0, gone: 0, off: [], excluded: [], unfollowed: [], lookups: [] });
    expect(report.problems.map((p: { file: string; code: string; level: string }) => [p.file, p.code, p.level])).toEqual([["src/app.ts", "W104", "error"], ["src/known.ts", "W104", "known"], ["src/log.ts", "P302", "warning"]]);
    expect(report.problems[0].fixes[0]).toMatchObject({ applicability: "safe", edits: [{ line: 4, column: 5, text: "count" }] });
    // The rest goes where it doesn't get into the JSON
    expect(err).toStartWith("fia-analyzer: 2 problems in 3 files");
  });

  test("sarif has what GitHub's code scanning needs, and --output keeps the text on the screen", async () => {
    const app = appWith({ "src/an app.ts": STALE });
    app.write("src/known.ts", STALE.replaceAll("count", "known"));
    app.write("fia-analyzer.baseline.json", `{ "version": 1, "problems": { "src/known.ts": { "W104 known.value": 1 } } }`);
    const { code, out, err } = await app.run("--format=sarif", "--output", "fia.sarif");
    expect(code).toBe(1);
    expect(out).toStartWith("fia-analyzer: 1 problem in 2 files");
    expect(err).toStartWith("src/an app.ts:4:5 - error W104");
    const sarif = JSON.parse(app.read("fia.sarif"));
    expect(sarif).toMatchObject({ version: "2.1.0", runs: [{ columnKind: "utf16CodeUnits", tool: { driver: { name: "fia-analyzer", rules: [{ id: "W104", shortDescription: { text: "A signal read once while rendering." }, helpUri: "https://o-sofos.github.io/fia/#/errors%23w104" }] } } }] });
    const [first, known] = sarif.runs[0].results;
    expect(first).toMatchObject({
      ruleId: "W104", ruleIndex: 0, level: "error",
      locations: [{ physicalLocation: { artifactLocation: { uri: "src/an%20app.ts" }, region: { startLine: 4, startColumn: 5, endLine: 4, endColumn: 16 } } }],
      fixes: [{ artifactChanges: [{ replacements: [{ deletedRegion: { startLine: 4, startColumn: 5, endLine: 4, endColumn: 16 }, insertedContent: { text: "count" } }] }] }],
    });
    expect(known).toMatchObject({ level: "note", suppressions: [{ kind: "external" }] });
  });
});

test("every code has a title and an entry on the errors page, and the page names no other as fia-analyzer's", () => {
  const page = readFileSync(resolve(import.meta.dir, "../../docs/content/errors.md"), "utf8");
  const codes = Object.keys(TITLES);
  expect(codes.filter((code) => !page.includes(`\n### ${code}\n`))).toEqual([]);
  const caught = [...page.matchAll(/^\| \[([WP]\d{3})\]\(#[wp]\d{3}\) \| `fia-analyzer`/gm)].map((m) => m[1]!);
  expect(caught.filter((code) => !codes.includes(code))).toEqual([]);
});
