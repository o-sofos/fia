import { a, blockquote, div, h1, h2, h3, h4, hr, li, ol, p, table, tbody, td, th, thead, tr, ul } from "fia";
import { parseInline, plainText, type Block, type CalloutKind, type Inline } from "../lib/markdown";
import { resolveLink } from "../lib/links";
import { CodeBlock } from "./code";
import { Demo } from "./demo";
import { scrollBox } from "./scroll-box";

const CALLOUT_TITLE: Record<CalloutKind, string> = {
  note: "Note",
  tip: "Tip",
  important: "Important",
  warning: "Warning",
  caution: "Caution",
};

function inlineNodes(nodes: Inline[], slug: string): Node[] {
  return nodes.map((n): Node => {
    switch (n.type) {
      case "text":
        return document.createTextNode(n.text);
      case "code": {
        const el = document.createElement("code");
        el.textContent = n.text;
        return el;
      }
      case "strong":
      case "em": {
        const el = document.createElement(n.type);
        el.append(...inlineNodes(n.children, slug));
        return el;
      }
      case "link": {
        const el = document.createElement("a");
        const target = resolveLink(n.href, slug);
        if (target.kind === "external") {
          el.href = target.href;
          el.target = "_blank";
          el.rel = "noopener noreferrer";
          el.className = "external";
        } else {
          el.href = target.route;
        }
        el.append(...inlineNodes(n.children, slug));
        return el;
      }
    }
  });
}

/** Append inline Markdown to an element */
export function appendInline(el: HTMLElement, text: string, slug: string) {
  el.append(...inlineNodes(parseInline(text), slug));
}

function Heading(level: number, text: string, id: string, slug: string) {
  const content = (el: HTMLElement) => {
    appendInline(el, text, slug);
    if (level > 1) {
      a({ class: "anchor", href: `#/${slug}#${id}`, ariaLabel: "Link to this section", textContent: "#" });
    }
  };
  // Named by its text alone, without the "Link to this section" inside it
  const ariaLabel = plainText(text);
  if (level === 1) h1({ id, class: "page-title", ariaLabel }, content);
  else if (level === 2) h2({ id, ariaLabel }, content);
  else if (level === 3) h3({ id, ariaLabel }, content);
  else h4({ id, ariaLabel }, content);
}

/** Render parsed Markdown into the current context */
export function MarkdownView(blocks: Block[], slug: string, tight = false): void {
  for (const b of blocks) {
    switch (b.type) {
      case "heading":
        Heading(b.level, b.text, b.id, slug);
        break;
      case "paragraph":
        if (tight) div({ class: "tight" }, (el) => appendInline(el, b.text, slug));
        else p((el) => appendInline(el, b.text, slug));
        break;
      case "code":
        CodeBlock(b.code, b.lang, /title="([^"]+)"/.exec(b.meta)?.[1]);
        break;
      case "list": {
        const items = () => {
          for (const item of b.items) {
            li(() => MarkdownView(item, slug, item.length === 1 || item.every((x) => x.type !== "paragraph" || x === item[0])));
          }
        };
        if (b.ordered) ol({ start: b.start }, items);
        else ul(items);
        break;
      }
      case "quote":
        if (b.callout) {
          const kind = b.callout;
          div({ class: `callout callout-${kind}`, role: "note" }, () => {
            p({ class: "callout-title", textContent: CALLOUT_TITLE[kind] });
            MarkdownView(b.blocks, slug);
          });
        } else {
          blockquote(() => MarkdownView(b.blocks, slug));
        }
        break;
      case "table":
        div({ class: "table-wrap" }, (el) => {
          scrollBox(el, "Table");
          table(() => {
            thead(() =>
              tr(() =>
                b.head.forEach((cell, i) => {
                  const style = { textAlign: b.align[i] || "left" } as const;
                  // An empty corner heads nothing, so it isn't a header cell
                  if (cell === "") td({ style });
                  else th({ style, scope: "col" }, (el) => appendInline(el, cell, slug));
                }),
              ),
            );
            tbody(() => {
              for (const row of b.rows) {
                tr(() => row.forEach((cell, i) => td({ style: { textAlign: b.align[i] || "left" } }, (el) => appendInline(el, cell, slug))));
              }
            });
          });
        });
        break;
      case "hr":
        hr();
        break;
      case "demo":
        Demo(b.name);
        break;
    }
  }
}
