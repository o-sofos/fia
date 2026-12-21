/**
 * The part of the VS Code API the extension uses, faked for tests: documents,
 * events, settings, a diagnostic collection, messages and commands, all
 * recorded so a test can drive `activate()` as VS Code would and assert what
 * the user would see.
 */
import { pathToFileURL } from "node:url";

type Listener<T> = (event: T) => unknown;

/** A `vscode.EventEmitter`. */
export class Emitter<T> {
  private readonly listeners = new Set<Listener<T>>();
  readonly event = (listener: Listener<T>): { dispose(): void } => {
    this.listeners.add(listener);
    return { dispose: () => this.listeners.delete(listener) };
  };
  fire(event: T): void {
    for (const listener of [...this.listeners]) listener(event);
  }
}

/** A `vscode.Uri`. */
export class Uri {
  readonly scheme: string;
  readonly fsPath: string;
  private readonly text: string;
  private constructor(scheme: string, fsPath: string, text: string) {
    this.scheme = scheme;
    this.fsPath = fsPath;
    this.text = text;
  }
  static file(path: string): Uri {
    return new Uri("file", path, pathToFileURL(path).href);
  }
  static parse(text: string): Uri {
    return new Uri(text.slice(0, text.indexOf(":")), "", text);
  }
  toString(): string {
    return this.text;
  }
}

/** A `vscode.Position`, `vscode.Range`, `vscode.Diagnostic` and the enums the extension reads. */
export class Range {
  readonly start: { line: number; character: number };
  readonly end: { line: number; character: number };
  constructor(startLine: number, startCharacter: number, endLine: number, endCharacter: number) {
    this.start = { line: startLine, character: startCharacter };
    this.end = { line: endLine, character: endCharacter };
  }
}
export const DiagnosticSeverity = { Error: 0, Warning: 1, Information: 2, Hint: 3 } as const;
export const ProgressLocation = { Notification: 15 } as const;
export class Diagnostic {
  source: string | undefined;
  code: { value: string; target: Uri } | undefined;
  readonly range: Range;
  readonly message: string;
  readonly severity: number;
  constructor(range: Range, message: string, severity: number) {
    this.range = range;
    this.message = message;
    this.severity = severity;
  }
}

/** An open text document. */
export class TextDocument {
  readonly uri: Uri;
  version = 1;
  isClosed = false;
  readonly languageId: string;
  private text: string;
  constructor(path: string, text: string, languageId = "typescript") {
    this.uri = Uri.file(path);
    this.text = text;
    this.languageId = languageId;
  }
  getText(): string {
    return this.text;
  }
  /** An edit, as the user types. */
  edit(text: string): void {
    this.text = text;
    this.version++;
  }
}

/** Everything a test can read or drive. */
export interface FakeState {
  documents: TextDocument[];
  settings: Map<string, unknown>;
  diagnostics: Map<string, Diagnostic[]>;
  messages: string[];
  /** The answer the next message gets (the button the user clicks). */
  answers: (string | undefined)[];
  executed: { command: string; args: unknown[] }[];
  commands: Map<string, (...args: unknown[]) => unknown>;
  log: string[];
  extensions: Map<string, { activate(): Promise<unknown> }>;
  open: Emitter<TextDocument>;
  change: Emitter<{ document: TextDocument; contentChanges: readonly unknown[] }>;
  save: Emitter<TextDocument>;
  close: Emitter<TextDocument>;
  configuration: Emitter<{ affectsConfiguration(section: string): boolean }>;
}

export function freshState(): FakeState {
  return {
    documents: [],
    settings: new Map(),
    diagnostics: new Map(),
    messages: [],
    answers: [],
    executed: [],
    commands: new Map(),
    log: [],
    extensions: new Map(),
    open: new Emitter(),
    change: new Emitter(),
    save: new Emitter(),
    close: new Emitter(),
    configuration: new Emitter(),
  };
}

/** The `vscode` module, reading and recording `state()`. */
export function fakeVscode(state: () => FakeState): Record<string, unknown> {
  const message = (text: string): Promise<string | undefined> => {
    state().messages.push(text);
    return Promise.resolve(state().answers.shift());
  };
  const logger = (level: string) => (text: string): void => void state().log.push(`${level}: ${text}`);
  return {
    Uri, Range, Diagnostic, DiagnosticSeverity, ProgressLocation,
    window: {
      createOutputChannel: () => ({ info: logger("info"), warn: logger("warn"), error: logger("error"), dispose() {} }),
      showInformationMessage: message,
      showWarningMessage: message,
      withProgress: (_options: unknown, task: () => Promise<unknown>) => task(),
    },
    languages: {
      createDiagnosticCollection: () => ({
        set: (uri: Uri, diagnostics: Diagnostic[]) => void state().diagnostics.set(uri.toString(), diagnostics),
        delete: (uri: Uri) => void state().diagnostics.delete(uri.toString()),
        clear: () => state().diagnostics.clear(),
        dispose() {},
      }),
    },
    workspace: {
      get textDocuments() {
        return state().documents.filter((d) => !d.isClosed);
      },
      getConfiguration: (section: string) => ({
        get: (key: string, fallback?: unknown) => state().settings.get(`${section}.${key}`) ?? fallback,
      }),
      asRelativePath: (uri: Uri) => uri.fsPath,
      onDidOpenTextDocument: (l: Listener<TextDocument>) => state().open.event(l),
      onDidChangeTextDocument: (l: Listener<{ document: TextDocument; contentChanges: readonly unknown[] }>) => state().change.event(l),
      onDidSaveTextDocument: (l: Listener<TextDocument>) => state().save.event(l),
      onDidCloseTextDocument: (l: Listener<TextDocument>) => state().close.event(l),
      onDidChangeConfiguration: (l: Listener<{ affectsConfiguration(section: string): boolean }>) => state().configuration.event(l),
    },
    extensions: {
      getExtension: (id: string) => state().extensions.get(id),
    },
    commands: {
      executeCommand: (command: string, ...args: unknown[]) => {
        state().executed.push({ command, args });
        return Promise.resolve(state().commands.get(command)?.(...args));
      },
      registerCommand: (command: string, run: (...args: unknown[]) => unknown) => {
        state().commands.set(command, run);
        return { dispose: () => state().commands.delete(command) };
      },
    },
  };
}
