/**
 * Property test: W102 finds the computeds that change state, and nothing else.
 *
 * Random computeds write signals and a store, in their own body and through
 * helpers, callbacks and conditions; they also write what they made
 * themselves, copies of lists, and state inside `untrack()`, `root()` and
 * effects, which is fine. Each program runs with its state in many
 * combinations, comparing the state before and after every line of a
 * computed. A line is reported when some run of it changes the state, and
 * only then.
 */

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import * as fia from "../mod";
import { checkProperty, rng, type Rng } from "../../testing/mod";
import { check } from "./analyzer";

const RUNS = 40;
const NAME = "property: W102 reports the lines of computeds that change state, and no others";
/** Combinations of the flags each program runs with, after the last one that showed something new. */
const TRIES = 60;
/** and as long as a reported line hasn't changed anything: some take many conditions at once. */
const MORE_TRIES = 4000;
/** Conditions a program may have, each on a flag of its own: no two depend on each other. */
const FLAGS = 24;
const HELPERS = 4;

const HEADER = [
  "interface Row { id: number; n: number; tags: number[] }",
  "const a = $(Mut(0));",
  "const b = $(Mut(0));",
  "const store = $({ n: 0, fixed: 1, rows: [{ id: 1, n: 1, tags: [1, 2] }, { id: 2, n: 2, tags: [3, 4] }] as Row[], view: Mut({ n: 0 }) }, \"n\", \"rows\");",
  "const list = $(Mut([1, 2, 3]));",
  "let last = 10;",
  "function next(): number { return (last += 1000); }",
  "function bump(s: WritableSignal<number>): void { s.value = next(); }",
  "function touch(row: Row): void { row.n = next(); }",
  "function when(on: boolean): void { if (on) a.value = next(); }",
  "function twice(fn: () => void): void { fn(); fn(); }",
  "function make(): WritableSignal<number> { const made = $(Mut(0)); made.value = next(); return made; }",
];

/** What a line may be: `own` is a signal the computed made. */
const WRITES = [
  "a.value = next();", "b(next());", "a.value++;", "b.value += next();", "store.n = next();", "store.n++;", "store.view.n = next();",
  "store.rows.push({ id: next(), n: 0, tags: [] });", "list.push(next());", "list[0] = next();", "store.rows[0]!.n = next();", "store.rows[0]!.tags.push(next());",
  "[a.value, store.n] = [next(), next()];", "({ n: b.value } = { n: next() });", "Object.assign(store, { n: next() });", "list.splice(0, 1, next());",
  "for (const row of store.rows) row.n = next();", "store.rows.forEach((row) => { row.n = next(); });", "store.rows.map((row) => { row.n = next(); return row.n; });",
  "bump(a);", "touch(store.rows[1]!);", "when(true);", "twice(() => bump(b));", "store.rows.filter((row) => row.id > 0).forEach((row) => { row.n = next(); });",
] as const;
const HARMLESS = [
  "void a.value;", "void store.rows.length;", "when(false);", "make().value = next();", "bump(make());", "[...list].reverse();", "store.rows.filter((row) => row.n > 0).reverse();",
  "store.rows.map((row) => row.id).push(next());", "list.toSorted();", "list.slice().push(next());", "touch({ id: 1, n: 1, tags: [] });", "touch({ ...store.rows[0]! });",
  "if (store.fixed === 2) a.value = next();", "void (() => { a.value = next(); });", "{ const own = $({ list: [1, 2] }, \"list\"); own.list.reverse(); own.list = []; }",
  "{ const own = $(Mut(0)); own.value = next(); twice(() => { own.value++; bump(own); }); }", "{ const rows = [1, 2]; rows.push(3); rows[0] = 2; }",
] as const;

/** Writes a program; `§` starts a line whose change of state is compared, in a computed. */
class Writer {
  private readonly r: Rng;
  private readonly lines: string[] = [];
  private flags = 0;
  private names = 0;
  private left = 40;
  /** Whether a loop is around: one in another, over a list both add to, takes forever. */
  private looping = false;
  constructor(r: Rng) { this.r = r; }

  private get flag(): string { return `f[${this.flags++}]!.value`; }
  private get spent(): boolean { return this.left <= 0 || this.flags >= FLAGS - 2; }
  /** `in`: whether the lines are a computed's own. `helpers`: how many there are to call. */
  private block(depth: number, inside: boolean, helpers: number): void {
    for (let i = this.r.int(3) + 1; i > 0; i--) this.statement(depth, inside, helpers);
  }
  private statement(depth: number, inside: boolean, helpers: number): void {
    const { r } = this;
    this.left--;
    const put = (line: string): void => { this.lines.push(line); };
    const leaf = (line: string): void => put(`${inside ? "§" : ""}${line}`);
    const body = (open: string, close: string, own = inside): void => { put(open); this.block(depth + 1, own, helpers); put(close); };
    const more = depth < 3 && !this.spent ? 1 : 0;
    const loop = (open: string, close: string): void => { this.looping = true; body(open, close); this.looping = false; };
    const once = this.looping ? 0 : more;
    r.weighted<() => void>([
      [4, () => leaf(r.pick(WRITES))], [4, () => leaf(r.pick(HARMLESS))], [helpers > 0 ? 4 : 0, () => leaf(`h${r.int(helpers)}();`)],
      [3 * more, () => body(`if (${this.flag}) {`, "}")],
      [more, () => { put(`if (${this.flag}) {`); this.block(depth + 1, inside, helpers); put("} else {"); this.block(depth + 1, inside, helpers); put("}"); }],
      [more, () => { put(`if (${this.flag}) {`); this.block(depth + 1, inside, helpers); put("return 0; }"); }],
      [more, () => leaf(`${this.flag} && bump(a);`)], [more, () => leaf(`bump(${this.flag} ? a : b);`)],
      [more, () => body("batch(() => {", "return 0; });")], [once, () => loop("twice(() => {", "return 0; });")], [once, () => loop("for (const n of [1, 2]) { void n;", "}")],
      [once, () => loop("store.rows.slice(0, 2).forEach(() => {", "return 0; });")], [more, () => body("tryCatch(() => {", "return 0; });")],
      [more, () => body("untrack(() => {", "return 0; });", false)], [more, () => body("root(() => {", "return 0; });", false)], [more, () => body("$e(() => {", "});", false)],
      // (in a helper, the computed would be reported there, not where the helper is called)
      [inside ? more : 0, () => { const c = `c${this.names++}`; put(`const ${c} = $(() => {`); this.block(depth + 1, true, helpers); put("return 0; });"); put(`void ${c}.value;`); }],
    ])();
  }
  write(): string {
    const { r } = this;
    // A helper calls those before it
    for (let i = 0; i < HELPERS; i++) {
      this.lines.push(`function h${i}(): number {`);
      this.block(1, false, i);
      this.lines.push("return 0; }");
    }
    this.lines.push("export function App(on: WritableSignal<number>): void {");
    for (let i = 0; i < 6; i++) {
      this.left = Math.max(this.left, 6);
      const h = `h${r.int(HELPERS)}`;
      const computed = (open: string, close: string): void => { this.lines.push(open); this.block(0, true, HELPERS); this.lines.push(close); };
      r.weighted<() => void>([
        [5, () => { const c = `c${this.names++}`; computed(`const ${c} = $(() => {`, "return 0; });"); this.lines.push(`void ${c}.value;`); }],
        [2, () => computed("derived(() => {", "return 0; });")], [1, () => this.lines.push(`§derived(${h});`)], [1, () => this.lines.push(`§derived(() => ${h}());`)],
        [1, () => computed("selector(() => {", "return 0; });")], [1, () => computed("Show(() => {", "return 0; }, () => {});")],
        [1, () => computed("Each(() => { const rows = (() => {", "return 0; })(); return [rows]; }, () => {});")], [1, () => computed("Match(() => {", "return 0; }, { 0: () => {} });")],
        [1, () => this.lines.push(`${h}();`)], [1, () => { this.lines.push("$e(() => {"); this.block(1, false, HELPERS); this.lines.push("});"); }],
        [1, () => this.lines.push("§void $(() => { on.value = next(); return 0; }).value;")],
      ])();
    }
    this.lines.push("}");
    return this.lines.join("\n");
  }
}

const IMPORTS = ["$", "$e", "batch", "Each", "Match", "Mut", "root", "selector", "Show", "tryCatch", "untrack"];
const DERIVED = "function derived(get: () => number): Signal<number> { return $(() => get()); }";
const FLAG = `const f = [${"$(Mut(false)), ".repeat(FLAGS)}] as const;`;
const before = [`import { ${IMPORTS.join(", ")}, type Signal, type WritableSignal } from "fia";`, FLAG, ...HEADER, DERIVED];
const checked = (program: string): string => `${[...before, program.replaceAll("§", ""), "App(a);", "export { a };"].join("\n")}\n`;

/** The lines of a program, from 1, that change the state in some run. */
function changing(program: string, reported: ReadonlySet<number>): ReadonlySet<number> {
  const found = new Set<number>();
  const lines = program.split("\n").map((line, i) => (line.startsWith("§") ? `{ const was = now(); ${line.slice(1)} saw(${i + 1}, was); }` : line));
  const js = new Bun.Transpiler({ loader: "ts" }).transformSync([FLAG, ...HEADER, ...lines].join("\n").replace(/^export /gm, ""));
  // Whatever runs untracked or as an effect isn't the computed's: its writes are undone
  let quiet = 0;
  const aside = (fn: () => unknown): void => {
    const was = state.save();
    quiet++;
    fia.untrack(fn);
    quiet--;
    state.restore(was);
  };
  const read = (fn: () => unknown): void => { void fia.$(() => { fn(); return 0; }).value; };
  const state = new Function("fia", "aside", "read", "saw", `const { $, batch, Mut, tryCatch } = fia;
const now = () => JSON.stringify([a.peek(), b.peek(), store.$raw, list.$raw]);
const untrack = aside, root = aside, $e = aside, derived = read, selector = read, Show = read, Each = read, Match = read;
${js}
return { now, f, App: () => App(a), save: () => [a.peek(), b.peek(), JSON.stringify(store.$raw), JSON.stringify(list.$raw)], restore: ([x, y, s, l]) => { const { n, rows } = JSON.parse(s); a.value = x; b.value = y; store.n = n; store.rows = rows; store.view.n = JSON.parse(s).view.value.n; list.splice(0, list.length, ...JSON.parse(l)); } };`)(
    fia, aside, read, (line: number, was: string) => { if (quiet === 0 && was !== state.now()) found.add(line); },
  ) as { readonly now: () => string; readonly f: readonly { value: boolean }[]; readonly App: () => void; readonly save: () => unknown; readonly restore: (was: unknown) => void };
  const r = rng(program.length);
  const start = state.save();
  for (let i = 0, seen = 0; i < TRIES || (i < MORE_TRIES && [...reported].some((n) => !found.has(n))); i = found.size > seen ? 0 : i + 1) {
    seen = found.size;
    for (const flag of state.f) flag.value = r.bool();
    state.restore(start);
    state.App();
  }
  return found;
}

describe("computeds that write (property)", () => {
  let dir = "";
  const reported = new Map<string, ReadonlySet<number>>();
  const generate = (r: Rng): string => new Writer(r).write();

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), "fia-pure-"));
    const programs: string[] = [];
    checkProperty(NAME, { runs: RUNS, generate, check: (p) => { programs.push(p); } });
    writeFileSync(join(dir, "tsconfig.json"), JSON.stringify({
      compilerOptions: { strict: true, target: "ES2024", module: "ESNext", moduleResolution: "bundler", lib: ["ES2024", "DOM"], types: [], noEmit: true, skipLibCheck: true, noUncheckedIndexedAccess: true, allowImportingTsExtensions: true, paths: { fia: [resolve(import.meta.dir, "../mod.ts")] } },
      include: ["*.ts"],
    }));
    const files = programs.map((p, i) => ({ program: p, file: join(dir, `p${i}.ts`) }));
    for (const { program, file } of files) writeFileSync(file, checked(program));
    const api = new API({ cwd: dir });
    try {
      const problems = (await check({ api, SyntaxKind, project: "tsconfig.json" })).filter((p) => p.code === "W102");
      for (const { program, file } of files) reported.set(program, new Set(problems.filter((p) => p.file === file).map((p) => p.line - before.length)));
    } finally {
      await api.close();
    }
  }, 120_000);
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  test(NAME, () => {
    checkProperty(NAME, {
      runs: RUNS,
      generate,
      show: checked,
      check: (program) => {
        const lines = program.split("\n");
        const told = (at: ReadonlySet<number>, but: ReadonlySet<number>): string[] => [...at].filter((n) => !but.has(n)).sort((x, y) => x - y).map((n) => `${n + before.length}: ${lines[n - 1] ?? "?"}`);
        const found = reported.get(program)!;
        const changes = changing(program, found);
        expect({ missed: told(changes, found), madeUp: told(found, changes) }).toEqual({ missed: [], madeUp: [] });
      },
    });
  }, 120_000);
});
