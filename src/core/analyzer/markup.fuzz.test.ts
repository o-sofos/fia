/**
 * Property tests: elements made without Fia are in the render tree as they are
 * on the page.
 *
 * Random programs make elements with `document.createElement()`, fill them with
 * markup, text and each other, in branches, loops and helper functions, and
 * change their attributes. Each runs on several inputs, and the DOM it makes
 * must be one its tree allows. A tree that allows anything would pass, so
 * nothing in it may be opaque, or escaped.
 *
 * And {@link parseMarkup} gives the elements the DOM's own parser gives.
 */

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { div } from "../mod";
import { checkProperty, render, type Rng } from "../../testing/mod";
import { parseMarkup, type MarkupNode } from "./markup";
import { ANY_NUMBER, Interpreter, alternatives, classTexts, classWords, type FnNode, type RenderElement, type RenderNode, type Value } from "./render-tree";
import { TypeFacts, readTreeFile } from "./tree-file";

const LEAF = ["b", "em", "span", "a", "button"] as const;
const BOX = ["div", "section", "ul", "p"] as const;

/** Markup in which every element is closed, and nothing is where the parser would move it. */
function html(r: Rng, depth: number, hole: () => string): string {
  const text = (): string => r.pick(["", "x", " y ", "&amp;", hole()]);
  const attrs = (): string => r.pick(["", "", ' title="t"', ` title="${hole()}"`, ` title="n${hole()}"`, " title=u", " title"]);
  const one = (): string => (depth > 2 || r.bool()
    ? r.pick([`<img${attrs()}>`, "<br>", ...LEAF.map((t) => `<${t}${attrs()}>${text()}</${t}>`)])
    : r.pick([`<div${attrs()}>${html(r, depth + 1, hole)}</div>`, `<ul><li>${html(r, depth + 1, hole)}</li></ul>`, `<!-- <i> --><section>${html(r, depth + 1, hole)}</section>`]));
  return Array.from({ length: r.int(3) }, () => text() + one()).join("") + text();
}

class Writer {
  private readonly r: Rng;
  private id = 0;
  constructor(r: Rng) { this.r = r; }
  private str(): string { return this.r.pick(['"x"', "text", '"a" + text', "`n${n}`", '(flag ? "on" : "off")']); }
  private cond(): string { return this.r.pick(["flag", "n > 1", "!flag", 'text === "t"']); }
  /** A string of HTML, as people write one. */
  private markup(depth = 0): string {
    const { r } = this;
    const some = (): string => `\`${html(r, 0, () => (depth > 1 ? "${n}" : r.pick(["${text}", "${n}", "${flag}", `\${${this.str()}}`])))}\``;
    // A string nothing is known about, alone, may be markup: the tree can't say more
    const quoted = (): string => { const said = some(); return said === "`${text}`" ? said.replace("`", "`x") : said; };
    return r.weighted<() => string>([
      [5, quoted],
      [1, () => (depth > 2 ? quoted() : `${this.markup(depth + 1)} + ${this.markup(depth + 1)}`)],
      [1, () => (depth > 2 ? quoted() : `(${this.cond()} ? ${this.markup(depth + 1)} : ${this.markup(depth + 1)})`)],
      [1, () => (depth > 2 ? quoted() : `\`<div>\${${this.cond()} ? ${this.markup(depth + 1)} : ""}</div>\``)],
      [1, () => 'NAMES.map((name) => `<b title="${name}">${name}</b>`).join("")'],
      [1, () => "Row(text, n)"],
      [1, () => '`<ul>${NAMES.map((name) => Row(name, n)).join("")}</ul>`'],
    ])();
  }
  /** A change or two to an element's classes, at times on one path only. */
  private classes(name: string): string {
    const { r } = this;
    const a = (): string => r.pick(['"on"', '"off"', '"big"', '"n1"']);
    const change = (): string => r.pick([
      `${name}.classList.add(${a()});`, `${name}.classList.add(${a()}, ${a()});`, `${name}.classList.remove(${a()});`, `${name}.classList.toggle(${a()});`,
      `${name}.classList.toggle(${a()}, ${this.cond()});`, `${name}.classList.replace(${a()}, ${a()});`, `${name}.className = ${r.pick(['"big on"', "text", "`big n${n}`", '(flag ? "on" : "off big")'])};`,
    ]);
    return Array.from({ length: 1 + r.int(4) }, () => (r.int(4) === 0 ? `if (${this.cond()}) ${change()}` : change())).join(" ");
  }
  /** `leave` is how code here can stop early: with `continue` and `break` only in a loop of its own function. */
  private statement(depth: number, into: readonly string[], leave: readonly string[] = ["return"]): string {
    const { r } = this;
    const box = r.pick(into);
    const make = (): string => {
      const name = `e${this.id++}`;
      const tag = r.pick([...LEAF, ...BOX]);
      const fill = r.pick([`${name}.textContent = ${this.str()};`, `${name}.append(${this.str()});`, `${name}.innerHTML = ${this.markup()};`, "", ...(depth < 3 ? [Array.from({ length: 2 }, () => this.statement(depth + 1, [name], leave)).join("\n")] : [])]);
      const set = r.pick(["", `${name}.title = ${this.str()};`, `${name}.setAttribute("title", ${this.str()});`, `if (${this.cond()}) ${name}.title = ${this.str()};`, `${name}.title = "z"; ${name}.removeAttribute("title");`, this.classes(name)]);
      const put = r.pick([`${box}.append(${name});`, `${box}.appendChild(${name});`, `${box}.prepend(${name});`, `${box}.append(${this.str()}, ${name});`, `if (${this.cond()}) ${box}.append(${name});`, ""]);
      return `const ${name} = document.createElement("${tag}");\n${r.bool() ? `${set}\n${fill}\n${put}` : `${put}\n${fill}\n${set}`}`;
    };
    const block = (inner: string): string => `{\n${inner}\n}`;
    return r.weighted<() => string>([
      [6, make],
      [2, () => `${box}.innerHTML = ${this.markup()};`],
      [1, () => (r.bool() ? `${box}.insertAdjacentHTML("beforeend", ${this.markup()});` : `${box}.insertAdjacentHTML("afterbegin", \`<b title="${"${n}"}">\${text}</b>\`);`)], // one node: happy-dom turns the order of several around,
      [1, () => `${box}.textContent = ${r.pick(['""', this.str()])};`],
      [1, () => `${box}.replaceChildren();`],
      [1, () => `if (${this.cond()}) ${r.pick(leave)};`],
      [2, () => `${box}.append(span(${this.str()}));`],
      [1, () => (depth > 2 ? make() : `if (${this.cond()}) ${block(this.statement(depth + 1, into, leave))}${r.bool() ? ` else ${block(this.statement(depth + 1, into, leave))}` : ""}`)],
      [1, () => (depth > 2 ? make() : `for (const name of NAMES) ${this.body(depth + 1, into, ["return", "continue", "break"])}`)],
      [1, () => (depth > 2 ? make() : `NAMES.forEach((name) => ${this.body(depth + 1, into, ["return"])});`)],
      [1, () => { if (depth > 2) return make(); const name = `f${this.id++}`; return `const ${name} = (): void => ${this.body(depth + 1, into, ["return"])};\n${name}();`; }],
    ])();
  }
  /** The body of a loop or a function: a statement or two, and at times a change to an element from outside it, which some runs stop before. */
  private body(depth: number, into: readonly string[], leave: readonly string[]): string {
    const { r } = this;
    const outer = r.pick(into);
    const set = r.pick([`${outer}.title = ${this.str()};`, `${outer}.setAttribute("title", ${this.str()});`, `${outer}.removeAttribute("title");`, this.classes(outer)]);
    return `{\n${Array.from({ length: 1 + r.int(2) }, () => this.statement(depth, into, leave)).join("\n")}\n${r.bool() ? `if (${this.cond()}) ${r.pick(leave)};\n${set}\n` : ""}}`;
  }
  write(): string {
    return program(Array.from({ length: 2 + this.r.int(4) }, () => this.statement(0, ["box"])).join("\n"));
  }
}

function program(body: string): string {
  return `import { div, span } from "${resolve(import.meta.dir, "../mod.ts")}";
const NAMES: readonly string[] = ["Ada", "Grace"];
const Row = (label: string, at: number): string => \`<li title="r\${at}">\${label}</li>\`;
export function C0({ text, n, flag }: { text: string; n: number; flag: boolean }): void {
const box = div();
${body}
}
export const used = [span, Row, NAMES];
`;
}

/** Loops that add to one element in more than one place: the page has `a b a b`, not `a a b b`. */
const IN_TURN: Readonly<Record<string, string>> = {
  "one branch empties it first": 'box.append(document.createElement("p"));\nfor (const name of NAMES) {\nif (flag) box.innerHTML = "<b>x</b>"; else box.append(document.createElement("em"));\nbox.append(document.createElement("a"));\n}',
  "one branch adds at the start": 'for (const name of NAMES) {\nif (flag) box.prepend(document.createElement("em")); else box.innerHTML = "<b>x</b>";\nbox.prepend(document.createElement("a"));\n}',
  "it had a text before the loop": 'box.textContent = "x";\nNAMES.forEach((name) => {\nif (flag) box.append(document.createElement("em"));\nbox.append(document.createElement("a"));\n});',
  "it had a text, and the loop adds at the start": 'box.textContent = "";\nNAMES.forEach((name) => {\nif (flag) box.prepend(document.createElement("ul"));\nbox.append("x", document.createElement("a"));\nbox.insertAdjacentHTML("afterbegin", "<b>x</b>");\n});',
  "it had a text, and one branch empties it": 'box.textContent = "";\nNAMES.forEach((name) => {\nfor (const name of NAMES) {\nif (!flag) box.textContent = ""; else box.insertAdjacentHTML("afterbegin", "<b>x</b>");\nbox.prepend(document.createElement("ul"));\nif (!flag) return;\n}\n});',
};

const admits = (v: Value | undefined, actual: string | null): boolean => (v === undefined ? actual === null : alternatives(v).some((a) => {
  switch (a.k) {
    case "lit": return a.v === undefined || a.v === null ? actual === null : String(a.v).trim() === actual?.trim();
    case "num": return actual !== null && !Number.isNaN(Number(actual));
    default: return actual !== null;
  }
}));
/** Whether an element may have these classes: exactly them, when the tree knows. */
const wears = (v: Value | undefined, el: Element): boolean => {
  const texts = classTexts(v);
  const has = [...el.classList];
  const fits = (word: string, name: string): boolean => new RegExp(`^${word.replaceAll(ANY_NUMBER, "\\d+")}$`).test(name);
  return texts === undefined || texts.map(classWords).some((all) => has.every((name) => all.some((w) => fits(w, name))) && all.every((w) => has.some((name) => fits(w, name))));
};
const words = (nodes: readonly RenderNode[]): readonly RenderNode[] => nodes.filter((n) => !(n.kind === "element" && n.made === "text"));

function matches(node: RenderElement, el: Element): boolean {
  if (node.tag !== `html:${el.localName}` || !admits(node.attrs.get("title")?.value, el.getAttribute("title")) || !wears(node.attrs.get("class")?.value, el)) return false;
  if (node.text !== undefined && node.children.length === 0 && !admits(node.text.value, (el.textContent ?? "").replace(/\s+/g, " "))) return false;
  return reach(node.children, [...el.children], new Set([0])).has(el.children.length);
}
/** Where in `els` a match of `nodes` can end, from each place it can start. */
function reach(nodes: readonly RenderNode[], els: readonly Element[], from: ReadonlySet<number>): Set<number> {
  let at = new Set(from);
  for (const n of words(nodes)) {
    const next = new Set<number>();
    if (n.kind === "element") for (const i of at) { const el = els[i]; if (el !== undefined && matches(n, el)) next.add(i + 1); }
    else if (n.kind === "alt") for (const b of n.branches) for (const i of reach(b, els, at)) next.add(i);
    else if (n.kind === "opt") for (const i of [...at, ...reach(n.body, els, at)]) next.add(i);
    else if (n.kind === "repeat") {
      let seen = new Set(at);
      for (let size = -1; size !== seen.size;) { size = seen.size; seen = new Set([...seen, ...reach(n.body, els, seen)]); }
      for (const i of seen) next.add(i);
    } else for (const i of at) next.add(i);
    at = next;
  }
  return at;
}
const value = (v: Value | undefined): string => (v === undefined ? "" : alternatives(v).map((a) => (a.k === "lit" ? JSON.stringify(a.v) ?? "undefined" : a.k)).join("|"));
const show = (nodes: readonly RenderNode[], indent = ""): string => nodes.map((n) => {
  if (n.kind === "element") return `${indent}${n.made === "text" ? "(text)" : n.tag} ${value(n.text?.value)} title=${value(n.attrs.get("title")?.value)} class=${value(n.attrs.get("class")?.value)}${n.escaped ? " ESCAPED" : ""}\n${show(n.children, `${indent}  `)}`;
  if (n.kind === "alt") return `${indent}either\n${n.branches.map((b) => show(b, `${indent}  `)).join(`${indent}or\n`)}`;
  return n.kind === "opaque" ? `${indent}opaque\n` : `${indent}${n.kind}\n${show(n.body, `${indent}  `)}`;
}).join("");
const vague = (nodes: readonly RenderNode[]): boolean => nodes.some((n) => (n.kind === "opaque" ? true : n.kind === "element" ? n.escaped || n.open || vague(n.children) : n.kind === "alt" ? n.branches.some(vague) : vague(n.body)));

const RUNS = 60;
const NAME = "property: elements made without Fia are in the render tree as they are on the page";

describe("elements made without Fia (property)", () => {
  let dir = "";
  const trees = new Map<string, readonly RenderNode[]>();
  const generate = (r: Rng): string => new Writer(r).write();

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), "fia-made-"));
    const programs: string[] = [];
    checkProperty(NAME, { runs: RUNS, generate, check: (p) => { programs.push(p); } });
    programs.push(...Object.values(IN_TURN).map(program));
    writeFileSync(join(dir, "tsconfig.json"), JSON.stringify({
      compilerOptions: { strict: true, target: "ES2024", module: "ESNext", moduleResolution: "bundler", lib: ["ES2024", "DOM", "DOM.Iterable"], types: [], noEmit: true, skipLibCheck: true, allowImportingTsExtensions: true },
      include: ["*.ts"],
    }));
    programs.forEach((p, i) => { writeFileSync(join(dir, `p${i}.ts`), p); });
    const api = new API({ cwd: dir });
    try {
      const snapshot = await api.updateSnapshot({ openProject: "tsconfig.json" });
      const project = snapshot.getProjects()[0]!;
      const facts = new TypeFacts(project, SyntaxKind);
      for (const [i, p] of programs.entries()) {
        const file = (await project.program.getSourceFile(join(dir, `p${i}.ts`)))!;
        const { tree } = await readTreeFile(file, project, SyntaxKind, facts);
        const main = [...tree.decls.values()].find((n) => /^export function C0\(/.test(n.getText(file)));
        trees.set(p, new Interpreter(SyntaxKind, new Map([[file.fileName, tree]])).renderFunction(tree, main as FnNode));
      }
    } finally {
      await api.close();
    }
  }, 120_000);
  afterAll(() => { rmSync(dir, { recursive: true, force: true }); });

  const check = (p: string): void => {
    const tree = trees.get(p)!;
    const js = new Bun.Transpiler({ loader: "ts" }).transformSync(p.replace(/^import .*$/m, "").replace(/^export const used.*$/m, "").replace(/^export /gm, ""));
    // Fia's span() lands in the box around it, as it does in a component
    const C0 = new Function("div", "span", `${js}\nreturn C0;`)(div, (text: string) => { const el = document.createElement("span"); el.textContent = text; return el; }) as (input: object) => void;
    for (const flag of [true, false]) for (const n of [1, 2]) for (const text of ["t", "u"]) {
      const ui = render(() => C0({ text, n, flag }));
      const els = [...ui.container.children];
      if (!reach(tree, els, new Set([0])).has(els.length)) throw new Error(`with flag=${flag} n=${n} text=${text} it renders\n${ui.html()}\nbut the tree is\n${show(tree)}`);
      ui.dispose();
    }
    if (vague(tree)) throw new Error(`the tree leaves something open:\n${show(tree)}`);
  };

  test(NAME, () => { checkProperty(NAME, { runs: RUNS, generate, show: (p) => p, check }); }, 120_000);

  for (const [name, body] of Object.entries(IN_TURN)) test(`what a loop adds in turn keeps its order: ${name}`, () => { check(program(body)); });

  test("property: markup is read as the DOM reads it", () => {
    const written = (nodes: readonly MarkupNode[]): string => nodes.map((n) => (n.kind === "text" ? n.text : `<${n.tag.slice(5)}${n.attrs.map((a) => ` ${a.name}=[${a.value ?? ""}]`).join("")}>${written(n.children)}</>`)).join("");
    const real = (of: Element): string => [...of.childNodes].map((n) => (n.nodeType === 3 ? n.textContent : n.nodeType !== 1 ? "" : `<${(n as Element).localName}${[...(n as Element).attributes].map((a) => ` ${a.name}=[${a.value}]`).join("")}>${real(n as Element)}</>`)).join("");
    checkProperty("property: markup is read as the DOM reads it", {
      runs: 300, generate: (r) => html(r, 0, () => r.pick(["1 &lt; 2", "é", "a 'b'"])), show: (s) => s,
      check: (s) => {
        const box = document.createElement("div");
        box.innerHTML = s;
        expect(written(parseMarkup(s))).toBe(real(box));
      },
    });
  });
});
