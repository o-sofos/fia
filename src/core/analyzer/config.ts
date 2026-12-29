/**
 * `fia-analyzer.json`: what the `fia-analyzer` command and the editor check,
 * and how strictly. A mistake in the file is an error, never a setting that is
 * quietly left out: a misspelt key would otherwise look like a passing check.
 */

import { err, ok, type Result } from "../result/result";
import { isCode, type CheckCode } from "./codes";
import { REVIEW } from "./review";

/** The config's file name; its paths are relative to the folder it is in. */
export const CONFIG_FILE = "fia-analyzer.json";

/** How much a code counts: `"error"` fails the check, `"warning"` is only printed, `"off"` isn't reported. */
export type CheckLevel = "error" | "warning" | "off";

/** What `fia-analyzer.json` may say. */
export interface CheckConfig {
  /** The tsconfigs to check. Default `["tsconfig.json"]`. */
  readonly projects?: readonly string[];
  /** Files to leave out: paths, folders, or patterns with `*`, `**` and `?`. */
  readonly exclude?: readonly string[];
  /** `"proven"`: report only the accessibility mistakes the source proves. Default `"strict"`. */
  readonly accessibility?: "strict" | "proven";
  /** `true`: also ask about what only a person can judge (W276 to W289). The questions never fail the check. Default `false`. */
  readonly review?: boolean;
  /** `false`: allow `throw`, `try`/`catch` and the DOM's own lookups. Default `true`. */
  readonly strictErrors?: boolean;
  /** The HTML files the app is mounted into, for `query()` (W124). */
  readonly pages?: readonly string[];
  /**
   * For a package of components: the TypeScript file of each entry point, for
   * `--components`. Default: the `exports` of `jsr.json`, `deno.json` or
   * `package.json`, where they name TypeScript files.
   */
  readonly components?: Readonly<Record<string, string>>;
  /** The level of single codes. Every code is an error by default, but for the questions of `review`. */
  readonly rules?: Readonly<Partial<Record<CheckCode, CheckLevel>>>;
}

const isObject = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === "object" && value !== null && !Array.isArray(value);
const isLevel = (value: unknown): value is CheckLevel => value === "error" || value === "warning" || value === "off";
const isPaths = (value: unknown): value is readonly string[] => Array.isArray(value) && value.every((v) => typeof v === "string" && v !== "");

const isSource = (path: string): boolean => /\.[cm]?tsx?$/.test(path) && !/\.d\.[cm]?ts$/.test(path);

/** Entry points with the TypeScript file of each; undefined when it is something else. */
function entriesIn(value: unknown): Readonly<Record<string, string>> | undefined {
  if (!isObject(value)) return undefined;
  const entries = Object.entries(value);
  return entries.length > 0 && entries.every(([entry, path]) => (entry === "." || entry.startsWith("./")) && typeof path === "string" && isSource(path)) ? value as Readonly<Record<string, string>> : undefined;
}

/** The entry points a manifest's `exports` gives, where they are TypeScript files: a path, or one by condition. */
export function entriesOf(manifest: unknown): Readonly<Record<string, string>> {
  const found: Record<string, string> = {};
  /** The first TypeScript file of an entry: `{ "types": "./dist/index.d.ts", "source": "./src/index.ts" }`. */
  const sourceIn = (value: unknown): string | undefined => {
    if (typeof value === "string") return isSource(value) ? value : undefined;
    if (!isObject(value)) return undefined;
    for (const of of Object.values(value)) { const path = sourceIn(of); if (path !== undefined) return path; }
    return undefined;
  };
  const exports = isObject(manifest) ? manifest["exports"] : undefined;
  const all = isObject(exports) && Object.keys(exports).some((key) => key.startsWith(".")) ? exports : { ".": exports };
  for (const [entry, value] of Object.entries(all)) {
    const path = sourceIn(value);
    // (./icons/* is any number of files)
    if (path !== undefined && !entry.includes("*")) found[entry] = path;
  }
  return found;
}

/** Read a config, or say everything that is wrong with it. */
export function parseConfig(text: string): Result<CheckConfig, string> {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (e) {
    return err(`it isn't JSON: ${e instanceof Error ? e.message : String(e)}`);
  }
  if (!isObject(json)) return err("it must hold an object");
  const wrong: string[] = [];
  const rules: Partial<Record<CheckCode, CheckLevel>> = {};
  const config: { -readonly [K in keyof CheckConfig]: CheckConfig[K] } = {};
  for (const [key, value] of Object.entries(json)) {
    switch (key) {
      // For an editor's own use
      case "$schema": break;
      case "projects":
        if (isPaths(value) && value.length > 0) config.projects = value;
        else wrong.push(`"projects" must be a list of tsconfig paths, such as ["tsconfig.json"]`);
        break;
      case "exclude":
      case "pages":
        if (isPaths(value)) config[key] = value;
        else wrong.push(`"${key}" must be a list of paths`);
        break;
      case "components": {
        const entries = entriesIn(value);
        if (entries === undefined) wrong.push(`"components" must name the TypeScript file of each entry point, such as { ".": "src/index.ts" }`);
        else config.components = entries;
        break;
      }
      case "accessibility":
        if (value === "strict" || value === "proven") config.accessibility = value;
        else wrong.push(`"accessibility" must be "strict" or "proven"`);
        break;
      case "strictErrors":
      case "review":
        if (typeof value === "boolean") config[key] = value;
        else wrong.push(`"${key}" must be true or false`);
        break;
      case "rules":
        if (!isObject(value)) {
          wrong.push(`"rules" must be an object, such as { "P302": "warning" }`);
          break;
        }
        for (const [code, level] of Object.entries(value)) {
          if (!isCode(code)) wrong.push(`"rules" has "${code}", which isn't a code fia-analyzer reports`);
          else if (!isLevel(level)) wrong.push(`"rules" must set ${code} to "error", "warning" or "off"`);
          else rules[code] = level;
        }
        config.rules = rules;
        break;
      default:
        wrong.push(`"${key}" isn't a setting: there are projects, exclude, accessibility, review, strictErrors, pages, components and rules`);
    }
  }
  // It would look like a rule that is on, and never report anything
  const unasked = config.review === true ? [] : Object.entries(rules).filter(([code, level]) => isCode(code) && REVIEW.has(code) && level !== "off").map(([code]) => code);
  if (unasked.length > 0) wrong.push(`"rules" sets ${unasked.join(", ")}, which ${unasked.length === 1 ? "is a question" : "are questions"} it only asks with "review": true`);
  return wrong.length > 0 ? err(wrong.join("; ")) : ok(config);
}

/** The level of a code: a question is only a `"review"`, unless the config makes it count. */
export const levelOf = (config: CheckConfig, code: CheckCode): CheckLevel | "review" => config.rules?.[code] ?? (REVIEW.has(code) ? "review" : "error");

/** `a/./b/../c` as `a/c`, with `/` between the parts. */
export function normalize(path: string): string {
  const parts: string[] = [];
  for (const part of path.replaceAll("\\", "/").split("/")) {
    if (part === "." || (part === "" && parts.length > 0)) continue;
    if (part === ".." && parts.length > 0 && parts.at(-1) !== ".." && parts.at(-1) !== "") parts.pop();
    else parts.push(part);
  }
  return parts.join("/");
}

/** A path from a folder's point of view; an absolute path stays as it is. */
export const resolvePath = (folder: string, path: string): string => normalize(/^(?:[/\\]|[A-Za-z]:)/.test(path) ? path : `${folder}/${path}`);

/** A path as people read it: from the folder, when it is in it. */
export const relativeTo = (folder: string, path: string): string => (path.startsWith(`${folder}/`) ? path.slice(folder.length + 1) : path);

/** Whether `exclude` leaves a file out. `folder` is the one the config is in, and both are absolute. */
export function excludes(patterns: readonly string[], folder: string): (file: string) => boolean {
  const tests = patterns.map((pattern) => {
    const source = resolvePath(folder, pattern).replace(/\/$/, "").replace(/\*\*\/|\*\*|[*?]|[.+^${}()|[\]\\]/g, (part) => {
      switch (part) {
        case "**/": return "(?:.*/)?";
        case "**": return ".*";
        case "*": return "[^/]*";
        case "?": return "[^/]";
        default: return `\\${part}`;
      }
    });
    // A folder stands for everything in it
    return new RegExp(`^${source}(?:/.*)?$`);
  });
  return (file) => tests.some((test) => test.test(file));
}
