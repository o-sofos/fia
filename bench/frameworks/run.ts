/**
 * Runs js-framework-benchmark on Fia and the other frameworks, in Chrome, and
 * writes every sample to results.json. README.md says how to set it up.
 *
 *   bun bench/frameworks/run.ts --harness <js-framework-benchmark checkout> --chrome <path>
 *
 * The harness runs unmodified, with its own warm-ups and CPU slowdowns. The
 * samples are taken in passes over all frameworks, not all of one framework at
 * once, so a machine that warms up or gets busy slows every framework alike.
 * Nothing is dropped: a pass that fails ends the run and writes no results.
 */
import { cpSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { cpus, loadavg, release, totalmem } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { FRAMEWORKS, type HarnessRecord, type Results } from "./results";

const { values } = parseArgs({
  options: {
    harness: { type: "string", default: "benchmark_repo" },
    chrome: { type: "string", default: "/usr/bin/google-chrome" },
    passes: { type: "string", default: "3" },
    count: { type: "string", default: "5" },
    out: { type: "string", default: join(import.meta.dir, "results.json") },
  },
});

const runner = resolve(values.harness, "webdriver-ts");
const written = join(runner, "results");
const passes = Number(values.passes);
const samplesPerPass = Number(values.count);

/** Runs in the harness, where Node and Chrome are */
async function output(command: string[]): Promise<string> {
  const child = Bun.spawn(command, { cwd: runner, stdout: "pipe", stderr: "inherit" });
  const text = await new Response(child.stdout).text();
  if ((await child.exited) !== 0) throw new Error(`${command.join(" ")} failed:\n${text.slice(-3000)}`);
  return text.trim();
}

// Fia's app, built from this checkout
const app = join(import.meta.dir, "fia");
const installed = resolve(values.harness, "frameworks/keyed/fia");
const { version } = (await Bun.file(join(import.meta.dir, "../../jsr.json")).json()) as { version: string };
const build = await Bun.build({ entrypoints: [join(app, "src/main.ts")], outdir: join(installed, "dist"), minify: true, target: "browser" });
if (!build.success) throw new Error(build.logs.join("\n"));
for (const file of ["index.html", "package-lock.json"]) cpSync(join(app, file), join(installed, file));
writeFileSync(join(installed, "package.json"), (await Bun.file(join(app, "package.json")).text()).replace("{{fiaVersion}}", version));

const results: Results = {
  startedAt: new Date().toISOString(),
  finishedAt: "",
  harness: await output(["git", "rev-parse", "HEAD"]),
  chrome: await output([values.chrome, "--version"]).catch(() => output(["flatpak-spawn", "--host", values.chrome, "--version"])),
  headless: true,
  cpu: cpus()[0]?.model.trim() ?? "unknown",
  memoryGb: Math.round(totalmem() / 2 ** 30),
  os: `Linux ${release()}`,
  samplesPerPass,
  passes: [],
};

for (let pass = 1; pass <= passes; pass++) {
  // Only this pass's files may be in the folder when it is read
  rmSync(written, { recursive: true, force: true });
  mkdirSync(written);
  const loadBefore = loadavg();
  const startedAt = new Date().toISOString();
  console.log(`pass ${pass}/${passes} ${startedAt} load ${loadBefore.map((n) => n.toFixed(1)).join(" ")}`);
  const log = await output([
    "node", "dist/benchmarkRunner.js",
    "--headless", "true",
    "--chromeBinary", values.chrome,
    "--count", String(samplesPerPass),
    "--framework", ...FRAMEWORKS.map(({ directory }) => `keyed/${directory}`),
    "--benchmark", "01_", "02_", "03_", "04_", "05_", "06_", "07_", "08_", "09_",
  ]);
  writeFileSync(join(runner, `pass-${pass}.log`), log);
  const records = readdirSync(written)
    .sort()
    .map((file) => JSON.parse(readFileSync(join(written, file), "utf8")) as HarnessRecord);
  if (records.length !== FRAMEWORKS.length * 9) throw new Error(`pass ${pass}: ${records.length} result files, expected ${FRAMEWORKS.length * 9}`);
  results.passes.push({ startedAt, loadBefore, records });
  writeFileSync(join(runner, `pass-${pass}.json`), JSON.stringify(records));
}

results.finishedAt = new Date().toISOString();
writeFileSync(`${values.out}.tmp`, `${JSON.stringify(results)}\n`);
renameSync(`${values.out}.tmp`, values.out);
console.log(`wrote ${values.out}`);
