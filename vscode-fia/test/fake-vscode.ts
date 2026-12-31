/**
 * The part of the VS Code API the extension uses, faked for tests: documents,
 * events, settings, a diagnostic collection, messages and commands, all
 * recorded so a test can drive `activate()` as VS Code would and assert what
 * the user would see.
 */
import { readFile } from "node:fs/promises";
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
  intersection(other: Range): Range | undefined {
    const before = (a: { line: number; character: number }, b: { line: number; character: number }): boolean => a.line < b.line || (a.line === b.line && a.character < b.character);
    const start = before(this.start, other.start) ? other.start : this.start;
    const end = before(this.end, other.end) ? this.end : other.end;
    return before(end, start) ? undefined : new Range(start.line, start.character, end.line, end.character);
  }
}
export class Location {
  readonly uri: Uri;
  readonly range: Range;
  constructor(uri: Uri, range: Range) { this.uri = uri; this.range = range; }
}
export class DiagnosticRelatedInformation {
  readonly location: Location;
  readonly message: string;
  constructor(location: Location, message: string) { this.location = location; this.message = message; }
}
/** A `vscode.CodeActionKind`: `source.fixAll` contains `source.fixAll.fia`. */
export class CodeActionKind {
  static readonly QuickFix = new CodeActionKind("quickfix");
  static readonly SourceFixAll = new CodeActionKind("source.fixAll");
  readonly value: string;
  constructor(value: string) { this.value = value; }
  append(part: string): CodeActionKind { return new CodeActionKind(`${this.value}.${part}`); }
  contains(other: CodeActionKind): boolean { return other.value === this.value || other.value.startsWith(this.value + "."); }
}
export class SnippetString {
  readonly value: string;
  constructor(value: string) { this.value = value; }
}
/** A `vscode.TextEdit` or `vscode.SnippetTextEdit`. */
export class TextEdit {
  readonly range: Range;
  readonly newText: string | SnippetString;
  constructor(range: Range, newText: string | SnippetString) { this.range = range; this.newText = newText; }
}
export class WorkspaceEdit {
  readonly files = new Map<string, readonly TextEdit[]>();
  set(uri: Uri, edits: readonly TextEdit[]): void { this.files.set(uri.toString(), edits); }
}
export class CodeAction {
  diagnostics: Diagnostic[] | undefined;
  isPreferred: boolean | undefined;
  edit: WorkspaceEdit | undefined;
  command: { readonly command: string; readonly title: string; readonly arguments?: readonly unknown[] } | undefined;
  readonly title: string;
  readonly kind: CodeActionKind;
  constructor(title: string, kind: CodeActionKind) { this.title = title; this.kind = kind; }
}
export class MarkdownString {
  readonly value: string;
  readonly supportThemeIcons: boolean;
  isTrusted: boolean | { readonly enabledCommands: readonly string[] } | undefined;
  constructor(value: string, supportThemeIcons = false) { this.value = value; this.supportThemeIcons = supportThemeIcons; }
}
export class Hover {
  readonly contents: readonly MarkdownString[];
  readonly range: Range;
  constructor(contents: MarkdownString | readonly MarkdownString[], range: Range) { this.contents = contents instanceof MarkdownString ? [contents] : contents; this.range = range; }
}
export class CompletionItem {
  detail: string | undefined;
  sortText: string | undefined;
  range: Range | undefined;
  readonly label: string;
  readonly kind: number;
  constructor(label: string, kind: number) { this.label = label; this.kind = kind; }
}
export const CompletionItemKind = { Value: 11 } as const;
export const DiagnosticSeverity = { Error: 0, Warning: 1, Information: 2, Hint: 3 } as const;
export const ProgressLocation = { Notification: 15 } as const;
export class Diagnostic {
  source: string | undefined;
  code: { value: string; target: Uri } | undefined;
  relatedInformation: DiagnosticRelatedInformation[] | undefined;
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
  getText(range?: Range): string {
    if (range === undefined) return this.text;
    const lines = this.text.split("\n");
    const at = ({ line, character }: { readonly line: number; readonly character: number }): number => lines.slice(0, line).reduce((sum, l) => sum + l.length + 1, 0) + character;
    return this.text.slice(at(range.start), at(range.end));
  }
  lineAt(line: number): { readonly text: string } {
    return { text: this.text.split("\n")[line] ?? "" };
  }
  /** An edit, as the user types. */
  edit(text: string): void {
    this.text = text;
    this.version++;
  }
}

export interface CodeActions {
  provideCodeActions(doc: TextDocument, range: Range, context: { readonly only: CodeActionKind | undefined }): CodeAction[];
}
export interface Hovers {
  provideHover(doc: TextDocument, position: { readonly line: number; readonly character: number }): Promise<Hover | undefined>;
}
export interface Completions {
  provideCompletionItems(doc: TextDocument, position: { readonly line: number; readonly character: number }, token: { readonly isCancellationRequested: boolean }): Promise<CompletionItem[] | undefined>;
}

/** Everything a test can read or drive. */
export interface FakeState {
  codeActions: CodeActions | undefined;
  hovers: Hovers | undefined;
  completions: Completions | undefined;
  /** The characters that ask for suggestions as they are typed. */
  triggers: readonly string[];
  documents: TextDocument[];
  settings: Map<string, unknown>;
  diagnostics: Map<string, Diagnostic[]>;
  messages: string[];
  /** The answer the next message gets (the button the user clicks). */
  answers: (string | undefined)[];
  executed: { command: string; args: unknown[] }[];
  /** What was copied last. */
  clipboard: string | undefined;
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
    codeActions: undefined,
    hovers: undefined,
    completions: undefined,
    triggers: [],
    documents: [],
    settings: new Map(),
    diagnostics: new Map(),
    messages: [],
    answers: [],
    executed: [],
    clipboard: undefined,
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
    Uri, Range, Diagnostic, DiagnosticSeverity, ProgressLocation, Location, DiagnosticRelatedInformation,
    CodeActionKind, CodeAction, SnippetString, TextEdit, SnippetTextEdit: TextEdit, WorkspaceEdit, MarkdownString, Hover, CompletionItem, CompletionItemKind,
    window: {
      createOutputChannel: () => ({ info: logger("info"), warn: logger("warn"), error: logger("error"), dispose() {} }),
      showInformationMessage: message,
      showWarningMessage: message,
      setStatusBarMessage: () => ({ dispose() {} }),
      withProgress: (_options: unknown, task: () => Promise<unknown>) => task(),
    },
    env: { clipboard: { writeText: (text: string) => { state().clipboard = text; return Promise.resolve(); } } },
    languages: {
      registerCodeActionsProvider: (_selector: unknown, provider: CodeActions) => {
        state().codeActions = provider;
        return { dispose() {} };
      },
      registerHoverProvider: (_selector: unknown, provider: Hovers) => {
        state().hovers = provider;
        return { dispose() {} };
      },
      registerCompletionItemProvider: (_selector: unknown, provider: Completions, ...triggers: string[]) => {
        state().completions = provider;
        state().triggers = triggers;
        return { dispose() {} };
      },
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
      fs: { readFile: (uri: Uri): Promise<Uint8Array> => readFile(uri.fsPath) },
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
