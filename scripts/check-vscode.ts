/**
 * The VS Code extension (vscode-fia/): its version is jsr.json's, its tests
 * pass against TypeScript 7.1's real language server, it bundles into one
 * file that imports nothing but `vscode` and Node's built-ins, and it packages
 * into a .vsix that holds only the bundle, the manifest, the README and the icon.
 *
 *   bun scripts/check-vscode.ts             # the gate (CI)
 *   bun scripts/check-vscode.ts --package   # also keep the .vsix, for publishing: vscode-fia/fia-<version>.vsix
 *
 * The bundle is built from vscode-fia/src/extension.ts with fia-analyzer
 * (src/core/analyzer) inside it, so the extension's rules are this checkout's.
 */

import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = process.cwd();
const extension = join(root, "vscode-fia");
const keep = process.argv.includes("--package");
const failures: string[] = [];

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, "utf8"));
}
function versionOf(path: string): string | undefined {
  const json = readJson(path);
  return typeof json === "object" && json !== null && "version" in json && typeof json.version === "string" ? json.version : undefined;
}
function run(cmd: string[], cwd = root): { ok: boolean; output: string } {
  const proc = Bun.spawnSync({ cmd, cwd, stdout: "pipe", stderr: "pipe" });
  return { ok: proc.exitCode === 0, output: proc.stdout.toString() + proc.stderr.toString() };
}

// 1. One version for the library and the extension
const version = versionOf(join(root, "jsr.json"));
const extensionVersion = versionOf(join(extension, "package.json"));
if (version === undefined || extensionVersion !== version) {
  failures.push(`vscode-fia/package.json has version ${extensionVersion}, jsr.json ${version}: release them together.`);
}

// 2. The tests: the session and the extension against TypeScript 7.1's language server
const tests = run(["bun", "test", "vscode-fia"]);
if (!tests.ok) failures.push(`vscode-fia tests failed:\n${tests.output}`);

// 3. The bundle
const build = await Bun.build({
  entrypoints: [join(extension, "src/extension.ts")],
  outdir: join(extension, "dist"),
  naming: "extension.js",
  target: "node",
  format: "cjs",
  external: ["vscode"],
});
if (!build.success) failures.push(`bundling the extension failed:\n${build.logs.join("\n")}`);
const bundle = readFileSync(join(extension, "dist/extension.js"), "utf8");
const imported = new Set([...bundle.matchAll(/\brequire\(["']([^"']+)["']\)/g)].flatMap((m) => m[1] ?? []));
const unexpected = [...imported].filter((name) => name !== "vscode" && !name.startsWith("node:"));
if (unexpected.length > 0) {
  failures.push(`the bundle requires ${unexpected.join(", ")}: the extension ships no dependencies (TypeScript comes from the TypeScript 7 extension).`);
}
if (!bundle.includes("checkFile")) failures.push("the bundle has no fia-analyzer in it.");
// VS Code loads it with Node's require: it must load there, with `vscode` provided, and export activate/deactivate
const loads = run(["node", "-e", `
  const Module = require("node:module");
  const load = Module._load;
  Module._load = function (request, ...rest) {
    return request === "vscode" ? { DiagnosticSeverity: { Error: 0, Warning: 1, Information: 2, Hint: 3 }, CodeActionKind: { SourceFixAll: { append() {} } } } : load.call(this, request, ...rest);
  };
  const ext = require(${JSON.stringify(join(extension, "dist/extension.js"))});
  if (typeof ext.activate !== "function" || typeof ext.deactivate !== "function") throw new Error("no activate/deactivate export");
`]);
if (!loads.ok) failures.push(`the bundle doesn't load in Node as VS Code loads it:\n${loads.output}`);

// 4. The package
const out = mkdtempSync(join(tmpdir(), "fia-vsix-"));
const vsix = keep ? join(extension, `fia-${version}.vsix`) : join(out, "fia.vsix");
const packaged = run([join(root, "node_modules/.bin/vsce"), "package", "--no-dependencies", "--out", vsix], extension);
if (!packaged.ok) failures.push(`vsce package failed:\n${packaged.output}`);
else {
  const listing = run(["unzip", "-Z1", vsix]);
  const files = listing.output.split("\n").filter((f) => f.startsWith("extension/")).sort();
  // vsce stores the README as readme.md and the license as LICENSE.txt
  const expected = ["extension/LICENSE.txt", "extension/dist/extension.js", "extension/icon.png", "extension/package.json", "extension/readme.md"];
  if (JSON.stringify(files) !== JSON.stringify(expected)) {
    failures.push(`the .vsix holds ${files.join(", ")}; expected exactly ${expected.join(", ")} (see vscode-fia/.vscodeignore).`);
  }
}
rmSync(out, { recursive: true, force: true });

if (failures.length > 0) {
  for (const failure of failures) console.error(`check-vscode: ${failure}`);
  process.exit(1);
}
console.log(`check-vscode: ok (fia ${version}, ${(bundle.length / 1024).toFixed(0)} KB bundle${keep ? `, ${vsix}` : ""})`);
