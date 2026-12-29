/**
 * Property test: W101 finds the effects that nothing owns, W103 the elements
 * that have no parent, and neither anything else.
 *
 * Random programs create effects and elements at the top level, in a
 * component, in helpers and in callbacks: of timers, promises, events,
 * `onMount`, computeds, `batch()`, `Show`, `Catch` and the like, some of them async,
 * before and after an `await`. Each program runs with its conditions in many
 * combinations, on the real library, whose own check says what has no owner or
 * no parent. The line to change is the first one of the code that lacks it
 * that led there. A line is reported when some run of it creates such an
 * effect or element, and only then.
 */

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import * as fia from "../mod";
import { setDiagnoseHook } from "../errors";
import { getOwner, runWithOwner } from "../reactivity/reactivity";
import { checkProperty, rng, type Rng } from "../../testing/mod";
import { check } from "./analyzer";

const RUNS = 12;
const NAME = "property: W101 and W103 report the lines that create something without an owner or a parent, and no others";
/** Combinations of the conditions each program runs with, after the last one that showed something new. */
const TRIES = 25;
/** and as long as a reported line hasn't shown an effect: some take many conditions at once. */
const MORE_TRIES = 4000;
const FLAGS = 24;
const HELPERS = 4;

const IMPORTS = ["$", "$e", "batch", "button", "Catch", "div", "Each", "fragment", "Match", "mount", "Mut", "p", "Portal", "root", "selector", "Show", "tryCatch", "untrack"];
/** Functions that run the one they are given. */
const GIVEN = [
  "function now(fn: () => void): void { fn(); }",
  "function once(fn: () => void): void { [1].forEach(() => { fn(); }); }",
  "function later(fn: () => void): void { setTimeout(() => { fn(); }, 1); }",
  "async function next(fn: () => void): Promise<void> { await tick(); fn(); }",
  "function derived(fn: () => void): void { void $(() => { fn(); return 0; }).value; }",
  "function Press(props: { readonly press: () => void }): void { button(\"Press\", () => props.press()); }",
];
const HEADER = [
  "const count = $(Mut(0));",
  "const log = (): void => { void count.value; };",
  "const kept: unknown[] = [];",
  "const tick = (): Promise<void> => Promise.resolve();",
  ...GIVEN,
];

/** What the code around a line allows. */
interface Around {
  /** How many helpers there are to call. */
  readonly helpers: number;
  readonly depth: number;
  readonly async: boolean;
  /** Whether it may return early. */
  readonly returns: boolean;
  /** Whether elements with content may be made: not right at the top level, where one problem says it all. */
  readonly elements: boolean;
  /** Whether listeners may be added: nothing follows those that a handler or a computed adds. */
  readonly listens: boolean;
}

/** A program, as TypeScript to check and as JavaScript that keeps track of the lines it runs. */
interface Program { readonly ts: readonly string[]; readonly js: readonly string[] }

class Writer {
  private readonly r: Rng;
  private readonly ts: string[] = [];
  private readonly js: string[] = [];
  private readonly isAsync: boolean[] = [];
  private flags = 0;
  private left = 40;
  /** How often the function being written may still call another: each calls more. */
  private calls = 0;
  constructor(r: Rng) { this.r = r; }

  private get flag(): string { return `f[${this.flags++}]!.value`; }
  private put(ts: string, js = ts): void { this.ts.push(ts); this.js.push(js); }
  /** A line that may create an effect. */
  private line(ts: string, js: (n: number) => string = () => ts, prefix = ""): void {
    const n = this.ts.length + 1;
    if (/\bh\d\b/.test(ts)) this.calls--;
    this.put(`${prefix}${ts}`, `${prefix}at(${n}, () => ${js(n).replace(/;$/, "")});`);
  }
  private block(around: Around): void {
    for (let i = this.r.int(3) + 1; i > 0; i--) this.statement({ ...around, depth: around.depth + 1 });
  }
  private statement(a: Around): void {
    const { r } = this;
    this.left--;
    const more = a.depth < 4 && this.left > 0 && this.flags < FLAGS - 2 ? 1 : 0;
    const el = a.elements ? more : 0;
    const on = a.listens ? 1 : 0;
    const body = (open: string, close: string, change: Partial<Around> = {}): void => { this.put(open); this.block({ ...a, returns: true, async: false, ...change }); this.put(close); };
    /** A callback that may be async. */
    const callback = (open: string, close: string, change: Partial<Around> = {}): void => { const wait = r.bool(); body(`${open}${wait ? "async " : ""}() => {`, close, { async: wait, ...change }); };
    /** An element or control flow with content. */
    const holds = (open: string, close: string, change: Partial<Around> = {}): void => {
      this.put(open, `at(${this.ts.length + 1}, () => ${open}`);
      this.block({ ...a, returns: true, async: false, ...change });
      this.put(close, close.replace(/;$/, ");"));
    };
    const button = (open: string, close: string): void => { const wait = r.bool(); holds(`${open}${wait ? "async " : ""}() => {`, close, { async: wait, listens: false }); };
    const h = r.int(Math.max(a.helpers, 1));
    const some = a.helpers > 0 && this.calls > 0 ? 1 : 0;
    const wait = a.async ? 1 : 0;
    r.weighted<() => void>([
      [4, () => this.line("$e(log);")], [5 * some, () => this.line(`${this.isAsync[h] === true ? "void " : ""}h${h}();`)], [3, () => this.line("p(\"x\");")], [a.elements ? 1 : 0, () => this.line("kept.push(p(\"x\"));", () => "kept.push(keep(() => p(\"x\")))")],
      [1, () => this.line("kept.push($e(log));", () => "kept.push(keep(() => $e(log)))")],
      [2 * some, () => { const by = r.pick(["now", "once", "later", "derived", "batch", "untrack", ...(more === 1 ? ["root"] : [])]); this.line(`${by}(h${h});`, (n) => `${by}(carry(${n}, h${h}))`); }],
      [some, () => this.line(`void next(h${h});`, (n) => `next(carry(${n}, h${h}))`)], [some, () => this.line(`setTimeout(h${h}, 1);`, (n) => `setTimeout(carry(${n}, h${h}), 1)`)],
      [some * on, () => this.line(`button("Go", h${h});`, (n) => `button("Go", carry(${n}, h${h}))`)], [some * on, () => this.line(`Press({ press: h${h} });`, (n) => `Press({ press: carry(${n}, h${h}) })`)],
      [3 * wait, () => this.put("await tick();")], [2 * wait * some, () => this.line(`h${h}();`, undefined, "await ")],
      [2 * more, () => body(`if (${this.flag}) {`, "}", { async: a.async, returns: a.returns })],
      [more, () => { this.put(`if (${this.flag}) {`); this.block(a); this.put("} else {"); this.block(a); this.put("}"); }],
      [a.returns ? 2 * more : 0, () => { this.put(`if (${this.flag}) {`); this.block(a); this.put("return; }"); }],
      [more, () => body("for (const n of [1, 2]) { void n;", "}", { async: a.async, returns: a.returns })],
      [wait * more, () => { const c = this.flag; this.put(`void (${c} ? await tick() : 0);`); }], [wait * more, () => { const c = this.flag; this.put(`void (${c} && await tick());`); }],
      [more, () => body(`${r.pick(["batch", "untrack", "fragment", "now", "once", "[1].forEach"])}(() => {`, "});")], [more, () => body("void tryCatch(() => {", "});")],
      [more, () => body("root(() => {", "});")], [more, () => {
        const wait = r.bool();
        const open = `$e(${wait ? "async " : ""}() => {`;
        this.put(open, `at(${this.ts.length + 1}, () => ${open}`);
        this.block({ ...a, returns: true, async: wait });
        this.put("});", "}));");
      }], [more, () => callback("later(", "});")],
      [more, () => callback("setTimeout(", "}, 1);")], [more, () => callback("void tick().then(", "});")], [more, () => callback("void next(", "});")],
      [more, () => body("void $(() => {", "return 0; }).value;", { returns: false, listens: false })], [more, () => body("derived(() => {", "});", { listens: false })], [more, () => body("void selector(() => {", "return 0; });", { returns: false, listens: false })],
      [el, () => { const wait = r.bool(); holds(`div(${wait ? "async " : ""}() => {`, "});", { async: wait }); }],
      [el, () => holds("div({}, (_, onMount) => { onMount(() => {", "}); });")], [el, () => body("Portal(document.body, () => {", "});")],
      ...(["Show(() => {|return true; }, () => {|});", "Each(() => {|return [1]; }, () => {|});", "Catch(() => {|}, () => {|});"] as const).map((all): [number, () => void] => [el, () => {
        const [open = "", middle = "", close = ""] = all.split("|");
        this.put(open, `at(${this.ts.length + 1}, () => ${open}`);
        this.block({ ...a, async: false, returns: false, listens: false });
        this.put(middle);
        this.block({ ...a, async: false, returns: true });
        this.put(close, "}));");
      }]),
      [el, () => holds("Match(count, { _: () => {", "} });")],
      [2 * more * on, () => button("button(\"Go\", ", "});")], [more * on, () => button("Press({ press: ", "} });")],
      [more * on, () => callback("window.addEventListener(\"resize\", ", "});", { listens: false })],
    ])();
  }

  write(): Program {
    const { r } = this;
    // A helper calls those before it
    for (let i = 0; i < HELPERS; i++) {
      const wait = r.bool();
      this.isAsync.push(wait);
      this.left = Math.max(this.left, 8);
      this.calls = 3;
      this.put(`${wait ? "async " : ""}function h${i}(): ${wait ? "Promise<void>" : "void"} {`);
      this.block({ helpers: i, depth: 0, async: wait, returns: true, elements: true, listens: true });
      this.put("}");
    }
    this.left = Math.max(this.left, 12);
    this.calls = 6;
    this.put("function App(): HTMLElement {");
    for (let i = 0; i < 4; i++) this.statement({ helpers: HELPERS, depth: 0, async: false, returns: false, elements: true, listens: true });
    this.put("return div(); }");
    this.left = Math.max(this.left, 12);
    this.calls = 8;
    this.put("void mount(App);", "module(() => { void mount(App);");
    for (let i = 0; i < 4; i++) this.statement({ helpers: HELPERS, depth: 0, async: false, returns: false, elements: false, listens: false });
    this.put("export { h0, h1, h2, h3 };", "});");
    return { ts: this.ts, js: this.js };
  }
}

const FLAG = `const f = [${"$(Mut(false)), ".repeat(FLAGS)}] as const;`;
/** The same when the program runs: as signals, each change would run every effect without an owner again. */
const PLAIN_FLAG = `const f = Array.from({ length: ${FLAGS} }, () => ({ value: false }));`;
const before = [`import { ${IMPORTS.join(", ")} } from "fia";`, FLAG, ...HEADER];
const checked = (program: Program): string => `${[...before, ...program.ts].join("\n")}\n`;

const unseen = (a: ReadonlySet<number>, b: ReadonlySet<number>): boolean => [...a].some((n) => !b.has(n));
interface Lines { readonly W101: ReadonlySet<number>; readonly W103: ReadonlySet<number> }

/** What the content of a `Catch` fails with. */
const FAILED = new Error("failed");

/** The lines of a program, from 1, that create an effect without an owner or an element without a parent in some run. */
async function strayLines(program: Program, reported: Lines): Promise<Lines> {
  const found = { W101: new Set<number>(), W103: new Set<number>() };
  /** The lines that led to what runs now, from where the code without an owner, or without a parent, starts. */
  let owner: readonly number[] = [];
  let parent: readonly number[] = [];
  let top = false;
  let keeping = false;
  const mine = new Set<unknown>();
  let queue: (() => unknown)[] = [];
  let changes = (): void => {};
  const during = <T>(now: { readonly owner?: readonly number[]; readonly parent?: readonly number[]; readonly top?: boolean }, run: () => T): T => {
    const was = { owner, parent, top };
    ({ owner = owner, parent = parent, top = top } = now);
    try { return run(); } finally { ({ owner, parent, top } = was); }
  };
  const at = <T>(n: number, run: () => T): T => during({ owner: [...owner, n], parent: [...parent, n] }, run);
  /** What is written in a call is a line of its own, not one the call leads to. */
  const inside = <A extends unknown[], T>(run: (...args: A) => T) => (...args: A): T => during({ owner: owner.slice(0, -1), parent: parent.slice(0, -1) }, () => run(...args));
  /** A computed owns nothing. */
  const apart = <T>(run: () => T): T => during({ owner: [], top: false }, run);
  const defer = (fn: () => unknown): void => { queue.push(fn); };
  /** `onMount` runs later, with the owner the element was made with. */
  const mounts = (run: () => void): void => {
    const now = { owner: owner.slice(0), top };
    const by = getOwner();
    defer(() => during({ ...now, parent: [] }, () => (by === undefined ? run() : runWithOwner(by, run))));
  };
  type Children = (el: HTMLElement, onMount: (run: () => void) => void) => void;
  const world = {
    ...fia,
    $: (v: unknown) => (typeof v === "function" ? fia.$(() => apart(v as () => unknown)) : fia.$(v as number)),
    $e: (fn: () => void) => { const run = inside(fn); mine.add(run); return fia.$e(run); },
    selector: (fn: () => number) => fia.selector(() => apart(fn)),
    div: (a?: object, b?: Children) => { const children = (typeof a === "function" ? a : b) as Children | undefined; return children === undefined ? fia.div() : fia.div((el) => { inside(children)(el, mounts); }); },
    Show: (when: () => boolean, then: () => void) => fia.Show(() => apart(inside(when)), inside(then)),
    Each: (list: () => number[], item: () => void) => fia.Each(inside(list), inside(item)),
    Match: (on: fia.Signal<number>, to: { readonly _: () => void }) => fia.Match(on, { _: inside(to._) }),
    // Its content fails at the end, or doesn't. Another error is the test's own
    Catch: (render: () => void, fallback: () => void) => fia.Catch(() => { inside(render)(); if (r.bool()) throw FAILED; }, (error) => { if (error !== FAILED) throw error; inside(fallback)(); }),
    // (it fires once for all it holds: here each is a line of its own)
    fragment: (fn: () => void) => { fn(); },
    button: (label: string, fn: () => unknown) => { fia.button(label); defer(fn); },
    window: { addEventListener: (_: string, fn: () => unknown) => defer(fn) },
    setTimeout: defer, at,
    wait: (): Promise<void> => Promise.resolve().then(() => { if (r.bool()) changes(); }),
    carry: (n: number, fn: () => unknown) => () => at(n, fn),
    keep: <T>(run: () => T): T => { keeping = true; try { return run(); } finally { keeping = false; } },
    module: (run: () => void) => during({ top: true }, run),
  };
  const js = new Bun.Transpiler({ loader: "ts" }).transformSync([PLAIN_FLAG, ...HEADER, "function start() {", ...program.js, "}"].join("\n").replaceAll("\nvoid mount(App);", "\n")).replace("Promise.resolve()", "wait()");
  const names = Object.keys(world).filter((k) => /^[\w$]+$/.test(k));
  const { f, start, helpers } = new Function(...names, `${js.replace(/\bstart\(\) \{/, "start() { helpers = () => [h0, h1, h2, h3, App];")}\nvar helpers; return { f, start, helpers: () => helpers() };`)(...names.map((k) => world[k as keyof typeof world])) as {
    readonly f: readonly { value: boolean }[]; readonly start: () => void; readonly helpers: () => readonly (() => unknown)[];
  };
  const r = rng(program.ts.join().length);
  /** Callbacks start more of them: each time some run, and others the next. */
  let left = 0;
  const drain = async (): Promise<void> => {
    left = 80;
    for (let round = 0; round < 12; round++) {
      for (let i = 0; i < 8; i++) await Promise.resolve();
      const due = queue;
      if (due.length === 0) break;
      queue = [];
      for (const fn of due) if (r.next() * due.length < 24 && left-- > 0) fn();
    }
    queue = [];
  };
  const hook = setDiagnoseHook((code, subject) => {
    if (code === "W101" ? !mine.has(subject) || (keeping && !top) : code !== "W103" || keeping) return;
    const [line] = code === "W101" ? owner : parent;
    if (line === undefined) throw new Error(`${code} outside every line`);
    found[code as keyof Lines].add(line);
  });
  try {
    /** Something else may write them during an `await`. */
    const change = (): void => { const often = r.pick([0.2, 0.5, 0.8]); for (const flag of f) flag.value = r.next() < often; };
    changes = change;
    for (let i = 0, seen = 0; i < TRIES || (i < MORE_TRIES && (unseen(reported.W101, found.W101) || unseen(reported.W103, found.W103))); i = found.W101.size + found.W103.size > seen ? 0 : i + 1) {
      seen = found.W101.size + found.W103.size;
      change();
      start();
      await drain();
      // Each by itself too, since nothing may call it here
      for (const fn of helpers()) { void fia.mount(() => fia.div(() => { fn(); })); await drain(); }
      document.body.replaceChildren();
    }
    // A long chain of awaits may still run: it must end while its lines are the ones kept here, not the next program's
    await new Promise((done) => setTimeout(done, 0));
    document.body.replaceChildren();
  } finally {
    // happy-dom keeps what it looked up in the page until <head> changes: gigabytes, over CI's many programs
    document.head.replaceChildren("");
    setDiagnoseHook(hook);
  }
  return found;
}

describe("effects without an owner and elements without a parent (property)", () => {
  let dir = "";
  const results = new Map<string, { readonly reported: Lines; readonly wrong: Lines }>();
  const generate = (r: Rng): Program => new Writer(r).write();

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), "fia-strays-"));
    const programs: Program[] = [];
    checkProperty(NAME, { runs: RUNS, generate, check: (p) => { programs.push(p); } });
    writeFileSync(join(dir, "tsconfig.json"), JSON.stringify({
      compilerOptions: { strict: true, target: "ES2024", module: "ESNext", moduleResolution: "bundler", lib: ["ES2024", "DOM"], types: [], noEmit: true, skipLibCheck: true, noUncheckedIndexedAccess: true, allowImportingTsExtensions: true, paths: { fia: [resolve(import.meta.dir, "../mod.ts")] } },
      include: ["*.ts"],
    }));
    const files = programs.map((program, i) => ({ program, file: join(dir, `p${i}.ts`) }));
    for (const { program, file } of files) writeFileSync(file, checked(program));
    const api = new API({ cwd: dir });
    try {
      const problems = (await check({ api, SyntaxKind, project: "tsconfig.json" }));
      for (const { program, file } of files) {
        const linesOf = (code: keyof Lines): ReadonlySet<number> => new Set(problems.filter((p) => p.file === file && p.code === code).map((p) => p.line - before.length));
        const reported = { W101: linesOf("W101"), W103: linesOf("W103") };
        results.set(checked(program), { reported, wrong: await strayLines(program, reported) });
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
      show: checked,
      check: (program) => {
        const { reported, wrong } = results.get(checked(program))!;
        const told = (at: ReadonlySet<number>, but: ReadonlySet<number>): string[] => [...at].filter((n) => !but.has(n)).sort((x, y) => x - y).map((n) => `${n + before.length}: ${program.ts[n - 1] ?? "?"}`);
        // Where a line creates both, W103 says it: the effect gets an owner where the element gets a parent
        expect({ effects: { missed: told(wrong.W101, new Set([...reported.W101, ...reported.W103])), madeUp: told(reported.W101, wrong.W101) }, elements: { missed: told(wrong.W103, reported.W103), madeUp: told(reported.W103, wrong.W103) } })
          .toEqual({ effects: { missed: [], madeUp: [] }, elements: { missed: [], madeUp: [] } });
      },
    });
  }, 120_000);
});
