/**
 * Renders the extracted API as a Markdown page, so the API reference goes
 * through the same renderer, outline and search as the hand-written pages.
 * Pure: the build writes it to docs/api.md (which the site fetches for
 * #/api) and into llms-full.txt, and scripts/check-docs.ts uses it to
 * validate links into the reference.
 */

import type { ApiEntry } from "../site-data";

const ORDER = [
  "Mounting",
  "Dev server and build",
  "Reactivity",
  "Control flow",
  "Execution context",
  "Element utilities",
  "Testing",
  "Diagnostics",
  "Types",
  "HTML elements",
  "SVG elements",
];

const INTRO = `# API reference

Everything the public entry points export, generated from the JSDoc in \`src/core\` on every docs build. To change an entry, edit the comment on its declaration.

| Entry point | Contents |
|---|---|
| \`fia\` | Everything below |
| \`fia/signals\` | Reactivity only, no DOM |
| \`fia/elements\` | Reactivity, HTML elements and \`mount\` |
| \`fia/control\` | Reactivity and \`Show\`, \`Each\`, \`Match\` |
| \`fia/svg\` | SVG elements and their types |

All entry points tree-shake the same way, so pick the one that reads best. See [Installation](installation.md#entry-points).`;

const fence = (code: string, meta = "nocheck") => {
  const ticks = code.includes("```") ? "````" : "```";
  return `${ticks}ts ${meta}\n${code}\n${ticks}`;
};

function entryMarkdown(e: ApiEntry, repo: string): string {
  const out: string[] = [`### \`${e.name}\` {#${e.name}}`, ""];
  if (e.deprecated) out.push(`> [!WARNING]\n> **Deprecated.** ${e.deprecated}`, "");
  out.push(fence(e.signature), "");
  if (e.doc) out.push(e.doc, "");
  if (e.params.length) {
    out.push("**Parameters**", "", ...e.params.map((p) => `- \`${p.name}\`${p.doc ? `: ${p.doc.replace(/\n+/g, " ")}` : ""}`), "");
  }
  if (e.returns) out.push(`**Returns** ${e.returns.replace(/\n+/g, " ")}`, "");
  for (const ex of e.examples) out.push(fence(ex), "");
  const [path, line] = e.source.split("#");
  out.push(`Exported from ${e.from.map((f) => `\`${f}\``).join(", ")} · [Source](${repo}/blob/main/${path}#${line})`, "");
  return out.join("\n");
}

export function apiMarkdown(api: readonly ApiEntry[], repo: string): string {
  const groups = new Map<string, ApiEntry[]>();
  for (const e of api) {
    const list = groups.get(e.category) ?? [];
    list.push(e);
    groups.set(e.category, list);
  }

  const parts = [INTRO];
  for (const category of [...ORDER, ...[...groups.keys()].filter((c) => !ORDER.includes(c))]) {
    const entries = groups.get(category);
    if (!entries?.length) continue;
    const id = category.toLowerCase().replace(/\s+/g, "-");
    parts.push(`## ${category} {#${id}}`);

    if (category === "HTML elements") {
      parts.push(
        "One factory per HTML tag, all with the call shapes described in [Elements](guide/elements.md). Exported from `fia` and `fia/elements`.",
        entries.map((e) => `\`${e.name}\``).join(" "),
      );
    } else if (category === "SVG elements") {
      const own = entries.filter((e) => e.from.includes("fia/svg"));
      const prefixed = entries.filter((e) => !e.from.includes("fia/svg"));
      parts.push(
        "Exported from `fia/svg` under their tag names. See [SVG](guide/svg.md).",
        own.map((e) => `\`${e.name}\``).join(" "),
        "The main `fia` entry re-exports common ones with an `svg` prefix, so they don't clash with HTML names:",
        prefixed.map((e) => `\`${e.name}\``).join(" "),
      );
    } else if (category === "Types") {
      const attrs = entries.filter((e) => /^SVG\w+Attributes$/.test(e.name));
      const rest = entries.filter((e) => !attrs.includes(e));
      parts.push(...rest.map((e) => entryMarkdown(e, repo)));
      if (attrs.length) {
        parts.push(
          "### SVG attribute types {#svg-attribute-types}",
          "Props accepted by each SVG element factory, exported from `fia/svg`:",
          attrs.map((e) => `\`${e.name}\``).join(" "),
        );
      }
    } else {
      parts.push(...entries.map((e) => entryMarkdown(e, repo)));
    }
  }
  return parts.join("\n\n") + "\n";
}
