/**
 * The baseline: the problems a project had when it started to use
 * `fia-analyzer`, so that only new ones fail the check. A problem is known by
 * its file, its code and the first line of the source it is about, not by its
 * line number, so it stays known when the code around it moves.
 */

import type { CheckProblem } from "./analyzer";
import { err, ok, type Result } from "../result/result";

/** The file it is kept in, next to the config. */
export const BASELINE_FILE = "fia-analyzer.baseline.json";

/** How often each problem (`W104 count.value`) is known, by file. */
export type Baseline = Readonly<Record<string, Readonly<Record<string, number>>>>;

const MAX_TEXT = 100;

/** What a problem is known by in its file: its code and the first line of the source it is about. */
export function keyOf(problem: CheckProblem, source: string): string {
  const line = source.split(/\r\n|[\n\r\u2028\u2029]/)[problem.line - 1] ?? "";
  const text = line.slice(problem.column - 1, problem.endLine === problem.line ? problem.endColumn - 1 : undefined).trim().replace(/\s+/g, " ");
  return `${problem.code} ${text.length > MAX_TEXT ? text.slice(0, MAX_TEXT) : text}`;
}

/** Read a baseline, or say what is wrong with it. */
export function parseBaseline(text: string): Result<Baseline, string> {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (e) {
    return err(`it isn't JSON: ${e instanceof Error ? e.message : String(e)}`);
  }
  const object = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === "object" && value !== null && !Array.isArray(value);
  if (!object(json) || json["version"] !== 1 || !object(json["problems"])) return err("it isn't a baseline this version can read");
  const known: Record<string, Record<string, number>> = {};
  for (const [file, problems] of Object.entries(json["problems"])) {
    if (!object(problems)) return err(`"${file}" must hold an object`);
    const counts: Record<string, number> = {};
    for (const [key, count] of Object.entries(problems)) {
      if (typeof count !== "number" || !Number.isInteger(count) || count < 1) return err(`"${key}" in "${file}" must be a count`);
      counts[key] = count;
    }
    known[file] = counts;
  }
  return ok(known);
}

/** The problems, by file (as `nameOf` gives it) and key. */
function group(problems: readonly CheckProblem[], nameOf: (file: string) => string, sourceOf: (file: string) => string): Map<string, Map<string, CheckProblem[]>> {
  const files = new Map<string, Map<string, CheckProblem[]>>();
  for (const problem of problems) {
    const name = nameOf(problem.file);
    const keys = files.get(name) ?? new Map<string, CheckProblem[]>();
    files.set(name, keys);
    const key = keyOf(problem, sourceOf(problem.file));
    keys.set(key, [...keys.get(key) ?? [], problem]);
  }
  return files;
}

/** The text of a baseline of these problems: sorted, so that a change to it is a small diff. */
export function writeBaseline(problems: readonly CheckProblem[], nameOf: (file: string) => string, sourceOf: (file: string) => string): string {
  const sorted = <T>(entries: Iterable<readonly [string, T]>): (readonly [string, T])[] => [...entries].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const known = Object.fromEntries(sorted(group(problems, nameOf, sourceOf)).map(([file, keys]) =>
    [file, Object.fromEntries(sorted(keys).map(([key, same]) => [key, same.length]))]));
  return `${JSON.stringify({ version: 1, problems: known }, null, 2)}\n`;
}

/**
 * Which problems a baseline knows, and how many of its own are gone. When there
 * are more of one kind than it knows, all of them are new: nothing says which
 * one was added.
 */
export function compare(baseline: Baseline, problems: readonly CheckProblem[], nameOf: (file: string) => string, sourceOf: (file: string) => string): { readonly known: ReadonlySet<CheckProblem>; readonly gone: number } {
  const now = group(problems, nameOf, sourceOf);
  const known = new Set<CheckProblem>();
  let gone = 0;
  for (const [file, keys] of Object.entries(baseline)) {
    for (const [key, count] of Object.entries(keys)) {
      const same = now.get(file)?.get(key) ?? [];
      if (same.length <= count) for (const problem of same) known.add(problem);
      gone += Math.max(0, count - same.length);
    }
  }
  return { known, gone };
}
