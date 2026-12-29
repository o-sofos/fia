/**
 * Finds the component summaries of the packages a project uses, and gives the
 * interpreter their files: each import of a package's component, and each
 * `ui.Button()` on one imported as a whole, then stands for the component's
 * code instead of for something unknown.
 *
 * A summary that can't be trusted is never used and always reported: one for
 * another version of the package would describe components that aren't there.
 */

import type { TsNode, TsSyntaxKind } from "./analyzer";
import type { CallNode, DeclRef, ForeignRef, TreeFile } from "./render-tree";
import { COMPONENTS_FILE, isForeign, readSummary, type PackageSummary } from "./summary";

/** Gives a file's text; it rejects when there is no such file. */
export type ReadText = (fileName: string) => Promise<string>;

/** A package with a component summary that {@link checkProject} came across. */
export interface CheckPackage {
  /** Its name, as it is installed: `@acme/ui`. */
  readonly name: string;
  /** What the project's files use from it that the check could follow, sorted. */
  readonly components: readonly string[];
  /** Why its summary wasn't used, if it wasn't: `is for version 1.3.0, and 1.4.0 is installed`. */
  readonly problem?: string;
}

/** The files that say which version a package is. */
export const MANIFESTS = ["package.json", "jsr.json", "deno.json"] as const;

/** The name a module specifier starts with: `@acme/ui` in `@acme/ui/icons`. */
export const packageName = (module: string): string => module.split("/").slice(0, module.startsWith("@") ? 2 : 1).join("/");
/** The folder of an installed package, from a file in it; undefined when it isn't in `node_modules`. */
function installedRoot(path: string): string | undefined {
  const folder = "/node_modules/";
  const at = path.lastIndexOf(folder);
  return at === -1 ? undefined : path.slice(0, at) + folder + packageName(path.slice(at + folder.length));
}
/** The package a file of `node_modules` belongs to. */
export const installedName = (path: string): string | undefined => { const root = installedRoot(path); return root?.slice(root.lastIndexOf("/node_modules/") + "/node_modules/".length); };

/** The version a manifest gives. */
export function versionIn(text: string): string | undefined {
  try {
    const json: unknown = JSON.parse(text);
    return typeof json === "object" && json !== null && "version" in json && typeof json.version === "string" ? json.version : undefined;
  } catch {
    return undefined;
  }
}

interface Found {
  readonly summary?: PackageSummary;
  readonly problem?: string;
}

/** The packages of one project. */
export class Packages {
  private readonly K: TsSyntaxKind;
  private readonly readFile: ReadText;
  /** The summary of each package, by its folder; undefined for one without. */
  private readonly found = new Map<string, Promise<Found | undefined>>();
  /** The folder of the package each folder outside `node_modules` is in. */
  private readonly homes = new Map<string, Promise<string | undefined>>();
  /** The last text of each summary, with what it said. */
  private readonly texts = new Map<string, { readonly text: string; readonly read: ReturnType<typeof readSummary> }>();

  constructor(K: TsSyntaxKind, readFile: ReadText) {
    this.K = K;
    this.readFile = readFile;
  }

  /** Forget what may have changed since the last check: a package in the same repository. An installed one changes with an install, which starts a new cache. */
  refresh(): void {
    this.homes.clear();
    for (const root of this.found.keys()) if (!root.includes("/node_modules/")) this.found.delete(root);
  }

  private textOf(path: string): Promise<string | undefined> {
    return this.readFile(path).then((text) => text, () => undefined);
  }

  /** The folder with a package's manifest, from a folder in it. */
  private homeOf(folder: string): Promise<string | undefined> {
    let known = this.homes.get(folder);
    if (known === undefined) {
      const find = async (): Promise<string | undefined> => {
        const manifests = await Promise.all(MANIFESTS.map((name) => this.textOf(`${folder}/${name}`)));
        if (manifests.some((text) => text !== undefined)) return folder;
        const above = folder.slice(0, Math.max(0, folder.lastIndexOf("/")));
        return above === "" ? undefined : this.homeOf(above);
      };
      this.homes.set(folder, (known = find()));
    }
    return known;
  }

  /** The folder of the package a reference is to. `from`: the package it is in, if it is in one. */
  private async rootOf(ref: ForeignRef, from: string | undefined): Promise<string | undefined> {
    if (ref.path !== undefined) return installedRoot(ref.path) ?? this.homeOf(ref.path.slice(0, ref.path.lastIndexOf("/")));
    // As Node looks for it: next to the package that uses it, then further out
    const name = packageName(ref.module);
    if (name === "" || name.startsWith(".")) return undefined;
    for (let folder = from ?? ""; folder !== ""; folder = folder.slice(0, folder.lastIndexOf("/"))) {
      if (folder.endsWith("/node_modules")) continue;
      const root = `${folder}/node_modules/${name}`;
      if (await this.textOf(`${root}/package.json`) !== undefined) return root;
    }
    return undefined;
  }

  private summaryOf(root: string): Promise<Found | undefined> {
    let known = this.found.get(root);
    if (known === undefined) this.found.set(root, (known = this.read(root)));
    return known;
  }

  private async read(root: string): Promise<Found | undefined> {
    const text = await this.textOf(`${root}/${COMPONENTS_FILE}`);
    if (text === undefined) return undefined;
    const before = this.texts.get(root);
    const read = before?.text === text ? before.read : readSummary(text, root, this.K);
    this.texts.set(root, { text, read });
    if (!read.ok) return { problem: read.error };
    const manifests = await Promise.all(MANIFESTS.map((name) => this.textOf(`${root}/${name}`)));
    const installed = manifests.flatMap((manifest) => (manifest === undefined ? [] : versionIn(manifest) ?? []));
    const { versions } = read.value;
    if (installed.length > 0 ? !installed.some((v) => versions.includes(v)) : versions.length > 0) {
      const list = (all: readonly string[]): string => [...new Set(all)].join(" or ");
      return { problem: `is for ${versions.length > 0 ? `version ${list(versions)}` : "a package without a version"}, and ${installed.length > 0 ? `${list(installed)} is installed` : "the installed package has none"}` };
    }
    return { summary: read.value };
  }

  /**
   * Link every reference to a package with a summary, in `files`, to the
   * package's own files, and add those. What has no summary stays unknown.
   */
  async link(files: Map<string, TreeFile>): Promise<readonly CheckPackage[]> {
    const used = new Map<string, { readonly names: Set<string>; readonly problem: string | undefined }>();
    const todo = [...files.values()];
    for (let file = todo.pop(); file !== undefined; file = todo.pop()) {
      if (file.foreign.size === 0) continue;
      const imports = new Map(file.imports);
      const targets = new Map(file.targets);
      const external = new Set(file.external);
      /** The names in this file that stand for something in a package. */
      const linked = new Set<string>();
      const loads = new Set(file.loads.files);
      for (const [node, ref] of file.foreign) {
        const to = await this.resolve(ref, file.packaged, new Set());
        if (to === undefined) continue;
        const entry = used.get(to.root) ?? { names: new Set<string>(), problem: to.problem };
        used.set(to.root, entry);
        if (to.at === undefined || to.summary === undefined) continue;
        if (file.packaged === undefined) entry.names.add([ref.exported, ref.name].find((name) => name !== "" && name !== "default") ?? node.getText(file.file));
        for (const added of closure(to.summary, to.at.fileName)) {
          if (files.has(added.file.fileName)) continue;
          files.set(added.file.fileName, added);
          todo.push(added);
        }
        loads.add(to.at.fileName);
        if (external.delete(node)) targets.set(node as CallNode, to.at);
        else {
          imports.set(node, to.at);
          linked.add(node.getText(file.file));
        }
      }
      // Button() and Dialog.Title(), whose first name is one of them
      for (const n of external) if (linked.has(firstName(n, file, this.K) ?? "")) external.delete(n);
      files.set(file.file.fileName, { ...file, imports, targets, external, loads: { ...file.loads, files: [...loads] } });
    }
    return [...used].map(([root, { names, problem }]): CheckPackage => ({
      name: installedName(`${root}/`) ?? root.slice(root.lastIndexOf("/") + 1),
      components: [...names].sort(),
      ...(problem !== undefined && { problem }),
    })).filter((p) => p.components.length > 0 || p.problem !== undefined).sort((a, b) => (a.name < b.name ? -1 : 1));
  }

  /** What a reference stands for. Without `at`, its package has a summary that can't be used, or that doesn't have it. */
  private async resolve(ref: ForeignRef, from: string | undefined, seen: ReadonlySet<string>): Promise<{ readonly root: string; readonly summary?: PackageSummary | undefined; readonly at?: DeclRef; readonly problem?: string | undefined } | undefined> {
    const root = await this.rootOf(ref, from);
    const found = root === undefined ? undefined : await this.summaryOf(root);
    if (root === undefined || found === undefined) return undefined;
    const { summary, problem } = found;
    const at = summary === undefined ? undefined : exportedAs(summary, ref);
    if (at === undefined || !isForeign(at)) return { root, summary, problem, ...(at !== undefined && { at }) };
    // The package passes on what another one exports
    const key = `${root} ${at.module} ${at.exported}`;
    return seen.has(key) ? undefined : this.resolve(at, root, new Set([...seen, key]));
  }
}

/** What a package exports under a reference's name. */
function exportedAs(summary: PackageSummary, ref: ForeignRef): DeclRef | ForeignRef | undefined {
  const rest = ref.module.slice(packageName(ref.module).length);
  const direct = ref.exported === "" ? undefined : summary.exports.get(`.${rest}`)?.get(ref.exported);
  if (direct !== undefined) return direct;
  // Imported by another path, such as one of the tsconfig's `paths`, or passed on by a file of the project: by name, when only one thing has it
  const named = new Map<string, DeclRef | ForeignRef>();
  for (const names of summary.exports.values()) for (const [name, to] of names) if (name === ref.exported || name === ref.name) named.set(JSON.stringify(to), to);
  return named.size === 1 ? [...named.values()][0] : undefined;
}

/** A file of a package, and those it refers to. */
function closure(summary: PackageSummary, fileName: string): readonly TreeFile[] {
  const byName = new Map(summary.files.map((f) => [f.file.fileName, f]));
  const found = new Set<TreeFile>();
  const add = (name: string): void => {
    const file = byName.get(name);
    if (file === undefined || found.has(file)) return;
    found.add(file);
    for (const ref of [...file.targets.values(), ...file.imports.values()]) add(ref.fileName);
  };
  add(fileName);
  return [...found];
}

/** The name a call starts with: `Dialog` in `Dialog.Title("Sure?")`. */
function firstName(call: TsNode, file: TreeFile, K: TsSyntaxKind): string | undefined {
  let n: TsNode | undefined = call;
  while (n !== undefined && n.kind !== K.Identifier) {
    n = n.kind === K.CallExpression || n.kind === K.PropertyAccessExpression || n.kind === K.ElementAccessExpression || n.kind === K.NonNullExpression || n.kind === K.ParenthesizedExpression ? (n as TsNode & { readonly expression: TsNode }).expression : undefined;
  }
  return n?.getText(file.file);
}
