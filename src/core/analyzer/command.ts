/**
 * The `fia-analyzer` command: {@link run} reads its arguments and
 * `fia-analyzer.json`, checks the projects, fixes what is safe to fix, and
 * prints the problems as text, JSON or SARIF. It has no access to files or to
 * the compiler of its own: the script that calls it passes both.
 *
 * What it leaves out it says: codes that are off, files that are excluded and
 * problems the baseline knows are in the summary of every run.
 */

import { applyEdits, checkProject, formatProblem, formatSummary, summarizeComponents, type CheckProblem, type CheckReport, type TsApi, type TsSyntaxKind } from "./analyzer";
import { BASELINE_FILE, compare, parseBaseline, writeBaseline, type Baseline } from "./baseline";
import { CONFIG_FILE, entriesOf, excludes, levelOf, normalize, parseConfig, relativeTo, resolvePath, type CheckConfig } from "./config";
import { mergeSafeFixes } from "./fixes";
import { MANIFESTS, versionIn } from "./packages";
import { toSarif, type Leveled } from "./sarif";
import { COMPONENTS_FILE } from "./summary";

/** The `API` class of TypeScript 7.0 (`typescript/unstable/async`) or 7.1 (`typescript/async`), as {@link run} uses it. */
export type CheckerApi = new (options: { cwd: string }) => TsApi & {
  /** End the compiler's process. */
  close(): Promise<void>;
};

/** The two functions of `node:fs/promises` that {@link run} uses. */
export interface CheckerFiles {
  /** Read a text file; it rejects when there is none. */
  readFile(path: string, encoding: "utf8"): Promise<string>;
  /** Write a text file. */
  writeFile(path: string, text: string): Promise<void>;
}

/** What {@link run} needs: the TypeScript compiler, the file system, and the command's arguments. */
export interface RunOptions {
  /** `API` from `typescript/unstable/async` (7.0) or `typescript/async` (7.1). */
  readonly API: CheckerApi;
  /** `SyntaxKind` from `typescript/unstable/ast` (7.0) or `typescript/ast` (7.1). */
  readonly SyntaxKind: TsSyntaxKind;
  /** `node:fs/promises`. */
  readonly fs: CheckerFiles;
  /** The folder to run in, `process.cwd()`: paths in the arguments and the output are relative to it. */
  readonly cwd: string;
  /** The arguments after the script: `["--fix"]`, `["--format", "sarif", "--output", "fia.sarif"]`. */
  readonly argv: readonly string[];
  /** Where to print the summary, and a report in another format. Default `console.log`. */
  readonly log?: (line: string) => void;
  /** Where to print problems, and what kept the check from running. Default `console.error`. */
  readonly error?: (line: string) => void;
}

const USAGE = `Usage: fia-analyzer [options]

  --project <tsconfig>   Check this project; repeat it for several (default: tsconfig.json)
  --config <file>        Read the settings from this file (default: ${CONFIG_FILE}, if there is one)
  --fix                  Make every change that is safe without a second look, then check again
  --format <format>      Print the problems as text, json or sarif (default: text)
  --output <file>        Write that format to a file, and print text
  --update-baseline      Accept today's problems: write them to ${BASELINE_FILE}
  --no-baseline          Report the problems the baseline knows too
  --components           For a package: when there are no errors, write ${COMPONENTS_FILE},
                         with which the apps that use it can check their calls to its components
  --help                 Print this

It ends with 0 when there are no errors, 1 when there are, and 2 when it couldn't check.`;

const FORMATS = ["text", "json", "sarif"] as const;
type Format = (typeof FORMATS)[number];

interface Arguments {
  readonly projects: readonly string[];
  readonly config: string | undefined;
  readonly fix: boolean;
  readonly format: Format;
  readonly output: string | undefined;
  readonly baseline: "use" | "update" | "ignore";
  readonly components: boolean;
}

/** Something kept the command from checking: what to print. */
class Stopped extends Error {}

function readArguments(argv: readonly string[]): Arguments {
  const projects: string[] = [];
  let config: string | undefined;
  let output: string | undefined;
  let format: Format = "text";
  let fix = false;
  let components = false;
  let baseline: Arguments["baseline"] = "use";
  const wrong = (what: string): Stopped => new Stopped(`${what}\n\n${USAGE}`);
  for (let i = 0; i < argv.length; i++) {
    // --format=json, as well as --format json
    const [, name = "", given] = /^(--?[\w-]+)(?:=(.*))?$/s.exec(argv[i]!) ?? [];
    const value = (what: string): string => {
      const text = given ?? argv[++i];
      if (text === undefined || text === "" || (given === undefined && text.startsWith("-"))) throw wrong(`${name} needs ${what}.`);
      return text;
    };
    const flag = (): void => { if (given !== undefined) throw wrong(`${name} takes no value.`); };
    const setBaseline = (to: "update" | "ignore"): void => {
      flag();
      if (baseline !== "use" && baseline !== to) throw wrong("--update-baseline and --no-baseline can't go together.");
      baseline = to;
    };
    switch (name) {
      case "--project": case "-p": projects.push(value("a tsconfig")); break;
      case "--config": config = value("a file"); break;
      case "--output": output = value("a file"); break;
      case "--fix": flag(); fix = true; break;
      case "--components": flag(); components = true; break;
      case "--update-baseline": setBaseline("update"); break;
      case "--no-baseline": setBaseline("ignore"); break;
      case "--format": {
        const text = value("text, json or sarif");
        const known = FORMATS.find((f) => f === text);
        if (known === undefined) throw wrong(`There is no format "${text}".`);
        format = known;
        break;
      }
      default: throw wrong(`Unknown option ${argv[i]!}.`);
    }
  }
  return { projects, config, fix, format, output, baseline, components };
}

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

/** Whether a manifest lists what is published, without the component summary. A pattern may stand for it: that isn't said to be missing. */
function leavesOutComponents(manifest: unknown): boolean {
  const field = (of: unknown, name: string): unknown => (typeof of === "object" && of !== null ? Object.entries(of).find(([key]) => key === name)?.[1] : undefined);
  const lists = [field(manifest, "files"), field(field(manifest, "publish"), "include")].filter((list) => Array.isArray(list));
  return lists.some((list) => !list.some((path: unknown) => typeof path === "string" && (path.includes("*") && !path.includes("/") || path.replace(/^\.?\//, "") === COMPONENTS_FILE)));
}

const count = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;
const messageOf = (e: unknown): string => (e instanceof Error ? e.message : String(e));

/** How often `--fix` checks again: a fix may make room for the next, but never for this many. */
const MAX_PASSES = 10;

/**
 * The `fia-analyzer` command. It reads `fia-analyzer.json` if there is one,
 * checks the project, prints each problem and a summary, and returns the exit
 * code: `0` when there are no errors, `1` when there are, and `2` when it
 * couldn't check, such as for an unknown option or a mistake in the config.
 *
 * | Option | |
 * |---|---|
 * | `--project <tsconfig>` | Check this project; repeat it for several |
 * | `--config <file>` | Read the settings from another file |
 * | `--fix` | Make every change that is safe without a second look, then check again |
 * | `--format text\|json\|sarif` | How to print the problems |
 * | `--output <file>` | Write that format to a file, and print text |
 * | `--update-baseline` | Accept today's problems, so that only new ones fail |
 * | `--no-baseline` | Report the problems the baseline knows too |
 * | `--components` | For a package: write `fia-analyzer.components.json`, with which the apps that use it can check their calls to its components |
 *
 * @param options - The TypeScript compiler's API, `node:fs/promises`, and the arguments
 * @returns The exit code
 *
 * @example
 * ```ts
 * // scripts/fia-analyzer.ts, run with `bun scripts/fia-analyzer.ts --fix`
 * import * as fs from "node:fs/promises";
 * import { API } from "typescript/unstable/async";
 * import { SyntaxKind } from "typescript/unstable/ast";
 * import { run } from "@fia/core/analyzer";
 *
 * process.exitCode = await run({ API, SyntaxKind, fs, cwd: process.cwd(), argv: process.argv.slice(2) });
 * ```
 *
 * @example
 * ```ts
 * import { API } from "typescript/unstable/async";
 * import { SyntaxKind } from "typescript/unstable/ast";
 * import { run, type CheckerFiles } from "fia/analyzer";
 *
 * // The problems as JSON, for a program to read
 * async function report(fs: CheckerFiles, cwd: string): Promise<string> {
 *   const lines: string[] = [];
 *   await run({ API, SyntaxKind, fs, cwd, argv: ["--format", "json"], log: (line) => lines.push(line) });
 *   return lines.join("\n");
 * }
 * ```
 */
export async function run(options: RunOptions): Promise<number> {
  const log = options.log ?? ((line: string) => console.log(line));
  const error = options.error ?? ((line: string) => console.error(line));
  if (options.argv.some((arg) => arg === "--help" || arg === "-h")) {
    log(USAGE);
    return 0;
  }
  try {
    return await command(options, readArguments(options.argv), log, error);
  } catch (e) {
    error(e instanceof Stopped ? `fia-analyzer: ${e.message}` : messageOf(e).startsWith("fia-analyzer: ") ? messageOf(e) : `fia-analyzer: ${messageOf(e)}`);
    return 2;
  }
}

async function command({ API, SyntaxKind, fs, ...options }: RunOptions, args: Arguments, log: (line: string) => void, error: (line: string) => void): Promise<number> {
  if (args.components && args.baseline === "update") throw new Stopped("--components and --update-baseline can't go together.");
  const cwd = normalize(options.cwd);
  const nameOf = (file: string): string => relativeTo(cwd, file);
  /** A file's text, or undefined when there is no such file. */
  const readIfAny = async (path: string): Promise<string | undefined> => {
    try {
      return await fs.readFile(path, "utf8");
    } catch (e) {
      if (typeof e === "object" && e !== null && "code" in e && e.code === "ENOENT") return undefined;
      throw new Stopped(`${nameOf(path)} can't be read: ${messageOf(e)}`);
    }
  };

  // ── The settings ──────────────────────────────────────────────────────────
  const configPath = resolvePath(cwd, args.config ?? CONFIG_FILE);
  const configText = await readIfAny(configPath);
  if (configText === undefined && args.config !== undefined) throw new Stopped(`there is no ${args.config}.`);
  const parsed = configText === undefined ? undefined : parseConfig(configText);
  if (parsed?.ok === false) throw new Stopped(`${nameOf(configPath)} has a mistake: ${parsed.error}.`);
  const config: CheckConfig = parsed?.value ?? {};
  const home = configPath.slice(0, configPath.lastIndexOf("/"));
  const projects = [...new Set(args.projects.length > 0 ? args.projects.map((p) => resolvePath(cwd, p)) : (config.projects ?? ["tsconfig.json"]).map((p) => resolvePath(home, p)))];
  // None is not the same as an empty list, which would say that no HTML file is involved
  const pages = config.pages === undefined ? undefined : await Promise.all(config.pages.map(async (page) => {
    const text = await readIfAny(resolvePath(home, page));
    if (text === undefined) throw new Stopped(`${nameOf(configPath)} lists the page ${page}, which isn't there.`);
    return text;
  }));

  const baselinePath = `${home}/${BASELINE_FILE}`;
  const baselineText = args.baseline === "ignore" ? undefined : await readIfAny(baselinePath);
  let baseline: Baseline = {};
  if (baselineText !== undefined && args.baseline === "use") {
    const read = parseBaseline(baselineText);
    if (!read.ok) throw new Stopped(`${nameOf(baselinePath)} can't be used: ${read.error}. Write it again with --update-baseline.`);
    baseline = read.value;
  }

  // ── The check ─────────────────────────────────────────────────────────────
  const excluded = new Set<string>();
  const leavesOut = excludes(config.exclude ?? [], home);
  const checkAll = async (): Promise<CheckReport> => {
    // A new one each time: it reads every file once
    const api = new API({ cwd: options.cwd });
    try {
      const reports: CheckReport[] = [];
      for (const project of projects) {
        if (await readIfAny(project) === undefined) throw new Stopped(`there is no ${nameOf(project)}.`);
        reports.push(await checkProject({
          api, SyntaxKind, project: nameOf(project),
          readFile: (file) => fs.readFile(file, "utf8"),
          ...(pages !== undefined && { pages }),
          exclude: (file) => {
            const out = leavesOut(file);
            if (out) excluded.add(file);
            return out;
          },
          ...(config.accessibility !== undefined && { accessibility: config.accessibility }),
          ...(config.strictErrors !== undefined && { strictErrors: config.strictErrors }),
          ...(config.review !== undefined && { review: config.review }),
        }));
      }
      return merge(reports);
    } finally {
      await api.close();
    }
  };
  /** Write the package's component summary, and say what is in it. */
  const writeComponents = async (): Promise<string> => {
    const manifests = await Promise.all(MANIFESTS.map(async (name) => {
      const text = await readIfAny(`${home}/${name}`);
      return { name, text, json: text === undefined ? undefined : parseJson(text) };
    }));
    // JSR's manifest names the source; package.json often only what was built from it
    const named = [{ ".": undefined, ...config.components }, ...["jsr.json", "deno.json", "package.json"].map((name) => entriesOf(manifests.find((m) => m.name === name)?.json))];
    const entries = named.map((all) => Object.entries(all).flatMap(([entry, path]): [string, string][] => (path === undefined ? [] : [[entry, resolvePath(home, path)]]))).find((all) => all.length > 0);
    if (entries === undefined) throw new Stopped(`--components needs the TypeScript file of each of the package's entry points, and no manifest names one. Add them to ${CONFIG_FILE}: "components": { ".": "src/index.ts" }.`);
    for (const [entry, path] of entries) if (await readIfAny(path) === undefined) throw new Stopped(`there is no ${nameOf(path)}, the file of the entry point "${entry}".`);
    const versions = [...new Set(manifests.flatMap(({ text }) => (text === undefined ? [] : versionIn(text) ?? [])))];
    const wrong: string[] = [];
    const api = new API({ cwd: options.cwd });
    try {
      for (const project of projects) {
        // The first project that has every entry point: another may be the tests'
        const made = await summarizeComponents({ api, SyntaxKind, project: nameOf(project), root: home, entries: Object.fromEntries(entries), versions }).then((summary) => summary, (e: unknown) => { wrong.push(messageOf(e)); return undefined; });
        if (made === undefined) continue;
        await fs.writeFile(`${home}/${COMPONENTS_FILE}`, made.text);
        const unpublished = manifests.flatMap(({ name, json }) => (leavesOutComponents(json) ? [name] : []));
        return `wrote: ${nameOf(`${home}/${COMPONENTS_FILE}`)}, with ${count(made.components.length, "export")} of ${count(entries.length, "entry point")}${unpublished.length === 0 ? "" : `. ${unpublished.join(" and ")} doesn't publish it yet: add it to ${unpublished.map((name) => (name === "package.json" ? "\"files\"" : "\"publish.include\"")).join(" and ")}`}`;
      }
    } finally {
      await api.close();
    }
    throw new Stopped(wrong[0]!.replace(/^fia-analyzer: /, ""));
  };
  const isOn = (problem: CheckProblem): boolean => levelOf(config, problem.code) !== "off";

  let report = await checkAll();
  let fixed = 0;
  const touched = new Set<string>();
  const left: string[] = [];
  for (let pass = 0; args.fix && pass < MAX_PASSES; pass++) {
    let made = 0;
    for (const [file, problems] of byFile(report.problems.filter(isOn))) {
      const { edits, count: fixes } = mergeSafeFixes(problems);
      if (fixes === 0 || left.includes(file)) continue;
      const text = await fs.readFile(file, "utf8");
      // The compiler counts lines at these too, so its positions would be elsewhere in this text
      if (/\r(?!\n)|[\u2028\u2029]/.test(text)) {
        left.push(file);
        continue;
      }
      // Nor does it count the mark some editors put at the start
      const mark = text.startsWith("\uFEFF") ? "\uFEFF" : "";
      await fs.writeFile(file, mark + applyEdits(text.slice(mark.length), edits));
      touched.add(file);
      made += fixes;
    }
    if (made === 0) break;
    fixed += made;
    report = await checkAll();
  }

  // ── What counts ───────────────────────────────────────────────────────────
  const problems = report.problems.filter(isOn);
  const sources = new Map<string, string>();
  if (args.baseline === "update" || Object.keys(baseline).length > 0) {
    for (const file of new Set(problems.map((p) => p.file))) sources.set(file, (await fs.readFile(file, "utf8")).replace(/^\uFEFF/, ""));
  }
  // By the config's folder, not this one, so that it is the same from wherever it runs
  const inBaseline = (file: string): string => relativeTo(home, file);
  const sourceOf = (file: string): string => sources.get(file) ?? "";
  const notes: string[] = [];
  if (fixed > 0) notes.push(`fixed: ${count(fixed, "problem")} in ${count(touched.size, "file")}`);
  if (left.length > 0) notes.push(`not fixed: ${left.map(nameOf).join(", ")} has line breaks other than \\n and \\r\\n`);

  if (args.baseline === "update") {
    if (problems.length > 0 || baselineText !== undefined) await fs.writeFile(baselinePath, writeBaseline(problems, inBaseline, sourceOf));
    log([
      `fia-analyzer: ${problems.length > 0 ? `${nameOf(baselinePath)} now has ${count(problems.length, "problem")} in ${count(new Set(problems.map((p) => p.file)).size, "file")}` : "no problems, so there is nothing to accept"}`,
      ...notes.map((note) => `  ${note}`),
    ].join("\n"));
    return 0;
  }

  const { known, gone } = compare(baseline, problems, inBaseline, sourceOf);
  const found = problems.map((problem): Leveled => {
    const level = levelOf(config, problem.code);
    // (those that are off are left out above)
    return { problem, level: known.has(problem) ? "known" : level === "off" ? "error" : level };
  });
  const fresh = found.filter((f): f is Leveled & { readonly level: "error" | "warning" | "review" } => f.level !== "known");
  const warnings = fresh.filter((f) => f.level === "warning").length;
  const mistakes = fresh.filter((f) => f.level !== "review").length;
  const off = Object.entries(config.rules ?? {}).filter(([, level]) => level === "off").map(([code]) => code);
  if (warnings > 0) notes.push(warnings === mistakes ? `${warnings === 1 ? "it is a warning" : "all of them are warnings"}, so the check passes` : `${count(warnings, "of them is a warning", "of them are warnings")}`);
  if (known.size > 0) notes.push(`known: ${count(known.size, "more problem")} in ${nameOf(baselinePath)}`);
  if (gone > 0) notes.push(`solved: ${count(gone, "problem")} in ${nameOf(baselinePath)} ${gone === 1 ? "is" : "are"} gone; run it with --update-baseline to take ${gone === 1 ? "it" : "them"} out`);
  if (off.length > 0) notes.push(`off: ${off.join(", ")}`);
  if (config.accessibility === "proven") notes.push("accessibility: only what the source proves wrong");
  if (config.strictErrors === false) notes.push("strictErrors is off: throw, try/catch and the DOM's own lookups aren't reported");
  if (excluded.size > 0) notes.push(`excluded: ${count(excluded.size, "file")}`);

  const failed = mistakes > warnings;
  if (args.components) notes.push(failed ? `not written: ${COMPONENTS_FILE}, as its components have errors to fix first` : await writeComponents());

  const summary = [formatSummary({ ...report, problems: fresh.map((f) => asLeveled(f)) }, cwd), ...notes.map((note) => `  ${note}`)].join("\n");
  const formatted = args.format === "sarif" ? toSarif(found, nameOf) : args.format === "json" ? toJson(report, found, nameOf, { fixed, gone, off, excluded: [...excluded].map(nameOf) }) : [...fresh.map((f) => formatProblem(f.problem, cwd, f.level)), summary].join("\n") + "\n";
  if (args.output !== undefined) await fs.writeFile(resolvePath(cwd, args.output), formatted);
  if (args.format === "text" || args.output !== undefined) {
    for (const f of fresh) error(formatProblem(f.problem, cwd, f.level));
    log(summary);
  } else {
    log(formatted.trimEnd());
    error(summary);
  }
  return failed ? 1 : 0;
}

/** A problem as the summary counts it: a question the config makes count is a problem like any other. */
function asLeveled({ problem, level }: Leveled): CheckProblem {
  if (level === "review" || problem.review !== true) return problem;
  const { review: _, ...mistake } = problem;
  return mistake;
}

/** Several projects' reports as one: a file in two of them is checked in each, and a problem both find is one. */
function merge(reports: readonly CheckReport[]): CheckReport {
  const once = <T>(items: readonly T[], keyOf: (item: T) => string): T[] => [...new Map(items.map((item) => [keyOf(item), item])).values()];
  const at = (p: { readonly file: string; readonly line: number; readonly column: number }): string => `${p.file}:${p.line}:${p.column}`;
  const [only] = reports;
  if (only !== undefined && reports.length === 1) return only;
  return {
    problems: once(reports.flatMap((r) => r.problems), (p) => `${at(p)} ${p.message}`),
    files: [...new Set(reports.flatMap((r) => r.files))],
    unfollowed: once(reports.flatMap((r) => r.unfollowed), at),
    lookups: once(reports.flatMap((r) => r.lookups), at),
    packages: [...Map.groupBy(reports.flatMap((r) => r.packages ?? []), (p) => `${p.name} ${p.problem ?? ""}`).values()].map((same) => ({ ...same[0]!, components: [...new Set(same.flatMap((p) => p.components))].sort() })),
  };
}

function byFile(problems: readonly CheckProblem[]): Map<string, CheckProblem[]> {
  const files = new Map<string, CheckProblem[]>();
  for (const problem of problems) files.set(problem.file, [...files.get(problem.file) ?? [], problem]);
  return files;
}

/** The report for a program to read. `version` changes when something in it changes its meaning or goes away. */
function toJson(report: CheckReport, found: readonly Leveled[], nameOf: (file: string) => string, more: { readonly fixed: number; readonly gone: number; readonly off: readonly string[]; readonly excluded: readonly string[] }): string {
  const named = <T extends { readonly file: string }>(item: T): T => ({ ...item, file: nameOf(item.file) });
  return `${JSON.stringify({
    version: 1,
    errors: found.filter((f) => f.level === "error").length,
    warnings: found.filter((f) => f.level === "warning").length,
    reviews: found.filter((f) => f.level === "review").length,
    known: found.filter((f) => f.level === "known").length,
    ...more,
    problems: found.map(({ problem, level }) => ({ level, ...named(problem), ...(problem.related !== undefined && { related: problem.related.map(named) }) })),
    files: report.files.map(nameOf),
    unfollowed: report.unfollowed.map(named),
    lookups: report.lookups.map(named),
    packages: report.packages ?? [],
  }, null, 2)}\n`;
}
