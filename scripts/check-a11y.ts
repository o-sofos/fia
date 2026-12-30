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
import { apiPage, siteData } from "./build-docs";
import { ROOT } from "./docs/api";

// The page names main.js and styles.css; they are loaded from src/docs below
GlobalRegistrator.register({ url: "http://localhost/", settings: { handleDisabledFileLoadingAsSuccess: true } });

// What the build inlines as __SITE__
(globalThis as { __SITE__?: unknown }).__SITE__ = siteData();
// The site fetches the API reference (docs/api.md) when #/api opens; serve it
// here, or hold the answer back to audit the page while it loads and fails
const api = apiPage();
let apiResponse: () => Promise<Response> = () => Promise.resolve(new Response(api));
const realFetch = globalThis.fetch;
globalThis.fetch = Object.assign(
  (input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]): Promise<Response> =>
    (input instanceof Request ? input.url : String(input)).endsWith("api.md") ? apiResponse() : realFetch(input, init),
  realFetch,
);
// The page itself, from src/docs/page.ts. Scripts are on here, so a browser
// wouldn't render what is in noscript
const { Page } = await import("../src/docs/page");
Page(false);
for (const el of Array.from(document.querySelectorAll("noscript"))) el.replaceChildren();
const style = document.createElement("style");
style.textContent = readFileSync(join(ROOT, "src/docs/styles.css"), "utf8");
document.head.appendChild(style);

const { audit } = await import("../src/core/a11y/audit");
const { SECTIONS } = await import("../src/docs/content/pages");
const { theme, toggleTheme } = await import("../src/docs/ui/theme");
const { API_SLUG, apiState, loadApi } = await import("../src/docs/ui/site");
await import("../src/docs/main");

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 20));
const slugs = ["", ...SECTIONS.flatMap((s) => s.pages.map((p) => p.slug))];
const problems = new Map<string, string[]>(); // message → where
const record = (where: string): void => {
  for (const v of audit(document)) {
    // The same message on many pages (a shared component) is one problem
    const list = problems.get(v.message) ?? [];
    list.push(where);
    problems.set(v.message, list);
  }
};
const visit = async (slug: string): Promise<void> => {
  location.hash = slug ? `#/${slug}` : "";
  window.dispatchEvent(new HashChangeEvent("hashchange"));
  await settle();
};

// The API page before its reference arrives: loading, then failed
for (const mode of ["light", "dark"] as const) {
  if (theme.peek() !== mode) toggleTheme();
  let answer: (r: Response) => void = () => {};
  apiResponse = () => new Promise((resolve) => (answer = resolve));
  await visit("");
  await visit(API_SLUG);
  record(`#/${API_SLUG} loading (${mode})`);
  answer(new Response("", { status: 503 }));
  await loadApi();
  await settle();
  if (apiState.peek() !== "failed") throw new Error("check:a11y: the API page didn't show its failed state");
  record(`#/${API_SLUG} failed (${mode})`);
}
apiResponse = () => Promise.resolve(new Response(api));

for (const mode of ["light", "dark"] as const) {
  if (theme.peek() !== mode) toggleTheme();
  for (const slug of slugs) {
    await visit(slug);
    if (slug === API_SLUG) {
      await loadApi();
      if (apiState.peek() !== "ready") throw new Error("check:a11y: the API reference didn't load");
      await settle();
    }
    record(`${slug ? `#/${slug}` : "home"} (${mode})`);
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
console.log(`✓ the docs site passes the accessibility audit (${slugs.length} pages and the API page loading and failed, light and dark)`);
// happy-dom keeps timers alive; nothing else is pending
process.exit(0);
