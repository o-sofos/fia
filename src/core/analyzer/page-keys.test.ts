/**
 * A key handler on `document` or `window` counts as the keyboard's way to do
 * something only where it can be on the page together with what it is for.
 * Which that is depends on the whole project, so these are small projects: the
 * lines ending in `// W219` are the ones reported.
 */
import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { checkProject } from "./analyzer";

// Each test checks several projects, and a busy machine takes its time
setDefaultTimeout(60_000);

let dir = "";
let api: API | undefined;
let count = 0;

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "fia-page-keys-"));
  const root = resolve(import.meta.dir, "../../..");
  writeFileSync(join(dir, "tsconfig.json"), JSON.stringify({
    compilerOptions: { target: "ESNext", module: "Preserve", moduleResolution: "bundler", strict: true, noEmit: true, skipLibCheck: true, lib: ["ESNext", "DOM", "DOM.Iterable"], types: [], paths: { fia: [join(root, "src/core/mod.ts")] } },
    include: ["none/*.ts"],
  }));
  api = new API({ cwd: dir });
});
afterAll(async () => {
  await api?.close();
  rmSync(dir, { recursive: true, force: true });
});

const IMPORTS = `import { $, $e, Catch, Each, Match, Mut, Portal, Show, body, button, div, h1, main, mount, onCleanup, p } from "fia";
import { listen, save, undo } from "./actions";
`;
/** What the shortcuts and the clicks do, and how a component listens to the page. */
const ACTIONS = `import { fetchOk, onCleanup } from "fia";
export const save = () => { void fetchOk("/api/save", { method: "POST" }).then((r) => { if (!r.ok) console.error(r.error); }); };
export const undo = () => { void fetchOk("/api/undo", { method: "POST" }).then((r) => { if (!r.ok) console.error(r.error); }); };
export function listen(run: (e: KeyboardEvent) => void) {
  document.addEventListener("keydown", run);
  onCleanup(() => document.removeEventListener("keydown", run));
}
`;

/** Check a project, and hold what it reports to the marks in it. */
async function holds(files: Readonly<Record<string, string>>): Promise<void> {
  const name = `p${count++}`;
  const all: Record<string, string> = { "actions.ts": ACTIONS };
  for (const [file, source] of Object.entries(files)) all[file] = file.endsWith(".plain.ts") ? source : IMPORTS + source;
  for (const [file, source] of Object.entries(all)) {
    mkdirSync(dirname(join(dir, name, file)), { recursive: true });
    writeFileSync(join(dir, name, file), source);
  }
  writeFileSync(join(dir, `${name}.tsconfig.json`), JSON.stringify({ extends: "./tsconfig.json", include: [`${name}/**/*.ts`] }));
  // A fixture that doesn't compile proves nothing
  const snapshot = await api!.updateSnapshot({ openProject: `${name}.tsconfig.json` });
  const { program } = snapshot.getProjects().find((p) => p.configFileName.endsWith(`/${name}.tsconfig.json`))!;
  const errors: string[] = [];
  for (const file of Object.keys(all)) for (const d of await program.getSemanticDiagnostics(join(dir, name, file))) errors.push(`${file}: ${d.text}`);
  await snapshot.dispose();
  expect(errors).toEqual([]);
  const { problems } = await checkProject({ api: api!, SyntaxKind, project: `${name}.tsconfig.json`, accessibility: "proven" });
  const marks = Object.entries(all).flatMap(([file, source]) => source.split("\n").flatMap((line, i) => { const code = /\/\/ (W\d{3})$/.exec(line)?.[1]; return code !== undefined ? [`${file}:${i + 1} ${code}`] : []; }));
  const found = problems.map((p) => `${p.file.split(/\/p\d+\//)[1]}:${p.line} ${p.code}`);
  expect({ found: found.sort(), messages: found.length > marks.length ? problems.map((p) => p.message) : [] }).toEqual({ found: marks.sort(), messages: [] });
}

const SHORTCUT = `(e) => { if (e.key === "s" && e.ctrlKey) save(); }`;
/** Both ways to listen for as long as a component is there: written out, and with a helper. */
const WAYS = [
  ["written out", (run: string) => `{ const onKey = ${run.replace("(e)", "(e: KeyboardEvent)")}; document.addEventListener("keydown", onKey); onCleanup(() => document.removeEventListener("keydown", onKey)); }`],
  ["with a helper", (run: string) => `listen(${run});`],
] as const;
/** A component only a mouse can save with. */
const card = (mark = "", name = "Card"): string => `export function ${name}() {\n  div("Save", { onclick: () => save() });${mark}\n}`;
const app = (content: string, before = ""): string => `${before}\nbody(() => { main(() => { h1("Page");\n${content}\n}); });`;

describe.each(WAYS)("%s", (_, on) => {
  /** A component with a shortcut that saves. */
  const editor = `export function Editor() { ${on(SHORTCUT)} p("Press Ctrl+S to save"); }`;

  describe("a shortcut that isn't there with the element doesn't count", () => {
    test("two components nothing puts together", async () => {
      await holds({ "editor.ts": editor, "card.ts": card(" // W219") });
      await holds({ "both.ts": `${editor}\n${card(" // W219")}` });
    });

    test("two pages", async () => {
      await holds({
        "editor.ts": editor, "card.ts": card(" // W219"),
        "one.ts": app("Editor();", `import { Editor } from "./editor";`), "two.ts": app("Card();", `import { Card } from "./card";`),
      });
    });

    test("two routes of one page", async () => {
      const routes = (extra = "") => app(`${extra}Match(route, { edit: () => Editor(), home: () => Card() });`, `import { Editor } from "./editor";\nimport { Card } from "./card";\nconst route = $(Mut<"edit" | "home">("home"));`);
      await holds({ "editor.ts": editor, "card.ts": card(" // W219"), "app.ts": routes() });
      await holds({ "editor.ts": editor, "card.ts": card(), "app.ts": routes(`${on(SHORTCUT)} `) });
      await holds({ "app.ts": app(`Show(open, { then: () => { ${on(SHORTCUT)} p("Ctrl+S saves"); }, else: () => {\ndiv("Save", { onclick: () => save() }); // W219\n} });`, `const open = $(Mut(true));`) });
    });

    test("two pages of one file, with parts that may fail", async () => {
      const pages = (first: string, second: string): string => `declare function page(path: string, content: () => void): void;
page("/edit", () => { ${first} });
page("/", () => {\n${second}\n});`;
      const list = `Catch(() => { p("The list"); }, () => { p("Failed"); });`;
      await holds({ "app.ts": pages(`${on(SHORTCUT)} ${list}`, `div("Save", { onclick: () => save() }); // W219\n${list}`) });
      await holds({ "app.ts": pages(list, `${on(SHORTCUT)} Catch(() => { div("Save", { onclick: () => save() }); }, () => { p("Failed"); });`) });
      await holds({ "app.ts": pages(list, `Catch(() => { ${on(SHORTCUT)} p("Ctrl+S saves"); }, () => {\ndiv("Save", { onclick: () => save() }); // W219\n});`) });
    });

    test("the two sides of an if", async () => {
      await holds({ "card.ts": card(" // W219"), "app.ts": app(`if (editing) { ${on(SHORTCUT)} p("Editing"); } else { Card(); }`, `import { Card } from "./card";\ndeclare const editing: boolean;`) });
      await holds({ "app.ts": app("Page();", `declare const editing: boolean;\nexport function Page() {\n  if (editing) { ${on(SHORTCUT)} p("Editing"); return; }\n  div("Save", { onclick: () => save() }); // W219\n}`) });
    });

    test("something only dragging or hovering does, and a dialog Escape doesn't close", async () => {
      const escape = on(`(e) => { if (e.key === "Escape") undo(); }`);
      await holds({
        "other.ts": `export function Other() { ${on(SHORTCUT)} ${escape} p("Shortcuts"); }`,
        "drop.ts": `export function Drop() {\n  div({ ondragover: (e) => e.preventDefault(), ondrop: () => save() }, () => { p("Drop here"); }); // W247\n}`,
        "hover.ts": `export function Hover() {\n  div({ onmouseenter: () => save() }, () => { p("Point here"); }); // W244\n}`,
        "sheet.ts": `export function Sheet() {\n  div({ role: "dialog", ariaModal: "true", ariaLabel: "Sheet", tabIndex: -1 }, (el, onMount) => { onMount(() => { el.focus(); }); button("Close", undo); }); // W256\n}`,
      });
    });

    test("a shortcut started by a file the page doesn't load", async () => {
      await holds({ "start.ts": `document.addEventListener("keydown", ${SHORTCUT});`, "card.ts": card(" // W219"), "app.ts": app("Card();", `import { Card } from "./card";`) });
    });

    test("a shortcut that does something else", async () => {
      await holds({ "app.ts": app(`Card();`, `listen(() => undo());\n${card(" // W219")}`) });
    });
  });

  describe("a shortcut that can be there with the element counts", () => {
    test("in the page that renders both", async () => {
      await holds({ "editor.ts": editor, "card.ts": card(), "app.ts": app("Editor(); Card();", `import { Editor } from "./editor";\nimport { Card } from "./card";`) });
    });

    test("in a component that renders the other, itself or as what it is given", async () => {
      await holds({ "card.ts": card(), "layout.ts": `import { Card } from "./card";\nexport function Layout() { div((_, onMount) => { onMount(() => { ${on(SHORTCUT)} }); Card(); }); }` });
      await holds({
        "card.ts": card(), "layout.ts": `export function Layout(children: () => void) { div((_, onMount) => { onMount(() => { ${on(SHORTCUT)} }); children(); }); }`,
        "app.ts": app("Layout(() => { Card(); });", `import { Card } from "./card";\nimport { Layout } from "./layout";`),
      });
    });

    test("in the part of the page around a Show or a Portal, and in one of its own", async () => {
      await holds({ "app.ts": app(`${on(SHORTCUT)}\nShow(open, () => { div("Save", { onclick: () => save() }); });\nPortal(document.body, () => { div("Save", { onclick: () => save() }); });`, `const open = $(Mut(true));`) });
      await holds({ "app.ts": app(`Show(open, () => { ${on(SHORTCUT)} p("Editing"); });\nShow(other, () => { div("Save", { onclick: () => save() }); });`, `const open = $(Mut(true)); const other = $(Mut(true));`) });
    });

    test("in another item of the same list", async () => {
      await holds({ "app.ts": app(`Each(items, (item) => { if (item.edit) { ${on(SHORTCUT)} p("Editing"); } else { div("Save", { onclick: () => save() }); } });`, `declare const items: readonly { id: string; edit: boolean }[];`) });
    });

    test("started once for the page", async () => {
      const start = `document.addEventListener("keydown", ${SHORTCUT});`;
      const uses = (imports: string, before = "") => app("Card();", `import { Card } from "./card";\n${imports}\n${before}`);
      await holds({ "card.ts": card(), "app.ts": uses("", start) });
      await holds({ "card.ts": card(), "start.ts": `export function start() { ${start} }`, "app.ts": uses(`import { start } from "./start";`, "start();") });
      await holds({ "card.ts": card(), "start.ts": start, "app.ts": uses(`import "./start";`) });
      await holds({ "card.ts": card(), "start.ts": start, "more.ts": `import "./start";\nexport const more = 1;`, "app.ts": uses(`import { more } from "./more"; void more;`) });
      // A file that imports and exports nothing
      await holds({ "start.plain.ts": `document.addEventListener("keydown", (e) => { if (e.key === "s" && e.ctrlKey) keep(); });`, "keep.plain.ts": `declare global { function keep(): void }\nexport {};`, "app.ts": app(`div("Keep", { onclick: () => keep() });`, `import "./start.plain";`) });
    });

    test("a page the layout renders by a name worked out later", async () => {
      const layout = (pages: string, render: string) => app(`${on(SHORTCUT)}\n${render}`, pages);
      await holds({ "card.ts": card(), "app.ts": layout(`const load = () => import("./card");`, `div({ id: "page" }, (el) => { void load().then((m) => { mount(() => div(() => { m.Card(); }), el); }); });`) });
      await holds({ "card.ts": card(), "app.ts": layout(`import { Card } from "./card";\nconst pages: Record<string, () => void> = { "/": Card };`, `pages[location.pathname]?.();`) });
      await holds({ "card.ts": card(), "app.ts": layout(`import { Card } from "./card";\nconst pages = new Map<string, () => void>([["/", Card]]);`, `pages.get(location.pathname)?.();`) });
      await holds({ "card.ts": card(), "routes.ts": `import { Card } from "./card";\nexport const routes: { path: string; page: () => void }[] = [{ path: "/", page: Card }];`, "app.ts": layout(`import { routes } from "./routes";`, `routes.find((r) => r.path === location.pathname)?.page();`) });
    });

    test("added by what opens it", async () => {
      await holds({ "menu.ts": `
export function Menu() {
  const open = $(Mut(false));
  const close = () => { open.value = false; };
  const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
  button("Open", () => { open.value = true; document.addEventListener("keydown", onKey, { once: true }); });
  Show(open, () => { div({ class: "backdrop", onclick: close }, () => { p("Menu"); }); });
  }
export function Follows() {
  const open = $(Mut(false));
  const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") open.value = false; };
  $e(() => { if (open.value) document.addEventListener("keydown", onKey); else document.removeEventListener("keydown", onKey); });
  button("Open", () => { open.value = true; });
  Show(open, () => { div({ class: "backdrop", onclick: () => { open.value = false; } }, () => { p("Menu"); }); });
  }
  ` });
    });
  });
});
