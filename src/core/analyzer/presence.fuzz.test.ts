/**
 * Property test: what W127, W128 and W129 say about when elements are on the
 * page is so, in every order the code can run in.
 *
 * Random pages make elements, take them away, put them back, change them and
 * look for them: at once, in functions, in a loop or a branch, after an
 * `await`, in microtasks, promises, frames, timers, `onMount` and handlers,
 * inside `Show` and in effects. Each page then runs many times. Timers, frames
 * and clicks come in any order the specifications allow, and every condition
 * may go either way. Then:
 *
 * - a lookup that is reported (W127) never found anything
 * - without the calls that are reported as too early (W128) the page looks the
 *   same all along, and every lookup finds the same
 * - what is done with a removed element (W129) is done with one that isn't on
 *   the page then, nor at any time after it
 * - the check isn't vague: of the lookups that never find anything, it reports
 *   a good part
 */

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join, resolve } from "path";
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import * as fia from "../mod";
import { checkProperty, resetDom, rng, type Rng } from "../../testing/mod";
import { lifeProblems } from "./presence";
import { Lookups } from "./query-rules";
import { Interpreter } from "./render-tree";
import { TypeFacts, readTreeFile } from "./tree-file";
import { TreeRules } from "./tree-rules";

const TAGS = ["section", "article", "aside", "nav"] as const;
/** What is in scope where a line is written. */
interface Scope {
  /** Variables with an element in them. */
  readonly els: readonly string[];
  /** Those of them that code may give another one. */
  readonly lets: readonly string[];
  /** Functions that take nothing, and async ones. */
  readonly fns: readonly string[];
  readonly waits: readonly string[];
  readonly signals: readonly string[];
  readonly depth: number;
  /** Whether `await` and `return` may be used. */
  readonly inAsync: boolean;
  readonly inFn: boolean;
  /** The name of `onMount` here. */
  readonly onMount: string | undefined;
  /** Whether Fia renders here: elsewhere, an element goes to the end of the body. */
  readonly renders: boolean;
}

class Writer {
  private readonly r: Rng;
  private count = 0;
  private left = 26;
  /** The ids and tags there are so far, and some there aren't. */
  private readonly ids: string[] = [];
  readonly lookups: string[] = [];
  constructor(r: Rng) { this.r = r; }

  private name(prefix: string): string { return `${prefix}${this.count++}`; }
  private block(at: Scope, lines = 1 + this.r.int(3)): string {
    let scope = at;
    const out: string[] = [];
    for (let i = 0; i < lines && this.left > 0; i++) {
      const [line, next] = this.line(scope);
      out.push(line);
      scope = next;
    }
    return out.join("\n");
  }

  private lookup(at: Scope): string {
    const { r } = this;
    const key = this.name("q");
    this.lookups.push(key);
    const selector = this.ids.length > 0 && r.bool(0.75) ? `#${r.pick(this.ids)}` : r.pick(TAGS);
    const from = at.els.length > 0 && r.bool(0.12) ? `, ${r.pick(at.els)}` : "";
    return r.bool(0.2) ? `{ const all = queryAll("${selector}"${from}); if (all.ok && all.value.length > 0) hits.add("${key}"); }` : `if (query("${selector}"${from}).ok) hits.add("${key}");`;
  }
  /** Something done with an element. */
  private act(at: Scope): string {
    const { r } = this;
    if (at.els.length === 0) return this.lookup(at);
    // The one made last, more often than not
    const el = r.bool(0.5) ? at.els[at.els.length - 1]! : r.pick(at.els);
    const other = r.pick(at.els);
    return r.weighted<() => string>([
      [12, () => `${el}.remove();`],
      [5, () => `${el}.remove();\n${this.use(el)}`],
      [2, () => `hide(${el});`],
      [1, () => `${el}.replaceChildren();`],
      [1, () => `${el}.textContent = "t${this.count++}";`],
      [1, () => `${el}.parentNode?.removeChild(${el});`],
      [1, () => `${el}.replaceWith("gone");`],
      [1, () => (el === other ? `${el}.remove();` : `${el}.replaceWith(${other});`)],
      [2, () => `document.body.append(${el});`],
      [2, () => (el === other ? `document.body.prepend(${el});` : `${other}.append(${el});`)],
      [1, () => (el === other ? `${el}.before("b");` : `${other}.${r.pick(["before", "after"])}(${el});`)],
      [3, () => `${el}.append("t${this.count++}");`],
      [2, () => `paint(${el});`],
      [2, () => `${el}.title = "t${this.count++}";`],
      [2, () => `${el}.classList.add("c${this.count++}");`],
      [1, () => `log(${el}.outerHTML);`],
      [2, () => `log(String(${el}.${r.pick(["title", "isConnected", "children.length", "getClientRects().length"])}));`],
      [1, () => `${el}.addEventListener("click", () => {});`],
      [1, () => `${el}.onclick = null;`],
      [5, () => this.goThrough(el, at)],
      [1, () => `${el}.click();`],
      [1, () => `give(${el});`],
      [1, () => `kept.push(${el});`],
      [1, () => `for (const k of kept) document.body.append(k);`],
      [1, () => `document.body.append(${el}.cloneNode(true));`],
      [1, () => `for (const m of [${el}, ${other}]) m.remove();`],
      [1, () => {
        const key = this.name("q");
        this.lookups.push(key);
        return `{ const found = query("#${this.ids.length > 0 ? r.pick(this.ids) : "x"}"); if (found.ok) { hits.add("${key}"); found.value.remove(); } }`;
      }],
    ])();
  }
  /** What `query()` or `queryAll()` finds in an element is taken away, changed or put somewhere. */
  private goThrough(el: string, at: Scope): string {
    const { r } = this;
    const [all, x] = [this.name("all"), this.name("x")];
    const selector = this.ids.length > 0 && r.bool(0.3) ? `#${r.pick(this.ids)}` : r.pick([...TAGS, "section, nav"]);
    const act = r.weighted<string>([[6, `${x}.remove();`], [1, `${x}.parentElement?.removeChild(${x});`], [1, `${x}.title = "t${this.count++}";`], [1, `document.body.append(${x});`], [1, `${x}.remove();\n${x}.title = "t${this.count++}";`], [1, `${r.pick(at.els)}.append(${x});`]]);
    if (r.bool(0.25)) return `{ const ${all} = query("${selector}", ${el}); if (${all}.ok) { const ${x} = ${all}.value; ${act} } }`;
    const before = r.bool(0.15) ? `${all}.value.${r.pick(["reverse", "shift", "pop"])}();` : "";
    const some = r.bool(0.6) ? `if (i === ${r.int(2)}) { ${act} }` : r.bool(0.15) ? `if (Math.random() < 0.5) { ${act} }` : act;
    return `{ ${r.pick(["const", "let"])} ${all} = queryAll("${selector}", ${el}); if (${all}.ok) { ${before} ${r.bool(0.75) ? `${all}.value.forEach((${x}, i) => { void i; ${some} });` : `let i = 0; for (const ${x} of ${all}.value) { ${some} i++;${r.bool(0.2) ? ` if (${r.pick(["i === 1", "Math.random() < 0.5"])}) ${r.pick(["break", "continue"])};` : ""} }`} } }`;
  }
  /** Something read from an element, changed in it or put in it. */
  private use(el: string): string {
    return this.r.pick([`log(${el}.title);`, `${el}.title = "t${this.count++}";`, `${el}.append("t${this.count++}");`, `${el}.addEventListener("click", () => {});`, `log(String(${el}.isConnected));`, `void query("nav", ${el}).ok;`]);
  }
  /** An element with a few others in it, some of which a lookup in it finds and takes away, and then all of them are used. */
  private family(at: Scope): string {
    const { r } = this;
    const self = this.name("s");
    const inner: Scope = { ...at, els: [...at.els, self], depth: at.depth + 1, onMount: undefined, renders: true, inAsync: false, inFn: true };
    const own: string[] = [];
    const out: string[] = [];
    for (let i = 1 + r.int(3); i > 0; i--) {
      const el = this.name("e");
      this.ids.push(el);
      const children = r.bool(0.25) ? `, () => {\n${r.pick(TAGS)}({ id: "${this.name("i")}" });\n}` : "";
      out.push(`${r.bool(0.12) ? "if (Math.random() < 0.5) " : ""}${r.pick(TAGS)}({ id: "${this.name("i")}" });`, `const ${el} = ${r.pick(TAGS.slice(0, 2))}({ id: "${el}" }${children});`);
      own.push(el);
    }
    const scope: Scope = { ...inner, els: [...inner.els, ...own] };
    const noise = (): void => { if (r.bool(0.35)) out.push(this.line(scope)[0]); };
    noise();
    out.push(this.goThrough(self, scope));
    noise();
    if (r.bool(0.45)) out.push(this.goThrough(self, scope));
    for (const el of own) if (r.bool(0.8)) out.push(r.bool(0.2) ? `setTimeout(() => {\n${this.use(el)}\n}, 10);` : this.use(el));
    return `${r.pick(TAGS)}({ id: "${this.name("i")}" }, (${self}: HTMLElement) => {\n${out.join("\n")}\n});`;
  }
  private make(at: Scope): [string, Scope] {
    const { r } = this;
    const el = this.name("e");
    const named = r.bool(0.75);
    // Some ids are used twice
    const id = this.ids.length > 0 && r.bool(0.15) ? r.pick(this.ids) : el;
    this.ids.push(id);
    const handler = r.bool(0.15) ? `, onclick: () => {\n${this.block(this.inside(at))}\n}` : "";
    const self = this.name("s");
    const onMount = this.name("m");
    const inner = at.depth < 4 && r.bool(0.6) ? `, (${self}: HTMLElement, ${onMount}) => {\n${this.block({ ...at, els: [...at.els, self], depth: at.depth + 1, onMount, renders: true, inAsync: false, inFn: true })}\n}` : "";
    const call = `${r.pick(TAGS)}({ id: "${id}"${handler} }${inner})`;
    if (r.bool(0.08)) {
      const made = `const ${el} = document.createElement("${r.pick(TAGS)}");`;
      return [made, { ...at, els: [...at.els, el] }];
    }
    const changes = r.bool(0.25);
    return [`${named ? `${changes ? `let ${el}: HTMLElement` : `const ${el}`} = ` : ""}${call};`, named ? { ...at, els: [...at.els, el], lets: changes ? [...at.lets, el] : at.lets } : at];
  }
  /** The scope in a callback that runs when nothing is being rendered. */
  private inside(at: Scope): Scope { return { ...at, depth: at.depth + 1, inAsync: false, inFn: true, onMount: undefined, renders: false }; }

  private line(at: Scope): [string, Scope] {
    const { r } = this;
    this.left--;
    const deep = at.depth >= 4;
    const same = (line: string): [string, Scope] => [line, at];
    return r.weighted<() => [string, Scope]>([
      [7, () => this.make(at)],
      [8, () => same(this.act(at))],
      [7, () => same(this.lookup(at))],
      [deep ? 0 : 3, () => same(this.family(at))],
      [deep ? 0 : 1, () => same(`if (Math.random() < 0.5) {\n${this.block(at)}\n}${r.bool(0.4) ? ` else {\n${this.block(at)}\n}` : ""}`)],
      [deep ? 0 : 0.7, () => same(`for (let i = 0; i < 2; i++) {\n${this.block(at)}\n}`)],
      [deep ? 0 : 0.5, () => same(`[1, 2].forEach(() => {\n${this.block({ ...at, inAsync: false, inFn: true })}\n});`)],
      [deep ? 0 : 0.4, () => same(`try {\n${this.block(at)}\nif (Math.random() < 0.3) throw new Error("x");\n${this.block(at)}\n} catch { log("caught"); }`)],
      [at.inFn ? 0.5 : 0, () => same("if (Math.random() < 0.4) return;")],
      [deep ? 0 : 2, () => same(`queueMicrotask(() => {\n${this.block(this.inside(at))}\n});`)],
      [deep ? 0 : 2.5, () => {
        const timer = `setTimeout(() => {\n${this.block(this.inside(at))}\n}, ${r.pick([0, 10, 10, 20])});`;
        if (r.bool(0.75)) return same(timer);
        const id = this.name("t");
        return same(`const ${id} = ${timer}\nif (Math.random() < 0.5) clearTimeout(${id});`);
      }],
      [deep ? 0 : 1.5, () => same(`requestAnimationFrame(() => {\n${this.block(this.inside(at))}\n});`)],
      [deep ? 0 : 1, () => same(`void Promise.resolve().then(() => {\n${this.block(this.inside(at))}\n})${r.bool() ? `.${r.pick(["then", "finally"])}(() => {\n${this.block(this.inside(at))}\n})` : ""};`)],
      [deep || at.onMount === undefined ? 0 : 1, () => same(`${at.onMount}(() => {\n${this.block(this.inside(at))}\n});`)],
      [deep ? 0 : 1.5, () => {
        const fn = this.name("f");
        const isAsync = r.bool(0.6);
        const body = this.block({ ...at, depth: at.depth + 1, inAsync: isAsync, inFn: true, onMount: undefined }, 2 + r.int(3));
        return [`${isAsync ? "async " : ""}function ${fn}(): ${isAsync ? "Promise<void>" : "void"} {\n${body}\n}\n${isAsync ? "void " : ""}${fn}();`, isAsync ? { ...at, waits: [...at.waits, fn] } : { ...at, fns: [...at.fns, fn] }];
      }],
      [at.inAsync ? 5 : 0, () => same(r.pick(["await null;", "await Promise.resolve();", "await wait(10);", ...at.waits.flatMap((w) => [`await ${w}();`, `await ${w}();`]), ...(at.waits.length > 1 ? [`await Promise.all([${at.waits[0]}(), ${at.waits[1]}()]);`] : [])]))],
      [at.lets.length > 0 ? 1.5 : 0, () => same(`${r.bool() ? "if (Math.random() < 0.5) " : ""}${r.pick(at.lets)} = ${r.pick(at.els)};`)],
      [at.fns.length > 0 ? 1 : 0, () => same(`${r.pick(at.fns)}();`)],
      [at.waits.length > 0 ? 0.7 : 0, () => same(`void ${r.pick(at.waits)}();`)],
      [deep || !at.renders ? 0 : 1.2, () => {
        const on = this.name("on");
        return [`const ${on} = $(Mut(${r.pick(["true", "Math.random() < 0.5"])}));\nShow(${on}, () => {\n${this.block({ ...at, depth: at.depth + 1, inAsync: false, inFn: true, onMount: undefined })}\n});`, { ...at, signals: [...at.signals, on] }];
      }],
      [at.signals.length > 0 ? 1 : 0, () => { const on = r.pick(at.signals); return same(`${on}.value = !${on}.peek();`); }],
      [deep || at.signals.length === 0 || !at.renders ? 0 : 0.6, () => same(`$e(() => {\nvoid ${r.pick(at.signals)}.value;\n${this.act(at)}\n});`)],
    ])();
  }

  write(): string {
    const at: Scope = { els: [], lets: [], fns: [], waits: [], signals: [], depth: 0, inAsync: false, inFn: false, onMount: undefined, renders: true };
    const content = this.block({ ...at, inFn: true }, 9);
    return [
      `import { $, $e, Mut, Show, article, aside, body, nav, query, queryAll, section } from "${resolve(import.meta.dir, "../mod.ts")}";`,
      "declare const hits: Set<string>;",
      "declare function log(text: string): void;",
      "declare function give(el: HTMLElement): void;",
      "function hide(el: HTMLElement): void { el.remove(); }",
      'function paint(el: HTMLElement): void { el.textContent = "painted"; }',
      "function wait(ms: number): Promise<void> { return new Promise<void>((done) => { setTimeout(done, ms); }); }",
      "const kept: HTMLElement[] = [];",
      `body(() => {\n${content}\n});`,
      this.r.bool(0.4) ? this.block({ ...at, renders: false }, 2) : "",
    ].join("\n");
  }
}

// =============================================================================
// Running a page
// =============================================================================

interface Seen { readonly hits: ReadonlySet<string>; /** What the page shows after each step, and what was logged. */ readonly shows: readonly string[]; /** The elements a reported line uses that are on the page then, or later. */ readonly back: readonly string[] }
interface Waiting { readonly kind: "timer" | "frame"; readonly id: number; readonly delay: number; readonly run: () => void }
type Page = (lib: typeof fia, math: { random(): number }, setTimeout: (run: () => void, delay?: number) => number, clearTimeout: (id: number) => void, requestAnimationFrame: (run: () => void) => number, queueMicrotask: (run: () => void) => void, hits: { add(key: string): void }, gone: (el: Element) => void, log: (text: string) => void, give: (el: HTMLElement) => void) => void;

const compiled = (source: string): Page => {
  const js = new Bun.Transpiler({ loader: "ts" }).transformSync(source.replace(/^import .*$/m, "").replace(/^declare .*$/gm, ""));
  return new Function("fia", "Math", "setTimeout", "clearTimeout", "requestAnimationFrame", "queueMicrotask", "hits", "gone", "log", "give", `const { $, $e, Mut, Show, article, aside, body, nav, query, queryAll, section } = fia;\n${js}`) as Page;
};
/** Call `refused` instead of throwing when the DOM refuses a change: an element can't go inside itself. Gives what undoes this. */
function watchDom(refused: () => void): () => void {
  const undo: (() => void)[] = [];
  const watch = (of: object, names: readonly string[]): void => {
    for (const name of names) {
      const was = Object.getOwnPropertyDescriptor(of, name);
      const method: unknown = was?.value;
      if (was === undefined || typeof method !== "function") continue;
      Object.defineProperty(of, name, { ...was, value(this: Node, ...args: unknown[]): unknown {
        try { return Reflect.apply(method, this, args); } catch { refused(); return args[0]; }
      } });
      undo.push(() => Object.defineProperty(of, name, was));
    }
  };
  watch(Node.prototype, ["appendChild", "insertBefore"]);
  watch(Element.prototype, ["append", "prepend", "before", "after", "replaceWith"]);
  return () => { for (const back of undo) back(); };
}
/** When the microtasks have run. */
const settled = (): Promise<void> => new Promise((done) => { setImmediate(done); });

/** Run a page once. Undefined when the DOM refused something: an element put inside itself. */
async function run(page: Page, seed: number): Promise<Seen | undefined> {
  const r = rng(seed);
  const order = rng(seed + 1);
  const hits = new Set<string>();
  const shows: string[] = [];
  let waiting: Waiting[] = [];
  let count = 0;
  let failed = false;
  const given: HTMLElement[] = [];
  const gone = new Set<Element>();
  const back: string[] = [];
  const look = (): void => { for (const el of gone) if (el.isConnected) back.push(el.outerHTML); };
  const attempt = (body: () => void): void => {
    try { body(); } catch { failed = true; }
  };
  const later = (kind: Waiting["kind"]) => (run: () => void, delay = 0): number => { waiting.push({ kind, id: ++count, delay, run }); return count; };
  const native = globalThis.requestAnimationFrame;
  const soon = (run: () => void): void => queueMicrotask(() => attempt(run));
  globalThis.requestAnimationFrame = (run) => later("frame")(() => run(0)); // onMount's
  const logged = console.error;
  const warned = console.warn;
  console.error = console.warn = () => {};
  resetDom();
  const unwatch = watchDom(() => { failed = true; });
  let dispose = (): void => {};
  try {
    attempt(() => fia.root((end) => {
      dispose = end;
      page(fia, { random: () => r.next() }, later("timer"), (id) => { waiting = waiting.filter((w) => w.id !== id); }, later("frame"), soon, hits, (el) => { gone.add(el); look(); }, (text) => shows.push(text), (el) => given.push(el));
    }));
    await settled();
    look();
    shows.push(document.body.innerHTML);
    for (let step = 0; step < 40 && !failed; step++) {
      // A timer waits for those started before it with as much time or less, and a frame for the ones before it
      const next = waiting.filter((w, i) => !waiting.slice(0, i).some((v) => v.kind === w.kind && v.delay <= w.delay));
      const clicks = step < 30 ? [...document.querySelectorAll<HTMLElement>("body *")] : [];
      if (next.length === 0 && (clicks.length === 0 || order.bool(0.3))) break;
      if (given.length > 0 && order.bool(0.3)) attempt(() => document.body.append(order.pick(given)));
      else if (next.length === 0 || (clicks.length > 0 && order.bool(0.25))) attempt(() => order.pick(clicks).click());
      else {
        const now = order.pick(next);
        waiting = waiting.filter((w) => w !== now);
        attempt(now.run);
      }
      await settled();
      look();
      shows.push(document.body.innerHTML);
    }
  } finally {
    try { dispose(); } catch { failed = true; }
    await settled();
    unwatch();
    globalThis.requestAnimationFrame = native;
    console.error = logged;
    console.warn = warned;
    resetDom();
  }
  return failed ? undefined : { hits, shows, back };
}

// =============================================================================

interface Program { readonly name: string; readonly source: string; readonly lookups: readonly string[] }
interface Said { readonly reported: ReadonlySet<string>; /** The page, which also says which elements the reported lines use. */ readonly page: string; /** The page without the calls that are said to do nothing. */ readonly without: string | undefined; readonly codes: readonly string[] }
/** A deep run (`FIA_FUZZ_SCALE`) multiplies fewer: each page runs many times. */
const RUNS = Number(process.env["FIA_FUZZ_SCALE"] ?? 1) > 10 ? 25 : 80;
const ORDERS = 24;
const NAME = "property: what W127, W128 and W129 report is so in every order the page can run in";

describe("W127, W128 and W129 (property)", () => {
  let dir = "";
  const said = new Map<string, Said>();
  const generate = (r: Rng): Program => {
    const w = new Writer(r);
    return { name: `case-${r.seed}`, source: w.write(), lookups: w.lookups };
  };

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), "fia-presence-"));
    mkdirSync(join(dir, "src"));
    const programs: Program[] = [];
    checkProperty(NAME, { runs: RUNS, generate, check: (p) => { programs.push(p); } });
    writeFileSync(join(dir, "tsconfig.json"), JSON.stringify({
      compilerOptions: { strict: true, target: "ES2024", module: "ESNext", moduleResolution: "bundler", lib: ["ES2024", "DOM", "DOM.Iterable"], types: [], noEmit: true, skipLibCheck: true, allowImportingTsExtensions: true },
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
        const rules = new TreeRules(interpreter);
        const { findings } = new Lookups(interpreter, rules, undefined, []).check(tree);
        rules.check(tree);
        const useless = lifeProblems(tree, interpreter);
        // The key of a lookup is the first one after it, on its line; what goes through the elements it finds has none
        const keyAt = (end: number): string => /^[^\n]*?hits\.add\("(q\d+)"\)/.exec(p.source.slice(end))?.[1] ?? "";
        let without = p.source;
        const early = useless.filter((f) => f.code === "W128");
        const edits = useless.filter((f) => f.code === "W129").flatMap(({ node }) => {
          const text = node.getText(file);
          const el = /^query(?:All)?\(.*, (\w+)\)$/.exec(text)?.[1] ?? /^\w+/.exec(text)![0];
          return [{ at: node.end, text: ")" }, { at: node.getStart(file), text: `(gone(${el}), ` }];
        });
        let marked = p.source;
        for (const { at, text } of edits.sort((a, b) => b.at - a.at)) marked = marked.slice(0, at) + text + marked.slice(at);
        // (a function that does more than what is reported is left in)
        for (const { node } of [...early].sort((a, b) => b.node.end - a.node.end)) if (!/^f\d/.test(node.getText(file))) without = `${without.slice(0, node.getStart(file))}void 0${without.slice(node.end)}`;
        said.set(p.source, { reported: new Set(findings.map((f) => keyAt(f.node.end))), page: marked, without: early.length > 0 ? without : undefined, codes: [...findings, ...useless].map((f) => f.code) });
      }
    } finally {
      await api.close();
    }
  }, 120_000);
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  test(NAME, async () => {
    const programs: Program[] = [];
    checkProperty(NAME, { runs: RUNS, generate, check: (p) => { programs.push(p); } });
    const count = { W124: 0, W127: 0, W128: 0, W129: 0, never: 0, ran: 0 };
    for (const p of programs) {
      const { reported, page: marked, without, codes } = said.get(p.source)!;
      const fail = (what: string): never => {
        throw new Error(`${p.name} (replay: FIA_FUZZ_SEED=${p.name.slice(5)} FIA_FUZZ_RUNS=1 bun test -t "${NAME}")\n${what}\n${p.source}`);
      };
      for (const code of codes) count[code as "W127"]++;
      const page = compiled(marked);
      const less = without === undefined ? undefined : compiled(without);
      const hits = new Set<string>();
      let runs = 0;
      for (let seed = 1; seed <= ORDERS; seed++) {
        const seen = await run(page, seed * 7919);
        if (seen === undefined) continue;
        runs++;
        if (seen.back.length > 0) fail(`what is reported uses an element that is on the page, or comes back to it (order ${seed}): ${seen.back[0]}\n${marked}\n---`);
        for (const key of seen.hits) {
          if (reported.has(key)) fail(`${key} is reported, but it found something (order ${seed})`);
          hits.add(key);
        }
        if (less === undefined) continue;
        const other = await run(less, seed * 7919);
        if (other === undefined) continue;
        const at = seen.shows.findIndex((s, i) => s !== other.shows[i]);
        if (at !== -1) fail(`without what is reported, the page is another one (order ${seed}, step ${at}):\n${seen.shows[at]}\n${other.shows[at]}\n${without}\n---`);
        if ([...seen.hits].join() !== [...other.hits].join()) fail(`without what is reported, lookups find something else (order ${seed})`);
      }
      count.ran += runs;
      if (runs > ORDERS / 2) count.never += p.lookups.filter((k) => !hits.has(k)).length;
    }
    if (process.env["FIA_FUZZ_SHOW"] !== undefined) console.log(count, programs.length);
    // All three happen often enough for this to mean something
    if (process.env["FIA_FUZZ_SEED"] === undefined && process.env["FIA_FUZZ_RUNS"] === undefined) {
      expect(count.ran).toBeGreaterThan((programs.length * ORDERS) / 2);
      expect(count.W127).toBeGreaterThan(count.never / 4);
      expect(count.W128).toBeGreaterThan(programs.length / 20);
      expect(count.W129).toBeGreaterThan(programs.length / 20);
    }
  }, 120_000);
});
