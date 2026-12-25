import { describe, expect, test } from "bun:test";
import { resolve } from "node:path";
import type { CheckProblem } from "../../src/core/analyzer/analyzer";
import { exampleFor, exampleIn, fixedCode, toMarkdown } from "../src/examples";

/** Every code fia-analyzer can report, from its type. */
const source = await Bun.file(resolve(import.meta.dir, "../../src/core/analyzer/analyzer.ts")).text();
const CODES = [...(/readonly code: ("W101"[^;]*);/.exec(source)?.[1] ?? "").matchAll(/"([WP]\d{3})"/g)].map((m) => m[1] as CheckProblem["code"]);

const w205: CheckProblem = {
  code: "W205", file: "/app/main.ts", line: 3, column: 3, endLine: 3, endColumn: 8, message: "[Fia W205] input() has no label.",
  fixes: [{ title: "Add ariaLabel", applicability: "needs-input", edits: [{ line: 4, column: 18, endLine: 4, endColumn: 18, text: ', ariaLabel: "Email"' }] }],
};

describe("the code a problem's hover shows to copy", () => {
  test("every code has an example, with no mistake in it", () => {
    expect(CODES.length).toBeGreaterThan(60);
    for (const code of CODES) {
      const example = exampleFor(code);
      expect(example, `${code} needs a sample of correct code in src/docs/content/errors.md`).toBeDefined();
      expect(example!.code, code).not.toMatch(/❌|✅|@hide|from "fia/);
      expect(example!.code.split("\n").length, `${code}'s example is too long for a hover`).toBeLessThanOrEqual(14);
    }
  });
  test("a sample with no mistake is preferred; else the statements that hold one are left out", () => {
    const wrong = "```ts\nconst n = 1;\ndiv(() => {\n  p(n); // ❌ W1: no\n});\np(\"it's {\"); // ✅ yes\n```\n";
    expect(exampleIn(`\n### W1\n\n${wrong}`, "W1")?.code).toBe('const n = 1;\np("it\'s {"); // yes');
    expect(exampleIn(`\n### W1\n\n${wrong}\n\`\`\`ts\nok();\n\`\`\`\n\n### W2\n`, "W1")?.code).toBe("ok();");
    expect(exampleIn("\n### W1\n\nText.\n\n### W2\n\n```ts\nother();\n```\n", "W1")).toBeUndefined();
  });
  test("the fixed code is the lines the first fix changes, without their indent", () => {
    const text = 'div(() => {\n  p("x");\n    input({\n    type: "email"\n  });\n});\n';
    expect(fixedCode(w205, text)).toEqual({ title: "Your code, fixed: Add ariaLabel", language: "ts", code: 'type: "email", ariaLabel: "Email"' });
    expect(fixedCode(w205, text.replaceAll("\n", "\r\n"))?.code).toBe('type: "email", ariaLabel: "Email"');
    expect(fixedCode({ ...w205, fixes: [] }, text)).toBeUndefined();
    // An import the fix adds isn't shown: it is at the top of the file
    const [fix] = w205.fixes!;
    const imports = (text: string): CheckProblem => ({ ...w205, fixes: [{ ...fix!, edits: [{ line: 1, column: 1, endLine: 1, endColumn: 1, text }, ...fix!.edits] }] });
    expect(fixedCode(imports(", label"), text)?.code).toBe('type: "email", ariaLabel: "Email"');
    expect(fixedCode(imports('import { label } from "fia";\n'), text)?.code).toBe('type: "email", ariaLabel: "Email"');
    // One that only takes code away has nothing to show
    expect(fixedCode({ ...w205, fixes: [{ ...fix!, edits: [{ line: 4, column: 1, endLine: 5, endColumn: 1, text: "" }] }] }, text)).toBeUndefined();
  });
  test("a copy link carries any text whole, and code can't end its own block", () => {
    const code = "p(`100% (\"it's\") %20`); // ``` [x](y)";
    const markdown = toMarkdown([{ title: "Your code, fixed: Add role: \"img\" and *x*", language: "ts", code }]);
    const link = /\]\(command:fia\.copy\?([^\s()]+) "/.exec(markdown)?.[1] ?? "";
    // VS Code decodes once when it parses the link, and again when it runs it
    expect(JSON.parse(decodeURIComponent(link))).toEqual([code]);
    expect(JSON.parse(decodeURIComponent(decodeURIComponent(link)))).toEqual([code]);
    expect(markdown).toContain(`\n\`\`\`\`ts\n${code}\n\`\`\`\``);
    expect(markdown).toContain("\\*x\\*");
  });
});
