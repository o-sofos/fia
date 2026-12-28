/**
 * Property test: a lookup W124 reports finds nothing, whatever the page shows.
 *
 * Random pages give elements ids, classes and attributes in every way Fia has:
 * fixed text, templates, arrays and objects of classes, inside `Show`, `Match`,
 * `Each`, a `Portal` or a component, from a handler, or set by code later. They
 * look things up with random selectors, from the page, from an element and with
 * `closest()`. Each page then runs in every state it has, and:
 *
 * - a lookup that is reported never found anything
 * - the check isn't vague: a simple selector it doesn't report found something
 *   in some state, and no lookup is listed as unchecked
 */

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join, resolve } from "path";
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import * as fia from "../mod";
import { checkProperty, render, type Rng } from "../../testing/mod";
import { Lookups } from "./query-rules";
import { Interpreter } from "./render-tree";
import { TypeFacts, readTreeFile } from "./tree-file";
import { TreeRules } from "./tree-rules";

// No div: the harness renders into one
const TAGS = ["aside", "section", "article", "span"] as const;
/** What selectors name: some of it is never rendered. */
const LOOKED_FOR = {
  tag: [...TAGS, "button", "canvas", "dialog", "nav"],
  id: ["top", "side", "item-0", "item-1", "item-x", "x", "y", "made", "tops"],
  class: ["card", "wide", "on", "off", "card-a", "card-b", "card-c", "col-0", "col-1", "col-x", "late", "cards"],
  attribute: ["[data-state]", "[data-state=open]", "[data-state=shut]", "[data-state^=op]", "[title]", "[data-late]"],
} as const;
const MATCHES = 3;

interface Query { readonly key: string; /** A selector the check has to decide: one tag, id, class or attribute. */ readonly simple: boolean; readonly selector: string }
/** What is in scope where an element is written. */
interface Scope { readonly row: boolean; readonly kind: string | undefined; readonly id: string | undefined }

/** A random page: `App()` renders it, and `find()` looks things up in it. */
class Writer {
  private readonly r: Rng;
  private cases = 0;
  readonly queries: Query[] = [];
  /** What code changes, or gives a text the source doesn't fix, so that the check can't decide it. */
  readonly open = new Set<string>();
  constructor(r: Rng) { this.r = r; }

  private one(): { readonly text: string; readonly about: string } {
    const { r } = this;
    return r.weighted<() => { text: string; about: string }>([
      [3, () => { const t = r.pick(LOOKED_FOR.tag); return { text: t, about: "tag" }; }],
      [3, () => ({ text: `.${r.pick(LOOKED_FOR.class)}`, about: "class" })],
      [3, () => ({ text: `#${r.pick(LOOKED_FOR.id)}`, about: "id" })],
      [1, () => ({ text: r.pick(LOOKED_FOR.attribute), about: "attribute" })],
    ])();
  }
  private compound(): string {
    const { r } = this;
    const tag = r.bool(0.4) ? r.pick(LOOKED_FOR.tag) : "";
    const rest = this.one();
    return rest.about === "tag" ? rest.text : `${tag}${rest.text}${r.bool(0.2) ? `.${r.pick(LOOKED_FOR.class)}` : ""}`;
  }
  /** Code that looks something up, and notes in `hits` that it found something. */
  private lookup(from?: "el" | "e.target"): string {
    const { r } = this;
    const key = `q${this.queries.length}`;
    const single = this.one();
    const simple = from === undefined && r.bool(0.6);
    const selector = simple ? single.text : r.weighted<() => string>([
      [2, () => this.compound()],
      [3, () => `${this.compound()}${r.pick([" ", " > "])}${this.compound()}`],
      [1, () => `${this.compound()}, ${this.compound()}`],
      [1, () => `${this.compound()} + ${this.compound()}`],
    ])();
    this.queries.push({ key, simple: simple && !this.open.has(single.about), selector });
    const text = /^#item-[01]$/.test(selector) && r.bool() ? "`#item-${at.n}`" : JSON.stringify(selector);
    if (from === "e.target") return `if (closest(${text}, e.target).ok) hits.add("${key}");`;
    // happy-dom also finds a sibling of el with "article + .wide"; browsers look only inside it
    if (from === "el") return `{ const one = query(${text}, el); if (one.ok && el.contains(one.value)) hits.add("${key}"); }`;
    return r.bool(0.3) ? `{ const all = queryAll(${text}); if (all.ok && all.value.length > 0) hits.add("${key}"); }` : `if (query(${text}).ok) hits.add("${key}");`;
  }

  private attrs(at: Scope): string {
    const { r } = this;
    const props: string[] = [];
    if (r.bool(0.45)) {
      const id = r.pick(['"top"', '"side"', ...(at.row ? ["`item-${row.n}`", "row.key"] : []), ...(at.id !== undefined ? [at.id] : [])]);
      if (id === "row.key") this.open.add("id");
      props.push(`id: ${id}`);
    }
    if (r.bool(0.6)) {
      const kind = at.kind ?? (at.row ? "row.kind" : undefined);
      props.push(`class: ${r.pick([
        '"card"', '"card wide"', '["card", at.show && "wide"]', "{ on: true, off: false }", "{ on: at.show, card: true }",
        ...(at.row ? ["`col-${row.n}`", '["card", `col-${row.n}`]'] : []),
        ...(kind !== undefined ? [`\`card-\${${kind}}\``, `["on", \`card-\${${kind}}\`]`] : []),
      ])}`);
    }
    if (r.bool(0.2)) props.push(`"data-state": ${r.pick(['"open"', '"shut"', 'at.shut ? "shut" : "open"'])}`);
    if (r.bool(0.1)) props.push('title: "Title"');
    if (r.bool(0.15)) props.push(`onclick: (e) => { ${this.lookup("e.target")} }`);
    return props.length === 0 ? "{}" : `{ ${props.join(", ")} }`;
  }
  /** What a handler or `onMount` does to its element. */
  private later(): string {
    return this.r.weighted<() => string>([
      [14, () => ""],
      [3, () => this.lookup("el")],
      [1, () => { this.open.add("class"); return 'el.classList.add("late");'; }],
      [1, () => { this.open.add("id"); return 'el.id = "made";'; }],
      [1, () => { this.open.add("attribute"); return 'el.setAttribute("data-late", at.text);'; }],
      [1, () => 'el.append(document.createElement("canvas"));'],
    ])();
  }
  private children(depth: number, at: Scope): string {
    return Array.from({ length: depth === 0 ? 3 : this.r.int(3) }, () => this.node(depth + 1, at)).join("\n");
  }
  private node(depth: number, at: Scope): string {
    const { r } = this;
    if (depth > 4) return `span(${this.attrs(at)});`;
    return r.weighted<() => string>([
      [6, () => {
        const later = this.later();
        return `${r.pick(TAGS)}(${this.attrs(at)}, (el: HTMLElement, onMount) => {\n${later === "" ? "" : `onMount(() => { ${later} });\n`}${this.children(depth, at)}\n});`;
      }],
      [1, () => `button("Go", ${this.attrs(at)});`],
      [2, () => `Show(() => at.show, () => {\n${this.children(depth, at)}\n});`],
      [1, () => `if (at.show) {\n${this.children(depth, at)}\n}`],
      [this.cases < MATCHES ? 2 : 0, () => {
        const on = `at.cases[${this.cases++}]`;
        return `Match(() => (${on} ? "yes" : "no"), { yes: () => {\n${this.children(depth, at)}\n}, no: () => {\n${this.children(depth, at)}\n} });`;
      }],
      [at.row ? 0 : 2, () => `Each(() => at.rows, (row) => {\n${r.pick(TAGS)}(${this.attrs({ ...at, row: true })}, () => {\n${this.children(depth, { ...at, row: true })}\n});\n});`],
      [1, () => `Portal(document.body, () => {\n${this.children(depth, at)}\n});`],
      [2, () => {
        const inner = this.children(depth, at);
        return `Card("${r.pick(["top", "side"])}", "${r.pick(["a", "b"])}", () => {\n${inner}\n});`;
      }],
      [1, () => `button("More", { onclick: () => { at.undo.push(mount(() => ${r.pick(TAGS)}(${this.attrs({ row: false, kind: undefined, id: undefined })}))); } });`],
    ])();
  }
  write(): string {
    const body = this.children(0, { row: false, kind: undefined, id: undefined });
    const card = `${this.r.pick(TAGS)}(${this.attrs({ row: false, kind: "kind", id: "id" })}, () => { children(); });`;
    const find = Array.from({ length: 14 }, () => this.lookup()).join("\n");
    return [
      `import { Each, Match, Portal, Show, article, aside, body, button, closest, mount, query, queryAll, section, span } from "${resolve(import.meta.dir, "../mod.ts")}";`,
      "interface Row { readonly key: string; readonly n: number; readonly kind: \"a\" | \"b\" }",
      "declare const at: { show: boolean; shut: boolean; cases: boolean[]; rows: Row[]; n: number; text: string; undo: (() => void)[] };",
      "declare const hits: Set<string>;",
      // A component nothing calls may be called with anything
      ...(body.includes("Card(") ? [`function Card(id: "top" | "side", kind: "a" | "b", children: () => void) {\n${card}\n}`] : []),
      `export function App(): void {\n${body}\n}`,
      `export function find(): void {\n${find}\n}`,
      "body(() => { App(); });",
    ].join("\n");
  }
}

interface Program { readonly name: string; readonly source: string; readonly queries: readonly Query[] }
interface Said { readonly reported: ReadonlySet<string>; readonly unchecked: readonly string[] }
const RUNS = 60;
const NAME = "property: a lookup that is reported finds nothing in any state";

describe("W124 (property)", () => {
  let dir = "";
  const said = new Map<string, Said>();
  const generate = (r: Rng): Program => {
    const w = new Writer(r);
    const source = w.write();
    return { name: `case-${r.seed}`, source, queries: w.queries };
  };

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), "fia-query-"));
    mkdirSync(join(dir, "src"));
    const programs: Program[] = [];
    checkProperty(NAME, { runs: RUNS, generate, check: (p) => { programs.push(p); } });
    writeFileSync(join(dir, "tsconfig.json"), JSON.stringify({
      compilerOptions: { strict: true, target: "ES2024", module: "ESNext", moduleResolution: "bundler", lib: ["ES2024", "DOM"], types: [], noEmit: true, skipLibCheck: true, allowImportingTsExtensions: true },
      include: ["src/*.ts"],
    }));
    for (const p of programs) writeFileSync(join(dir, "src", `${p.name}.ts`), `${p.source}\n`);
    const api = new API({ cwd: dir });
    try {
      const project = (await api.updateSnapshot({ openProject: "tsconfig.json" })).getProjects()[0]!;
      const facts = new TypeFacts(project, SyntaxKind, [resolve(import.meta.dir, "..")]);
      for (const p of programs) {
        const file = (await project.program.getSourceFile(join(dir, "src", `${p.name}.ts`)))!;
        const { tree } = await readTreeFile(file, project, SyntaxKind, facts);
        const interpreter = new Interpreter(SyntaxKind, new Map([[file.fileName, tree]]));
        const { findings, unchecked } = new Lookups(interpreter, new TreeRules(interpreter), undefined, []).check(tree);
        // The key of a lookup is the first one after it
        const keyAt = (end: number): string => /hits\.add\("(q\d+)"\)/.exec(p.source.slice(end))![1]!;
        said.set(p.source, { reported: new Set(findings.map((f) => keyAt(f.node.end))), unchecked: unchecked.map((u) => `${u.why} ${u.selector}`) });
      }
    } finally {
      await api.close();
    }
  }, 120_000);
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  test(NAME, async () => {
    const programs: Program[] = [];
    checkProperty(NAME, { runs: RUNS, generate, check: (p) => { programs.push(p); } });
    const count = { reported: 0, found: 0 };
    for (const p of programs) {
      try {
        const { reported, unchecked } = said.get(p.source)!;
        expect(unchecked).toEqual([]);
        const hits = await run(p);
        const shown = (keys: Iterable<string>): string[] => [...keys].map((k) => `${k} ${p.queries.find((q) => q.key === k)!.selector}`);
        expect(shown([...hits].filter((k) => reported.has(k))), "reported, but it found something").toEqual([]);
        expect(shown(p.queries.filter((q) => q.simple && !reported.has(q.key) && !hits.has(q.key)).map((q) => q.key)), "never found anything, but isn't reported").toEqual([]);
        count.reported += reported.size;
        count.found += hits.size;
      } catch (error) {
        throw new Error(`${p.name} (replay: FIA_FUZZ_SEED=${p.name.slice(5)} FIA_FUZZ_RUNS=1 bun test -t "${NAME}")\n${p.source}\n${String(error)}`);
      }
    }
    // Both happen often enough for this to mean something
    if (programs.length >= RUNS) {
      expect(count.reported).toBeGreaterThan(programs.length);
      expect(count.found).toBeGreaterThan(programs.length);
    }
  }, 120_000);

  /** Show a page in each state, press everything in it, and return the lookups that found something. */
  async function run(p: Program): Promise<ReadonlySet<string>> {
    const hits = new Set<string>();
    const at = { show: true, shut: false, cases: [] as boolean[], rows: [{ key: "x", n: 0, kind: "a" }, { key: "y", n: 1, kind: "b" }], n: 0, text: "text", undo: [] as (() => void)[] };
    const js = new Bun.Transpiler({ loader: "ts" }).transformSync(p.source.replace(/^import .*$/m, "").replace(/^body\(.*$/m, "").replace(/^export /gm, ""));
    // mount() empties what it mounts into: each has a place of its own, so that every button can be pressed
    const mount = (component: () => HTMLElement): (() => void) => fia.mount(component, document.body.appendChild(document.createElement("main")));
    const page = new Function("fia", "at", "hits", `const { Each, Match, Portal, Show, article, aside, button, closest, mount, query, queryAll, section, span } = fia;\n${js}\nreturn { App, find };`)({ ...fia, mount }, at, hits) as { App: () => void; find: () => void };
    for (let state = 0; state < 2 ** (MATCHES + 2); state++) {
      at.show = (state & 1) === 0;
      at.cases = Array.from({ length: MATCHES }, (_, i) => (state & (2 << i)) === 0);
      at.shut = (state & (2 << MATCHES)) !== 0;
      const ui = render(page.App);
      await new Promise((done) => setTimeout(done, 0)); // onMount
      page.find();
      for (const el of document.querySelectorAll<HTMLElement>("body *")) el.click();
      for (at.n of [0, 1]) page.find();
      for (const undo of at.undo.splice(0)) undo();
      ui.dispose();
      document.body.replaceChildren();
    }
    return hits;
  }
});
