/**
 * Property test: the event model says who hears an event, and they do.
 *
 * Random components put handlers on HTML and SVG elements in every way Fia
 * has: `on*` props, `button(text, handler)`, `addEventListener` while
 * rendering or in `onMount`, capturing or not, handed down to a component, or
 * inside a `Portal`. Some stop their event, always or only at times. The model
 * predicts from the source who hears each event type from each element; then
 * the component runs, a real event is dispatched at every element, and:
 *
 * - a handler predicted to always run did, and one predicted never to run didn't
 * - handlers ran in the predicted order
 * - the model isn't vague: it says "maybe" only when some handler stops its
 *   event only at times
 */

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join, resolve } from "path";
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import * as fia from "../mod";
import { checkProperty, render, type Rng } from "../../testing/mod";
import { DELEGATED, bubbles } from "./event-data";
import { deliver, layOut, listenersOf, stopsOf, type Listener } from "./event-rules";
import { Interpreter, type FnNode, type HandlerStep, type RenderNode } from "./render-tree";
import { TypeFacts, readTreeFile } from "./tree-file";

const TYPES = ["click", "keydown", "focusin", "submit", "input", "focus", "wheel", "mouseenter", "pointerdown"] as const;

/** A random program: `App()` renders elements with ids, whose handlers call `log(id)`. */
class Writer {
  private readonly r: Rng;
  private elements = 0;
  private handlers = 0;
  /** Whether some handler stops its event only at times. */
  uneven = false;
  constructor(r: Rng) { this.r = r; }

  private handler(): string {
    const id = `h${this.handlers++}`;
    const stop = this.r.weighted([[7, ""], [2, " e.stopPropagation();"], [1, " e.stopImmediatePropagation();"], [1, " if (at.times) e.stopPropagation();"], [1, " quiet(e);"]] as const);
    if (stop.includes("at.times")) this.uneven = true;
    return `(e: Event) => { log("${id}");${stop} }`;
  }
  private attrs(chance = 0.18): string {
    const props = [`"data-n": "n${this.elements++}"`];
    for (const type of this.r.subset(TYPES, chance)) props.push(`on${type}: ${this.handler()}`);
    return `{ ${props.join(", ")} }`;
  }
  private native(): string {
    const type = this.r.bool() ? "click" : this.r.pick(TYPES);
    const options = this.r.pick(["", "", ", true", ", { capture: true }", ", { passive: true }"]);
    const add = `el.addEventListener("${type}", ${this.handler()}${options});`;
    return this.r.bool(0.3) ? `onMount(() => { ${add} });` : add;
  }
  private children(depth: number): string {
    return Array.from({ length: depth === 0 ? 2 : this.r.int(3) }, () => this.node(depth + 1)).join("\n");
  }
  private node(depth: number): string {
    const { r } = this;
    if (depth > 4) return `span(${this.attrs()});`;
    return r.weighted<() => string>([
      [5, () => {
        const attrs = this.attrs();
        const native = Array.from({ length: r.int(3) === 0 ? 1 + r.int(2) : 0 }, () => this.native()).join("\n");
        return `${r.pick(["div", "section", "form", "label"])}(${attrs}, (el, onMount) => {\n${native}\n${this.children(depth)}\n});`;
      }],
      [2, () => `button("Go", ${this.attrs(0.3)}${r.bool() ? `, ${this.handler()}` : ""});`],
      [1, () => `input(${this.attrs()});`],
      [2, () => `svg(${this.attrs(0.3)}, () => {\n${Array.from({ length: r.int(3) }, () => `svgG(${this.attrs(0.3)}, () => { svgCircle(${this.attrs(0.3)}); });`).join("\n")}\n});`],
      [1, () => `Portal(document.body, () => {\n${this.children(depth)}\n});`],
      [2, () => {
        const inner = this.children(depth);
        return `Panel("n${this.elements++}", ${this.handler()}, () => {\n${inner}\n});`;
      }],
    ])();
  }
  write(): string {
    const body = this.children(0);
    return [
      `import { Portal, button, div, form, input, label, section, span, svg, svgCircle, svgG } from "${resolve(import.meta.dir, "../mod.ts")}";`,
      "declare const at: { times: boolean };",
      "declare function log(id: string): void;",
      "function quiet(event: Event) { event.stopPropagation(); }",
      `function Panel(id: string, onPress: (e: Event) => void, children: () => void) {\n  section({ "data-n": id, onclick: onPress }, () => { children(); });\n}`,
      `export function App(): void {\n${body}\n}`,
    ].join("\n");
  }
}

interface Program { readonly name: string; readonly source: string; readonly uneven: boolean }
const RUNS = 40;
const NAME = "property: events reach the handlers the model says they do";

describe("event model (property)", () => {
  let dir = "";
  const trees = new Map<string, { nodes: readonly RenderNode[]; interpreter: Interpreter }>();
  const generate = (r: Rng): Program => {
    const w = new Writer(r);
    const source = w.write();
    return { name: `case-${r.seed}`, source, uneven: w.uneven };
  };

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), "fia-events-"));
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
      const facts = new TypeFacts(project, SyntaxKind);
      for (const p of programs) {
        const file = (await project.program.getSourceFile(join(dir, "src", `${p.name}.ts`)))!;
        const { tree } = await readTreeFile(file, project, SyntaxKind, facts);
        const interpreter = new Interpreter(SyntaxKind, new Map([[file.fileName, tree]]));
        const app = [...tree.decls.values()].find((n) => /^export function App/.test(n.getText(file)));
        trees.set(p.source, { nodes: interpreter.renderFunction(tree, app as FnNode), interpreter });
      }
    } finally {
      await api.close();
    }
  }, 120_000);
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  test(NAME, async () => {
    const runs: { p: Program; go: () => Promise<void> }[] = [];
    checkProperty(NAME, { runs: RUNS, generate, check: (p) => { runs.push({ p, go: () => compare(p) }); } });
    for (const { p, go } of runs) {
      try {
        await go();
      } catch (error) {
        throw new Error(`${p.name} (replay: FIA_FUZZ_SEED=${p.name.slice(5)} FIA_FUZZ_RUNS=1 bun test -t "${NAME}")\n${p.source}\n${String(error)}`);
      }
    }
  }, 120_000);

  /** Dispatch every event at every element, and compare who heard it with the model. */
  async function compare(p: Program): Promise<void> {
    const { nodes, interpreter } = trees.get(p.source)!;
    const places = layOut(nodes);
    const listeners = listenersOf(places);
    const traces = new Map<Listener, readonly HandlerStep[]>();
    for (const l of listeners) traces.set(l, l.handlers.flatMap((h) => interpreter.trace(h)));
    const stops = stopsOf((l) => traces.get(l)!);
    const idOf = (l: Listener): string => /log\("(h\d+)"\)/.exec(l.handlers[0]!.node.getText(l.handlers[0]!.file.file))![1]!;

    const at = { times: false };
    let heard: string[] = [];
    const js = new Bun.Transpiler({ loader: "ts" }).transformSync(p.source.replace(/^import .*$/m, "").replace(/^export /gm, ""));
    const app = new Function("fia", "at", "log", `const { Portal, button, div, form, input, label, section, span, svg, svgCircle, svgG } = fia;\n${js}\nreturn App;`)(fia, at, (id: string) => heard.push(id)) as () => void;
    const ui = render(app);
    await new Promise((done) => setTimeout(done, 0)); // onMount

    let compared = 0;
    for (const place of places) {
      const id = place.el.attrs.get("data-n")?.value;
      const el = id?.k === "lit" ? document.querySelector(`[data-n="${String(id.v)}"]`) : null;
      expect(el, `the page has no element ${JSON.stringify(id)}`).not.toBeNull();
      for (const type of TYPES) {
        const { heard: said } = deliver(type, place, listeners, stops);
        const always = [...said].filter(([, sure]) => sure).map(([l]) => idOf(l));
        const order = [...said.keys()].map(idOf);
        if (!p.uneven) expect(always).toEqual(order);
        for (at.times of [false, true]) {
          heard = [];
          const event = new Event(type, { bubbles: bubbles(type), cancelable: true });
          // The DOM standard has it set the stop propagation flag too; happy-dom doesn't
          const immediate = event.stopImmediatePropagation.bind(event);
          event.stopImmediatePropagation = () => { event.stopPropagation(); immediate(); };
          el!.dispatchEvent(event);
          const what = `${type} on ${JSON.stringify(id)}, at.times=${at.times}`;
          expect(heard.filter((h) => !order.includes(h)), `${what}: heard, but predicted never to`).toEqual([]);
          expect(always.filter((h) => !heard.includes(h)), `${what}: predicted to always hear it, but didn't`).toEqual([]);
          expect(heard, `${what}: order`).toEqual(order.filter((h) => heard.includes(h)));
          compared++;
        }
      }
    }
    expect(compared).toBe(places.length * TYPES.length * 2);
    ui.dispose();
  }
});

test("the model delegates the events Fia does", async () => {
  const source = await Bun.file(resolve(import.meta.dir, "../events/events.ts")).text();
  const list = /DELEGATED_EVENTS = new Set\(\[([\s\S]*?)\]\)/.exec(source)![1]!;
  expect([...DELEGATED].sort()).toEqual([...list.matchAll(/"(\w+)"/g)].map((m) => m[1]!).sort());
});
