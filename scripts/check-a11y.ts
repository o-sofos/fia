/**
 * The docs site's accessibility gate: renders the site (src/docs, built with
 * Fia) in happy-dom and runs Fia's own accessibility audit (fia/a11y, WCAG 2.2
 * AA) on every page, in the light and the dark theme. Fails on any violation.
 * Run by `bun run check:docs` (so by CI and the stop hook), and by hand:
 *
 *   bun run check:a11y
 *
 * The site is the first Fia app most people see, so it has to pass the
 * audit Fia asks of everyone else. A violation here is fixed in src/docs
 * (styles.css, ui/, or the demo it comes from), never by disabling a rule.
 */

import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { readFileSync } from "fs";
import { join } from "path";
import { siteData } from "./build-docs";
import { ROOT } from "./docs/api";

GlobalRegistrator.register({ url: "http://localhost/" });

// What the build inlines as __SITE__, and the page shell from src/docs/index.html
(globalThis as { __SITE__?: unknown }).__SITE__ = siteData();
document.documentElement.lang = "en";
document.title = "Fia";
const style = document.createElement("style");
style.textContent = readFileSync(join(ROOT, "src/docs/styles.css"), "utf8");
document.head.appendChild(style);
document.body.innerHTML = '<div id="app"></div>';

const { audit } = await import("../src/core/a11y/audit");
const { SECTIONS } = await import("../src/docs/content/pages");
const { theme, toggleTheme } = await import("../src/docs/ui/theme");
await import("../src/docs/main");

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 20));
const slugs = ["", ...SECTIONS.flatMap((s) => s.pages.map((p) => p.slug))];
const problems = new Map<string, string[]>(); // message → where

for (const mode of ["light", "dark"] as const) {
  if (theme.peek() !== mode) toggleTheme();
  for (const slug of slugs) {
    location.hash = slug ? `#/${slug}` : "";
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    await settle();
    for (const v of audit(document)) {
      // The same message on many pages (a shared component) is one problem
      const list = problems.get(v.message) ?? [];
      list.push(`${slug ? `#/${slug}` : "home"} (${mode})`);
      problems.set(v.message, list);
    }
  }
}

if (problems.size > 0) {
  console.error(`✗ check:a11y: the docs site has ${problems.size} accessibility problem${problems.size === 1 ? "" : "s"}:\n`);
  for (const [message, pages] of problems) {
    const shown = pages.slice(0, 3).join(", ") + (pages.length > 3 ? `, and ${pages.length - 3} more` : "");
    console.error(`  ${message}\n    on ${shown}\n`);
  }
  console.error("Fix them in src/docs (styles.css, ui/, or the demo they come from).");
  process.exit(1);
}
console.log(`✓ the docs site passes the accessibility audit (${slugs.length} pages, light and dark)`);
// happy-dom keeps timers alive; nothing else is pending
process.exit(0);
