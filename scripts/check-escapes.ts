/**
 * Type-escape budget (ROADMAP item 5). Counts the ways `src/core` steps
 * outside the type checker and fails when any count grows:
 *
 *   any         the `any` type, in code (comments and strings don't count)
 *   asUnknown   `as unknown as` double casts
 *   tsDirective `@ts-ignore` / `@ts-expect-error` / `@ts-nocheck` comments
 *
 *   bun run check:escapes            check against type-escapes.json
 *   bun run check:escapes --update   lower the budget to the current counts
 *   bun run check:escapes --list     print every escape with its location
 *
 *
 * The budget is a ratchet: --update never raises it. A new escape needs a
 * reason good enough to raise the number by hand in the same change, and
 * the user's agreement (see AGENTS.md).
 *
 * `any` is also banned outright everywhere else: every TypeScript file in
 * the repo (tests, scripts, benchmarks, docs, examples, the starter
 * template, evals, hooks) must have none. That rule has no budget and no
 * --update: type it, use `unknown` and narrow, or use `never` for a value
 * a test deliberately feeds past the types. `// @fia-allow` comments, which
 * switch off an accessibility rule of fia-analyzer, are banned the same way.
 */

import { readFileSync, writeFileSync } from "fs";
import { Glob } from "bun";

const BUDGET_FILE = "type-escapes.json";
const KINDS = ["any", "asUnknown", "tsDirective"] as const;
type Budgeted = (typeof KINDS)[number];
type Kind = Budgeted | "a11yAllow";
type Counts = Record<Budgeted, number>;

interface Escape {
  kind: Kind;
  file: string;
  line: number;
  text: string;
}

/**
 * Splits TypeScript source into code and comments, dropping string and
 * template literal text (but keeping the code inside `${...}`). Good enough
 * for counting tokens; regex literals are rare in src/core and contain no
 * `any`.
 */
export function splitSource(source: string): { code: string; comments: { text: string; offset: number }[] } {
  let code = "";
  const comments: { text: string; offset: number }[] = [];
  const templateDepth: number[] = []; // brace depth at each open `${`
  let braces = 0;
  let i = 0;
  const n = source.length;
  while (i < n) {
    const c = source[i]!;
    const next = source[i + 1];
    if (c === "/" && next === "/") {
      const end = source.indexOf("\n", i);
      const stop = end === -1 ? n : end;
      comments.push({ text: source.slice(i, stop), offset: i });
      code += " ".repeat(stop - i);
      i = stop;
    } else if (c === "/" && next === "*") {
      const end = source.indexOf("*/", i + 2);
      const stop = end === -1 ? n : end + 2;
      comments.push({ text: source.slice(i, stop), offset: i });
      code += source.slice(i, stop).replace(/[^\n]/g, " ");
      i = stop;
    } else if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < n && source[j] !== c && source[j] !== "\n") j += source[j] === "\\" ? 2 : 1;
      code += c + " ".repeat(Math.max(0, j - i - 1)) + c;
      i = j + 1;
    } else if (c === "`" || (c === "}" && templateDepth.length > 0 && templateDepth[templateDepth.length - 1] === braces)) {
      // Template text runs until the closing backtick or the next `${`
      if (c === "}") templateDepth.pop();
      let j = i + 1;
      while (j < n && source[j] !== "`" && !(source[j] === "$" && source[j + 1] === "{")) j += source[j] === "\\" ? 2 : 1;
      code += c + source.slice(i + 1, j).replace(/[^\n]/g, " ");
      if (source[j] === "$") {
        templateDepth.push(braces);
        code += "${";
        i = j + 2;
      } else {
        code += "`";
        i = j + 1;
      }
    } else {
      if (c === "{") braces++;
      else if (c === "}") braces--;
      code += c;
      i++;
    }
  }
  return { code, comments };
}

const ANY = new RegExp("(?<![\\w$.])any(?![\\w$])", "g");

const lineOf = (source: string, offset: number) => source.slice(0, offset).split("\n").length;

export function findEscapes(file: string, source: string): Escape[] {
  const { code, comments } = splitSource(source);
  const found: Escape[] = [];
  const lines = source.split("\n");
  const add = (kind: Kind, offset: number) => {
    const line = lineOf(source, offset);
    found.push({ kind, file, line, text: lines[line - 1]!.trim() });
  };
  // Built from a string: as a regex literal, this line would count itself
  for (const m of code.matchAll(ANY)) add("any", m.index);
  for (const m of code.matchAll(/\bas\s+unknown\s+as\b/g)) add("asUnknown", m.index);
  for (const c of comments) {
    for (const m of c.text.matchAll(/@ts-(ignore|expect-error|nocheck)\b/g)) add("tsDirective", c.offset + m.index);
    // Only as fia-analyzer reads it: alone on its line, with nothing before it in the comment
    if (/^\/\/\s*@fia-allow\b/.test(c.text)) add("a11yAllow", c.offset);
  }
  return found;
}

export function scan(root = "src/core"): Escape[] {
  const escapes: Escape[] = [];
  for (const file of new Glob(`${root}/**/*.ts`).scanSync()) {
    if (file.endsWith(".test.ts") || file.includes(":")) continue; // tests may cast; skip WSL metadata
    escapes.push(...findEscapes(file, readFileSync(file, "utf8")));
  }
  return escapes.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
}

/** Folders that hold no TypeScript of ours: dependencies and build output. */
const NOT_OURS = /^docs\/|(?:^|\/)(?:node_modules|dist|coverage|benchmark_repo)\//;

/** Every `any` and `@fia-allow` in every TypeScript file of the repo (tests included). Must be empty. */
export function scanEverywhere(): Escape[] {
  const found: Escape[] = [];
  for (const file of new Glob("**/*.{ts,mts,cts,tsx}").scanSync({ dot: true })) {
    if (NOT_OURS.test(file) || file.includes(":")) continue;
    found.push(...findEscapes(file, readFileSync(file, "utf8")).filter((e) => e.kind === "any" || e.kind === "a11yAllow"));
  }
  return found.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
}

if (import.meta.main) {
  const update = process.argv.includes("--update");
  const list = process.argv.includes("--list");
  const escapes = scan();
  const counts = Object.fromEntries(KINDS.map((k) => [k, escapes.filter((e) => e.kind === k).length])) as Counts;
  const budget = JSON.parse(readFileSync(BUDGET_FILE, "utf8")) as Counts;

  if (list) {
    for (const e of escapes) console.log(`${e.kind.padEnd(11)} ${e.file}:${e.line}  ${e.text}`);
    console.log();
  }

  let failed = false;
  for (const kind of KINDS) {
    const over = counts[kind] > budget[kind];
    if (over) failed = true;
    const note = counts[kind] < budget[kind] ? `  (below budget: run --update to lock in ${counts[kind]})` : "";
    console.log(`${over ? "FAIL" : "ok  "} ${kind.padEnd(11)} ${String(counts[kind]).padStart(3)} / ${budget[kind]}${note}`);
  }

  if (update) {
    const lowered = Object.fromEntries(KINDS.map((k) => [k, Math.min(counts[k], budget[k])])) as Counts;
    writeFileSync(BUDGET_FILE, JSON.stringify(lowered, null, 2) + "\n");
    console.log("\ncheck:escapes: budget updated (it only goes down)");
  }
  const banned: Readonly<Record<string, string>> = {
    ["any"]: "Give it a real type, use `unknown` and narrow it, or `never` for a value a test deliberately passes past the types.",
    a11yAllow: "Make the element accessible, or teach fia-analyzer to see that it is.",
  };
  const everywhere = scanEverywhere();
  for (const kind of ["any", "a11yAllow"] as const) {
    const at = everywhere.filter((e) => e.kind === kind);
    console.log(`${at.length > 0 ? "FAIL" : "ok  "} ${`${kind} (repo)`.padEnd(16)} ${String(at.length).padStart(3)} / 0`);
    if (at.length === 0) continue;
    for (const e of at) console.error(`  ${e.file}:${e.line}  ${e.text}`);
    console.error(`\ncheck:escapes: ${kind === "any" ? "`any`" : "`@fia-allow`"} is banned in every file of this repo, with no budget. ${banned[kind]}`);
    process.exitCode = 1;
  }

  if (failed) {
    console.error(
      "\ncheck:escapes: src/core gained a type escape. Find it with `bun run check:escapes --list` " +
        "and type it properly; raising type-escapes.json needs a stated reason and the user's agreement.",
    );
    process.exit(1);
  }
}
