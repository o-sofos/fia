/**
 * Which CSS files apply to a component: those the pages that use it import
 * (`import "./style.css"`) or link to (`link({ rel: "stylesheet", href })`),
 * with what they `@import` themselves.
 *
 * Bundlers put the CSS of everything a page imports on it, so a file's CSS is
 * that of each file nothing else imports that leads to it.
 */

import { NO_STYLES, type FileStyles } from "./cascade";
import { parseCss, type Sheet } from "./css";
import type { TreeFile } from "./render-tree";

/** Reads a text file; undefined when there is none. */
export type ReadText = (fileName: string) => Promise<string | undefined>;

/** What `readStylesheets()` keeps between two checks. */
export type SheetCache = Map<string, Sheet>;

/** Stylesheets that hold only fonts. */
const FONTS = /^https?:\/\/(?:fonts\.googleapis\.com|use\.typekit\.net|fonts\.bunny\.net|rsms\.me)\//;

/** A path from the folder of `from`, without `.` and `..`. */
export function resolve(from: string, to: string): string {
  const at = from.slice(0, from.lastIndexOf("/") + 1) + to;
  const names: string[] = [];
  for (const name of at.split("/")) {
    if (name === "..") names.pop();
    else if (name !== ".") names.push(name);
  }
  return names.join("/");
}

/** The CSS of every file of a project. */
export async function readStylesheets(files: readonly { readonly tree: TreeFile; readonly dependsOn: readonly string[] }[], read: ReadText | undefined, cache?: SheetCache): Promise<ReadonlyMap<string, FileStyles>> {
  const found = new Map<string, FileStyles>();
  if (!files.some(({ tree }) => tree.css.length > 0)) return found;
  const sheets = new Map<string, Promise<Sheet | undefined>>();
  const sheet = (path: string): Promise<Sheet | undefined> => {
    let known = sheets.get(path);
    if (known === undefined) {
      known = (async () => {
        const text = await Promise.resolve(path).then((p) => read?.(p)).catch(() => undefined);
        if (text === undefined) return undefined;
        const before = cache?.get(path);
        if (before?.source === text) return before;
        const now = parseCss(text, path.slice(path.lastIndexOf("/") + 1).replace(/(\.html)\.\d+\.css$/, "$1"));
        cache?.set(path, now);
        return now;
      })();
      sheets.set(path, known);
    }
    return known;
  };

  interface Loaded { readonly sheets: Sheet[]; complete: boolean }
  /** Add a stylesheet, after the ones it imports. */
  const load = async (path: string, into: Loaded, seen: Set<string>): Promise<void> => {
    if (seen.has(path)) return;
    seen.add(path);
    const own = await sheet(path);
    // The classes of a CSS module get other names when it is built
    if (own === undefined || path.endsWith(".module.css")) { into.complete = false; return; }
    for (const name of own.imports) {
      if (FONTS.test(name)) continue;
      if (/^(?:[a-z]+:|\/)/i.test(name)) into.complete = false;
      else await load(resolve(path, name), into, seen);
    }
    into.sheets.push(own);
  };

  const byName = new Map(files.map((f) => [f.tree.file.fileName, f]));
  const imported = new Set(files.flatMap((f) => f.dependsOn.filter((d) => d !== f.tree.file.fileName)));
  /** Everything each entry leads to, with its CSS. */
  const pages: { readonly files: ReadonlySet<string>; readonly loaded: Loaded }[] = [];
  const reached = new Set<string>();
  const open = async (entry: string): Promise<void> => {
    const inside = new Set<string>();
    const order: string[] = [];
    const go = (name: string): void => {
      const file = byName.get(name);
      if (file === undefined || inside.has(name)) return;
      inside.add(name);
      for (const d of file.dependsOn) go(d);
      order.push(name);
    };
    go(entry);
    const loaded: Loaded = { sheets: [], complete: true };
    const seen = new Set<string>();
    for (const name of order) for (const { specifier } of byName.get(name)!.tree.css) {
      if (FONTS.test(specifier)) continue;
      if (/^(?:[a-z]+:|\/)/i.test(specifier) || !/\.css(?:\?.*)?$/.test(specifier)) loaded.complete = false;
      else await load(resolve(name, specifier.replace(/\?.*$/, "")), loaded, seen);
    }
    for (const name of inside) reached.add(name);
    pages.push({ files: inside, loaded });
  };
  for (const name of byName.keys()) if (!imported.has(name)) await open(name);
  // Files that import each other, and nothing else does
  for (const name of byName.keys()) if (!reached.has(name)) await open(name);

  for (const name of byName.keys()) {
    const mine = pages.filter((p) => p.files.has(name));
    // One without CSS is a test, or a page of its own
    const styled = mine.filter((p) => p.loaded.sheets.length > 0 || !p.loaded.complete);
    if (styled.length === 0) {
      // The project has CSS, and nothing says whether it is for this file
      found.set(name, { ...NO_STYLES, maybe: [...new Set(pages.flatMap((p) => p.loaded.sheets))], complete: pages.every((p) => p.loaded.complete) });
      continue;
    }
    const every = styled[0]!.loaded.sheets.filter((s) => styled.every((p) => p.loaded.sheets.includes(s)));
    const some = new Set(styled.flatMap((p) => p.loaded.sheets));
    for (const s of every) some.delete(s);
    found.set(name, { sheets: every, maybe: [...some], complete: styled.every((p) => p.loaded.complete) });
  }
  return found;
}
