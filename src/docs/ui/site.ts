/** The parsed site: pages, lookup and search index, built once at startup. */

import { SECTIONS } from "../content/pages";
import { apiMarkdown } from "../lib/api-md";
import { indexPage, type SearchDoc } from "../lib/search";
import { buildPages, type Page } from "../lib/site-model";

// The only reference to __SITE__: the build inlines it wherever it appears
export const SITE = __SITE__;
export const REPO = SITE.repo;
export const VERSION = SITE.version;

export const pages: Page[] = buildPages(SECTIONS, { api: apiMarkdown(SITE.api, REPO) });
export const pageBySlug = new Map(pages.map((p) => [p.slug, p]));

export const searchIndex: SearchDoc[] = pages.flatMap((p) => {
  const docs = indexPage(p.slug, p.title, p.blocks);
  // API entries rank as API results (exact-name matches float to the top)
  return p.slug === "api" ? docs.map((d) => (d.kind === "section" ? { ...d, kind: "api" as const } : d)) : docs;
});

/** Where an old single-page link (#control-flow-match, #docs) now lives */
export function findLegacyAnchor(id: string): string | null {
  if (!id || id === "docs") return "#/introduction";
  for (const p of pages) {
    if (p.headings.some((h) => h.id === id)) return `#/${p.slug}#${id}`;
  }
  const loose = id.replace(/^(control-flow|match)-/, "");
  for (const p of pages) {
    if (p.headings.some((h) => h.id === loose)) return `#/${p.slug}#${loose}`;
  }
  return null;
}
