import { describe, expect, test } from "bun:test";
import type { CheckProblem } from "../../src/core/analyzer/analyzer";
import { DEFAULT_SEVERITIES, readSeverity, safeEdits, toActions, inParagraphs, toDiagnosticData } from "../src/diagnostics";

const w104: CheckProblem = {
  code: "W104",
  file: "/app/src/App.ts",
  line: 7,
  column: 7,
  endLine: 7,
  endColumn: 18,
  message: "[Fia W104] count.value is read once while rendering, so p() shows its first value and never updates. Pass the signal itself (count). See https://o-sofos.github.io/fia/#/errors#w104",
};
const p302: CheckProblem = { ...w104, code: "P302", message: "[Fia P302] rows.list is read on every iteration.\nRead it once. See https://o-sofos.github.io/fia/#/errors#p302" };

describe("a fia-analyzer problem as an editor diagnostic", () => {
  test("the range is 0-based and covers the code the problem is about", () => {
    const data = toDiagnosticData(w104);
    expect(data.start).toEqual({ line: 6, character: 6 });
    expect(data.end).toEqual({ line: 6, character: 17 });
  });
  test("the message drops the [Fia W104] prefix and the link: the editor shows the code, and the code is the link", () => {
    const data = toDiagnosticData(w104);
    expect(data.message).toBe("count.value is read once while rendering, so p() shows its first value and never updates.\n\nPass the signal itself (count).");
    expect(data.code).toBe("W104");
    expect(data.href).toBe("https://o-sofos.github.io/fia/#/errors#w104");
    expect(toDiagnosticData(p302).message).toBe("rows.list is read on every iteration.\nRead it once.");
  });
  test("what is wrong is a paragraph of its own; a full stop in code or a name doesn't end it", () => {
    expect(inParagraphs('img() has alt: "Dr. Who", a name. Say what it shows. Or hide it.')).toBe('img() has alt: "Dr. Who", a name.\n\nSay what it shows. Or hide it.');
    expect(inParagraphs("Wrap it (as in label(). Then go on) now. Done.")).toBe("Wrap it (as in label(). Then go on) now.\n\nDone.");
    expect(inParagraphs("The page has no title. (WCAG 2.4.2)")).toBe("The page has no title. (WCAG 2.4.2)");
  });
  test("a message in another shape is shown whole, and still links to its code's entry", () => {
    const data = toDiagnosticData({ ...w104, message: "something else" });
    expect(data.message).toBe("something else");
    expect(data.href).toBe("https://o-sofos.github.io/fia/#/errors#w104");
  });
  test("mistakes and slow spots take the severities chosen for each", () => {
    expect(toDiagnosticData(w104).severity).toBe("warning");
    expect(toDiagnosticData(p302).severity).toBe("information");
    const strict = { accessibility: "hint", mistakes: "error", performance: "warning", review: "hint" } as const;
    expect(toDiagnosticData(w104, strict).severity).toBe("error");
    expect(toDiagnosticData(p302, strict).severity).toBe("warning");
    // Accessibility is an error by default, and so is a comment that allows it wrongly
    expect(toDiagnosticData({ ...w104, code: "W203" }).severity).toBe("error");
    expect(toDiagnosticData({ ...w104, code: "W122" }).severity).toBe("error");
    expect(toDiagnosticData({ ...w104, code: "W276", review: true }).severity).toBe("information");
    expect(toDiagnosticData({ ...w104, code: "W276", review: true }, { ...DEFAULT_SEVERITIES, review: "hint" }).severity).toBe("hint");
    expect(toDiagnosticData({ ...w104, code: "W203" }, strict).severity).toBe("hint");
  });
  test("a setting that isn't a severity falls back to the default", () => {
    expect(readSeverity("hint", "warning")).toBe("hint");
    expect(readSeverity("loud", DEFAULT_SEVERITIES.mistakes)).toBe("warning");
    expect(readSeverity(undefined, "information")).toBe("information");
  });
  test("the other code a problem is about comes along, 0-based", () => {
    const related = [{ file: "/app/src/Form.ts", line: 2, column: 3, endLine: 2, endColumn: 7, message: "<form> is rendered here" }];
    expect(toDiagnosticData({ ...w104, related }).related).toEqual([{ file: "/app/src/Form.ts", start: { line: 1, character: 2 }, end: { line: 1, character: 6 }, message: "<form> is rendered here" }]);
    expect(toDiagnosticData(w104).related).toEqual([]);
  });
});

describe("a problem's quick fixes", () => {
  const at = { line: 7, column: 7, endLine: 7, endColumn: 18 };
  const safe: CheckProblem = { ...w104, fixes: [{ title: "Pass the signal itself: count", applicability: "safe", edits: [{ ...at, text: "count" }] }] };
  const start = { line: 6, character: 6 };
  const end = { line: 6, character: 17 };
  test("a safe one is preferred, and is plain text", () => {
    expect(toActions(safe, "    p(count.value);")).toEqual([{ title: "Pass the signal itself: count", preferred: true, edits: [{ start, end, text: "count", snippet: undefined }] }]);
    expect(toActions(w104, "")).toEqual([]);
  });
  test("one that needs words selects them, as a snippet; an accessibility rule can also be allowed, with a reason", () => {
    const text = 'ariaLabel: "Costs $1 {a}"';
    const actions = toActions({ ...w104, code: "W203", fixes: [{ title: "Add ariaLabel", applicability: "needs-input", edits: [{ ...at, text, placeholder: "Costs $1 {a}" }] }] }, "    button();");
    expect(actions.map((a) => [a.title, a.preferred])).toEqual([["Add ariaLabel", false], ["Allow W203 here, with a reason", false]]);
    expect(actions[0]!.edits[0]!.snippet).toBe('ariaLabel: "${1:Costs \\$1 {a\\}}"');
    expect(actions[1]!.edits).toEqual([{ start: { line: 6, character: 0 }, end: { line: 6, character: 0 }, text: "    // @fia-allow W203: why this is accessible anyway\n", snippet: "    // @fia-allow W203: ${1:why this is accessible anyway}\n" }]);
  });
  test("fixing everything takes each problem's safe fix, and one of two that overlap", () => {
    const other: CheckProblem = { ...safe, fixes: [{ title: "x", applicability: "safe", edits: [{ line: 2, column: 1, endLine: 2, endColumn: 1, text: "a" }] }] };
    const input: CheckProblem = { ...safe, fixes: [{ title: "x", applicability: "needs-input", edits: [{ line: 1, column: 1, endLine: 1, endColumn: 1, text: "b" }] }] };
    // Whole or not at all: imports share a place, and the second to declare a name waits
    const at = (line: number, text: string) => ({ line, column: 1, endLine: line, endColumn: 1, text });
    const named = (line: number, name: string, uses: string): CheckProblem => ({ ...w104, fixes: [{ title: "", applicability: "safe", edits: [at(1, `, ${uses}`), at(line, `const ${name} = 1;\n`)] }] });
    expect(safeEdits([named(5, "a", "$"), named(7, "a", "$e"), named(9, "b", "batch"), named(11, "c", "$")]).map((e) => e.text)).toEqual([", $", ", batch", "const a = 1;\n", "const b = 1;\n", "const c = 1;\n"]);
    expect(safeEdits([safe, other, input, safe, w104])).toEqual([
      { start: { line: 1, character: 0 }, end: { line: 1, character: 0 }, text: "a" },
      { start, end, text: "count" },
    ]);
  });
});
