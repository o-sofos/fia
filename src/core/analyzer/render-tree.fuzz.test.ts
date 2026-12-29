/**
 * Property test: what the interpreter says a component renders is what it renders.
 *
 * Random programs (components with parameters, callbacks, early returns, loops,
 * control flow, spread props and local components) are written to files, read
 * with the TypeScript API, and run by the {@link Interpreter} on types alone.
 * Then each program runs for real, with several inputs, in a DOM. Checks:
 *
 * - every DOM a program produces is one its render tree allows: the same
 *   elements in the same order, with text and `title` values the tree admits
 * - what a timer's callback creates lands in `document.body`, not in the
 *   component, and is something the tree says a timer creates (W103)
 * - the same program run from a package's component summary has the same tree,
 *   down to every value (summary.ts)
 * - the tree is not vague: nothing is opaque but recursion and callbacks the
 *   caller passes in, and it knows something about every text and title
 */

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join, resolve } from "path";
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import * as fia from "../mod";
import { $, Mut } from "../reactivity/reactivity";
import { checkProperty, render, type Rng } from "../../testing/mod";
import type { TsSourceFile } from "./analyzer";
import { Interpreter, alternatives, type DeclRef, type FnNode, type RenderElement, type RenderNode, type Value } from "./render-tree";
import { readSummary, writeSummary } from "./summary";
import { TypeFacts, readTreeFile } from "./tree-file";

// =============================================================================
// Programs
// =============================================================================

interface Program { readonly name: string; readonly source: string }

const BOX = ["div", "section", "article", "main"] as const;
const TEXT = ["span", "p", "b", "em", "h2"] as const;

class Writer {
  private readonly r: Rng;
  private readonly count: number;
  private id = 0;
  constructor(r: Rng, count: number) { this.r = r; this.count = count; }

  /** A string expression, from what is in scope in every component. */
  private str(): string {
    return this.r.pick(['"x"', '"y"', "text", "`n${n}`", '`k${"v"}`', '(flag ? "on" : "off")', '(extra ?? "none")', '"a" + "b"', "LABELS.title", 'opts.label', "NAMES[0]"]);
  }
  private cond(): string {
    return this.r.pick(["flag", "n > 1", "!flag", "extra", "slot", "DEBUG", 'text === "t"', "flag && n > 1", "opts.dense"]);
  }
  private props(): string {
    return this.r.pick([
      "", "", `{ title: ${this.str()} }`, `{ title: ${this.str()}, ...(flag ? { title: "s" } : {}) }`,
      `{ ...(extra && { title: extra }) }`, `{ ...LABELS }`, `{ title: flag ? "a" : undefined }`,
    ]);
  }
  private block(depth: number, own: number, locals: readonly string[]): string {
    const n = this.r.int(3) + (depth === 0 ? 1 : 0);
    return Array.from({ length: n }, () => this.statement(depth + 1, own, locals)).join("\n");
  }
  private fn(depth: number, own: number, locals: readonly string[]): string {
    return `() => {\n${this.block(depth, own, locals)}\n}`;
  }
  private statement(depth: number, own: number, locals: readonly string[]): string {
    const { r } = this;
    if (depth > 4) return `span(${this.str()});`;
    const inner = (): string => this.fn(depth, own, locals);
    return r.weighted<() => string>([
      [5, () => { const p = this.props(); return `${r.pick(TEXT)}(${this.str()}${p && `, ${p}`});`; }],
      [4, () => { const p = this.props(); return `${r.pick(BOX)}(${p && `${p}, `}${inner()});`; }],
      [2, () => `if (${this.cond()}) {\n${this.block(depth, own, locals)}\n}${r.bool() ? ` else {\n${this.block(depth, own, locals)}\n}` : ""}`],
      [1, () => `if (${this.cond()}) {\n${this.block(depth, own, locals)}\nreturn;\n}`],
      [1, () => `${this.cond()} ? b(${this.str()}) : em(${this.str()});`],
      [1, () => `${this.cond()} && b(${this.str()});`],
      [1, () => "slot?.();"],
      [1, () => `fragment(${inner()});`],
      [1, () => `setTimeout(${inner()}, 10);`],
      [1, () => `NAMES.forEach((name) => p(name));`],
      [1, () => `[${this.str()}, ${this.str()}].map((item) => { b(item); ${r.bool() ? "span(item);" : ""} });`],
      [1, () => `for (const item of NAMES) { em(item); }`],
      [1, () => `Each(() => NAMES, (item) => { p(item);\n${this.block(depth, own, locals)}\n});`],
      [1, () => `Show(on, ${r.bool() ? inner() : `{ then: ${inner()}, else: ${inner()} }`});`],
      [1, () => `Match(view, { a: ${inner()}, b: () => b(${this.str()}) });`],
      [1, () => `Catch(${r.bool() ? inner() : `() => {\n${this.block(depth, own, locals)}\nif (${this.cond()}) throw new Error("failed");\n${this.block(depth, own, locals)}\n}`}, (error${r.bool() ? ", again" : ""}) => { b(${this.str()});${r.bool() ? " em(String(error));" : ""}\n${this.block(depth, own, locals)}\n});`],
      [1, () => `switch (n) {\ncase 1: span("one"); break;\ncase 2: { em(${this.str()}); break; }\ndefault: b("many");\n}`],
      [2, () => {
        const name = `Local${this.id++}`;
        return `const ${name} = (label: string, body?: () => void) => { ${r.pick(TEXT)}(label); body?.(); };\n${name}(${this.str()}${r.bool() ? `, ${inner()}` : ""});\n${r.bool() ? `div(() => ${name}("in"));` : ""}`;
      }],
      [4, () => {
        const next = own + 1 + r.int(Math.max(1, this.count - own - 1));
        if (next >= this.count) return `span(${this.str()});`;
        return `C${next}({ text: ${this.str()}, n: ${r.pick(["n", "1", "3"])}, flag: ${r.pick(["flag", "true", "false", "!flag"])}${r.bool() ? `, extra: ${this.str()}` : ""} }${r.bool(0.6) ? `, ${inner()}` : ""});`;
      }],
      [1, () => `if (n > 0) C${own}({ text, n: n - 1, flag });`],
    ])();
  }
  write(core: string): string {
    const parts = [
      `import { $, Mut, Catch, Each, Match, Show, fragment, div, section, article, main, span, p, b, em, h2, type WritableSignal } from "${core}";`,
      `const LABELS = { title: "Labels" } as const;`,
      `const NAMES = ["Ada", "Grace"];`,
      `const DEBUG = false;`,
      `let on: WritableSignal<boolean> = $(Mut(true));`,
      `let view: WritableSignal<"a" | "b"> = $(Mut<"a" | "b">("a"));`,
      `export const connect = (o: WritableSignal<boolean>, v: WritableSignal<"a" | "b">) => { on = o; view = v; };`,
      `interface Input { text: string; n: number; flag: boolean; extra?: string | undefined; opts?: { label: string; dense?: boolean } }`,
    ];
    for (let i = 0; i < this.count; i++) {
      parts.push(`export function C${i}({ text, n, flag, extra, opts = { label: "default" } }: Input, slot?: () => void): void {\n${this.block(0, i, [])}\n}`);
    }
    return parts.join("\n\n") + "\n";
  }
}

// =============================================================================
// Does a DOM match a tree?
// =============================================================================

const admits = (v: Value | undefined, actual: string | null): boolean =>
  v === undefined ? actual === null || actual === "" : alternatives(v).some((a) => {
    switch (a.k) {
      case "lit": return a.v === undefined || a.v === null ? actual === null || actual === "" : String(a.v) === actual;
      case "str": return actual !== null;
      case "num": return actual !== null && !Number.isNaN(Number(actual));
      case "bool": return actual === "true" || actual === "false";
      default: return true;
    }
  });

function matchesElement(node: RenderElement, el: Element): boolean {
  if (node.tag !== `html:${el.localName}`) return false;
  if (!node.open && !admits(node.attrs.get("title")?.value, el.getAttribute("title"))) return false;
  if (node.text !== undefined && !admits(node.text.value, el.textContent)) return false;
  return reach(node.children, [...el.children], new Set([0])).has(el.children.length);
}

/** Where in `els` a match of `nodes` can end, from each place it can start. */
function reach(nodes: readonly RenderNode[], els: readonly Element[], from: ReadonlySet<number>): Set<number> {
  let at = new Set(from);
  for (const n of nodes) {
    const next = new Set<number>();
    switch (n.kind) {
      case "element": for (const i of at) { const el = els[i]; if (el !== undefined && matchesElement(n, el)) next.add(i + 1); } break;
      case "alt": for (const b of n.branches) for (const i of reach(b, els, at)) next.add(i); break;
      case "opt": for (const i of [...at, ...reach(n.body, els, at)]) next.add(i); break;
      case "repeat": {
        // Again only from the places the last round added: the others have been tried
        for (let fresh = at; fresh.size > 0;) {
          for (const i of fresh) next.add(i);
          fresh = new Set([...reach(n.body, els, fresh)].filter((i) => !next.has(i)));
        }
        break;
      }
      case "opaque": for (let j = Math.min(...at); j <= els.length; j++) next.add(j); break;
      case "detached": for (const i of at) next.add(i); break;
    }
    at = next;
  }
  return at;
}

function show(nodes: readonly RenderNode[], indent = ""): string {
  const value = (v: Value | undefined): string => (v === undefined ? "" : alternatives(v).map((a) => (a.k === "lit" ? JSON.stringify(a.v) ?? "undefined" : a.k)).join("|"));
  return nodes.map((n) => {
    if (n.kind === "element") return `${indent}${n.tag.slice(5)} ${value(n.text?.value)} title=${value(n.attrs.get("title")?.value)}\n${show(n.children, `${indent}  `)}`;
    if (n.kind === "alt") return `${indent}either\n${n.branches.map((b) => show(b, `${indent}  `)).join(`${indent}or\n`)}`;
    if (n.kind === "opaque") return `${indent}opaque (${n.why})\n`;
    return `${indent}${n.kind}\n${show(n.body, `${indent}  `)}`;
  }).join("");
}

/** What the callbacks of timers create, one entry for each `setTimeout` the tree has. */
const deferred = (nodes: readonly RenderNode[]): (readonly RenderNode[])[] => nodes.flatMap((n) =>
  n.kind === "opaque" ? [] : n.kind === "element" ? deferred(n.children) : n.kind === "alt" ? n.branches.flatMap(deferred)
    : [...(n.kind === "detached" && n.via === "deferred" ? [n.body] : []), ...deferred(n.body)]);

/** The timers the running program set, for the test to run when rendering has ended. */
const timers: (() => void)[] = [];

/** Run a program and return its exports. Not imported as a file: it would count as source in the coverage report. */
function run(source: string): Record<string, unknown> {
  const js = new Bun.Transpiler({ loader: "ts" }).transformSync(source.replace(/^import .*$/m, "").replace(/^export /gm, ""));
  return new Function("fia", "setTimeout", `const { $, Mut, Catch, Each, Match, Show, fragment, div, section, article, main, span, p, b, em, h2 } = fia;\n${js}\nreturn { C0, connect };`)(fia, (fn: () => void) => { timers.push(fn); }) as Record<string, unknown>;
}

const opaque = (nodes: readonly RenderNode[]): string[] => nodes.flatMap((n) =>
  n.kind === "opaque" ? [n.why] : n.kind === "element" ? opaque(n.children) : n.kind === "alt" ? n.branches.flatMap(opaque) : opaque(n.body));

/** Elements whose text or title the tree knows nothing about, though the program always says. */
const unknown = (nodes: readonly RenderNode[]): string[] => nodes.flatMap((n) => {
  if (n.kind === "opaque") return [];
  if (n.kind === "alt") return n.branches.flatMap(unknown);
  if (n.kind !== "element") return unknown(n.body);
  const vague = [n.text?.value, n.attrs.get("title")?.value].some((v) => v !== undefined && alternatives(v).some((a) => a.k === "?"));
  return [...(vague ? [n.call.getText(n.file.file).slice(0, 60)] : []), ...unknown(n.children)];
});

// =============================================================================
// The test
// =============================================================================

const RUNS = 40;
const NAME = "property: a render tree allows what the component renders";
/** Found by the property: the timer's only content is the component itself. */
const RECURSIVE: Program = {
  name: "recursive",
  source: `import { p, div } from "${resolve(import.meta.dir, "../mod.ts")}";
export function C0(): void {
Again();
div(() => Poll());
}
function Again(): void {
p("x");
setTimeout(() => { Again(); }, 10);
}
function Poll(): void { setTimeout(() => { Poll(); }, 10); }
export const connect = (): void => {};
`,
};
/** Components that call themselves, or each other, with other arguments. One `div` each; the property found `Slotted`. */
const OTHER_ARGUMENTS: Program = {
  name: "other-arguments",
  source: `import { b, div } from "${resolve(import.meta.dir, "../mod.ts")}";
export function C0({ n }: { n: number }): void {
div(() => First(true));
div(() => Slotted(n, () => {}));
div(() => Outer(n));
const local = (first: boolean): void => { if (first) { local(false); return; } b("local"); };
div(() => local(true));
div(() => Walk(3, () => {}));
div(() => Ping(n));
const down = (left: number): void => { if (left > 0) down(left - n - 1); };
div(() => down(3));
}
function First(first: boolean): void { if (first) { First(false); return; } b("x"); }
function Slotted(n: number, slot?: () => void): void {
if (slot) { if (n > 0) Slotted(n - 1); return; }
b("x");
}
function Outer(n: number): void { b("x"); Inner(n); }
function Inner(n: number): void { if (n > 0) Outer(n - 1); if (n > 1) Inner(n - 2); }
function Walk(n: number, visit: (n: number) => void): void { visit(n); if (n > 0) Walk(n - 1, visit); }
function Ping(n: number): void { if (n > 0) Pong(n - 1, true); }
function Pong(n: number, again: boolean): void { if (again) Pong(n, false); Ping(n); }
export const connect = (): void => {};
`,
};
interface Ready { readonly tree: readonly RenderNode[]; readonly module: Record<string, unknown>; /** Both trees as text, with every value: from the source, and from a summary. */ readonly said: readonly [string, string] }

/** A tree with all it knows, without where it was read. */
function described(tree: readonly RenderNode[]): string {
  const places = new Set(["call", "file", "frame", "node", "env", "native", "reads", "raw", "own"]);
  const around: unknown[] = [];
  return JSON.stringify(tree, function (this: unknown, key: string, value: unknown) {
    if (places.has(key)) return undefined;
    if (value instanceof Map) return Object.fromEntries(value) as unknown;
    if (value === undefined) return "undefined";
    if (typeof value !== "object" || value === null) return value;
    // An element's event handler may refer to the element
    while (around.length > 0 && around.at(-1) !== this) around.pop();
    if (around.includes(value)) return "itself";
    around.push(value);
    return value;
  });
}

describe("render tree (property)", () => {
  let dir = "";
  const ready = new Map<string, Ready>();
  const generate = (r: Rng): Program => ({ name: `case-${r.seed}`, source: new Writer(r, 4).write(resolve(import.meta.dir, "../mod.ts")) });

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), "fia-tree-"));
    mkdirSync(join(dir, "src"));
    const programs: Program[] = [];
    checkProperty(NAME, { runs: RUNS, generate, check: (p) => { programs.push(p); } });
    programs.push(RECURSIVE, OTHER_ARGUMENTS);
    writeFileSync(join(dir, "tsconfig.json"), JSON.stringify({
      compilerOptions: { strict: true, target: "ES2024", module: "ESNext", moduleResolution: "bundler", lib: ["ES2024", "DOM"], types: [], noEmit: true, skipLibCheck: true, allowImportingTsExtensions: true },
      include: ["src/*.ts"],
    }));
    for (const p of programs) writeFileSync(join(dir, "src", `${p.name}.ts`), p.source);
    const api = new API({ cwd: dir });
    try {
      const snapshot = await api.updateSnapshot({ openProject: "tsconfig.json" });
      const project = snapshot.getProjects()[0]!;
      const facts = new TypeFacts(project, SyntaxKind);
      for (const p of programs) {
        const file: TsSourceFile = (await project.program.getSourceFile(join(dir, "src", `${p.name}.ts`)))!;
        const { tree } = await readTreeFile(file, project, SyntaxKind, facts);
        const interpreter = new Interpreter(SyntaxKind, new Map([[file.fileName, tree]]));
        const main = [...tree.decls.values()].find((n) => /^export function C0\(/.test(n.getText(file)));
        const rendered = interpreter.renderFunction(tree, main as FnNode);
        const key = `${main!.getStart(file)}:${main!.end}`;
        const summary = readSummary(writeSummary({ K: SyntaxKind, root: dir, versions: [], files: new Map([[file.fileName, tree]]), exports: new Map([[".", new Map([["C0", { fileName: file.fileName, key }]])]]) }), dir, SyntaxKind);
        if (!summary.ok) throw new Error(summary.error);
        const [again] = summary.value.files;
        const to = summary.value.exports.get(".")!.get("C0") as DeclRef;
        const packaged = new Interpreter(SyntaxKind, new Map([[again!.file.fileName, again!]])).renderFunction(again!, again!.decls.get(to.key) as FnNode);
        ready.set(p.source, { tree: rendered, module: run(p.source), said: [described(rendered), described(packaged)] });
      }
    } finally {
      await api.close();
    }
  }, 120_000);
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  test("a timer in which a component calls itself is in its tree, and one that renders nothing isn't", () => {
    const timers = deferred(ready.get(RECURSIVE.source)!.tree);
    expect(timers.map(opaque)).toEqual([["recursion"]]);
  });

  test("a call a component makes to itself is in the tree when it renders with those arguments, and left out when it doesn't", () => {
    const { tree, module } = ready.get(OTHER_ARGUMENTS.source)!;
    const cut = tree.map((n) => n.kind === "element" && opaque(n.children).length > 0);
    expect(cut).toEqual([true, true, true, true, false, false, false]);
    const C0 = module["C0"] as (input: object) => void;
    for (const n of [0, 1, 2, 3, 5]) {
      const ui = render(() => C0({ n }));
      const els = [...ui.container.children];
      expect(reach(tree, els, new Set([0])).has(els.length)).toBe(true);
      expect(els.slice(4).map((el) => el.childNodes.length)).toEqual([0, 0, 0]);
      ui.dispose();
    }
  });

  test(NAME, () => {
    checkProperty(NAME, {
      runs: RUNS,
      generate,
      show: (p) => p.source,
      check: (p) => {
        const { tree, module, said } = ready.get(p.source)!;
        if (said[0] !== said[1]) throw new Error(`from a component summary its tree is\n${said[1]}\nand from its source\n${said[0]}`);
        const C0 = module["C0"] as (input: object, slot?: () => void) => void;
        const connect = module["connect"] as (on: unknown, view: unknown) => void;
        for (const flag of [true, false]) for (const n of [0, 1, 3]) for (const more of [true, false]) {
          timers.length = 0;
          connect($(Mut(flag)), $(Mut(more ? "a" : "b")));
          const ui = render(() => C0({ text: more ? "t" : "u", n, flag, ...(more ? { extra: "e", opts: { label: "L", dense: true } } : {}) }));
          const els = [...ui.container.children];
          if (!reach(tree, els, new Set([0])).has(els.length)) {
            throw new Error(`with flag=${flag} n=${n} more=${more} it renders\n${ui.html()}\nbut the tree is\n${show(tree)}`);
          }
          const inside = ui.html();
          const before = document.body.children.length;
          const allowed = deferred(tree);
          // A component that calls itself is left out of the tree, and so are its timers
          const cut = opaque(tree).includes("recursion");
          for (let i = 0; i < timers.length; i++) {
            timers[i]!();
            const late = [...document.body.children].slice(before);
            if (late.length > 0 && !cut && !allowed.some((body) => reach(body, late, new Set([0])).has(late.length))) {
              throw new Error(`with flag=${flag} n=${n} more=${more} a timer renders\n${late.map((el) => el.outerHTML).join("\n")}\nbut the tree is\n${show(tree)}`);
            }
            for (const el of late) el.remove();
          }
          expect(ui.html()).toBe(inside);
          ui.dispose();
        }
        // Only a component that calls itself is cut off, not one used in what it is passed
        const calls = /\bn: n - 1\b/.test(p.source);
        expect(opaque(tree).filter((why) => why !== "param" && !(calls && why === "recursion"))).toEqual([]);
        expect(unknown(tree)).toEqual([]);
      },
    });
  }, 120_000);
});
