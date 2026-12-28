/**
 * fia-analyzer over this repo's own Fia apps: the docs site, its demos, the
 * playground, the examples and the starter template. It finds, at compile
 * time, the mistakes Fia's runtime would warn about (W101, W102, W103, W104,
 * W106) and the provably slow code (P301, P302), the same check a scaffolded
 * app runs in `bun run check`.
 *
 *   bun scripts/check-fia.ts
 *
 * The library itself (src/core, src/testing) and the tests are left out:
 * tests break these rules on purpose to prove the warnings fire.
 */

import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { checkProject, formatProblem, formatSummary, type CheckProblem } from "../src/core/analyzer/analyzer";

const root = process.cwd();
const library = /\/src\/(core|testing)\//;

/** Each tsconfig, and which of its files are app code. */
const PROJECTS: readonly [project: string, include: (file: string) => boolean][] = [
  ["tsconfig.json", (file) => file.startsWith(root + "/") && !file.includes("/node_modules/") && !library.test(file)],
  ["tsconfig.tests.json", (file) => file.startsWith(root + "/src/examples/")],
  ["create-fia/template/tsconfig.json", (file) => file.startsWith(root + "/create-fia/template/src/") && !file.endsWith(".test.ts")],
];

const api = new API({ cwd: root });
const problems: CheckProblem[] = [];
try {
  for (const [project, include] of PROJECTS) {
    const report = await checkProject({ api, SyntaxKind, project, include });
    problems.push(...report.problems);
    console.log(`${project}: ${formatSummary(report, root)}`);
  }
} finally {
  await api.close();
}

for (const problem of problems) console.error(formatProblem(problem, root));
if (problems.length > 0) {
  console.error(`\ncheck-fia: ${problems.length} problem(s). Each code is explained at https://o-sofos.github.io/fia/#/errors`);
  process.exit(1);
}
console.log(`check-fia: ok (${PROJECTS.length} projects)`);
