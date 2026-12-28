/**
 * How a `fia-analyzer` problem shows in the editor: the range to underline, the
 * severity the user chose for its kind, the message without the parts the
 * editor already shows, the errors-page link the code opens, the other code
 * it is about, and its quick fixes. Plain data, no VS Code API, so it is
 * tested without an editor.
 */
import type { CheckEdit, CheckProblem } from "../../src/core/analyzer/analyzer";
import { FILLER } from "../../src/core/analyzer/fixes";

/** A diagnostic severity, as the settings spell it. */
export type Severity = "error" | "warning" | "information" | "hint";

/** The severity of each kind of problem, from the `fia.check.severity.*` settings. */
export interface SeveritySettings {
  /** W2xx: what someone can't use, or can't be shown to be able to use. */
  readonly accessibility: Severity;
  /** W1xx: code that misbehaves at run time. */
  readonly mistakes: Severity;
  /** P3xx: code that works but is measurably slow. */
  readonly performance: Severity;
  /** What a person should look at, and no tool can call wrong (W276 to W289). */
  readonly review: Severity;
}

/** The defaults: what keeps people out is an error, a mistake is a warning, a slow spot or a question is information. */
export const DEFAULT_SEVERITIES: SeveritySettings = { accessibility: "error", mistakes: "warning", performance: "information", review: "information" };

/** A 0-based position, as editors count. */
export interface Position {
  readonly line: number;
  readonly character: number;
}

/** A stretch of a document. */
export interface Span {
  readonly start: Position;
  readonly end: Position;
}

/** A diagnostic, ready to turn into a `vscode.Diagnostic`. */
export interface DiagnosticData extends Span {
  readonly severity: Severity;
  /** What is wrong, then how to fix it. */
  readonly message: string;
  /** The problem's code, e.g. `W104`. */
  readonly code: CheckProblem["code"];
  /** The code's entry on the errors page. */
  readonly href: string;
  /** The other code it is about. */
  readonly related: readonly (Span & { readonly file: string; readonly message: string })[];
}

/** A quick fix, ready to turn into a `vscode.CodeAction`. */
export interface ActionData {
  readonly title: string;
  /** Whether it is the one to apply without choosing. */
  readonly preferred: boolean;
  /** `snippet`: the text as a snippet, with the words to replace selected; undefined when there are none. */
  readonly edits: readonly (Span & { readonly text: string; readonly snippet: string | undefined })[];
}

const spanOf = (p: { readonly line: number; readonly column: number; readonly endLine: number; readonly endColumn: number }): Span => ({
  start: { line: p.line - 1, character: p.column - 1 },
  end: { line: p.endLine - 1, character: p.endColumn - 1 },
});

/** A change that imports a name from Fia: the name in an import that is there, or a new import. */
export const IMPORT_EDIT = /^(?:, [\w$]+|import \{[^}]*\} from "[^"]+";\n)$/;

const ERRORS_PAGE = "https://o-sofos.github.io/fia/#/errors#";
/** `[Fia W104] ... See https://.../errors#w104`: the prefix and the link fiaMessage adds. */
const MESSAGE = /^\[Fia [WEP]\d{3}\] ([\s\S]*?)(?: See (https:\/\/\S+))?$/;

/**
 * A message with what is wrong on its own line and how to fix it below: VS
 * Code shows it as plain text, so line breaks are the only layout there is.
 */
export function inParagraphs(message: string): string {
  let quoted = false;
  let depth = 0;
  for (let i = 0; i < message.length; i++) {
    const c = message[i];
    if (c === "\n") return message;
    if (c === '"') quoted = !quoted;
    else if (quoted) continue;
    else if (c === "(" || c === "{" || c === "[") depth++;
    else if (c === ")" || c === "}" || c === "]") depth--;
    else if (c === "." && depth === 0 && /^ [A-Z@]/.test(message.slice(i + 1, i + 3))) return `${message.slice(0, i + 1)}\n\n${message.slice(i + 2)}`;
  }
  return message;
}

/** A problem as an editor diagnostic. */
export function toDiagnosticData(problem: CheckProblem, severities: SeveritySettings = DEFAULT_SEVERITIES): DiagnosticData {
  const parts = MESSAGE.exec(problem.message);
  return {
    ...spanOf(problem),
    severity: problem.review === true ? severities.review : problem.code.startsWith("P") ? severities.performance : isAccessibility(problem) ? severities.accessibility : severities.mistakes,
    message: inParagraphs(parts?.[1] ?? problem.message),
    code: problem.code,
    href: parts?.[2] ?? ERRORS_PAGE + problem.code.toLowerCase(),
    related: (problem.related ?? []).map((r) => ({ ...spanOf(r), file: r.file, message: r.message })),
  };
}

/** The accessibility rules, and the comments that allow what they report. */
const isAccessibility = (problem: CheckProblem): boolean => problem.code.startsWith("W2") || problem.code === "W122";

const escape = (text: string): string => text.replace(/[\\$}]/g, "\\$&");
/** A text as a snippet with `placeholder` selected. */
function snippetOf({ text, placeholder }: CheckEdit): string | undefined {
  const at = placeholder !== undefined ? text.indexOf(placeholder) : -1;
  return at === -1 ? undefined : `${escape(text.slice(0, at))}\${1:${escape(placeholder!)}}${escape(text.slice(at + placeholder!.length))}`;
}

/**
 * The quick fixes for a problem, `lineText` being the text of its first line.
 * The last one for an accessibility rule is the way out: a comment that
 * allows it and says why.
 */
export function toActions(problem: CheckProblem, lineText: string): readonly ActionData[] {
  const fixes = (problem.fixes ?? []).map((fix, i): ActionData => ({
    title: fix.title,
    preferred: i === 0 && fix.applicability === "safe",
    edits: fix.edits.map((e) => ({ ...spanOf(e), text: e.text, snippet: snippetOf(e) })),
  }));
  if (!problem.code.startsWith("W2")) return fixes;
  const above = { line: problem.line - 1, character: 0 };
  const indent = /^\s*/.exec(lineText)![0];
  const reason = FILLER.allow;
  const text = `${indent}// @fia-allow ${problem.code}: ${reason}\n`;
  return [...fixes, {
    title: `Allow ${problem.code} here, with a reason`, preferred: false,
    edits: [{ start: above, end: above, text, snippet: `${indent}// @fia-allow ${problem.code}: \${1:${reason}}\n` }],
  }];
}

type TextChange = Span & { readonly text: string };
const compare = (a: Position, b: Position): number => a.line - b.line || a.character - b.character;
/** Two changes that can't both be made: they meet, and aren't two imports. */
const clash = (a: TextChange, b: TextChange): boolean =>
  compare(a.start, b.end) <= 0 && compare(b.start, a.end) <= 0 && !(IMPORT_EDIT.test(a.text) && IMPORT_EDIT.test(b.text));
const same = (a: TextChange, b: TextChange): boolean => a.text === b.text && compare(a.start, b.start) === 0 && compare(a.end, b.end) === 0;
const declared = (edits: readonly TextChange[]): readonly string[] => edits.flatMap((e) => [...e.text.matchAll(/\bconst ([\w$]+)/g)].map((m) => m[1]!));

/**
 * Every fix that needs nobody's judgement, one for each problem. A fix is made
 * whole or not at all: one that meets an earlier fix, or declares the same
 * name, waits for the next check.
 */
export function safeEdits(problems: readonly CheckProblem[]): readonly TextChange[] {
  const kept: TextChange[] = [];
  const names = new Set<string>();
  for (const problem of problems) {
    const fix = problem.fixes?.find((f) => f.applicability === "safe");
    if (fix === undefined) continue;
    // Two fixes may need the same import, or ask for the same prop
    const edits = fix.edits.map((e): TextChange => ({ ...spanOf(e), text: e.text })).filter((e) => !kept.some((k) => same(k, e)));
    const declares = declared(edits);
    if (declares.some((n) => names.has(n)) || edits.some((e) => kept.some((k) => clash(k, e)))) continue;
    kept.push(...edits);
    for (const n of declares) names.add(n);
  }
  return kept.sort((a, b) => compare(a.start, b.start));
}

/** A setting's value as a severity, or the fallback when it is something else. */
export function readSeverity(value: unknown, fallback: Severity): Severity {
  return value === "error" || value === "warning" || value === "information" || value === "hint" ? value : fallback;
}
