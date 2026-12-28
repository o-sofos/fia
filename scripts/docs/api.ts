/**
 * Extracts the public API from the entry points' export lists and the JSDoc
 * on each declaration, for the docs site's API reference and for
 * scripts/check-docs.ts.
 *
 * This reads the source text instead of using the TypeScript compiler API
 * (TypeScript 7's JS API is still unstable). check-docs.ts cross-checks the
 * result against the entry points' runtime exports, so a parsing gap fails
 * the gate instead of silently dropping an export.
 */

import { existsSync, readFileSync } from "fs";
import { dirname, join, relative } from "path";
import type { ApiEntry, ApiKind, ApiParam } from "../../src/docs/site-data";

export const ROOT = join(import.meta.dir, "../..");

/** Public entry points, as package.json/jsr.json map them */
export const ENTRY_POINTS: readonly [specifier: string, file: string][] = [
  ["fia", "src/core/mod.ts"],
  ["fia/signals", "src/core/signals.ts"],
  ["fia/result", "src/core/result/result.ts"],
  ["fia/elements", "src/core/elements-entry.ts"],
  ["fia/control", "src/core/control-entry.ts"],
  ["fia/svg", "src/core/svg/svg.ts"],
  ["fia/dev", "src/core/dev/dev.ts"],
  ["fia/a11y", "src/core/a11y/audit.ts"],
  ["fia/devtools", "src/core/devtools/devtools.ts"],
  ["fia/server", "src/core/server/server.ts"],
  ["fia/analyzer", "src/core/analyzer/analyzer.ts"],
  ["fia/check", "src/core/check-entry.ts"],
  ["fia/build", "src/core/build/build.ts"],
  ["fia/testing", "src/testing/mod.ts"],
];

interface ExportRef {
  /** Repo-relative file that declares it */
  file: string;
  /** Name in the declaring file */
  orig: string;
  isType: boolean;
}

const read = (file: string) => readFileSync(join(ROOT, file), "utf8");

/** Remove comments (keeps string contents such as URLs intact enough for export scanning). */
function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
}

function resolveModule(fromFile: string, spec: string): string {
  const base = join(dirname(fromFile), spec);
  for (const candidate of [base, `${base}.ts`, join(base, "index.ts")]) {
    if (existsSync(join(ROOT, candidate)) && candidate.endsWith(".ts")) return candidate;
  }
  throw new Error(`[api] cannot resolve "${spec}" from ${fromFile}`);
}

function parseSpecifiers(list: string, typeOnly: boolean) {
  return list
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const isType = typeOnly || s.startsWith("type ");
      const [orig = "", alias] = s.replace(/^type\s+/, "").split(/\s+as\s+/);
      return { orig: orig.trim(), name: (alias ?? orig).trim(), isType };
    });
}

const exportCache = new Map<string, Map<string, ExportRef>>();

/** Every name a module exports, resolved to its declaring file. */
export function listExports(file: string): Map<string, ExportRef> {
  const cached = exportCache.get(file);
  if (cached) return cached;
  const out = new Map<string, ExportRef>();
  exportCache.set(file, out);
  const src = stripComments(read(file));

  // Local imports, to resolve `export { x }` of an imported name
  const imports = new Map<string, { file: string; orig: string }>();
  for (const m of src.matchAll(/import\s+(type\s+)?\{([^}]*)\}\s*from\s*["']([^"']+)["']/g)) {
    // Groups 2 and 3 are mandatory; 1 is the optional `type`
    const [, typeOnly, list = "", from = ""] = m;
    if (!from.startsWith(".")) continue;
    const target = resolveModule(file, from);
    for (const s of parseSpecifiers(list, !!typeOnly)) imports.set(s.name, { file: target, orig: s.orig });
  }

  for (const m of src.matchAll(/export\s+\*\s+from\s*["']([^"']+)["']/g)) {
    for (const [name, ref] of listExports(resolveModule(file, m[1]!))) {
      if (name !== "default" && !out.has(name)) out.set(name, ref);
    }
  }

  for (const m of src.matchAll(/export\s+(type\s+)?\{([^}]*)\}\s*(?:from\s*["']([^"']+)["'])?/g)) {
    for (const s of parseSpecifiers(m[2]!, !!m[1])) {
      if (m[3]) {
        const target = resolveModule(file, m[3]);
        const ref = listExports(target).get(s.orig) ?? { file: target, orig: s.orig, isType: s.isType };
        out.set(s.name, { ...ref, isType: ref.isType || s.isType });
      } else {
        const imported = imports.get(s.orig);
        const ref = imported
          ? (listExports(imported.file).get(imported.orig) ?? { ...imported, isType: s.isType })
          : { file, orig: s.orig, isType: s.isType };
        out.set(s.name, { ...ref, isType: ref.isType || s.isType });
      }
    }
  }

  for (const m of src.matchAll(/^export\s+(?:declare\s+)?(?:async\s+)?(function|const|let|var|interface|type|class)\s+([\w$]+)/gm)) {
    const name = m[2]!;
    const isType = m[1] === "interface" || m[1] === "type";
    // A value and a type may share a name (`Mut`): the export is a value
    if (isType && out.get(name)?.isType === false) continue;
    out.set(name, { file, orig: name, isType });
  }
  return out;
}

// =============================================================================
// DECLARATIONS AND JSDOC
// =============================================================================

interface JsDoc {
  doc: string;
  params: ApiParam[];
  returns: string;
  examples: string[];
  deprecated: string | null;
  internal: boolean;
}

function parseJsDoc(raw: string): JsDoc {
  const lines = raw
    .replace(/^\/\*\*/, "")
    .replace(/\*\/$/, "")
    .split("\n")
    .map((l) => l.replace(/^\s*\* ?/, ""));
  const desc: string[] = [];
  const tags: { tag: string; text: string[] }[] = [];
  let inFence = false;
  for (const line of lines) {
    if (/^\s*```/.test(line)) inFence = !inFence;
    const tag = !inFence && /^@(\w+)\s?(.*)$/.exec(line.trim());
    const last = tags[tags.length - 1];
    if (tag) tags.push({ tag: tag[1]!, text: [tag[2]!] });
    else if (last) last.text.push(line);
    else desc.push(line);
  }
  const doc: JsDoc = { doc: dedent(desc.join("\n")).trim(), params: [], returns: "", examples: [], deprecated: null, internal: false };
  for (const { tag, text } of tags) {
    const body = text.join("\n");
    if (tag === "param") {
      const m = /^(?:\{[^}]*\}\s*)?\[?([\w$.]+)[^\s]*\s*(?:-\s*)?([\s\S]*)$/.exec(body.trim());
      if (m) doc.params.push({ name: m[1]!, doc: m[2]!.trim() });
    } else if (tag === "returns" || tag === "return") {
      doc.returns = body.replace(/^\{[^}]*\}\s*/, "").trim();
    } else if (tag === "example") {
      const fenced = [...body.matchAll(/```\w*\n([\s\S]*?)```/g)].map((f) => dedent(f[1]!).trimEnd());
      doc.examples.push(...(fenced.length ? fenced : [dedent(body).trim()]).filter(Boolean));
    } else if (tag === "deprecated") {
      doc.deprecated = body.trim() || "Deprecated.";
    } else if (tag === "internal") {
      doc.internal = true;
    }
  }
  return doc;
}

function dedent(text: string): string {
  const lines = text.split("\n");
  const indents = lines.filter((l) => l.trim()).map((l) => l.length - l.trimStart().length);
  const min = indents.length ? Math.min(...indents) : 0;
  return lines.map((l) => l.slice(min)).join("\n");
}

/** The JSDoc block right before `index`, skipping blank lines and `//` comments. */
function jsDocBefore(src: string, index: number): string | null {
  let end = index;
  for (;;) {
    const before = src.slice(0, end);
    const trimmed = before.replace(/\s+$/, "");
    const lastLine = trimmed.slice(trimmed.lastIndexOf("\n") + 1);
    if (/^\s*\/\/(?!\/)/.test(lastLine) && !lastLine.includes("*/")) {
      end = trimmed.lastIndexOf("\n") + 1;
      continue;
    }
    if (!trimmed.endsWith("*/")) return null;
    // The comment that ends here is JSDoc if it opens at the last "/**" and
    // no other "*/" comes after that: a plain block comment's "*/" would, so
    // an earlier declaration's JSDoc past one isn't taken for this one's.
    // (Code between comments may hold "/*" in a string, like a route "/*",
    // so the opener isn't searched for forwards.)
    const start = trimmed.lastIndexOf("/**");
    if (start < 0 || trimmed.indexOf("*/", start + 3) !== trimmed.length - 2) return null;
    return trimmed.slice(start);
  }
}

/** Index just past the end of a declaration that starts at `start`. */
function declarationEnd(src: string, start: number, kind: string): { end: number; hasBody: boolean } {
  let depth = 0; // () [] <> {} combined, outside the body
  let seenParams = kind !== "function";
  for (let i = start; i < src.length; i++) {
    const c = src[i];
    if (c === "/" && src[i + 1] === "/") {
      const nl = src.indexOf("\n", i);
      i = nl < 0 ? src.length : nl - 1;
      continue;
    }
    if (c === "/" && src[i + 1] === "*") {
      const close = src.indexOf("*/", i + 2);
      i = close < 0 ? src.length : close + 1;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") {
      const close = src.indexOf(c, i + 1);
      i = close < 0 ? src.length : close;
      continue;
    }
    if (c === "(" || c === "[" || (c === "<" && kind !== "const")) depth++;
    else if (c === ")" || c === "]" || (c === ">" && src[i - 1] !== "=" && kind !== "const")) {
      depth--;
      if (c === ")" && depth === 0) seenParams = true;
    } else if (c === "{") {
      if (depth === 0 && seenParams && kind === "function") {
        const prev = src.slice(start, i).trimEnd();
        if (!prev.endsWith(":") && !prev.endsWith("=>") && !prev.endsWith("|") && !prev.endsWith("&")) {
          return { end: i, hasBody: true };
        }
      }
      depth++;
    } else if (c === "}") {
      depth--;
      if (depth === 0 && kind === "interface") return { end: i + 1, hasBody: false };
    } else if ((c === ";" || (c === "\n" && kind === "const")) && depth === 0) {
      return { end: i + 1, hasBody: false };
    }
  }
  return { end: src.length, hasBody: false };
}

const tidy = (s: string) =>
  s
    .replace(/^export\s+/, "")
    .replace(/^declare\s+/, "")
    .replace(/\s+/g, " ")
    .replace(/\(\s+/g, "(")
    .replace(/\s+\)/g, ")")
    .replace(/,\s*\)/g, ")")
    .trim();

function describe(ref: ExportRef, name: string): Omit<ApiEntry, "from" | "category"> & { internal: boolean } {
  const src = read(ref.file);
  const re = new RegExp(
    `^(?:export\\s+)?(?:declare\\s+)?(?:async\\s+)?(function(?:\\s*\\*)?|const|let|var|interface|type|class)\\s*${ref.orig.replace(/\$/g, "\\$")}(?![\\w$])`,
    "gm",
  );
  const all = [...src.matchAll(re)];
  // Prefer the value declaration when a type shares the name
  const values = all.filter((m) => !["interface", "type"].includes(m[1]!));
  const matches = ref.isType || !values.length ? all : values;
  const first = matches[0];
  if (!first) throw new Error(`[api] no declaration for ${ref.orig} in ${ref.file}`);
  const kindWord = first[1]!;
  const declKind = kindWord.startsWith("function") ? "function" : kindWord; // generators too
  const line = src.slice(0, first.index).split("\n").length;
  const js = parseJsDoc(jsDocBefore(src, first.index!) ?? "/** */");

  let kind: ApiKind;
  let signature: string;
  if (declKind === "function") {
    kind = "function";
    const decls = matches.map((m) => {
      const { end, hasBody } = declarationEnd(src, m.index!, "function");
      return { text: tidy(src.slice(m.index, end).replace(/;$/, "")), hasBody };
    });
    const sigs = decls.length > 1 ? decls.filter((d) => !d.hasBody) : decls;
    signature = sigs.map((d) => `${d.text};`).join("\n");
  } else if (declKind === "const" || declKind === "let" || declKind === "var") {
    const { end } = declarationEnd(src, first.index!, "const");
    const text = src.slice(first.index, end);
    kind = /\bcreate\w*Element\b|ElementFactory/.test(text) ? "element" : "const";
    const eq = text.indexOf("=");
    signature = tidy(eq > 0 && !text.slice(0, eq).includes("(") ? text.slice(0, eq) : text).replace(/;$/, "") + ";";
  } else {
    kind = declKind === "class" ? "class" : declKind === "interface" ? "interface" : "type";
    const { end } = declarationEnd(src, first.index!, declKind === "interface" ? "interface" : "type");
    let text = src.slice(first.index, end).replace(/^export\s+/, "").replace(/^declare\s+/, "");
    const lines = text.split("\n");
    if (lines.length > 40) text = [...lines.slice(0, 38), "  // … see source", lines[lines.length - 1]].join("\n");
    signature = dedent(text);
  }
  if (name !== ref.orig) signature = `// exported as ${name}\n${signature}`;

  return {
    name,
    kind,
    signature,
    doc: js.doc,
    params: js.params,
    returns: js.returns,
    examples: js.examples,
    deprecated: js.deprecated,
    source: `${relative(ROOT, join(ROOT, ref.file))}#L${line}`,
    internal: js.internal,
  };
}

function categoryOf(ref: ExportRef, kind: ApiKind): string {
  if (kind === "element") return ref.file.includes("/svg/") ? "SVG elements" : "HTML elements";
  if (ref.file.startsWith("src/testing/")) return "Testing";
  if (ref.file.includes("/dev/") || ref.file.includes("/devtools/")) return "Diagnostics";
  if (kind === "type" || kind === "interface") return "Types";
  if (ref.file.includes("/reactivity/")) return "Reactivity";
  if (ref.file.includes("/control/")) return "Control flow";
  if (ref.file.endsWith("/mount.ts") || ref.file.includes("/server/")) return "Mounting";
  if (ref.file.includes("/build/")) return "Dev server and build";
  if (ref.file.includes("/context/")) return "Execution context";
  return "Element utilities";
}

export interface ExtractedApi {
  /** Public entries, internal (@internal) ones excluded */
  entries: ApiEntry[];
  /** Exported names tagged @internal, per entry point */
  internal: Set<string>;
  /** Per entry point: every exported name and whether it is a type */
  exports: Map<string, Map<string, { isType: boolean }>>;
  /**
   * Exports, `@internal` ones included, whose JSDoc has no description text.
   * JSR counts them as undocumented (its score wants 80%; we hold 100%).
   */
  undescribed: { name: string; source: string }[];
}

/** Extract the public API of every entry point. */
export function extractApi(): ExtractedApi {
  const byKey = new Map<string, ApiEntry>();
  const internal = new Set<string>();
  const exports = new Map<string, Map<string, { isType: boolean }>>();
  const undescribed = new Map<string, { name: string; source: string }>();

  for (const [spec, file] of ENTRY_POINTS) {
    const names = new Map<string, { isType: boolean }>();
    exports.set(spec, names);
    for (const [name, ref] of listExports(file)) {
      names.set(name, { isType: ref.isType });
      const key = `${name}@${ref.file}:${ref.orig}`;
      const existing = byKey.get(key);
      if (existing) {
        existing.from.push(spec);
        continue;
      }
      const { internal: isInternal, ...entry } = describe(ref, name);
      if (!entry.doc.trim()) undescribed.set(key, { name, source: entry.source });
      if (isInternal) {
        internal.add(name);
        continue;
      }
      byKey.set(key, { ...entry, from: [spec], category: categoryOf(ref, entry.kind) });
    }
  }

  const entries = [...byKey.values()].sort((a, b) => a.name.localeCompare(b.name));
  return { entries, internal, exports, undescribed: [...undescribed.values()] };
}
