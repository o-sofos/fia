/**
 * What an editor offers inside an element call, asked of TypeScript 7.1's real
 * language server: the props, events, roles and values that are valid for that
 * element with what is written so far, and nothing else. The types can reject
 * everything they should (`precise.types.test.ts`) and still offer it, since
 * suggestions come from a type parameter's constraint, so they are tested here.
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { startLanguageServer, type Json, type LanguageServer } from "./lsp-server";

const ROOT = resolve(import.meta.dir, "../..");
// Only ever an unsaved document: nothing is written there
const FILE = join(ROOT, "src/completions-probe.ts");
const IMPORT = `import { $, Mut, a, area, button, div, form, h1, head, html, iframe, img, input, link, meta, p, query, script, source, svgCircle, track } from "./core/mod"; import * as el from "./core/elements-entry";\n`;

let server: LanguageServer;
beforeAll(async () => {
  server = await startLanguageServer(join(ROOT, "node_modules/typescript-7-1/bin/tsc"), ROOT);
  server.open(FILE, IMPORT);
}, 30_000);
afterAll(async () => { await server.stop(); });

const field = (value: Json | undefined, name: string): Json | undefined =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? (value as { readonly [key: string]: Json })[name] : undefined;

/** What is offered at the `|` in a line of code. */
async function offered(code: string): Promise<Set<string>> {
  const at = code.indexOf("|");
  server.change(FILE, `${IMPORT}${code.replace("|", "")}\n`);
  const result = await server.request("textDocument/completion", { textDocument: { uri: pathToFileURL(FILE).href }, position: { line: 1, character: at } });
  const items = Array.isArray(result) ? result : field(result, "items");
  if (!Array.isArray(items)) return new Set();
  return new Set((items as readonly Json[]).map((item) => String(field(item, "label")).replace(/\?$/, "").replaceAll('"', "")));
}
const sorted = (names: Iterable<string>): string[] => [...names].sort();

/** At `code`, everything in `has` is offered and nothing in `not`. */
function offers(code: string, { has = [], not = [] }: { has?: readonly string[]; not?: readonly string[] }): void {
  test(code, async () => {
    const names = await offered(code);
    expect(names.size).toBeGreaterThan(0);
    expect(has.filter((name) => !names.has(name))).toEqual([]);
    expect(not.filter((name) => names.has(name))).toEqual([]);
  }, 20_000);
}
/** At `code`, exactly these are offered. */
function offersOnly(code: string, names: readonly string[]): void {
  test(code, async () => { expect(sorted(await offered(code))).toEqual(sorted(names)); }, 20_000);
}

describe("props", () => {
  test("html({|}) offers no ARIA and no role", async () => {
    const names = await offered("html({|})");
    expect([...names].filter((name) => /^aria|^role$/.test(name))).toEqual([]);
    expect(names.has("lang")).toBe(true);
  }, 20_000);
  offers("html({|})", { has: ["class", "dir", "onkeydown"], not: ["draggable", "tabIndex", "contentEditable", "textContent", "hidden", "nonce", "onload"] });
  offers("head({|})", { not: ["onclick", "style", "tabIndex", "ariaLabel"] });
  offers("div({|})", { has: ["role", "style", "onclick", "textContent"], not: ["href", "value", "ariaLabel", "ariaChecked", "aria-level", "onload", "nonce"] });
  offers("h1({|})", { has: ["ariaLevel", "ariaLabel", "textContent"], not: ["ariaChecked", "href"] });
  offers("img({|})", { has: ["src", "alt", "onload"], not: ["textContent", "href", "contentEditable"] });
  offers("iframe({|})", { has: ["title", "onload"], not: ["onerror", "textContent"] });
  test("every element function offers its props, and only props", async () => {
    const wrong: string[] = [];
    const source = readFileSync(join(ROOT, "src/core/elements/elements.ts"), "utf8");
    const elements = [...source.matchAll(/^export const (\w+)[^=]* = \/\*#__PURE__\*\/ create/gm)].map((m) => m[1]!);
    expect(elements.length).toBeGreaterThan(100);
    for (const name of elements) {
      const names = await offered(`el.${name}({|})`);
      if (!names.has("id") || !names.has("class") || names.has("charAt") || names.has("peek")) wrong.push(`${name}: ${[...names].slice(0, 5).join(", ")}`);
    }
    expect(wrong).toEqual([]);
  }, 60_000);
  offers("svgCircle({|})", { has: ["cx", "r"], not: ["href", "value"] });
});

describe("what is written decides what comes next", () => {
  offers("input({|})", { has: ["type", "placeholder", "maxLength", "ariaPlaceholder"], not: ["checked", "accept", "min", "src", "ariaChecked"] });
  offers('input({ type: "checkbox", | })', { has: ["checked", "indeterminate"], not: ["maxLength", "placeholder", "accept", "min", "ariaChecked"] });
  offers('input({ type: "number", | })', { has: ["min", "max", "step"], not: ["maxLength", "checked"] });
  offers('input({ type: "hidden", | })', { has: ["name", "value"], not: ["ariaLabel", "required", "placeholder"] });
  offers('button({ type: "button", | })', { has: ["popoverTarget"], not: ["formAction", "formMethod"] });
  offers('button({ type: "submit", | })', { has: ["formAction", "formMethod"] });
  offers('link({ rel: "preload", as: "image", | })', { has: ["href", "imageSrcset"], not: ["sizes"] });
  offers('meta({ name: "description", | })', { has: ["content"] });
  offers('link({ rel: "icon", | })', { has: ["href", "sizes"], not: ["integrity"] });
  offers('source({ src: "/a.mp4", | })', { has: ["type"], not: ["width", "sizes"] });
  offers('div({ role: "tab", | })', { has: ["ariaSelected", "aria-controls"], not: ["ariaChecked", "ariaLevel"] });
  offers('div({ role: "slider", | })', { has: ["ariaValueNow", "ariaLabel"], not: ["ariaSelected"] });
  offers("area({|})", { has: ["shape", "coords"] });
  offers('area({ shape: "default", | })', { not: ["coords"] });
});

describe("values", () => {
  offersOnly('button({ type: "|" })', ["button", "reset", "submit"]);
  offersOnly('form({ method: "|" })', ["dialog", "get", "post"]);
  offersOnly('h1({ role: "|" })', ["heading", "none", "presentation", "tab"]);
  offersOnly('input({ type: "checkbox", role: "|" })', ["button", "checkbox", "menuitemcheckbox", "option", "switch"]);
  offers('a({ href: "/", role: "|" })', { has: ["button", "link", "tab"], not: ["note", "heading", "main"] });
  offers('a({ role: "|" })', { has: ["note", "link"], not: ["widget"] });
  offers('div({ role: "|" })', { has: ["note", "tab", "region"], not: ["widget", "landmark", "text"] });
  offers('link({ rel: "|" })', { has: ["stylesheet", "icon", "preload"], not: ["noopener", "nofollow"] });
  // Values of props only one variant has
  offers('link({ rel: "stylesheet", href: "/a.css", media: "|" })', { has: ["print", "(prefers-color-scheme: dark)"] });
  offersOnly('link({ rel: "preload", as: "font", crossOrigin: "|" })', ["", "anonymous"]);
  offers('link({ rel: "preload", as: "|" })', { has: ["font", "image", "style"], not: ["video", "script2"] });
  offers('input({ type: "email", autocomplete: "|" })', { has: ["email", "username"] });
  offersOnly('button({ type: "submit", formMethod: "|" })', ["dialog", "get", "post"]);
  offersOnly('button({ popoverTargetAction: "|" })', ["hide", "show", "toggle"]);
  offersOnly('track({ kind: "|" })', ["captions", "chapters", "descriptions", "metadata", "subtitles"]);
  offers('input({ type: "|" })', { has: ["email", "datetime-local"], not: ["submitt", "select"] });
  offers('meta({ name: "|" })', { has: ["description", "viewport"] });
  offers('script({ type: "|" })', { has: ["module", "importmap"] });
  offers('script({ src: "/a.js", | })', { has: ["defer", "async"], not: ["textContent"] });
  offers('script({ type: "importmap", | })', { not: ["defer", "async"] });
  offers('p({ dir: "|" })', { has: ["ltr", "rtl", "auto"] });
});

describe("what an element was created with", () => {
  // Which classes it has by then only the extension knows (extension.test.ts), so TypeScript must add none of its own
  offersOnly('div({ class: "card big" }, (el) => { el.classList.contains("|"); })', []);
  offersOnly('div({ class: { card: true, open: false } }, (el) => { el.classList.add("|"); })', []);
  offersOnly('div({ class: ["card", "open"] }).classList.toggle("|")', []);
  offersOnly('div({ class: { card: true, open: $(Mut(false)) } }).classList.contains("|")', ["card", "open"]);
  offersOnly('el.main({ id: "a", class: "card", tabIndex: -1, ariaLabel: "x", "data-row": 5 }).getAttribute("|")', ["aria-label", "class", "data-row", "id", "tabindex"]);
  offersOnly('svgCircle({ id: "dot", class: "dot big", strokeWidth: 2 }).getAttribute("|")', ["class", "id", "stroke-width"]);
  offers("div({ \"data-row-id\": 5 }).dataset.|", { has: ["rowId"] });
  offers('query("|")', { has: ["button", "dialog", "li"], not: ["buton"] });
});
