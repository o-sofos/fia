/**
 * Property test: `fia-analyzer` and `audit()` agree on W250, content outside
 * every landmark. Each works it out by itself, from the source and from the
 * rendered page. Random pages mix landmarks with what is fine outside them,
 * through components, branches and lists. The source shows all of each page,
 * so what one reports the other has to report too.
 */

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join, resolve } from "path";
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import * as fia from "../mod";
import { audit } from "../a11y/audit";
import { checkProperty, type Rng } from "../../testing/mod";
import { resetDom } from "../../testing/runtime";
import { check } from "./analyzer";

const IMPORTS = "$, Mut, Each, Portal, Show, a, article, aside, body, button, dialog, div, footer, form, h1, head, header, html, img, input, li, main, nav, output, p, search, section, span, svg, svgText, title, ul";

/** Content, outside a landmark unless something around it is one. */
const CONTENT = [
  'p("Words");', 'span({ textContent: "Words" });', 'button("Go", () => {});', 'img("/a.png", "A lake");', 'input({ ariaLabel: "City" });',
  'a("/x", "Away");', 'a("#/x", "A route");', 'svg({ role: "img", ariaLabel: "Chart" });', 'svg(() => { svgText("Words"); });', "Logo();", "Mixed();",
];
/** What is fine anywhere: nothing to read, or something that stands on its own. */
const FINE = [
  'p("");', "div();", 'img("/a.png", "");', 'input({ type: "hidden" });', 'p("Words", { hidden: true });', 'div({ ariaHidden: true }, () => { span("x"); });',
  'div({ inert: true }, () => { p("Words"); });', "svg({ ariaHidden: true });", 'p("Saved", { role: "status" });', 'output("3");', 'div({ ariaLive: "polite" }, () => { p("Saved"); });',
  'dialog({ ariaLabel: "Sure?" }, () => { p("Words"); });', 'div({ role: "tooltip" }, () => { span("Words"); });', 'a("#content", "Skip to content");',
  'Portal(document.body, () => { p("Copied", { role: "status" }); });',
];

interface Page { readonly name: string; readonly source: string }

/** A random page. */
function generate(r: Rng): Page {
  let names = 0;
  const some = (count: number, depth: number, wraps: boolean): string => Array.from({ length: count }, () => node(depth, wraps)).join("\n");
  const node = (depth: number, wraps: boolean): string => {
    if (depth > 3 || r.bool(0.45)) return r.pick(r.bool() ? CONTENT : FINE);
    // The analyzer stops at a component inside itself, so Wrap() isn't in another
    const inner = (wrap = wraps): string => `() => {\n${some(1 + r.int(3), depth + 1, wrap)}\n}`;
    const name = `Part ${++names}`;
    return r.pick([
      () => `div(${inner()});`,
      () => `${r.pick(["article", "aside", "div", "footer", "form", "header", "nav", "search", "section"])}(${inner()});`,
      () => `${r.pick(["aside", "form", "section"])}({ ariaLabel: "${name}" }, ${inner()});`,
      () => `div({ role: "region"${r.bool() ? `, ariaLabel: "${name}"` : ""} }, ${inner()});`,
      () => `ul(() => { li(${inner()}); });`,
      () => `Show(on, ${inner()});`,
      () => `Each(() => ["one"], () => { div(${inner()}); });`,
      () => (wraps ? `Wrap(${inner(false)});` : `div(${inner()});`),
    ])();
  };
  return {
    name: `page-${r.seed}`,
    source: [
      `import { ${IMPORTS} } from "${resolve(import.meta.dir, "../mod.ts")}";`,
      "const on = $(Mut(true));",
      'const Logo = () => { div(() => { a("/", "Acme"); }); };',
      'const Mixed = () => { nav(() => { a("/", "Home"); }); p("Words"); };',
      "const Wrap = (children: () => void) => { div(() => { children(); }); };",
      'export function App() {\nhtml({ lang: "en" }, () => {\nhead(() => { title("Page"); });\nbody(() => {',
      some(r.int(4), 0, true),
      'main({ id: "content" }, () => { h1("Page"); });',
      some(r.int(4), 0, true),
      "});\n});\n}",
    ].join("\n"),
  };
}

const RUNS = 120;
const NAME = "property: the check and the audit agree on what is outside every landmark";

describe("content outside landmarks (property)", () => {
  let dir = "";
  const problems = new Map<string, string[]>();

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), "fia-landmarks-"));
    checkProperty(NAME, { runs: RUNS, generate, check: (p) => { problems.set(p.name, []); writeFileSync(join(dir, `${p.name}.ts`), p.source); } });
    writeFileSync(join(dir, "tsconfig.json"), JSON.stringify({
      compilerOptions: { strict: true, target: "ES2024", module: "ESNext", moduleResolution: "bundler", lib: ["ES2024", "DOM"], types: [], noEmit: true, skipLibCheck: true, allowImportingTsExtensions: true },
      include: ["page-*.ts"],
    }));
    const api = new API({ cwd: dir });
    try {
      for (const { file, line, code, message } of await check({ api, SyntaxKind, project: "tsconfig.json", include: (f) => f.startsWith(`${dir}/`) })) {
        if (code === "W250") problems.get(/page-[^/]+(?=\.ts$)/.exec(file)![0])!.push(`${line}: ${message}`);
      }
    } finally {
      await api.close();
    }
  }, 120_000);
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  test(NAME, () => {
    let reported = 0;
    let runs = 0;
    checkProperty(NAME, {
      runs: RUNS,
      generate,
      show: (p) => `${p.source}\n\nfia-analyzer: ${problems.get(p.name)!.join("\n") || "nothing"}`,
      check: (p) => {
        resetDom();
        const js = new Bun.Transpiler({ loader: "ts" }).transformSync(p.source.replace(/^import .*$/m, "").replace(/^export /gm, ""));
        (new Function("fia", `const { ${IMPORTS} } = fia;\n${js}\nreturn App;`)(fia) as () => void)();
        const seen = audit(document).filter((v) => v.code === "W250").map((v) => v.message);
        const found = problems.get(p.name)!;
        runs++;
        if (found.length > 0) reported++;
        expect(found.length > 0, `the audit reports: ${seen.join("\n") || "nothing"}`).toBe(seen.length > 0);
      },
    });
    // Both answers come up, so agreeing means something
    if (runs >= RUNS) {
      expect(reported).toBeGreaterThan(RUNS / 5);
      expect(runs - reported).toBeGreaterThan(RUNS / 10);
    }
  }, 120_000);
});
