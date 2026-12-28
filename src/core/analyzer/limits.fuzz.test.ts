/**
 * Property test: W259 is reported exactly for the fields Tab doesn't leave,
 * and W261 for the texts that keep changing by themselves with nothing to stop
 * them. Random components write a key handler and a timer in the ways people
 * do. Each is rendered: its keys are pressed, its timer runs, and its button is
 * clicked, which gives the right answer.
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

const IMPORTS = "$, $e, Mut, onCleanup, button, div, p, textarea";

interface Component { readonly name: string; readonly source: string }

/** A random field with a key handler, and a random text with a timer. */
function generate(r: Rng): Component {
  const name = `Limits${r.seed}`;
  const stop = "e.preventDefault(); text.value += \"  \";";
  const isTab = r.pick(['e.key === "Tab"', 'e.code === "Tab"', '["Tab", "Enter"].includes(e.key)']);
  // A signal that decides comes with the key that changes it: without one, the rule leaves it open
  const [guard, escape] = r.pick([["", ""], ["", ""], ["", ""], [" && !e.shiftKey", ""], [" && indents.value", 'if (e.key === "Escape") { indents.value = false; }']]) as [string, string];
  const keys = r.pick([
    () => `${escape} if (${isTab}${guard}) { ${stop} }`,
    () => `${escape} if (!(${isTab}${guard})) return; ${stop}`,
    () => `switch (e.key) { case "Tab": ${stop} break; case "Enter": text.value = ""; break; }`,
    () => `if (e.key === "Enter") { ${stop} }`,
    () => 'if (e.key === "Tab") { e.preventDefault(); next.focus(); }',
    () => 'if (e.key === "Tab") { text.value += "."; }',
  ])();
  const change = r.pick(["at.value = (at.value + 1) % 3;", "at.value++;", "at.value += 1;", "at(at.value + 1);", "at.value = at.value + 1;"]);
  const [run, stops] = r.pick([
    [change, false], [change, false], [`if (!paused.value) { ${change} }`, true], [`if (paused.value) return; ${change}`, true], [`${change}`, "clear"],
  ] as const);
  const ms = r.pick([2000, 5000, 8000]);
  const timer = r.pick([`const timer = setInterval(() => { ${run} }, ${ms});`, `const step = () => { ${run} }; const timer = setInterval(step, ${ms / 1000} * 1000);`]);
  const click = stops === "clear" ? "clearInterval(timer);" : stops ? "paused.value = true;" : r.pick(["text.value = \"\";", "at.value = 0;"]);
  const shows = r.bool(0.8) ? '$(() => `Slide ${at.value}`)' : '"Slides"';
  return {
    name,
    source: [
      `export function ${name}() {`,
      'const text = $(Mut("")); const indents = $(Mut(true)); const paused = $(Mut(false)); const at = $(Mut(0));',
      timer,
      "onCleanup(() => clearInterval(timer));",
      `return div(() => {`,
      'const next = button("Stop", { class: "stop", onclick: () => { ' + click + " } });",
      `textarea({ ariaLabel: "Code", onkeydown: (e) => { ${keys} } });`,
      `p(${shows}, { class: "slide" });`,
      "}); }",
    ].join("\n"),
  };
}

const RUNS = 150;
const NAME = "property: W259 and W261 are reported for what people can't leave or stop, and nothing else";

describe("limits (property)", () => {
  let dir = "";
  const reported = new Map<string, Set<string>>();

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), "fia-limits-"));
    checkProperty(NAME, { runs: RUNS, generate, check: (c) => { writeFileSync(join(dir, `${c.name}.ts`), `import { ${IMPORTS} } from "${resolve(import.meta.dir, "../mod.ts")}";\n${c.source}\n`); } });
    writeFileSync(join(dir, "tsconfig.json"), JSON.stringify({
      compilerOptions: { strict: true, target: "ES2024", module: "ESNext", moduleResolution: "bundler", lib: ["ES2024", "DOM"], types: [], noEmit: true, skipLibCheck: true, allowImportingTsExtensions: true },
      include: ["Limits*.ts"],
    }));
    const api = new API({ cwd: dir });
    try {
      for (const { file, code } of await check({ api, SyntaxKind, project: "tsconfig.json", include: (f) => f.startsWith(`${dir}/`) })) {
        const name = /[^/]+(?=\.ts$)/.exec(file)![0];
        reported.set(name, (reported.get(name) ?? new Set()).add(code));
      }
    } finally {
      await api.close();
    }
  }, 120_000);
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  test(NAME, () => {
    const seen = { trapped: 0, moving: 0, runs: 0 };
    checkProperty(NAME, {
      runs: RUNS,
      generate,
      show: (c) => `${c.source}\n\nfia-analyzer: ${[...(reported.get(c.name) ?? [])].join(" ") || "nothing"}`,
      check: (c) => {
        const js = new Bun.Transpiler({ loader: "ts" }).transformSync(c.source.replace("export ", ""));
        // Timers that run when the test says so
        const running = new Map<number, () => void>();
        const start = (fn: () => void): number => { running.set(running.size + 1, fn); return running.size; };
        const App = new Function("fia", "setInterval", "clearInterval", `const { ${IMPORTS} } = fia;\n${js}\nreturn ${c.name};`)(fia, start, (id: number) => running.delete(id)) as () => void;
        const view = render(App);
        const slide = (): string => view.get(".slide").textContent ?? "";
        /** Whether the text changes when the timer runs twice. */
        const moves = (): boolean => { const before = slide(); let moved = false; for (let i = 0; i < 2; i++) { for (const fn of [...running.values()]) fn(); moved ||= slide() !== before; } return moved; };
        const alone = moves();
        fire.click(view.get(".stop"));
        const moving = alone && moves();

        const field = view.get<HTMLTextAreaElement>("textarea");
        /** Whether a key press leaves focus where it is, when it should move. */
        const held = (init: KeyboardEventInit): boolean => {
          field.focus();
          const event = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init });
          field.dispatchEvent(event);
          return event.defaultPrevented && document.activeElement === field;
        };
        const tab = { key: "Tab", code: "Tab" };
        const stuck = (): boolean => held(tab) && held({ ...tab, shiftKey: true });
        let trapped = stuck();
        if (trapped) { held({ key: "Escape", code: "Escape" }); trapped = stuck(); }
        view.dispose();

        seen.runs++;
        if (trapped) seen.trapped++;
        if (moving) seen.moving++;
        const codes = reported.get(c.name) ?? new Set<string>();
        expect({ W259: codes.has("W259"), W261: codes.has("W261") }).toEqual({ W259: trapped, W261: moving });
      },
    });
    if (seen.runs >= RUNS) {
      for (const n of [seen.trapped, seen.moving]) {
        expect(n).toBeGreaterThan(RUNS / 8);
        expect(seen.runs - n).toBeGreaterThan(RUNS / 8);
      }
    }
  }, 120_000);
});
