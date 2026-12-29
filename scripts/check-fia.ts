/**
 * fia-analyzer over this repo's own Fia apps: the docs site, its demos, the
 * playground, the examples and the starter template, as `fia-analyzer.json`
 * lists them. It is the command a scaffolded app runs in `bun run check`, with
 * the same options: `bun run check:fia --fix`, `--format sarif`, `--help`.
 *
 * What it asks a person to look at (`review`, W276 to W289) is printed too, and
 * never fails the check.
 *
 * The library itself (src/core, src/testing) is left out, as it is in every
 * app, and so are the tests: they break these rules on purpose to prove the
 * warnings fire.
 */

import * as fs from "node:fs/promises";
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { run } from "../src/core/analyzer/analyzer";

process.exitCode = await run({ API, SyntaxKind, fs, cwd: process.cwd(), argv: process.argv.slice(2) });
