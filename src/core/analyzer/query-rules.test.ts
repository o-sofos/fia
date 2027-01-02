/**
 * W123 to W125 on small projects, since what a lookup can find depends on the
 * whole project. In each, the lines ending in `// W12x` are the ones reported,
 * and `unchecked` is what is listed instead of reported.
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { applyEdits, checkProject, formatSummary, type CheckOptions, type CheckReport } from "./analyzer";
import { nearest, readHtml } from "./query-rules";
import { matches, meet, parseSelector } from "./selectors";
import { ANY_NUMBER, ANY_TEXT } from "./render-tree";

let dir = "";
let api: API | undefined;
let count = 0;

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "fia-lookups-"));
  const root = resolve(import.meta.dir, "../../..");
  writeFileSync(join(dir, "tsconfig.json"), JSON.stringify({
    compilerOptions: { target: "ESNext", module: "Preserve", moduleResolution: "bundler", strict: true, noEmit: true, skipLibCheck: true, allowImportingTsExtensions: true, lib: ["ESNext", "DOM", "DOM.Iterable"], types: [], paths: { fia: [join(root, "src/core/mod.ts")], "fia/analyzer": [join(root, "src/core/analyzer/analyzer.ts")] } },
    include: ["none/*.ts"],
  }));
  api = new API({ cwd: dir });
});
afterAll(async () => {
  await api?.close();
  rmSync(dir, { recursive: true, force: true });
});

/** Check a project of these files. */
async function report(files: Readonly<Record<string, string>>, options: Partial<CheckOptions> = {}): Promise<CheckReport> {
  const name = `p${count++}`;
  for (const [file, source] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, name, file)), { recursive: true });
    writeFileSync(join(dir, name, file), source);
  }
  writeFileSync(join(dir, `${name}.tsconfig.json`), JSON.stringify({ extends: "./tsconfig.json", include: [`${name}/**/*.ts`] }));
  return checkProject({ api: api!, SyntaxKind, project: `${name}.tsconfig.json`, accessibility: "proven", ...options });
}

/** Check a project, and hold what it reports to the marks in it. */
async function holds(files: Readonly<Record<string, string>>, unchecked: readonly string[] = [], options: Partial<CheckOptions> = {}): Promise<CheckReport> {
  const seen = await report(files, options);
  const marks = Object.entries(files).flatMap(([file, source]) => source.split("\n").flatMap((line, i) => (/\/\/ ((?:W\d{3} ?)+)$/.exec(line)?.[1]?.split(" ") ?? []).map((code) => `${file}:${i + 1} ${code}`)));
  const found = seen.problems.map((p) => `${p.file.split(/\/p\d+\//)[1]}:${p.line} ${p.code}`);
  expect({ found: found.sort(), messages: found.length > marks.length ? seen.problems.map((p) => p.message) : [] }).toEqual({ found: marks.sort(), messages: [] });
  expect(seen.lookups.map((l) => `${l.why} ${l.selector}`)).toEqual([...unchecked]);
  return seen;
}

/** A page with `content` in its main element, and code after it. */
const page = (content: string, after = "", imports = ""): string => `import { $, $e, Each, Match, Mut, Portal, Show, body, button, closest, dialog, div, form, h1, input, label, li, main, mount, p, query, queryAll, section, span, svg, svgCircle, ul } from "fia";
${imports}
declare const n: number; declare const text: string; declare const shown: boolean;
declare const rows: readonly { readonly id: string; readonly kind: "a" | "b" }[];
export const open = $(Mut(false));
body(() => { main((el) => {
h1("Page"); void el;
${content}
}); });
${after}
`;
const find = (...lines: readonly string[]): string => `export function find() { return [\n${lines.join("\n")}\n]; }`;

describe("W124: a lookup nothing in the project matches", () => {
  test("tags, ids and classes that are never created", async () => {
    const seen = await holds({ "app.ts": page(`
section({ id: "settings", class: "card big" }, () => { button("Save", { type: "button", onclick: () => {} }); });
`, find(
      `query("button"),`, `query("dialog"), // W124`, `queryAll("dialog"), // W124`,
      `query("#settings"),`, `query("#setings"), // W124`, `query("#nothing-like-it"), // W124`,
      `query(".card"),`, `query("section.big"),`, `query(".crad"), // W124`,
      `query("section > button"),`, `query("main button"),`, `query("body > main"),`, `query("html main"),`, `query("p > button"), // W124`, `query("button > section"), // W124`, `query("button.card"), // W124`,
      `query("button[type=button]"),`, `query("button[type=submit]"), // W124`, `query("[data-row]"), // W124`,
      `query("dialog, button"),`, `query("dialog, table"), // W124`, `query("button:focus"),`, `query("dialog:modal"), // W124`,
      `query("*"),`, `query(":root"),`, `query("body"),`, `query("title"),`, `query("script[src]"),`,
    )) });
    const said = (selector: string) => seen.problems.find((p) => p.message.includes(`(${JSON.stringify(selector)})`));
    expect(said("dialog")?.message).toStartWith("[Fia W124] Nothing in this project creates <dialog>, so query(\"dialog\") always gives a \"not-found\" error.");
    expect(said("#setings")?.message).toContain("Nothing in this project has the id \"setings\"");
    expect(said("#setings")?.message).toContain("Did you mean \"#settings\"?");
    expect(said("#setings")?.fixes?.map((f) => f.edits[0]?.text)).toEqual(["#settings"]);
    expect(said(".crad")?.fixes).toBeUndefined();
    expect(said("p > button")?.related?.map((r) => r.message)).toEqual(["<button> is rendered here"]);
  });

  test("what may not be there now is still created", async () => {
    await holds({
      "app.ts": page(`
Show(open, () => { dialog({ ariaLabel: "Settings", id: "settings" }, () => {}); });
Each(() => rows, (row) => { Row(row.id, row.kind); });
Match(() => (open.value ? "yes" : "no"), { yes: () => p("Yes", { id: "yes" }), no: () => p("No", { id: "no" }) });
if (shown) form({ class: "login", onsubmit: () => {} }, () => { label("Name", () => { input(); }); });
Portal(() => { div({ class: "toast" }, () => {}); });
button("Add", { type: "button", onclick: () => { const more = mount(() => { span("New", { class: "fresh" }); }, "#settings"); if (!more.ok) return; } });
svg({ viewBox: "0 0 24 24" }, () => { svgCircle({ class: "dot", r: 2 }); });
`, find(
        `query("dialog"),`, `query("#settings"),`, `query("li"),`, `query(".row-a"),`, `query(".row-c"), // W124`, `query("#yes"),`, `query("#maybe"),`, `query("form.login input"),`,
        `query(".toast"),`, `query(".fresh"),`, `query("circle.dot"),`, `query("ellipse"), // W124`,
      ), `import { Row } from "./row";`),
      "row.ts": `import { li, ul } from "fia";\nexport function Row(id: string, kind: "a" | "b") { ul(() => { li(id, { id, class: \`row-\${kind}\` }); }); }\n`,
    });
  });

  test("ids and classes with a part known at run time", async () => {
    await holds({ "app.ts": page(`
for (let i = 0; i < n; i++) div({ id: \`item-\${i}\`, class: ["cell", \`col-\${i}\`] }, () => {});
div({ class: { on: open, [\`x-\${text}\`]: true } }, () => {});
`, `${find(
      `query("#item-1"),`, `query("#item-x"), // W124`, "query(`#item-${n}`),", "query(`#tab-${n}`), // W124", "query(`#${text}`),",
      `query(".cell.col-3"),`, `query("div#item-2.cell"),`, `query("p#item-2"), // W124`, "query(`.row-${n}`),", `query(".on"),`,
    )}
export const go = (selector: string) => query(selector);
const NAME = "tab"; export const tab = () => query(\`#\${NAME}\`); // W124`) }, ["selector `#${text}`", "selector selector"].slice(1));
  });

  test("ids and classes made from a value read once: W104 for the read, and the pattern still counts", async () => {
    await holds({ "app.ts": page(`
p("a", { id: \`row-\${count.value}\` }); // W104
p("b", { id: "cell-" + count.value + "-b" }); // W104
p("c", { class: $(() => \`tab-\${count.value}\`) });
const name = $(\`Big-\${count.value}\`.toLowerCase()); // W104
p("d", { id: name.value });
const now = query(\`#row-\${count.value}\`); // W104 W127
if (now.ok) p("found");
`, find(
      `query("#row-1"), query("#cell-2-b"), query(".tab-3"), query("#big-1"),`,
      `query("#row-x"), // W124`, `query("#cell-2-c"), // W124`, `query(".tab-x"), // W124`, `query("#Big-1"), // W124`,
    ), `const count = $(Mut(1));`) });
  });

  test("ids and classes that code sets later", async () => {
    await holds({ "app.ts": page(`
div({ class: "card", id: "a" }, (card) => { card.classList.add("big"); });
`, `export function later(card: HTMLElement) {
  card.classList.toggle(open.value ? "wide" : "narrow");
  card.setAttribute("data-state", text);
  card.dataset["rowId"] = "1";
  card.title = "x";
}
${find(`query(".big"),`, `query(".wide"),`, `query(".narrow"),`, `query(".tall"), // W124`, `query("[data-state=on]"),`, `query("[data-row-id]"),`, `query("[data-other]"), // W124`, `query("[title]"),`, `query("[lang]"), // W124`)}`) });
    await holds({ "app.ts": page(`div({ class: "card" }, () => {});`, `export function set(el: HTMLElement, name: string) { el.className = name; el.id = "made"; }
${find(`query(".anything"),`, `query("#made"),`, `query("#other"), // W124`, `query("dialog"), // W124`)}`) });
  });

  test("elements made and moved with the DOM", async () => {
    await holds({ "app.ts": page(`ul({ class: "list" }, () => { li("One"); });`, `export function add(list: HTMLElement) { const made = document.createElement("canvas"); made.className = "chart"; list.append(made); }
${find(`query("canvas"),`, `query("canvas.chart"),`, `query("video"), // W124`, `query("canvas#big"), // W124`, `query("p > li"),`)}`) });
  });

  test("a component inside itself, with other arguments at each level", async () => {
    await holds({ "app.ts": page(`
Card("one", () => { Card("two", () => { Card("three", () => { Card("four", () => {
  button("More", { type: "button", onclick: () => { mount(() => span("New", { class: "fresh" })); } });
}); }); }); });
div({ class: ["cell", shown && "wide"] }, (el) => { keep(el); });
`, `function Card(id: string, children: () => void) { section({ id }, () => { children(); }); }
let kept: HTMLElement | undefined;
function keep(el: HTMLElement) { kept = el; }
export const last = () => kept;
${find(`query("#one"),`, `query("#two"),`, `query("#three"),`, `query("#four"),`, `query("#five"), // W124`, `query(".fresh"),`, `query(".wide"),`, `query(".tall"), // W124`)}`) });
  });

  test("an element function used as a value", async () => {
    await holds({ "app.ts": page(`
Heading("h3", "a"); [em, strong].forEach((make) => { make("x", { class: "word" }); });
const Tag = shown ? b : i; Tag("x"); wrap(code);
`, `const tags = { h2, h3 };
function Heading(level: "h2" | "h3", t: string) { return tags[level]({ class: "title" }, () => { span(t); }); }
function wrap(make: (t: string) => HTMLElement) { make("x"); }
${find(`query("h3.title"),`, `query("h2"),`, `query("em.word"),`, `query("i"),`, `query("code"),`, `query("h4"), // W124`, `query("dialog"), // W124`)}`, `import { b, code, em, h2, h3, i, strong } from "fia";`) });
  });

  test("what a table's own methods create", async () => {
    await holds({ "app.ts": page(`table({ class: "sums" }, (t) => { t.insertRow().insertCell(); t.createTHead(); t.createCaption(); void t.toString(); });`,
      find(`query("table td"),`, `query("tr"),`, `query("tbody"),`, `query("thead"),`, `query("caption"),`, `query("tfoot"), // W124`, `query("th"), // W124`), `import { table } from "fia";`) });
  });

  test("classes, ids and data set in ways that aren't el.name = value", async () => {
    const ways: readonly (readonly [string, string])[] = [
      [`const { classList } = el; classList.add("open");`, ".open"],
      [`const list = el.classList; list.add("open");`, ".open"],
      [`el["classList"].add("open");`, ".open"],
      [`el.classList.value = "open";`, ".open"],
      [`Object.assign(el.dataset, { state: "on" });`, "[data-state]"],
      [`const { dataset } = el; dataset["state"] = "on";`, "[data-state]"],
      [`({ id: el.id } = { id: "x" });`, "#x"],
      [`[el.id] = ["x"];`, "#x"],
      [`for (el.id of ["x"]) break;`, "#x"],
      [`Reflect.set(el, "id", "x");`, "#x"],
    ];
    for (const [code, selector] of ways) {
      const seen = await report({ "app.ts": page("", `export function change(el: HTMLElement) { ${code} }\n${find(`query("${selector}"),`, `query("dialog"),`)}`) });
      expect([code, seen.problems.map((p) => /\((".*?")\)/.exec(p.message)?.[1])]).toEqual([code, ['"dialog"']]);
    }
    // W123 has to know of them too
    await holds({ "app.ts": page(`div({ class: "main" }, (el) => { if (el.className.includes("open")) return; });`, `export function change(el: HTMLElement) { const [, { classList }] = [0, el] as const; classList.add("open"); }`) });
  });

  test("an escaped name in a selector", async () => {
    await holds({ "app.ts": page(`div({ id: "1st", class: "a:b" }, () => {});`, find(String.raw`query("#\\31 st"),`, String.raw`query(".a\\:b"),`, String.raw`query("#\\32 nd"), // W124`)) });
  });

  test("inside an element", async () => {
    await holds({ "app.ts": page(`
section({ class: "one" }, (one) => { p("In one"); const found = query("p", one); if (!found.ok) return; });
section({ class: "two" }, (two) => { span("In two"); const found = query("p", two); if (!found.ok) return; }); // W124
ul({ onclick: (e) => { const row = closest("li", e.target); if (row.ok) { const name = query("span", row.value); if (name.ok) name.value.textContent = "x"; } } }, () => { li(() => { button("Row", { type: "button" }); }); });
ul({ onclick: (e) => { const row = closest("tr", e.target); if (row.ok) row.value.remove(); } }, () => { li(() => { button("Row", { type: "button" }); }); }); // W124
`, `export const inside = (root: HTMLElement) => query("dialog", root);`) }, ["root \"dialog\""]);
  });

  test("what may come from somewhere the source doesn't show isn't reported", async () => {
    const lookup = `query("dialog"),`;
    const found = `query("main"),`;
    await holds({ "app.ts": page("", `export const set = (el: HTMLElement) => { el.innerHTML = text; };\n${find(lookup, found)}`) }, ["html \"dialog\""]);
    await holds({ "app.ts": page("", `export const make = () => document.createElement(text);\n${find(lookup)}`) }, ["element \"dialog\""]);
    await holds({ "kit.d.ts": "export declare function confetti(): void; export declare const total: () => number;", "app.ts": page("", `export const run = () => { confetti(); };\n${find(lookup)}`, `import { confetti } from "./kit";`) }, ["external \"dialog\""]);
    await holds({ "kit.d.ts": "export declare class Chart { constructor(el: Element) }", "app.ts": page("", `export const run = (el: Element) => new Chart(el);\n${find(lookup)}`, `import { Chart } from "./kit";`) }, ["external \"dialog\""]);
    // A package's function that gives a number draws nothing
    await holds({ "kit.d.ts": "export declare function total(): number;", "app.ts": page("", `export const run = () => total();\n${find(`${lookup} // W124`)}`, `import { total } from "./kit";`) });
    // A library of components has no page
    await holds({ "card.ts": `import { p, query } from "fia";\nexport const Card = () => p("x");\nexport const all = () => query("dialog");\n` }, ["no-page \"dialog\""]);
  });

  test("a package's function counts only where the page can load it", async () => {
    const lookup = find(`query("dialog"),`);
    const missed = find(`query("dialog"), // W124`);
    const kit = { "kit.d.ts": "export declare function start(): void;" };
    const script = `import { start } from "../kit";\nstart();\n`;
    const app = (after: string, imports = "") => page("", after, imports);
    const external = ["external \"dialog\""];
    // A test's setup file and a build script, as in a new app
    await holds({ ...kit, "app.ts": app(missed), "test/setup.ts": script, "scripts/build.ts": script });
    // A test loads the app, not the other way round
    await holds({ ...kit, "app.ts": app(missed), "test/app.test.ts": `import { find } from "../app";\n${script}find();\n` });
    // Loaded with the app: by name, through another file, for later, and as a file that exports nothing
    await holds({ ...kit, "app.ts": app(lookup, `import "./src/widget";`), "src/widget.ts": script }, external);
    await holds({ ...kit, "app.ts": app(lookup, `import { x } from "./x"; void x;`), "x.ts": `export * from "./src/widget";\nexport const x = 1;\n`, "src/widget.ts": script }, external);
    await holds({ ...kit, "app.ts": app(`export const later = () => import("./src/widget");\n${lookup}`), "src/widget.ts": script }, external);
    await holds({ "kit.d.ts": "declare function start(): void;", "app.ts": app(lookup, `import "./widget";`), "widget.ts": "start();\n" }, external);
    // By a name nobody can read here, or by a script tag
    await holds({ ...kit, "app.ts": app(`export const later = (name: string) => import(\`./src/\${name}.ts\`);\n${lookup}`), "src/widget.ts": script }, external);
    await holds({ ...kit, "app.ts": app(`export const load = () => document.createElement("script");\n${lookup}`), "src/widget.ts": script }, external);
    const tag = (src: string, after: string) => app(after, `import { head, script, title } from "fia";\nhead(() => { title("Page"); script({ src: ${src} }); });`);
    await holds({ ...kit, "app.ts": tag(`"/src/widget.js"`, lookup), "src/widget.ts": script }, external);
    await holds({ ...kit, "app.ts": tag("text", lookup), "src/widget.ts": script }, external);
    await holds({ ...kit, "app.ts": tag(`"https://example.com/count.js"`, missed), "src/widget.ts": script });
    // A lookup outside the page may look at what its own file started
    await holds({ ...kit, "app.ts": app(""), "scripts/build.ts": `import { query } from "fia";\n${script}export const found = () => query("dialog");\n` }, external);
  });

  test("what an HTML file loads", async () => {
    const files = (mark: string) => ({ "kit.d.ts": "export declare function start(): void;", "scripts/check.ts": `import { start } from "../kit";\nstart();\n`, "src/app.ts": `import { mount, p, query } from "fia";
const app = mount(() => { p("Hello"); }, "#app"); if (!app.ok) console.error(app.error.message);
export const found = () => query("dialog");${mark}
` });
    const html = (scripts: string) => ({ pages: [`<!doctype html><html lang="en"><body><div id="app"></div>${scripts}</body></html>`] });
    const external = ["external \"dialog\""];
    await holds(files(" // W124"), [], html(`<script type="module" src="/src/app.ts"></script>`));
    await holds(files(" // W124"), [], html(`<script>document.documentElement.dataset.theme = "dark"</script><script type="module" src="./src/app.js?v=2"></script>`));
    await holds(files(""), external, html(`<script type="module" src="/src/app.ts"></script><script type="module" src="/scripts/check.ts"></script>`));
    await holds(files(""), external, html(`<script type="module" src="/src/app.ts"></script><script type="module">import "/scripts/check.ts"</script>`));
    // A bundle, or a script the server adds: what is in it isn't known
    await holds(files(""), external, html(`<script src="/dist/bundle.js"></script>`));
    await holds(files(""), external, html(""));
  });

  test("Fia linked as source isn't gone through", async () => {
    const files = { "app.ts": page("", find(`query("dialog"), // W124`)), "scripts/check.ts": `import { checkProject } from "fia/analyzer";\nvoid checkProject;\nexport const check = (options: Parameters<typeof checkProject>[0]) => checkProject(options);\n` };
    const start = performance.now();
    await holds(files);
    // It took minutes: every function of the analyzer was run. Now about a second
    expect(performance.now() - start).toBeLessThan(15_000);
  }, 60_000);

  test("an app mounted into an HTML file", async () => {
    const files = { "app.ts": `import { mount, p, query } from "fia";
const app = mount(() => { p("Hello"); }, "#app"); if (!app.ok) console.error(app.error.message);
export function find() { return [
query("p"),
query("#app > p"),
query("header p"), // W124
query("noscript.banner"),
query("dialog"), // W124
]; }
` };
    const unmarked = { "app.ts": files["app.ts"].replaceAll(" // W124", "") };
    const seen = await holds(unmarked, ["html-file \"noscript.banner\"", "html-file \"dialog\""]);
    expect(formatSummary(seen, dir)).toContain("not checked: 2 lookups for something nothing here renders, so it must be in the HTML file the app is mounted into (give that file in `pages`): \"noscript.banner\", \"dialog\" (first at ");
    await holds(files, [], { pages: ["<!doctype html><html lang=en><body><noscript class='banner top'>On</noscript><main><div id=\"app\"></div></main><script>'<dialog>'</script></body></html>"] });
  });

  test("a fix looks for what was meant, and settles it", async () => {
    const source = page(`div({ id: "main-panel" }, () => {});`, `export const panel = () => query("#main-pannel"); // W124`);
    const seen = await holds({ "app.ts": source });
    const fixed = applyEdits(source, seen.problems[0]!.fixes![0]!.edits).replace(" // W124", "");
    expect(fixed).toContain("query(\"#main-panel\")");
    await holds({ "app.ts": fixed });
  });
});

describe("W125: the DOM's own lookups", () => {
  test("each is reported, matches() isn't, and strictErrors: false allows them", async () => {
    const lines = ["querySelector(\"main\")", "querySelectorAll(\"main\")", "getElementById(\"x\")", "getElementsByClassName(\"x\")", "getElementsByTagName(\"p\")", "getElementsByName(\"x\")"];
    const source = page("", `${find(...lines.map((l) => `document.${l}, // W125`), `document.body.closest("html"), // W125`, `document.body.matches("body"),`)}`);
    const seen = await holds({ "app.ts": source });
    expect(seen.problems[0]?.message).toContain("querySelector() gives null when it finds nothing");
    expect(seen.problems[0]?.message).toContain("Use query(selector)");
    await holds({ "app.ts": source.replaceAll(" // W125", "") }, [], { strictErrors: false });
  });
});

describe("W123: a class looked for in the text of className, or that nothing gives", () => {
  test("a text no class has, and one that is part of another class", async () => {
    const source = page(`
div({ class: "main" }, (main) => { if (main.className.includes("aasd")) return; }); // W123
div({ class: "main domain" }, (el) => { if (el.className.includes("main")) return; }); // W123
div({ class: ["undone", shown && "done"] }, (el) => { if (el.className.includes("done")) return; }); // W123
div({ class: ["main", shown && "wide"] }, (el) => { if (el.className.indexOf("tall") !== -1) return; }); // W123
div({ class: { main: true, open } }, (el) => { if (el.className.match(/closed/)) return; }); // W123
div({ class: \`item-\${n}\` }, (el) => { if (el.className.includes("row")) return; }); // W123
div(() => {}, );
div({ class: "main wide" }, (el) => { if (el.className.includes("main")) return; });
div({ class: \`item-\${n}\` }, (el) => { if (el.className.includes("item-")) return; });
div({ class: text }, (el) => { if (el.className.includes("main")) return; });
div({ class: "main" }, (el) => { el.className = text; if (el.className.includes("other")) return; });
`).replace("div(() => {}, );\n", "");
    // The last one's class is set by code, which makes every other one open too
    const [own, last] = [source.split("\n").filter((l) => !l.includes("el.className = text")).join("\n"), source.replaceAll(" // W123", "")];
    const seen = await holds({ "app.ts": own });
    const said = (part: string) => seen.problems.find((p) => p.message.includes(part));
    expect(said("aasd")?.message).toContain("is always false: \"aasd\" is in none of the classes this element is given: \"main\"");
    const fix = said("undone")?.fixes?.[0];
    expect(fix?.applicability).toBe("safe");
    expect(applyEdits(own, fix!.edits)).toContain("if (el.classList.contains(\"done\")) return;");
    // Asked for another way, it would be there each time: that is no fix
    expect(said("always finds it")?.message).toContain('el has "main" from the start, and no code takes it away. Remove the test.');
    expect(said("always finds it")?.fixes ?? []).toEqual([]);
    await holds({ "app.ts": last });
  });

  test("a class that nothing gives the element", async () => {
    const seen = await holds({ "app.ts": page(`
div({ class: "main" }, (el) => { if (el.classList.contains("mian")) return; }); // W123
div({ class: "main domain" }, (el) => { if (el.classList.contains("mai")) return; }); // W123
div({ class: ["main", shown && "wide"] }, (el) => { if (el.classList.contains("tall")) return; }); // W123
div({ class: { main: true, "is-on": false } }, (el) => { if (el.classList?.contains("is-off")) return; }); // W123
div({ class: \`item-\${n}\` }, (el) => { if (el.classList.contains("item-x")) return; }); // W123
div({ class: "main domain" }, (el) => { if (el.classList.contains("main")) return; }); // W123
div({ class: ["main", shown && "wide"] }, (el) => { if (el.classList.contains("wide")) return; });
div({ class: { main: true, "is-on": false } }, (el) => { if (el.classList.contains("is-on")) return; }); // W123
div({ class: \`item-\${n}\` }, (el) => { if (el.classList.contains("item-2")) return; });
div({ class: text }, (el) => { if (el.classList.contains("other")) return; });
div({ class: "main" }, (el) => { if (el.contains(document.activeElement)) return; });
`) });
    expect(seen.problems[0]?.message).toContain('el.classList.contains("mian") is always false: el only has "main" here, and nothing that runs before gives it "mian". Ask for one it has, add this one first, or remove the test.');
  });

  test("no order is taken for granted once other code may have run", async () => {
    // Later code in one branch says nothing about the other, nor about what comes after both
    await holds({ "app.ts": page(`
div({ class: "kept" }, (el) => { if (shown) { el.className = "off"; setTimeout(() => { el.classList.add("timed"); }, 100); } else if (el.classList.contains("kept")) save(); });
div({ class: "still" }, (el) => { if (shown) { el.className = "off"; queueMicrotask(() => { el.classList.remove("off"); }); } if (el.classList.contains("still")) save(); });
div({ class: "then" }, (el, onMount) => { if (shown) { el.className = "off"; onMount(() => { el.classList.remove("off"); }); } button("Look", { onclick: () => { if (el.classList.contains("then")) save(); } }); });
div(() => { if (shown) div({ class: "inner" }, (el) => { setTimeout(() => { el.classList.add("timed"); }, 100); if (el.classList.contains("never")) save(); }); }); // W123
`) });
    // In a loop, what is written after it runs before it the next time
    await holds({ "app.ts": page(`
div({ class: "card" }, (el) => { button("On", { onclick: () => { el.classList.add("again"); } }); button("Look", { onclick: () => { el.classList.remove("again"); for (const x of [1, 2]) { if (el.classList.contains("again")) save(); open.value = x > 1; } } }); });
div({ class: "card" }, (el) => { button("On", { onclick: () => { el.classList.add("each"); } }); button("Look", { onclick: () => { el.classList.remove("each"); [1, 2].forEach((x) => { if (el.classList.contains("each")) save(); open.value = x > 1; }); } }); });
div({ class: "card" }, (el) => { button("On", { onclick: () => { el.classList.add("asked"); } }); button("Look", { onclick: () => { el.classList.remove("asked"); while (n > 1) { look(el); open.value = true; } } }); });
div({ class: "card" }, (el) => { button("On", { onclick: () => { el.classList.add("after"); } }); button("Look", { onclick: () => { el.classList.remove("after"); if (el.classList.contains("after")) save(); open.value = true; } }); }); // W123
`, `function look(el: HTMLElement) { if (el.classList.contains("asked")) save(); }`) });
    // Code that gives the class to an element nobody knows may give it to this one
    await holds({ "app.ts": page(`
div({ class: "card" }, (el) => { keep.push(el); button("Look", { onclick: () => { if (el.classList.contains("kept")) save(); } }); });
div({ class: "card" }, (el) => { keep.push(el); button("Look", { onclick: () => { if (el.classList.contains("named")) save(); } }); });
`, `const keep: HTMLElement[] = [];
export const later = () => { keep[0]!.className = "kept"; api.box.className = "named"; api.box.setAttribute("class", "named"); };
declare const api: { readonly box: HTMLElement };`) });
    // Each handler takes a class away that another gives, and asks for it after a line that may run other code
    const between = {
      value: "open.value = true;", step: "count.value++;", less: "--count.value;", add: "count.value += 1;", call: "open(true);", index: 'open["value"] = true;', pair: "[open.value] = [true];",
      key: "store.on = true;", known: 'store["on"] = true;', gone: "delete store.sizes[text];", push: "store.list.push(1);", assign: "Object.assign(store, { on: true });", deep: "store.deep.on = true;",
      batched: "batch(() => { open.value = true; });", helper: "flip();", given: "flipIt(open);", callback: "[1].forEach(() => { open.value = true; });", component: "Child();", perhaps: "if (shown) open.value = true;",
      outside: "outside();", method: "api.go();", made: "new Thing();", tagged: "tag`x`;", awaited: "await null;", each: "for await (const x of [1]) void x;",
      // These run nothing else
      nothing: "", variable: "let i = 1; i++; void i;", title: 'el.title = "x"; el.hidden = true;', read: "void open.value;", list: "void [1].map((x) => x + 1); for (const x of [1]) void x;", built: "void new Map(); void new Date();", log: 'console.log("x");',
    };
    const quiet = ["nothing", "variable", "title", "read", "list", "built", "log"];
    const lines = Object.entries(between).map(([name, code]) => `div({ class: "card" }, (el) => { button("On", { onclick: () => { el.classList.add("${name}"); } }); button("Look", { onclick: ${code.includes("await") ? "async " : ""}() => { el.classList.remove("${name}"); ${code} if (el.classList.contains("${name}")) save(); } }); });${quiet.includes(name) ? " // W123" : ""}`);
    await holds({ "app.ts": page(`\n${lines.join("\n")}\n`, `declare function outside(): void; declare function tag(t: TemplateStringsArray): void; declare const api: { go(): void }; declare class Thing {}
const count = $(Mut(0));
const store = $(Mut({ on: false, sizes: {} as Record<string, number>, list: [] as number[], deep: { on: false } })) as { on: boolean; sizes: Record<string, number>; list: number[]; deep: { on: boolean } };
function flip() { open.value = true; }
function flipIt(to: { value: boolean }) { to.value = true; }
function Child() { open.value = true; }`, 'import { batch } from "fia";') });
  });

  test("a getter read between the lines may run other code", async () => {
    const between = {
      literal: "void box.on;", index: 'void box["on"];', keyed: "void box[text as \"on\"];", taken: "const { on } = box; void on;", renamed: "const { on: it } = box; void it;", into: "let on = 0; ({ on } = box); void on;", rest: "const { ...all } = box; void all;", copied: "void { ...box };",
      listed: "void Object.values(box);", written: "void JSON.stringify(box);", instance: "void thing.on;", own: "void Thing.count;", typed: "void seen.on;", given: "take(box);", inline: "takes(box);", through: "void outer.inner;", hidden: "void outer.first;", deep: "void deep.box.on;", perhaps: "void maybe?.on;",
      declared: "void api.live;", declaredIn: "void ext.live;", outsideDeep: "void api.ext.live;", defined: "void odd.set;", redefined: "void changed.later;", used: "if (thing.on > 1) save();", argued: "Number(thing.on);", compound: "box.on += 1;",
      // These only read, whatever they are called
      sum: "void quiet.sum;", doubled: "void quiet.doubled;", both: "void quiet.both;", taking: "const { sum } = quiet; void sum;", copying: "void { ...quiet };", instanceQuiet: "void thing.size;",
      plain: "void user.name; const { name } = user; void name;", dom: "void el.className; void el.childNodes.length; void el.classList.length; void document.title; void location.href;", page: "void window.innerWidth; void [1].length; void text.length;", signal: "void open.value; void open.peek();",
    };
    const quiet = ["sum", "doubled", "both", "taking", "copying", "instanceQuiet", "plain", "dom", "page", "signal"];
    const lines = Object.entries(between).map(([name, code]) => `div({ class: "card" }, (el) => { button("On", { onclick: () => { el.classList.add("${name}"); } }); button("Look", { onclick: () => { el.classList.remove("${name}"); ${code} if (el.classList.contains("${name}")) save(); } }); });${quiet.includes(name) ? " // W123" : ""}`);
    await holds({
      "app.ts": page(`\n${lines.join("\n")}\n`, `const box = { get on(): number { open.value = true; return 1; }, set on(_: number) {} };
class Thing { get on() { flip(); return 1; } get size() { return this.width * 2; } width = 1; static get count() { open.value = !open.value; return 1; } }
const thing = new Thing();
const seen: Seen = box; interface Seen { readonly on: number }
const outer = { get inner() { return box.on; }, get first() { const { on } = box; return on; } };
const deep = { box };
const maybe: Seen | undefined = shown ? box : undefined;
const quiet = { n: 1, get sum() { return this.n + 1; }, get doubled() { return open.value ? 2 : 1; }, get both() { return this.sum; } };
const user = { name: "Ada" };
const odd = Object.defineProperty({} as { set: number }, "set", { get() { flip(); return 1; } });
const changed = { later: 1 }; Object.defineProperty(changed, "later", { get: () => { flip(); return 1; } });
declare const api: { get live(): number; readonly ext: Ext };
declare const ext: Ext;
function flip() { open.value = true; }
function take(from: Seen) { void from.on; }
function takes({ on }: Seen) { void on; }`, 'import type { Ext } from "./ext";'),
      "ext.d.ts": "export declare class Ext { get live(): number; }",
    });
    // A proxy may have a getter of any name
    await holds({ "app.ts": page(`
div({ class: "card" }, (el) => { button("On", { onclick: () => { el.classList.add("on"); } }); button("Look", { onclick: () => { el.classList.remove("on"); void proxy.any; if (el.classList.contains("on")) save(); } }); });
div({ class: "card" }, (el) => { button("On", { onclick: () => { el.classList.add("off"); } }); button("Look", { onclick: () => { el.classList.remove("off"); void open.value; if (el.classList.contains("off")) save(); } }); }); // W123
`, "const proxy = new Proxy({ any: 1 }, { get: () => { open.value = true; return 1; } });") });
  });

  test("a class that code gives the element, before or after it is asked for", async () => {
    // Before, in a handler, in another function, and as part of a longer text
    await holds({ "app.ts": page(`
section({ class: "old" }, (el) => { el.classList.add("super"); el.classList.remove("old"); if (el.classList.contains("super")) return; }); // W123
div({ class: "card" }, (el) => { button("Open", { onclick: () => { el.classList.toggle("open"); } }); if (el.classList.contains("open")) return; }); // W123
div({ class: "card" }, (el) => { button("Open", { onclick: () => { el.classList.toggle("open"); } }); button("Look", { onclick: () => { if (el.classList.contains("open")) save(); } }); });
div({ class: "card" }, (el) => { mark(el); if (el.classList.contains("marked")) return; }); // W123
div({ class: "card" }, (el) => { if (el.classList.contains("late")) return; }); // W123
div({ class: "card" }, (el) => { button("Look", { onclick: () => { if (el.classList.contains("late")) save(); } }); });
`, `function mark(el: HTMLElement) { el.classList.replace("card", "marked"); }
export const change = (el: HTMLElement) => { el.className = "very late"; };`) });
    // It had the class when it was asked, each time
    await holds({ "app.ts": page(`
div({ class: "card old" }, (el) => { if (el.classList.contains("old")) el.title = "Old"; el.classList.remove("old"); }); // W123
div({ class: "first" }, (el) => { if (el.classList.contains("first")) el.title = "First"; el.className = "second"; }); // W123
div({ class: "first big" }, (el) => { if (el.className.includes("first")) el.title = "First"; el.setAttribute("class", "third"); });
div({ class: "left" }, (el) => { if (el.classList.contains("left")) el.classList.replace("left", "right"); }); // W123
div({ class: "gone" }, (el) => { if (el.classList.contains("gone")) el.removeAttribute("class"); }); // W123
`) });
    // It had the class once, or gets it only afterwards
    const seen = await holds({ "app.ts": page(`
section({ class: "old-css ninja" }, (el) => { el.classList.add("bros"); el.classList.remove("ninja"); if (el.classList.contains("a")) return; }); // W123
div({ class: "old ninja" }, (el) => { el.classList.remove("ninja"); if (el.classList.contains("ninja")) return; }); // W123
div({ class: "card" }, (el) => { if (el.classList.contains("soon")) return; el.classList.add("soon"); }); // W123
div({ class: "card" }, (el) => { if (el.classList.contains("")) return; }); // W123
div((el) => { if (el.classList.contains("card")) return; }); // W123
div({ class: "md:flex p-1.5" }, (el) => { if (el.classList.contains("lg:flex")) return; }); // W123
div({ class: "md:flex p-1.5" }, (el) => { if (el.classList.contains("md:flex") && el.classList.contains("p-1.5")) return; }); // W123 W123
div({ class: "card" }, (el) => { if (shown) el.classList.add("wide"); if (el.classList.contains("wide")) return; });
`) });
    expect(seen.problems.map((p) => p.message).join("\n")).toContain('el only has "bros", "old-css" here');
    // What the rest of the project does to other elements, or to any, can't come in between
    await holds({ "app.ts": page(`
section({ class: "card" }, (el) => { console.log(el.classList); if (el.classList.contains("open")) return; }); // W123
section({ class: "card" }, (el) => { if (el.classList.contains("open")) return; const q = query("section"); if (q.ok) q.value.className = "open"; }); // W123 W127
section({ class: "card" }, (el) => { const q = query("section"); if (q.ok) q.value.className = "open"; if (el.classList.contains("open")) return; }); // W127
`, `export const change = (el: HTMLElement) => { for (const name of ["class", "title"]) el.setAttribute(name, text); };`) });
    // Code that runs later, or again, may find what other code did
    await holds({ "app.ts": page(`
div({ class: "card" }, (el) => { for (let i = 0; i < 2; i++) { if (el.classList.contains("twice")) save(); el.classList.add("twice"); } });
div({ class: "card" }, (el) => { button("Look", { onclick: async () => { await null; if (el.classList.contains("waited")) save(); } }); button("Go", { onclick: () => { el.classList.add("waited"); } }); });
div({ class: "card" }, (el) => { setTimeout(() => { if (el.classList.contains("timed")) save(); }, 100); el.classList.add("timed"); }); // W123
div({ class: "card" }, (el) => { Show(open, () => { el.className = "shown"; button("Look", { onclick: () => { if (el.classList.contains("shown")) save(); } }); }); el.className = "done"; });
div({ class: "card" }, (el) => { $e(() => { if (open.value) el.className = "lit"; }); el.className = "done"; button("Look", { onclick: () => { if (el.classList.contains("lit")) save(); } }); });
div({ class: "card" }, (el) => { el.className = "early"; el.className = "done"; button("Look", { onclick: () => { if (el.classList.contains("early")) save(); } }); }); // W123
div({ class: "card" }, (el) => { $e(() => { if (open.value) el.className = "now"; }); el.className = "done"; open.value = true; if (el.classList.contains("now")) save(); });
div({ class: "card" }, (el) => { Show(open, () => { el.className = "again"; }); el.className = "done"; open.value = true; if (el.classList.contains("again")) save(); });
div({ class: "card" }, (el) => { $e(() => { if (open.value) el.classList.add("back"); }); button("Look", { onclick: () => { el.classList.remove("back"); open.value = true; if (el.classList.contains("back")) save(); } }); });
`) });
    // Rendering that starts an event runs its handler at once; a handler elsewhere that does changes nothing here
    await holds({ "app.ts": page(`
div({ class: "card" }, (el) => { const go = button("Go", { onclick: () => { el.className = "clicked"; } }); button("Look", { onclick: () => { el.className = "done"; go.click(); if (el.classList.contains("clicked")) save(); } }); });
div({ class: "card" }, (el) => { const go = button("Go", { onclick: () => { el.classList.add("other"); } }); button("Look", { onclick: () => { el.classList.remove("other"); go.click(); if (el.classList.contains("other")) save(); } }); });
div({ class: "card" }, (el) => { const go = button("Go", { onclick: () => { el.classList.add("helped"); } }); button("Look", { onclick: () => { el.classList.remove("helped"); press(go); if (el.classList.contains("helped")) save(); } }); });
div({ class: "card" }, (el) => { button("On", { onclick: () => { el.classList.add("plain"); } }); button("Look", { onclick: () => { el.classList.remove("plain"); if (el.classList.contains("plain")) el.title = "Never"; } }); }); // W123
`, `function press(to: HTMLElement) { to.click(); }
body(() => { const el = div({ class: "card" }); const go = button("Go", { onclick: () => { el.className = "gone"; } }); el.className = "done"; go.click(); if (el.classList.contains("gone")) save(); });`) });
    await holds({ "app.ts": page(`
div({ class: "card" }, (el) => { const go = button("Go", { onclick: () => { el.className = "clicked"; } }); button("Look", { onclick: () => { go.focus(); } }); if (el.classList.contains("clicked")) save(); }); // W123
`) });
    // One whose name isn't known may be any
    await holds({ "app.ts": page(`div({ class: "card" }, (el) => { button("Look", { onclick: () => { if (el.classList.contains("open")) save(); } }); });`, `export const change = (el: HTMLElement) => { el.classList.add(text); };`) });
  });
});

describe("W123: a class the element always has", () => {
  test("where it is asked for", async () => {
    const seen = await holds({ "app.ts": page(`
div({ class: "card" }, (el) => { if (el.classList.contains("card")) save(); }); // W123
div({ class: "card" }, (el) => { el.classList.add("x"); if (!el.classList.contains("x")) save(); }); // W123
div({ class: "card" }, (el) => { if (shown) el.classList.add("x"); else el.className = "x y"; if (el.classList.contains("x")) save(); }); // W123
div({ class: "card" }, (el) => { button("Look", { onclick: () => { el.classList.add("y"); if (el.classList.contains("y")) save(); } }); }); // W123
div({ class: text }, (el) => { el.classList.add("z"); if (el.classList.contains("z")) save(); }); // W123
div({ class: "card" }, (el) => { setTimeout(() => { if (el.classList.contains("card")) save(); }, 100); }); // W123
div({ class: "gone" }, (el) => { if (el.classList.contains("gone")) save(); el.classList.remove("gone"); }); // W123
`) });
    expect(seen.problems[0]?.message).toContain('el.classList.contains("card") is always true: el has "card" each time the code gets here, and nothing that runs before takes it away. Remove the test, or ask for a class that comes and goes.');
  });

  // (a test for each way: together they take about as long as one test may)
  describe("not when a handler may take it away before another one asks", () => {
    const ways = {
      remove: 'el.classList.remove("remove");', toggle: 'el.classList.toggle("toggle");', force: 'el.classList.toggle("force", shown);', replace: 'el.classList.replace("replace", "other");', set: 'el.className = "other";',
      attribute: 'el.setAttribute("class", "other");', none: 'el.removeAttribute("class");', named: "el.classList.remove(text);", node: 'el.attributes.removeNamedItem("class");', removedNs: 'el.removeAttributeNS(null, "class");', assigned: 'Object.assign(el, { className: "other" });', list: "const { classList } = el; void classList;",
    };
    const keeps = { add: 'el.classList.add("other");', forced: 'el.classList.toggle("forced", true);', others: 'el.classList.remove("other");', rewritten: 'el.className = "rewritten other";' };
    const line = ([name, code]: readonly [string, string], mark = "") => `div({ class: "${name}" }, (el) => { button("Go", { onclick: () => { ${code} } }); button("Look", { onclick: () => { if (el.classList.contains("${name}")) save(); } }); });${mark}`;
    for (const way of Object.entries(ways)) test(way[0], async () => { await holds({ "app.ts": page(`\n${line(way)}\n`) }); });
    test("but when it changes other classes", async () => { await holds({ "app.ts": page(`\n${Object.entries(keeps).map((k) => line(k, " // W123")).join("\n")}\n`) }); });
  });

  test("not when other code may take it away, or the source doesn't say", async () => {
    await holds({ "app.ts": page(`
div({ class: ["card", shown && "wide"] }, (el) => { if (el.classList.contains("wide")) save(); });
div({ class: "a" }, (el) => { if (shown) el.classList.remove("a"); if (el.classList.contains("a")) save(); });
div({ class: "b" }, (el) => { for (const x of [1, 2]) { if (el.classList.contains("b")) save(); if (x > 1) el.classList.remove("b"); } });
div({ class: "c" }, (el) => { $e(() => { if (open.value) el.classList.remove("c"); }); open.value = true; if (el.classList.contains("c")) save(); });
div({ class: "card" }, (el) => { $e(() => { if (open.value) el.classList.remove("d"); }); button("Look", { onclick: () => { el.classList.add("d"); open.value = true; if (el.classList.contains("d")) save(); } }); });
div({ class: "card" }, (el) => { button("Off", { onclick: () => { el.classList.remove("e"); } }); button("Look", { onclick: async () => { el.classList.add("e"); await null; if (el.classList.contains("e")) save(); } }); });
div({ class: "card" }, (el) => { button("Look", { onclick: () => { el.classList.add("f"); el.classList.remove(text); if (el.classList.contains("f")) save(); } }); });
section({ class: "g" }, (el) => { const q = query("section"); if (q.ok) q.value.className = "other"; if (el.classList.contains("g")) save(); });
div({ class: "h" }, (el) => { button("Look", { onclick: () => { if (el.classList.contains("h")) { el.classList.remove("h"); save(); } } }); });
div({ class: text }, (el) => { if (el.classList.contains("i")) save(); });
`) });
  });

  test("added and taken away again, or the other way round, in one handler", async () => {
    const both = await holds({ "app.ts": page(`
div({ class: "card" }, (el) => { button("Look", { onclick: () => { el.classList.add("j"); el.classList.remove("j"); if (el.classList.contains("j")) save(); } }); }); // W123
div({ class: "card" }, (el) => { button("Look", { onclick: () => { el.classList.remove("k"); el.classList.add("k"); if (el.classList.contains("k")) save(); } }); }); // W123
div({ class: "card" }, (el) => { button("Look", { onclick: () => { el.classList.add("l"); el.classList.replace("l", "m"); if (el.classList.contains("l")) save(); } }); }); // W123
`) });
    expect(both.problems.map((p) => /contains\("(.)"\) is always (\w+)/.exec(p.message)?.slice(1).join(" "))).toEqual(["j false", "k true", "l false"]);
  });

  test("not when other functions have the element, or ask for several", async () => {
    // Code that takes it from an element nobody knows
    await holds({ "app.ts": page(`div({ class: "card" }, (el) => { button("Look", { onclick: () => { if (el.classList.contains("card")) save(); } }); });`, `export const change = (el: HTMLElement) => { el.classList.remove("card"); };`) });
    // Handed to code that can't be followed
    await holds({ "kit.d.ts": "export declare function animate(el: Element): void;", "app.ts": page(`div({ class: "card" }, (el) => { animate(el); if (el.classList.contains("card")) save(); });`, "", `import { animate } from "./kit";`) });
    // A helper that asks for several elements, one of which has it
    await holds({ "app.ts": page(`
div({ class: "card" }, (el) => { look(el); });
div({ class: "other" }, (el) => { look(el); });
`, `function look(el: HTMLElement) { if (el.classList.contains("card")) save(); }`) });
  });

  test("a test's expectation is one on purpose", async () => {
    await holds({ "app.test.ts": `import { div, mount } from "fia";
declare function expect(value: unknown): { toBe(value: unknown): void }; declare function assert(value: unknown): void;
const app = mount(() => div({ class: "card" }), "#app"); if (!app.ok) console.error(app.error.message);
export const Card = () => div({ class: "card" }, (el) => {
expect(el.classList.contains("card")).toBe(true);
expect(el.classList.contains("open")).toBe(false);
assert(!el.classList.contains("open"));
console.assert(el.classList.contains("card"));
if (el.classList.contains("card")) console.log("card"); // W123
});
` });
  });
});

describe("the parts", () => {
  test("meet(): whether one text can have both forms", () => {
    const item = `item-${ANY_NUMBER}`;
    for (const [a, b, both] of [[item, "item-12", true], [item, "item-x", false], [item, `${ANY_TEXT}-3`, true], [item, `tab-${ANY_TEXT}`, false], [`a${ANY_TEXT}`, `${ANY_TEXT}b`, true], ["a", "a", true], ["a", "b", false]] as const) {
      expect([a, b, meet(a, b)]).toEqual([a, b, both]);
      expect([b, a, meet(b, a)]).toEqual([b, a, both]);
    }
  });
  test("readHtml(): the elements of a file, as the browser finds them", () => {
    const html = `<!doctype html><!-- <dialog> --><html lang="en"><head><title>A &lt;b></title><meta charset=utf-8></head><body class='one two'><img src="a>b.png"><p id=x>Hi<br/><span data-a="1 &amp; 2">y</span></p><script>if (a < b) "<ul>"</script></body></html>`;
    const doc = new DOMParser().parseFromString(html.replace("a>b.png", "a.png"), "text/html");
    const elements = readHtml(html);
    expect(elements.map((e) => e.el.tag.slice(5))).toEqual([...doc.querySelectorAll("*")].map((e) => e.localName));
    const has = (text: string) => elements.some((e) => matches(e.el, e.ancestors, parseSelector(text)!, true) === true);
    for (const text of ["body.two > p#x > span", "[data-a='1 & 2']", "html[lang=en]", "p br"]) expect([text, has(text)]).toEqual([text, true]);
    for (const text of ["dialog", "ul", "b", "br span", "img p"]) expect([text, has(text)]).toEqual([text, false]);
  });
  test("nearest(): what a name was meant to be", () => {
    expect(nearest("mainPanel", ["main", "main-panel"])).toBe("main-panel");
    expect(nearest("setings", ["settings", "other"])).toBe("settings");
    expect(nearest("dialog", ["main"])).toBeUndefined();
  });
});

/** By the code each is about first. Each is a page of its own, and the lines with W127, W128 or W129 at their end are the ones reported. */
const TIMES: Readonly<Record<"W127" | "W128" | "W129", Readonly<Record<string, string>>>> = {
  W127: {
    "removed on the next line": `
body(() => { 
  const m = main(() => { h1("Hi"); });
  m.remove();
  const r = query("main"); // W127
  if (r.ok) console.log(r.value);
});
`,
    "removed in a microtask of its own callback, which works": `
const open = $(Mut(true));
body(() => {
  main((mainElement) => {
    const showExamples = $(Mut(false));
    setTimeout(() => { showExamples.value = true; }, 1000);
    h1("Fia", (h) => { h.classList.add("x"); });
    Show(showExamples, () => { p("examples"); });
    queueMicrotask(() => { mainElement.remove(); });
  });
  const r = query("main");
  if (r.ok) console.log(r.value);
  setTimeout(() => { const q = query("main"); if (q.ok) console.log(q.value); }, 0); // W127
});
`,
    "append after remove, put back": `
body((b) => {
  const m = main(() => { h1("Hi"); });
  m.remove();
  m.append(document.createTextNode("11"));
  b.append(m);
  const r = query("main"); if (r.ok) console.log(r.value);
});
`,
    "put back at document.body later": `
body(() => {
  const m = main(() => { h1("Hi"); });
  m.remove();
  m.textContent = "x";
  setTimeout(() => { document.body.append(m); }, 10);
  const r = query("main"); if (r.ok) console.log(r.value);
});
`,
    "child of removed": `
body(() => {
  const m = main(() => { h1("Hi", { id: "t" }); });
  m.remove();
  const r = query("#t"); if (r.ok) console.log(r.value); // W127
  const q = query("h1", m); if (q.ok) console.log(q.value); // W129
});
`,
    "early": `
body(() => {
  const a = query("main"); if (a.ok) console.log(a.value); // W127
  main(() => { h1("Hi");
    const b = query("h1"); if (b.ok) console.log(b.value); // W127
    queueMicrotask(() => { const c = query("h1"); if (c.ok) console.log(c.value); });
  });
});
`,
    "branch": `
body(() => {
  const m = main(() => { h1("Hi"); });
  if (cond) m.remove();
  const a = query("main"); if (a.ok) console.log(a.value);
  m.textContent = "x";
});
`,
    "timers in order": `
body(() => {
  const m = main(() => { h1("Hi"); });
  setTimeout(() => m.remove(), 10);
  setTimeout(() => { const a = query("main"); if (a.ok) console.log(a.value); }, 10); // W127
  setTimeout(() => { const a = query("main"); if (a.ok) console.log(a.value); }, 5);
  requestAnimationFrame(() => { const a = query("main"); if (a.ok) console.log(a.value); });
});
`,
    "then chain": `
body(() => {
  const m = main(() => { h1("Hi"); });
  Promise.resolve().then(() => { m.remove(); }).then(() => { const a = query("main"); if (a.ok) console.log(a.value); }).catch(() => {}); // W127
});
`,
    "handler": `
body(() => {
  const m = main(() => { h1("Hi"); });
  button("Close", { type: "button", onclick: () => { m.remove(); const a = query("main"); if (a.ok) console.log(a.value); } }); // W127
});
`,
    "onMount remove": `
body(() => {
  main((m, onMount) => { h1("Hi"); onMount(() => { m.remove(); }); });
  const a = query("main"); if (a.ok) console.log(a.value);
});
`,
    "given away": `
body(() => {
  const m = main(() => { h1("Hi"); });
  m.remove();
  ext(m);
  m.append("x");
  const a = query("main"); if (a.ok) console.log(a.value);
});
`,
    "another main": `
body(() => {
  const m = main(() => { h1("Hi"); });
  m.remove();
  if (cond) main(() => {});
  const a = query("main"); if (a.ok) console.log(a.value);
});
`,
    "result remove": `
body(() => {
  main(() => { h1("Hi"); });
  const m = query("main");
  if (m.ok) m.value.remove();
  const a = query("main"); if (a.ok) console.log(a.value); // W127
});
`,
    "formdata append": `
body(() => {
  const m = main(() => { h1("Hi"); });
  const data = new FormData(); data.append("x", String(cond)); new Headers().append("a", "b");
  m.remove();
  const a = query("main"); if (a.ok) console.log(a.value); // W127
});
`,
    "replaceChildren": `
body(() => {
  const s = section(() => { p("one", { id: "one" }); });
  s.replaceChildren();
  const a = query("#one"); if (a.ok) console.log(a.value); // W127
  const t = section(() => { p("two", { id: "two" }); });
  t.textContent = "";
  const b = query("#two"); if (b.ok) console.log(b.value); // W127
});
`,
    "unmount": `
body(() => { main(() => { div({ id: "host" }); }); });
const un = mount(() => { p("x", { id: "x" }); }, "#host");
if (un.ok) { un.value(); }
const a = query("#x"); if (a.ok) console.log(a.value);
`,
    "$e keeps quiet for W128": `
body(() => { main((m) => { const on = $(Mut(false)); $e(() => { if (on.value) m.remove(); }); $e(() => { void on.value; m.remove(); }); h1("x"); }); });
`,
    "after await in own callback": `
body(() => { main((m) => { h1("x"); async function go() { await Promise.resolve(); m.remove(); } void go(); }); });
`,
    "a loop that waits goes on when the element has its place": `
body(() => { main((m) => { h1("x"); async function go() { for (let i = 0; i < 2; i++) { m.remove(); await Promise.resolve(); } } void go(); }); });
`,
    "what is made after an await goes to the end of the page": `
body(() => { main(() => { h1("x"); });
  const s = section(() => { async function go() { await Promise.resolve(); div({ id: "aw" }); setTimeout(() => { const q = query("#aw"); if (q.ok) console.log(q.value); }, 50); } void go(); });
  s.remove(); });
`,
    "a lookup that is too early finds nothing to remove": `
body(() => { main(() => { h1("x"); p("a", { id: "th" });
  const f = query("#th"); // W127
  if (f.ok) f.value.remove(); });
  const q = query("#th"); if (q.ok) console.log(q.value); });
`,
    "a function that a button made later calls too": `
function look() { const q = query("#lo"); if (q.ok) console.log(q.value); }
body(() => { main(() => { h1("x"); const d = div({ id: "lo" });
  button("a", { type: "button", onclick: () => { button("b", { type: "button", onclick: () => { look(); } }); } });
  setTimeout(() => { d.remove(); look(); }, 50); }); });
`,
    "removed through a variable that may hold another one by then": `
body(() => { main(() => { h1("x"); }); let a = div({ id: "da" }); const b = div({ id: "db" }); if (cond) a = b; a.remove();
  const q = query("#da"); if (q.ok) console.log(q.value); });
setTimeout(() => { const q = query("#da"); if (q.ok) console.log(q.value); }, 0);
`,
    "child removed in parent callback works": `
body(() => { main((m) => { const h = h1("x"); h.remove(); const q = query("h1"); if (q.ok) console.log(q.value); void m; }); }); // W127
`,
    "what Show makes again": `
const open = $(Mut(true));
body(() => { main(() => { h1("x"); Show(open, () => { const d = div({ id: "d" }); queueMicrotask(() => { d.remove(); }); }); }); });
setTimeout(() => { const q = query("#d"); if (q.ok) console.log(q.value); }, 0);
`,
    "show removed at once": `
const open = $(Mut(true));
body(() => { main(() => { h1("x"); Show(open, () => { const d = div({ id: "d" }); d.remove(); }); }); });
setTimeout(() => { const q = query("#d"); if (q.ok) console.log(q.value); }, 0); // W127
`,
    "component twice": `
function Card(id: string) { const s = section({ class: "card" }, () => { p(id); }); return s; }
body(() => { main(() => { h1("x"); const a = Card("a"); Card("b"); a.remove(); const q = query(".card"); if (q.ok) console.log(q.value); }); }); // W127
setTimeout(() => { const q = query(".card"); if (q.ok) console.log(q.value); }, 0);
`,
    "both removed": `
function Card(id: string) { const s = section({ class: "card" }, () => { p(id); }); return s; }
body(() => { main(() => { h1("x"); const a = Card("a"); const b = Card("b"); a.remove(); b.remove(); }); });
const q = query(".card"); if (q.ok) console.log(q.value); // W127
`,
    "each one is removed where it is made": `
body(() => { main(() => { h1("x"); ul(() => { for (const i of [1, 2]) { const l = li(String(i)); l.remove(); } }); }); });
const q = query("li"); if (q.ok) console.log(q.value); // W127
`,
    "cleared timer": `
body(() => { const m = main(() => { h1("x"); }); const t = setTimeout(() => m.remove(), 0); if (cond) clearTimeout(t);
  setTimeout(() => { const q = query("main"); if (q.ok) console.log(q.value); }, 10); });
`,
    "kept id, sure code in order elsewhere": `
body(() => { const m = main(() => { h1("x"); }); m.remove(); const t = setTimeout(() => { const q = query("main"); if (q.ok) console.log(q.value); }, 10); ext(t); }); // W127
`,
    "early return": `
body(() => { const m = main(() => { h1("x"); }); function f() { if (cond) return; m.remove(); } f(); const q = query("main"); if (q.ok) console.log(q.value); m.append("x"); });
`,
    "a removal that may not be reached": `
body(() => { const m = main(() => { h1("x"); }); try { ext(1); m.remove(); } catch { } const q = query("main"); if (q.ok) console.log(q.value); });
`,
    "a variable that may hold another element": `
body(() => { let m = main(() => { h1("x"); }); const n = main(() => {}); if (cond) m = n; m.remove(); const q = query("main"); if (q.ok) console.log(q.value); m.append("x"); });
`,
    "in object": `
body(() => { const o = { m: main(() => { h1("x"); }) }; o.m.remove(); const q = query("main"); if (q.ok) console.log(q.value); o.m.append("x"); }); // W127
`,
    "clone": `
body(() => { const t = div({ id: "m" }); t.remove(); t.textContent = "abc"; main((mm) => { h1("x"); mm.append(t.cloneNode(true)); }); });
`,
    "replaceWith": `
body(() => { const m = main(() => { h1("x"); }); const n = div({ id: "n" }); m.replaceWith(n); const q = query("main"); if (q.ok) console.log(q.value); const r = query("#n"); if (r.ok) console.log(r.value); }); // W127
`,
    "returned": `
function Gone() { const d = div({ id: "d" }); d.remove(); d.textContent = "x"; return d; }
body((b) => { main(() => { h1("x"); }); b.append(Gone()); const r = query("#d"); if (r.ok) console.log(r.value); });
`,
    "arrow gives": `
body(() => { const m = main(() => { h1("x"); }); const f = () => m; m.remove(); m.title = "a"; document.body.append(f()); });
`,
    "queryAll": `
body(() => { const m = main(() => { h1("x"); }); m.remove(); console.log(queryAll("main").length); }); // W127
`,
    "handlers, no order": `
body(() => { const m = main(() => { h1("x"); button("a", { type: "button", onclick: () => { m2.remove(); } }); button("b", { type: "button", onclick: () => { const q = query("section"); if (q.ok) console.log(q.value); m2.append("x"); } }); }); const m2 = section(() => { p("s"); }); void m; });
`,
    "promise two": `
body(() => { const m = main(() => { h1("x"); }); void Promise.resolve().then(() => { m.remove(); }); void Promise.resolve().then(() => { const q = query("main"); if (q.ok) console.log(q.value); }); });
`,
    "microtask nested then timer": `
body(() => { const m = main(() => { h1("x"); }); queueMicrotask(() => { queueMicrotask(() => { m.remove(); }); }); setTimeout(() => { const q = query("main"); if (q.ok) console.log(q.value); }); }); // W127
`,
    "microtask nested vs microtask": `
body(() => { const m = main(() => { h1("x"); }); queueMicrotask(() => { queueMicrotask(() => { m.remove(); }); }); queueMicrotask(() => { const q = query("main"); if (q.ok) console.log(q.value); }); });
`,
    "intervals with the same delay start in order": `
body(() => { const m = main(() => { h1("x"); }); setInterval(() => { m.remove(); }, 10); setInterval(() => { const q = query("main"); if (q.ok) console.log(q.value); }, 10); }); // W127
`,
    "conditional await": `
body(() => { const m = main(() => { h1("x"); }); async function go() { if (cond) await Promise.resolve(); const q = query("main"); if (q.ok) console.log(q.value); } void go(); m.remove(); });
`,
    "sync after await start": `
body(() => { const m = main(() => { h1("x"); }); async function go() { await Promise.resolve(); const q = query("main"); if (q.ok) console.log(q.value); } void go(); m.remove(); }); // W127
`,
    "remove in parent child list": `
body((b) => { const m = main(() => { h1("x"); }); b.removeChild(m); const q = query("main"); if (q.ok) console.log(q.value); }); // W127
`,
    "mapped": `
body(() => { main(() => { h1("x"); const items = [1, 2].map((i) => p(String(i))); items.forEach((i) => i.remove()); }); const q = query("p"); if (q.ok) console.log(q.value); });
`,
    "fragment and portal": `
body(() => { main(() => { h1("x"); fragment(() => { p("a", { id: "pa" }); }); }); Portal(() => { div({ id: "po" }); }); const q = query("#pa"); if (q.ok) console.log(q.value); const r = query("#po"); if (r.ok) console.log(r.value); });
`,
    "createElement": `
body((b) => { main(() => { h1("x"); }); const s = document.createElement("section"); const q = query("section"); if (q.ok) console.log(q.value); b.append(s); const r = query("section"); if (r.ok) console.log(r.value); s.remove(); const t = query("section"); if (t.ok) console.log(t.value); }); // W127
`,
    "formdata append 1": `
body(() => { const m = main(() => { h1("Hi"); }); m.remove(); const a = query("main"); if (a.ok) console.log(a.value); const data = new FormData(); data.append("x", String(cond)); }); // W127
`,
    "form data 2": `
body(() => { const m = main(() => { h1("Hi"); }); const data = new FormData(); data.append("x", "y"); m.remove(); const a = query("main"); if (a.ok) console.log(a.value); }); // W127
`,
    "form data 3": `
body(() => { const m = main(() => { h1("Hi"); }); new Headers().append("a", "b"); m.remove(); const a = query("main"); if (a.ok) console.log(a.value); }); // W127
`,
    "form data 4": `
export function send(d: FormData, u: URLSearchParams, v: string) { d.append("a", v); u.append("b", v); }
body(() => { const m = main(() => { h1("Hi"); }); m.remove(); const a = query("main"); if (a.ok) console.log(a.value); }); // W127
`,
  },
  W128: {
    "in a loop that puts it somewhere": `
body(() => {
  main((m) => { h1("x");
    section((s) => { p("a"); for (let i = 0; i < 2; i++) { s.remove(); document.body.prepend(s); } });
    section((s) => { p("b"); for (let i = 0; i < 2; i++) { s.remove(); } }); // W128
  });
});
`,
    "removed in its own callback, where it has no place yet": `
body(() => {
  main((el) => { h1("Hi"); el.remove(); // W128
  });
  const r = query("main");
  if (r.ok) console.log(r.value);
});
`,
    "own callback through helper": `
function hide(e: HTMLElement) { e.remove(); }
body(() => {
  main((m) => { h1("Hi"); hide(m); // W128
  });
  const s = section(() => {}); hide(s);
});
`,
    "before await in own callback": `
body(() => { main((m) => { h1("x"); async function go() { m.remove(); await Promise.resolve(); } void go(); }); // W128
});
`,
    "before() in a function that runs again later": `
body(() => { main((m) => { const h = h1("x"); function put() { m.before(h); }
  put(); // W128
  queueMicrotask(put); }); });
`,
    "a function that a button made later calls too, by then it works": `
body(() => { main((m) => { h1("x"); function off() { m.remove(); }
  off(); // W128
  button("a", { type: "button", onclick: () => { button("b", { type: "button", onclick: () => { off(); } }); } }); }); });
`,
    "forEach in own callback": `
body(() => { main((m) => { h1("x"); [1].forEach(() => { m.remove(); }); }); // W128
});
`,
    "child removes parent, and itself": `
body(() => { main((m) => { h1("x", (h) => { h.remove(); }); // W128
   section((s) => { p("a"); m.remove(); s.remove(); }); }); // W128 W128
});
`,
  },
  W129: {
    "nothing may be read, set or listened to": `
body(() => {
  const m = main(() => { h1("Hi"); });
  m.remove();
  m.getClientRects(); // W129
  m.addEventListener("click", () => {}); // W129
  m.onclick = () => {}; // W129
  m.scrollTop = 4; // W129
  m.focus(); // W129
  const { title } = m; console.log(title); // W129
  console.log(m["lang"]); // W129
  if (m.isConnected) console.log(getComputedStyle(m).color); // W129 W129
  console.log(m);
  if (m !== document.body) console.log("x");
});
`,
    "used before, put back, or what is in it is": `
body(() => {
  const a = div({ id: "a" }); a.getClientRects(); a.addEventListener("click", () => {}); a.remove();
  const b = div({ id: "b" }); b.remove(); b.getClientRects(); b.onclick = () => {}; document.body.append(b);
  const c = div(() => { p("x"); }); c.remove(); c.title = "x"; document.body.append(...c.childNodes);
  main(() => { h1("x"); });
});
`,
    "with what it is in": `
body(() => {
  main((m) => {
    const h = h1("Hi");
    const s = section(() => { p("a"); });
    setTimeout(() => {
      m.remove();
      h.textContent = "x"; // W129
      document.body.append(s);
      s.title = "x";
    }, 10);
  });
});
`,
    "the first one a loop over queryAll() removes": `
body(() => {
  main(() => {
    h1("x");
    div({ class: "wrapper" }, (wrapper) => {
      let p1 = p("1");
      let p2 = p("2");
      const ps = queryAll("p", wrapper);
      if (ps.ok) {
        ps.value.forEach((each, index) => {
          if (index === 0) {
            wrapper.removeChild(each);
          }
        });
      }
      p1.classList.add("removed"); // W129
      p2.classList.add("first");
    });
  });
});
`,
    "all that a loop removes": `
body(() => {
  main((m) => {
    h1("x");
    const a = p("1"); const b = p("2"); const c = section(() => { p("3"); });
    let found = queryAll("p", m);
    if (found.ok) for (const each of found.value) {
      each.remove();
      each.title = "x"; // W129
    }
    a.title = "x"; // W129
    b.title = "x"; // W129
    c.title = "x";
    for (const each of [c]) each.remove();
    c.title = "x"; // W129
  });
});
`,
    "the one query() finds in an element": `
body(() => {
  main((m) => {
    h1("x");
    const a = p("1"); const b = p({ class: "two" }); const c = p("3");
    const found = query(".two", m);
    if (found.ok) found.value.remove();
    b.title = "x"; // W129
    const next = queryAll("p", m);
    if (next.ok) next.value[1]?.remove();
    a.title = "x";
    c.title = "x"; // W129
  });
});
`,
    "a loop that may remove another one": `
body(() => {
  main((m) => {
    h1("x");
    const a = p("1"); const b = p("2");
    if (cond) p("3");
    const found = queryAll("p", m);
    if (found.ok) found.value.forEach((each, i) => { if (i === 0) each.remove(); });
    a.title = "x";
    section((s) => {
      const c = div({ id: "c" }); const d = div({ id: "d" });
      const list = queryAll("div", s);
      if (list.ok) { list.value.reverse(); list.value.forEach((each, i) => { if (i === 0) each.remove(); }); }
      c.title = "x"; d.title = "x";
    });
    section((s) => {
      div({ id: "e" }); const d = div({ id: "g" });
      const list = queryAll("div", s);
      if (list.ok) for (const each of list.value) { each.remove(); if (cond) break; }
      d.title = "x";
    });
    section((s) => {
      ext(s);
      const c = div({ id: "f" });
      const list = queryAll("div", s);
      if (list.ok) list.value.forEach((each, i) => { if (i === 0) each.remove(); });
      c.title = "x";
    });
    b.title = "x";
  });
});
`,
    "read later": `
body(() => { const m = main(() => { h1("x"); }); m.remove(); m.textContent = "a"; console.log(m.outerHTML); }); // W129 W129
`,
    "moved element in": `
body(() => { const m = main(() => { h1("x"); }); const s = section(() => { p("a"); }); m.remove(); m.append(s); const q = query("section"); if (q.ok) console.log(q.value); }); // W129
`,
    "measure offscreen": `
body(() => { const m = div({ id: "m" }); m.remove(); m.textContent = "abc"; const w = m.offsetWidth; console.log(w); main(() => { h1("x"); }); }); // W129 W129
`,
    "click before": `
body(() => { const m = main(() => { h1("x"); }); m.remove(); m.click(); m.append("x"); }); // W129 W129
`,
    "link removed then clicked": `
body(() => { main(() => { h1("x"); }); const d = div({}); d.remove(); d.setAttribute("x", "y"); d.click(); }); // W129 W129
`,
    "append after remove": `
body(() => {
  const m = main(() => { h1("Hi"); });
  m.remove();
  m.append(document.createTextNode("11")); // W129
});
`,
    "frames run in the order they are asked for": `
body(() => {
  const m = main(() => { h1("Hi"); });
  requestAnimationFrame(() => { m.remove(); });
  requestAnimationFrame(() => { m.append("x"); }); // W129
  requestAnimationFrame(() => { const a = query("main"); if (a.ok) console.log(a.value); }); // W127
});
`,
    "await helper": `
const wait = (ms: number) => new Promise<void>((done) => { setTimeout(done, ms); });
body(() => {
  const m = main(() => { h1("Hi"); });
  async function hide() { await wait(100); m.remove(); }
  async function go() {
    const b = query("main"); if (b.ok) console.log(b.value);
    await hide();
    const a = query("main"); if (a.ok) console.log(a.value); // W127
    m.classList.add("gone"); // W129
  }
  void go();
});
`,
    "helper function": `
function hide(e: HTMLElement) { e.remove(); }
body(() => {
  const m = main(() => { h1("Hi"); });
  hide(m);
  const a = query("main"); if (a.ok) console.log(a.value); // W127
  m.style.color = "red"; // W129
  hide(m);
});
`,
    "remove twice": `
body(() => {
  const m = main(() => { h1("Hi"); });
  m.remove();
  m.remove(); // W129
});
`,
    "early return inside": `
body(() => { const m = main(() => { h1("x"); }); function f() { if (cond) return; m.remove(); m.append("y"); } f(); }); // W129
`,
    "not returned": `
function Gone() { const d = div({ id: "d" }); d.remove(); d.textContent = "x"; } // W129
body(() => { main(() => { h1("x"); }); Gone(); const r = query("#d"); if (r.ok) console.log(r.value); }); // W127
`,
  },
};

test("W124: a lookup in a variable that a function gives another element isn't checked", async () => {
  await holds({ "app.ts": page(`
let box = div(() => {});
const fill = () => { const other = div(() => { p("In it"); }); box = other; };
fill();
const found = query("p", box); void found.ok;
const fixed = div(() => {});
const none = query("p", fixed); // W124
`) });
});

describe("W127, W128 and W129: when an element is on the page", () => {
  const head = `import { $, $e, Mut, Portal, Show, body, button, div, fragment, h1, li, main, mount, p, query, queryAll, section, ul } from "fia";
export declare const cond: boolean; export declare const ext: (x: unknown) => void;
`;
  const ABOUT = /^W12[789]$/;
  const timed = (seen: CheckReport): string[] => seen.problems.filter((p) => ABOUT.test(p.code)).map((p) => `${p.file.split("/").pop()}:${p.line} ${p.code}`).sort();
  const marked = (files: Readonly<Record<string, string>>): string[] => Object.entries(files).flatMap(([file, source]) => source.split("\n").flatMap((line, i) => (/\/\/ ((?:W\d{3} ?)+)$/.exec(line)?.[1]?.split(" ") ?? []).filter((c) => ABOUT.test(c)).map((code) => `${file}:${i + 1} ${code}`))).sort();

  /** Check the pages of one code as one project: none of them loads another. */
  const held = async (code: keyof typeof TIMES): Promise<void> => {
    const files = Object.fromEntries(Object.entries(TIMES[code]).map(([name, source]) => [`${name.replace(/\W+/g, "-")}.ts`, head + source]));
    expect(Object.keys(files).length).toBe(Object.keys(TIMES[code]).length);
    expect(timed(await report(files))).toEqual(marked(files));
  };
  test("W127: looked for when it isn't there, in every order the browser promises and in no other", () => held("W127"));
  test("W128: removed before it has its place, and not what runs later", () => held("W128"));
  test("W129: changed after it was removed for good, and not what is put back, read or handed on", () => held("W129"));

  test("the message says what happened, and where", async () => {
    const seen = await report({ "app.ts": `${head}body(() => {
  const m = main(() => { h1("Hi"); });
  m.remove();
  const late = query("main"); if (late.ok) console.log(late.value);
  m.append("x");
  section((s) => { s.remove(); const early = query("section"); if (early.ok) console.log(early.value); });
});
` });
    const of = (code: string) => seen.problems.filter((p) => p.code === code);
    expect(of("W127").map((p) => p.message.split(" See https")[0])).toEqual([
      '[Fia W127] <main> is removed before this runs, so query("main") always gives a "not-found" error. Look for it before it is removed, or leave the lookup out.',
      '[Fia W127] <section> isn\'t on the page yet when this runs: it gets its place once its children are made, so query("section") gives a "not-found" error, or on a prerendered page the server\'s copy. Look for it later: after the call that makes it, or in its onMount().',
    ]);
    expect(of("W127")[0]?.related?.map((r) => `${r.line} ${r.message}`)).toEqual(["5 <main> is removed here", "4 <main> is made here"]);
    expect(of("W128")[0]?.message).toContain("so in the browser remove() removes nothing here, and <section> is shown all the same");
    expect(of("W129")[0]?.message).toContain("<main> was removed before this, and nothing puts it back, so nobody sees what append() changes");
    expect(of("W129")[0]?.related?.map((r) => `${r.line} ${r.message}`)).toEqual(["5 <main> is removed here"]);
  });

  test("across the files a page loads, and not those of another page", async () => {
    const files = {
      "a.ts": `${head}import { hide, look } from "./shared";
body(() => { const m = main(() => { h1("Hi"); }); hide(m); look(); });
`,
      "b.ts": `${head}import { find } from "./find";
body(() => { main(() => { h1("Hi"); }); find(); });
`,
      "shared.ts": `import { query } from "fia";
export function hide(el: HTMLElement): void { el.remove(); }
export function look(): void { const m = query("main"); if (m.ok) console.log(m.value); } // W127
`,
      "find.ts": `import { query } from "fia";
export function find(): void { const m = query("main"); if (m.ok) console.log(m.value); }
`,
    };
    expect(timed(await report(files))).toEqual(marked(files));
  });

  test("silent when elements may come from where the source doesn't show", async () => {
    const gone = `${head}body(() => { const m = main((el) => { h1("Hi"); CONTENT }); m.remove(); const q = query("main"); if (q.ok) console.log(q.value); });
`;
    for (const content of ["el.innerHTML = String(cond);", "ext(el);"]) expect(timed(await report({ "app.ts": gone.replace("CONTENT", content) }))).toEqual([]);
    expect(timed(await report({ "app.ts": gone.replace("CONTENT", "void el;") }, { pages: ["<!doctype html><html lang=en><body><main></main></body></html>"] }))).toEqual([]);
    expect(timed(await report({ "app.ts": gone.replace("CONTENT", "void el;") }))).toEqual(["app.ts:3 W127"]);
  });
});
