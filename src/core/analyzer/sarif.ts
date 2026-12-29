/**
 * A report as SARIF 2.1.0, the format code scanning tools read, GitHub's
 * among them: the problems, their rules with a link to the errors page, and
 * the changes that settle them.
 */

import type { CheckProblem } from "./analyzer";
import { TITLES, type CheckCode } from "./codes";

/** A page of the docs. A URI may hold one `#`, so the one before the heading is written `%23`. */
const docs = (page: string, heading: string): string => `https://o-sofos.github.io/fia/#/${page}%23${heading}`;

/** A problem, and how much it counts. `"known"`: it is in the baseline. `"review"`: it is a question, and never fails the check. */
export interface Leveled {
  readonly problem: CheckProblem;
  readonly level: "error" | "warning" | "review" | "known";
}

/** `nameOf` gives a file's path from the folder the check ran in. */
export function toSarif(found: readonly Leveled[], nameOf: (file: string) => string): string {
  const codes = [...new Set(found.map(({ problem }) => problem.code))].sort();
  const uriOf = (file: string): string => {
    const name = nameOf(file);
    const path = name.split("/").map(encodeURIComponent).join("/");
    // A file outside the folder has no relative path
    return name.startsWith("/") ? `file://${path}` : /^[A-Za-z]:\//.test(name) ? `file:///${name.slice(0, 2)}${path.slice(path.indexOf("/"))}` : path;
  };
  const region = (at: { readonly line: number; readonly column: number; readonly endLine: number; readonly endColumn: number }) =>
    ({ startLine: at.line, startColumn: at.column, endLine: at.endLine, endColumn: at.endColumn });
  const location = (at: { readonly file: string; readonly line: number; readonly column: number; readonly endLine: number; readonly endColumn: number }) =>
    ({ physicalLocation: { artifactLocation: { uri: uriOf(at.file) }, region: region(at) } });
  const ruleOf = (code: CheckCode) => {
    const text = `${TITLES[code]}.`;
    const helpUri = docs("errors", code.toLowerCase());
    return { id: code, shortDescription: { text }, fullDescription: { text }, help: { text: `What it means and how to fix it: ${helpUri}` }, helpUri };
  };
  return `${JSON.stringify({
    $schema: "https://json.schemastore.org/sarif-2.1.0.json",
    version: "2.1.0",
    runs: [{
      tool: { driver: { name: "fia-analyzer", informationUri: docs("guide/type-safety", "fia-check"), rules: codes.map(ruleOf) } },
      columnKind: "utf16CodeUnits",
      results: found.map(({ problem, level }) => ({
        ruleId: problem.code,
        ruleIndex: codes.indexOf(problem.code),
        level: level === "known" || level === "review" ? "note" : level,
        message: { text: problem.message },
        locations: [location(problem)],
        ...(problem.related !== undefined && problem.related.length > 0 && {
          relatedLocations: problem.related.map((r, id) => ({ id, ...location(r), message: { text: r.message } })),
        }),
        ...(problem.fixes !== undefined && problem.fixes.length > 0 && {
          fixes: problem.fixes.map((fix) => ({
            description: { text: fix.title },
            artifactChanges: [{
              artifactLocation: { uri: uriOf(problem.file) },
              replacements: fix.edits.map((edit) => ({ deletedRegion: region(edit), insertedContent: { text: edit.text } })),
            }],
          })),
        }),
        ...(level === "known" && { suppressions: [{ kind: "external", justification: "It is in the project's baseline." }] }),
      })),
    }],
  }, null, 2)}\n`;
}
