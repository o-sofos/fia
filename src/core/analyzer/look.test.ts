/**
 * The rules about how a page looks, on an app with a CSS file: nothing is
 * reported while the CSS is right, and each way to break one of its rules is.
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { check, type CheckProblem } from "./analyzer";

const CSS = `@import url("https://fonts.googleapis.com/css2?family=Inter");
@layer reset, base;
@layer reset { *, *::before, *::after { box-sizing: border-box } button { font: inherit } }
:root { --bg: #fff; --fg: #1c1c1e; --muted: #595960; --accent: #0b5fff; --line: #767680; color-scheme: light dark; }
@media (prefers-color-scheme: dark) { :root { --bg: #111; --fg: #eee; --muted: #aaa; --accent: #8ab4ff; --line: #888; } }
html { scroll-padding-top: 5rem }
body { margin: 0; background: var(--bg); color: var(--fg); font: 1rem/1.5 system-ui, sans-serif; }
a { color: var(--accent) }
.top { position: sticky; top: 0; height: 4rem; background: var(--bg); display: flex; gap: 1rem; }
.top a { text-decoration: none; }
.skip { position: absolute; left: -999px; }
.skip:focus { left: 1rem; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.muted { color: var(--muted) }
.btn { background: var(--accent); color: var(--bg); border: 0; padding: .5rem 1rem; outline: none; &:hover { filter: brightness(1.1) } &:focus-visible { outline: 3px solid var(--fg); } }
.menu > .sub { display: none } .menu:hover > .sub, .menu:focus-within > .sub { display: block }
.row .tools { opacity: 0; transition: opacity .2s } .row:hover .tools, .row:focus-within .tools { opacity: 1 }
.spin { animation: spin 1s linear infinite; width: 16px; height: 16px } @keyframes spin { to { transform: rotate(360deg) } }
.pulse { animation: pulse 3s infinite } @keyframes pulse { 50% { opacity: .6 } }
@media (prefers-reduced-motion: reduce) { *, *::before { animation: none !important } }
input { border: 1px solid var(--line); background: var(--bg); color: var(--fg); font-size: 1rem; width: 100%; max-width: 400px } input::placeholder { color: var(--muted) }
.title { font-size: clamp(1.5rem, 1rem + 3vw, 3rem) }
.card { width: 400px; max-width: 100%; padding: 1rem }
.clip { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; height: 1.5rem }
.lines { display: -webkit-box; -webkit-line-clamp: 2; overflow: hidden; }
.icon { width: 24px; height: 24px; padding: 0 } .dot { width: 12px; height: 12px; margin: 8px; padding: 0 }
@media (min-width: 900px) { .page { display: grid; grid-template-columns: 16rem 1fr } .wide { width: 800px } }
.done { color: var(--muted); text-decoration: line-through }
p a.quiet { text-decoration: none; border-bottom: 1px solid }
@container (min-width: 500px) { .muted { color: #bbb } }
`;

const FILES: Readonly<Record<string, string>> = {
  "css.d.ts": 'declare module "*.css";\n',
  "app.ts": `import "./style.css";
import { $, Mut, Show, Each, a, body, button, div, h1, head, header, html, input, label, li, main, nav, p, span, svg, title, ul } from "fia";
import { Note } from "./note";
declare function go(): void;
const busy = $(Mut(false)); const items = $({ list: ["a"] as readonly string[] }, "list");
html({ lang: "en" }, () => { head(() => { title("Shop"); }); body(() => {
  a("#content", "Skip to content", { class: "skip" });
  header({ class: "top" }, () => { nav(() => { a("/", "Home"); a("/b", "Cart"); }); });
  main({ id: "content", class: "page" }, () => {
    h1("Shop", { class: "title" }); p("All of it", { class: "muted" }); span("3 results", { class: "sr-only" });
    div({ class: "menu" }, () => { button("More", { class: "btn", onclick: go }); div({ class: "sub" }, () => { a("/x", "Shoes"); }); });
    ul(() => { Each(() => items.list, (i) => { li({ class: "row" }, () => { span(i); button("Edit", { class: "tools", ariaLabel: \`Edit \${i}\`, onclick: go }); }); }); });
    Show(busy, () => { div({ class: "spin", role: "status", ariaLabel: "Loading" }); });
    p("Live", { class: "pulse" }); div({ class: "card wide" }, () => { p("Card"); });
    p("One long line that ends in an ellipsis when there is no room for all of it", { class: "clip" }); p("Two lines of text at the most, and then an ellipsis, on purpose, as people do", { class: "lines" });
    label("Name", { htmlFor: "n" }); input({ id: "n", type: "text", autocomplete: "name", placeholder: "Ana" });
    button({ class: "icon", ariaLabel: "Close", onclick: go }, () => { svg({ ariaHidden: true }); }); button({ class: "dot", ariaLabel: "Next", onclick: go });
    p(() => { span("Read "); a("/t", "terms", { class: "quiet" }); span(" and "); a("/p", "privacy"); });
    Note();
  }); }); });
`,
  "note.ts": `import { p } from "fia";
export function Note() { p("A note", { class: "muted" }); }
`,
};

/** The code, and what it is about; the CSS that is right, and what it becomes. */
const BROKEN: readonly (readonly [about: string, right: string, wrong: string])[] = [
  ["W224 var", "--muted: #595960", "--muted: #a5a5b0"], ["W224 dark", "--muted: #aaa", "--muted: #444"], ["W224 body", "--fg: #1c1c1e", "--fg: #ccc"],
  ["W224 placeholder", "input::placeholder { color: var(--muted) }", "input::placeholder { color: #ccc }"],
  ["W222 focus-visible gone", "&:focus-visible { outline: 3px solid var(--fg); }", ""], ["W222 all", ".top a { text-decoration: none; }", ".top a:focus { outline: 0 }"],
  ["W266 menu", ", .menu:focus-within > .sub", ""], ["W266 opacity", ", .row:focus-within .tools", ""],
  ["W267", "--line: #767680", "--line: #e5e5ea"], ["W268", "border-bottom: 1px solid }", "color: light-dark(#333, #eee) }"],
  ["W269", "clamp(1.5rem, 1rem + 3vw, 3rem)", "4vw"], ["W270", "max-width: 100%; padding: 1rem", "padding: 1rem"], ["W270 min", "@media (min-width: 900px) { .page", ".wide { min-width: 800px } @media (min-width: 900px) { .page"],
  ["W271", "text-overflow: ellipsis; white-space: nowrap; height: 1.5rem", "height: 1.5rem"], ["W261", "@media (prefers-reduced-motion: reduce) { *, *::before { animation: none !important } }", ""],
  ["W272", "pulse 3s infinite", "pulse .2s infinite"], ["W273", "display: flex; gap: 1rem; }", "display: flex; gap: 1rem; } .top nav { display: flex; flex-flow: row-reverse }"],
  ["W274", "html { scroll-padding-top: 5rem }", ""], ["W275", "margin: 8px; padding: 0", "padding: 0"], ["W275 icon", ".icon { width: 24px; height: 24px", ".icon { width: 16px; height: 16px"],
  ["W252", ".card { width: 400px;", ".card { height: 200px; overflow: auto; width: 400px;"],
  ["none layer", "@layer reset {", "@layer base { .muted { color: #ddd } } @layer reset {"], ["none supports", ".muted { color: var(--muted) }", ".muted { color: var(--muted) } @supports (color: red) { .x { color: #eee } }"],
];

let dir = "";
let api: API | undefined;
const problems = (readFile?: (file: string) => Promise<string>): Promise<CheckProblem[]> => check({ api: api!, SyntaxKind, project: join(dir, "tsconfig.json"), ...(readFile !== undefined && { readFile }) });
const withCss = (css: string): Promise<CheckProblem[]> => problems(() => Promise.resolve(css));

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "fia-look-"));
  writeFileSync(join(dir, "tsconfig.json"), JSON.stringify({
    compilerOptions: { strict: true, target: "ES2024", module: "ESNext", moduleResolution: "bundler", lib: ["ES2024", "DOM", "DOM.Iterable"], types: [], noEmit: true, skipLibCheck: true, allowImportingTsExtensions: true, paths: { fia: [resolve(import.meta.dir, "../mod.ts")] } },
    include: ["*.ts"],
  }));
  for (const [name, text] of Object.entries(FILES)) writeFileSync(join(dir, name), text);
  api = new API({ cwd: dir });
});
afterAll(async () => {
  await api?.close();
  rmSync(dir, { recursive: true, force: true });
});

describe("how a page with a CSS file looks", () => {
  test("correct CSS as people write it passes", async () => {
    expect((await withCss(CSS)).map((p) => p.message)).toEqual([]);
  }, 30_000);
  for (const [about, right, wrong] of BROKEN) {
    test(`${about}: ${wrong === "" ? `without ${right}` : wrong}`, async () => {
      expect(CSS).toContain(right);
      const code = about.split(" ")[0]!;
      expect([...new Set((await withCss(CSS.replace(right, wrong))).map((p) => p.code))].join()).toBe(code === "none" ? "" : code);
    }, 30_000);
  }
  test("a mistake in a CSS rule is reported once in each file, with the rule and its line", async () => {
    const found = await withCss(CSS.replace(".sr-only {", ".muted { color: #ccc !important }\n.sr-only {"));
    expect(found.map((p) => p.file.split("/").pop()).sort()).toEqual(["app.ts", "note.ts"]);
    const line = CSS.split("\n").findIndex((l) => l.startsWith(".sr-only")) + 1;
    expect(found[0]!.message).toContain(`(.muted in style.css, line ${line})`);
  }, 30_000);
  test("CSS that can't be read leaves out what it could change", async () => {
    expect((await problems()).map((p) => p.message)).toEqual([]);
    expect((await problems(() => Promise.reject(new Error("no such file")))).map((p) => p.message)).toEqual([]);
    expect((await problems((file) => (file.endsWith("/style.css") ? Promise.resolve('@import "tailwindcss"; @import "./base.css"; .muted { color: #ccc }') : Promise.reject(new Error("no such file"))))).map((p) => p.message)).toEqual([]);
  }, 30_000);
  test("on a page whose CSS is all here, a mistake is proven", async () => {
    const proven = async (css: string): Promise<string[]> => (await check({ api: api!, SyntaxKind, project: join(dir, "tsconfig.json"), readFile: () => Promise.resolve(css), accessibility: "proven" })).map((p) => p.code);
    // How wide a container is, nothing here says, so the color of .muted is not proven while this rule is there
    const css = CSS.replace(/^@container.*$/m, "");
    expect(await proven(css)).toEqual([]);
    expect(await proven(CSS.replace("--muted: #595960", "--muted: #a5a5b0"))).toEqual([]);
    expect([...new Set(await proven(css.replace("--muted: #595960", "--muted: #a5a5b0")))]).toEqual(["W224"]);
    expect(await proven(css.replace(", .menu:focus-within > .sub", ""))).toEqual(["W266"]);
  }, 30_000);
  test("a stylesheet's own imports count, before its rules", async () => {
    const read = (base: string) => problems((file) => Promise.resolve(file.endsWith("/base.css") ? base : `@import "./base.css";\n${CSS}`));
    expect((await read(".muted { color: #ccc }")).map((p) => p.code)).toEqual([]);
    expect([...new Set((await read(".pulse { color: #ccc }")).map((p) => p.code))]).toEqual(["W224"]);
  }, 30_000);
});
