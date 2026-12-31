/**
 * Component summaries: a package's components checked in an app that has only
 * the package's declaration files.
 */
import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import * as fs from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { API as API71 } from "typescript-7-1/async";
import { SyntaxKind as SyntaxKind71 } from "typescript-7-1/ast";
import { CheckCache, checkFile, formatSummary, run, type CheckReport, type RunOptions } from "./analyzer";
import { NODE_PROPERTIES } from "./summary";

describe("a package's nodes have what the analyzer reads", () => {
  test("every property of a node that some rule names is written", () => {
    const known = new Set<string>([...NODE_PROPERTIES,
      // a node's own, a file's, and what isn't written: types, and the text and operator, which writeTree() adds
      "kind", "parent", "end", "forEachChild", "getStart", "getText", "fileName", "isDeclarationFile", "text", "operator", "type",
      "getLineAndCharacterOfPosition", "line", "character"]);
    const missing: string[] = [];
    for (const name of readdirSync(import.meta.dir)) {
      if (!name.endsWith(".ts") || name.endsWith(".test.ts")) continue;
      const source = readFileSync(join(import.meta.dir, name), "utf8");
      // interface CallNode extends TsNode { ... } and (n as TsNode & { ... }), nested braces included
      for (const m of source.matchAll(/(?:interface \w+ extends (?:TsNode|Named|BindingNode|TextNode)|(?:TsNode|BindingNode) & )\s*\{/g)) {
        let depth = 1;
        let i = m.index + m[0].length;
        const start = i;
        for (; depth > 0 && i < source.length; i++) depth += source[i] === "{" ? 1 : source[i] === "}" ? -1 : 0;
        for (const p of source.slice(start, i).matchAll(/readonly (\w+)\??:/g)) if (!known.has(p[1]!)) missing.push(`${name}: ${p[1]}`);
      }
    }
    expect(missing).toEqual([]);
  });
});

// =============================================================================
// An app and the packages it has installed
// =============================================================================

setDefaultTimeout(30_000); // each case starts a compiler
let root = "";
beforeAll(() => { root = mkdtempSync(join(tmpdir(), "fia-summary-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));

const TSCONFIG = JSON.stringify({
  compilerOptions: { strict: true, target: "ES2024", module: "ESNext", moduleResolution: "bundler", lib: ["ES2024", "DOM"], types: [], noEmit: true, skipLibCheck: true, allowImportingTsExtensions: true, paths: { fia: [resolve(import.meta.dir, "../mod.ts")] } },
  include: ["src"],
});
type Files = Readonly<Record<string, string>>;

let folders = 0;
/** A folder with these files, and the command in it. */
function folderWith(files: Files, at = join(root, `f${folders++}`)) {
  const write = (name: string, text: string): void => {
    mkdirSync(dirname(join(at, name)), { recursive: true });
    writeFileSync(join(at, name), text);
  };
  for (const [name, text] of Object.entries({ "tsconfig.json": TSCONFIG, ...files })) write(name, text);
  const run_ = async (compiler: Pick<RunOptions, "API" | "SyntaxKind">, argv: readonly string[]): Promise<{ readonly code: number; readonly out: string; readonly err: string }> => {
    const out: string[] = [];
    const err: string[] = [];
    const code = await run({ ...compiler, fs, cwd: at, argv, log: (line) => out.push(line), error: (line) => err.push(line) });
    return { code, out: out.join("\n"), err: err.join("\n") };
  };
  return {
    at, write,
    read: (name: string): string => readFileSync(join(at, name), "utf8"),
    run: (...argv: string[]) => run_({ API, SyntaxKind }, argv),
    run71: (...argv: string[]) => run_({ API: API71, SyntaxKind: SyntaxKind71 }, argv),
    /** Each problem as `line code`, and what the run used from packages. */
    async problems(): Promise<{ readonly found: readonly string[]; readonly says: readonly string[]; readonly packages: CheckReport["packages"]; readonly unfollowed: readonly string[]; readonly related: readonly string[] }> {
      const { out } = await run_({ API, SyntaxKind }, ["--format", "json"]);
      const report = JSON.parse(out) as Pick<CheckReport, "problems" | "packages" | "unfollowed">;
      const own = report.problems.filter((p) => p.file.startsWith("src/"));
      return {
        found: own.map((p) => `${p.file}:${p.line} ${p.code}`), says: own.map((p) => `${p.file}:${p.line}:${p.column} ${p.message} ${(p.fixes ?? []).map((f) => f.title).join("; ")}`),
        packages: report.packages, unfollowed: report.unfollowed.map((u) => u.name), related: own.flatMap((p) => p.related ?? []).map((r) => r.file),
      };
    },
  };
}
type Folder = ReturnType<typeof folderWith>;

const manifest = (name: string, version: string, exports: unknown = { ".": { types: "./dist/index.d.ts", default: "./dist/index.js" } }, more: object = {}): string => JSON.stringify({ name, version, type: "module", exports, ...more });

/** Install a package as npm would: its declaration files and its summary, without its source. */
function install(app: Folder, name: string, from: Folder, declarations: Files): void {
  for (const [file, text] of Object.entries({ "package.json": from.read("package.json"), "fia-analyzer.components.json": from.read("fia-analyzer.components.json"), ...declarations })) app.write(`node_modules/${name}/${file}`, text);
}

const UI: Files = {
  "package.json": manifest("@acme/ui", "1.4.0"),
  "fia-analyzer.json": JSON.stringify({ components: { ".": "src/index.ts", "./forms": "src/forms.ts" } }),
  "src/index.ts": `
export { PrimaryButton } from "./button";
export { Card, Stat as Figure } from "./card";
export { startTheme } from "./theme";
export * as forms from "./forms";
export { default } from "./logo";
export interface Unused { readonly nothing: string }
`,
  "src/button.ts": `
import { button, type Signal } from "fia";
import { LOOK } from "./look";
/** A secret comment. */
export function PrimaryButton(label: string | Signal<string>, onPress?: () => void): void {
  button({ className: LOOK.primary, ...(onPress !== undefined && { onclick: onPress }) }, label);
}
`,
  "src/look.ts": `export const LOOK = { primary: "acme-primary" } as const;\n`,
  "src/card.ts": `
import { div, h2, p, section } from "fia";
export const Card = (title: string, content: () => void): void => {
  section(() => {
    h2(title);
    div({ className: "acme-body" }, content);
  });
};
export function Stat(props: { readonly value: number; readonly unit?: string }): void {
  p(\`\${props.value} \${props.unit ?? ""}\`);
}
`,
  "src/theme.ts": `
import { $, $e, Mut } from "fia";
const dark = $(Mut(false));
export function startTheme(): void {
  $e(() => { document.documentElement.classList.toggle("dark", dark.value); });
}
`,
  "src/forms.ts": `
import { input, label, span } from "fia";
export function Field(text: string, name: string): void {
  label(() => { span(text); input({ name }); });
}
`,
  "src/logo.ts": `
import { img } from "fia";
export default function Logo(alt: string): void { img({ src: "/logo.svg", alt }); }
`,
};
const UI_TYPES: Files = {
  "dist/index.d.ts": `
import type { Signal } from "fia";
export declare function PrimaryButton(label: string | Signal<string>, onPress?: () => void): void;
export declare const Card: (title: string, content: () => void) => void;
export declare function Figure(props: { readonly value: number; readonly unit?: string }): void;
export declare function startTheme(): void;
export * as forms from "./forms";
export default function Logo(alt: string): void;
`,
  "dist/forms.d.ts": `export declare function Field(text: string, name: string): void;\n`,
};

describe("a call to a package's component is checked", () => {
  const APP = `import { $, $e, Mut, a, h1, main, p } from "fia";
import Logo, { Card, Figure, PrimaryButton, startTheme } from "@acme/ui";
import * as ui from "@acme/ui";

export function Right(): void {
  const count = $(Mut(0));
  main(() => {
    h1("Shop");
    Logo("Acme");
    Card("Cart", () => { PrimaryButton("Pay", () => count(1)); });
    $e(() => { p(String(count.value)); });
    ui.forms.Field("Email", "email");
    startTheme();
  });
}

export function Wrong(): void {
  const count = $(Mut(0));
  main(() => {
    h1("Shop");
    PrimaryButton("", () => count(1)); // W203
    Logo(""); // fine: an empty alt says it is decoration
    Figure({ value: count.value }); // W104
    a({ href: "/pay" }, () => { PrimaryButton("Pay", () => count(1)); }); // W223
    ui.PrimaryButton("", () => count(1)); // W203
    ui.forms.Field("", "email"); // W205
    p(() => { Card("In a paragraph", () => {}); }); // W114
  });
}
startTheme(); // W101
`;
  let ui: Folder;
  let app: Folder;
  beforeAll(async () => {
    ui = folderWith(UI);
    expect(await ui.run("--components")).toEqual({ code: 0, err: "", out: "fia-analyzer: no problems in 7 files\n  wrote: fia-analyzer.components.json, with 6 exports of 2 entry points" });
    app = folderWith({ "src/app.ts": APP });
    install(app, "@acme/ui", ui, UI_TYPES);
  });

  /** The lines of the app marked with a code. */
  const marked = (source: string): string[] => source.split("\n").flatMap((line, i) => { const code = /\/\/ (W\d+)$/.exec(line)?.[1]; return code === undefined ? [] : [`src/app.ts:${i + 1} ${code}`]; });

  test("as if its source were in the app", async () => {
    const { found, says, packages, unfollowed, related } = await app.problems();
    // The same app, with the package's source in place of its declaration files
    const paths = { fia: [resolve(import.meta.dir, "../mod.ts")], "@acme/ui": ["./ui/index.ts"] };
    const source = folderWith({
      "tsconfig.json": JSON.stringify({ ...JSON.parse(TSCONFIG) as object, compilerOptions: { ...(JSON.parse(TSCONFIG) as { compilerOptions: object }).compilerOptions, paths } }),
      "src/app.ts": APP,
      ...Object.fromEntries(Object.entries(UI).flatMap(([name, text]) => (name.startsWith("src/") ? [[name.replace("src/", "ui/"), text]] : []))),
    });
    expect(says).toEqual((await source.problems()).says);
    expect(found).toEqual(marked(APP));
    expect(unfollowed).toEqual([]);
    // There is nothing to open where the package has its code
    expect(related.filter((file) => file !== "src/app.ts")).toEqual([]);
    expect(packages).toEqual([{ name: "@acme/ui", components: ["Card", "Field", "Figure", "Logo", "PrimaryButton", "startTheme"] }]);
  });
});

describe("the CSS a package's components import", () => {
  const ICON_STYLED = `import "./icon.css";\n${ICON}`;
  const APP = `import "./app.css";
import { p } from "fia";
import { IconButton } from "@acme/icons";
export function App(): void { p("Hello", { class: "note" }); IconButton("Save"); }
`;
  /** What is reported about the grey note, whose colour the package's CSS may change. */
  const noteWith = async (icons: Folder, css: string | undefined): Promise<readonly string[]> => {
    const app = folderWith({ "src/app.ts": APP, "src/app.css": ".note { color: #ccc; background: #fff }\n" });
    install(app, "@acme/icons", icons, { ...ICON_TYPES, ...(css !== undefined && { "src/icon.css": css }) });
    return (await app.problems()).found.map((f) => f.split(" ")[1]!);
  };

  test("is on the app's page too", async () => {
    const icons = await kit("@acme/icons", "1.0.0", ICON_STYLED, { "src/icon.css": "" });
    expect(await noteWith(icons, ".icon { color: #000 }")).toEqual(["W224"]);
    expect(await noteWith(icons, ".note.note { color: #000 }")).toEqual([]);
    // Not shipped, it is like one of the app's own that can't be read: the rules that were read still count
    expect(await noteWith(icons, undefined)).toEqual(["W224"]);
    expect(await noteWith(await kit("@acme/icons", "1.0.0", ICON), undefined)).toEqual(["W224"]);
  });
});

describe("a lookup in the app", () => {
  test("finds what a package's component renders, and what neither has is reported instead of left open", async () => {
    const source = (selector: string): string => `import { body, closest, h1, html, head, main, query, title } from "fia";
import { Card } from "@acme/ui";
html({ lang: "en" });
head(() => { title("Shop"); });
body(() => { main(() => { h1("Shop"); Card("Cart", () => {}); }); });
export const find = () => query("${selector}");
export const near = (el: Element) => closest("section", el);
`;
    const ui = folderWith(UI);
    await ui.run("--components");
    const results = await Promise.all([".acme-body", "section > h2", ".acme-bodies", ".acme-primary"].map(async (selector) => {
      const app = folderWith({ "src/app.ts": source(selector) });
      install(app, "@acme/ui", ui, UI_TYPES);
      const { out, err } = await app.run();
      return `${selector}: ${/W\d+/.exec(err)?.[0] ?? "fine"}${/not (?:seen|checked)/.exec(out)?.[0] ?? ""}`;
    }));
    // (the button isn't on any page: nothing the app uses renders it)
    expect(results).toEqual([".acme-body: fine", "section > h2: fine", ".acme-bodies: W124", ".acme-primary: W124"]);
  });
});

/** A package with one component that needs a name, written by this TypeScript. */
async function kit(name: string, version: string, source: string, files: Files = {}, run71 = false): Promise<Folder> {
  const made = folderWith({ "package.json": manifest(name, version), "fia-analyzer.json": JSON.stringify({ components: { ".": "src/index.ts" } }), "src/index.ts": source, ...files });
  const { code, out, err } = await (run71 ? made.run71("--components") : made.run("--components"));
  expect([code, err, out.includes("wrote: fia-analyzer.components.json")]).toEqual([0, "", true]);
  return made;
}
const ICON = `import { button } from "fia";\nexport function IconButton(name: string): void { button({ onclick: () => {} }, name); }\n`;
const ICON_TYPES = { "dist/index.d.ts": "export declare function IconButton(name: string): void;\n" };
const USE_ICON = `import { IconButton } from "@acme/icons";\nexport function App(): void { IconButton(""); }\n`;

describe("a summary is used only when it is the package's", () => {
  test("one for another version is left out, and said to be", async () => {
    const app = folderWith({ "src/app.ts": USE_ICON });
    install(app, "@acme/icons", await kit("@acme/icons", "1.0.0", ICON), ICON_TYPES);
    expect((await app.problems()).found).toEqual(["src/app.ts:2 W203"]);
    app.write("node_modules/@acme/icons/package.json", manifest("@acme/icons", "1.1.0"));
    expect((await app.run()).out).toBe([
      "fia-analyzer: no problems in 1 file",
      "  not seen: the content of 1 call the project's source doesn't show: IconButton (first at src/app.ts:2:31)",
      "  not used: the component summary of @acme/icons, which is for version 1.0.0, and 1.1.0 is installed",
    ].join("\n"));
    expect((await app.problems()).packages).toEqual([{ name: "@acme/icons", components: [], problem: "is for version 1.0.0, and 1.1.0 is installed" }]);
  });

  test("so is one that can't be read, or that another version of the analyzer wrote", async () => {
    const app = folderWith({ "src/app.ts": USE_ICON });
    const icons = await kit("@acme/icons", "1.0.0", ICON);
    install(app, "@acme/icons", icons, ICON_TYPES);
    const good = JSON.parse(icons.read("fia-analyzer.components.json")) as { format: number; files: { nodes: unknown }[] };
    for (const [text, problem] of [
      ["{", "isn't JSON"], ["[]", "isn't a component summary"], [`{ "format": 1 }`, "isn't a component summary"],
      [JSON.stringify({ ...good, format: 2 }), "needs a newer @fia/core"], [JSON.stringify({ ...good, format: 0 }), "was written by an older @fia/core"],
      [JSON.stringify({ ...good, shapes: [] }), "is damaged"], [JSON.stringify({ ...good, files: [] }), "is damaged"],
    ] as const) {
      app.write("node_modules/@acme/icons/fia-analyzer.components.json", text);
      const { found, packages, unfollowed } = await app.problems();
      expect([text.slice(0, 40), found, unfollowed, packages?.[0]?.problem]).toEqual([text.slice(0, 40), [], ["IconButton"], problem]);
    }
  });

  test("a package without one is not seen, as before", async () => {
    const app = folderWith({ "src/app.ts": USE_ICON, "node_modules/@acme/icons/package.json": manifest("@acme/icons", "1.0.0"), "node_modules/@acme/icons/dist/index.d.ts": ICON_TYPES["dist/index.d.ts"] });
    expect(await app.problems()).toMatchObject({ found: [], packages: [], unfollowed: ["IconButton"] });
  });

  test("what 7.0 wrote 7.1 reads, and the other way round: their syntax kinds have other numbers", async () => {
    for (const new_ of [false, true]) {
      const app = folderWith({ "src/app.ts": USE_ICON });
      install(app, "@acme/icons", await kit("@acme/icons", "1.0.0", ICON, {}, new_), ICON_TYPES);
      for (const { code, err } of [await app.run(), await app.run71()]) expect([code, /W\d+/.exec(err)?.[0]]).toEqual([1, "W203"]);
    }
  });
});

describe("a package's component is found however it is imported", () => {
  const app = async (files: Files): Promise<Awaited<ReturnType<Folder["problems"]>>> => {
    const made = folderWith(files);
    install(made, "@acme/icons", await kit("@acme/icons", "1.0.0", ICON + `export const Icons = { Close: (): void => IconButton("Close"), Any: IconButton };\nexport const NAMES = { empty: "", close: "Close" } as const;\n`), {
      "dist/index.d.ts": `export declare function IconButton(name: string): void;\nexport declare const Icons: { readonly Close: () => void; readonly Any: (name: string) => void };\nexport declare const NAMES: { readonly empty: string; readonly close: string };\n`,
    });
    return made.problems();
  };

  test("by another name, passed on by a file of the app, kept in a variable, or as a value", async () => {
    expect(await app({
      "src/kit.ts": `export { IconButton as Again } from "@acme/icons";\nexport * from "@acme/icons";\n`,
      "src/app.ts": `import { IconButton as Other, Icons, NAMES } from "@acme/icons";
import { Again, IconButton } from "./kit";
import * as kit from "./kit";
export function A(): void { Other(""); }
export function B(): void { Again(""); }
export function C(): void { IconButton(""); }
export function D(): void { kit.IconButton(""); }
export function E(): void { Icons.Any(""); }
export function F(): void { const I = Other; I(""); }
export function G(): void { ["", "Close"].forEach(Other); }
export function H(): void { Other(NAMES.empty); }
export function Fine(): void { Icons.Close(); Icons.Any(NAMES.close); }
`,
    })).toMatchObject({ found: [4, 5, 6, 7, 8, 9, 10, 11].map((line) => `src/app.ts:${line} W203`), unfollowed: [] });
  });
});

describe("a package that uses another package", () => {
  const BAR = `import { header } from "fia";\nimport { IconButton } from "@acme/icons";\nexport { IconButton } from "@acme/icons";\nexport function Bar(close: string): void { header(() => { IconButton(close); }); }\n`;
  const BAR_TYPES = { "dist/index.d.ts": `export { IconButton } from "@acme/icons";\nexport declare function Bar(close: string): void;\n` };
  const APP = `import { Bar, IconButton } from "@acme/bar";\nexport function A(): void { Bar(""); }\nexport function B(): void { IconButton(""); }\nexport function C(): void { Bar("Close"); }\n`;

  test("is followed into it, wherever that is installed", async () => {
    const icons = await kit("@acme/icons", "1.0.0", ICON);
    const withIcons = (folder: Folder, at = "@acme/icons"): void => install(folder, at, icons, ICON_TYPES);
    const bar = folderWith({ "package.json": manifest("@acme/bar", "2.0.0"), "fia-analyzer.json": JSON.stringify({ components: { ".": "src/index.ts" } }), "src/index.ts": BAR });
    withIcons(bar);
    expect((await bar.run("--components")).code).toBe(0);
    for (const at of ["@acme/icons", "@acme/bar/node_modules/@acme/icons"]) {
      const app = folderWith({ "src/app.ts": APP });
      install(app, "@acme/bar", bar, BAR_TYPES);
      withIcons(app, at);
      expect(await app.problems()).toMatchObject({ found: ["src/app.ts:2 W203", "src/app.ts:3 W203"], unfollowed: [] });
    }
  });

  test("and where that has no summary, it is the app's own call whose content isn't seen", async () => {
    const bare = { "node_modules/@acme/icons/package.json": manifest("@acme/icons", "1.0.0"), "node_modules/@acme/icons/dist/index.d.ts": ICON_TYPES["dist/index.d.ts"] };
    const bar = await kit("@acme/bar", "2.0.0", BAR, bare);
    const app = folderWith({ "src/app.ts": APP, ...bare });
    install(app, "@acme/bar", bar, BAR_TYPES);
    expect(await app.problems()).toMatchObject({ found: [], unfollowed: ["Bar", "IconButton", "Bar"] });
  });
});

describe("a getter a package's component reads", () => {
  test("may run other code, unless its source says that it only reads", async () => {
    const clock = { "node_modules/@acme/clock/package.json": manifest("@acme/clock", "1.0.0"), "node_modules/@acme/clock/dist/index.d.ts": "export declare class Clock { get now(): number; }\nexport declare const clock: Clock;\n" };
    const lamp = await kit("@acme/lamp", "1.0.0", `import { $, Mut } from "fia";
import { clock } from "@acme/clock";
export const lit = $(Mut(false));
const lamp = { get flip() { lit.value = !lit.value; return 1; }, get on() { return lit.value; } };
export function Flip(): void { void lamp.flip; }
export function Look(): void { void lamp.on; }
export function Time(): void { void clock.now; }
export function Taken(): void { const { now } = clock; void now; }
`, clock);
    const asks = (name: string): string => `div({ class: "card" }, (el) => { button("On", { onclick: () => { el.classList.add("${name}"); } }); button("Ask", { onclick: () => { el.classList.remove("${name}"); ${name}(); if (el.classList.contains("${name}")) save(); } }); });`;
    const app = folderWith({ "src/app.ts": `import { button, div } from "fia";\nimport { Flip, Look, Taken, Time } from "@acme/lamp";\ndeclare function save(): void;\nexport function App(): void {\n${["Flip", "Look", "Time", "Taken"].map(asks).join("\n")}\n}\n`, ...clock });
    install(app, "@acme/lamp", lamp, { "dist/index.d.ts": "export declare function Flip(): void;\nexport declare function Look(): void;\nexport declare function Time(): void;\nexport declare function Taken(): void;\n" });
    expect(await app.problems()).toMatchObject({ found: ["src/app.ts:6 W123"] });
  });
});

describe("who a mistake is reported to", () => {
  test("a mistake inside the package is its author's: the summary isn't written, and an app hears nothing of it", async () => {
    const ui = folderWith({ "package.json": manifest("@acme/ui", "1.0.0"), "fia-analyzer.json": JSON.stringify({ components: { ".": "src/index.ts" } }), "src/index.ts": `import { img } from "fia";\nexport function Photo(): void { img({ src: "/a.jpg" }); }\n` });
    const { code, out } = await ui.run("--components");
    expect(code).toBe(1);
    expect(out).toContain("not written: fia-analyzer.components.json, as its components have errors to fix first");
    expect(readdirSync(ui.at)).not.toContain("fia-analyzer.components.json");
    // The author may accept it: then it is settled, for the apps too
    ui.write("src/index.ts", `import { img } from "fia";\nexport function Photo(): void {\n  // @fia-allow W201: the text next to it says what it shows\n  img({ src: "/a.jpg" });\n}\n`);
    expect((await ui.run("--components")).code).toBe(0);
    const app = folderWith({ "src/app.ts": `import { Photo } from "@acme/ui";\nexport function App(): void { Photo(); }\n` });
    install(app, "@acme/ui", ui, { "dist/index.d.ts": "export declare function Photo(): void;\n" });
    expect(await app.problems()).toMatchObject({ found: [], unfollowed: [] });
  });

  test("what a component leaves to its callers is the app's, also when no call of it settles it", async () => {
    const app = folderWith({ "src/app.ts": USE_ICON.replace("}\n", `}\nexport function B(name?: string): void { IconButton(name ?? ""); }\n`) });
    install(app, "@acme/icons", await kit("@acme/icons", "1.0.0", ICON), ICON_TYPES);
    expect((await app.problems()).found).toEqual(["src/app.ts:2 W203", "src/app.ts:3 W203"]);
  });
});

describe("in an editor", () => {
  test("a linked package's new summary counts at the next check, with and without a cache", async () => {
    const icons = await kit("@acme/icons", "1.0.0", ICON, ICON_TYPES);
    const app = folderWith({ "src/app.ts": USE_ICON });
    mkdirSync(join(app.at, "node_modules/@acme"), { recursive: true });
    symlinkSync(icons.at, join(app.at, "node_modules/@acme/icons"));
    const api = new API({ cwd: app.at });
    const snapshot = await api.updateSnapshot({ openProject: "tsconfig.json" });
    const project = snapshot.getProjects()[0]!;
    const cache = new CheckCache();
    const check = async (cached: boolean): Promise<string[]> => (await checkFile({ project, SyntaxKind, file: join(app.at, "src/app.ts"), readFile: (file) => fs.readFile(file, "utf8"), ...(cached && { cache }) })).map((p) => p.code);
    expect([await check(true), await check(false), await check(true)]).toEqual([["W203"], ["W203"], ["W203"]]);
    // The package's button has a name of its own now
    icons.write("src/index.ts", ICON.replace("{ onclick", `{ ariaLabel: name || "Close", onclick`));
    expect((await icons.run("--components")).code).toBe(0);
    expect([await check(true), await check(false)]).toEqual([[], []]);
    expect(await checkFile({ project, SyntaxKind, file: join(app.at, "src/app.ts"), cache: new CheckCache() })).toEqual([]);
    await snapshot.dispose();
    await api.close();
  });
});

describe("--components", () => {
  const source = { "src/index.ts": ICON, "src/more.ts": `export const more = (): number => 1;\n` };
  const wrote = async (files: Files): Promise<string> => /(?:wrote: |fia-analyzer: ).*$/.exec((await folderWith({ ...source, ...files }).run("--components").then(({ out, err }) => out + err)))![0];

  test("takes the entry points from the config, or from the manifest that names TypeScript files", async () => {
    const jsr = (exports: unknown): Files => ({ "jsr.json": JSON.stringify({ version: "1.0.0", exports }) });
    const [one, two, byCondition, built, gone, outside, wrong] = await Promise.all([
      wrote(jsr("./src/index.ts")),
      wrote(jsr({ ".": "./src/index.ts", "./more": "./src/more.ts" })),
      wrote({ "package.json": manifest("a", "1.0.0", { ".": { types: "./dist/index.d.ts", source: "./src/more.ts", default: "./dist/index.js" }, "./*": "./src/*.ts" }) }),
      wrote({ "package.json": manifest("a", "1.0.0") }),
      wrote(jsr("./src/gone.ts")),
      wrote({ ...jsr("./tool.ts"), "tool.ts": "export {};" }),
      wrote({ "fia-analyzer.json": `{ "components": { "icons": "src/index.ts" } }` }),
    ]);
    expect(one).toBe("wrote: fia-analyzer.components.json, with 1 export of 1 entry point");
    expect(two).toContain("with 2 exports of 2 entry points");
    expect(byCondition).toContain("with 1 export of 1 entry point");
    expect(built).toBe(`fia-analyzer: --components needs the TypeScript file of each of the package's entry points, and no manifest names one. Add them to fia-analyzer.json: "components": { ".": "src/index.ts" }.`);
    expect(gone).toBe(`fia-analyzer: there is no src/gone.ts, the file of the entry point ".".`);
    expect(outside).toMatch(/tsconfig\.json doesn't have \/.*\/tool\.ts, the file of the entry point "\."/);
    expect(wrong).toContain(`"components" must name the TypeScript file of each entry point`);
  }, 30_000);

  test("says when the package wouldn't publish it", async () => {
    const jsr = { version: "1.0.0", exports: "./src/index.ts" };
    const missing = "doesn't publish it yet";
    const [source_, dist, both] = await Promise.all([
      wrote({ "jsr.json": JSON.stringify({ ...jsr, publish: { include: ["src/**/*.ts"] } }) }),
      wrote({ "jsr.json": JSON.stringify(jsr), "package.json": manifest("a", "1.0.0", undefined, { files: ["dist"] }) }),
      wrote({ "jsr.json": JSON.stringify({ ...jsr, publish: { include: ["src", "fia-analyzer.components.json"] } }), "package.json": manifest("a", "1.0.0", undefined, { files: ["dist", "*.json"] }) }),
    ]);
    expect(source_).toEndWith(`. jsr.json ${missing}: add it to "publish.include"`);
    expect(dist).toEndWith(`. package.json ${missing}: add it to "files"`);
    expect(both).not.toContain(missing);
  }, 30_000);

  test("holds no path outside the package, and no comments or types", async () => {
    const ui = folderWith(UI);
    await ui.run("--components");
    const text = ui.read("fia-analyzer.components.json");
    for (const never of [root, resolve(import.meta.dir, ".."), "secret", "Unused", "Signal<string>"]) expect([never, text.includes(never)]).toEqual([never, false]);
  });

  test("can't accept problems at the same time", async () => {
    expect((await folderWith(source).run("--components", "--update-baseline")).err).toContain("--components and --update-baseline can't go together");
  });
});

test("the summary line leaves out what it has nothing to say about", () => {
  expect(formatSummary({ problems: [], files: ["/a.ts"], unfollowed: [], lookups: [], packages: [{ name: "@acme/ui", components: ["Card"] }] })).toBe("fia-analyzer: no problems in 1 file");
});
