/**
 * Runs `fia-analyzer` against TypeScript 7's language server through an API
 * session: each check reads the server's current snapshot, which holds the
 * editor's unsaved text, so nothing is re-parsed or re-typed here. No VS Code
 * API in this file: the tests run it against a real language server.
 */
import { CheckCache, checkFile, classNamesAt, explain, type CheckClassNames, type CheckHover, type CheckProblem, type TsSyntaxKind } from "../../src/core/analyzer/analyzer";
import type { LspApi, LspProject, LspSnapshot, LspSnapshotChanges } from "./ts7";

/** The result of checking one file. */
export type FileCheck =
  /** The file was checked: `text` is the text the language server had, to compare with the editor's. */
  | { readonly kind: "checked"; readonly text: string; readonly problems: readonly CheckProblem[] }
  /** The language server doesn't have the editor's text yet: ask again shortly. */
  | { readonly kind: "behind" }
  /** The file is in no project, or in a project that doesn't use Fia. */
  | { readonly kind: "skipped" };

/** Options passed to {@link FiaSession.checkFile}. */
export interface FileCheckOptions extends SessionCheckOptions {
  /** The text the editor shows: when the language server has another, the file isn't checked. */
  readonly expect?: string;
}

/** Options passed to {@link FiaSession.checkFile} and {@link FiaSession.checkOpenProjects}. */
export interface SessionCheckOptions {
  /** Also report `throw` (W110) and `try`/`catch` (W111) statements. */
  readonly strictErrors?: boolean;
  /** `"proven"`: report only the accessibility mistakes the source proves. */
  readonly accessibility?: "strict" | "proven";
  /** Also ask about what only a person can judge. */
  readonly review?: boolean;
}

/** A connection to the language server that checks files for Fia's mistakes. */
export interface FiaSession {
  /** Check one file as the language server has it now. */
  checkFile(file: string, options?: FileCheckOptions): Promise<FileCheck>;
  /** What to show on hover at a 0-based position, unless the language server's text isn't `expect`. */
  explain(file: string, line: number, character: number, expect: string): Promise<CheckHover | undefined>;
  /** The classes to suggest at a 0-based position in a `classList` call. `behind`: the language server's text isn't `expect` yet. */
  classNames(file: string, line: number, character: number, expect: string): Promise<CheckClassNames | "behind" | undefined>;
  /** Check every file of every project the language server has open that uses Fia, by file. */
  checkOpenProjects(optionsFor?: (file: string) => Promise<SessionCheckOptions>): Promise<Map<string, readonly CheckProblem[]>>;
  /** The editor closed the file: the session no longer keeps it open. */
  release(file: string): Promise<void>;
  /** Forget which projects use Fia, after a package.json or tsconfig changed. */
  forgetProjects(): void;
  /** End the API session. */
  close(): Promise<void>;
}

/**
 * A project uses Fia when its program has Fia's reactivity module, as source
 * or as JSR's declaration file; the folder it is in is Fia's own code, which
 * isn't checked (as in `check()`: a checkout mapped with `paths` included).
 */
const FIA_MODULE = /^(.*\/)core\/reactivity\/reactivity(?:\.d)?\.ts$/;

/**
 * A session over an API connected to the language server. `readFile` gives the
 * text of a file as the editor has it: a CSS file, or the component summary a
 * package ships.
 */
export function createSession(api: LspApi, SyntaxKind: TsSyntaxKind, readFile?: (file: string) => Promise<string>): FiaSession {
  const reads = readFile !== undefined ? { readFile } : {};
  /** The files this session opened on the language server, to close when the editor does. */
  const opened = new Set<string>();
  /** Where Fia's own code is in each project (by tsconfig, or "" for the inferred project); none if it doesn't use Fia. */
  const fiaRoots = new Map<string, Promise<readonly string[]>>();
  /** What the last check of each project read, so the next reads only what changed. */
  const caches = new Map<string, CheckCache>();
  const cacheOf = (project: LspProject): CheckCache => {
    const key = project.configFileName ?? "";
    const cache = caches.get(key) ?? new CheckCache();
    caches.set(key, cache);
    return cache;
  };
  const check = (project: LspProject, file: string, options: SessionCheckOptions | undefined): Promise<CheckProblem[]> => checkFile({
    project, SyntaxKind, file, cache: cacheOf(project), ...reads,
    ...(options?.strictErrors !== undefined && { strictErrors: options.strictErrors }),
    ...(options?.accessibility !== undefined && { accessibility: options.accessibility }),
    ...(options?.review !== undefined && { review: options.review }),
  });
  /** One request at a time: a check that started on an older snapshot must not refresh the cache after a newer one. */
  let last: Promise<unknown> = Promise.resolve();
  const inTurn = <T>(run: () => Promise<T>): Promise<T> => {
    const mine = last.then(run, run);
    last = mine.catch(() => undefined);
    return mine;
  };
  /** The latest snapshot, kept until there is a newer one: only what changed since is sent again. */
  let base: LspSnapshot | undefined;
  const takeSnapshot = async (changes: LspSnapshotChanges): Promise<LspSnapshot> => {
    const next = await api.getCurrentLanguageServerSnapshot(changes, base);
    const previous = base;
    base = next;
    await previous?.dispose();
    return next;
  };
  const fiaRootsOf = (project: LspProject): Promise<readonly string[]> => {
    const key = project.configFileName ?? "";
    let known = fiaRoots.get(key);
    if (known === undefined) {
      known = project.program.getSourceFileNames().then((names) =>
        names.flatMap((name) => {
          const base = FIA_MODULE.exec(name)?.[1];
          return base !== undefined ? [`${base}core/`, `${base}testing/`] : [];
        }),
      );
      fiaRoots.set(key, known);
      // A failed lookup is asked again next time
      known.catch(() => fiaRoots.delete(key));
    }
    return known;
  };
  /** Whether a file is app code in a project that uses Fia. */
  const isAppFile = async (project: LspProject, file: string): Promise<boolean> => {
    const roots = await fiaRootsOf(project);
    return roots.length > 0 && !roots.some((root) => file.startsWith(root));
  };

  /** Ask something about an app file as the editor has it. */
  const ask = <T>(file: string, expect: string, run: (project: LspProject) => Promise<T>): Promise<T | "behind" | undefined> => inTurn(async () => {
    const snapshot = await takeSnapshot({ openFiles: [file] });
    opened.add(file);
    const project = await snapshot.getDefaultProjectForFile(file);
    if (project === undefined || !(await isAppFile(project, file))) return undefined;
    return (await project.program.getSourceFile(file))?.text === expect ? run(project) : "behind";
  });

  return {
    checkFile: (file, options) => inTurn<FileCheck>(async () => {
      // Opening the file is what brings the editor's latest changes into the snapshot
      const snapshot = await takeSnapshot({ openFiles: [file] });
      opened.add(file);
      const project = await snapshot.getDefaultProjectForFile(file);
      if (project === undefined || !(await isAppFile(project, file))) return { kind: "skipped" };
      const source = await project.program.getSourceFile(file);
      if (source === undefined) return { kind: "skipped" };
      if (options?.expect !== undefined && options.expect !== source.text) return { kind: "behind" };
      return { kind: "checked", text: source.text, problems: await check(project, file, options) };
    }),
    explain: async (file, line, character, expect) => {
      const said = await ask(file, expect, (project) => explain({ project, SyntaxKind, file, cache: cacheOf(project), ...reads, line: line + 1, column: character + 1 }));
      return said === "behind" ? undefined : said;
    },
    classNames: (file, line, character, expect) =>
      ask(file, expect, (project) => classNamesAt({ project, SyntaxKind, file, cache: cacheOf(project), ...reads, line: line + 1, column: character + 1 })),
    checkOpenProjects: (optionsFor) => inTurn(async () => {
      const byFile = new Map<string, readonly CheckProblem[]>();
      const snapshot = await takeSnapshot({ openFiles: [...opened] });
      for (const project of snapshot.getProjects()) {
        for (const file of await project.program.getSourceFileNames()) {
          if (byFile.has(file) || !(await isAppFile(project, file))) continue;
          byFile.set(file, await check(project, file, await optionsFor?.(file)));
        }
      }
      return byFile;
    }),
    release: (file) => inTurn(async () => {
      if (opened.delete(file)) await takeSnapshot({ closeFiles: [file] });
    }),
    forgetProjects() {
      fiaRoots.clear();
      caches.clear();
    },
    close() {
      return api.close();
    },
  };
}
