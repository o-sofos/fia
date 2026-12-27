/**
 * Data the docs build (scripts/build-docs.ts) computes from the repository
 * and injects as the `__SITE__` global, so the site never hard-codes facts
 * that live elsewhere: the version (jsr.json), size budgets
 * (size-limits.json) and demo sources. The API reference (JSDoc in
 * src/core) is written next to the site as api.md instead, and the site
 * fetches it when someone opens it: most visits never need it.
 */

export interface ApiParam {
  name: string;
  doc: string;
}

export type ApiKind = "function" | "const" | "type" | "interface" | "class" | "element";

export interface ApiEntry {
  name: string;
  kind: ApiKind;
  /** Reference section, from the declaring module */
  category: string;
  /** Entry points that export it: "fia", "fia/signals", … */
  from: string[];
  /** Declaration(s) as written in the source; overloads one per line */
  signature: string;
  /** JSDoc description (Markdown) */
  doc: string;
  params: ApiParam[];
  returns: string;
  examples: string[];
  deprecated: string | null;
  /** Repository path and line, e.g. src/core/mount.ts#L29 */
  source: string;
}

/** js-framework-benchmark results: bench/frameworks/results.ts computes them from the raw samples */
export interface FrameworkBenchmark {
  /** Day of the run, YYYY-MM-DD */
  date: string;
  /** Chrome's major version */
  chrome: string;
  cpu: string;
  /** Timed runs per framework and test */
  samples: number;
  /** `score`: how many times the fastest framework's time it takes, over all tests; 1 is the fastest in every test */
  frameworks: { name: string; version: string; score: number }[];
  /** Median milliseconds per test, in the order of `frameworks` */
  tests: { name: string; ms: number[] }[];
}

export interface SiteData {
  version: string;
  repo: string;
  /** Gzip budgets from size-limits.json, enforced in CI */
  sizes: { name: string; gzip: number }[];
  /** Kinds of mistakes found before the code runs: the compiler and fia-analyzer rows in the errors page's "What catches each code" table */
  caught: { all: number; accessibility: number };
  benchmark: FrameworkBenchmark;
  /** Demo name → its source file, shown next to the live demo */
  demos: Record<string, string>;
}
