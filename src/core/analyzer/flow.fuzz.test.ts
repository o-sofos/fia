/**
 * Property tests: what W106 and P302 say about an effect is what happens.
 *
 * - W106: random effects read and write signals and a store in branches, loops,
 *   `switch` and `try`, with early exits, variables that shadow others,
 *   functions they call and callbacks, also of a function that is in its own
 *   callback. Each runs with every outcome of its
 *   conditions, and the writes the check reports are writes that make an
 *   effect run again. A signal or key it says nothing about has none, unless
 *   it is reached through a variable that changes, which the check doesn't follow.
 *   An effect in a callback doesn't use what the callback is given: each effect
 *   is checked by itself, where nothing says what that is.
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
import { setDevHook, type DevSubscriber } from "../reactivity/reactivity";
import { checkProperty, rng, type Rng } from "../../testing/mod";
import { applyEdits, check, type CheckProblem } from "./analyzer";

const RUNS = 50;
const ORDER = "property: W106 reports the writes that run an effect again, and no others";
const HOIST = "property: reading a signal before a loop, as P302 says, changes nothing";
const NAMES = ["a", "b", "c"] as const;
/** Conditions are answered from every sequence of this many bits, then `false`. */
const BITS = 8;
/** Then at random, with calls that throw, this many times, */
const TRIES = 500;
/** and up to this many while a reported write hasn't happened: some take many turns to get to, and a throw at one step of them. */
const MORE_TRIES = 200_000;
class Stop extends Error {}
const STOP = new Stop();

interface Program { readonly name: string; readonly source: string }

/** What effects call: `next(0)` is written by the line that called. */
const HELPERS = [
  "const setA = () => { a.value = next(0); wrote(); };",
  "function stepB() { b.value += next(0); wrote(); }",
  "const deep = () => { stepB(); };",
  "const set = (to: WritableSignal<number>, stop = false) => { if (stop) return; to.value = next(0); wrote(); };",
  "const swap = ({ from, to }: { from: WritableSignal<number>; to: WritableSignal<number> }) => { to.value = from.value + next(0); wrote(); };",
  "const readC = () => c.value;",
  "const maybeC = () => { if (at()) return 0; return c.value; };",
  "const setN = (to: { n: number }) => { to.n = next(0); wrote(); };",
  "const cell = () => { const own = $(Mut(0)); return { own, get: () => own.value, set() { own.value = next(0); wrote(); } }; };",
  "const box = cell();",
  "const { own: d, set: setD } = cell();",
  "const cells = [1, 2].map(() => cell());",
  "const twice = (body: () => void) => { body(); if (at()) body(); };",
  "const pass = (body: () => void) => { twice(() => { body(); }); };",
  // Its signal is another one each time, also in its own callback
  "const lend = (line: number, body: (own: WritableSignal<number>, mark: () => void) => void) => { const own = $(Mut(0)); body(own, () => { own.value = next(0); wrote(); }); from(line); own.value = next(0); wrote(); use(own.value); };",
] as const;
/** The same, as an effect calls them, with what each writes. */
const CALLS: readonly (readonly [line: string, writes: string])[] = [
  ["setA();", "a"], ["stepB();", "b"], ["deep();", "b"], ["use(readC());", ""], ["use(maybeC());", ""], ["use(untrack(readC));", ""], ["setN(s);", "n"],
  ["use(cells[0]!.get());", ""], ["use(cells[1]!.get());", ""], ["cells[0]!.set();", "first"], ["cells[1]!.set();", "second"],
  ["use(box.get());", ""], ["box.set();", "box"], ["use(box.own.value);", ""], ["use(d.value);", ""], ["setD();", "d"], ["twice(setA);", "a"], ["[1, 2].forEach(stepB);", "b"], ["batch(setD);", "d"],
];
/** What an effect does with a store. A list keeps many items, all different. */
const STORE: typeof CALLS = [
  ["use(s.n);", ""], ["use(s.m);", ""], ["s.n = next(@);", "n"], ["s.m += next(@);", "m"], ["{ const { n } = s; use(n); }", ""], ["use({ ...s });", ""],
  ["use(s.rows.length);", ""], ["use(s.rows[0]);", ""], ["use(s.rows.map((x) => x + 1));", ""], ["for (const x of s.rows) use(x);", ""], ["use(s.rows);", ""], ["use([...s.rows]);", ""],
  ["s.rows.push(next(@));", "rows"], ["s.rows.shift();", "rows"], ["s.rows.pop();", "rows"], ["s.rows.reverse();", "rows"], ["s.rows[0] = next(@);", "rows"], ["s.rows[s.rows.length] = next(@);", "rows"], ["s.rows = many(@);", "rows"],
];

/** A random effect, a statement on each line; `next(line)` is a new value, and says which line writes it. */
class EffectWriter {
  private readonly r: Rng;
  private readonly lines: string[] = [];
  private left = 14;
  /** Whether it goes through variables that change. */
  private readonly loose: boolean;
  /** The lines of the lend() calls around this place: each names what it lends by its line. */
  private lent: readonly number[] = [];
  constructor(r: Rng) { this.r = r; this.loose = r.bool(0.3); }

  private put(line: string): void { this.lines.push(line.replaceAll("@", String(this.lines.length + 1))); }
  /** A line that writes `what`. */
  private writes(line: string, what: string): void { this.put(`from(@); ${line} wrote(); // ${what}`); }
  private block(depth: number, loop: boolean): void {
    for (let i = this.r.int(3) + 1; i > 0 && this.left > 0; i--) this.statement(depth, loop);
  }
  private statement(depth: number, loop: boolean): void {
    this.left--;
    const n = this.r.pick(NAMES);
    const m = this.r.pick(NAMES);
    const kind = this.r.weighted([
      [4, "read"], [3, "write"], [1, "step"], [1, "copy"], [1, "maybe"], [1, "later"], [3, "call"], [1, "given"], [4, "store"], [this.lent.length > 0 ? 5 : 0, "lent"], ...(this.loose ? [[3, "through"]] as const : []),
      ...(depth < 3 ? [[4, "if"], [1, "shadow"], [2, "loop"], [1, "switch"], [1, "try"], [3, "callback"]] as const : []),
      ...(depth > 0 ? [[1, "return"], ...(loop ? [[1, "break"], [1, "continue"]] as const : [])] as const : []),
    ] as const);
    switch (kind) {
      case "read": return this.put(`use(${n}.value);`);
      case "write": return this.writes(`${n}.value = next(@);`, n);
      case "step": return this.writes(`${n}.value += next(@);`, n);
      case "copy": return this.writes(`${n}.value = ${m}.value + next(@);`, n);
      case "maybe": return this.put(this.r.bool() ? `use(at() ? ${n}.value : 0);` : `use(at() && ${n}.value);`);
      case "call": case "store": {
        const [line, what] = this.r.pick(kind === "call" ? CALLS : STORE);
        return what === "" ? this.put(line) : this.writes(line, what);
      }
      case "lent": {
        const by = this.r.pick(this.lent);
        const line = this.r.pick([`use(x${by}.value);`, `x${by}.value = next(@);`, `m${by}();`, `set(x${by});`]);
        return line.startsWith("use") ? this.put(line) : this.writes(line, `x${by}`);
      }
      case "given": return this.writes(this.r.pick([`set(${n});`, `set(${n}, true);`, `set(${n}, at());`, `swap({ from: ${m}, to: ${n} });`, `{ const same = ${n}; same.value = next(@); }`]), n);
      // cur is one of the signals, and k picks one of a list of others
      case "through": {
        const line = this.r.pick([`cur = ${n};`, "k++;", "use(cur.value);", "cur.value = next(@);", "use(list[k % 2]!.value);", "list[k % 2]!.value = next(@);", "set(cur);", "{ const was = cur; use(was.value); }"]);
        return /next|set/.test(line) ? this.writes(line, "?") : this.put(line);
      }
      case "later": return this.put(this.r.pick([`use(() => ${n}.value);`, "use(setA);"]));
      case "if":
        this.put("if (at()) {");
        this.block(depth + 1, loop);
        if (this.r.bool()) { this.put("} else {"); this.block(depth + 1, loop); }
        return this.put("}");
      case "callback": {
        this.put(this.r.pick(["[1, 2].forEach(() => {", "batch(() => {", "untrack(() => {", "$e(() => {", "twice(() => {", "pass(() => {", "lend(@, (x@, m@) => {", "lend(@, (x@, m@) => {", "use(tryCatch(() => {"]));
        const { lent } = this;
        if (this.lines.at(-1)!.startsWith("lend(")) this.lent = [...lent, this.lines.length];
        if (this.lines.at(-1)!.startsWith("$e(")) this.lent = [];
        this.block(depth + 1, false);
        this.lent = lent;
        return this.put(this.lines[this.opened()]!.startsWith("use(") ? "}));" : "});");
      }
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
  /** The line that opened the block that is written now. */
  private opened(): number {
    let depth = 0;
    for (let i = this.lines.length - 1; i > 0; i--) {
      const line = this.lines[i]!;
      if (/^}/.test(line)) depth++;
      if (/{$/.test(line) && depth-- === 0) return i;
    }
    return 0;
  }
  write(): string {
    this.put(`import { $, $e, Mut, batch, tryCatch, untrack, type WritableSignal } from "fia";`);
    this.put("export function run(at: () => boolean, next: (line: number) => number, use: (value: unknown) => void, wrote: () => void, from: (line: number) => void) {");
    for (const n of NAMES) this.put(`const ${n} = $(Mut(0));`);
    this.put("const list = [$(Mut(0)), $(Mut(0))];");
    this.put("const many = (line: number) => { const first = next(line); return Array.from({ length: 40 }, (_, i) => first + i / 100); };");
    this.put(`const s = $({ n: 0, m: 0, rows: many(0) }, "n", "m", "rows");`);
    for (const h of HELPERS) this.put(h);
    this.put("void [list, setA, stepB, deep, set, swap, readC, maybeC, setN, cells, box, d, setD, twice, pass, lend, s, batch, tryCatch, untrack];");
    this.put("return $e(() => {");
    this.put("let cur = $(Mut(0));");
    this.put("let k = 0;");
    this.block(0, false);
    while (this.left > 0) this.statement(0, false);
    this.put("void [cur, k];");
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
function load(source: string, $e: typeof fia.$e = fia.$e): Exports {
  const js = new Bun.Transpiler({ loader: "ts" }).transformSync(source.replace(/^import .*$/m, "").replace(/^export /gm, ""));
  return new Function("fia", "$e", `const { $, Mut, batch, tryCatch, untrack } = fia;\n${js}\nreturn { run };`)(fia, $e) as Exports;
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
        const lines = p.source.split("\n");
        // (lend() writes what it lends, once its callback has run)
        const name = (line: number): string => / \/\/ (\S+)$/.exec(lines[line - 1]!)?.[1] ?? /^lend\(\d+, \((x\d+)/.exec(lines[line - 1]!)?.[1] ?? "none";
        const said = problems.get(p.name)!.filter((f) => f.code === "W106").map((f) => f.line);
        /** The effects that run now: one another runs as well is no news. */
        const effects: DevSubscriber[] = [];
        let made: DevSubscriber | undefined;
        /** Whether the run that is looked at has ended: one that threw isn't disposed, and would run again. */
        let over = false;
        const { run } = load(p.source, (fn) => fia.$e(() => {
          if (over) return;
          effects.push(made!);
          try { return fn(); } finally { effects.pop(); }
        }));
        const happened = new Set<number>();
        const once = (at: () => boolean, called: (by: number) => void): void => {
          let line = 0;
          let value = 0; // another each time: writing an equal value notifies no one
          // What each effect has read so far, as it was when the line began or last wrote
          let before = new Map<DevSubscriber, readonly number[]>();
          const now = (): typeof before => new Map(effects.map((e) => [e, e.deps.map((d) => d.version)]));
          const from = (l: number): void => { line = l; before = now(); };
          const wrote = (): void => {
            const after = now();
            if (effects.some((e) => e.depVersions.some((v, j) => after.get(e)![j]! > (before.get(e)?.[j] ?? v)))) happened.add(line);
            before = after;
          };
          const hook = setDevHook((event, node) => { if (event === "effect") made = node; });
          try {
            // Disposed before the batch ends, so it runs once
            over = false;
            fia.batch(() => {
              let stop: (() => void) | undefined;
              try {
                stop = (run as (at: () => boolean, next: (line: number) => number, use: (v: unknown) => void, wrote: () => void, from: (line: number) => void) => () => void)(
                  () => { called(0); return at(); }, () => { called(1); return (value += 1 + Math.random()); }, () => called(2), () => { wrote(); called(3); }, (l) => { from(l); called(4); });
              } finally { over = true; }
              stop();
            });
          } catch (e) {
            if (e !== STOP) throw e;
          } finally {
            setDevHook(hook);
          }
        };
        for (let bits = 0; bits < 1 << BITS; bits++) {
          let i = 0;
          once(() => ((bits >> i++) & 1) === 1, () => {});
        }
        const throws = /\btry {|tryCatch\(\(/.test(p.source);
        const random = rng(1);
        let steps = 1;
        for (let i = 0; i < MORE_TRIES && ((throws && i < TRIES) || said.some((l) => !happened.has(l))); i++) {
          // At a step or two of the longest way so far
          const at = throws ? Array.from({ length: i % 3 }, () => random.int(steps + 1)) : [];
          // or often, in one of the functions it is given
          const often = throws && i % 4 === 3 ? random.int(5) : -1;
          let step = 0;
          once(() => random.bool(), (by) => { if (at.includes(step++) || (by === often && random.bool())) throw STOP; });
          steps = Math.max(step, steps);
        }
        if (said.length > 0) wrong++;
        expect(said.filter((l) => !happened.has(l)), "reported, but the effect doesn't run again").toEqual([]);
        // Which signal another variable holds isn't followed, so a write through one may go unreported
        if (/\/\/ \?|\bwas\b|\bcur\.value|\blist\[/.test(p.source)) return;
        expect([...new Set([...happened].map(name))].sort(), "the signals whose write runs the effect again").toEqual([...new Set(said.map(name))].sort());
      },
    });
    if (process.env["FIA_FUZZ_SEED"] === undefined) expect(wrong).toBeGreaterThan(RUNS / 5);
  }, 120_000);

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
  }, 120_000);
});
