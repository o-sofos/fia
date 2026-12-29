/**
 * The code a problem's hover shows to copy: the line it is on with the first
 * quick fix applied, and the example from the code's entry on the errors page.
 * The page is bundled as text, so the examples are the ones `check:docs`
 * type-checks and runs through `fia-analyzer`. No VS Code API here.
 */
import page from "../../src/docs/content/errors.md" with { type: "text" };
import { applyEdits, type CheckProblem } from "../../src/core/analyzer/analyzer";
import { IMPORT_EDIT } from "../../src/core/analyzer/fixes";

/** Code to show, and to copy. */
export interface Snippet {
  /** The heading over it. */
  readonly title: string;
  /** Its language, for the colours: `ts` or `css`. */
  readonly language: string;
  readonly code: string;
}

/** Past this many lines, a changed piece of code is shown by the quick fix's own preview instead. */
const MAX_FIXED_LINES = 12;
const COMMENT = /^\s*(?:\/\/|\/\*)/;
/** Lines the page leaves out as well, and Fia's imports: the editor adds those on paste, from the name the project uses. */
const SKIPPED = /\/\/ @hide$|^import .* from "fia(?:\/\w+)?";$/;

const isWrong = (line: string): boolean => line.includes("❌");

/** A sample's top-level statements: a statement ends on the line that closes every bracket it opened. */
function statements(lines: readonly string[]): readonly (readonly string[])[] {
  const found: string[][] = [];
  let depth = 0;
  for (const line of lines) {
    if (depth === 0) found.push([]);
    found[found.length - 1]!.push(line);
    const code = line.replace(/"(?:\\.|[^"\\])*"|\/\/.*$/g, "");
    depth += (code.match(/[([{]/g)?.length ?? 0) - (code.match(/[)\]}]/g)?.length ?? 0);
  }
  return found;
}

/** A sample without its deliberate mistakes; `clean` when only a comment showed one. */
function withoutMistakes(sample: string): { readonly code: string; readonly clean: boolean } {
  const lines = sample.split("\n").filter((line) => !SKIPPED.test(line) && !(COMMENT.test(line) && isWrong(line)));
  return {
    code: statements(lines).filter((s) => !s.some(isWrong)).flat().join("\n").replace(/\n{3,}/g, "\n\n").trim().replaceAll("// ✅ ", "// ").replace(/ \/\/ ✅$/gm, ""),
    clean: !lines.some(isWrong),
  };
}

/** The correct code in a code's entry on an errors page: its first sample with no mistake in it, or the correct part of one. */
export function exampleIn(markdown: string, code: string): Snippet | undefined {
  const start = markdown.indexOf(`\n### ${code}\n`);
  if (start === -1) return undefined;
  const entry = markdown.slice(start + 1).split(/^##+ (?!#)/m)[1] ?? "";
  const samples = [...entry.matchAll(/^```(ts|css)\b[^\n]*\n([\s\S]*?)^```$/gm)]
    .map((m) => ({ language: m[1]!, ...withoutMistakes(m[2]!) }))
    .filter((s) => s.code !== "");
  const best = samples.find((s) => s.clean) ?? samples[0];
  return best === undefined ? undefined : { title: "Example", language: best.language, code: best.code };
}

const examples = new Map<string, Snippet | undefined>();
/** The errors page's example for a code. */
export function exampleFor(code: CheckProblem["code"]): Snippet | undefined {
  if (!examples.has(code)) examples.set(code, exampleIn(page, code));
  return examples.get(code);
}

/** The lines a problem's first quick fix changes, as they are after it. */
export function fixedCode(problem: CheckProblem, text: string): Snippet | undefined {
  const fix = problem.fixes?.[0];
  // An import it adds is far from the code it changes: the editor offers it on paste
  const edits = fix?.edits.filter((e) => !IMPORT_EDIT.test(e.text)) ?? [];
  if (fix === undefined || edits.length === 0) return undefined;
  const first = Math.min(...edits.map((e) => e.line)) - 1;
  // A whole line ends where the next one starts
  const last = Math.max(...edits.map((e) => (e.endColumn === 1 && e.endLine > e.line ? e.endLine - 1 : e.endLine)));
  const after = applyEdits(text, edits).split(/\r?\n/);
  const fixed = after.slice(first, last + after.length - text.split("\n").length);
  // Nothing left to show where the fix takes the code away
  if (fixed.length > MAX_FIXED_LINES || fixed.every((l) => l.trim() === "")) return undefined;
  const indent = Math.min(...fixed.filter((l) => l.trim() !== "").map((l) => /^\s*/.exec(l)![0].length));
  return { title: `Your code, fixed: ${fix.title}`, language: "ts", code: fixed.map((l) => l.slice(indent)).join("\n").trimEnd() };
}

/** The command a Copy link runs, with the text as its argument. */
export const COPY_COMMAND = "fia.copy";

/** A link that copies a text. VS Code decodes a link's arguments more than once, so the JSON holds no `%`. */
function copyLink(text: string): string {
  const args = encodeURIComponent(JSON.stringify([text]).replaceAll("%", "\\u0025")).replace(/[()'*!]/g, (c) => `%${c.charCodeAt(0).toString(16)}`);
  return `[$(copy) Copy](command:${COPY_COMMAND}?${args} "Copy this code")`;
}

const escapeMarkdown = (text: string): string => text.replace(/[\\`*_{}[\]()#+\-!|<>~$]/g, "\\$&");

/** Snippets as Markdown: a heading with a Copy link, then the code. */
export function toMarkdown(snippets: readonly Snippet[]): string {
  return snippets.map(({ title, language, code }) => {
    // A fence longer than any run of backticks in the code, so the code can't end it
    const fence = "`".repeat(Math.max(3, ...[...code.matchAll(/`+/g)].map((m) => m[0].length + 1)));
    return `**${escapeMarkdown(title)}** \u00a0 ${copyLink(code)}\n\n${fence}${language}\n${code}\n${fence}`;
  }).join("\n\n");
}
