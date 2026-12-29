/**
 * Property test: W253 is reported exactly for the buttons that don't say
 * whether they are on. Random components put a button and a panel together in
 * the ways people write them, with the state told right, wrong, always the same
 * or not at all. Each is rendered and clicked: what its `aria-expanded` and its
 * text say then, against whether the panel is there, is the right answer.
 */

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import * as fia from "../mod";
import { checkProperty, render, fire, type Rng } from "../../testing/mod";
import { check } from "./analyzer";

const IMPORTS = "$, Mut, Match, Show, button, div, p, span";

interface Component { readonly name: string; readonly source: string }

/** A random button that shows and hides a panel. */
function generate(r: Rng): Component {
  const store = r.bool(0.25);
  const literal = r.bool();
  const read = store ? "state.open" : r.pick(["open.value", "open()"]);
  const on = store ? "() => state.open" : r.pick(["open", `() => ${read}`]);
  const computed = `$(() => ${read})`;
  const write = (value: string): string => (store ? `state.open = ${value};` : r.pick([`open.value = ${value};`, `open(${value});`]));
  const click = r.pick([
    () => write(`!${read}`),
    () => `if (${read}) { ${write("false")} } else { ${write("true")} }`,
    () => write(`${read} ? false : true`),
  ])();
  const handler = r.bool() ? "toggle" : `() => { ${click} }`;
  // Whether the panel is there while the state is on, or while it is off
  const panel = r.pick([
    `Show(${on}, () => { p("Panel", { class: "panel" }); });`,
    `Show(() => !${read}, () => { p("Panel", { class: "panel" }); });`,
    `div({ class: "panel", hidden: $(() => !${read}) }, () => { p("Panel"); });`,
    `div({ class: "panel", hidden: ${computed} }, () => { p("Panel"); });`,
    `div({ class: "panel", style: { display: $(() => (${read} ? "block" : "none")) } }, () => { p("Panel"); });`,
    `Match(() => (${read} ? "yes" : "no"), { yes: () => { p("Panel", { class: "panel" }); }, no: () => {} });`,
  ]);
  const told = r.pick(["", "", `ariaExpanded: ${computed}, `, `ariaExpanded: ${computed}, `, `ariaExpanded: $(() => !${read}), `, `ariaExpanded: $(() => (${read} ? "true" : "false")), `, `ariaExpanded: ${r.pick(['"false"', "true", "false"])}, `, ...(store ? [] : ["ariaExpanded: open, "])]);
  const text = told !== "" || r.bool(0.7) ? '() => { span("Menu"); }' : r.pick([
    `() => { span($(() => (${read} ? "Hide" : "Show"))); }`,
    `() => { Show(${on}, { then: () => { span("Hide"); }, else: () => { span("Show"); } }); }`,
  ]);
  const parts = [`button({ ${told}onclick: ${handler} }, ${text});`, panel];
  return {
    name: `Toggle${r.seed}`,
    source: [
      `export function Toggle${r.seed}() {`,
      store ? `const state = $({ open: ${literal} }, "open");` : `const open = $(Mut(${literal}));`,
      handler === "toggle" ? `const toggle = () => { ${click} };` : "",
      `return div(() => { ${(r.bool(0.8) ? parts : parts.toReversed()).join(" ")} });`,
      "}",
    ].filter((l) => l !== "").join("\n"),
  };
}

const RUNS = 150;
const NAME = "property: W253 is reported for the buttons that don't tell their state, and no others";

describe("states (property)", () => {
  let dir = "";
  const reported = new Map<string, string>();

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), "fia-states-"));
    checkProperty(NAME, { runs: RUNS, generate, check: (c) => { writeFileSync(join(dir, `${c.name}.ts`), `import { ${IMPORTS} } from "${resolve(import.meta.dir, "../mod.ts")}";\n${c.source}\n`); } });
    writeFileSync(join(dir, "tsconfig.json"), JSON.stringify({
      compilerOptions: { strict: true, target: "ES2024", module: "ESNext", moduleResolution: "bundler", lib: ["ES2024", "DOM"], types: [], noEmit: true, skipLibCheck: true, allowImportingTsExtensions: true },
      include: ["Toggle*.ts"],
    }));
    const api = new API({ cwd: dir });
    try {
      for (const { file, code, message } of await check({ api, SyntaxKind, project: "tsconfig.json", include: (f) => f.startsWith(`${dir}/`) })) {
        if (code === "W253") reported.set(/[^/]+(?=\.ts$)/.exec(file)![0], message);
      }
    } finally {
      await api.close();
    }
  }, 120_000);
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  test(NAME, () => {
    let runs = 0;
    let wrong = 0;
    checkProperty(NAME, {
      runs: RUNS,
      generate,
      show: (c) => `${c.source}\n\nfia-analyzer: ${reported.get(c.name) ?? "nothing"}`,
      check: (c) => {
        const js = new Bun.Transpiler({ loader: "ts" }).transformSync(c.source.replace("export ", ""));
        const App = new Function("fia", `const { ${IMPORTS} } = fia;\n${js}\nreturn ${c.name};`)(fia) as () => void;
        const view = render(App);
        const look = (): { shown: boolean; says: string | null; text: string } => {
          const panel = view.query<HTMLElement>(".panel");
          return { shown: panel !== null && !panel.hidden && panel.style.display !== "none", says: view.get("button").getAttribute("aria-expanded"), text: view.get("button").textContent ?? "" };
        };
        const before = look();
        fire.click(view.get("button"));
        const after = look();
        fire.click(view.get("button"));
        expect({ again: look() }).toEqual({ again: before });
        view.dispose();
        expect(after.shown).toBe(!before.shown);
        const tells = before.text !== after.text || [before, after].every((l) => l.says === String(l.shown));
        runs++;
        if (!tells) wrong++;
        expect(reported.has(c.name), `before: ${JSON.stringify(before)}, after: ${JSON.stringify(after)}`).toBe(!tells);
      },
    });
    if (runs >= RUNS) {
      expect(wrong).toBeGreaterThan(RUNS / 5);
      expect(runs - wrong).toBeGreaterThan(RUNS / 5);
    }
  }, 120_000);
});
