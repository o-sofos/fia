/**
 * Data the docs build (scripts/build-docs.ts) computes from the repository
 * and injects as the `__SITE__` global, so the site never hard-codes facts
 * that live elsewhere: the version (jsr.json), size budgets
 * (size-limits.json) and demo sources. The API reference (JSDoc in
 * src/core) is written next to the site as api.md instead, and the site
 * fetches it when someone opens it: most visits never need it.
 */

export interface ApiParam {
  name: string;
  doc: string;
}

export type ApiKind = "function" | "const" | "type" | "interface" | "class" | "element";

export interface ApiEntry {
  name: string;
  kind: ApiKind;
  /** Reference section, from the declaring module */
  category: string;
  /** Entry points that export it: "fia", "fia/signals", … */
  from: string[];
  /** Declaration(s) as written in the source; overloads one per line */
  signature: string;
  /** JSDoc description (Markdown) */
  doc: string;
  params: ApiParam[];
  returns: string;
  examples: string[];
  deprecated: string | null;
  /** Repository path and line, e.g. src/core/mount.ts#L29 */
  source: string;
}

export interface CaughtCount {
  /** Codes a compiler or fia-analyzer row covers: found before the code runs */
  early: number;
  total: number;
}

export interface SiteData {
  version: string;
  repo: string;
  /** Gzip budgets from size-limits.json, enforced in CI */
  sizes: { name: string; gzip: number }[];
  /** The mistakes Fia knows, counted in the errors page's "What catches each code" table */
  caught: { all: CaughtCount; accessibility: CaughtCount };
  /** Demo name → its source file, shown next to the live demo */
  demos: Record<string, string>;
}
