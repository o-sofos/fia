/** What editors show on hover: `^` marks the place asked about, on the line above it. */
import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { API } from "typescript-7-1/async";
import { SyntaxKind } from "typescript-7-1/ast";
import { CheckCache, explain, type CheckHover, type TsProject } from "./analyzer";

const SOURCE = `
import { $, Mut, Each, Portal, a, button, dialog, div, img, input, label, li, main, p, span, svg, ul } from "fia";
declare const items: { id: string; name: string }[];
declare const nickname: string | undefined;
declare function remove(id: string): void;
declare function save(): void;
const open = $(Mut(false));
export function Items() {
  main(() => {
    ul({ onclick: (e) => { const row = (e.target as Element).closest("li"); if (row !== null) remove(row.id); } }, () => {
//  ^1    ^2
      Each(items, (item) => { li({ id: item.id }, () => { span(item.name); button(\`Remove \${item.name}\`); }); });
//                                                                         ^3
    });
    button("Save", save);
//                 ^4
    button({ ariaLabel: nickname, onclick: () => { save(); } });
//  ^5
    label(() => { span("Mail"); input({ type: "email" }); });
//                              ^6
    img({ src: "a.png", alt: "" });
//  ^7
    a({ href: "/", ariaLabel: "Home" }, () => { svg({ ariaHidden: true }, () => {}); });
//  ^8                                          ^9
    div({ onclick: () => { open.value = true; } }, () => { p("Open"); });
//        ^10
    div((el) => { el.addEventListener("click", (e) => e.stopPropagation()); button("Lost", { onclick: () => save() }); });
//                   ^11                                                                     ^12
    div({ onclick: () => { open.value = false; }, onkeydown: (e) => { if (e.key === "Escape") open.value = false; } }, () => { input({ ariaLabel: "x" }); p("text"); });
//        ^13                                     ^14
    p({ onfocus: () => save() }, "no");
//      ^15
    p("plain");
//     ^16
  });
}
`;

let dir = "";
let api: API | undefined;
let project: TsProject;
beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "fia-explain-"));
  writeFileSync(join(dir, "tsconfig.json"), JSON.stringify({
    compilerOptions: {
      strict: true, target: "ES2024", module: "ESNext", moduleResolution: "bundler", lib: ["ES2024", "DOM"], types: [], noEmit: true,
      skipLibCheck: true, allowImportingTsExtensions: true, paths: { fia: [resolve(import.meta.dir, "../mod.ts")] },
    },
    include: ["*.ts"],
  }));
  writeFileSync(join(dir, "app.ts"), SOURCE);
  api = new API({ cwd: dir });
  project = (await api.createSnapshot({ openProjects: ["tsconfig.json"] })).getProjects()[0]!;
});
afterAll(async () => {
  await api?.close();
  rmSync(dir, { recursive: true, force: true });
});

const cache = new CheckCache();
const lines = SOURCE.split("\n");
async function at(mark: number): Promise<CheckHover | undefined> {
  const row = lines.findIndex((l) => new RegExp(`\\^${mark}(?!\\d)`).test(l));
  return explain({ project, SyntaxKind, file: join(dir, "app.ts"), cache, line: row, column: lines[row]!.search(new RegExp(`\\^${mark}(?!\\d)`)) + 1 });
}
const text = async (mark: number): Promise<string | undefined> => (await at(mark))?.lines.join("\n");

test("an element: its role, its name and where that comes from", async () => {
  expect(await text(1)).toBe("`<ul>` · role `list` · no accessible name");
  expect(await text(3)).toBe('`<button>` · role `button` · name "Remove …", from its text\nTakes focus.');
  expect(await text(5)).toBe('`<button>` · role `button` · name "…", from ariaLabel, though aria-label may be undefined\nTakes focus.');
  expect(await text(6)).toBe('`<input>` · role `textbox` · name "Mail", from its label()\nTakes focus.');
  expect(await text(7)).toBe("`<img>` · decoration: screen readers skip it");
  expect(await text(8)).toBe('`<a>` · role `link` · name "Home", from ariaLabel\nTakes focus.');
  expect(await text(9)).toBe("`<svg>` · hidden from screen readers");
});
const FIA = "`click` · Fia's one listener on `document` calls it";
test("a delegated handler: every element it hears, and the control a keyboard presses", async () => {
  expect((await at(2))?.lines).toEqual([FIA, "Hears it from `<ul>`, and from `<li>`, `<span>` and `<button>` inside.", "Keyboard: Enter or Space on `<button>`."]);
  expect((await at(4))?.lines).toEqual([FIA, "Hears it from `<button>`.", "Keyboard: Enter or Space on `<button>`."]);
});
test("a handler with no way in from the keyboard, and one that another handler makes up for", async () => {
  expect((await at(10))?.lines[2]).toBe("Keyboard: not everything it does can be done without a mouse (W219).");
  expect((await at(13))?.lines[2]).toBe("Keyboard: another handler does the same.");
  expect((await at(14))?.lines).toEqual(["`keydown` · Fia's one listener on `document` calls it", "Hears it from `<input>` inside."]);
});
test("a handler that never runs says what stops the event, and where", async () => {
  expect((await at(11))?.lines[0]).toBe("`click` · added to `<div>` itself");
  const line = lines.findIndex((l) => l.includes("stopPropagation")) + 1;
  expect((await at(12))?.lines).toEqual([FIA, "Hears nothing: no event gets to it.", `Not from \`<button>\`: \`addEventListener("click")\` on \`<div>\` stops it (line ${line}).`]);
  expect((await at(15))?.lines[1]).toBe("Hears nothing: no event gets to it.");
});
test("the range is the name pointed at; elsewhere there is nothing to say", async () => {
  const hover = (await at(3))!;
  expect(lines[hover.line - 1]!.slice(hover.column - 1, hover.endColumn - 1)).toBe("button");
  expect(await at(16)).toBeUndefined();
  expect(await explain({ project, SyntaxKind, file: join(dir, "app.ts"), line: 9999, column: 1 })).toBeUndefined();
  expect(await explain({ project, SyntaxKind, file: join(dir, "other.ts"), line: 1, column: 1 })).toBeUndefined();
});
