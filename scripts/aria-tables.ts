/**
 * Writes src/core/a11y/aria-tables.ts from two W3C Recommendations: what each
 * role supports and needs (WAI-ARIA 1.2), and which roles each HTML element
 * may have (ARIA in HTML). And src/core/a11y/aria-types.ts, the same facts as
 * types: which roles and ARIA props each element function takes.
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
const TYPES_OUT = join(ROOT, "src/core/a11y/aria-types.ts");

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

interface Role { readonly attrs: string[]; readonly deprecated: string[]; readonly context: string[]; readonly owns: string[]; readonly noName: boolean; readonly leaf: boolean }
const roles = new Map<string, Role>();
for (const m of aria.matchAll(/<section class="role[^"]*" id="([a-z]+)"[^>]*>(?:(?!<section class="role)[\s\S])*?<table class="role-features">([\s\S]*?)<\/table>/g)) {
  const [, name, table] = m as unknown as [string, string, string];
  const cell = (cls: string): string => new RegExp(`<td class="${cls}"[^>]*>([\\s\\S]*?)</td>`).exec(table)?.[1] ?? "";
  if (/true/i.test(text(cell("role-abstract")))) continue;
  const attrs = (cls: string): string[] => [...cell(cls).matchAll(/href="#(aria-[a-z]+)"/g)].map((a) => a[1]!);
  const named = (cls: string): string[] => [...cell(cls).matchAll(/href="#([a-z]+)" class="role-reference"/g)].map((a) => a[1]!);
  roles.set(name, {
    // `aria-disabled (state) deprecated on this role in ARIA 1.2`
    deprecated: sorted((cell("role-properties") + cell("role-inherited")).split("<li").filter((li) => li.includes("deprecated on this role")).flatMap((li) => [...li.matchAll(/href="#(aria-[a-z]+)"/g)].map((a) => a[1]!))),
    attrs: sorted([...attrs("role-required-properties"), ...attrs("role-properties"), ...attrs("role-inherited")]),
    context: sorted(named("role-scope")),
    // `group → menuitem`: only the menuitem counts, a group may be around it
    owns: sorted([...cell("role-mustcontain").replace(/<a[^>]*><code>[a-z]+<\/code><\/a>\s*<abbr title="containing"/g, "").matchAll(/href="#([a-z]+)" class="role-reference"/g)].map((a) => a[1]!)),
    noName: attrs("role-disallowed").includes("aria-label"),
    leaf: /true/i.test(text(cell("role-childpresentational"))),
  });
}
// The page gives `none` no table: it is another name for `presentation`
roles.set("none", roles.get("presentation")!);
if (roles.size < 80) throw new Error(`only ${roles.size} roles found: the page's markup has changed`);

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
/** Rows whose role depends on where the element is: every role it has in some place. */
const NATIVE: Readonly<Record<string, string>> = {
  "input[list]": "combobox",
  footer: "contentinfo generic",
  header: "banner generic",
  li: "listitem",
  td: "cell gridcell",
  th: "cell columnheader gridcell rowheader",
  tr: "row",
};
interface HtmlElement {
  readonly roles: string; readonly aria: boolean; readonly noName: boolean;
  /** Without a `role`: the roles whose ARIA attributes it takes, attributes named one by one, and those the text says not to use. */
  readonly native: readonly string[]; readonly also: readonly string[]; readonly never: readonly string[];
  /** Takes `aria-hidden` and nothing else. */
  readonly hideable: boolean;
}
const elements = new Map<string, HtmlElement>();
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
  // "Authors SHOULD NOT use the aria-selected attribute": HTML says the same thing already
  const sentences = says.replace(/^No role (?=Global)/, "").split(/(?<=\.)\s+(?=[A-Z(])/);
  const names = (list: readonly string[]): string[] => list.flatMap((t) => t.match(/\baria-[a-z]+(?![-a-z*])/g) ?? []).filter((a) => a !== "aria-hidden");
  const forbids = (t: string): boolean => /(?:SHOULD|MUST) NOT use the aria-/.test(t);
  const applicable = /^No role\b/.test(says) ? [...says.matchAll(/applicable to the ([a-z]+)(?: or ([a-z]+))? role/g)].flatMap((m) => [m[1]!, m[2]]).filter((r): r is string => r !== undefined && roles.has(r)) : [];
  for (const key of keys) {
    elements.set(key, {
      native: sorted(NATIVE[key]?.split(" ") ?? [...implicit.filter((r) => roles.has(r)), ...applicable]),
      also: sorted(names(sentences.filter((t) => /^(?:Global|Otherwise)/.test(t) && !forbids(t)))),
      never: sorted(names(sentences.filter(forbids))),
      hideable: /MAY specify the aria-hidden|except aria-hidden/.test(says),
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

// ── The same facts as types ─────────────────────────────────────────────────

/** Deprecated on every role since ARIA 1.1; no browser does anything with them. */
const DEAD = ["aria-dropeffect", "aria-grabbed"];
const NAMING = ["aria-label", "aria-labelledby", "aria-roledescription"];
const used = new Map([...roles].map(([name, r]) => {
  const names = r.noName || name === "none" ? [] : NAMING;
  return [name, new Set([...r.attrs.filter((a) => !NAMING.includes(a) && !DEAD.includes(a) && !r.deprecated.includes(a)), ...names])] as const;
}));
const shared = [...used.values()].reduce((a, b) => a.intersection(b));
const extra = (names: Iterable<string>): string[] => sorted([...names].filter((a) => !shared.has(a)));
/** What later drafts add next to an attribute, already supported by browsers. */
const LATER: Readonly<Record<string, string>> = { "aria-label": "aria-braillelabel", "aria-roledescription": "aria-brailleroledescription", "aria-colindex": "aria-colindextext", "aria-rowindex": "aria-rowindextext" };
const withLater = (names: readonly string[]): string[] => sorted(names.flatMap((a) => LATER[a] !== undefined ? [a, LATER[a]] : [a]));
const union = (items: readonly string[]): string => items.length === 0 ? "never" : items.map((i) => JSON.stringify(i)).join(" | ");

const groups = new Map<string, string[]>();
for (const [name, attrs] of [...used].sort(([a], [b]) => a.localeCompare(b))) {
  const key = union(withLater(extra(attrs)));
  groups.set(key, [...(groups.get(key) ?? []), name]);
}
/** What a type can't see: in a list or table with another role, these may have any. `allowedRoles()` checks them in place. */
const ANYWHERE = ["li", "td", "th", "tr"];
const row = ([key, e]: readonly [string, HtmlElement]): string => {
  const native = new Set([...e.native.flatMap((r) => [...used.get(r)!]), ...(e.native.length === 0 ? NAMING : []), ...e.also]);
  if (e.noName) for (const a of NAMING) native.delete(a);
  const own = e.aria ? union(withLater(extra(native).filter((a) => !e.never.includes(a)))) : e.hideable ? JSON.stringify("hidden") : "false";
  const taken = e.roles === "*" || ANYWHERE.includes(key) ? "AnyRole" : union(e.roles === "" || own === "false" ? [] : e.roles.split(" "));
  return `  ${/^[a-z][a-z0-9]*$/.test(key) ? key : JSON.stringify(key)}: { roles: ${taken}; aria: ${own}; never: ${union(e.never)} };`;
};
const types = `// Generated by scripts/aria-tables.ts. Don't edit: change the script and run it again.
//
// WAI-ARIA 1.2:  ${ARIA_URL}
// ARIA in HTML:  ${HTML_ARIA_URL}
//
// Types only: which roles and ARIA attributes each element takes, for its props.

/** ARIA attributes every role takes, except the ones ARIA has deprecated. */
export type SharedAria = ${union(sorted([...shared, "aria-description"]))};

/** Roles that take the same ARIA attributes, and which ones besides {@link SharedAria}. */
export type RoleGroup =
${[...groups].map(([attrs, names]) => `  | { roles: ${union(names)}; aria: ${attrs} }`).join("\n")};

/** Every role an author may use. */
export type AnyRole = RoleGroup["roles"];

/**
 * Each element's row in ARIA in HTML: the roles it may be given; the ARIA
 * attributes it takes without one, besides {@link SharedAria} (\`false\` when it
 * takes none at all, \`"hidden"\` when only \`aria-hidden\`); and those it never takes, because an HTML attribute says the same.
 */
export interface ElementAria {
${[...elements].sort(([a], [b]) => a.localeCompare(b)).map(row).join("\n")}
}
`;

if (args.includes("--check")) {
  for (const [file, text] of [[OUT, out], [TYPES_OUT, types]] as const) {
    if (readFileSync(file, "utf8") !== text) { console.error(`${file} differs from the W3C pages: run bun scripts/aria-tables.ts`); process.exit(1); }
  }
  console.log("✓ aria-tables.ts and aria-types.ts match the W3C pages");
} else {
  writeFileSync(OUT, out);
  writeFileSync(TYPES_OUT, types);
  console.log(`wrote ${OUT} and ${TYPES_OUT}: ${roles.size} roles in ${groups.size} groups, ${elements.size} elements`);
}
