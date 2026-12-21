/**
 * Runs `fia/check` against TypeScript 7's language server through an API
 * session: each check reads the server's current snapshot, which holds the
 * editor's unsaved text, so nothing is re-parsed or re-typed here. No VS Code
 * API in this file: the tests run it against a real language server.
 */
import { checkFile, type CheckProblem, type TsSyntaxKind } from "../../src/core/check/check";
import type { LspApi, LspProject } from "./ts7";

/** The result of checking one file. */
export type FileCheck =
  /** The file was checked: `text` is the text the language server had, to compare with the editor's. */
  | { readonly kind: "checked"; readonly text: string; readonly problems: readonly CheckProblem[] }
  /** The file is in no project, or in a project that doesn't use Fia. */
  | { readonly kind: "skipped" };

/** Options passed to {@link FiaSession.checkFile} and {@link FiaSession.checkOpenProjects}. */
export interface SessionCheckOptions {
  /** Also report `throw` (W110) and `try`/`catch` (W111) statements. */
  readonly strictErrors?: boolean;
}

/** A connection to the language server that checks files for Fia's mistakes. */
export interface FiaSession {
  /** Check one file as the language server has it now. */
  checkFile(file: string, options?: SessionCheckOptions): Promise<FileCheck>;
  /** Check every file of every project the language server has open that uses Fia, by file. */
  checkOpenProjects(options?: SessionCheckOptions): Promise<Map<string, readonly CheckProblem[]>>;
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

/** A session over an API connected to the language server. */
export function createSession(api: LspApi, SyntaxKind: TsSyntaxKind): FiaSession {
  /** The files this session opened on the language server, to close when the editor does. */
  const opened = new Set<string>();
  /** Where Fia's own code is in each project (by tsconfig, or "" for the inferred project); none if it doesn't use Fia. */
  const fiaRoots = new Map<string, Promise<readonly string[]>>();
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

  return {
    async checkFile(file, options) {
      // Opening the file is what brings the editor's latest changes into the snapshot
      const snapshot = await api.getCurrentLanguageServerSnapshot({ openFiles: [file] });
      opened.add(file);
      try {
        const project = await snapshot.getDefaultProjectForFile(file);
        if (project === undefined || !(await isAppFile(project, file))) return { kind: "skipped" };
        const source = await project.program.getSourceFile(file);
        if (source === undefined) return { kind: "skipped" };
        const problems = await checkFile({ project, SyntaxKind, file, ...(options?.strictErrors !== undefined && { strictErrors: options.strictErrors }) });
        return { kind: "checked", text: source.text, problems };
      } finally {
        await snapshot.dispose();
      }
    },
    async checkOpenProjects(options) {
      const byFile = new Map<string, readonly CheckProblem[]>();
      const snapshot = await api.getCurrentLanguageServerSnapshot({ openFiles: [...opened] });
      try {
        for (const project of snapshot.getProjects()) {
          for (const file of await project.program.getSourceFileNames()) {
            if (byFile.has(file) || !(await isAppFile(project, file))) continue;
            byFile.set(file, await checkFile({ project, SyntaxKind, file, ...(options?.strictErrors !== undefined && { strictErrors: options.strictErrors }) }));
          }
        }
      } finally {
        await snapshot.dispose();
      }
      return byFile;
    },
    async release(file) {
      if (!opened.delete(file)) return;
      const snapshot = await api.getCurrentLanguageServerSnapshot({ closeFiles: [file] });
      await snapshot.dispose();
    },
    forgetProjects() {
      fiaRoots.clear();
    },
    close() {
      return api.close();
    },
  };
}
