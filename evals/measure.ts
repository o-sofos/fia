/**
 * Measures what is caught before an app runs, for one release:
 *
 *   bun run measure                      # this checkout; writes evals/numbers/<version>.json when that version isn't released yet
 *     [--ref v0.18.2]                    # a released version, from its tag
 *     [--task todo]                      # one app only; prints, and writes nothing
 *     [--keep]                           # keep the apps with the planted mistakes, and print where they are
 *
 * It plants mistakes (mistakes.ts) in the reference apps of the evals, one at
 * a time, and for each asks TypeScript, then `fia-analyzer`, then the app
 * itself: the hidden checks run against it and its whole page opens, with
 * everything `fia/dev` and the accessibility audit see while they do. Then it
 * checks this repository's own apps, which work, and counts what is reported
 * there. See README.md.
 */

import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { availableParallelism, cpus, tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import type { CheckOptions, CheckReport } from "../src/core/analyzer/analyzer";
import * as elements from "../src/core/elements/elements";
import { ROOT, linkModules, linkedApp, sh } from "../scripts/lib/workspace";
import { plant, type Mistake } from "./mistakes";
import { PAGE, newest, report, stringify, withReport, type Numbers, type Outcome, type PlantedResult, type RealApp } from "./numbers";

const TASKS = join(import.meta.dir, "tasks");
/** Errors about names a planted mistake leaves behind unused: the person making it wouldn't have written them. */
const UNUSED = new Set([6133, 6138, 6192, 6196, 6198, 6199, 6205]);

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? undefined : process.argv[i + 1];
}

const ref = arg("ref");
const only = arg("task");
const tasks = readdirSync(TASKS, { withFileTypes: true }).filter((e) => e.isDirectory() && (only === undefined || e.name === only)).map((e) => e.name).sort();
if (tasks.length === 0) {
  console.error(`No task named ${only}.`);
  process.exit(2);
}

const work = mkdtempSync(join(tmpdir(), "fia-measure-"));

/** The repository as it was at `tag`, in a folder of its own. */
function checkout(tag: string): string {
  const dir = join(work, "fia");
  mkdirSync(dir);
  const made = sh(["sh", "-c", 'git archive "$1" | tar -x -C "$2"', "sh", tag, dir], ROOT);
  if (!made.ok || !existsSync(join(dir, "jsr.json"))) throw new Error(`can't read ${tag}:\n${made.out}`);
  symlinkSync(join(ROOT, "node_modules"), join(dir, "node_modules"), "dir");
  linkModules(join(dir, "create-fia/template"), dir);
  return dir;
}

const fia = ref === undefined ? ROOT : checkout(ref);
/** `fia-analyzer` from the version that is measured. */
const { checkProject } = (await import(join(fia, "src/core/analyzer/analyzer.ts"))) as { checkProject: (options: CheckOptions) => Promise<CheckReport> };
const version = (JSON.parse(readFileSync(join(fia, "jsr.json"), "utf8")) as { version: string }).version;

const app = join(work, "app");
linkedApp(app, fia);
// Inside the app, so it watches the same copy of Fia the app uses
cpSync(join(import.meta.dir, "preload.ts"), join(app, "preload.ts"));

/** One app to try: a reference solution, with a mistake in it or without. */
interface Trial {
  readonly task: string;
  readonly dir: string;
  readonly mistake: Mistake | undefined;
}

/** What each stage says about a trial. */
interface Verdict {
  readonly reported: readonly string[];
  /** Whether every hidden check passed and the page opened. */
  readonly passed: boolean;
  readonly raised: readonly string[];
}

function lay(task: string, name: string, source: string, mistake: Mistake | undefined): Trial {
  const dir = join(app, "trials", `${task}-${name}`);
  const checks = join(dir, "__eval__");
  mkdirSync(checks, { recursive: true });
  writeFileSync(join(dir, "App.ts"), source);
  cpSync(join(TASKS, task, "main.ts"), join(dir, "main.ts"));
  cpSync(join(TASKS, task, "check.test.ts"), join(checks, "check.test.ts"));
  cpSync(join(import.meta.dir, "page.test.ts"), join(checks, "page.test.ts"));
  cpSync(join(TASKS, "check-helpers.ts"), join(checks, "check-helpers.ts"));
  return { task, dir, mistake };
}

/** Every trial in one program, so the compiler reads Fia's types once. They share nothing else. */
const project = join(app, "trials/tsconfig.json");

/** Which trials TypeScript rejects. */
async function rejected(trials: readonly Trial[], api: API): Promise<Set<Trial>> {
  const { program } = (await api.updateSnapshot({ openProject: project })).getProjects().find((p) => p.configFileName === project)!;
  const found = new Set<Trial>();
  for (const trial of trials) {
    for (const name of ["App.ts", "main.ts"]) {
      const file = join(trial.dir, name);
      const errors = [...(await program.getSyntacticDiagnostics(file)), ...(await program.getSemanticDiagnostics(file))];
      if (errors.some(({ code }) => trial.mistake === undefined || !UNUSED.has(code))) found.add(trial);
    }
  }
  return found;
}

/** What `fia-analyzer` and the running app say about a trial that type-checks. */
async function judge({ dir, mistake }: Trial, api: API): Promise<Verdict> {
  // Some rules look at everything a project renders: here that is this trial's page and app
  const own = new Set([join(dir, "App.ts"), join(dir, "main.ts")]);
  const reported = (await checkProject({ api, SyntaxKind, project, include: (file) => own.has(file) })).problems.map(({ code }) => code);

  const log = join(dir, "raised.log");
  const checks = Bun.spawn(["bun", "test", "--preload", "./preload.ts", "--timeout", "5000", `./${relative(app, dir)}/__eval__/`], {
    cwd: app, stdout: "ignore", stderr: "pipe", env: { ...process.env, FIA_RAISED: log },
    // A mistake can make the app loop for ever, where a test's own timeout can't stop it
    timeout: 20_000,
  });
  const output = await new Response(checks.stderr).text();
  const passed = (await checks.exited) === 0;
  const raised = [...(existsSync(log) ? readFileSync(log, "utf8").split("\n").filter(Boolean) : []), ...[...output.matchAll(/\[Fia ([EW]\d{3})\]/g)].map((m) => m[1]!)];
  if (mistake === undefined && !passed) console.error(output);
  return { reported: [...new Set(reported)].sort(), passed, raised: [...new Set(raised)].sort() };
}

function outcome({ reported, passed, raised }: Verdict): Outcome {
  const broke = !passed || raised.length > 0;
  if (reported.length > 0) return broke ? "analyzer" : "unconfirmed";
  return broke ? "missed" : "harmless";
}

/** Run `work` on every item, a few at a time, each worker with its own compiler. */
async function eachOf<T, R>(items: readonly T[], work: (item: T, api: API) => Promise<R>): Promise<R[]> {
  const results: R[] = [];
  let next = 0;
  const workers = Array.from({ length: Math.max(1, Math.min(items.length, Math.floor(availableParallelism() / 2))) }, async () => {
    const api = new API({ cwd: app });
    // Held open, so each check finds the program ready
    const held = await api.updateSnapshot({ openProject: project });
    for (let i = next++; i < items.length; i = next++) results[i] = await work(items[i]!, api);
    await held.dispose();
    await api.close();
  });
  await Promise.all(workers);
  return results;
}

async function plantAll(): Promise<Pick<Numbers, "wrong" | "planted">> {
  mkdirSync(dirname(project));
  writeFileSync(project, JSON.stringify({ extends: "../tsconfig.json", include: ["*/App.ts", "*/main.ts"] }));
  const originals = tasks.map((task) => lay(task, "original", readFileSync(join(TASKS, task, "reference.ts"), "utf8"), undefined));
  const api = new API({ cwd: app });
  if ((await rejected(originals, api)).size > 0) throw new Error("a reference app doesn't type-check");
  const working = await eachOf(originals, judge);
  if (working.some(({ passed }) => !passed)) throw new Error("a reference app doesn't work as it is");
  // What a version says about an app that works is wrong, and says nothing about a mistake planted in it
  const wrong = working.flatMap(({ reported, raised }, i) => (reported.length + raised.length === 0 ? [] : [{ app: tasks[i]!, reported, raised }]));

  const isElement = (name: string): boolean => name in elements && /^[a-z]/.test(name);
  const { program } = (await api.updateSnapshot({ openProject: project })).getProjects().find((p) => p.configFileName === project)!;
  const trials: Trial[] = [];
  for (const { task, dir } of originals) {
    const file = await program.getSourceFile(join(dir, "App.ts"));
    if (file === undefined) throw new Error(`no App.ts for ${task}`);
    plant(file, isElement).forEach((mistake, i) => trials.push(lay(task, String(i + 1), mistake.source, mistake)));
  }
  await api.close();

  console.log(`${trials.length} mistakes planted in ${tasks.length} apps`);
  const compiler = new API({ cwd: app });
  const refused = await rejected(trials, compiler);
  await compiler.close();
  const verdicts = await eachOf(trials, async (trial, api) => (refused.has(trial) ? undefined : judge(trial, api)));
  const planted = trials.map(({ task, mistake }, i): PlantedResult => {
    const { kind, line, was, now } = mistake!;
    const [v, before] = [verdicts[i], working[tasks.indexOf(task)]!];
    if (v === undefined) return { app: task, kind, outcome: "compiler", line, was, now, reported: [], raised: [] };
    const own = { ...v, reported: v.reported.filter((c) => !before.reported.includes(c)), raised: v.raised.filter((c) => !before.raised.includes(c)) };
    return { app: task, kind, outcome: outcome(own), line, was, now, reported: own.reported, raised: own.raised };
  });
  return { wrong, planted };
}

/** This repository's own apps, as they are in the version that is measured. */
const REAL: readonly { readonly name: string; readonly project: string; readonly files: RegExp }[] = [
  { name: "The docs site, with its demos", project: "tsconfig.json", files: /^src\/docs\// },
  { name: "The examples and the playground", project: "tsconfig.tests.json", files: /^src\/(example\.ts|examples\/|playground\/)/ },
  { name: "The starter template", project: "create-fia/template/tsconfig.json", files: /^create-fia\/template\/src\// },
];

async function checkReal(): Promise<RealApp[]> {
  const found: RealApp[] = [];
  for (const { name, project: config, files } of REAL) {
    const started = performance.now();
    const api = new API({ cwd: fia });
    const report = await checkProject({ api, SyntaxKind, project: join(fia, config), include: (file) => files.test(relative(fia, file)) && !file.endsWith(".test.ts") });
    await api.close();
    found.push({
      name,
      files: report.files.length,
      lines: report.files.reduce((n, file) => n + readFileSync(file, "utf8").split("\n").length - 1, 0),
      problems: report.problems.map(({ code }) => code),
      notSeen: report.unfollowed.length,
      seconds: Math.round((performance.now() - started) / 100) / 10,
    });
  }
  return found;
}

try {
  // First, while nothing else runs: it is timed
  const apps = await checkReal();
  for (const { name, files, lines, problems, notSeen, seconds } of apps) console.log(`${name}: ${files} files, ${lines} lines, ${problems.length} problems, ${notSeen} calls not seen, ${seconds} s`);
  const { wrong, planted } = await plantAll();
  const numbers: Numbers = {
    version,
    date: new Date().toISOString().slice(0, 10),
    typescript: (JSON.parse(readFileSync(join(ROOT, "node_modules/typescript/package.json"), "utf8")) as { version: string }).version,
    cpu: cpus()[0]?.model.trim() ?? "unknown",
    apps,
    wrong,
    planted,
  };
  const released = ref === undefined && sh(["git", "rev-parse", "-q", "--verify", `refs/tags/v${version}`], ROOT).ok;
  console.log(`\n${report({ ...numbers, version: released ? `${version} with the changes since` : version })}`);

  const file = join(import.meta.dir, "numbers", `${version}.json`);
  if (only !== undefined) console.log("One app only: nothing written.");
  else if (released) console.log(`${version} is released already, and this checkout may hold more: nothing written. Bump the version first, or measure the release with --ref v${version}.`);
  else {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `${stringify(numbers)}\n`);
    writeFileSync(PAGE, withReport(readFileSync(PAGE, "utf8"), newest()));
    console.log(`Written: ${relative(ROOT, file)}, and the tables in ${relative(ROOT, PAGE)}`);
  }
} finally {
  if (process.argv.includes("--keep")) console.log(app);
  else rmSync(work, { recursive: true, force: true });
}
