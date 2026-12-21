/**
 * fia/check against the real TypeScript 7 compiler. Fixtures are written to a
 * temporary project that imports this checkout as "fia"; every line ending
 * in `// W1xx` must be reported with that code, and nothing else may be.
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { check, formatProblem, type CheckOptions, type CheckProblem } from "./check";

const FIXTURES: Record<string, string> = {
  "module-scope.ts": `
import { $, $e, Mut, p, Show, mount, root } from "fia";
const count = $(Mut(0));
$e(() => console.log(count.value)); // W101
p("loose"); // W103
Show(() => count.value > 0, () => p("positive")); // W103
export const stop = root((dispose) => { $e(() => console.log(count.value)); return dispose; });
mount(() => p(count), "#app");
`,
  "render-reads.ts": `
import { $, Mut, p, div, button, Show, Each, untrack, svgText } from "fia";
const count = $(Mut(0));
const name = $(Mut("Ada"));
const total = $(() => count.value * 2);
export function App() {
  return div(() => {
    p(\`Count: \${count.value}\`); // W104
    div({ class: count() > 1 ? "big" : "small" }); // W104
    Each(count.value > 1 ? [1] : [2], (n) => p(String(n))); // W104
    svgText(name.value); // W104
    p(count);
    p($(() => \`Count: \${count.value}\`));
    p(total.value); // a computed: Show and Match pass them to branches, like the runtime W104
    button("+", () => count.value++);
    Show(() => count.value > 0, () => p("positive"));
    p(untrack(() => String(count.value)));
    div({ onclick: () => { name.value = "Grace"; } });
  });
}
`,
  "writes.ts": `
import { $, $e, Mut } from "fia";
const count = $(Mut(0));
const step = $(Mut(1));
export const doubled = $(() => { count.value = 2; return count.value * 2; }); // W102
export const tripled = $(() => { step(3); return step.value; }); // W102
export function wire(): void {
  $e(() => { count.value = count.value + step.value; }); // W106
  $e(() => { count.value += 1; }); // W106
  $e(() => { step.value++; }); // W106
  $e(() => { count(count() + 1); }); // W106
  $e(() => { step.value = count.value; });
  $e(() => { count.value = count.peek() + 1; });
  $e(() => { const later = () => count.value; count.value = 1; void later; });
}
`,
  "deletes.ts": `
type Draft = { title: string; note?: string };
const dict: Record<string, number> = {};
const mixed: { [key: string]: number | undefined; known?: number } = {};
const list = [1, 2, 3];
export function clean(draft: Draft, key: string): void {
  delete draft.note; // P301
  delete draft["note"]; // P301
  delete mixed.known; // P301
  delete dict[key];
  delete dict.anything;
  delete mixed.other;
  delete list[0];
}
`,
  "loops.ts": `
import { $, $e, Mut } from "fia";
type Row = { id: number; n: number };
const factor = $(Mut(2));
const rows = $({ list: [] as Row[], selected: 0 }, "selected");
const doubled = $(() => factor.value * 2);
const signals = [$(Mut(1)), $(Mut(2))];
const ids = $(Mut([1, 2, 3]));
class Mine { map(f: () => number): number { return f(); } }
const mine = new Mine();
export function slow(): void {
  $e(() => {
    let s = 0;
    for (const row of rows.list) {
      s += row.n * factor.value; // P302
    }
    console.log(s);
  });
  $e(() => {
    let s = 0;
    for (let i = 0; i < 10; i++) s += factor(); // P302
    console.log(s);
  });
}
export const flags = $(() => rows.list.map((row) => row.id === rows.selected)); // P302
export const sum = $(() => {
  let s = 0;
  for (let i = 0;
    i < rows.list.length; // P302
    i++) s += rows.list[i]!.n;
  return s;
});
export const pairs = $(() => {
  let s = 0;
  for (const a of rows.list) {
    for (const b of rows.list) { // P302
      s += a.n * b.n * doubled.value; // P302
    }
  }
  return s;
});
export function fine(): void {
  $e(() => {
    const f = factor.value;
    let s = 0;
    for (const row of rows.list) s += row.n * f;
    console.log(s);
  });
  $e(() => {
    for (const row of rows.list) {
      if (row.id === 3) console.log(factor.value);
    }
  });
  $e(() => {
    for (const row of rows.list) {
      if (row.n < 0) continue;
      console.log(factor.value);
    }
  });
  $e(() => {
    let ok = true;
    for (const row of rows.list) ok = ok && row.n > factor.value;
    console.log(ok);
  });
  $e(() => {
    for (let i = 0; i < 3; i++) factor.value = factor.peek() + i;
  });
  $e(() => {
    for (const s of signals) console.log(s.value);
  });
  $e(() => {
    rows.list.forEach((row) => console.log(row.n));
  });
  $e(() => {
    for (let i = 0; i < 3; i++) setTimeout(() => console.log(factor.value));
  });
  $e(async () => {
    for (let i = 0; i < 3; i++) { await Promise.resolve(); console.log(factor.value); }
  });
  for (let i = 0; i < 3; i++) console.log(factor.value);
  $(() => mine.map(() => factor.value));
  $(() => rows.list.map((row) => row.id === rows.$raw.selected));
  $(() => rows.list.filter((row) => ids.slice().length > row.id));
}
`,
  "top-level-page.ts": `
import { $, Mut, html, head, body, body as page, title, h1 } from "fia";
const theme = $(Mut("light"));
html({ lang: "en" }, () => {
  head(() => title("No index.html"));
  body(() => h1("html(), head() and body() belong at the top level"));
});
head(() => title("also without html()"));
page({ class: theme.value }, () => h1("still a render read")); // W104
`,
};

let dir = "";
let api: API | undefined;
let problems: CheckProblem[] = [];

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "fia-check-"));
  const fia = resolve(import.meta.dir, "../mod.ts");
  writeFileSync(
    join(dir, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        strict: true, target: "ES2024", module: "ESNext", moduleResolution: "bundler",
        lib: ["ES2024", "DOM"], types: [], noEmit: true, skipLibCheck: true, paths: { fia: [fia] },
      },
      include: ["*.ts"],
    }),
  );
  for (const [name, source] of Object.entries(FIXTURES)) writeFileSync(join(dir, name), source);
  // A second project in the same API: check() must read the one it's given
  writeFileSync(join(dir, "clean.tsconfig.json"), JSON.stringify({ extends: "./tsconfig.json", include: ["clean/*.ts"] }));
  mkdirSync(join(dir, "clean"));
  writeFileSync(join(dir, "clean/app.ts"), `import { $, Mut, p } from "fia";\nconst count = $(Mut(0));\nexport const App = () => p(count);\n`);
  api = new API({ cwd: dir });
  // The real API satisfies check()'s structural interfaces: this line is the type test
  const options: CheckOptions = { api, SyntaxKind, project: "tsconfig.json" };
  problems = await check(options);
}, 30_000);

afterAll(async () => {
  await api?.close();
  rmSync(dir, { recursive: true, force: true });
});

/** Every `// W1xx` marker in the fixtures, as "file:line code". */
function expected(code: string): string[] {
  const marks: string[] = [];
  for (const [name, source] of Object.entries(FIXTURES)) {
    source.split("\n").forEach((line, i) => {
      if (line.endsWith(`// ${code}`)) marks.push(`${name}:${i + 1} ${code}`);
    });
  }
  return marks;
}
function found(code: string): string[] {
  return problems.filter((p) => p.code === code).map((p) => `${p.file.slice(dir.length + 1)}:${p.line} ${p.code}`);
}

describe("fia/check reports what the runtime would warn about, at compile time", () => {
  test("W101: $e at the top level of a module", () => {
    expect(found("W101")).toEqual(expected("W101"));
  });
  test("W102: a computed that writes a signal", () => {
    expect(found("W102")).toEqual(expected("W102"));
  });
  test("W103: an element or control flow at the top level of a module", () => {
    expect(found("W103")).toEqual(expected("W103"));
  });
  test("W104: a writable signal read in the arguments of an element or control-flow call", () => {
    expect(found("W104")).toEqual(expected("W104"));
  });
  test("W106: an effect that writes a signal it reads", () => {
    expect(found("W106")).toEqual(expected("W106"));
  });
  test("P301: delete of a property the type declares", () => {
    expect(found("P301")).toEqual(expected("P301"));
  });
  test("P302: a signal or store property read on every iteration of a loop in an effect or computed", () => {
    expect(found("P302")).toEqual(expected("P302"));
  });
  test("the fixtures type-check: each of these mistakes compiles", async () => {
    const snapshot = await api!.updateSnapshot({ openProject: "tsconfig.json" });
    const program = snapshot.getProjects()[0]!.program;
    const messages: string[] = [];
    for (const name of Object.keys(FIXTURES)) {
      for (const d of await program.getSemanticDiagnostics(join(dir, name))) messages.push(`${name}: ${d.text}`);
    }
    expect(messages).toEqual([]);
  }, 30_000);
  test("nothing else is reported: correct code passes", () => {
    const codes = ["W101", "W102", "W103", "W104", "W106", "P301", "P302"];
    expect(problems.length).toBe(codes.flatMap(expected).length);
  });
  test("with several projects open in one API, check() reads the one it's given", async () => {
    expect(await check({ api: api!, SyntaxKind, project: "clean.tsconfig.json" })).toEqual([]);
    expect(await check({ api: api!, SyntaxKind, project: "tsconfig.json" })).toHaveLength(problems.length);
  }, 30_000);
  test("messages carry the code, the fix and the errors-page link; formatProblem prints file:line:column", () => {
    const first = problems.find((p) => p.code === "W104")!;
    expect(first.message).toStartWith("[Fia W104] count.value is read once while rendering");
    expect(first.message).toEndWith("See https://o-sofos.github.io/fia/#/errors#w104");
    expect(formatProblem(first, dir)).toStartWith(`render-reads.ts:${first.line}:${first.column} - error W104: [Fia W104]`);
  });
});
