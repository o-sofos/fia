/**
 * Property test: if `fia-analyzer` finds nothing, the page has no accessibility
 * mistake that the source decides.
 *
 * Random components mix correct patterns (labelled fields, delegated clicks,
 * widgets with their keys) with mistakes, through components, branches and
 * lists. Each program is checked, then rendered in every state it has:
 *
 * - `audit()` finds nothing in a program the check accepts. W219 is left out:
 *   the audit can't see that two handlers do the same, and the next line can
 * - whatever a click anywhere on such a page does, a key press does too
 * - the check accepts every program written without a mistake, and no other
 */

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join, resolve } from "path";
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import * as fia from "../mod";
import { $, Mut } from "../reactivity/reactivity";
import { audit } from "../a11y/audit";
import { checkProperty, render, type Rng } from "../../testing/mod";
import { check } from "./analyzer";

const IMPORTS = "$, Mut, Each, Portal, Show, a, article, button, div, h1, h2, h3, img, input, label, li, nav, p, section, select, option, span, svg, svgPath, table, tbody, td, th, thead, tr, ul";

/** A random program: `App()` renders a page part whose handlers call `log(what)`. */
class Writer {
  private readonly r: Rng;
  /** How often a pattern is written wrong. */
  private readonly wrong: number;
  private id = 0;
  private level = 1;
  /** Whether something was written wrong. */
  mistakes = 0;
  constructor(r: Rng) { this.r = r; this.wrong = r.bool(0.4) ? 0 : 0.12; }

  /** Whether to write the next pattern right. */
  private right(): boolean {
    const ok = this.wrong === 0 || !this.r.bool(this.wrong);
    if (!ok) this.mistakes++;
    return ok;
  }
  private next(): string { return `x${this.id++}`; }
  /** Text that is always there; or, written wrong, only at times. */
  private text(): string {
    return this.right()
      ? this.r.pick(['"Save"', "text", "NAMES[0] ?? \"none\"", '(flag ? "Open" : "Closed")', "`Item ${text}`", "LABELS.more", '(extra ?? "More")'])
      : this.r.pick(['""', '(flag ? "Open" : "")', '(extra ?? "")']);
  }
  private log(what = this.next()): string { return `() => log("${what}")`; }
  private icon(): string { return `svg({ ariaHidden: true, viewBox: "0 0 9 9" }, () => { svgPath({ d: "M0 0h9" }); });`; }

  private body(depth: number): string {
    return Array.from({ length: depth === 0 ? 5 : 1 + this.r.int(2) }, () => this.node(depth + 1)).join("\n");
  }
  private node(depth: number): string {
    const { r } = this;
    const leaf: [number, () => string][] = [
      [2, () => `p(${r.pick(['"Words"', "text"])});`],
      [3, () => `button(${this.text()}, ${this.log()});`],
      [2, () => `button({ onclick: ${this.log()}${this.right() ? `, ariaLabel: ${this.text()}` : ""} }, () => { ${this.icon()} });`],
      [2, () => `a("/x", ${this.text()});`],
      [1, () => `a({ href: "/x" }, () => { img({ src: "a.png", alt: ${this.right() ? '"Home"' : '""'} }); });`],
      [1, () => (this.right() ? `img("a.png", ${r.pick(['""', '"A lake"'])});` : `img("a.png", "photo.jpg");`)],
      [3, () => this.field()],
      [1, () => {
        const up = this.level > 1 || this.right() ? 1 + r.int(this.level) : 3; // h1, then h3
        this.level = Math.min(3, Math.max(2, up));
        return `h${this.level}(${this.text()});`;
      }],
      [1, () => `table(() => { ${this.right() ? 'thead(() => { tr(() => { th("Name"); }); });' : ""} tbody(() => { Each(() => NAMES, (name) => { tr(() => { td(name); }); }); }); });`],
      [3, () => this.press()],
      [3, () => this.list()],
      [1, () => this.tabs()],
      [1, () => `svg({ ${this.right() ? 'role: "img", ariaLabel: "Chart"' : ""} }, () => { svgPath({ d: "M0 0h9" }); });`],
      [1, () => { const id = this.next(); return `input({ ariaLabel: "City", ariaDescribedBy: "${this.right() ? id : "gone"}" });\np("Where you live", { id: "${id}" });`; }],
    ];
    if (depth > 3) return r.weighted(leaf)();
    return r.weighted<() => string>([
      ...leaf,
      [2, () => `div(() => {\n${this.body(depth)}\n});`],
      [2, () => `section(() => {\n${this.body(depth)}\n});`],
      // Headings in a branch would make the order depend on it
      [1, () => { const { level } = this; this.level = 99; const s = `Show(on, () => {\n${this.plain()}\n});`; this.level = level; return s; }],
      [1, () => `if (flag) {\n${this.plain()}\n}`],
      [1, () => `Field(${this.text()}, () => { input(); });`],
      [2, () => {
        const what = this.next();
        const inner = this.right() ? `button("Open");` : r.pick([`p("Read more");`, `if (flag) button("Open");`, `button("Delete", ${this.log()});`]);
        return `Card(${r.pick(['"Save"', "text"])}, ${this.log(what)}, () => { ${inner} });`;
      }],
      [1, () => `nav({ ariaLabel: "${this.next()}" }, () => { a("/a", "A"); });`],
      [1, () => `div({ ariaHidden: true }, () => { ${this.right() ? 'span("×");' : `button("Hidden", ${this.log()});`} });`],
      [1, () => `Portal(document.body, () => { button(${this.text()}, ${this.log()}); });`],
    ])();
  }
  private plain(): string { return this.r.bool() ? `button(${this.text()}, ${this.log()});` : this.press(); }

  private field(): string {
    const { r } = this;
    if (!this.right()) return r.pick(["input();", 'input({ placeholder: "Name" });', `label("Name", { htmlFor: "nowhere" });\ninput({ id: "${this.next()}" });`, `select(() => { option("A"); });`]);
    const id = this.next();
    return r.pick([
      () => `label(() => { span(${this.text()}); input(); });`,
      () => `label("Name", { htmlFor: "${id}" });\ninput({ id: "${id}" });`,
      () => `p("Name", { id: "${id}" });\ninput({ ariaLabelledBy: "${id}" });`,
      () => `input({ ariaLabel: ${this.text()} });`,
      () => `Each(() => NAMES, (name) => { label(name, { htmlFor: \`${id}-\${name}\` }); input({ id: \`${id}-\${name}\` }); });`,
    ])();
  }

  /** Something that isn't a native control and reacts to a click. */
  private press(): string {
    const { r } = this;
    const what = this.next();
    const run = this.log(what);
    if (!this.right()) return r.pick([
      `span("Press", { onclick: ${run} });`,
      `div({ onclick: ${run} }, () => { p("Press"); });`,
      `div("Press", { role: "button", tabIndex: 0, onclick: ${run} });`,
      `div("Press", { role: "button", tabIndex: 0, onclick: ${run}, onkeydown: (e) => { if (e.key === "Enter") log("${what}"); } });`,
      `div("Press", { role: "button", onclick: ${run}, onkeydown: onPress(${run}) });`,
      `div((el) => { el.addEventListener("click", ${run}); span("Press"); });`,
    ]);
    return r.pick([
      `div("Press", { role: "button", tabIndex: 0, onclick: ${run}, onkeydown: onPress(${run}) });`,
      `div("Press", { role: "button", tabIndex: 0, onclick: ${run}, onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") e.currentTarget.click(); } });`,
      `span("Press", { onclick: ${run} });\nbutton("Press", ${run});`,
      `div({ onclick: (e) => e.stopPropagation() }, () => { span("Text"); });`,
      `div({ onclick: ${run} }, () => { button("Press"); });`,
    ]);
  }

  /** One handler for the clicks of a list. */
  private list(): string {
    const { r } = this;
    const id = this.next();
    const how = r.int(3);
    const handler = how === 0
      ? `const hit = e.target instanceof Element ? e.target.closest("li") : null; if (hit) log(hit.id);`
      : how === 1 ? `const t = e.target as HTMLElement; if (t.tagName === "BUTTON") log(t.id);`
      : `const hit = (e.target as Element).closest("[data-act]"); if (hit) log(hit.id);`;
    // With tagName, a row without a button does nothing at all, which is no mistake
    const good = how === 1 || this.right();
    const own = (n: string): string => (how === 0 ? `button("Open");` : `button("Open", { id: ${n}${how === 2 ? ', "data-act": "1"' : ""} });`);
    const bad = (n: string): string => (how === 0 ? `if (flag) button("Open");` : `span("Open", { id: ${n}, "data-act": "1" });`);
    const item = (n: string): string => (how === 0 ? `li({ id: ${n} }, () => { span("Row"); ${good ? own(n) : bad(n)} });` : `li(() => { ${good ? own(n) : bad(n)} });`);
    const rows = r.bool() ? `Each(() => NAMES, (name) => { ${item(`\`${id}-\${name}\``)} });` : `${item(`"${id}-1"`)}\n${item(`"${id}-2"`)}`;
    return `ul({ onclick: (e) => { ${handler} } }, () => {\n${rows}\n});`;
  }

  private tabs(): string {
    const id = this.next();
    const keys = this.right() ? `onkeydown: (e) => { if (e.key === "ArrowRight") log("${id}-next"); if (e.key === "ArrowLeft") log("${id}-back"); }` : "";
    return `div({ role: "tablist", ariaLabel: "${id}", ${keys} }, () => {\nNAMES.forEach((name) => { button(name, { role: "tab", ariaSelected: false, onclick: () => log("${id}" + name) }); });\n});`;
  }

  write(core: string): string {
    const body = this.body(0);
    return [
      `import { ${IMPORTS}, type WritableSignal } from "${core}";`,
      "declare function log(what: string): void;",
      'const NAMES = ["Ada", "Grace"];',
      'const LABELS = { more: "More" } as const;',
      "let on: WritableSignal<boolean> = $(Mut(true));",
      "export const connect = (o: WritableSignal<boolean>) => { on = o; };",
      'const onPress = (run: () => void) => (e: KeyboardEvent) => { if (e.key !== "Enter" && e.key !== " ") return; e.preventDefault(); run(); };',
      // A component nothing uses is checked by itself, where its children are unknown
      ...(body.includes("Field(") ? ["function Field(name: string, children: () => void) { label(() => { span(name); children(); }); }"] : []),
      ...(body.includes("Card(") ? ["function Card(title: string, onOpen: () => void, children: () => void) { article({ onclick: onOpen }, () => { p(title); children(); }); }"] : []),
      `export function App({ text, flag, extra }: { text: string; flag: boolean; extra?: string | undefined }): void {\nh1("Page");\n${body}\n}`,
    ].join("\n");
  }
}

interface Program { readonly name: string; readonly source: string; readonly mistakes: number }
const RUNS = 60;
const NAME = "property: what fia-analyzer accepts is accessible";
const KEYS = ["Enter", " ", "Escape", "ArrowRight", "ArrowLeft"] as const;

describe("accessibility guarantee (property)", () => {
  let dir = "";
  const problems = new Map<string, string[]>();
  const generate = (r: Rng): Program => {
    const w = new Writer(r);
    const source = w.write(resolve(import.meta.dir, "../mod.ts"));
    return { name: `case-${r.seed}`, source, mistakes: w.mistakes };
  };

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), "fia-a11y-"));
    mkdirSync(join(dir, "src"));
    const programs: Program[] = [];
    checkProperty(NAME, { runs: RUNS, generate, check: (p) => { programs.push(p); } });
    writeFileSync(join(dir, "tsconfig.json"), JSON.stringify({
      compilerOptions: { strict: true, target: "ES2024", module: "ESNext", moduleResolution: "bundler", lib: ["ES2024", "DOM"], types: [], noEmit: true, skipLibCheck: true, allowImportingTsExtensions: true },
      include: ["src/*.ts"],
    }));
    for (const p of programs) {
      problems.set(p.name, []);
      writeFileSync(join(dir, "src", `${p.name}.ts`), `${p.source}\n`);
    }
    const api = new API({ cwd: dir });
    try {
      for (const { file, line, code, message } of await check({ api, SyntaxKind, project: "tsconfig.json", include: (f) => f.includes("/src/case-") })) {
        // Each program's own page: its portals and unused parameters aren't about accessibility
        if (code.startsWith("W2")) problems.get(/case-[^/]+(?=\.ts$)/.exec(file)![0])!.push(`${line}: ${message.slice(0, 200)}`);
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
      show: (p) => `${p.source}\n\nfia-analyzer: ${problems.get(p.name)!.join("\n") || "nothing"}`,
      check: (p) => {
        const found = problems.get(p.name)!;
        if (p.mistakes === 0) expect(found, "the check reports a program written without a mistake").toEqual([]);
        if (found.length > 0) return;
        let log: string[] = [];
        const js = new Bun.Transpiler({ loader: "ts" }).transformSync(p.source.replace(/^import .*$/m, "").replace(/^export /gm, ""));
        const { App, connect } = new Function("fia", "log", `const { ${IMPORTS} } = fia;\n${js}\nreturn { App, connect };`)(fia, (what: string) => log.push(what)) as { App: (props: object) => void; connect: (on: unknown) => void };
        for (const flag of [true, false]) for (const shown of [true, false]) {
          connect($(Mut(shown)));
          const ui = render(() => App({ text: "t", flag, ...(flag ? { extra: "e" } : {}) }));
          const state = `flag=${flag} shown=${shown}`;
          expect(audit(document.body, { disable: ["W219"] }).map((v) => v.message), `the audit of a program the check accepts, with ${state}`).toEqual([]);
          const all = [...document.body.querySelectorAll<HTMLElement>("*")];
          const doing = (el: Element, event: Event): string[] => { log = []; el.dispatchEvent(event); return log; };
          const click = (el: Element): string[] => doing(el, new MouseEvent("click", { bubbles: true, cancelable: true }));
          const pressed = new Set(all.flatMap((el) => {
            const native = el.matches("a[href], button, input[type=checkbox]");
            if (!native && !el.matches("input, select, [tabindex]")) return [];
            return [...(native ? click(el) : []), ...KEYS.flatMap((key) => doing(el, new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })))];
          }));
          expect([...new Set(all.flatMap(click))].filter((what) => !pressed.has(what)), `only a mouse does these, with ${state}`).toEqual([]);
          ui.dispose();
        }
      },
    });
  }, 120_000);

  test("every mistake is found, and some programs have none", () => {
    const programs: Program[] = [];
    checkProperty(NAME, { runs: RUNS, generate, check: (p) => { programs.push(p); } });
    const wrong = programs.filter((p) => p.mistakes > 0);
    if (programs.length >= RUNS) expect(programs.length - wrong.length).toBeGreaterThan(RUNS / 5);
    expect(wrong.filter((p) => problems.get(p.name)!.length === 0).map((p) => p.source)).toEqual([]);
  });
});
