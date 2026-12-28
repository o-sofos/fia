/**
 * Property tests: what W106 and P302 say about an effect is what happens.
 *
 * - W106: random effects read and write signals in branches, loops, `switch`
 *   and `try`, with early exits and variables that shadow others. Each runs
 *   with every outcome of its conditions, and the writes the check reports are
 *   writes that notify the effect. A signal it says nothing about has none,
 *   unless it is reached through another variable, which the check doesn't follow.
 * - P302: random loops read a signal and call helpers, some of which write it,
 *   or write what another effect writes it from. Where the check says to read
 *   it once before the loop, the program does the same with that change made.
 */

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import * as fia from "../mod";
import { setDiagnoseHook } from "../errors";
import { checkProperty, rng, type Rng } from "../../testing/mod";
import { applyEdits, check, type CheckProblem } from "./analyzer";

const RUNS = 150;
const ORDER = "property: W106 reports the writes that run an effect again, and no others";
const HOIST = "property: reading a signal before a loop, as P302 says, changes nothing";
const NAMES = ["a", "b", "c"] as const;
/** Conditions are answered from every sequence of this many bits, then `false`. */
const BITS = 8;
/** Then at random, with calls that throw, this many times, */
const TRIES = 500;
/** and up to this many while a reported write hasn't happened: some take many turns to get to. */
const MORE_TRIES = 60_000;
class Stop extends Error {}
const STOP = new Stop();

interface Program { readonly name: string; readonly source: string }

/** A random effect, a statement on each line; `next(line)` is a new value, and says which line writes it. */
class EffectWriter {
  private readonly r: Rng;
  private readonly lines: string[] = [];
  private left = 14;
  constructor(r: Rng) { this.r = r; }

  private put(line: string): void { this.lines.push(line.replaceAll("@", String(this.lines.length + 1))); }
  private block(depth: number, loop: boolean): void {
    for (let i = this.r.int(3) + 1; i > 0 && this.left > 0; i--) this.statement(depth, loop);
  }
  private statement(depth: number, loop: boolean): void {
    this.left--;
    const n = this.r.pick(NAMES);
    const m = this.r.pick(NAMES);
    const kind = this.r.weighted([
      [4, "read"], [4, "write"], [1, "step"], [1, "copy"], [1, "maybe"], [1, "later"], [2, "through"],
      ...(depth < 3 ? [[4, "if"], [1, "shadow"], [2, "loop"], [1, "switch"], [1, "try"]] as const : []),
      ...(depth > 0 ? [[1, "return"], ...(loop ? [[1, "break"], [1, "continue"]] as const : [])] as const : []),
    ] as const);
    switch (kind) {
      case "read": return this.put(`use(${n}.value);`);
      case "write": return this.put(`${n}.value = next(@);`);
      case "step": return this.put(`${n}.value += next(@);`);
      case "copy": return this.put(`${n}.value = ${m}.value + next(@);`);
      case "maybe": return this.put(this.r.bool() ? `use(at() ? ${n}.value : 0);` : `use(at() && ${n}.value);`);
      // cur is one of the signals, and k picks one of a list of others
      case "through": return this.put(this.r.pick([`cur = ${n};`, "k++;", "use(cur.value);", "cur.value = next(@);", "use(list[k % 2]!.value);", "list[k % 2]!.value = next(@);"]));
      case "later": return this.put(`use(() => ${n}.value);`);
      case "if":
        this.put("if (at()) {");
        this.block(depth + 1, loop);
        if (this.r.bool()) { this.put("} else {"); this.block(depth + 1, loop); }
        return this.put("}");
      case "shadow":
        this.put("{");
        this.put(`const ${n} = $(Mut(0));`);
        this.block(depth + 1, loop);
        return this.put("}");
      case "loop":
        this.put(this.r.pick(["for (const i of [1, 2]) {", "for (let i = 0; i < 2; i++) {", "for (let i = 0; i < 2 && at(); i++) {"]));
        this.put("use(i);");
        this.block(depth + 1, true);
        return this.put("}");
      case "switch":
        this.put("switch (at()) {");
        this.put("case true:");
        this.block(depth + 1, loop);
        if (this.r.bool()) this.put("break;");
        this.put("default:");
        this.block(depth + 1, loop);
        return this.put("}");
      case "try": {
        const ends = this.r.pick(["catch", "finally", "both"]);
        this.put("try {");
        this.block(depth + 1, loop);
        if (ends !== "finally") { this.put("} catch {"); this.block(depth + 1, loop); }
        if (ends !== "catch") { this.put("} finally {"); this.block(3, false); }
        return this.put("}");
      }
      case "return": return this.put("if (at()) return;");
      case "break": return this.put("if (at()) break;");
      case "continue": return this.put("if (at()) continue;");
    }
  }
  write(): string {
    this.put(`import { $, $e, Mut } from "fia";`);
    this.put("export function run(at: () => boolean, next: (line: number) => number, use: (value: unknown) => void) {");
    for (const n of NAMES) this.put(`const ${n} = $(Mut(0));`);
    this.put("const list = [$(Mut(0)), $(Mut(0))];");
    this.put("return $e(() => {");
    this.put("let cur = $(Mut(0));");
    this.put("let k = 0;");
    this.block(0, false);
    while (this.left > 0) this.statement(0, false);
    this.put("});");
    this.put("}");
    return this.lines.join("\n");
  }
}

/** A random loop in an effect, with helpers around it. */
function loopProgram(r: Rng): string {
  const helpers = [
    "const pure = (n: number) => n + 1;",
    "const direct = () => { a.value++; };",
    "function through() { direct(); }",
    "const other = () => { b.value++; };", // an effect writes a from b
    "const list = (n: number) => { const own: number[] = []; own.push(n); return own.length; };",
    "const again = (n: number): number => (n > 0 ? again(n - 1) : 0);",
    "const later = () => () => { a.value++; };",
    "const alias = a;",
    "const box = { a, bump() { a.value++; } };",
    "const each = [direct];",
  ];
  const calls = ["log.push(pure(i));", "direct();", "through();", "other();", "log.push(list(i));", "log.push(again(i));", "later();", "alias.value = i;", "box.a.value = i;", "box.bump();", "each[0]!();", "each.forEach((f) => { f(); });", "[i].forEach(direct);", "b.value = i;", "given();", "s.n = i;", "own[i] = i;", "own.push(i);", "log.push(twice.value);", "log.push(Math.max(i, 1));"];
  const reads = ["log.push(a.value * i);", "log.push(a() + i);", "log.push(s.n);"];
  const body = [r.pick(reads), ...r.subset(calls, 0.09)];
  if (r.bool(0.3)) body.push(r.pick(reads));
  const order = r.shuffle(body).join("\n      ");
  const loop = r.pick(["for (const i of [1, 2, 3]) {", "for (let i = 1; i < 4; i++) {", "[1, 2, 3].forEach((i) => {"]);
  return `import { $, $e, Mut } from "fia";
export function run(log: number[], ran: () => void, given: () => void, own: number[]) {
  const a = $(Mut(1));
  const b = $(Mut(0));
  const s = $({ n: 1 }, "n");
  const twice = $(() => a.value * 2);
  ${helpers.join("\n  ")}
  void [pure, direct, through, other, list, again, later, alias, box, each, twice, given, own];
  $e(() => { if (b.value > 0) a.value = b.value * 10; });
  $e(() => {
    ran();
    ${loop}
      ${order}
    ${loop.endsWith("=> {") ? "});" : "}"}
  });
  return a;
}`;
}

type Exports = { readonly run: (...args: never[]) => unknown };
function load(source: string): Exports {
  const js = new Bun.Transpiler({ loader: "ts" }).transformSync(source.replace(/^import .*$/m, "").replace(/^export /gm, ""));
  return new Function("fia", `const { $, $e, Mut } = fia;\n${js}\nreturn { run };`)(fia) as Exports;
}

describe("the order things happen in", () => {
  let dir = "";
  const problems = new Map<string, CheckProblem[]>();
  const effects = (r: Rng): Program => ({ name: `order-${r.seed}`, source: new EffectWriter(r).write() });
  const loops = (r: Rng): Program => ({ name: `hoist-${r.seed}`, source: loopProgram(r) });

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), "fia-flow-"));
    const add = (p: Program): void => { problems.set(p.name, []); writeFileSync(join(dir, `${p.name}.ts`), p.source); };
    checkProperty(ORDER, { runs: RUNS, generate: effects, check: add });
    checkProperty(HOIST, { runs: RUNS, generate: loops, check: add });
    writeFileSync(join(dir, "tsconfig.json"), JSON.stringify({
      compilerOptions: { strict: true, target: "ES2024", module: "ESNext", moduleResolution: "bundler", lib: ["ES2024", "DOM"], types: [], noEmit: true, skipLibCheck: true, allowImportingTsExtensions: true, paths: { fia: [resolve(import.meta.dir, "../mod.ts")] } },
      include: ["*.ts"],
    }));
    const api = new API({ cwd: dir });
    try {
      for (const p of await check({ api, SyntaxKind, project: "tsconfig.json" })) problems.get(/([^/]+)\.ts$/.exec(p.file)![1]!)!.push(p);
    } finally {
      await api.close();
    }
  }, 120_000);
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  const show = (p: Program): string => `${p.source}\n\nfia-analyzer: ${problems.get(p.name)!.map((f) => `${f.line} ${f.code}`).join(", ") || "nothing"}`;

  test(ORDER, () => {
    let wrong = 0;
    checkProperty(ORDER, {
      runs: RUNS, generate: effects, show,
      check: (p) => {
        const name = (line: number): string => p.source.split("\n")[line - 1]!.trim()[0]!;
        const said = problems.get(p.name)!.filter((f) => f.code === "W106").map((f) => f.line);
        const { run } = load(p.source);
        const happened = new Set<number>();
        const once = (at: () => boolean, called: () => void): void => {
          let line = 0;
          let value = 0; // grows past any sum of the ones before: writing an equal value notifies no one
          setDiagnoseHook((code) => { if (code === "W106") happened.add(line); });
          try {
            // Disposed before the batch ends, so it runs once
            fia.batch(() => {
              const stop = (run as (at: () => boolean, next: (line: number) => number, use: (v: unknown) => void) => () => void)(
                () => { called(); return at(); }, (l) => { called(); line = l; return (value = value * 2.5 + 1); }, called);
              stop();
            });
          } catch (e) {
            if (e !== STOP) throw e;
          } finally {
            setDiagnoseHook(undefined);
          }
        };
        for (let bits = 0; bits < 1 << BITS; bits++) {
          let i = 0;
          once(() => ((bits >> i++) & 1) === 1, () => {});
        }
        const throws = p.source.includes("try {");
        const random = rng(1);
        for (let i = 0; i < MORE_TRIES && ((throws && i < TRIES) || said.some((l) => !happened.has(l))); i++) {
          const chance = throws ? [0, 0.05, 0.2][i % 3]! : 0;
          once(() => random.bool(), () => { if (random.bool(chance)) throw STOP; });
        }
        if (said.length > 0) wrong++;
        expect(said.filter((l) => !happened.has(l)), "reported, but the effect doesn't run again").toEqual([]);
        // Which signal another variable holds isn't followed, so a write through one may go unreported
        if (/\bcur\.value|\blist\[/.test(p.source)) return;
        expect([...new Set([...happened].map(name))].sort(), "the signals whose write runs the effect again").toEqual([...new Set(said.map(name))].sort());
      },
    });
    if (process.env["FIA_FUZZ_SEED"] === undefined) expect(wrong).toBeGreaterThan(RUNS / 5);
  }, 60_000);

  test(HOIST, () => {
    let hoisted = 0;
    checkProperty(HOIST, {
      runs: RUNS, generate: loops, show,
      check: (p) => {
        const result = (source: string): readonly unknown[] => {
          const log: number[] = [];
          let runs = 0;
          let last: fia.Signal<number> | undefined;
          let failed = false;
          const { run } = load(source);
          const stop = fia.root((dispose) => {
            const ran = (): void => { if (++runs > 40) throw new Error("runs forever"); };
            try {
              last = (run as (log: number[], ran: () => void, given: () => void, own: number[]) => fia.Signal<number>)(log, ran, () => { last = undefined; }, []);
            } catch { failed = true; }
            return dispose;
          });
          stop();
          return [failed, runs, last?.peek(), log];
        };
        for (const problem of problems.get(p.name)!.filter((f) => f.code === "P302")) {
          const [fix] = problem.fixes ?? [];
          if (fix === undefined) continue;
          hoisted++;
          expect(result(applyEdits(p.source, fix.edits)), `with line ${problem.line} fixed`).toEqual(result(p.source));
        }
      },
    });
    if (process.env["FIA_FUZZ_SEED"] === undefined) expect(hoisted).toBeGreaterThan(RUNS / 5);
  }, 60_000);
});
