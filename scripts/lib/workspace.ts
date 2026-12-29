/**
 * A scaffolded starter-template app wired to this checkout instead of an
 * install: @fia/core links to the repo, everything else to the repo's
 * node_modules. Used by check:template and the agent evals.
 */

import { mkdirSync, readdirSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { scaffold } from "../../create-fia/index.js";

export const ROOT = join(import.meta.dir, "../..");

/** Scaffold the starter template into `dir` (new or empty) and link its dependencies, with @fia/core from the checkout `fia`. */
export function linkedApp(dir: string, fia: string = ROOT): void {
  scaffold(dir);
  linkModules(dir, fia);
}

/**
 * Give the app in `dir` a node_modules that resolves to this checkout:
 * @fia/core links to the repo (or to another checkout of it, `fia`),
 * everything else to the repo's node_modules.
 */
export function linkModules(dir: string, fia: string = ROOT): void {
  const modules = join(dir, "node_modules");
  mkdirSync(join(modules, "@fia"), { recursive: true });
  symlinkSync(fia, join(modules, "@fia/core"), "dir");
  for (const entry of readdirSync(join(ROOT, "node_modules"))) {
    // An installed @fia/core, if there is one, isn't the one to test
    if (entry.startsWith(".") || entry === "@fia") continue;
    symlinkSync(join(ROOT, "node_modules", entry), join(modules, entry), "dir");
  }
}

/** Run a command in `cwd`; returns whether it passed and its combined output. */
export function sh(cmd: string[], cwd: string, env: Record<string, string> = {}): { ok: boolean; out: string } {
  const proc = Bun.spawnSync(cmd, { cwd, stdout: "pipe", stderr: "pipe", env: { ...process.env, FORCE_COLOR: "0", ...env } });
  return { ok: proc.exitCode === 0, out: proc.stdout.toString() + proc.stderr.toString() };
}
