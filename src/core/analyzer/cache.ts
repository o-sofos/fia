/**
 * What an editor keeps between two checks of a project: the facts about each
 * file, until its text or something it imports changes. Reading facts is the
 * slow part of a check, since the compiler types every call for it, and a
 * keystroke changes one file.
 */

import type { TsProject, TsSyntaxKind } from "./analyzer";
import type { Packages } from "./packages";
import type { DeclRef } from "./render-tree";
import { movedKeys, surfaceOf } from "./surface";
import type { SheetCache } from "./stylesheets";
import { importsOf, type ReadFile } from "./tree-file";

interface Entry {
  readonly text: string;
  readonly read: ReadFile;
}

/** Files that come with TypeScript or a package: they change with an install, which starts a new cache. */
const INSTALLED = /\/node_modules\/|(?:^|\/)lib\.[\w.]+\.d\.ts$/;
/** Facts whose references to other files point at where things are now; undefined when one of them is gone. */
function relocate(read: ReadFile, moved: ReadonlyMap<string, ReadonlyMap<string, string>>): ReadFile | undefined {
  if (![...read.refFiles].some((f) => moved.has(f))) return read;
  let lost = false;
  const update = <N>(refs: ReadonlyMap<N, DeclRef>): ReadonlyMap<N, DeclRef> => new Map([...refs].map(([node, ref]) => {
    const keys = moved.get(ref.fileName);
    if (keys === undefined || ref.fileName === read.tree.file.fileName) return [node, ref];
    const key = keys.get(ref.key);
    lost ||= key === undefined;
    return [node, { fileName: ref.fileName, key: key ?? ref.key }];
  }));
  const tree = { ...read.tree, targets: update(read.tree.targets), imports: update(read.tree.imports) };
  return lost ? undefined : { ...read, tree };
}

/** Code that can change the types of files that don't import it. */
const GLOBAL = /\bdeclare\s+(?:global|module|namespace)\b/;
const MODULE = /^\s*(?:import|export)\b/m;
const isGlobal = (text: string): boolean => GLOBAL.test(text) || !MODULE.test(text);
/**
 * What {@link checkFile} may keep between checks of one project, so that a
 * check after a keystroke reads only what the keystroke changed. Make one per
 * project, pass it to every check, and drop it when a `tsconfig.json` or
 * `package.json` changes. The problems are the same with and without it.
 *
 * @example
 * ```ts
 * import { CheckCache } from "fia/analyzer";
 *
 * // One cache per project, shared by every check of that project
 * const cache = new CheckCache();
 * ```
 *
 * @example
 * ```ts
 * import { API } from "typescript/unstable/async";
 * import { SyntaxKind } from "typescript/unstable/ast";
 * import { CheckCache, checkFile } from "fia/analyzer";
 *
 * const api = new API({ cwd: "." });
 * const snapshot = await api.updateSnapshot({ openProject: "tsconfig.json" });
 * const project = snapshot.getProjects()[0]!;
 * const cache = new CheckCache(); // one per project; drop it when tsconfig.json changes
 * const file = "/project/src/app.ts";
 * await checkFile({ project, SyntaxKind, file, cache }); // reads the whole file
 * await checkFile({ project, SyntaxKind, file, cache }); // after a keystroke, only what changed
 * await snapshot.dispose();
 * await api.close();
 * ```
 */
export class CheckCache {
  private readonly entries = new Map<string, Entry>();
  /** What each declaration file of the project imports: it can take types from the project and give them to every file. */
  private readonly declared = new Map<string, readonly string[]>();
  /** The text of every file of the project itself. */
  private texts = new Map<string, string>();
  private names = "";
  /** @internal The component summaries of the packages the project uses. */
  packages: Packages | undefined;
  /** @internal The CSS files, as they were last read. */
  readonly sheets: SheetCache = new Map();

  /** @internal The facts that still hold, after dropping those of files that changed or import one that did. */
  async refresh(project: TsProject, K: TsSyntaxKind, fileNames: readonly string[]): Promise<ReadonlyMap<string, ReadFile>> {
    const names = fileNames.join("\n");
    const own = fileNames.filter((f) => !INSTALLED.test(f));
    const files = await Promise.all(own.map((name) => project.program.getSourceFile(name)));
    const texts = new Map<string, string>();
    /** By lower-case name, as the compiler's paths may be on a file system that ignores case. */
    const changed = new Set<string>();
    /** The changed files that look the same to the others, with where their declarations went. */
    const moved = new Map<string, ReadonlyMap<string, string>>();
    // A new or removed file can change what any import means
    let all = names !== this.names;
    for (const file of files) {
      if (file === undefined) continue;
      const { fileName, text } = file;
      texts.set(fileName, text);
      const before = this.texts.get(fileName);
      if (before === text) continue;
      const entry = this.entries.get(fileName);
      if (before === undefined || entry === undefined || isGlobal(before) || isGlobal(text)) {
        all = true;
        continue;
      }
      const keys = movedKeys(surfaceOf(entry.read.tree.file, K), surfaceOf(file, K));
      if (keys === undefined) changed.add(fileName.toLowerCase());
      else moved.set(fileName, keys);
    }
    if (!all && moved.size > 0) {
      for (const [name, { read, text }] of [...this.entries]) {
        const now = relocate(read, moved);
        if (now === undefined) changed.add(name.toLowerCase());
        else this.entries.set(name, { text, read: now });
      }
    }
    this.names = names;
    this.texts = texts;
    for (let grown = !all && changed.size > 0; grown;) {
      grown = false;
      for (const [name, { read, text }] of this.entries) {
        if (changed.has(name.toLowerCase()) || !read.dependsOn.some((d) => changed.has(d.toLowerCase()))) continue;
        changed.add(name.toLowerCase());
        grown = true;
        if (isGlobal(text)) all = true;
      }
      for (const imports of this.declared.values()) if (imports.some((d) => changed.has(d.toLowerCase()))) all = true;
    }
    if (all) {
      this.entries.clear();
      this.declared.clear();
      await Promise.all(files.map(async (f) => { if (f?.isDeclarationFile === true) this.declared.set(f.fileName, await importsOf(f, project, K)); }));
    } else {
      for (const name of [...this.entries.keys()]) if (moved.has(name) || changed.has(name.toLowerCase())) this.entries.delete(name);
    }
    return new Map([...this.entries].map(([name, { read }]) => [name, read]));
  }

  /** @internal Keep a file's facts for the next check. */
  keep(name: string, read: ReadFile): void {
    this.entries.set(name, { text: read.tree.source, read });
  }
}
