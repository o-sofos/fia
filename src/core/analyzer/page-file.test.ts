/**
 * Apps that mount into an `index.html`: the page is checked as one, wherever
 * its parts are written.
 */

import { afterAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { check, checkFile } from "./analyzer";
import { parseMarkup, type MarkupNode } from "./markup";
import { documentOf } from "./page-file";

const dirs: string[] = [];
afterAll(() => { for (const dir of dirs) rmSync(dir, { recursive: true, force: true }); });

const APP = `import { h1, main, mount, p, query } from "fia";
const App = () => main(() => { h1("Shop"); p("Hi"); });
const root = query("#app");
if (root.ok) mount(App, root.value);
`;
const HTML = `<!doctype html>
<html lang="en">
<head>
<title>Shop</title>
</head>
<body>
<div id="app"></div>
<script type="module" src="/src/main.ts"></script>
</body>
</html>
`;
const noLandmark = APP.replaceAll("main(", "div(").replace("main,", "div,");

interface Asked { readonly accessibility?: "proven"; readonly noReader?: boolean; readonly pages?: readonly string[] }
/** The problems of a project, as "file:line code", with those it also points to in brackets. */
async function problemsOf(files: Readonly<Record<string, string>>, asked: Asked = {}): Promise<string[]> {
  const dir = mkdtempSync(join(tmpdir(), "fia-page-"));
  dirs.push(dir);
  const all = { "tsconfig.json": JSON.stringify({
    compilerOptions: { strict: true, target: "ES2024", module: "ESNext", moduleResolution: "bundler", lib: ["ES2024", "DOM"], types: [], noEmit: true, skipLibCheck: true, allowImportingTsExtensions: true, paths: { fia: [resolve(import.meta.dir, "../mod.ts")] } },
    include: ["src/*.ts"],
  }), ...files };
  for (const [name, source] of Object.entries(all)) {
    mkdirSync(dirname(join(dir, name)), { recursive: true });
    writeFileSync(join(dir, name), source);
  }
  const api = new API({ cwd: dir });
  const reader = asked.noReader === true ? {} : { readFile: (file: string) => readFile(file, "utf8") };
  const strict = { ...(asked.accessibility !== undefined && { accessibility: asked.accessibility }), ...(asked.pages !== undefined && { pages: asked.pages }) };
  const at = (p: { readonly file: string; readonly line: number }): string => `${p.file.slice(dir.length + 1)}:${p.line}`;
  try {
    const found = await check({ api, SyntaxKind, project: join(dir, "tsconfig.json"), ...reader, ...strict });
    // An editor that checks one file at a time says the same about the app's files
    const snapshot = await api.updateSnapshot({ openProject: join(dir, "tsconfig.json") });
    const project = snapshot.getProjects()[0]!;
    const each: string[] = [];
    for (const name of Object.keys(files)) if (name.endsWith(".ts")) each.push(...(await checkFile({ project, SyntaxKind, file: join(dir, name), ...reader, ...strict })).map((p) => p.message));
    expect(each.sort()).toEqual(found.filter((p) => p.file.endsWith(".ts")).map((p) => p.message).sort());
    return found.map((p) => `${at(p)} ${p.code}${(p.related ?? []).length > 0 ? ` (${p.related!.map(at).join(", ")})` : ""}`);
  } finally {
    await api.close();
  }
}

describe("an app and the index.html it is mounted into", () => {
  test("a page that has everything, in either file", async () => {
    expect(await problemsOf({ "index.html": HTML, "src/main.ts": APP })).toEqual([]);
    expect(await problemsOf({ "index.html": HTML.replace('<div id="app"></div>', '<main id="app">Loading</main>'), "src/main.ts": noLandmark })).toEqual([]);
  });

  test("what neither has is reported in the page, and points to the mount()", async () => {
    const app = noLandmark.replace('h1("Shop"); ', "").replace("h1, ", "");
    expect(await problemsOf({ "index.html": HTML, "src/main.ts": app })).toEqual(["index.html:6 W231 (src/main.ts:4)", "index.html:6 W234 (src/main.ts:4)"]);
  });

  test("the page's own language, title and elements", async () => {
    const page = HTML.replace(' lang="en"', "").replace("Shop", "").replace("<body>", '<body>\n<header><img src="/logo.png"></header>');
    expect(await problemsOf({ "index.html": page, "src/main.ts": APP })).toEqual(["index.html:2 W207", "index.html:3 W209", "index.html:7 W201"]);
    // The app may set both
    const sets = `${APP}document.title = "Shop";\ndocument.documentElement.lang = "en";\n`;
    expect(await problemsOf({ "index.html": page.replace("<header>", '<header><!-- <img> -->').replace("<img ", '<img alt="Acme" '), "src/main.ts": sets })).toEqual([]);
  });

  test("mistakes made of both files", async () => {
    expect(await problemsOf({
      "index.html": HTML.replace('<div id="app">', '<main><p id="hint">Hello</p></main>\n<div id="app">'),
      "src/main.ts": APP.replace('p("Hi")', 'p("Hi", { id: "hint" })').replace("if (root.ok) mount(App, root.value)", 'export const app = mount(App, "#app")').replace(/const root.*/, ""),
    })).toEqual(["src/main.ts:4 W243 (src/main.ts:2, index.html:7)", "src/main.ts:4 W214 (src/main.ts:2, index.html:7)"]);
    // An id in the page settles a reference in the app
    expect(await problemsOf({
      "index.html": HTML.replace('<div id="app">', '<header><p id="hint">Hello</p></header>\n<div id="app">'),
      "src/main.ts": APP.replace('p("Hi")', 'p("Hi", { ariaDescribedBy: "hint" })'),
    })).toEqual([]);
  });

  test("the CSS the page links to and has in it", async () => {
    expect(await problemsOf({
      "index.html": HTML.replace("</head>", '<link rel="stylesheet" href="/src/a.css">\n<style>.b { color: #ccc; background: #fff }</style>\n</head>'),
      "src/a.css": ".a { color: #bbb; background: #fff }",
      "src/main.ts": APP.replace('p("Hi")', 'p("Hi", { class: "a" });\n  p("Ho", { class: "b" })'),
    })).toEqual(["src/main.ts:2 W224", "src/main.ts:3 W224"]);
  });

  test("an app that finds its element with the DOM's own lookup", async () => {
    const own = APP.replace('query("#app")', 'document.getElementById("app")').replace(", query", "").replace("root.ok", "root !== null").replace("root.value", "root");
    expect(await problemsOf({ "index.html": HTML, "src/main.ts": own })).toEqual(["src/main.ts:3 W125"]);
    expect(await problemsOf({ "index.html": HTML, "src/main.ts": own.replace("main(", "div(").replace("main,", "div,") })).toEqual(["src/main.ts:3 W125", "index.html:6 W231 (src/main.ts:4)"]);
  });

  test("a query() for something neither file has is reported once `pages` says there is no other page", async () => {
    const files = { "index.html": HTML, "src/main.ts": `${APP}export const cart = query("#cart");\nexport const app = query("body > #app > main p");\n` };
    expect(await problemsOf(files)).toEqual([]);
    expect(await problemsOf(files, { pages: [HTML] })).toEqual(["src/main.ts:5 W124"]);
    expect(await problemsOf({ ...files, "index.html": HTML.replace("<body>", '<body>\n<aside id="cart"></aside>') }, { pages: [HTML.replace("<body>", '<body>\n<aside id="cart"></aside>')] })).toEqual([]);
  });

  test("a page whose app can't be placed is checked for what it can't settle", async () => {
    const unknown = APP.replace("root.value", "find()").replace("const App", "declare function find(): HTMLElement;\nconst App");
    expect(await problemsOf({ "index.html": HTML.replace(' lang="en"', ""), "src/main.ts": unknown })).toEqual(["index.html:2 W207"]);
    // No element has this id
    expect(await problemsOf({ "index.html": HTML, "src/main.ts": APP.replace('"app"', '"root"') })).toEqual([]);
  });

  test("the page in public/, with the script a build writes, and an entry that imports the app", async () => {
    const page = HTML.replace("/src/main.ts", "/assets/main.js").replace(' lang="en"', "");
    expect(await problemsOf({ "public/index.html": page, "src/main.ts": 'import "./app";\n', "src/app.ts": APP })).toEqual(["public/index.html:2 W207"]);
  });

  test("a page that isn't the app's, or that nothing can read, says nothing", async () => {
    const page = HTML.replace(' lang="en"', "");
    expect(await problemsOf({ "index.html": page.replace(/<script.*\n/, ""), "src/main.ts": APP })).toEqual([]);
    expect(await problemsOf({ "index.html": page, "src/main.ts": APP }, { noReader: true })).toEqual([]);
  });

  test("<!-- @fia-allow --> allows what is on the next line, with a reason", async () => {
    const allow = (comment: string): Promise<string[]> => problemsOf({ "index.html": HTML.replace("<body>", `${comment}\n<body>`), "src/main.ts": noLandmark });
    expect(await allow("<!-- @fia-allow W231: shown in a frame of a page that has one -->")).toEqual([]);
    expect(await allow("<!-- @fia-allow W231 -->")).toEqual(["index.html:6 W122", "index.html:7 W231 (src/main.ts:4)"]);
    expect(await allow("<!-- @fia-allow W234: no heading -->")).toEqual(["index.html:6 W122", "index.html:7 W231 (src/main.ts:4)"]);
    expect(await allow("<!-- @fia-allow W114: why not -->")).toEqual(["index.html:6 W122", "index.html:7 W231 (src/main.ts:4)"]);
  });

  test("proven: what the source shows to be wrong", async () => {
    expect(await problemsOf({ "index.html": HTML, "src/main.ts": noLandmark }, { accessibility: "proven" })).toEqual(["index.html:6 W231 (src/main.ts:4)"]);
  });
});

test("documentOf(): a page without <html>, <head> and <body> has them, as in a browser", () => {
  const shown = (n: MarkupNode): string => (n.kind === "text" ? n.text.trim() : `${n.tag.slice(5)}(${n.children.map(shown).filter((s) => s !== "").join(" ")})`);
  expect(shown(documentOf(parseMarkup("<!doctype html><title>A</title><link rel=icon><p>x<script></script>")))).toBe("html(head(title(A) link()) body(p(x script())))");
  expect(shown(documentOf(parseMarkup("<html><head><title>A</title><body><noscript><img></noscript><p>x")))).toBe("html(head(title(A)) body(noscript() p(x)))");
  expect(shown(documentOf(parseMarkup("")))).toBe("html(head() body())");
});
