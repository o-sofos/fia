// Fia's compile-time check, run by `bun run check` after tsc. It reads the
// project with the TypeScript compiler and fails on the Fia mistakes that
// type-check but misbehave at run time, such as p(count.value), which shows
// the first value forever (W104). Each problem prints file:line:column, the
// fix and a link: https://o-sofos.github.io/fia/#/errors
// The last lines say how many files it checked and what it couldn't see.
//
// It uses TypeScript 7's compiler API, which is still marked unstable: keep
// typescript on the 7.0 line (package.json pins ~7.0) until Fia moves.
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { checkProject, formatProblem, formatSummary } from "@fia/core/analyzer";

const api = new API({ cwd: process.cwd() });
const report = await checkProject({ api, SyntaxKind, project: "tsconfig.json" });
await api.close();

for (const problem of report.problems) console.error(formatProblem(problem, process.cwd()));
console.log(formatSummary(report, process.cwd()));
if (report.problems.length > 0) process.exit(1);
