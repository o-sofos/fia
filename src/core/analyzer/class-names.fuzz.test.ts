/**
 * Property test: where W123 says `classList.contains()` is always false, or
 * always true, it is.
 *
 * Random components change the classes of two elements while they render, in
 * branches, loops, helpers, effects, `Show`, timers, `onMount` and handlers
 * (some of which wait), by a reference, by one kept in a variable and by
 * `query()`, and ask for classes everywhere. Each runs many times, with random
 * outcomes of its conditions and random clicks: a reported test always gives
 * the answer W123 says. The other way around holds for what renders in a
 * straight line, until a signal is written: a test there that always gives the
 * same answer is reported. What a component does
 * besides is only what the analyzer can follow (`Math.random()`, a `Map`): after
 * a call to code it doesn't see, it says nothing.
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

/** Each is checked as a project of its own and run many times, so a deep run (`FIA_FUZZ_SCALE`) multiplies fewer. */
const RUNS = Number(process.env["FIA_FUZZ_SCALE"] ?? 1) > 10 ? 12 : 60;
const TRIES = 30;
/** More, before a class is taken never to be there: it may need a rare turn of conditions. */
const MORE_TRIES = 500;
/** How many one compiler process checks: it keeps every project it opened, and gets slower with each. */
const BATCH = 50;
const NAME = "property: a class W123 says is never there, or always, is";
const CLASSES = ["a", "b", "c", "d"] as const;
/** Reads that write a signal: each runs a getter. */
const GETTERS = ["void box.flip;", 'void box["flip"];', "{ const { flip } = box; void flip; }", "void { ...box };", "void Object.values(box);", "void thing.turn;", "void typed.through;", "void outer.box.flip;"] as const;

interface Program { readonly name: string; readonly source: string; /** The lines that ask in a straight line of rendering. */ readonly plain: readonly number[] }

/** A random component, a statement on each line. */
class Writer {
  private readonly r: Rng;
  private readonly lines: string[] = [];
  private readonly plain: number[] = [];
  private left = 16;
  /** Whether what is written runs again when `shown` changes: writing it there could go on forever. */
  private follows = false;
  constructor(r: Rng) { this.r = r; }

  private put(line: string): void { this.lines.push(line.replaceAll("@", String(this.lines.length + 1))); }
  private block(depth: number, els: readonly string[], straight = false): void {
    for (let i = this.r.int(3) + 1; i > 0 && this.left > 0; i--) this.statement(depth, els, straight);
  }
  private statement(depth: number, els: readonly string[], straight: boolean): void {
    this.left--;
    const el = this.r.pick(els);
    const name = this.r.pick(CLASSES);
    const other = this.r.pick(CLASSES);
    const kind = this.r.weighted([
      [6, "ask"], [5, "change"], ...(this.follows ? [] : [[1, "write"], [1, "again"], [1, "getter"]] as const), [1, "plain"], [1, "helper"], [1, "found"], [1, "kept"],
      ...(depth < 3 ? [[2, "if"], [1, "loop"], [1, "effect"], [1, "show"], [1, "timer"], [3, "handler"], [1, "inner"], [1, "callback"]] as const : []),
    ] as const);
    const open = (line: string, close: string, inner = els, follows = this.follows): void => {
      const before = this.follows;
      this.put(line);
      this.follows = follows;
      this.block(depth + 1, inner);
      this.follows = before;
      this.put(close);
    };
    switch (kind) {
      case "ask":
        if (straight) this.plain.push(this.lines.length + 1);
        return this.put(`look.set(@, ${el}.classList.contains("${name}"));`);
      case "change": return this.put(this.r.pick([
        `${el}.classList.add("${name}");`, `${el}.classList.add("${name}", "${other}");`, `${el}.classList.remove("${name}");`, `${el}.classList.toggle("${name}");`, `${el}.classList.toggle("${name}", Math.random() === 0);`,
        `${el}.classList.replace("${name}", "${other}");`, `${el}.className = "${name} ${other}";`, `${el}.setAttribute("class", "${name}");`, `${el}.removeAttribute("class");`,
      ]));
      case "write": return this.put(this.r.pick(["shown.value = true;", "shown.value = false;", "shown.value = !shown.value;"]));
      case "again":
        // An effect, or what a `Show` holds, gives a class that is then replaced: writing the signal brings it back at once
        this.put(this.r.pick([`$e(() => { if (shown.value) ${el}.classList.add("${name}"); });`, `Show(shown, () => { ${el}.className = "${name}"; });`]));
        this.put(this.r.pick([`${el}.className = "${other}";`, `${el}.classList.remove("${name}");`]));
        if (this.r.bool(0.7)) this.put(this.r.pick(["shown.value = true;", "shown.value = !shown.value;", ...GETTERS]));
        return this.put(`look.set(@, ${el}.classList.contains("${name}"));`);
      case "getter": return this.put(this.r.pick(GETTERS));
      // These getters only read
      case "plain": return this.put(this.r.pick(["void thing.calm;", "void thing.size;", "{ const { calm } = thing; void calm; }"]));
      case "helper": return this.put(this.r.pick([`mark(${el});`, `clear(${el});`, `unmark(${el}, "${name}");`, `ask(${el});`]));
      case "found": return this.put(this.r.pick(['found("main");', 'found("#two");', `{ const q = query("main"); if (q.ok) q.value.classList.add("${name}"); }`, `{ const q = query("#two"); if (q.ok) q.value.className = "${name}"; }`]));
      case "kept": return this.put(this.r.pick([`kept = ${el};`, `kept?.classList.add("${name}");`, `kept?.classList.remove("${name}");`]));
      case "if":
        this.put("if (Math.random() === 0) {");
        this.block(depth + 1, els);
        if (this.r.bool()) { this.put("} else {"); this.block(depth + 1, els); }
        return this.put("}");
      case "loop": return open(this.r.pick(["for (const _ of [1, 2]) {", "for (let i = 0; i < 2; i++) {", "while (Math.random() === 0) {"]), "}");
      case "callback": return open(this.r.pick(["[1, 2].forEach(() => {", "twice(() => {", "batch(() => {", "untrack(() => {"]), "});");
      case "effect": return open(this.r.pick(["$e(() => { shown.value;", "$e(() => { if (!shown.value) return;"]), "});", els, true);
      case "show": return open("Show(shown, () => {", "});", els, true);
      case "timer": return open(this.r.pick(["setTimeout(() => {", "queueMicrotask(() => {", "onMount(() => {"]), "});", els, false);
      case "handler": return open(this.r.pick(['button("Go", () => {', 'button("Go", async () => {', 'button("Go", { onclick: (e) => {']), "", els, false);
      case "inner": return open("div((el@) => {", "});", [...els, `el${this.lines.length + 1}`]);
    }
  }
  write(name: string): Program {
    const start = this.r.pick(['class: "a"', 'class: "a b"', 'class: ["a", Math.random() === 0 && "c"]', "class: { a: true, b: false }", "title: \"t\""]);
    this.put('import { $, $e, Mut, Show, batch, button, div, main, query, untrack } from "fia";');
    this.put("export function App(look: Map<number, boolean>) {");
    this.put("const shown = $(Mut(false));");
    this.put("let kept: HTMLElement | undefined;");
    this.put('const mark = (to: HTMLElement): void => { to.classList.add("d"); };');
    this.put("const clear = (to: HTMLElement): void => { to.className = \"\"; };");
    this.put("const unmark = (to: HTMLElement, name: string): void => { to.classList.remove(name); };");
    this.put('const ask = (to: HTMLElement): void => { look.set(@, to.classList.contains("d")); };');
    this.put('const found = (what: "main" | "#two"): void => { const q = query(what); if (q.ok) q.value.classList.add("c"); };');
    this.put("const twice = (body: () => void): void => { body(); body(); };");
    this.put("const box = { get flip() { shown.value = !shown.value; return 1; }, get through() { return this.flip; } };");
    this.put("class Thing { width = 1; get turn() { shown.value = true; return 1; } get calm() { return shown.value; } get size() { return this.width * 2; } }");
    this.put("const thing = new Thing(); const typed: { readonly through: number } = box; const outer = { box };");
    this.put("void [kept, mark, clear, unmark, ask, found, twice, batch, untrack, thing, typed, outer];");
    this.put(`return main({ ${start} }, (one, onMount) => {`);
    this.put("void onMount;");
    this.put('button("Show", () => { shown.value = !shown.value; });');
    this.block(0, ["one"], true);
    this.put('div({ id: "two", class: "b" }, (two) => {');
    while (this.left > 0) this.statement(0, ["one", "two"], true);
    this.put("});");
    this.put("});");
    this.put("}");
    // What a button's handler closes with depends on how it began, and one that is async waits
    const begun: string[] = [];
    const lines = this.lines.map((line) => {
      if (line === "" ) return begun.pop() === "props" ? "} });" : "});";
      if (/^button\("Go"/.test(line)) begun.push(line.includes("onclick") ? "props" : "plain");
      return line;
    });
    return { name, source: lines.join("\n").replaceAll("async () => {", "async () => { await null;"), plain: this.plain };
  }
}

type App = (look: { set(line: number, has: boolean): void }) => HTMLElement;
type Later = (run: () => void) => void;

/** The lines on which a class was there, and those on which it wasn't. */
interface Seen { readonly there: Set<number>; readonly gone: Set<number> }
/** The lines reported, by the answer they are said to give. */
interface Said { readonly never: readonly number[]; readonly always: readonly number[] }

/** Add what each line found, in many runs. Stops when `done` says so. */
async function watch(source: string, { there, gone }: Seen, from: number, tries: number, done = (): boolean => false): Promise<void> {
  const js = new Bun.Transpiler({ loader: "ts" }).transformSync(source.replace(/^import .*$/m, "").replace(/^export /m, ""));
  const app = new Function("fia", "Math", "setTimeout", "queueMicrotask", `const { $, $e, Mut, Show, batch, button, div, main, query, untrack } = fia;\n${js}\nreturn App;`) as (lib: typeof fia, math: { random(): number }, setTimeout: Later, queueMicrotask: Later) => App;
  for (let i = from; i < from + tries && !done(); i++) {
    const random = rng(i + 1);
    let budget = 400; // of true conditions: a `while` ends
    const timers: (() => void)[] = [];
    const host = document.createElement("section");
    document.body.append(host);
    const later: Later = (run) => { timers.push(run); };
    const make = app(fia, { random: () => (random.bool(0.5) && budget-- > 0 ? 0 : 1) }, later, later);
    const stop = fia.mount(() => make({ set: (line, has) => { (has ? there : gone).add(line); } }), host);
    for (let step = 0; step < 14; step++) {
      const buttons = [...host.querySelectorAll("button")];
      if (timers.length > 0 && random.bool(0.3)) timers.splice(random.int(timers.length), 1)[0]!();
      else random.pick(buttons).click();
      if (random.bool()) await Promise.resolve();
    }
    await Promise.resolve();
    stop();
    document.body.replaceChildren(); // (with what handlers rendered: it goes to the end of the page)
  }
}

/** The lines of plain rendering that always give the same answer, and aren't reported. */
function missed(p: Program, { there, gone }: Seen, { never, always }: Said): number[] {
  // What a loop, or code Fia runs again or later, changes is left open from there on; so it is after a signal is written, which may run any of it; and a lookup, or a variable, may be any element
  const open = p.source.split("\n").findIndex((line, i) => i > 14 && /^(?:for|while|\[1, 2\]|twice|\$e|Show|onMount|setTimeout|queueMicrotask|kept|found|shown|void box|void \{|void Object|void thing\.turn|void typed|void outer)\b|^\$e|^\[1|^void \{|^\{ const (?:q|\{ flip)/.test(line)) + 1;
  return p.plain.filter((l) => (open === 0 || l < open) && ((gone.has(l) && !there.has(l) && !never.includes(l)) || (there.has(l) && !gone.has(l) && !always.includes(l))));
}

describe("classes asked for", () => {
  let dir = "";
  const said = new Map<string, Said>();
  const seen = new Map<string, Seen>();
  const generate = (r: Rng): Program => new Writer(r).write(`p${r.seed}`);

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), "fia-classes-"));
    const programs: Program[] = [];
    checkProperty(NAME, { runs: RUNS, generate, check: (p) => { programs.push(p); } });
    // Each is a project of its own: what one gives a class, another's elements could have
    const checked = async (api: API, p: Program): Promise<void> => {
      if (said.has(p.name)) return;
      said.set(p.name, { never: [], always: [] });
      const config = join(dir, `${p.name}.json`);
      writeFileSync(join(dir, `${p.name}.ts`), p.source);
      writeFileSync(config, JSON.stringify({
        compilerOptions: { strict: true, target: "ES2024", module: "ESNext", moduleResolution: "bundler", lib: ["ES2024", "DOM"], types: [], noEmit: true, skipLibCheck: true, allowImportingTsExtensions: true, paths: { fia: [resolve(import.meta.dir, "../mod.ts")] } },
        files: [`${p.name}.ts`],
      }));
      const found = (await check({ api, SyntaxKind, project: `${p.name}.json` })).filter((f) => f.code === "W123");
      const lines = (answer: string): number[] => found.filter((f) => f.message.includes(answer)).map((f) => f.line);
      said.set(p.name, { never: lines("is always false"), always: lines("is always true") });
    };
    for (let at = 0; at < programs.length; at += BATCH) {
      const api = new API({ cwd: dir });
      try {
        const next = programs.slice(at, at + BATCH).values();
        await Promise.all(Array.from({ length: 6 }, async () => { for (const p of next) await checked(api, p); }));
      } finally {
        await api.close();
      }
    }
    for (const p of programs) {
      if (seen.has(p.name)) continue;
      const it: Seen = { there: new Set(), gone: new Set() };
      seen.set(p.name, it);
      await watch(p.source, it, 0, TRIES);
      await watch(p.source, it, TRIES, MORE_TRIES, () => missed(p, it, said.get(p.name)!).length === 0);
    }
  }, 240_000);
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  test(NAME, () => {
    const reported = { never: 0, always: 0 };
    checkProperty(NAME, {
      runs: RUNS, generate,
      show: (p) => `${p.source.split("\n").map((l, i) => `${i + 1}\t${l}`).join("\n")}\n\nW123: ${JSON.stringify(said.get(p.name))}; there: ${[...seen.get(p.name)!.there].join(", ")}; not there: ${[...seen.get(p.name)!.gone].join(", ")}`,
      check: (p) => {
        const it = seen.get(p.name)!;
        const lines = said.get(p.name)!;
        reported.never += lines.never.length;
        reported.always += lines.always.length;
        expect(lines.never.filter((l) => it.there.has(l)), "reported as never there, but it was").toEqual([]);
        expect(lines.always.filter((l) => it.gone.has(l)), "reported as always there, but it wasn't").toEqual([]);
        expect(missed(p, it, lines), "always the same, and not reported").toEqual([]);
      },
    });
    if (process.env["FIA_FUZZ_SEED"] === undefined && process.env["FIA_FUZZ_RUNS"] === undefined) for (const count of Object.values(reported)) expect(count).toBeGreaterThan(RUNS / 6);
  }, 120_000);
});
