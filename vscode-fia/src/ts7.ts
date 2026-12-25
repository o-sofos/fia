/**
 * What this extension uses from TypeScript 7's VS Code extension
 * (`TypeScriptTeam.native-preview`) and from the TypeScript API it hands out,
 * declared structurally the way `fia-analyzer` declares the compiler API: the
 * extension bundles no TypeScript, and a release that changes these shapes
 * fails the type tests in test/ts7.types.test.ts, not a user's editor.
 */
import type { TsProject, TsSourceFile, TsSyntaxKind } from "../../src/core/analyzer/analyzer";

/** The TypeScript 7 extension's id on the Marketplace and Open VSX. */
export const TS7_EXTENSION_ID = "TypeScriptTeam.native-preview";

/** What `vscode.extensions.getExtension(TS7_EXTENSION_ID).activate()` resolves to. */
export interface Ts7ExtensionApi {
  /**
   * Fires each time TypeScript's language server (re)starts. From extension
   * version 1.1 the listener gets a {@link Ts7Sdk}; 1.0 passes nothing.
   */
  onLanguageServerInitialized(listener: (sdk: unknown) => unknown): { dispose(): unknown };
}

/** The handle the TypeScript 7 extension passes to `onLanguageServerInitialized` listeners (1.1+). */
export interface Ts7Sdk {
  /** The running language server's TypeScript version, e.g. `7.1.2`. */
  readonly version: string;
  /** Import a module of the TypeScript package the language server runs, e.g. `typescript/async`. */
  importModule(specifier: string): Promise<unknown>;
  /** Open an API session on the running language server; resolves to the pipe to connect to. */
  initializeAPIConnection(pipe?: string): Promise<string>;
}

/** A source file, with the text the language server has for it (unsaved changes included). */
export interface LspSourceFile extends TsSourceFile {
  /** The file's full text. */
  readonly text: string;
}

/** A project of the language server's snapshot. */
export interface LspProject extends TsProject {
  /** The project's program. */
  readonly program: {
    getSourceFileNames(): Promise<readonly string[]>;
    getSourceFile(fileName: string): Promise<LspSourceFile | undefined>;
  };
}

/** A snapshot of the language server's projects. */
export interface LspSnapshot {
  /** The projects the language server has open. */
  getProjects(): readonly LspProject[];
  /** The project a file belongs to: its tsconfig's, or the inferred project. */
  getDefaultProjectForFile(file: string): Promise<LspProject | undefined>;
  /** Release the snapshot. */
  dispose(): Promise<void>;
}

/** What to open or close for the API session along with taking a snapshot. */
export interface LspSnapshotChanges {
  /**
   * Files to keep open for the session. Naming a file here is also what makes
   * the snapshot include the editor's latest changes to it: without it, the
   * language server applies them only at its next LSP request.
   */
  readonly openFiles?: readonly string[];
  /** Files the session no longer needs open. */
  readonly closeFiles?: readonly string[];
}

/** An API session on the language server: `API.fromLSPConnection({ pipe })` from `typescript/async`. */
export interface LspApi {
  /**
   * The language server's current snapshot, unsaved editor changes included,
   * after applying `changes`. Files that are the same in `base`, a snapshot
   * not yet disposed, aren't sent again.
   */
  getCurrentLanguageServerSnapshot(changes: LspSnapshotChanges, base?: LspSnapshot): Promise<LspSnapshot>;
  /** End the session. */
  close(): Promise<void>;
}

/** The part of `typescript/async` this extension uses. */
export interface ApiModule {
  readonly API: { fromLSPConnection(options: { pipe: string }): Promise<LspApi> };
}

/** The part of `typescript/ast` this extension uses. */
export interface AstModule {
  readonly SyntaxKind: TsSyntaxKind;
}

const isObject = (value: unknown): value is object => (typeof value === "object" || typeof value === "function") && value !== null;

/** Whether the TypeScript 7 extension's exports have the event this extension listens to. */
export function isTs7ExtensionApi(value: unknown): value is Ts7ExtensionApi {
  return isObject(value) && "onLanguageServerInitialized" in value && typeof value.onLanguageServerInitialized === "function";
}

/** Whether an `onLanguageServerInitialized` argument is the 1.1+ SDK handle. */
export function isTs7Sdk(value: unknown): value is Ts7Sdk {
  return isObject(value) &&
    "version" in value && typeof value.version === "string" &&
    "importModule" in value && typeof value.importModule === "function" &&
    "initializeAPIConnection" in value && typeof value.initializeAPIConnection === "function";
}

/** Whether a module is `typescript/async` from TypeScript 7.1 or later (7.0 has no language-server snapshots). */
export function isApiModule(value: unknown): value is ApiModule {
  if (!isObject(value) || !("API" in value)) return false;
  const api = value.API;
  if (!isObject(api) || !("fromLSPConnection" in api) || typeof api.fromLSPConnection !== "function") return false;
  return "prototype" in api && isObject(api.prototype) && "getCurrentLanguageServerSnapshot" in api.prototype;
}

/** Whether a module is `typescript/ast`: it has a `SyntaxKind` enum. */
export function isAstModule(value: unknown): value is AstModule {
  return isObject(value) && "SyntaxKind" in value && isObject(value.SyntaxKind) &&
    "CallExpression" in value.SyntaxKind && typeof value.SyntaxKind.CallExpression === "number";
}
