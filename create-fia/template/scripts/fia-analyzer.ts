// Fia's compile-time check, run by `bun run check` after tsc. It reads the
// project with the TypeScript compiler and fails on the Fia mistakes that
// type-check but misbehave at run time, such as p(count.value), which shows
// the first value forever (W104). Each problem prints file:line:column, the
// fix and a link: https://o-sofos.github.io/fia/#/errors
// The last lines say how many files it checked and what it couldn't see.
//
// `bun run analyze --fix` makes the changes that are safe to make, and
// `bun run analyze --help` lists the rest. Settings go in fia-analyzer.json:
// https://o-sofos.github.io/fia/#/guide/type-safety#fia-check-config
//
// It uses TypeScript 7's compiler API, which is still marked unstable: keep
// typescript on the 7.0 line (package.json pins ~7.0) until Fia moves.
import * as fs from "node:fs/promises";
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { run } from "@fia/core/analyzer";

process.exitCode = await run({ API, SyntaxKind, fs, cwd: process.cwd(), argv: process.argv.slice(2) });
