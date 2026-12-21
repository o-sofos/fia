// The app's dev server and build: `bun run dev`, `bun run build`.
// There is no index.html: the page is generated from src/main.ts, where
// html(), head() and body() say what goes in it. `build` runs main.ts once
// in happy-dom to prerender the page, then bundles it into dist/.
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { run } from "@fia/core/build";

process.exitCode = await run({ bun: Bun, dom: GlobalRegistrator, cwd: process.cwd(), argv: process.argv.slice(2) });
