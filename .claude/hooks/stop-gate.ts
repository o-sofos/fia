/**
 * Stop: before Claude finishes a turn that changed code, run the same gates
 * CI runs (types, tests incl. runtime-idle checks, size, check-pure, check-escapes, check-fia,
 * check:docs, check:template + check:evals when the starter template, the evals or what
 * they use changed, and check:vscode when the VS Code extension or fia-analyzer changed).
 * On failure, exit 2 so Claude keeps working with the failure in front of it.
 *
 * - Docs reminder: when src/core source changed but no docs page did, block
 *   once and ask whether the official docs need the change too. It's asked
 *   once per library file in a session: later edits to the same files (a
 *   JSDoc fix, say) don't ask again, so "no docs change needed" is an allowed
 *   answer, but it has to be a decision.
 *
 * - Skips when no relevant file changed, or nothing changed since the last
 *   passing run (keyed by a hash of the diff), so Q&A turns stay instant.
 * - Gives up blocking after 3 consecutive failures so a stuck state can't
 *   loop forever: it lets the turn end, tells the user (systemMessage), and
 *   stays quiet until the diff changes, so a failure the turn didn't cause
 *   doesn't cost every later turn three retries.
 */

import { createHash } from "crypto";
import { existsSync, readFileSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";

const input = await Bun.stdin.json().catch(() => ({}));
const root = process.env["CLAUDE_PROJECT_DIR"] ?? process.cwd();
const session = String(input?.session_id ?? "default").replace(/[^\w-]/g, "");
const stateFile = join(tmpdir(), `fia-stop-gate-${session}.json`);
const MAX_BLOCKS = 3;

const RELEVANT = /^(src\/|bench\/|scripts\/|create-fia\/|evals\/|vscode-fia\/|tsconfig[^/]*\.json$|bunfig\.toml$|package\.json$|jsr\.json$|size-limits\.json$|coverage-thresholds\.json$|type-escapes\.json$|README\.md$)/;

function run(cmd: string[]): { ok: boolean; out: string } {
    const p = Bun.spawnSync(cmd, { cwd: root, stdout: "pipe", stderr: "pipe", env: { ...process.env, NO_COLOR: "1" } });
    return { ok: p.exitCode === 0, out: p.stdout.toString() + p.stderr.toString() };
}

const status = run(["git", "status", "--porcelain", "--untracked-files=all"]).out;
const changed = status
    .split("\n")
    // A rename reads "old -> new": the new path is the file that exists
    .map((l) => (l.slice(3).split(" -> ").pop() ?? "").trim().replace(/^"|"$/g, ""))
    .filter((f) => f && RELEVANT.test(f) && !f.includes(":Zone.Identifier"));
if (changed.length === 0) process.exit(0);

// Fingerprint the working tree's relevant changes
const hash = createHash("sha1");
hash.update(run(["git", "diff", "HEAD", "--", ...changed]).out);
for (const f of changed) {
    const p = join(root, f);
    if (existsSync(p)) {
        try {
            hash.update(f).update(readFileSync(p));
        } catch {
            // directory or unreadable — the diff covers it
        }
    }
}
const fingerprint = hash.digest("hex");

interface State {
    /** Fingerprint of the last diff the gates passed on */
    passed?: string;
    /** Fingerprint of the diff the hook gave up blocking on */
    gaveUp?: string;
    /** Library files the docs reminder already asked about */
    reminded?: string[];
    /** Consecutive failing stops */
    blocks: number;
}
let state: State = { blocks: 0 };
try {
    state = { blocks: 0, ...JSON.parse(readFileSync(stateFile, "utf8")) };
} catch {
    // first run
}
const save = (next: Partial<State>) =>
    writeFileSync(stateFile, JSON.stringify({ reminded: state.reminded, blocks: 0, ...next }));
if (state.passed === fingerprint || state.gaveUp === fingerprint) process.exit(0);

const touchesCore = changed.some((f) => f.startsWith("src/core/"));
// Anything the docs site is built from: the docs gate also checks docs/ is rebuilt
const touchesDocs = changed.some((f) => /^(src\/(core|docs)\/|scripts\/(docs\/|build-docs|check-docs)|jsr\.json$|size-limits\.json$|README\.md$)/.test(f));
// The starter template, what it's checked against, and its own gate
const touchesTemplate = changed.some((f) => /^(create-fia\/|evals\/|scripts\/lib\/|src\/(core|testing)\/.*mod\.ts$|src\/docs\/content\/agents\.md$|jsr\.json$|scripts\/check-template\.ts$)/.test(f));
// The VS Code extension, and what it bundles: fia-analyzer, and the errors page for its hover examples
const touchesExtension = changed.some((f) => /^(vscode-fia\/|src\/core\/analyzer\/|src\/docs\/content\/errors\.md$|jsr\.json$|scripts\/check-vscode\.ts$)/.test(f));
const gates: [string, string[]][] = [
    ["types", ["bun", "run", "test:types"]],
    ["tests", ["bun", "run", "test"]],
    ["check:fia", ["bun", "run", "check:fia"]],
    ...(touchesCore
        ? ([["size", ["bun", "run", "size"]], ["check:pure", ["bun", "run", "check:pure"]], ["check:escapes", ["bun", "run", "check:escapes"]]] as [string, string[]][])
        : []),
    ...(touchesDocs ? ([["docs", ["bun", "run", "check:docs"]]] as [string, string[]][]) : []),
    ...(touchesTemplate
        ? ([["check:template", ["bun", "run", "check:template"]], ["check:evals", ["bun", "run", "check:evals"]]] as [string, string[]][])
        : []),
    ...(touchesExtension ? ([["check:vscode", ["bun", "run", "check:vscode"]]] as [string, string[]][]) : []),
];

const failures: string[] = [];
for (const [name, cmd] of gates) {
    const r = run(cmd);
    if (!r.ok) {
        const lines = r.out
            .split("\n")
            .filter((l) => l.trim() && !/^\s*\(pass\)|^✅|^✓|^🎉|^\$ /.test(l));
        failures.push(`── ${name} (${cmd.slice(2).join(" ") || cmd.join(" ")}) failed:\n${lines.slice(-40).join("\n")}`);
    }
}

if (failures.length === 0) {
    // Library source changed but no docs page did: ask once per library file.
    // The gates passed either way, so the next stop with this diff is instant.
    const coreSource = changed.filter((f) => /^src\/core\/.*\.ts$/.test(f) && !/\.test\.ts$/.test(f));
    const docsContent = changed.some((f) => /^src\/docs\/(content|demos)\//.test(f));
    const asked = new Set(state.reminded ?? []);
    const unasked = coreSource.filter((f) => !asked.has(f));
    if (unasked.length > 0 && !docsContent) {
        save({ passed: fingerprint, reminded: [...asked, ...unasked] });
        console.error(
            `The gates pass, but you changed library source without touching the official docs:\n  ${coreSource.join("\n  ")}\n\n` +
                "If this changes anything a user can observe (an export, a signature, a behaviour, an error message), update the docs now: " +
                "the JSDoc on the declaration (it becomes the API reference), the guide page in src/docs/content that covers it, and any sample or " +
                "tutorial step that uses it; then run `bun run build:docs`. See .claude/skills/update-docs/SKILL.md.\n" +
                "If it doesn't (a refactor, a perf change, a test), say so in your reply to the user and stop again: this reminder won't repeat for these files.",
        );
        process.exit(2);
    }
    save({ passed: fingerprint });
    process.exit(0);
}

const blocks = state.blocks + 1;
if (blocks > MAX_BLOCKS) {
    // Let the turn end, tell the user, and don't block again on this diff
    save({ gaveUp: fingerprint });
    console.log(
        JSON.stringify({
            systemMessage: `fia stop-gate: the gates still fail after ${MAX_BLOCKS} attempts, so the turn ended anyway. It won't block again until the changes do.\n\n${failures.join("\n\n")}`,
        }),
    );
    process.exit(0);
}
save({ blocks });

console.error(
    `The project's gates fail on your changes (attempt ${blocks}/${MAX_BLOCKS}). Fix them before finishing, ` +
        `or if a failure is pre-existing/out of scope, say so explicitly to the user.\n\n${failures.join("\n\n")}`,
);
process.exit(2);
