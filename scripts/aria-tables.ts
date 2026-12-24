/**
 * Writes src/core/a11y/aria-tables.ts from two W3C Recommendations: what each
 * role supports and needs (WAI-ARIA 1.2), and which roles each HTML element
 * may have (ARIA in HTML).
 *
 * Run it by hand when a new edition comes out: change the dated URLs, run it,
 * and read the diff. The dates are in the output, so the tables always say
 * which text they come from.
 *
 *   bun scripts/aria-tables.ts [--check]
 *   bun scripts/aria-tables.ts --aria <file.html> --html-aria <file.html>
 */

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./lib/workspace";

const ARIA_URL = "https://www.w3.org/TR/2023/REC-wai-aria-1.2-20230606/";
const HTML_ARIA_URL = "https://www.w3.org/TR/2026/REC-html-aria-20260811/";
const OUT = join(ROOT, "src/core/a11y/aria-tables.ts");

const args = process.argv.slice(2);
const option = (name: string): string | undefined => { const i = args.indexOf(name); return i === -1 ? undefined : args[i + 1]; };
const page = async (file: string | undefined, url: string): Promise<string> => {
  if (file !== undefined) return readFileSync(file, "utf8");
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.text();
};
const [aria, htmlAria] = await Promise.all([page(option("--aria"), ARIA_URL), page(option("--html-aria"), HTML_ARIA_URL)]);

const text = (html: string): string => html.replace(/<[^>]+>/g, "").replaceAll("&nbsp;", " ").replace(/\s+/g, " ").trim();
const sorted = (list: Iterable<string>): string[] => [...new Set(list)].sort();

// ── WAI-ARIA: one "Characteristics" table per role ──────────────────────────

interface Role { readonly attrs: string[]; readonly context: string[]; readonly owns: string[]; readonly noName: boolean; readonly leaf: boolean }
const roles = new Map<string, Role>();
for (const m of aria.matchAll(/<section class="role[^"]*" id="([a-z]+)"[^>]*>[\s\S]*?<table class="role-features">([\s\S]*?)<\/table>/g)) {
  const [, name, table] = m as unknown as [string, string, string];
  const cell = (cls: string): string => new RegExp(`<td class="${cls}"[^>]*>([\\s\\S]*?)</td>`).exec(table)?.[1] ?? "";
  if (/true/i.test(text(cell("role-abstract")))) continue;
  const attrs = (cls: string): string[] => [...cell(cls).matchAll(/href="#(aria-[a-z]+)"/g)].map((a) => a[1]!);
  const named = (cls: string): string[] => [...cell(cls).matchAll(/href="#([a-z]+)" class="role-reference"/g)].map((a) => a[1]!);
  roles.set(name, {
    attrs: sorted([...attrs("role-required-properties"), ...attrs("role-properties"), ...attrs("role-inherited")]),
    context: sorted(named("role-scope")),
    // `group → menuitem`: only the menuitem counts, a group may be around it
    owns: sorted([...cell("role-mustcontain").replace(/<a[^>]*><code>[a-z]+<\/code><\/a>\s*<abbr title="containing"/g, "").matchAll(/href="#([a-z]+)" class="role-reference"/g)].map((a) => a[1]!)),
    noName: attrs("role-disallowed").includes("aria-label"),
    leaf: /true/i.test(text(cell("role-childpresentational"))),
  });
}
if (roles.size < 75) throw new Error(`only ${roles.size} roles found: the page's markup has changed`);

const everywhere = [...roles.values()].map((r) => new Set(r.attrs)).reduce((a, b) => a.intersection(b));
// Every role takes these but the ones that may not have a name
for (const a of ["aria-label", "aria-labelledby", "aria-roledescription"]) everywhere.add(a);

// ── ARIA in HTML: one row per element ───────────────────────────────────────

const KEYS: Readonly<Record<string, readonly string[]>> = {
  "h1 to h6": ["h1", "h2", "h3", "h4", "h5", "h6"],
  "img": ["img"],
  "img with empty alt and no accessible name": ["img[decorative]"],
  "select (rendered as a drop-down box)": ["select"],
  "select (rendered as a list box)": ["select[list]"],
  "option element that is in a list of options or that represents a suggestion in a datalist": ["option"],
  "input type=text or with a missing or invalid type, with no list attribute": ["input[text]"],
  "input type=text, search, tel, url, email, or with a missing or invalid type, with a list attribute": ["input[list]"],
  "SVG": ["svg"],
};
/**
 * Rows whose roles depend on where the element is, in prose: what they may be
 * in their usual place. `allowedRoles()` in aria-data.ts knows the exceptions.
 */
const IN_PLACE: Readonly<Record<string, string>> = {
  button: "button checkbox combobox gridcell link menuitem menuitemcheckbox menuitemradio option radio separator slider switch tab treeitem",
  footer: "contentinfo generic group none presentation",
  header: "banner generic group none presentation",
  "input[list]": "combobox",
  li: "listitem",
  summary: "",
  td: "cell gridcell",
  th: "cell columnheader gridcell rowheader",
  tr: "row",
};
const SKIP = /custom element|^selectedcontent$|^slot$/;
const elements = new Map<string, { readonly roles: string; readonly aria: boolean; readonly noName: boolean }>();
const table = htmlAria.slice(htmlAria.indexOf("Implicit ARIA semantics"));
for (const row of table.slice(0, table.indexOf("</table>")).split(/<tr\b/).slice(1)) {
  const cells = row.split(/<t[dh]\b[^>]*>/).slice(1);
  if (cells.length < 3) continue;
  const name = text(cells[0]!).replace(/\s*\bNote\b.*$/, "");
  if (SKIP.test(name)) continue;
  const implicit = [...text(cells[1]!).matchAll(/role=([a-z]+)/g)].map((m) => m[1]!);
  const says = text(cells[2]!);
  const listed = [...cells[2]!.replace(/DPub[\s\S]*?<\/p>/g, "").matchAll(/>([a-z]+)<\/(?:a|code)>/g)].map((m) => m[1]!).filter((r) => roles.has(r));
  const open = /\b[Aa]ny role\b/.test(says) && !/^If the ancestor|^If the li|^No role other than listitem/.test(says);
  const input = /^input type=([a-z-]+)/.exec(name)?.[1];
  const keys = KEYS[name] ?? (input !== undefined ? [`input[${input}]`] : [name.replace(/ with href$/, "[href]").replace(/ without href$/, "")]);
  for (const key of keys) {
    elements.set(key, {
      roles: IN_PLACE[key] !== undefined ? IN_PLACE[key] : open ? "*" : /^No role(?! other)/.test(says) ? "" : sorted([...listed, ...implicit.filter((r) => roles.has(r))]).join(" "),
      aria: !/No(?: role or)? aria-\* attributes|no other allowed aria-\* attributes/i.test(says) || key === "button",
      // header and footer have a name when they are landmarks
      noName: /Naming Prohibited/.test(says) && !/Naming Prohibited if/.test(says),
    });
  }
}
if (elements.size < 120) throw new Error(`only ${elements.size} elements found: the page's markup has changed`);

// ── Write it ────────────────────────────────────────────────────────────────

const record = (entries: readonly (readonly [string, string])[]): string => `{\n${entries.map(([k, v]) => `  ${/^[a-z][a-z0-9]*$/.test(k) ? k : JSON.stringify(k)}: ${JSON.stringify(v)},\n`).join("")}}`;
const list = (items: Iterable<string>): string => JSON.stringify(sorted(items).join(" "));
const of = (get: (r: Role) => readonly string[]): string => record([...roles].sort(([a], [b]) => a.localeCompare(b)).map(([k, r]) => [k, get(r).join(" ")] as const).filter(([, v]) => v !== ""));

const out = `// Generated by scripts/aria-tables.ts. Don't edit: change the script and run it again.
//
// WAI-ARIA 1.2:  ${ARIA_URL}
// ARIA in HTML:  ${HTML_ARIA_URL}

/** ARIA attributes every role takes. */
export const GLOBAL_ATTRS: string = ${list(everywhere)};

/** ARIA attributes each role takes besides the global ones, required or not. */
export const ROLE_ATTRS: Readonly<Record<string, string>> = ${of((r) => r.attrs.filter((a) => !everywhere.has(a)))};

/** Roles that mean something only inside one of these. */
export const ROLE_CONTEXT: Readonly<Record<string, string>> = ${of((r) => r.context)};

/** What each role must contain, directly or in a group: one of these. */
export const ROLE_OWNS: Readonly<Record<string, string>> = ${of((r) => r.owns)};

/** Roles that may not have a name. */
export const UNNAMED_ROLES: string = ${list([...roles].filter(([, r]) => r.noName).map(([k]) => k))};

/** Roles whose content is only read as their name, so roles inside them are lost. */
export const LEAF_ROLES: string = ${list([...roles].filter(([, r]) => r.leaf).map(([k]) => k))};

/** The roles an HTML element may be given; \`*\` is any. */
export const ELEMENT_ROLES: Readonly<Record<string, string>> = ${record([...elements].sort(([a], [b]) => a.localeCompare(b)).map(([k, e]) => [k, e.roles] as const))};

/** Elements that may not have a name, unless a role gives them one. */
export const UNNAMED_ELEMENTS: string = ${list([...elements].filter(([, e]) => e.noName).map(([k]) => k))};

/** Elements that take no ARIA attributes (\`br\`, \`picture\` and \`wbr\` may be hidden). */
export const NO_ARIA: string = ${list([...elements].filter(([, e]) => !e.aria).map(([k]) => k))};
`;

if (args.includes("--check")) {
  if (readFileSync(OUT, "utf8") !== out) { console.error("src/core/a11y/aria-tables.ts differs from the W3C pages: run bun scripts/aria-tables.ts"); process.exit(1); }
  console.log("✓ aria-tables.ts matches the W3C pages");
} else {
  writeFileSync(OUT, out);
  console.log(`wrote ${OUT}: ${roles.size} roles, ${elements.size} elements`);
}
