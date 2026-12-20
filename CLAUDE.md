# CLAUDE.md

@AGENTS.md

## Claude Code specifics

The shared guidance above applies to every model. The notes below cover only the Claude Code harness in `.claude/`. Other agents can ignore them.

- Hooks (`.claude/hooks/`, registered in `.claude/settings.json`): `guard.ts` blocks edits to generated/ratcheted files (docs/, dist/, coverage/, size-limits.json, coverage-thresholds.json, type-escapes.json); `related-tests.ts` runs the tests related to an edited `src/core`/`src/testing` file (plus check-pure) and feeds failures back; `stop-gate.ts` runs types/tests/size/check-pure/check-escapes, and check:docs when anything the docs are built from changed, before a turn ends when code changed (cached by diff hash, gives up after 3 blocked attempts); when `src/core` source changed but no docs page did, it also asks once whether the official docs need updating.
- Agents: `reactivity-reviewer` (scheduling/ownership/leaks/hot paths), `api-surface-reviewer` (entry points, type tests, tree-shaking, size).
- Skills: `fuzz-repro`, `perf-check`, `release`, `update-docs`.
