/**
 * Property test: W104 finds what goes stale, and nothing else.
 *
 * Random components read signals, computeds and a store while they render: in
 * arguments, through variables, helpers, destructuring and other components,
 * and to decide what is there. Each is rendered in one state and then the
 * state changes.
 * What `untrack()` and `peek()` read stays as it is on purpose. Checks:
 *
 * - nothing is missed: when the reads that are reported had given the new
 *   value from the start, the page is what a fresh render gives
 * - nothing is made up: for each read that is reported there are values for
 *   the others with which the page depends on what it gave. Each time a read
 *   runs, in a loop too, it has a value of its own, and so has each
 *   `untrack()` and `peek()`: the check doesn't know that two reads of one
 *   signal give the same. Nor does it know that a
 *   `const` it asks a second time answers the same, `if (on) { if (on) ... }`,
 *   or that a computed asks one signal twice, `count.value > 1 ? (many() ? ...`,
 *   so no program does that
 */

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import * as fia from "../mod";
import { checkProperty, render, rng, type Rng } from "../../testing/mod";
import { inspectRuntime } from "../reactivity/reactivity";
import { check, type CheckProblem } from "./analyzer";

const RUNS = 120;
const NAME = "property: W104 reports what goes stale, and nothing else";
/** Changes of state each program is tried with, */
const CHANGES = 25;
/** and values its reads are given, while one that is reported hasn't been seen to matter. */
const TRIES = 8_000;

/** The statements a program may have, and so its `Show`s. */
const SHOWS = 16;

interface State { readonly count: number; readonly open: boolean; readonly shown: readonly boolean[]; readonly name: string; readonly n: number; readonly s: string; readonly rows: readonly string[]; readonly user: string }
const stateOf = (r: Rng): State => ({
  count: r.int(4), open: r.bool(), shown: Array.from({ length: SHOWS }, () => r.bool()), name: r.pick(["Ada", "Bo", "Cy"]), n: r.int(3), s: r.pick(["s1", "s2", "s3"]),
  rows: r.pick([[], ["a"], ["b", "c"], ["a", "b", "c"]]), user: r.pick(["u1", "u2", "u3"]),
});

/** What the programs read, and what it gives in a state. */
const NUMBERS: Readonly<Record<string, (s: State) => unknown>> = {
  "count.value": (s) => s.count, "count()": (s) => s.count, "total.value": (s) => (s.count + 1) % 4, "store.n": (s) => s.n, "store.rows.length": (s) => s.rows.length,
};
const STRINGS: Readonly<Record<string, (s: State) => unknown>> = {
  "name.value": (s) => s.name, "store.s": (s) => s.s, "hello.value": (s) => `hello ${s.name}`, "store.user.name": (s) => s.user, "view.value.text": (s) => `view ${s.count}`,
};
/** Called, not `.value`: TypeScript takes a property to stay what a condition around it says. */
const FLAGS: Readonly<Record<string, (s: State) => unknown>> = { "open()": (s) => s.open, "many()": (s) => s.count > 1 };
const VALUES = { ...NUMBERS, ...STRINGS, ...FLAGS };
/** The signal a read gets its value from: `total` and `many` are made from `count`. */
const signalOf = (read: string): string => (/^(?:count|total|many)\b/.test(read) ? "count" : read);

const HEADER = [
  "const count = $(Mut(0));",
  "const open = $(Mut(false));",
  // One for each Show, that nothing else reads: in its own branch a flag can't be anything else
  `const [${Array.from({ length: SHOWS }, (_, i) => `on${i}`).join(", ")}] = [${"$(Mut(false)), ".repeat(SHOWS)}] as const;`,
  `const name = $(Mut("Ada"));`,
  `const store = $({ n: 0, s: "s1", fixed: "f", rows: [] as string[], user: { name: "u1" } }, "n", "s", "rows", "user");`,
  "const total = $(() => (count.value + 1) % 4);",
  "const hello = $(() => `hello ${name.value}`);",
  "const many = $(() => count.value > 1);",
  `const view = $(() => ({ text: \`view \${count.value}\`, fixed: "x" }));`,
];

/**
 * Writes a program twice: as it is checked, and as it runs, where each read
 * goes through `at(id, ...)`. `⟦id|read⟧` in a line is a read.
 */
class Writer {
  private readonly r: Rng;
  private readonly lines: string[] = [];
  private ids = 0;
  private names = 0;
  private left = SHOWS;
  /** Whether a `break` here leaves a loop: not in a callback. */
  private looping = false;
  /** The conditions in variables that each variable's value depends on, */
  private readonly asks = new Map<string, readonly string[]>([["on", ["on"]]]);
  /** those a condition around this place has asked, */
  private asked: readonly string[] = [];
  /** and those that decided whether to go on. */
  private readonly passed: string[] = [];
  /** The signals the conditions around this place have read in a computed, where each has one value; undefined outside one. */
  private tracked: readonly string[] | undefined;
  constructor(r: Rng) { this.r = r; }

  private put(line: string): void { this.lines.push(line); }
  private read(from: Readonly<Record<string, unknown>>): string { return `⟦${this.ids++}|${this.r.pick(Object.keys(from))}⟧`; }
  /** A literal no other place has, so that taking another branch shows. */
  private word(): string { return `"w${this.names++}"`; }
  private asksIn(code: string): readonly string[] { return (code.match(/\b(v\d+|on)\b/g) ?? []).flatMap((v) => this.asks.get(v) ?? []); }
  /** Writes what runs, or matters, only for some answers of `cond`. */
  private under<T>(cond: string, write: () => T): T {
    const { asked, tracked } = this;
    this.asked = [...asked, ...this.asksIn(cond)];
    if (tracked !== undefined) this.tracked = [...tracked, ...[...cond.matchAll(READ)].map((m) => signalOf(m[2]!))];
    const out = write();
    this.asked = asked;
    this.tracked = tracked;
    return out;
  }
  /** The variables whose answer isn't known here. */
  private open(names: readonly string[]): readonly string[] {
    return names.filter((v) => !this.asksIn(v).some((a) => this.asked.includes(a) || this.passed.includes(a)));
  }
  private num(from: Readonly<Record<string, unknown>> = NUMBERS): string { return this.r.weighted([[4, this.read(from)], [1, "count.peek()"]] as const); }
  /** Writes the function of a computed. */
  private computed(write: () => string): string {
    this.tracked = [];
    const out = write();
    this.tracked = undefined;
    return out;
  }
  /** The reads whose answer no condition around this place has settled. */
  private fresh(from: Readonly<Record<string, unknown>>): Readonly<Record<string, unknown>> {
    const { tracked } = this;
    return tracked === undefined ? from : Object.fromEntries(Object.entries(from).filter(([read]) => !tracked.includes(signalOf(read))));
  }

  private cond(all: readonly string[]): string {
    const { r } = this;
    const flags = this.open(all);
    const [asks, numbers] = [this.fresh(FLAGS), this.fresh(NUMBERS)];
    const some = Object.keys(asks).length > 0 ? 1 : 0;
    return r.weighted<() => string>([
      [4 * some, () => this.read(asks)], [3, () => `${this.num(numbers)} > ${r.int(2)}`], [2 * some, () => `!${this.read(asks)}`],
      [flags.length > 0 ? 3 : 0, () => r.pick(flags)], [1, () => "untrack(() => open.value)"],
    ])();
  }
  private str(all: readonly string[], flags: readonly string[], depth = 0): string {
    const { r } = this;
    const strings = this.open(all);
    const inner = (): string => this.str(strings, flags, depth + 1);
    if (depth > 2) return this.word();
    return r.weighted<() => string>([
      [4, () => this.read(STRINGS)], [2, () => `String(${this.num()})`], [2, () => `\`t\${${this.num()}} \${${inner()}}\``], [2, () => this.word()],
      [strings.length > 0 ? 5 : 0, () => r.pick(strings)],
      [2, () => { const cond = this.cond(flags); return `(${cond} ? ${this.under(cond, inner)} : ${this.word()})`; }], [2, () => `Label(${inner()})`], [2, () => "Status()"], [1, () => `${inner()}.toUpperCase()`],
      [1, () => `Pick({ a: ${inner()}, b: ${this.word()} })`], [1, () => `untrack(() => name.value)`], [1, () => "store.fixed"], [1, () => "view.value.fixed"],
      [1, () => "store.rows.map((row) => `<${row}>`).join()".replace("store.rows.", `⟦${this.ids++}|store.rows.⟧`)],
    ])();
  }
  private block(depth: number, strings: readonly string[], flags: readonly string[]): void {
    const s = [...strings];
    const f = [...flags];
    for (let i = this.r.int(3) + 1; i > 0 && this.left > 0; i--) this.statement(depth, s, f);
  }
  private statement(depth: number, strings: string[], flags: string[]): void {
    const { r } = this;
    this.left--;
    const body = (open: string, close: string, more: readonly string[] = []): void => {
      const { looping } = this;
      if (open.startsWith("for (")) this.looping = true;
      else if (open.includes("=>")) this.looping = false;
      this.put(open);
      this.block(depth + 1, [...strings, ...more], flags);
      this.put(close);
      this.looping = looping;
    };
    const str = (): string => this.str(strings, flags);
    const leaf = depth > 3 ? 0 : 1;
    r.weighted<() => void>([
      [5, () => this.put(`p(${str()});`)], [2, () => this.put(`p({ title: ${str()} });`)], [1, () => this.put(`p("x", { class: ["k", ${str()}] });`)],
      [1, () => this.put("p(name);")], [1, () => this.put("p(total);")],
      [2, () => this.put(`p($(() => ${this.computed(str)}));`)],
      [2, () => { const v = `v${this.names++}`; const value = str(); this.put(`const ${v} = ${value};`); this.asks.set(v, this.asksIn(value)); strings.push(v); }],
      [1, () => { const v = `v${this.names++}`; const value = this.cond(flags); this.put(`const ${v} = ${value};`); this.asks.set(v, [v, ...this.asksIn(value)]); flags.push(v); }],
      [1, () => { const v = `v${this.names++}`; this.put(`const { s: ${v} } = store;#const ${v} = ⟦${this.ids++}|store.s⟧;`); strings.push(v); }],
      [2, () => {
        const v = `v${this.names++}`;
        const first = str();
        const cond = this.under(first, () => this.cond(flags));
        const set = (): string => `{ ${v} = ${this.word()} + ${this.under(first + cond, str)}; }`;
        const then = `if (${cond}) ${set()}${r.bool() ? ` else ${set()}` : ""}`;
        const last = r.bool() ? `${v} ${r.pick(["=", "+="])} ${str()};` : "";
        for (const line of [`let ${v}: string = ${first};`, then, last]) if (line !== "") this.put(line);
        this.asks.set(v, this.asksIn(first + then + last));
        strings.push(v);
      }],
      [2, () => { const text = str(); this.put(`Row(${text}, ${this.under(text, () => this.cond(flags))});`); }],
      [leaf, () => this.put(`Box(() => { p(${str()}); });`)],
      [3 * leaf, () => { const cond = this.cond(flags); this.under(cond, () => body(`if (${cond}) {`, r.bool() ? "}" : "} else { p(" + this.word() + "); }")); }],
      [leaf, () => { const cond = this.cond(flags); this.passed.push(...this.asksIn(cond)); this.put(`if (${cond}) {`); this.block(depth + 1, strings, flags); this.put("return; }"); }],
      [this.looping ? 2 : 0, () => { const cond = this.cond(flags); this.passed.push(...this.asksIn(cond)); this.put(`if (${cond}) ${r.pick(["break", "continue"])};`); }],
      [leaf, () => { const cond = this.cond(flags); this.put(`${cond} && p(${this.under(cond, str)});`); }],
      [leaf, () => { const cond = this.cond(flags); this.put(`${cond} ? p(${this.under(cond, str)}) : p(${this.word()});`); }],
      [leaf, () => {
        const { looping } = this;
        this.looping = false;
        this.put(`switch (Number(${this.num()})) { case 0: p(${this.word()}); break; case 1: {`);
        this.block(depth + 1, strings, flags);
        this.put(`break; } default: p(${this.word()}); }`);
        this.looping = looping;
      }],
      [leaf, () => { const row = `v${this.names++}`; body(`⟦${this.ids++}|store.rows.⟧forEach((${row}) => {`, "});", [row]); }],
      [leaf, () => { const row = `v${this.names++}`; body(`for (const ${row} of ⟦${this.ids++}|store.rows⟧) {`, "}", [row]); }],
      [leaf, () => body(`for (let i = 0; i < ${this.num()}; i++) {`, "}")],
      [leaf, () => { const row = `v${this.names++}`; body(`Each(() => store.rows, (${row}) => {`, "});", [row]); }],
      [leaf, () => { const row = `v${this.names++}`; body(`Each(store.rows, (${row}) => {`, "});", [row]); }],
      [2 * leaf, () => {
        const { looping } = this;
        this.looping = false;
        this.put(`Show(on${this.left}, { then: () => {`);
        this.block(depth + 1, strings, flags);
        this.put("}, else: () => {");
        this.block(depth + 1, strings, flags);
        this.put("} });");
        this.looping = looping;
      }],
      [leaf, () => { const cond = r.pick([`on${this.left}.value`, `!on${this.left}.value`, ...this.open(flags)]); this.under(cond, () => body(`Show(() => ${cond}, () => {`, "});")); }],
      [2 * leaf, () => body("div(() => {", "});")],
    ])();
  }
  write(): string {
    this.put("function Label(text: string): string { return `label ${text}`; }");
    this.put(`function Status(): string { if (${this.cond([])}) return ${this.word()}; return ${this.read(STRINGS)}; }`);
    this.put("function Pick(of: { a: string; b: string }): string { const { a } = of; return a; }");
    this.put(`function Row(text: string, on: boolean): void { div(() => { p(text); if (on) p(${this.word()}); p(${this.str(["text"], ["on"])}); }); }`);
    this.put("function Box(slot: () => void): void { div(() => { slot(); }); }");
    this.put("export function App(): void {");
    this.put(`Row("row", open.peek());`);
    this.block(0, [], []);
    this.put("}");
    return this.lines.join("\n");
  }
}

const READ = /⟦(\d+)\|([^⟧]*)⟧/g;
const IMPORTS = ["$", "Mut", "div", "Each", "p", "Show", "untrack"];
/** The program to check, and where each read is in it: `line:column` → id. */
function checked(program: string): { readonly source: string; readonly at: ReadonlyMap<string, number> } {
  const at = new Map<string, number>();
  const lines = [`import { ${IMPORTS.join(", ")} } from "fia";`, ...HEADER, "export { count, open, name, store };"];
  for (const line of program.split("\n")) {
    const [plain, run] = line.split("#") as [string, string | undefined];
    let out = "";
    let last = 0;
    for (const m of plain.matchAll(READ)) {
      out += plain.slice(last, m.index);
      at.set(`${lines.length + 1}:${out.length + 1}`, Number(m[1]));
      out += m[2]!;
      last = m.index + m[0].length;
    }
    if (run !== undefined) at.set(`${lines.length + 1}:${plain.indexOf("{ ") + 3}`, Number(/⟦(\d+)/.exec(run)![1]));
    lines.push(out + plain.slice(last));
  }
  return { source: `${lines.join("\n")}\n`, at };
}

interface App {
  readonly App: () => void;
  /** Go to a state; lists change in place. */
  readonly go: (s: State) => void;
  /** The state each read that nothing tracks gives the value of, when it isn't the present one. */
  given: (id: number, time: number) => State | undefined;
  /** What `untrack()` and `peek()` read, by the place and how often it ran before: whatever it was, it stays. */
  once: (place: number, time: number) => State;
  /** The reads that ran with nothing to track them. */
  readonly ran: Set<number>;
  /** How often each of them did, in this render. */
  readonly times: Map<number, number>;
}
function run(program: string): App {
  const source = program.split("\n").map((line) => (line.split("#")[1] ?? line).replace(READ, (_, id: string, read: string) => (read.endsWith(".") ? `at(${id}, () => ${read.slice(0, -1)}).` : `at(${id}, () => ${read})`)))
    .join("\n").replace(/untrack\(\(\) => (open|name)\.value\)|\b(open|count)\.peek\(\)/g, (_, a: string | undefined, b: string | undefined, place: number) => `app.peeked(${place}).${a ?? b}`)
    // Two branches may render the same, <div></div>: which one ran has to show
    .replace(/\b(p|div)\(/g, (_, tag: string, place: number) => `made(${place}, ${tag})(`).replace(/^export /gm, "");
  const js = new Bun.Transpiler({ loader: "ts" }).transformSync(`${HEADER.join("\n")}\n${source}`);
  const app: Omit<App, "App" | "go"> & { readonly peeked: (place: number) => State } = {
    peeked: (place) => {
      const key = -1 - place; // the reads have the others
      const time = app.times.get(key) ?? 0;
      app.times.set(key, time + 1);
      return app.once(place, time);
    },
    given: () => undefined, once: () => stateOf(rng(1)), ran: new Set(), times: new Map() };
  const reads = new Map([...program.matchAll(READ)].map((m) => [Number(m[1]), m[2]!]));
  const at = (id: number, read: () => unknown): unknown => {
    const now = read();
    if (inspectRuntime().tracking) return now;
    app.ran.add(id);
    const time = app.times.get(id) ?? 0;
    app.times.set(id, time + 1);
    const state = app.given(id, time);
    if (state === undefined) return now;
    const what = reads.get(id)!;
    return what.startsWith("store.rows") && what !== "store.rows.length" ? state.rows : VALUES[what]!(state);
  };
  const from = (place: number, tag: (...args: unknown[]) => Element) => (...args: unknown[]): Element => {
    const el = tag(...args);
    el.setAttribute("data-from", String(place));
    return el;
  };
  const made = new Function("fia", "at", "app", "made", `const { ${IMPORTS.join(", ")} } = fia;\n${js}\nreturn { App, go: (s) => fia.batch(() => { count.value = s.count; open.value = s.open; [${Array.from({ length: SHOWS }, (_, i) => `on${i}`).join(", ")}].forEach((on, i) => { on.value = s.shown[i]; }); name.value = s.name; store.n = s.n; store.s = s.s; store.user = { name: s.user }; store.rows.splice(0, store.rows.length, ...s.rows); }) };`)(fia, at, app, from) as Pick<App, "App" | "go">;
  return Object.assign(app, made);
}

describe("reads that go stale (property)", () => {
  let dir = "";
  const ready = new Map<string, { readonly reads: ReadonlySet<number>; readonly problems: readonly CheckProblem[] }>();
  const generate = (r: Rng): string => new Writer(r).write();

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), "fia-stale-"));
    const programs: string[] = [];
    checkProperty(NAME, { runs: RUNS, generate, check: (p) => { programs.push(p); } });
    writeFileSync(join(dir, "tsconfig.json"), JSON.stringify({
      compilerOptions: { strict: true, target: "ES2024", module: "ESNext", moduleResolution: "bundler", lib: ["ES2024", "DOM"], types: [], noEmit: true, skipLibCheck: true, allowImportingTsExtensions: true, paths: { fia: [resolve(import.meta.dir, "../mod.ts")] } },
      include: ["*.ts"],
    }));
    const files = programs.map((p, i) => ({ ...checked(p), program: p, file: join(dir, `p${i}.ts`) }));
    for (const f of files) writeFileSync(f.file, f.source);
    const api = new API({ cwd: dir });
    try {
      const problems = (await check({ api, SyntaxKind, project: "tsconfig.json" })).filter((p) => p.code === "W104");
      for (const { file, at, program } of files) {
        const own = problems.filter((p) => p.file === file);
        // A problem is at the read, or at the call that leads to it, and then says which reads those are
        const reads = own.map((p) => [p, ...(p.related ?? [])].flatMap((r) => at.get(`${r.line}:${r.column}`) ?? []));
        const lost = own.filter((_, i) => reads[i]!.length === 0);
        if (lost.length > 0) throw new Error(`no read at ${lost.map((p) => `${p.line}:${p.column} ${p.message}`).join("\n")}\nin\n${await Bun.file(file).text()}`);
        ready.set(program, { reads: new Set(reads.flat()), problems: own });
      }
    } finally {
      await api.close();
    }
  }, 120_000);
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  test(NAME, () => {
    checkProperty(NAME, {
      runs: RUNS,
      generate,
      show: (p) => checked(p).source,
      check: (program) => {
        const { reads, problems } = ready.get(program)!;
        const app = run(program);
        const r = rng(program.length);
        /** A state for each number. */
        const eachIts = () => {
          const states = new Map<number, State>();
          return (n: number): State => {
            const state = states.get(n) ?? stateOf(r);
            states.set(n, state);
            return state;
          };
        };
        /** The page after `change`, when it was rendered with these reads. */
        const html = (given: App["given"], change?: State): string => {
          app.given = given;
          app.times.clear();
          const ui = render(() => app.App());
          app.given = () => undefined;
          if (change !== undefined) app.go(change);
          // A Show with nothing in it leaves its markers, which no one sees
          const out = ui.html().replace(/<!--.*?-->/g, "");
          ui.dispose();
          return out;
        };
        for (let i = 0; i < CHANGES; i++) {
          const from = stateOf(r);
          const to = stateOf(r);
          app.once = eachIts();
          app.go(from);
          const now = html((id) => (reads.has(id) ? to : undefined), to);
          const again = html(() => undefined);
          if (now !== again) throw new Error(`Something is stale that isn't reported. From ${JSON.stringify(from)} to ${JSON.stringify(to)}:\n${now}\nbut rendered again it is\n${again}\nReported: ${problems.map((p) => `${p.line}:${p.column}`).join(", ")}`);
        }
        // Each read gives the value of a state of its own each time, so no two conditions depend on each other
        const unseen = new Set(reads);
        for (let i = 0; i < TRIES && unseen.size > 0; i++) {
          const states = new Map<number, (time: number) => State>();
          const given = (id: number, time: number): State => {
            const each = states.get(id) ?? eachIts();
            states.set(id, each);
            return each(time);
          };
          const kept = new Map<number, (time: number) => State>();
          app.once = (place, time) => {
            const each = kept.get(place) ?? eachIts();
            kept.set(place, each);
            return each(time);
          };
          app.go(stateOf(r));
          const as = html(given);
          for (const id of unseen) {
            const before = states.get(id);
            if (before === undefined) continue; // it didn't run
            states.set(id, eachIts());
            if (html(given) !== as) unseen.delete(id);
            states.set(id, before);
          }
        }
        const { at } = checked(program);
        expect([...at].filter(([, id]) => unseen.has(id) && app.ran.has(id)).map(([place]) => `${place} is reported, but nothing it gives goes stale`)).toEqual([]);
      },
    });
  }, 120_000);
});
