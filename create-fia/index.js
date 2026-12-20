#!/usr/bin/env node
// create-fia: scaffold a Fia app. `bun create fia my-app` / `npm create fia my-app`.
// Plain ESM JavaScript with node: APIs, so it runs under Bun and Node alike.

import { cpSync, existsSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const TEMPLATE = join(here, "template");
/** npm drops dotfiles named .gitignore/.npmrc from packages, so the template ships them with a leading underscore. */
const RENAMES = { _gitignore: ".gitignore", _npmrc: ".npmrc" };
const TEXT = /\.(json|ts|html|md|css|toml)$|^_/;

/**
 * Copy the template into `target` and fill in its placeholders.
 * @param {string} target - Directory to create (must not exist, or be empty)
 * @returns {{ dir: string, name: string }}
 */
export function scaffold(target) {
  const dir = resolve(target);
  if (existsSync(dir) && readdirSync(dir).length > 0) {
    throw new Error(`${target} already exists and isn't empty. Pick a new directory name.`);
  }
  const name = basename(dir).toLowerCase().replace(/[^a-z0-9-._~]/g, "-");
  /** @type {{ version: string }} */
  const pkg = JSON.parse(readFileSync(join(here, "package.json"), "utf8"));

  // The checkout links template/node_modules for editors (scripts/link-template.ts); never ship it
  cpSync(TEMPLATE, dir, { recursive: true, filter: (src) => basename(src) !== "node_modules" });
  const fill = (/** @type {string} */ path) => {
    for (const entry of readdirSync(path)) {
      const full = join(path, entry);
      if (statSync(full).isDirectory()) {
        fill(full);
        continue;
      }
      if (TEXT.test(entry)) {
        const text = readFileSync(full, "utf8").replaceAll("{{name}}", name).replaceAll("{{fiaVersion}}", pkg.version);
        writeFileSync(full, text);
      }
      const renamed = RENAMES[/** @type {keyof typeof RENAMES} */ (entry)];
      if (renamed) renameSync(full, join(path, renamed));
    }
  };
  fill(dir);
  return { dir, name };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const target = process.argv[2] ?? "fia-app";
  try {
    scaffold(target);
  } catch (e) {
    console.error(String(e instanceof Error ? e.message : e));
    process.exit(1);
  }
  console.log(`
Created ${target}. Next:

  cd ${target}
  bun install
  bun run dev     # dev server with hot reload
  bun run check   # type-check and test, the gate before every commit

AGENTS.md holds the rules for coding agents working in it.
`);
}
