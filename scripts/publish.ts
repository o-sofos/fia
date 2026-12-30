/**
 * Publishes a Fia release across all registries in order:
 *   1. Verify version alignment (jsr.json, create-fia, vscode-fia)
 *   2. Run release gates (unless --skip-gates)
 *   3. Push tag v<version>, remind you to approve the publish run on GitHub,
 *      and wait for JSR (@fia/core) to serve <version>
 *   4. Package & publish vscode-fia to VS Code Marketplace and Open VSX
 *   5. Publish create-fia to npm
 *
 * Already-published registries at <version> are skipped automatically, so it
 * is safe to re-run after fixing auth or a transient failure.
 *
 * Usage:
 *   bun run publish:all --dry-run
 *   bun run publish:all
 *   bun run publish:all --skip-gates
 *   bun run publish:all --skip-ovsx
 */

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { err, ok, tryAsync, tryCatch, type Result } from "../src/core/result/result.ts";

const ROOT = path.resolve(import.meta.dir, "..");
const REPO = "o-sofos/fia";
/** The run waits for an approval, which has taken more than an hour. */
const JSR_WAIT_MINUTES = 180;
const REMINDER_MINUTES = 10;
const args = new Set(process.argv.slice(2));
const DRY_RUN = args.has("--dry-run");
const SKIP_GATES = args.has("--skip-gates");
const SKIP_JSR = args.has("--skip-jsr");
const SKIP_VSCE = args.has("--skip-vsce");
const SKIP_OVSX = args.has("--skip-ovsx");
const SKIP_NPM = args.has("--skip-npm");

interface VersionManifest {
  readonly version?: unknown;
}

interface JsrPackageInfo {
  readonly latestVersion?: unknown;
  readonly score?: unknown;
}

interface OpenVsxInfo {
  readonly version?: unknown;
  readonly error?: unknown;
}

/** What `vsce show --json` prints, newest version first. */
interface MarketplaceInfo {
  readonly versions?: readonly { readonly version?: unknown }[];
}

/** What GitHub's API answers for a workflow's runs, newest first. */
interface WorkflowRunsInfo {
  readonly workflow_runs?: readonly {
    readonly status?: unknown;
    readonly conclusion?: unknown;
    readonly html_url?: unknown;
  }[];
}

interface PublishRun {
  readonly status: string;
  readonly conclusion: string | null;
  readonly url: string;
}

interface StepResult {
  readonly name: string;
  readonly status: "published" | "already-live" | "dry-run" | "skipped" | "failed";
  readonly detail: string;
}

function readVersion(relPath: string): Result<string, string> {
  const full = path.join(ROOT, relPath);
  const parsed = tryCatch(
    () => JSON.parse(readFileSync(full, "utf8")) as VersionManifest,
    (e) => `Failed to read ${relPath}: ${e instanceof Error ? e.message : String(e)}`,
  );
  if (!parsed.ok) return parsed;
  if (typeof parsed.value.version !== "string" || parsed.value.version.length === 0) {
    return err(`Missing or invalid "version" in ${relPath}`);
  }
  return ok(parsed.value.version);
}

function run(cmd: readonly string[], cwd: string = ROOT): number {
  console.log(`\n$ ${cmd.join(" ")}`);
  const proc = Bun.spawnSync([...cmd], {
    cwd,
    stdin: "inherit",
    stdout: "inherit",
    stderr: "inherit",
    env: process.env,
  });
  return proc.exitCode ?? 1;
}

function capture(cmd: readonly string[], cwd: string = ROOT): { code: number; stdout: string; stderr: string } {
  const proc = Bun.spawnSync([...cmd], {
    cwd,
    stdout: "pipe",
    stderr: "pipe",
    env: process.env,
  });
  return {
    code: proc.exitCode ?? 1,
    stdout: proc.stdout.toString("utf8").trim(),
    stderr: proc.stderr.toString("utf8").trim(),
  };
}

/**
 * Uploads a version, and tells "this version is already there" from a real
 * failure. A store can hold a version it doesn't list yet, while it scans or
 * activates the upload, so the check before the upload can't see it.
 */
function upload(name: string, version: string, cmd: readonly string[], hint: string = ""): StepResult {
  console.log(`\n$ ${cmd.join(" ")}`);
  // Only stderr is read: a question on stdout must reach the terminal at once
  const proc = Bun.spawnSync([...cmd], { cwd: ROOT, stdin: "inherit", stdout: "inherit", stderr: "pipe", env: process.env });
  const errors = proc.stderr.toString("utf8");
  process.stderr.write(errors);
  if (proc.exitCode === 0) return { name, status: "published", detail: version };
  // vsce: "o-sofos.fia v1.2.3 already exists." ovsx: "Extension o-sofos.fia 1.2.3 is already published"
  if (errors.includes(`${version} already exists`) || errors.includes(`${version} is already published`)) {
    return { name, status: "already-live", detail: `${version} (uploaded before; the store may not list it yet)` };
  }
  return { name, status: "failed", detail: `exit ${proc.exitCode ?? 1}${hint}` };
}

async function getJsrStatus(): Promise<{ latestVersion: string | null; score: number | null }> {
  const result = await tryAsync(async () => {
    const res = await fetch("https://api.jsr.io/scopes/fia/packages/core");
    if (!res.ok) return { latestVersion: null, score: null };
    const data = (await res.json()) as JsrPackageInfo;
    return {
      latestVersion: typeof data.latestVersion === "string" ? data.latestVersion : null,
      score: typeof data.score === "number" ? data.score : null,
    };
  });
  return result.ok ? result.value : { latestVersion: null, score: null };
}

async function getOpenVsxVersion(): Promise<string | null> {
  const result = await tryAsync(async () => {
    const res = await fetch("https://open-vsx.org/api/o-sofos/fia");
    if (!res.ok) return null;
    const data = (await res.json()) as OpenVsxInfo;
    return typeof data.version === "string" ? data.version : null;
  });
  return result.ok ? result.value : null;
}

function getMarketplaceVersion(): string | null {
  const vsceBin = path.join(ROOT, "node_modules/.bin/vsce");
  if (!existsSync(vsceBin)) return null;
  const out = capture([vsceBin, "show", "o-sofos.fia", "--json"]);
  if (out.code !== 0) return null;
  const info = tryCatch(() => JSON.parse(out.stdout) as MarketplaceInfo | undefined);
  const version = info.ok ? info.value?.versions?.[0]?.version : undefined;
  return typeof version === "string" ? version : null;
}

function getNpmVersion(): string | null {
  const out = capture(["npm", "view", "create-fia", "version"]);
  if (out.code !== 0 || out.stdout.length === 0) return null;
  return out.stdout;
}

/** The latest run of publish.yml for a tag, or null when GitHub doesn't say (no run yet, offline, rate limit). */
async function getPublishRun(tag: string): Promise<PublishRun | null> {
  const result = await tryAsync(async () => {
    const res = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/publish.yml/runs?branch=${tag}&per_page=1`);
    if (!res.ok) return null;
    const data = (await res.json()) as WorkflowRunsInfo;
    const run = data.workflow_runs?.[0];
    if (typeof run?.status !== "string" || typeof run.html_url !== "string") return null;
    return { status: run.status, conclusion: typeof run.conclusion === "string" ? run.conclusion : null, url: run.html_url };
  });
  return result.ok ? result.value : null;
}

/**
 * Waits until JSR serves the version. The publish run starts only once someone
 * approves it on GitHub, so this says so, rings the terminal bell, and repeats
 * it while the run waits. Stops early when the run fails or is rejected.
 */
async function waitForJsr(target: string, tag: string): Promise<Result<number | null, string>> {
  const deadline = Date.now() + JSR_WAIT_MINUTES * 60_000;
  let url = `https://github.com/${REPO}/actions/workflows/publish.yml`;
  let runChecks = 0;
  let nextRunCheck = 0;
  let nextReminder = 0;
  let lastStatus = "";

  console.log(`\nThe publish run needs your approval on GitHub before it starts:\n  ${url}`);
  process.stdout.write(`Waiting up to ${JSR_WAIT_MINUTES} minutes for JSR to serve @fia/core@${target}`);
  while (Date.now() < deadline) {
    const jsr = await getJsrStatus();
    if (jsr.latestVersion === target) {
      console.log(` done (score: ${jsr.score ?? "unknown"})`);
      return ok(jsr.score);
    }

    if (Date.now() >= nextRunCheck) {
      const run = await getPublishRun(tag);
      // Often at first, for the reminder; then 40 an hour, as GitHub allows 60 without a token
      runChecks++;
      nextRunCheck = Date.now() + (runChecks < 6 ? 10_000 : 90_000);
      if (run) {
        url = run.url;
        if (run.status === "completed" && run.conclusion !== "success") {
          console.log(" stopped");
          return err(`The publish run ended with "${run.conclusion ?? "unknown"}": ${url}\nRe-run its failed jobs there, then run this again.`);
        }
        if (run.status === "waiting") {
          if (Date.now() >= nextReminder) {
            process.stdout.write(`\n\x07>>> Approve the publish run: ${url}\n`);
            nextReminder = Date.now() + REMINDER_MINUTES * 60_000;
          }
        } else if (lastStatus === "waiting") {
          process.stdout.write("\nApproved. Publishing");
        }
        lastStatus = run.status;
      }
    }

    process.stdout.write(".");
    await Bun.sleep(5000);
  }
  console.log(" timed out");
  return err(
    `JSR did not serve ${target} within ${JSR_WAIT_MINUTES} minutes. Check the publish run: ${url}\n` +
      "Once JSR has it, run this again: it continues where it stopped.",
  );
}

async function main(): Promise<Result<void, string>> {
  console.log(DRY_RUN ? "=== Fia Release Publisher (DRY RUN) ===" : "=== Fia Release Publisher ===");

  // 1. Verify versions match across all published manifests
  const jsrVersion = readVersion("jsr.json");
  if (!jsrVersion.ok) return jsrVersion;
  const templateVersion = readVersion("create-fia/package.json");
  if (!templateVersion.ok) return templateVersion;
  const vscodeVersion = readVersion("vscode-fia/package.json");
  if (!vscodeVersion.ok) return vscodeVersion;

  if (jsrVersion.value !== templateVersion.value || jsrVersion.value !== vscodeVersion.value) {
    return err(
      `Version mismatch:\n` +
        `  jsr.json:                ${jsrVersion.value}\n` +
        `  create-fia/package.json: ${templateVersion.value}\n` +
        `  vscode-fia/package.json: ${vscodeVersion.value}`,
    );
  }

  const version = jsrVersion.value;
  const tag = `v${version}`;
  console.log(`Target version: ${version} (tag ${tag})`);

  // Ensure clean working tree in live mode
  if (!DRY_RUN) {
    const status = capture(["git", "status", "--porcelain"]);
    if (status.stdout.length > 0) {
      return err(`Working tree is dirty. Commit or stash changes first:\n${status.stdout}`);
    }
  }

  // 2. Run release gates
  if (!SKIP_GATES) {
    const gates: readonly (readonly string[])[] = [
      ["bun", "run", "test:types"],
      ["bun", "run", "test:coverage"],
      ["bun", "run", "size"],
      ["bun", "run", "check:pure"],
      ["bun", "run", "check:escapes"],
      ["bun", "run", "check:publish"],
      ["bun", "run", "check:fia"],
      ["bun", "run", "check:docs"],
      ["bun", "run", "check:template"],
      ["bun", "run", "check:evals"],
      ["bun", "run", "check:vscode"],
      ["bun", "test", "src/core", "-t", "property", "--timeout", "120000"],
    ];
    if (DRY_RUN) {
      console.log(`\n[dry-run] Would run ${gates.length} release gates + fuzz (skipped in dry-run)`);
    } else {
      for (const cmd of gates) {
        const isFuzz = cmd.includes("property");
        const proc = Bun.spawnSync([...cmd], {
          cwd: ROOT,
          stdin: "inherit",
          stdout: "inherit",
          stderr: "inherit",
          env: isFuzz ? { ...process.env, FIA_FUZZ_SCALE: "20" } : process.env,
        });
        if (proc.exitCode !== 0) {
          return err(`Gate failed: ${cmd.join(" ")}`);
        }
      }
    }
  }

  const results: StepResult[] = [];

  // 3. JSR (@fia/core) via git tag v<version>
  const jsr = await getJsrStatus();
  if (SKIP_JSR) {
    results.push({ name: "JSR (@fia/core)", status: "skipped", detail: `live: ${jsr.latestVersion ?? "unknown"}` });
  } else if (jsr.latestVersion === version) {
    results.push({ name: "JSR (@fia/core)", status: "already-live", detail: `${version} (score: ${jsr.score ?? "?"})` });
  } else if (DRY_RUN) {
    results.push({
      name: "JSR (@fia/core)",
      status: "dry-run",
      detail: `would push main + ${tag} (live: ${jsr.latestVersion ?? "unknown"})`,
    });
  } else {
    const tagExists = capture(["git", "rev-parse", "-q", "--verify", `refs/tags/${tag}`]).code === 0;
    if (!tagExists) {
      if (run(["git", "tag", tag]) !== 0) return err(`Failed to create tag ${tag}`);
    }
    if (run(["git", "push", "origin", "main"]) !== 0) return err("Failed to push main");
    if (run(["git", "push", "origin", tag]) !== 0) return err(`Failed to push ${tag}`);
    const waited = await waitForJsr(version, tag);
    if (!waited.ok) return waited;
    results.push({ name: "JSR (@fia/core)", status: "published", detail: `${version} (score: ${waited.value ?? "?"})` });
  }

  // 4. VS Code Extension (package once, publish BEFORE create-fia)
  const vsixPath = path.join(ROOT, `vscode-fia/fia-${version}.vsix`);
  const needsVsix = !SKIP_VSCE || !SKIP_OVSX;
  if (needsVsix && !DRY_RUN && !existsSync(vsixPath)) {
    if (run(["bun", "run", "package:vscode"]) !== 0) {
      return err("Failed to package vscode-fia");
    }
  }

  // 4a. VS Code Marketplace
  const vsceLive = getMarketplaceVersion();
  const vsceBin = path.join(ROOT, "node_modules/.bin/vsce");
  if (SKIP_VSCE) {
    results.push({ name: "VS Code Marketplace", status: "skipped", detail: `live: ${vsceLive ?? "unknown"}` });
  } else if (vsceLive === version) {
    results.push({ name: "VS Code Marketplace", status: "already-live", detail: version });
  } else if (DRY_RUN) {
    results.push({
      name: "VS Code Marketplace",
      status: "dry-run",
      detail: `would publish vscode-fia/fia-${version}.vsix (live: ${vsceLive ?? "unknown"})`,
    });
  } else {
    results.push(
      upload("VS Code Marketplace", version, [vsceBin, "publish", "--packagePath", vsixPath], ` (run \`${vsceBin} login o-sofos\`?)`),
    );
  }

  // 4b. Open VSX
  const ovsxLive = await getOpenVsxVersion();
  if (SKIP_OVSX) {
    results.push({ name: "Open VSX", status: "skipped", detail: `live: ${ovsxLive ?? "unknown"}` });
  } else if (ovsxLive === version) {
    results.push({ name: "Open VSX", status: "already-live", detail: version });
  } else if (DRY_RUN) {
    const hasPat = typeof process.env["OVSX_PAT"] === "string" && process.env["OVSX_PAT"].length > 0;
    results.push({
      name: "Open VSX",
      status: "dry-run",
      detail: `would publish vscode-fia/fia-${version}.vsix (live: ${ovsxLive ?? "unknown"}, OVSX_PAT: ${hasPat ? "set" : "unset"})`,
    });
  } else if (!process.env["OVSX_PAT"]) {
    results.push({ name: "Open VSX", status: "failed", detail: "OVSX_PAT is not set" });
  } else {
    results.push(upload("Open VSX", version, ["bun", "x", "ovsx", "publish", vsixPath]));
  }

  // 5. npm (create-fia)
  const npmLive = getNpmVersion();
  if (SKIP_NPM) {
    results.push({ name: "npm (create-fia)", status: "skipped", detail: `live: ${npmLive ?? "unknown"}` });
  } else if (npmLive === version) {
    results.push({ name: "npm (create-fia)", status: "already-live", detail: version });
  } else if (DRY_RUN) {
    results.push({
      name: "npm (create-fia)",
      status: "dry-run",
      detail: `would run npm publish in create-fia/ (live: ${npmLive ?? "unknown"})`,
    });
  } else {
    // Only publish create-fia if VS Code Marketplace succeeded or was already live (or explicitly skipped)
    const vsceOk = results.some(
      (r) =>
        r.name === "VS Code Marketplace" &&
        (r.status === "published" || r.status === "already-live" || r.status === "skipped"),
    );
    if (!vsceOk) {
      results.push({
        name: "npm (create-fia)",
        status: "skipped",
        detail: "waiting for VS Code Marketplace publish first",
      });
    } else {
      const code = run(["npm", "publish"], path.join(ROOT, "create-fia"));
      results.push(
        code === 0
          ? { name: "npm (create-fia)", status: "published", detail: version }
          : { name: "npm (create-fia)", status: "failed", detail: `exit ${code} (run \`npm login\`?)` },
      );
    }
  }

  // Summary
  console.log("\n=== Summary ===");
  for (const r of results) {
    console.log(`  ${r.name.padEnd(22)} ${r.status.padEnd(13)} ${r.detail}`);
  }

  if (results.some((r) => r.status === "failed")) {
    process.exitCode = 1;
  }
  return ok(undefined);
}

const outcome = await main();
if (!outcome.ok) {
  console.error("\npublish failed:", outcome.error);
  process.exit(1);
}
