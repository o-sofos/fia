/**
 * Reads results.json, the samples run.ts took. The landing page's chart and
 * table are computed here from those samples, so no figure is ever typed in by
 * hand. Print them with:
 *
 *   bun bench/frameworks/results.ts
 */

import type { FrameworkBenchmark } from "../../src/docs/site-data";

/**
 * The frameworks compared, by their folder in js-framework-benchmark's
 * frameworks/keyed: each one's current release, set up the way its own docs
 * start an app, and Solid 1 as well, since Solid 2 is only weeks old
 */
export const FRAMEWORKS = [
  { directory: "vanillajs", name: "Vanilla JS" },
  { directory: "fia", name: "Fia" },
  { directory: "solid-next", name: "Solid" },
  { directory: "solid", name: "Solid" },
  { directory: "svelte", name: "Svelte" },
  { directory: "vue", name: "Vue" },
  { directory: "react-hooks", name: "React" },
  { directory: "angular-cf-signals-nozone", name: "Angular" },
] as const;

interface Timing {
  median: number;
  values: number[];
}

/** A result file exactly as the harness writes it (the fields read here) */
export interface HarnessRecord {
  /** e.g. "solid-v1.9.21-keyed" */
  framework: string;
  /** e.g. "01_run1k" */
  benchmark: string;
  values: { total: Timing; script: Timing; paint: Timing };
}

export interface Results {
  startedAt: string;
  finishedAt: string;
  /** js-framework-benchmark commit */
  harness: string;
  chrome: string;
  headless: boolean;
  cpu: string;
  memoryGb: number;
  os: string;
  samplesPerPass: number;
  passes: { startedAt: string; loadBefore: number[]; records: HarnessRecord[] }[];
}

/**
 * The nine CPU tests, with the weights js-framework-benchmark's results page
 * gives them (computeGeometricMean in webdriver-ts-results/src/Common.ts)
 */
const TESTS = [
  { id: "01_run1k", name: "Create 1,000 rows", weight: 0.64280248137063 },
  { id: "02_replace1k", name: "Replace 1,000 rows", weight: 0.5607178150466176 },
  { id: "03_update10th1k_x16", name: "Update every 10th row", weight: 0.5643800750716564 },
  { id: "04_select1k", name: "Select a row", weight: 0.1925635870170522 },
  { id: "05_swap1k", name: "Swap two rows", weight: 0.13200612879341714 },
  { id: "06_remove-one-1k", name: "Remove a row", weight: 0.5277091212292658 },
  { id: "07_create10k", name: "Create 10,000 rows", weight: 0.5644449600965534 },
  { id: "08_create1k-after1k_x2", name: "Add 1,000 rows to 1,000", weight: 0.5508359820582848 },
  { id: "09_clear1k_x8", name: "Clear 1,000 rows", weight: 0.4225836631419211 },
];

export function median(values: readonly number[]): number {
  const sorted = values.toSorted((a, b) => a - b);
  const middle = sorted.length >> 1;
  const upper = sorted[middle];
  if (upper === undefined) throw new Error("no samples");
  return sorted.length % 2 === 0 ? (sorted[middle - 1]! + upper) / 2 : upper;
}

/** Every sample of one framework in one test, from all passes */
function samples(results: Results, directory: string, test: string): number[] {
  return results.passes.flatMap(({ records }) => {
    const record = records.find((r) => r.benchmark === test && r.framework.replace(/(-v[\d.]+)?-keyed$/, "") === directory);
    if (!record) throw new Error(`results.json has no ${directory} ${test}`);
    return record.values.total.values;
  });
}

/**
 * The score as js-framework-benchmark computes it: each test's median total
 * time divided by the fastest framework's, then the weighted geometric mean.
 */
export function summarize(results: Results): FrameworkBenchmark {
  const tests = TESTS.map(({ id, name, weight }) => ({ name, weight, ms: FRAMEWORKS.map(({ directory }) => median(samples(results, directory, id))) }));
  const totalWeight = tests.reduce((sum, { weight }) => sum + weight, 0);
  const frameworks = FRAMEWORKS.map(({ directory, name }, i) => ({
    name,
    version: results.passes[0]?.records.find((r) => r.framework.startsWith(`${directory}-v`))?.framework.match(/-v([\d.]+)-keyed$/)?.[1] ?? "",
    score: Math.exp(tests.reduce((sum, { weight, ms }) => sum + weight * Math.log(ms[i]! / Math.min(...ms)), 0) / totalWeight),
  }));
  return {
    date: results.finishedAt.slice(0, 10),
    chrome: results.chrome.match(/\d+/)?.[0] ?? results.chrome,
    cpu: results.cpu,
    samples: results.passes.length * results.samplesPerPass,
    frameworks,
    tests: tests.map(({ name, ms }) => ({ name, ms })),
  };
}

if (import.meta.main) {
  const results = (await Bun.file(new URL("results.json", import.meta.url)).json()) as Results;
  const { frameworks, tests } = summarize(results);
  const label = ({ name, version }: { name: string; version: string }) => `${name} ${version}`.trim();
  console.table(Object.fromEntries(tests.map(({ name, ms }) => [name, Object.fromEntries(ms.map((value, i) => [label(frameworks[i]!), value.toFixed(1)]))])));
  // One score per pass as well: how far they are apart is how far to trust the last digit
  const perPass = results.passes.map((pass) => summarize({ ...results, passes: [pass] }).frameworks);
  console.table(Object.fromEntries(frameworks.map((framework, i) => [label(framework), { score: framework.score.toFixed(3), ...Object.fromEntries(perPass.map((f, n) => [`pass ${n + 1}`, f[i]!.score.toFixed(3)])) }])));
}
