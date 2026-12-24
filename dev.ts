/**
 * The repo's dev server: `bun run dev`, on port 4000 with hot reload.
 *
 * It is Fia's own (`fia/build`). There is no index.html: `src/example.ts`
 * says what the page is, with html(), head() and body(). Options are passed
 * on: `bun run dev --port 4001`, `bun run dev --no-hmr`.
 */
import { run } from "./src/core/build/build";

process.exitCode = await run({ bun: Bun, cwd: import.meta.dir, argv: ["dev", "src/example.ts", "--port", "4000", ...process.argv.slice(2)] });
