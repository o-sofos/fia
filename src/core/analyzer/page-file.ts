/**
 * The `index.html` an app is mounted into. The page's language, title and
 * landmarks are often there, or missing there, and not in the app's code: with
 * the file read, the page is checked as one, the app where `mount()` puts it.
 *
 * Nothing has to say where the file is: it is an `index.html` next to the
 * entry, above it up to the tsconfig, or in a `public` folder there, whose
 * script is the entry.
 */

import { layOut } from "./event-rules";
import { buildMarkup, markupFile, parseMarkup, type MarkupElement, type MarkupNode } from "./markup";
import type { RenderDetached, RenderElement, RenderNode, TreeFile } from "./render-tree";
import { matches, parseSelector } from "./selectors";
import { resolve, type ReadText } from "./stylesheets";
import type { TsSyntaxKind } from "./analyzer";
import type { ReadFile } from "./tree-file";

/** An HTML file, and the files of the app its script loads. */
export interface PageFile {
  readonly tree: TreeFile;
  /** The script's file, and every file that leads to. */
  readonly entries: ReadonlySet<string>;
  /** The page's elements, made again for each use: rules note things on them. */
  readonly build: (K: TsSyntaxKind) => RenderElement;
}

/** What {@link readPages} gives: the pages, and the files with the CSS their page gives them. */
export interface Pages {
  readonly pages: readonly PageFile[];
  readonly files: readonly ReadFile[];
  /** Reads the CSS in the pages' `<style>` elements, too. */
  readonly read: ReadText | undefined;
}

const HEAD = new Set(["html:title", "html:base", "html:link", "html:meta", "html:style", "html:script", "html:noscript", "html:template"]);
const named = (nodes: readonly MarkupNode[], tag: string): MarkupElement | undefined => nodes.find((n): n is MarkupElement => n.kind === "element" && n.tag === tag);
const elementsIn = (nodes: readonly MarkupNode[]): MarkupElement[] => nodes.flatMap((n) => (n.kind === "element" ? [n, ...elementsIn(n.children)] : []));
const attribute = (el: MarkupElement, name: string): string | undefined => el.attrs.find((a) => a.name === name)?.value;

/** The page as browsers build it: `<html>`, `<head>` and `<body>` are there also when the file leaves them out. */
export function documentOf(nodes: readonly MarkupNode[]): MarkupElement {
  const first = nodes.find((n) => n.kind === "element");
  const at = { start: first?.start ?? 0, end: first?.end ?? 0 };
  const made = (tag: "html:html" | "html:head" | "html:body", from: MarkupElement | undefined): MarkupElement => ({ kind: "element", tag, attrs: from?.tag === tag ? from.attrs : [], children: [], start: from?.start ?? at.start, end: from?.end ?? at.end });
  const html = named(nodes, "html:html");
  const inner = html?.children ?? nodes;
  const written = { head: named(inner, "html:head"), body: named(inner, "html:body") };
  const page = made("html:html", html);
  const head = made("html:head", written.head ?? html);
  const body = made("html:body", written.body ?? html);
  let inBody = false;
  for (const n of inner) {
    if (n === written.head) head.children.push(...n.children);
    else if (n === written.body) { inBody = true; body.children.push(...n.children); }
    else if (n.kind === "text" && n.text.trim() === "") continue;
    else if (!inBody && n.kind === "element" && HEAD.has(n.tag)) head.children.push(n);
    else { inBody = true; body.children.push(n); }
  }
  // The app runs, so scripts do: what is for browsers without them isn't there
  for (const el of elementsIn([head, body])) if (el.tag === "html:noscript") el.children.length = 0;
  page.children.push(head, body);
  return page;
}

const folderOf = (file: string): string => file.slice(0, file.lastIndexOf("/") + 1);

/** Find and read the pages of a project. */
export async function readPages(files: readonly ReadFile[], config: string | undefined, read: ReadText | undefined): Promise<Pages> {
  const none: Pages = { pages: [], files, read };
  const mounting = files.filter(({ tree }) => [...tree.fia.values()].includes("mount"));
  if (read === undefined || mounting.length === 0) return none;
  const byName = new Map(files.map((f) => [f.tree.file.fileName, f]));
  const top = config !== undefined ? folderOf(config) : undefined;
  const folders = new Set<string>();
  for (const { tree } of mounting) {
    let folder = folderOf(tree.file.fileName);
    for (let up = 0; up < 8 && folder.length > 1; up++) {
      folders.add(folder).add(`${folder}public/`);
      if (top === undefined || folder === top || !folder.startsWith(top)) break;
      folder = folderOf(folder.slice(0, -1));
    }
  }
  const text = (path: string): Promise<string | undefined> => Promise.resolve(path).then((p) => read(p)).catch(() => undefined);
  const found = await Promise.all([...folders].sort((a, b) => a.length - b.length || (a < b ? -1 : 1)).map(async (folder) => ({ folder, path: `${folder}index.html`, source: await text(`${folder}index.html`) })));
  const styles = new Map<string, string>();
  const css = new Map<string, { readonly specifier: string }[]>();
  const pages: PageFile[] = [];
  for (const { folder, path, source } of found) {
    if (source === undefined) continue;
    const nodes = parseMarkup(source);
    const elements = elementsIn(nodes);
    /** Where a path in the page may be: a server's root is the page's folder, or the one its `public` folder is in. */
    const paths = (href: string): readonly string[] => {
      const own = href.replace(/[?#].*$/, "");
      if (own === "" || /^(?:[a-z][a-z+.-]*:|\/\/)/i.test(own)) return [];
      const relative = own.replace(/^\/+/, "");
      const roots = folder.endsWith("/public/") ? [folder, folder.slice(0, -"public/".length)] : [folder, `${folder}public/`];
      return roots.map((root) => resolve(root, relative));
    };
    const scripts = elements.filter((el) => el.tag === "html:script");
    const direct = scripts.flatMap((el) => paths(attribute(el, "src") ?? "")).flatMap((p) => {
      const base = p.replace(/\.[cm]?[jt]sx?$/, "");
      return [p, `${base}.ts`, `${base}.tsx`, `${base}.mts`].filter((name) => byName.has(name)).slice(0, 1);
    });
    const [only, ...others] = mounting;
    // A script a build writes: it is the app's when there is only one app
    const start = direct.length > 0 ? direct : scripts.some((el) => attribute(el, "src") !== undefined) && others.length === 0 ? [only!.tree.file.fileName] : [];
    if (start.length === 0) continue;
    const entries = new Set<string>();
    const go = (name: string): void => {
      const file = byName.get(name);
      if (file === undefined || entries.has(name)) return;
      entries.add(name);
      for (const d of file.dependsOn) go(d);
    };
    for (const name of start) go(name);
    // One app on two pages is checked on the first
    if (pages.some((p) => [...entries].some((e) => p.entries.has(e) && mounting.some((m) => m.tree.file.fileName === e)))) continue;
    const sheets: { readonly specifier: string }[] = [];
    const entry = start[0]!;
    const from = folderOf(entry);
    /** A path as the entry would import it. */
    const imported = (to: string): string => `${"../".repeat(from.split("/").length - 2)}${to.split("/").slice(1).join("/")}`;
    for (const [i, el] of elements.entries()) {
      if (el.tag === "html:style") {
        const name = `${path}.${i}.css`;
        // On the lines it has in the page
        styles.set(name, "\n".repeat(source.slice(0, el.end).split("\n").length - 1) + el.children.map((c) => (c.kind === "text" ? c.text : "")).join(""));
        sheets.push({ specifier: imported(name) });
        el.children.length = 0; // the entry has it now
      } else if (el.tag === "html:link" && /(?:^|\s)stylesheet(?:\s|$)/i.test(attribute(el, "rel") ?? "")) {
        const href = attribute(el, "href") ?? "";
        const options = paths(href);
        const texts = await Promise.all(options.map(text));
        const hit = options[texts.findIndex((t) => t !== undefined)];
        sheets.push({ specifier: hit !== undefined ? imported(hit) : /^\/\//.test(href) ? `https:${href}` : options.length === 0 ? href : `/${href}` });
      }
    }
    if (sheets.length > 0) css.set(entry, [...(css.get(entry) ?? []), ...sheets]);
    const page = documentOf(nodes);
    const tree = markupFile(path, source);
    pages.push({
      tree, entries,
      build: (K) => buildMarkup([page], { K, file: tree, parent: undefined, frame: undefined, holes: [], position: (offset) => offset })[0] as RenderElement,
    });
  }
  if (pages.length === 0) return none;
  return {
    pages,
    files: files.map((f) => {
      const own = css.get(f.tree.file.fileName);
      return own === undefined ? f : { ...f, tree: { ...f.tree, css: [...own, ...f.tree.css] } };
    }),
    read: (path) => { const own = styles.get(path); return own !== undefined ? Promise.resolve(own) : read(path); },
  };
}

/** A page with the app in it. */
export interface MountedPage {
  readonly page: PageFile;
  readonly nodes: readonly RenderNode[];
  /** The `mount()` calls that put something on it. */
  readonly mounts: readonly RenderDetached[];
}

const insideOf = (n: RenderNode): readonly RenderNode[] => (n.kind === "alt" ? n.branches.flat() : n.kind === "element" ? n.children : n.kind === "opaque" ? [] : n.body);
const mountsIn = (nodes: readonly RenderNode[]): RenderDetached[] => nodes.flatMap((n) => (n.kind === "detached" && n.via === "mount" ? [n] : mountsIn(insideOf(n))));
const describesPage = (nodes: readonly RenderNode[]): boolean => nodes.some((n) => (n.kind === "element" && /^html:(?:html|head|body)$/.test(n.tag)) || describesPage(insideOf(n)));

/** What a page shows once an entry's top level, which renders `nodes`, ran; undefined when the source doesn't say. */
export function mountOn(page: PageFile, nodes: readonly RenderNode[], K: TsSyntaxKind): MountedPage | undefined {
  const mounts = mountsIn(nodes);
  if (mounts.length === 0 || describesPage(nodes)) return undefined;
  const html = page.build(K);
  const places = layOut([html]);
  const target = (m: RenderDetached): RenderElement | undefined => {
    const selector = m.selector !== undefined ? parseSelector(m.selector) : undefined;
    return selector === undefined ? undefined : places.find((p) => matches(p.el, p.ancestors, selector, true) === true)?.el;
  };
  const targets = new Map(mounts.map((m) => [m, target(m)]));
  if ([...targets.values()].includes(undefined)) return undefined;
  const rest: RenderNode[] = [];
  const cleared = new Set<RenderElement>();
  for (const n of nodes) {
    const own = mountsIn([n]);
    const into = own.length > 0 ? targets.get(own[0]!) : undefined;
    if (into === undefined) { rest.push(n); continue; }
    const children = into.children as RenderNode[];
    // mount() empties its target
    if (!cleared.has(into)) { children.length = 0; cleared.add(into); }
    for (const m of own) if (targets.get(m) === into) m.onPage = true;
    children.push(n);
  }
  return { page, nodes: [html, ...rest], mounts };
}

/** The page by itself, with something in it nobody knows. */
export function unmounted(page: PageFile, K: TsSyntaxKind): readonly RenderNode[] {
  const html = page.build(K);
  for (const n of html.children) if (n.kind === "element" && n.tag === "html:body") (n.children as RenderNode[]).push({ kind: "opaque", call: n.call, file: page.tree, frame: undefined, why: "external" });
  return [html];
}
