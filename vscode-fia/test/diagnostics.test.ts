import { describe, expect, test } from "bun:test";
import type { CheckProblem } from "../../src/core/check/check";
import { DEFAULT_SEVERITIES, readSeverity, toDiagnosticData } from "../src/diagnostics";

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

describe("a fia/check problem as an editor diagnostic", () => {
  test("the range is 0-based and covers the code the problem is about", () => {
    const data = toDiagnosticData(w104);
    expect(data.start).toEqual({ line: 6, character: 6 });
    expect(data.end).toEqual({ line: 6, character: 17 });
  });
  test("the message drops the [Fia W104] prefix and the link: the editor shows the code, and the code is the link", () => {
    const data = toDiagnosticData(w104);
    expect(data.message).toBe("count.value is read once while rendering, so p() shows its first value and never updates. Pass the signal itself (count).");
    expect(data.code).toBe("W104");
    expect(data.href).toBe("https://o-sofos.github.io/fia/#/errors#w104");
    expect(toDiagnosticData(p302).message).toBe("rows.list is read on every iteration.\nRead it once.");
  });
  test("a message in another shape is shown whole, and still links to its code's entry", () => {
    const data = toDiagnosticData({ ...w104, message: "something else" });
    expect(data.message).toBe("something else");
    expect(data.href).toBe("https://o-sofos.github.io/fia/#/errors#w104");
  });
  test("mistakes and slow spots take the severities chosen for each", () => {
    expect(toDiagnosticData(w104).severity).toBe("warning");
    expect(toDiagnosticData(p302).severity).toBe("information");
    const strict = { mistakes: "error", performance: "warning" } as const;
    expect(toDiagnosticData(w104, strict).severity).toBe("error");
    expect(toDiagnosticData(p302, strict).severity).toBe("warning");
  });
  test("a setting that isn't a severity falls back to the default", () => {
    expect(readSeverity("hint", "warning")).toBe("hint");
    expect(readSeverity("loud", DEFAULT_SEVERITIES.mistakes)).toBe("warning");
    expect(readSeverity(undefined, "information")).toBe("information");
  });
});
