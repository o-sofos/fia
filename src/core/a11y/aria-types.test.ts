/**
 * The types in aria-types.ts and the functions the audit and fia-analyzer ask
 * (aria-data.ts) come from the same W3C tables. What the types offer, neither
 * may report: otherwise an editor suggests a mistake.
 */
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { allowedRoles, refuses, supports } from "./aria-data";

const source = readFileSync(join(import.meta.dir, "aria-types.ts"), "utf8");
const names = (union: string): string[] => [...union.matchAll(/"([^"]+)"/g)].map((m) => m[1]!);
const shared = names(/type SharedAria = ([^;]+);/.exec(source)![1]!);
const groups = [...source.matchAll(/\| \{ roles: ([^;]+); aria: ([^}]+) \}/g)].map((m) => ({ roles: names(m[1]!), aria: names(m[2]!) }));
const rows = [...source.matchAll(/^ {2}"?([a-z0-9]+)(?:\[([a-z-]+)\])?"?: \{ roles: ([^;]+); aria: ([^;]+); never: ([^;]+) \};$/gm)]
  .map((m) => ({ tag: m[1]!, form: m[2], roles: m[3]!, aria: m[4]!, never: names(m[5]!) }));

/** The attributes that put an element in its row: `a[href]`, `input[checkbox]`. */
const attributes = (tag: string, form: string | undefined): Readonly<Record<string, string>> =>
  form === undefined ? {} : tag === "input" ? (form === "list" ? { type: "text", list: "l" } : { type: form }) : form === "decorative" ? { alt: "" } : form === "list" ? { multiple: "" } : { [form]: "/" };

/** Newer than ARIA 1.2: neither the audit nor the analyzer has an opinion on them. */
const LATER = /^aria-(?:braille|description$|colindextext|rowindextext)/;

test("the types' roles are ones the audit and fia-analyzer allow on the element", () => {
  expect(rows.length).toBeGreaterThan(120);
  const wrong: string[] = [];
  for (const { tag, form, roles } of rows) {
    const attr = attributes(tag, form);
    const allowed = allowedRoles(tag, (name) => attr[name]);
    if (allowed === undefined || roles === "AnyRole") continue; // any role, or one that depends on what is around it
    for (const role of names(roles)) if (!allowed.has(role)) wrong.push(`${tag}[${form ?? ""}] role=${role}`);
  }
  expect(wrong).toEqual([]);
});

test("the ARIA attributes the types give a role are ones it supports", () => {
  expect(groups.flatMap((g) => g.roles).length).toBeGreaterThan(80);
  const wrong: string[] = [];
  for (const { roles, aria } of groups) for (const role of roles) {
    for (const attribute of [...shared, ...aria]) if (!LATER.test(attribute) && !supports(role, attribute)) wrong.push(`${role} ${attribute}`);
  }
  expect(wrong).toEqual([]);
});

test("the types leave out what the element's HTML attributes already say", () => {
  const wrong: string[] = [];
  for (const { tag, form, aria, never } of rows) {
    const attr = attributes(tag, form);
    for (const attribute of names(aria)) {
      if (attribute === "hidden") continue; // only aria-hidden
      if (never.includes(attribute) || refuses(tag, (name) => attr[name], attribute) !== undefined) wrong.push(`${tag}[${form ?? ""}] ${attribute}`);
    }
  }
  expect(wrong).toEqual([]);
});
