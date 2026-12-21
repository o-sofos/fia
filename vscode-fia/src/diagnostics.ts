/**
 * How a `fia/check` problem shows in the editor: the range to underline, the
 * severity the user chose for its kind, the message without the parts the
 * editor already shows, and the errors-page link the code opens. Plain data,
 * no VS Code API, so it is tested without an editor.
 */
import type { CheckProblem } from "../../src/core/check/check";

/** A diagnostic severity, as the settings spell it. */
export type Severity = "error" | "warning" | "information" | "hint";

/** The severity of each kind of problem, from the `fia.check.severity.*` settings. */
export interface SeveritySettings {
  /** W1xx: code that misbehaves at run time. */
  readonly mistakes: Severity;
  /** P3xx: code that works but is measurably slow. */
  readonly performance: Severity;
}

/** The defaults: a mistake is a warning, a slow spot is information. */
export const DEFAULT_SEVERITIES: SeveritySettings = { mistakes: "warning", performance: "information" };

/** A 0-based position, as editors count. */
export interface Position {
  readonly line: number;
  readonly character: number;
}

/** A diagnostic, ready to turn into a `vscode.Diagnostic`. */
export interface DiagnosticData {
  readonly start: Position;
  readonly end: Position;
  readonly severity: Severity;
  /** What is wrong and how to fix it. */
  readonly message: string;
  /** The problem's code, e.g. `W104`. */
  readonly code: CheckProblem["code"];
  /** The code's entry on the errors page. */
  readonly href: string;
}

const ERRORS_PAGE = "https://o-sofos.github.io/fia/#/errors#";
/** `[Fia W104] ... See https://.../errors#w104`: the prefix and the link fiaMessage adds. */
const MESSAGE = /^\[Fia [WEP]\d{3}\] ([\s\S]*?)(?: See (https:\/\/\S+))?$/;

/** A problem as an editor diagnostic. */
export function toDiagnosticData(problem: CheckProblem, severities: SeveritySettings = DEFAULT_SEVERITIES): DiagnosticData {
  const parts = MESSAGE.exec(problem.message);
  return {
    start: { line: problem.line - 1, character: problem.column - 1 },
    end: { line: problem.endLine - 1, character: problem.endColumn - 1 },
    severity: problem.code.startsWith("P") ? severities.performance : severities.mistakes,
    message: parts?.[1] ?? problem.message,
    code: problem.code,
    href: parts?.[2] ?? ERRORS_PAGE + problem.code.toLowerCase(),
  };
}

/** A setting's value as a severity, or the fallback when it is something else. */
export function readSeverity(value: unknown, fallback: Severity): Severity {
  return value === "error" || value === "warning" || value === "information" || value === "hint" ? value : fallback;
}
