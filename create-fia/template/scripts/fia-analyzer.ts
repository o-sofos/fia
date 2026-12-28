// Fia's compile-time check, run by `bun run check` after tsc. It reads the
// project with the TypeScript compiler and fails on the Fia mistakes that
// type-check but misbehave at run time, such as p(count.value), which shows
// the first value forever (W104). Each problem prints file:line:column, the
// fix and a link: https://o-sofos.github.io/fia/#/errors
// The last lines say how many files it checked and what it couldn't see.
//
// review: true also prints questions only a person can answer, such as whether
// "click here" says enough. They never fail the check.
//
// readFile lets it read the CSS the app imports, for contrast, focus outlines
// and sizes, and the index.html of an app that calls mount().
//
// It uses TypeScript 7's compiler API, which is still marked unstable: keep
// typescript on the 7.0 line (package.json pins ~7.0) until Fia moves.
import { readFile } from "node:fs/promises";
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { checkProject, formatProblem, formatSummary } from "@fia/core/analyzer";

const api = new API({ cwd: process.cwd() });
const report = await checkProject({ api, SyntaxKind, project: "tsconfig.json", review: true, readFile: (file) => readFile(file, "utf8") });
await api.close();

for (const problem of report.problems) console.error(formatProblem(problem, process.cwd()));
console.log(formatSummary(report, process.cwd()));
if (report.problems.some((problem) => problem.review !== true)) process.exit(1);
