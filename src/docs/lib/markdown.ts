/**
 * A small Markdown parser for the docs content (src/docs/content/*.md).
 *
 * Pure (no DOM), so the site renders with it and scripts/check-docs.ts reads
 * code samples, headings and links with exactly the same rules.
 *
 * Supported: ATX headings (`#`–`####`, optional `{#id}`), paragraphs, `-`/`*`
 * and `1.` lists (nested by indentation), fenced code with a language and
 * meta (```ts nocheck), GFM tables, blockquotes with GitHub callouts
 * (`> [!NOTE]`, TIP, IMPORTANT, WARNING, CAUTION), `---` rules, and
 * `:::demo <name>` (a live demo from src/docs/demos). Inline: `code`,
 * **bold**, *em*, [links](target). Raw HTML is not supported, by design.
 */

export type Align = "" | "left" | "center" | "right";

export type CalloutKind = "note" | "tip" | "important" | "warning" | "caution";

export type Block =
  | { type: "heading"; level: number; text: string; id: string }
  | { type: "paragraph"; text: string }
  | { type: "code"; lang: string; meta: string; code: string; line: number }
  | { type: "list"; ordered: boolean; start: number; items: Block[][] }
  | { type: "quote"; callout: CalloutKind | null; blocks: Block[] }
  | { type: "table"; head: string[]; align: Align[]; rows: string[][] }
  | { type: "hr" }
  | { type: "demo"; name: string };

const FENCE = /^(\s*)(`{3,}|~{3,})\s*([\w+-]*)\s*(.*)$/;
const HEADING = /^(#{1,4})\s+(.*?)\s*(?:\{#([\w$-]+)\})?\s*$/;
const LIST = /^(\s*)([-*]|\d+\.)\s+(.*)$/;
const TABLE_SEP = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/;
const DEMO = /^:::demo\s+([\w-]+)\s*$/;
const RULE = /^\s*(-{3,}|\*{3,}|_{3,})\s*$/;

/** Heading text → URL-safe id. Markdown punctuation and emoji are dropped. */
export function slugify(text: string): string {
  return plainText(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

/** Inline Markdown → plain text (for ids, search and titles). */
export function plainText(md: string): string {
  return md
    .replace(/`([^`]*)`/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/(^|[^\w*])\*([^*\s][^*]*)\*/g, "$1$2");
}

const indentOf = (line: string) => line.length - line.trimStart().length;

function isBlockStart(line: string): boolean {
  return (
    FENCE.test(line) || HEADING.test(line) || LIST.test(line) || RULE.test(line) ||
    DEMO.test(line) || /^\s*>/.test(line)
  );
}

function splitRow(line: string): string[] {
  let s = line.trim();
  if (s.startsWith("|")) s = s.slice(1);
  if (s.endsWith("|") && !s.endsWith("\\|")) s = s.slice(0, -1);
  // Split on pipes that are not escaped and not inside `code`
  const cells: string[] = [];
  let cur = "";
  let inCode = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "`") inCode = !inCode;
    if (c === "\\" && s[i + 1] === "|") {
      cur += "|";
      i++;
      continue;
    }
    if (c === "|" && !inCode) {
      cells.push(cur.trim());
      cur = "";
      continue;
    }
    cur += c;
  }
  cells.push(cur.trim());
  return cells;
}

/**
 * Parse a Markdown document into blocks. Heading ids are unique within the
 * document (a repeated heading gets `-1`, `-2`, …).
 */
export function parse(src: string): Block[] {
  const ids = new Map<string, number>();
  const unique = (id: string) => {
    const n = ids.get(id) ?? 0;
    ids.set(id, n + 1);
    return n === 0 ? id : `${id}-${n}`;
  };
  return parseBlocks(src.replace(/\r\n?/g, "\n").split("\n"), 0, unique);
}

function parseBlocks(lines: string[], lineOffset: number, unique: (id: string) => string): Block[] {
  const out: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i]!;
    // A blank line, or a comment for whoever edits the page
    if (!line.trim() || /^<!--.*-->$/.test(line)) {
      i++;
      continue;
    }

    const fence = FENCE.exec(line);
    if (fence) {
      const indent = fence[1]!.length;
      const marker = fence[2]!;
      const start = i;
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i]!.trimStart().startsWith(marker)) {
        const l = lines[i]!;
        body.push(l.slice(Math.min(indent, indentOf(l))));
        i++;
      }
      i++; // closing fence
      out.push({ type: "code", lang: fence[3]!.toLowerCase(), meta: fence[4]!.trim(), code: body.join("\n"), line: lineOffset + start + 1 });
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      const text = heading[2]!;
      out.push({ type: "heading", level: heading[1]!.length, text, id: unique(heading[3] ?? slugify(text)) });
      i++;
      continue;
    }

    if (RULE.test(line)) {
      out.push({ type: "hr" });
      i++;
      continue;
    }

    const demo = DEMO.exec(line);
    if (demo) {
      out.push({ type: "demo", name: demo[1]! });
      i++;
      continue;
    }

    if (/^\s*>/.test(line)) {
      const start = i;
      const inner: string[] = [];
      while (i < lines.length && /^\s*>/.test(lines[i]!)) {
        inner.push(lines[i]!.replace(/^\s*> ?/, ""));
        i++;
      }
      let callout: CalloutKind | null = null;
      const tag = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*$/i.exec(inner[0] ?? "");
      if (tag) {
        callout = tag[1]!.toLowerCase() as CalloutKind;
        inner.shift();
      }
      // The [!TAG] line was shifted off, so the inner lines start one later
      out.push({ type: "quote", callout, blocks: parseBlocks(inner, lineOffset + start + (tag ? 1 : 0), unique) });
      continue;
    }

    if (line.includes("|") && i + 1 < lines.length && TABLE_SEP.test(lines[i + 1]!)) {
      const head = splitRow(line);
      const align = splitRow(lines[i + 1]!).map((c): Align =>
        c.startsWith(":") && c.endsWith(":") ? "center" : c.endsWith(":") ? "right" : c.startsWith(":") ? "left" : "",
      );
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i]!.includes("|") && lines[i]!.trim()) {
        rows.push(splitRow(lines[i]!));
        i++;
      }
      out.push({ type: "table", head, align, rows });
      continue;
    }

    const list = LIST.exec(line);
    if (list) {
      i = parseList(lines, i, lineOffset, unique, out);
      continue;
    }

    // Paragraph: runs until a blank line or the start of another block
    const para: string[] = [line.trim()];
    i++;
    while (i < lines.length && lines[i]!.trim() && !isBlockStart(lines[i]!) &&
      !(lines[i]!.includes("|") && i + 1 < lines.length && TABLE_SEP.test(lines[i + 1]!))) {
      para.push(lines[i]!.trim());
      i++;
    }
    out.push({ type: "paragraph", text: para.join(" ") });
  }
  return out;
}

function parseList(
  lines: string[],
  i: number,
  lineOffset: number,
  unique: (id: string) => string,
  out: Block[],
): number {
  const first = LIST.exec(lines[i]!)!;
  const base = first[1]!.length;
  const ordered = /\d/.test(first[2]!);
  const items: Block[][] = [];

  while (i < lines.length) {
    const m = LIST.exec(lines[i]!);
    if (!m || m[1]!.length !== base || /\d/.test(m[2]!) !== ordered) break;
    const contentIndent = base + m[2]!.length + 1;
    const start = i;
    const itemLines = [m[3]!];
    i++;
    while (i < lines.length) {
      const l = lines[i]!;
      if (!l.trim()) {
        // A blank line continues the item only if indented content follows
        let j = i;
        while (j < lines.length && !lines[j]!.trim()) j++;
        if (j < lines.length && indentOf(lines[j]!) >= contentIndent) {
          for (; i < j; i++) itemLines.push("");
          continue;
        }
        break;
      }
      const ind = indentOf(l);
      if (ind >= contentIndent) {
        itemLines.push(l.slice(contentIndent));
      } else if (ind > base) {
        // Nested content indented less than the marker width (e.g. 2 spaces under "1. ")
        itemLines.push(l.slice(ind));
      } else if (!isBlockStart(l)) {
        itemLines.push(l.trim()); // lazy paragraph continuation
      } else {
        break;
      }
      i++;
    }
    items.push(parseBlocks(itemLines, lineOffset + start, unique));
  }

  out.push({ type: "list", ordered, start: ordered ? parseInt(first[2]!, 10) : 1, items });
  return i;
}

// =============================================================================
// INLINE
// =============================================================================

export type Inline =
  | { type: "text"; text: string }
  | { type: "code"; text: string }
  | { type: "strong"; children: Inline[] }
  | { type: "em"; children: Inline[] }
  | { type: "link"; href: string; children: Inline[] };

const INLINE = /(`+)([\s\S]*?[^`]|[^`])\1(?!`)|\*\*([\s\S]+?)\*\*|(?<![\w*])\*(?!\s)([^*]+?)\*(?![\w*])|\[([^\]]+)\]\(([^)\s]+)\)/g;

/** Parse inline Markdown (`code`, **strong**, *em*, [link](href)). */
export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  let last = 0;
  // A fresh regex per call: the recursion for **strong** etc. would otherwise reset a shared lastIndex
  const re = new RegExp(INLINE.source, "g");
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) out.push({ type: "text", text: text.slice(last, m.index) });
    if (m[1]) out.push({ type: "code", text: m[2]!.replace(/^ (.*) $/, "$1") });
    else if (m[3] !== undefined) out.push({ type: "strong", children: parseInline(m[3]) });
    else if (m[4] !== undefined) out.push({ type: "em", children: parseInline(m[4]) });
    else out.push({ type: "link", href: m[6]!, children: parseInline(m[5]!) });
    last = re.lastIndex;
  }
  if (last < text.length) out.push({ type: "text", text: text.slice(last) });
  return out;
}

/** Every link target in a document (for the link checker). */
export function collectLinks(blocks: Block[]): string[] {
  const links: string[] = [];
  const visitInline = (nodes: Inline[]) => {
    for (const n of nodes) {
      if (n.type === "link") links.push(n.href);
      if ("children" in n) visitInline(n.children);
    }
  };
  const visit = (bs: Block[]) => {
    for (const b of bs) {
      if (b.type === "paragraph" || b.type === "heading") visitInline(parseInline(b.text));
      else if (b.type === "list") b.items.forEach(visit);
      else if (b.type === "quote") visit(b.blocks);
      else if (b.type === "table") [b.head, ...b.rows].flat().forEach((c) => visitInline(parseInline(c)));
    }
  };
  visit(blocks);
  return links;
}

// =============================================================================
// CODE SAMPLES
// =============================================================================

/** Languages whose samples are type-checked unless marked `nocheck`. */
export const CHECKED_LANGS = new Set(["ts", "typescript"]);

/**
 * Lines hidden from readers but kept for the type checker:
 * `// @ts-expect-error` (the next line must be a type error) and any line
 * ending in `// @hide` (setup a fragment needs to compile).
 */
export function isHiddenLine(line: string): boolean {
  const t = line.trim();
  return t.startsWith("// @ts-expect-error") || /\/\/\s*@hide\s*$/.test(t);
}

/** The code readers see and copy (hidden lines apply to checked languages only). */
export function visibleCode(code: string, lang = "ts"): string {
  if (!CHECKED_LANGS.has(lang)) return code;
  return code
    .split("\n")
    .filter((l) => !isHiddenLine(l))
    .join("\n");
}
