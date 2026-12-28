/**
 * Which files a page loads together: what a file imports, by the names in the
 * source, and all that leads to.
 */

import type { TreeFile } from "./render-tree";

type Files = ReadonlyMap<string, TreeFile>;

/** A file's name without its ending, as imports and `<script src>` may write it. */
export const withoutEnding = (name: string): string => name.replace(/\.[cm]?[jt]sx?$/, "");

/** The files a file's own imports load, not those they load in turn. */
export function importedBy(file: TreeFile, files: Files): TreeFile[] {
  const { files: named, unresolved } = file.loads;
  const paths = unresolved.map((name) => withoutEnding(new URL(name, `file://${file.file.fileName}`).pathname));
  return [
    ...named.flatMap((name) => files.get(name) ?? []),
    ...(paths.length === 0 ? [] : [...files.values()].filter((f) => paths.includes(withoutEnding(new URL(`file://${f.file.fileName}`).pathname)))),
  ];
}

/** Answers whether files can be loaded by the same page. */
export class LoadedTogether {
  private readonly files: Files;
  /** The files of each HTML file's scripts. */
  private readonly pages: readonly ReadonlySet<string>[];
  private readonly known = new Map<TreeFile, ReadonlySet<TreeFile>>();
  private importers: Map<TreeFile, TreeFile[]> | undefined;
  private open: ReadonlySet<TreeFile> | undefined;

  constructor(files: Files, pages: readonly ReadonlySet<string>[] = []) {
    this.files = files;
    this.pages = pages;
  }

  /** Whether `from` is `file`, or leads to it by the names in the source. */
  names(from: TreeFile, file: TreeFile): boolean { return this.leadingTo(file).has(from); }

  /** Whether loading `from` may load `file`. */
  loads(from: TreeFile, file: TreeFile): boolean { return this.leadingTo(file).has(from) || this.computed().has(from); }

  /** Whether some file, or the page itself, may load both. */
  together(a: TreeFile, b: TreeFile): boolean {
    const [toA, toB] = [this.leadingTo(a), this.leadingTo(b)];
    // One that loads either by name, and others by a name worked out later, may load both
    for (const from of toA) if (toB.has(from) || this.computed().has(from)) return true;
    for (const from of toB) if (this.computed().has(from)) return true;
    return this.pages.some((page) => page.has(a.file.fileName) && page.has(b.file.fileName));
  }

  /** The files that load `file`, itself included. */
  private leadingTo(file: TreeFile): ReadonlySet<TreeFile> {
    let known = this.known.get(file);
    if (known === undefined) this.known.set(file, (known = this.back([file])));
    return known;
  }

  /** The files that also load others by a name worked out at run time. */
  private computed(): ReadonlySet<TreeFile> {
    return (this.open ??= this.back([...this.files.values()].filter((f) => f.loads.computed)));
  }

  private back(from: readonly TreeFile[]): ReadonlySet<TreeFile> {
    if (this.importers === undefined) {
      this.importers = new Map();
      for (const file of this.files.values()) for (const to of importedBy(file, this.files)) {
        const list = this.importers.get(to);
        if (list === undefined) this.importers.set(to, [file]);
        else list.push(file);
      }
    }
    const seen = new Set(from);
    for (const file of seen) for (const by of this.importers.get(file) ?? []) seen.add(by);
    return seen;
  }
}
