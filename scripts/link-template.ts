/**
 * Links create-fia/template/node_modules to this checkout, so editors resolve
 * the starter template's imports (`@fia/core`, `bun:test`) and type-check it
 * like a real app. Without it, every type from Fia degrades to an implicit
 * `any` in the editor. Runs after `bun install`; safe to run again.
 *
 *   bun run link:template
 *
 * The folder is gitignored, and create-fia never copies it into new apps.
 */

import { rmSync } from "node:fs";
import { join } from "node:path";
import { ROOT, linkModules } from "./lib/workspace";

const template = join(ROOT, "create-fia/template");
rmSync(join(template, "node_modules"), { recursive: true, force: true });
linkModules(template);
console.log("✓ create-fia/template/node_modules links to this checkout");
