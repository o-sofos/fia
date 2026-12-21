/**
 * The docs as data: every page parsed once, with its title, outline and
 * neighbours. Pure; shared by the site, the build (llms.txt) and the checks.
 */

import { err, ok, type Result } from "../../core/result/result";
import { parse, plainText, type Block } from "./markdown";
import type { SectionDef } from "../content/pages";

export interface Heading {
  level: number;
  text: string;
  id: string;
}

export interface Page {
  slug: string;
  title: string;
  section: string;
  /** Markdown file under src/docs/content, or null when generated */
  file: string | null;
  source: string;
  blocks: Block[];
  headings: Heading[];
  prev: Page | null;
  next: Page | null;
}

/** A page's Markdown parsed: its blocks, its h1 (if any) and its outline. */
export function parsePage(source: string): { blocks: Block[]; title: string | null; headings: Heading[] } {
  const blocks = parse(source);
  const h1 = blocks.find((b) => b.type === "heading" && b.level === 1);
  const headings: Heading[] = [];
  for (const b of blocks) {
    if (b.type === "heading" && b.level > 1) headings.push({ level: b.level, text: plainText(b.text), id: b.id });
  }
  return { blocks, title: h1 && h1.type === "heading" ? plainText(h1.text) : null, headings };
}

export function buildPages(sections: readonly SectionDef[], generated: Record<string, string>): Result<Page[], string> {
  const pages: Page[] = [];
  for (const section of sections) {
    for (const def of section.pages) {
      const source = def.source ?? generated[def.slug];
      if (source === undefined) return err(`[docs] no source for page "${def.slug}"`);
      const { blocks, title, headings } = parsePage(source);
      pages.push({
        slug: def.slug,
        title: title ?? def.slug,
        section: section.title,
        file: def.source === null ? null : `src/docs/content/${def.slug}.md`,
        source,
        blocks,
        headings,
        prev: null,
        next: null,
      });
    }
  }
  pages.forEach((p, i) => {
    p.prev = pages[i - 1] ?? null;
    p.next = pages[i + 1] ?? null;
  });
  return ok(pages);
}
