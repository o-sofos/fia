/** The parsed site: pages, lookup and search index, built once at startup. */

import { $, Mut, fetchOk, tryAsync, unwrapOr } from "fia";
import { SECTIONS } from "../content/pages";
import { indexPage, type SearchDoc } from "../lib/search";
import { buildPages, parsePage, type Page } from "../lib/site-model";

// The only reference to __SITE__: the build inlines it wherever it appears
export const SITE = __SITE__;
export const REPO = SITE.repo;
export const VERSION = SITE.version;
/** The gallery of `@fia/ui`, a site of its own */
export const COMPONENTS = "https://o-sofos.github.io/fia-ui/";

/** The generated API reference: fetched from api.md, next to the site, when first needed */
export const API_SLUG = "api";
const API_FILE = "api.md";

/**
 * Where the API reference is: not asked for yet, on its way, in `pages` and
 * the search index, or failed to load (loadApi() tries again).
 */
export type ApiState = "idle" | "loading" | "ready" | "failed";
export const apiState = $(Mut<ApiState>("idle"));

// Until it loads, the API page is its title alone: the sidebar and pager only need that
export const pages: Page[] = unwrapOr(buildPages(SECTIONS, { [API_SLUG]: "# API reference\n" }), []);
export const pageBySlug = new Map(pages.map((p) => [p.slug, p]));

const searchDocs = (p: Page): SearchDoc[] => {
  const docs = indexPage(p.slug, p.title, p.blocks);
  // API entries rank as API results (exact-name matches float to the top)
  return p.slug === API_SLUG ? docs.map((d) => (d.kind === "section" ? { ...d, kind: "api" as const } : d)) : docs;
};

export const searchIndex: SearchDoc[] = pages.filter((p) => p.slug !== API_SLUG).flatMap(searchDocs);

let loading: Promise<void> | undefined;

/**
 * Fetch the API reference and put it into its page and the search index.
 * Safe to call any number of times: one request runs at a time, and once it
 * has loaded this resolves at once. After a failure the next call retries.
 */
export function loadApi(): Promise<void> {
  if (apiState.peek() === "ready") return Promise.resolve();
  loading ??= (async () => {
    apiState.value = "loading";
    const answer = await fetchOk(API_FILE);
    const res = answer.ok ? await tryAsync(() => answer.value.text()) : answer;
    if (res.ok) {
      const page = pageBySlug.get(API_SLUG)!;
      const { blocks, title, headings } = parsePage(res.value);
      Object.assign(page, { source: res.value, blocks, headings, title: title ?? page.title });
      searchIndex.push(...searchDocs(page));
      apiState.value = "ready";
    } else {
      apiState.value = "failed";
    }
    loading = undefined;
  })();
  return loading;
}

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
