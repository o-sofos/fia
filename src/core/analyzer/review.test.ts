/**
 * What `fia-analyzer` asks a person to look at (`review: true`): each line of
 * the fixtures that ends in `// W276` must be asked about, and no other. The
 * correct code next to them is as people write it, since a question that is
 * mostly beside the point teaches people to skip them all.
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { applyEdits, check, formatProblem, type CheckProblem, formatSummary } from "./analyzer";
import { isFiller } from "./fixes";
import { REVIEW } from "./review";

const FIA = `import { $, $e, a, article, audio, br, button, canvas, div, Each, fieldset, figure, figcaption, footer, form, h1, h2, iframe, img, input, label, legend, li, Mut, nav, p, pre, section, Show, span, strong, table, tbody, td, th, thead, tr, track, ul, video, type Signal } from "fia";
interface Item { readonly id: string; readonly name: string; readonly url: string }
declare const items: Signal<readonly Item[]>; declare const plain: readonly Item[];
declare function save(): void; declare function go(id: string): void; declare function t(key: string): string;
const open = $(Mut(false)); const page = $(Mut(1));
`;

const FILES: Readonly<Record<string, string>> = {
  "links.ts": `${FIA}
export function Vague() {
  a("/r", "Click here"); // W276
  a("/r", "Read more…"); // W276
  a("/r", "ΕΔΩ", { lang: "el" }); // W276
  a("/r", "here", { ariaLabel: "here" }); // W276
  a("/r", "Read the 2026 report"); a("/r", "Company info"); a("/r", "Here we grow"); a("/r", t("more"));
  a("/r", "Read more", { ariaLabel: "Read more about prices" });
  a("/r", "Read more", { ariaDescribedBy: "about" }); p("Prices", { id: "about" });
  button("More", save);
}
export function Same() {
  a("/one", "Report");
  a("/two", "Report"); // W277
  a("/one", "Report");
  if (open.peek()) a("/three", "News"); else a("/four", "News");
  iframe({ src: "/a", title: "Map" });
  iframe({ src: "/b", title: "Map" }); // W277
  iframe({ src: "/c", title: "Map of Patras" });
}
export function Chrome() { nav({ ariaLabel: "Main" }, () => { a("/", "Home"); a("/b", "Prices"); }); footer(() => { a("/", "Home"); }); }
`,
  "lists.ts": `${FIA}
export function Signals() { ul(() => { Each(items, (item) => { li(() => { span(item.name);
  button("Delete", () => go(item.id)); // W277
  button("Edit", { ariaLabel: \`Edit \${item.name}\`, onclick: () => go(item.id) });
}); }); }); }
export function Loops() {
  for (const item of plain) button("Open", () => go(item.id)); // W277
  plain.map((item) => button(item.name, () => go(item.id)));
  for (let i = 1; i <= 5; i++) button(\`\${i}\`, () => { page.value = i; });
  ["One", "Two"].forEach((n) => { button(n, () => go(n)); });
  plain.forEach((item) => { section({ ariaLabel: item.name }, () => { button("Buy", () => go(item.id)); }); });
  plain.forEach((item) => { div({ role: "group", ariaLabel: \`About \${item.name}\` }, () => { button("Buy", () => go(item.id)); }); });
  ul(() => { plain.forEach((item) => { li(() => { label(() => { input({ type: "checkbox" }); span(item.name); }); }); }); });
}
/** The words are its own: asked about once, here, however many lists use it. */
function Remove(item: Item) { button("Remove", () => go(item.id)); } // W277
export function UsesIt() { ul(() => { for (const i of plain) li(() => { Remove(i); }); }); ul(() => { for (const i of plain) li(() => { Remove(i); }); }); }
/** The words are the caller's, so that is the place to ask. */
function Act(name: string, item: Item) { button(name, () => go(item.id)); }
export function PassesIt() {
  for (const i of plain) Act("Archive", i); // W277
  for (const i of plain) Act(\`Archive \${i.name}\`, i);
  Act("Archive all", plain[0]!);
}
`,
  "names.ts": `${FIA}
export function Symbols() {
  button("×", save); // W278
  button("🗑", save); // W278
  button("x", save); // W278
  a("/next", "→"); // W278
  button("Button", save); // W278
  label("Label", { htmlFor: "f" }); input({ id: "f", type: "text" }); // W278
  button({ onclick: save }, () => { span("delete_forever", { class: "material-icons" }); }); // W278
  button("×", { ariaLabel: "Close", onclick: save }); button("+ Add", save); button("OK", save); button("A", save); button("2", save); button("€ EUR", save);
  button({ onclick: save }, () => { span("×", { ariaHidden: true }); span("Close"); });
  button({ ariaLabel: "Delete", onclick: save }, () => { span("delete", { class: "material-icons" }); });
  button({ onclick: save }, () => { span("delete", { class: "material-symbols-outlined", ariaHidden: true }); span("Delete"); });
}
`,
  "media.ts": `${FIA}
export function Alts() {
  img({ src: "/a.png", alt: "Picture of a dog" }); // W280
  img({ src: "/b.png", alt: "${"A very long story about one picture. ".repeat(5)}" }); // W280
  img({ src: "/c.png", alt: "A dog in the park" });
  img({ src: "/d.png", alt: "A dog in the park" }); // W280
  for (const i of plain) img({ src: i.url, alt: "Product" }); // W280
  for (const i of plain) { img({ src: i.url, alt: i.name }); img({ src: i.url, alt: "" }); }
  img({ src: "/e.png", alt: "Imagery of war, by Goya" }); img({ src: "/f.png", alt: "Acme" }); img({ src: "/f.png", alt: "Acme" });
}
export function Drawn() {
  canvas({ width: 300 }); // W281
  canvas({ role: "img", ariaLabel: "Sales doubled" }); canvas({ ariaHidden: true }); canvas({}, () => { p("Sales doubled."); });
  figure(() => { canvas({ width: 1 }); figcaption("Sales by month"); });
}
export function Podcast() { audio({ src: "/a.mp3", controls: true }); } // W281
export function PodcastWithText() { audio({ src: "/a.mp3", controls: true }); a("/a.txt", "Transcript of episode 1"); }
export function Talk() {
  video({ src: "/a.mp4", controls: true, muted: true }); // W281
  video({ src: "/a.mp4", controls: true }, () => { track({ kind: "captions", src: "/a.vtt" }); }); // W281
  video({ src: "/a.mp4", controls: true, muted: true }, () => { track({ kind: "captions", src: "/a.vtt", srclang: "en" }); });
}
`,
  "looks.ts": `${FIA}
const big = { fontWeight: "bold", fontSize: "28px" } as const;
export function Heads() {
  p("Pricing", { style: big }); // W282
  p("From 5 euros.");
  p("We are open all summer.", { style: big }); div("€28", { style: big }); p("a month"); p("Total", { style: { fontWeight: "bold" } });
  button({ onclick: save }, () => { span("Continue", { style: big }); span("to pay"); });
}
export function Bullets() {
  p("• Fast"); // W282
  p("• Small"); p("• Typed");
}
export function NoBullets() { p("- 5 degrees"); p("1. The only one"); p("Warmer tomorrow"); }
export function Breaks() {
  p(() => { span("One"); br(); // W282
    br(); span("Two"); });
  p(() => { span("Street 1"); br(); span("Athens"); });
}
`,
  "forms.ts": `${FIA}
export function Groups() {
  for (const plan of ["Basic", "Pro"]) label(() => { input({ type: "radio", name: "bare", value: plan }); span(plan); }); // W283
  fieldset(() => { label(() => { span("City"); input({ type: "text" }); }); }); // W283
  fieldset(() => { legend("Plan"); for (const plan of ["Basic", "Pro"]) label(() => { input({ type: "radio", name: "ok", value: plan }); span(plan); }); });
  div({ role: "radiogroup", ariaLabel: "Plan" }, () => { for (const plan of ["Basic", "Pro"]) label(() => { input({ type: "radio", name: "ok2", value: plan }); span(plan); }); });
  fieldset({ disabled: open }, () => { button("Save", save); });
}
/** What is around it is the caller's to say. */
function Choice(plan: string) { label(() => { input({ type: "radio", name: "plan", value: plan }); span(plan); }); }
export function Chooses() { fieldset(() => { legend("Plan"); Choice("Basic"); Choice("Pro"); }); }
export function Labels() {
  label("Name *", { htmlFor: "n" }); input({ id: "n", type: "text" }); // W284
  label("City", { htmlFor: "c" }); input({ id: "c", type: "text", ariaLabel: "Town" }); // W284
  label("Code", { htmlFor: "two" }); label("From the letter", { htmlFor: "two" }); input({ id: "two", type: "text" }); // W284
  label("Nickname *", { htmlFor: "k" }); input({ id: "k", type: "text", required: true });
  label("Street", { htmlFor: "s" }); input({ id: "s", type: "text", ariaLabel: "Street and number" });
}
export function Fill() {
  label("Email", { htmlFor: "e" }); input({ id: "e", type: "email" }); // W285
  label("First name", { htmlFor: "firstName" }); input({ id: "firstName", type: "text" }); // W285
  label("Your email", { htmlFor: "e2" }); input({ id: "e2", type: "email", autocomplete: "email" });
  label("Product name", { htmlFor: "pn" }); input({ id: "pn", name: "name", type: "text" });
  label("Search", { htmlFor: "q" }); input({ id: "q", type: "search", name: "q" });
  form({ autocomplete: "off", onsubmit: (e) => { e.preventDefault(); save(); } }, () => { label("Guest", { htmlFor: "g" }); input({ id: "g", type: "email" }); button("Invite", { type: "submit" }); });
}
`,
  "text.ts": `${FIA}
export function Sight() {
  p("Click the green button to continue."); // W286
  p("Use the search box on the right."); // W286
  p("Fields in red are wrong."); // W286
  p("Press Save, the green button on the right."); p("The sky is blue and the text is white."); p("Choose a red wine."); p("Select a row to edit it."); p("Use the search box to find it.");
}
export function Stops() {
  p("Just text", { tabIndex: 0 }); // W287
  h1("Results", { tabIndex: -1 }); pre("code", { tabIndex: 0, role: "group", ariaLabel: "Code" }); div("log", { tabIndex: 0, style: { overflow: "auto" } });
  div("Card", { tabIndex: 0, role: "button", onclick: save, onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") save(); } });
}
export function Gone() { button("Save", () => { save(); open.value = true;
  setTimeout(() => { open.value = false; }, 3000); // W288
}); div({ role: "status" }, () => { Show(open, () => { p("Saved"); }); }); }
export function Copied() { const done = $(Mut(false)); button({ onclick: () => { done.value = true; setTimeout(() => { done.value = false; }, 2000); } }, () => { Show(done, () => { span("Copied"); }); Show(() => !done.value, () => { span("Copy"); }); }); }
export function Stays() { const done = $(Mut(false)); button("Send", () => { done.value = true; setTimeout(() => { done.value = false; }, 10_000); }); div({ role: "status" }, () => { Show(done, () => { p("Sent"); }); }); }
`,
  "greek.ts": `${FIA}
export function Words() {
  p("Καλώς ήρθατε στο κατάστημα"); // W279
  img({ src: "/a.png", alt: "Το κατάστημα στην Πάτρα" }); // W279
  p("Привет, мир"); // W279
  p("Καλώς ήρθατε", { lang: "el" }); div({ lang: "el" }, () => { p("Καλώς ήρθατε"); }); p("π is 3.14, Ω is ohm"); p("Café, naïve, Zürich"); p(t("hello"));
  p("Привет, мир", { lang: "el" }); // W279
}
`,
  "page.ts": `import { body, h1, head, html, main, title } from "fia"; import { Words } from "./greek";
html({ lang: "en" }, () => { head(() => {
  title("Home"); // W289
}); body(() => { main(() => { h1("Shop"); Words(); }); }); });
`,
  "allowed.ts": `${FIA}
export function Fine() {
  // @fia-allow W281: only decoration, drawn behind the text
  canvas({ width: 300 });
  // @fia-allow W276: nothing here // W122
  a("/r", "Prices");
}
`,
};

let dir = "";
let api: API | undefined;
let problems: readonly CheckProblem[] = [];
const config = (paths = resolve(import.meta.dir, "../mod.ts")): string => JSON.stringify({
  compilerOptions: { strict: true, target: "ES2024", module: "ESNext", moduleResolution: "bundler", lib: ["ES2024", "DOM", "DOM.Iterable"], types: [], noEmit: true, skipLibCheck: true, allowImportingTsExtensions: true, paths: { fia: [paths] } },
  include: ["*.ts"],
});

/** Check a project of its own. */
async function analyze(files: Readonly<Record<string, string>>, options: { readonly review?: boolean } = { review: true }): Promise<{ readonly problems: readonly CheckProblem[]; readonly errors: readonly string[] }> {
  const at = mkdtempSync(join(dir, "app-"));
  writeFileSync(join(at, "tsconfig.json"), config());
  for (const [name, text] of Object.entries(files)) writeFileSync(join(at, name), text);
  const own = new API({ cwd: at });
  try {
    const found = await check({ api: own, SyntaxKind, project: "tsconfig.json", readFile: (file) => Bun.file(file).text(), ...options });
    const { program } = (await own.updateSnapshot({ openProject: "tsconfig.json" })).getProjects()[0]!;
    const errors: string[] = [];
    for (const name of Object.keys(files)) if (name.endsWith(".ts")) for (const d of await program.getSemanticDiagnostics(join(at, name))) errors.push(`${name}: ${d.text}`);
    return { problems: found, errors };
  } finally {
    await own.close();
  }
}

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "fia-review-"));
  writeFileSync(join(dir, "tsconfig.json"), config());
  for (const [name, text] of Object.entries(FILES)) writeFileSync(join(dir, name), text);
  api = new API({ cwd: dir });
  problems = await check({ api, SyntaxKind, project: "tsconfig.json", review: true });
}, 30_000);
afterAll(async () => {
  await api?.close();
  rmSync(dir, { recursive: true, force: true });
});

const nameOf = (p: CheckProblem): string => p.file.slice(p.file.lastIndexOf("/") + 1);
const expected = (code: string): readonly string[] => Object.entries(FILES).flatMap(([name, text]) => text.split("\n").flatMap((line, i) => (line.endsWith(`// ${code}`) ? [`${name}:${i + 1}`] : []))).sort();
const found = (code: string): readonly string[] => problems.filter((p) => p.code === code).map((p) => `${nameOf(p)}:${p.line}`).sort();
const same = (code: string): void => { expect(found(code)).toEqual(expected(code)); expect(found(code).length).toBeGreaterThan(0); };

describe("what fia-analyzer asks a person to look at", () => {
  test("W276: links that say nothing about where they go", () => same("W276"));
  test("W277: controls, links and frames with the same name", () => same("W277"));
  test("W278: names that say nothing", () => same("W278"));
  test("W279: words in another language than the page", () => same("W279"));
  test("W280: alt text that may not say what the image shows", () => same("W280"));
  test("W281: drawings, sound and video with no alternative in sight", () => same("W281"));
  test("W282: text that only looks like structure", () => same("W282"));
  test("W283: choices with nothing that says what they are for", () => same("W283"));
  test("W284: a field and its label that disagree", () => same("W284"));
  test("W285: a field browsers could fill in", () => same("W285"));
  test("W286: instructions that take seeing the page", () => same("W286"));
  test("W287: a Tab stop at plain text", () => same("W287"));
  test("W288: a message that is gone in seconds", () => same("W288"));
  test("W289: a title any page could have", () => same("W289"));
  test("an @fia-allow answers a question, and one without a reason or a question is reported", () => same("W122"));

  test("nothing else is asked, and each question is marked as one", () => {
    const known = new Set([...REVIEW, "W122"].flatMap((code) => expected(code).map((at) => `${at} ${code}`)));
    const asked = problems.filter((p) => REVIEW.has(p.code) || p.code === "W122");
    expect(asked.map((p) => `${nameOf(p)}:${p.line} ${p.code}`).filter((p) => !known.has(p))).toEqual([]);
    expect(problems.filter((p) => (p.review === true) !== REVIEW.has(p.code))).toEqual([]);
  });
  test("without review, none is asked, the same errors are reported, and their allow comments are left alone", async () => {
    const off = await check({ api: api!, SyntaxKind, project: "tsconfig.json" });
    expect(off.filter((p) => p.code !== "W122")).toEqual(problems.filter((p) => p.review !== true && p.code !== "W122"));
    expect(off.filter((p) => p.code === "W122")).toEqual([]);
  }, 30_000);
  test("an @fia-allow of a question needs a reason, whether or not it is asked", async () => {
    const app = `import { button } from "fia";\nexport function Close() {\n  // @fia-allow W278:\n  button("×", () => {});\n}\n`;
    const [on, off] = await Promise.all([analyze({ "app.ts": app }), analyze({ "app.ts": app }, {})]);
    expect(on.problems.map((p) => p.code)).toEqual(["W122", "W278"]);
    expect(off.problems.map((p) => p.message.includes("gives no reason"))).toEqual([true]);
  }, 30_000);
  test("formatProblem says review, not error", () => {
    const p = problems.find((p) => p.code === "W276")!;
    expect(formatProblem(p, dir)).toStartWith(`links.ts:${p.line}:${p.column} - review W276: [Fia W276] a() says only "Click here".`);
  });
  test("a question about a component's own words names the element, one about the caller's names the way to it", () => {
    const at = (text: string): CheckProblem => problems.find((p) => p.code === "W277" && p.message.includes(text))!;
    expect(at('"Remove"').message).toStartWith('[Fia W277] button() is called "Remove"');
    expect(at('"Archive"').message).toStartWith('[Fia W277] Act() → button() is called "Archive"');
  });

  test("the fixes settle the question, raise no other, and compile", async () => {
    const own = (list: readonly CheckProblem[], nth = 0): string[] => list.filter((p) => p.review === true && p.fixes?.[nth] !== undefined).map((p) => `${nameOf(p)}:${p.line} ${p.code}`);
    const fixed = Object.fromEntries(Object.entries(FILES).map(([name, text]) => [name, applyEdits(text, problems.filter((p) => nameOf(p) === name && p.review === true).flatMap((p) => p.fixes?.[0]?.edits ?? []).map((e) => (e.placeholder !== undefined && isFiller(e.placeholder) ? { ...e, text: e.text.replace(e.placeholder, `Words ${e.line}`) } : e)))]));
    const after = await analyze(fixed);
    expect(after.errors).toEqual([]);
    expect(own(after.problems)).toEqual([]);
    const key = (p: CheckProblem): string => `${nameOf(p)}:${p.line} ${p.code}`;
    const before = new Set(problems.map(key));
    expect(after.problems.map(key).filter((k) => !before.has(k))).toEqual([]);
    expect([...new Set(own(problems).map((o) => o.slice(-4)))].sort()).toEqual(["W278", "W279", "W284", "W285", "W287"]);
  }, 30_000);
});

describe("which language the page is in", () => {
  const words = `import { p } from "fia";\nexport function Hello() { p("Καλώς ήρθατε"); }\n`;
  const page = (lang: string): string => `import { body, h1, head, html, main, title } from "fia";\nhtml({ lang: ${lang} }, () => { head(() => { title("Shop | Acme"); }); body(() => { main(() => { h1("Shop"); }); }); });\n`;
  const codes = async (files: Readonly<Record<string, string>>): Promise<readonly string[]> => (await analyze(files)).problems.map((p) => `${nameOf(p)} ${p.code}`);

  test("a component is held to the one language the project's pages have", async () => {
    const [english, greek, both, none, dynamic] = await Promise.all([
      codes({ "words.ts": words, "page.ts": page('"en"') }),
      codes({ "words.ts": words, "page.ts": page('"el"') }),
      codes({ "words.ts": words, "page.ts": page('"en"'), "other.ts": page('"el"') }),
      codes({ "words.ts": words }),
      codes({ "words.ts": words, "page.ts": `declare const lang: "en" | "el";\n${page("lang")}` }),
    ]);
    expect([english, greek, both, none, dynamic]).toEqual([["words.ts W279"], [], [], [], []]);
  }, 30_000);
  test("index.html says it too, and is asked about itself; an HTML comment answers", async () => {
    const app = `import { h1, mount } from "fia"; import { Hello } from "./words";\nmount(() => { h1("Shop"); Hello(); }, "#app");\n`;
    const html = (title: string, allow = ""): string => `<!doctype html>\n<html lang="en">\n<head>\n${allow}<title>${title}</title>\n</head>\n<body>\n<main id="app"></main>\n<script type="module" src="./app.ts"></script>\n</body>\n</html>\n`;
    const [vague, allowed] = await Promise.all([
      codes({ "app.ts": app, "words.ts": words, "index.html": html("Home") }),
      codes({ "app.ts": app, "words.ts": words, "index.html": html("Home", "<!-- @fia-allow W289: an app with one page -->\n") }),
    ]);
    expect(vague).toEqual(["words.ts W279", "index.html W289"]);
    expect(allowed).toEqual(["words.ts W279"]);
  }, 30_000);
});

test("formatSummary() counts questions apart from problems", () => {
  const at = { file: "/app/a.ts", line: 1, column: 1, endLine: 1, endColumn: 2, message: "" };
  const seen = { files: ["/app/a.ts"], unfollowed: [], lookups: [] };
  expect(formatSummary({ ...seen, problems: [{ ...at, code: "W276", review: true }] })).toBe("fia-analyzer: no problems in 1 file, 1 to review");
  expect(formatSummary({ ...seen, problems: [{ ...at, code: "W203" }, { ...at, code: "W276", review: true }] })).toBe("fia-analyzer: 1 problem in 1 file, 1 to review");
});
