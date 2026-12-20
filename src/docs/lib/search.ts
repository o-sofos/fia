/**
 * Client-side search over every docs page and the API reference. Pages are
 * split into sections at h2/h3 headings; each section is one result.
 * Pure: the index is built from parsed Markdown and the API data.
 */

import type { Block } from "./markdown";
import { plainText } from "./markdown";

export interface SearchDoc {
  /** Route the result links to, e.g. #/guide/reactivity#effects */
  href: string;
  pageTitle: string;
  heading: string;
  text: string;
  kind: "page" | "section" | "api";
}

export interface SearchHit {
  doc: SearchDoc;
  score: number;
  snippet: [before: string, match: string, after: string] | null;
}

/** Plain text of a block tree (code included, so `batch(` finds its section) */
export function blockText(blocks: Block[]): string {
  const parts: string[] = [];
  for (const b of blocks) {
    if (b.type === "paragraph") parts.push(plainText(b.text));
    else if (b.type === "code") parts.push(b.code);
    else if (b.type === "list") parts.push(...b.items.map(blockText));
    else if (b.type === "quote") parts.push(blockText(b.blocks));
    else if (b.type === "table") parts.push([b.head, ...b.rows].map((r) => r.map(plainText).join(" ")).join(" "));
  }
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

/** One search doc per page intro plus one per h2/h3 section */
export function indexPage(slug: string, title: string, blocks: Block[]): SearchDoc[] {
  const docs: SearchDoc[] = [];
  let current: SearchDoc = { href: `#/${slug}`, pageTitle: title, heading: title, text: "", kind: "page" };
  let body: Block[] = [];
  const flush = () => {
    current.text = blockText(body);
    docs.push(current);
  };
  for (const b of blocks) {
    if (b.type === "heading" && (b.level === 2 || b.level === 3)) {
      flush();
      current = { href: `#/${slug}#${b.id}`, pageTitle: title, heading: plainText(b.text), text: "", kind: "section" };
      body = [];
    } else if (b.type !== "heading" || b.level > 3) {
      body.push(b);
    }
  }
  flush();
  return docs;
}

const tokensOf = (q: string) =>
  q
    .toLowerCase()
    .split(/[\s,;:()"'`]+/)
    .filter(Boolean);

export function search(docs: readonly SearchDoc[], query: string, limit = 12): SearchHit[] {
  const tokens = tokensOf(query);
  if (!tokens.length) return [];
  const hits: SearchHit[] = [];

  for (const doc of docs) {
    const heading = doc.heading.toLowerCase();
    const headingWords = heading.split(/[^\w$]+/);
    const page = doc.pageTitle.toLowerCase();
    const text = doc.text.toLowerCase();
    let score = 0;
    let all = true;
    for (const t of tokens) {
      let s = 0;
      if (headingWords.includes(t)) s += 16;
      else if (headingWords.some((w) => w.startsWith(t))) s += 10;
      else if (heading.includes(t)) s += 6;
      if (page.includes(t)) s += 3;
      const at = text.indexOf(t);
      if (at >= 0) {
        let count = 0;
        for (let i = at; i >= 0 && count < 5; i = text.indexOf(t, i + t.length)) count++;
        s += 1 + count * 0.4;
      }
      if (s === 0) {
        all = false;
        break;
      }
      score += s;
    }
    if (!all) continue;
    if (doc.kind === "api" && heading === tokens.join(" ")) score += 40;
    if (doc.kind === "page") score += 2;
    hits.push({ doc, score, snippet: snippetOf(doc.text, tokens) });
  }

  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

function snippetOf(text: string, tokens: string[]): SearchHit["snippet"] {
  const lower = text.toLowerCase();
  for (const t of tokens) {
    const at = lower.indexOf(t);
    if (at < 0) continue;
    const start = Math.max(0, at - 50);
    const end = Math.min(text.length, at + t.length + 70);
    return [
      (start > 0 ? "…" : "") + text.slice(start, at),
      text.slice(at, at + t.length),
      text.slice(at + t.length, end) + (end < text.length ? "…" : ""),
    ];
  }
  return text ? ["", "", text.slice(0, 120) + (text.length > 120 ? "…" : "")] : null;
}
