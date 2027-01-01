/** What editors suggest in a `classList` call: `|` marks where the cursor is. */
import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { API } from "typescript-7-1/async";
import { SyntaxKind } from "typescript-7-1/ast";
import { CheckCache, classNamesAt, type CheckClassNames, type TsProject } from "./analyzer";

/** `name?` may be there, `-name` isn't; undefined: nothing to say. */
const CASES: readonly (readonly [what: string, code: string, names: string | undefined])[] = [
  ["what was added is there, what was removed isn't", 'main({ class: "old-css ninja" }, (el) => { el.classList.add("bro"); el.classList.remove("ninja"); el.classList.contains("|"); });', "bro old-css"],
  ["to add: only what it doesn't have", 'main({ class: "old-css ninja" }, (el) => { el.classList.add("bro"); el.classList.remove("ninja"); el.classList.add("|"); });', "-ninja"],
  ["the order of the code counts", 'main({ class: "old-css ninja" }, (el) => { el.classList.contains("|"); el.classList.add("bro"); el.classList.remove("ninja"); });', "ninja old-css"],
  ["to add, before another call adds it", 'main({ class: "old" }, (el) => { el.classList.add("|"); el.classList.add("bro"); });', "-bro"],
  ["to remove", 'main({ class: "old ninja" }, (el) => { el.classList.remove("ninja"); el.classList.remove("|"); });', "old"],
  ["to switch: all of them", 'main({ class: "old ninja" }, (el) => { el.classList.remove("ninja"); el.classList.toggle("|"); });', "-ninja old"],
  ["to replace", 'main({ class: "old ninja" }, (el) => { el.classList.remove("ninja"); el.classList.replace("|", "x"); });', "old"],
  ["to replace with", 'main({ class: "old ninja" }, (el) => { el.classList.remove("ninja"); el.classList.replace("old", "|"); });', "-ninja"],
  ["after a replace", 'main({ class: "old" }, (el) => { el.classList.replace("old", "new"); el.classList.contains("|"); });', "new"],
  ["after a toggle", 'main({ class: "old" }, (el) => { el.classList.toggle("old"); el.classList.toggle("on"); el.classList.contains("|"); });', "on"],
  ["after a toggle with a condition", 'main({ class: "old" }, (el) => { el.classList.toggle("old", flag); el.classList.contains("|"); });', "old?"],
  ["not one the call names already", 'main({ class: "old ninja big" }, (el) => { el.classList.remove("ninja", "|"); });', "big old"],
  ["text already typed", 'main({ class: "old ninja" }, (el) => { el.classList.contains("ol|"); });', "ninja old"],
  ["one of two ways", 'main({ class: "old" }, (el) => { if (flag) el.classList.add("bro"); else el.classList.remove("old"); el.classList.contains("|"); });', "bro? old?"],
  ["inside a branch", 'main({ class: "old" }, (el) => { if (flag) { el.classList.add("bro"); el.classList.contains("|"); } });', "bro old"],
  ["className", 'main({ class: "old ninja" }, (el) => { el.className = "new big"; el.classList.contains("|"); });', "big new"],
  ["className, to add", 'main({ class: "old ninja" }, (el) => { el.classList.add("x"); el.className = "new big"; el.classList.add("|"); });', "-ninja -old -x"],
  ["the class attribute", 'main({ class: "old" }, (el) => { el.setAttribute("class", "new"); el.classList.contains("|"); });', "new"],
  ["no class attribute", 'main({ class: "old" }, (el) => { el.removeAttribute("class"); el.classList.add("|"); });', "-old"],
  ["a class that is off", 'div({ class: { card: true, open: false } }, (el) => { el.classList.add("|"); });', "-open"],
  ["a class that is off, to find", 'div({ class: { card: true, open: false } }, (el) => { el.classList.contains("|"); });', "card"],
  ["an array", 'div({ class: ["card", flag && "wide"] }, (el) => { el.classList.contains("|"); });', "card wide?"],
  ["on what a call returns", 'const el = div("x", { class: "card" }); el.classList.add("on"); el.classList.contains("|");', "card on"],
  ["in a function the component calls", 'const mark = (el: HTMLElement) => { el.classList.remove("|"); }; mark(div("x", { class: "card" })); mark(div("y", { class: "row" }));', "card? row?"],
  ["in a handler: how the page was left", 'div({ class: "card" }, (el) => { button("Go", () => { el.classList.contains("|"); }); el.classList.add("on"); });', "card on"],
  ["in a handler: what it did before", 'div({ class: "card" }, (el) => { button("Go", () => { el.classList.add("on"); el.classList.remove("card"); el.classList.contains("|"); }); });', "on"],
  ["in a handler: a second click", 'div({ class: "card" }, (el) => { button("Go", () => { el.classList.contains("|"); el.classList.add("on"); }); });', "card on?"],
  ["in a handler: what another one does", 'div({ class: "card" }, (el) => { button("On", () => { el.classList.add("on"); }); button("Off", () => { el.classList.remove("|"); }); });', "card on?"],
  ["in a handler: only in one branch", 'div({ class: "card" }, (el) => { button("On", () => { if (flag) { el.classList.add("on"); } el.classList.contains("|"); }); });', "card on?"],
  ["the element a handler is on", 'button("Go", { class: "tab", onclick: (e) => { e.currentTarget.classList.add("on"); e.currentTarget.classList.contains("|"); } });', "on tab"],
  ["in onMount", 'div({ class: "card" }, (el, onMount) => { onMount(() => { el.classList.contains("|"); }); el.classList.add("on"); });', "card on"],
  ["a class with a number isn't one to write", 'div({ class: `card item-${count}` }, (el) => { el.classList.contains("|"); });', "card"],
  ["classes the source doesn't know", "div({ class: anything }, (el) => { el.classList.add(\"on\"); el.classList.contains('|'); });", "on"],
  ["one of the classes nobody knows is taken away", "div({ class: anything }, (el) => { el.classList.add(\"on\"); el.classList.remove(anything); el.classList.contains('|'); });", "on?"],
  ["in a handler: className", 'div({ class: "card" }, (el) => { button("Go", () => { el.className = "new"; el.classList.contains("|"); }); });', "new"],
  ["in a handler: className set by another", 'div({ class: "card" }, (el) => { button("On", () => { el.className = "new"; }); button("Off", () => { el.classList.contains("|"); }); });', "card? new?"],
  ["className and nothing else before it", 'main({ class: "old" }, (el) => { el.className = "new"; el.classList.add("|"); });', "-old"],
  ["a signal's classes, which the types suggest", 'const on = $(Mut(false)); div({ class: { card: true, on } }, (el) => { el.classList.contains("|"); });', undefined],
  ["an element from elsewhere", 'stranger.classList.contains("|");', undefined],
  ["another function", 'stranger.setAttribute("|", "");', undefined],
  ["outside the text", 'main({ class: "old" }, (el) => { el.classList.|contains("old"); });', undefined],
];

const sourceOf = (code: string): string => `
import { $, Mut, button, div, main } from "fia";
declare const flag: boolean;
declare const count: number;
declare const anything: string;
declare const stranger: HTMLElement;
export function App() {
  ${code}
}
`;

let dir = "";
let api: API | undefined;
let project: TsProject;
let diagnostics: (file: string) => Promise<readonly { readonly text: string }[]>;
beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "fia-class-names-"));
  writeFileSync(join(dir, "tsconfig.json"), JSON.stringify({
    compilerOptions: {
      strict: true, target: "ES2024", module: "ESNext", moduleResolution: "bundler", lib: ["ES2024", "DOM"], types: [], noEmit: true,
      skipLibCheck: true, allowImportingTsExtensions: true, paths: { fia: [resolve(import.meta.dir, "../mod.ts")] },
    },
    include: ["*.ts"],
  }));
  CASES.forEach(([, code], i) => writeFileSync(join(dir, `case${i}.ts`), sourceOf(code.replace("|", ""))));
  api = new API({ cwd: dir });
  const opened = (await api.createSnapshot({ openProjects: ["tsconfig.json"] })).getProjects()[0]!;
  project = opened;
  diagnostics = (file) => opened.program.getSemanticDiagnostics(file);
});
afterAll(async () => {
  await api?.close();
  rmSync(dir, { recursive: true, force: true });
});

const cache = new CheckCache();
const suggested = (i: number): Promise<CheckClassNames | undefined> => {
  const before = sourceOf(CASES[i]![1]).split("|", 1)[0]!.split("\n");
  return classNamesAt({ project, SyntaxKind, cache, file: join(dir, `case${i}.ts`), line: before.length, column: before.at(-1)!.length + 1 });
};
const MARK = { yes: (n: string) => n, maybe: (n: string) => `${n}?`, no: (n: string) => `-${n}` } as const;

CASES.forEach(([what, code, names], i) => {
  test(`${what}: ${code}`, async () => {
    expect((await suggested(i))?.names.map((c) => MARK[c.has](c.name)).sort().join(" ")).toBe(names!);
  });
});

test("the samples are code people can write", async () => {
  const found = (await Promise.all(CASES.map((_, i) => diagnostics(join(dir, `case${i}.ts`))))).flat();
  // An empty class name, while it is being typed
  expect(found.map((d) => d.text).filter((t) => !t.startsWith("Argument of type '\"\"' is not assignable"))).toEqual([]);
});

test("the range is the text between the quotes; elsewhere there is nothing", async () => {
  const i = CASES.findIndex(([what]) => what === "text already typed");
  const found = (await suggested(i))!;
  const lines = sourceOf(CASES[i]![1].replace("|", "")).split("\n");
  expect(found.line).toBe(found.endLine);
  expect(lines[found.line - 1]!.slice(found.column - 1, found.endColumn - 1)).toBe("ol");
  expect(await classNamesAt({ project, SyntaxKind, file: join(dir, "case0.ts"), line: 9999, column: 1 })).toBeUndefined();
  expect(await classNamesAt({ project, SyntaxKind, file: join(dir, "other.ts"), line: 1, column: 1 })).toBeUndefined();
});
