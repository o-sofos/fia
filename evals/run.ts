/**
 * Agent eval suite: how often does a coding agent, given only Fia's
 * published docs, build a working app? See evals/README.md.
 *
 *   bun evals/run.ts --reference                       # the gate: reference solutions pass
 *   bun evals/run.ts --agent 'claude -p {prompt}'      # score an agent
 *     [--task todo] [--runs 3] [--timeout 20] [--published] [--keep] [--out evals/results]
 *
 * For each task and run: scaffold the starter template into a fresh
 * directory (linked to this checkout, or with --published installed from
 * JSR), remove its sample app, put the task's TASK.md in, and run the agent
 * command there. Then score the result: the hidden acceptance checks (with
 * the published test harness), the strict type-check, the agent's own tests,
 * and type escapes in its code.
 */

import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { scaffold } from "../create-fia/index.js";
import { findEscapes } from "../scripts/check-escapes";
import { ROOT, linkedApp, sh } from "../scripts/lib/workspace";

const TASKS_DIR = join(import.meta.dir, "tasks");
const PROMPT = "Complete the task described in TASK.md in this directory. Work only in this directory.";

interface Score {
  task: string;
  run: number;
  /** All hidden checks pass, the type-check passes and there are no type escapes. */
  pass: boolean;
  checks: { passed: number; failed: number };
  typecheck: boolean;
  ownTests: boolean;
  escapes: number;
  seconds: number;
  /** Failure output, trimmed, for reading why. */
  notes: string;
}

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? undefined : process.argv[i + 1];
}
const flag = (name: string) => process.argv.includes(`--${name}`);

const reference = flag("reference");
const agent = arg("agent");
const runs = Number(arg("runs") ?? 1);
const timeoutMin = Number(arg("timeout") ?? 20);
const only = arg("task");
const keep = flag("keep");
const published = flag("published");

if (!reference && !agent) {
  console.error("Pass --reference (check the tasks) or --agent '<command with {prompt}>' (score an agent). See evals/README.md.");
  process.exit(2);
}

const tasks = readdirSync(TASKS_DIR, { withFileTypes: true })
  .filter((e) => e.isDirectory() && (!only || e.name === only))
  .map((e) => e.name)
  .sort();
if (tasks.length === 0) {
  console.error(`No task named ${only}. Tasks: ${readdirSync(TASKS_DIR).join(", ")}`);
  process.exit(2);
}

function shellQuote(s: string): string {
  return `'${s.replaceAll("'", `'\\''`)}'`;
}

/** Counts from bun test's summary lines (" 3 pass", " 1 fail"). */
function counts(out: string): { passed: number; failed: number } {
  const passed = Number(/^\s*(\d+) pass/m.exec(out)?.[1] ?? 0);
  const failed = Number(/^\s*(\d+) fail/m.exec(out)?.[1] ?? 0);
  return { passed, failed };
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = join(dir, e.name);
    if (e.isDirectory()) return e.name === "__eval__" ? [] : sourceFiles(full);
    return /\.ts$/.test(e.name) ? [full] : [];
  });
}

function workspace(task: string, run: number): string {
  const dir = join(mkdtempSync(join(tmpdir(), `fia-eval-${task}-${run}-`)), "app");
  if (published) {
    scaffold(dir);
    const install = sh(["bun", "install"], dir);
    if (!install.ok) throw new Error(`bun install failed:\n${install.out}`);
  } else {
    linkedApp(dir);
  }
  // The sample app would give the todo task away; each task brings its own
  rmSync(join(dir, "src/App.ts"));
  rmSync(join(dir, "src/App.test.ts"));
  cpSync(join(TASKS_DIR, task, "TASK.md"), join(dir, "TASK.md"));
  return dir;
}

async function solve(dir: string, task: string): Promise<string> {
  if (reference) {
    cpSync(join(TASKS_DIR, task, "reference.ts"), join(dir, "src/App.ts"));
    // The reference doesn't wire up main.ts (the task asks agents to); keep it compiling
    writeFileSync(join(dir, "src/main.ts"), 'export { App } from "./App";\n');
    return "";
  }
  const cmd = agent!.replaceAll("{prompt}", shellQuote(PROMPT)).replaceAll("{dir}", shellQuote(dir));
  const proc = Bun.spawn(["sh", "-c", cmd], { cwd: dir, stdout: "pipe", stderr: "pipe", env: { ...process.env, FIA_EVAL_TASK: task } });
  const timer = setTimeout(() => proc.kill(), timeoutMin * 60_000);
  const [out, err] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text()]);
  await proc.exited;
  clearTimeout(timer);
  return (out + err).slice(-4000);
}

function score(dir: string, task: string, run: number, started: number): Score {
  const notes: string[] = [];
  const hasApp = existsSync(join(dir, "src/App.ts"));
  if (!hasApp) notes.push("no src/App.ts");

  // The agent's own tests, before the hidden checks are added
  const own = sh(["bun", "test"], dir);

  // Hidden checks: copied in only now, so the agent never saw them
  const evalDir = join(dir, "src/__eval__");
  mkdirSync(evalDir, { recursive: true });
  cpSync(join(TASKS_DIR, task, "check.test.ts"), join(evalDir, "check.test.ts"));
  cpSync(join(TASKS_DIR, "check-helpers.ts"), join(evalDir, "check-helpers.ts"));
  const hidden = sh(["bun", "test", "src/__eval__"], dir);
  const checks = counts(hidden.out);
  if (!hidden.ok) notes.push(hidden.out.trim().split("\n").slice(-40).join("\n"));

  // Strict type-check, the hidden checks included: they type the App contract
  const tsc = sh([join(ROOT, "node_modules/.bin/tsc"), "--noEmit", "--pretty", "false", "-p", "."], dir);
  if (!tsc.ok) notes.push(tsc.out.trim().split("\n").slice(0, 20).join("\n"));

  const escapes = sourceFiles(join(dir, "src")).reduce(
    (n, f) => n + findEscapes(relative(dir, f), readFileSync(f, "utf8")).length,
    0,
  );
  if (escapes > 0) notes.push(`${escapes} type escape(s) (any, as unknown as, @ts-)`);

  return {
    task,
    run,
    pass: hasApp && hidden.ok && checks.failed === 0 && checks.passed > 0 && tsc.ok && escapes === 0,
    checks,
    typecheck: tsc.ok,
    ownTests: own.ok,
    escapes,
    seconds: Math.round((Date.now() - started) / 1000),
    notes: notes.join("\n\n").slice(0, 6000),
  };
}

const scores: Score[] = [];
for (const task of tasks) {
  for (let run = 1; run <= (reference ? 1 : runs); run++) {
    const started = Date.now();
    const dir = workspace(task, run);
    try {
      const transcript = await solve(dir, task);
      const s = score(dir, task, run, started);
      if (!s.pass && transcript) s.notes = `${s.notes}\n\nagent output (tail):\n${transcript}`.trim();
      scores.push(s);
      const mark = s.pass ? "✓" : "✗";
      console.log(`${mark} ${task} #${run}: checks ${s.checks.passed}/${s.checks.passed + s.checks.failed}, types ${s.typecheck ? "ok" : "fail"}, own tests ${s.ownTests ? "ok" : "fail"}, escapes ${s.escapes} (${s.seconds}s)${keep ? `  ${dir}` : ""}`);
      if (!s.pass) console.log(`  ${s.notes.replaceAll("\n", "\n  ")}`);
    } finally {
      if (!keep) rmSync(join(dir, ".."), { recursive: true, force: true });
    }
  }
}

const passed = scores.filter((s) => s.pass).length;
console.log(`\n${passed}/${scores.length} passed`);

if (!reference) {
  const outDir = arg("out") ?? join(import.meta.dir, "results");
  mkdirSync(outDir, { recursive: true });
  const version = JSON.parse(readFileSync(join(ROOT, "jsr.json"), "utf8")).version as string;
  const file = join(outDir, `${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
  writeFileSync(file, JSON.stringify({ version, agent, published, runs, scores }, null, 2));
  console.log(`results: ${relative(process.cwd(), file)}`);
}

// The reference run is a gate: every task must be solvable and its checks sound
if (reference && passed !== scores.length) process.exit(1);
