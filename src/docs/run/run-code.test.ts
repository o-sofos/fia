/** What the landing page's examples show must run as it is shown, and what visitors write must fail with a line. */

import { describe, expect, test } from "bun:test";
import { readFileSync, readdirSync } from "fs";
import { join } from "path";
import { expectAccessible, render } from "../../testing/mod";
import { demos } from "../demos";
import { exampleSource } from "../lib/example-source";
import { isFromFrame, isToFrame } from "../lib/run-messages";
import { RunPage } from "./page";
import { runCode } from "./run-code";

const DEMOS = join(import.meta.dir, "../demos");
const EXAMPLES = readdirSync(DEMOS)
  .filter((file) => /^(count|home-.+)\.ts$/.test(file))
  .map((file) => file.slice(0, -3));

const run = (code: string) => {
  const target = document.createElement("main");
  document.body.append(target);
  return { problem: runCode(code, "live", target), html: () => target.innerHTML, text: () => target.textContent };
};

describe("the landing page's examples", () => {
  test("there are ten", () => expect(EXAMPLES).toHaveLength(10));

  test.each(EXAMPLES)("%s: the code shown renders what the demo does", async (name) => {
    // The one that loads something, from an address relative to the page
    const real = globalThis.fetch;
    const address = location.href;
    location.href = "http://localhost/";
    globalThis.fetch = Object.assign(() => Promise.resolve(Response.json({ name: "Ada" })), real);
    try {
      const demo = demos[name];
      if (!demo) throw new Error(`${name} isn't in demos/index.ts`);
      const { code, cls } = exampleSource(readFileSync(join(DEMOS, `${name}.ts`), "utf8"));
      const target = document.createElement("main");
      document.body.append(target);
      const built = render(demo);
      expect(runCode(code, cls, target)).toBeNull();
      await new Promise((resolve) => setTimeout(resolve, 5));
      expect(target.innerHTML).toBe(built.html());
      expect(target.textContent).not.toContain("didn't work");
      built.dispose();
    } finally {
      globalThis.fetch = real;
      location.href = address;
    }
  });
});

describe("code a visitor writes", () => {
  test("types are taken out", () => {
    const { problem, text } = run('type A = { n: number };\nconst a = { n: 1 } satisfies A;\np(String(a.n as number));');
    expect(problem).toBeNull();
    expect(text()).toBe("1");
  });

  test("may import Fia, under either name, and nothing else", () => {
    expect(run('import { $, p } from "fia";\np($(1));').text()).toBe("1");
    expect(run('import { p as say } from "@fia/core";\nsay("hi");').text()).toBe("hi");
    expect(run('import x from "react";\np(x);').problem).toEqual({ message: 'Only "fia" can be imported here, not "react".', line: 1 });
  });

  test("may use the name of one of Fia's functions", () => {
    expect(run('const label = "a";\nfunction a() { return label; }\np(a());').text()).toBe("a");
  });

  test("a syntax error has its line, once", () => {
    expect(run("p(1);\np(;").problem).toEqual({ message: "Unexpected token", line: 2 });
  });

  test("so does an error while it runs", () => {
    const { problem } = run('p("a");\n\nnope();');
    expect(problem?.line).toBe(3);
    expect(problem?.message).toContain("nope");
  });

  test("Fia's own errors keep their code", () => {
    const { problem } = run("const n = $(1);\n(n as { value: number }).value = 2;");
    expect(problem?.line).toBe(2);
    expect(problem?.message).toContain("[Fia E001]");
  });
});

test("messages of any other shape are refused", () => {
  expect(isFromFrame({ kind: "ran", problem: { message: "x", line: null } })).toBe(true);
  for (const message of [null, "ready", {}, { kind: "ran" }, { kind: "ran", problem: { message: 1, line: 1 } }]) expect(isFromFrame(message)).toBe(false);
  expect(isToFrame({ kind: "run", code: "", cls: "", theme: "dark" })).toBe(true);
  for (const message of [{ kind: "run", theme: "dark" }, { kind: "theme", theme: "red" }]) expect(isToFrame(message)).toBe(false);
});

test("the frame's page is accessible", () => {
  RunPage();
  runCode('p("hi");', "live", document.getElementById("app") ?? document.body);
  expectAccessible(document);
});
