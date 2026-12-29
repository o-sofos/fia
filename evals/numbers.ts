/**
 * The numbers measured for each release: what a results file holds
 * (evals/numbers/<version>.json, written by measure.ts) and what follows from
 * it. The docs page's tables are made here, so no figure is typed in by hand.
 */

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { KINDS, type Kind } from "./mistakes";

/** The docs page that shows the newest release's numbers. */
export const PAGE = join(import.meta.dir, "../src/docs/content/measured.md");
const FOLDER = join(import.meta.dir, "numbers");

/**
 * What became of a planted mistake:
 *
 * - `compiler`: TypeScript rejects it.
 * - `analyzer`: it type-checks, `fia-analyzer` reports it, and the app breaks when run.
 * - `unconfirmed`: `fia-analyzer` reports it, but nothing went wrong when the app ran.
 * - `missed`: neither reports it, and the app breaks when run.
 * - `harmless`: neither reports it, and nothing went wrong when the app ran.
 */
export type Outcome = "compiler" | "analyzer" | "unconfirmed" | "missed" | "harmless";

/** One planted mistake that a reader may want to check. */
export interface PlantedResult {
  readonly app: string;
  readonly kind: Kind;
  readonly outcome: Outcome;
  readonly line: number;
  readonly was: string;
  readonly now: string;
  /** The codes `fia-analyzer` reported. */
  readonly reported: readonly string[];
  /** The codes Fia raised while the app ran. */
  readonly raised: readonly string[];
}

/** `fia-analyzer` over one real app: a project that works. */
export interface RealApp {
  readonly name: string;
  readonly files: number;
  readonly lines: number;
  /** The codes it reported. */
  readonly problems: readonly string[];
  /** Calls whose source or size kept it from seeing what they render. */
  readonly notSeen: number;
  /** One check of the whole project, from nothing, with the compiler's start. */
  readonly seconds: number;
}

/** A results file. */
export interface Numbers {
  readonly version: string;
  /** Day of the run, YYYY-MM-DD. */
  readonly date: string;
  readonly typescript: string;
  readonly cpu: string;
  readonly apps: readonly RealApp[];
  /** The reference apps something was reported in before any mistake was planted: by `fia-analyzer`, or by Fia as they ran. */
  readonly wrong: readonly { readonly app: string; readonly reported: readonly string[]; readonly raised: readonly string[] }[];
  /** Every mistake planted, in order of app, kind and line. */
  readonly planted: readonly PlantedResult[];
}

type Tally = Record<Outcome, number>;

function tally(planted: readonly PlantedResult[]): Tally {
  const count: Tally = { compiler: 0, analyzer: 0, unconfirmed: 0, missed: 0, harmless: 0 };
  for (const { outcome } of planted) count[outcome]++;
  return count;
}

/** The kinds that were planted at least once, with their results. */
function byKind(planted: readonly PlantedResult[]): { readonly kind: Kind; readonly title: string; readonly count: Tally }[] {
  return (Object.keys(KINDS) as Kind[]).flatMap((kind) => {
    const own = planted.filter((p) => p.kind === kind);
    return own.length === 0 ? [] : [{ kind, title: KINDS[kind], count: tally(own) }];
  });
}

/** The results files' versions, newest first. */
export const versions = (): string[] =>
  readdirSync(FOLDER).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)).sort((a, b) => Bun.semver.order(b, a));

export const read = (version: string): Numbers => JSON.parse(readFileSync(join(FOLDER, `${version}.json`), "utf8")) as Numbers;

/** The numbers of the newest release measured. */
export function newest(): Numbers {
  const [version] = versions();
  if (version === undefined) throw new Error("no release has been measured: run `bun run measure`");
  return read(version);
}

/** A results file's text: one mistake per line, so a diff shows which ones changed. */
export function stringify({ planted, ...rest }: Numbers): string {
  const head = JSON.stringify(rest, null, 2).slice(0, -2);
  return `${head},\n  "planted": [\n${planted.map((p) => `    ${JSON.stringify(p)}`).join(",\n")}\n  ]\n}`;
}

const cell = (text: string): string => text.replaceAll("|", "\\|");
const percent = (part: number, whole: number): string => `${Math.round((part / whole) * 100)}%`;

/** The numbers as Markdown: what the docs page shows. */
export function report({ version, date, typescript, cpu, apps, wrong, planted }: Numbers): string {
  const all = tally(planted);
  const caught = all.compiler + all.analyzer;
  const broken = caught + all.missed;
  const seen = planted.filter((p) => p.outcome === "missed" && p.raised.length > 0).length;
  const row = (title: string, c: Tally): string => `| ${cell(title)} | ${c.compiler} | ${c.analyzer + c.unconfirmed} | ${c.missed} | ${c.harmless} |`;
  return [
    `Fia ${version}, TypeScript ${typescript}, measured on ${date}.`,
    "",
    `**${planted.length} mistakes planted. ${all.compiler} didn't compile, \`fia-analyzer\` reported ${all.analyzer + all.unconfirmed} more, and ${all.missed} broke the app with no warning.** So ${percent(caught, broken)} of the mistakes that break an app were caught before it ran. Of the ones that compile, \`fia-analyzer\` caught ${percent(all.analyzer, all.analyzer + all.missed)}.`,
    "",
    "How many of each kind TypeScript rejected, `fia-analyzer` reported, and both missed:",
    "",
    "| Mistake | TypeScript | `fia-analyzer` | Missed | No effect |",
    "|---|---|---|---|---|",
    ...byKind(planted).map(({ title, count }) => row(title, count)),
    row("All", all),
    "",
    `Of the ${all.missed} missed, Fia noticed ${seen} itself once the app ran, with \`fia/dev\` or the accessibility audit. The other ${all.missed - seen} showed only in the app's own tests.`,
    ...(all.unconfirmed === 0 ? [] : ["", `For ${all.unconfirmed} of the mistakes reported, nothing went wrong when the app ran. The codes reported there: ${[...new Set(planted.filter((p) => p.outcome === "unconfirmed").flatMap((p) => p.reported))].sort().join(", ")}.`]),
    "",
    "`fia-analyzer` on apps that work:",
    "",
    "| App | Files | Lines | Problems reported | Calls it couldn't follow | Time |",
    "|---|---|---|---|---|---|",
    ...apps.map((a) => `| ${cell(a.name)} | ${a.files} | ${a.lines.toLocaleString("en-US")} | ${a.problems.length} | ${a.notSeen} | ${a.seconds.toFixed(1)} s |`),
    "",
    `Times are for one check from nothing, on ${cpu}.`,
    "",
    wrong.length === 0
      ? "In the six small apps, before any mistake was planted, nothing was reported either."
      : `Reported wrongly in the six small apps, before any mistake was planted: ${wrong.map(({ app, reported, raised }) => `${[...reported.map((c) => `${c} by \`fia-analyzer\``), ...raised.map((c) => `${c} by Fia as the app ran`)].join(", ")} (the \`${app}\` app)`).join("; ")}.`,
  ].join("\n");
}

const [START, END] = ["<!-- numbers: written by `bun run measure` -->", "<!-- /numbers -->"];

/** `page` with the numbers between its two markers. */
export function withReport(page: string, numbers: Numbers): string {
  const [from, to] = [page.indexOf(START), page.indexOf(END)];
  if (from === -1 || to < from) throw new Error(`${PAGE} has lost the comments its tables go between`);
  return `${page.slice(0, from + START.length)}\n\n${report(numbers)}\n\n${page.slice(to)}`;
}
