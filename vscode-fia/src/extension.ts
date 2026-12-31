/**
 * Fia for VS Code: `fia-analyzer` as you type. TypeScript 7 has no in-editor
 * plugins, so this extension asks TypeScript 7's own VS Code extension for an
 * API session on its language server, checks each open file against the
 * server's current snapshot (unsaved changes included), and shows each
 * problem as a diagnostic whose code links to the errors page.
 */
import * as vscode from "vscode";
import { configFor, reported, type FileConfig } from "./config";
import { DEFAULT_SEVERITIES, readSeverity, safeEdits, toActions, toDiagnosticData, type Severity, type SeveritySettings, type Span } from "./diagnostics";
import type { CheckProblem } from "../../src/core/analyzer/analyzer";
import { levelOf } from "../../src/core/analyzer/config";
import { COPY_COMMAND, exampleFor, fixedCode, toMarkdown } from "./examples";
import { createSession, type FiaSession, type SessionCheckOptions } from "./session";
import { TS7_EXTENSION_ID, isApiModule, isAstModule, isTs7ExtensionApi, isTs7Sdk, type Ts7Sdk } from "./ts7";

/** How long to wait after a keystroke before checking the file. */
const CHANGE_DELAY = 150;
/** Other open files are checked a little later: a change in one file can change another's problems. */
const OTHERS_DELAY = 750;
/** When the language server hasn't caught up with the editor yet, ask again this soon, this often. */
const RETRY_DELAY = 100;
const MAX_RETRIES = 20;
/** The same while someone waits for suggestions, which are of no use late. */
const SUGGEST_DELAY = 20;
const MAX_SUGGEST_RETRIES = 25;
/** What comes before the cursor in a text given to a `classList` method, on its line or the ones above it. */
const IN_CLASS_LIST = /\.classList\s*\??\.\s*(?:add|remove|toggle|replace|contains)\s*\([^()]*$/;
/** If TypeScript 7's language server hasn't started by then, it is probably turned off. */
const START_TIMEOUT = 20_000;
const LANGUAGES = new Set(["typescript", "typescriptreact", "javascript", "javascriptreact"]);
const SELECTOR = [...LANGUAGES].map((language) => ({ scheme: "file", language }));
/** For `editor.codeActionsOnSave`: every fix that needs nobody's judgement. */
const FIX_ALL = vscode.CodeActionKind.SourceFixAll.append("fia");
/** Saving one of these can add or remove Fia from a project, or change what is checked. */
const PROJECT_FILE = /(?:^|[\\/])(?:package\.json|fia-analyzer\.json|jsr\.json|deno\.jsonc?|[tj]sconfig[^\\/]*\.json)$/;
/** A file's text, with the changes that aren't saved yet. */
const readText = async (file: string): Promise<string> => {
  const uri = vscode.Uri.file(file);
  const open = vscode.workspace.textDocuments.find((d) => d.uri.toString() === uri.toString());
  return open?.getText() ?? new TextDecoder().decode(await vscode.workspace.fs.readFile(uri));
};

const SEVERITY: Readonly<Record<Severity, vscode.DiagnosticSeverity>> = {
  error: vscode.DiagnosticSeverity.Error,
  warning: vscode.DiagnosticSeverity.Warning,
  information: vscode.DiagnosticSeverity.Information,
  hint: vscode.DiagnosticSeverity.Hint,
};

const rangeOf = ({ start, end }: Span): vscode.Range => new vscode.Range(start.line, start.character, end.line, end.character);

/** Called by VS Code when a TypeScript or JavaScript file opens. */
export async function activate(context: vscode.ExtensionContext): Promise<void> {
  const log = vscode.window.createOutputChannel("Fia", { log: true });
  const collection = vscode.languages.createDiagnosticCollection("fia");
  context.subscriptions.push(log, collection);

  let session: FiaSession | undefined;
  let startTimer: ReturnType<typeof setTimeout> | undefined;
  /** Bumped on every (re)connect, so a slow connect that lost the race closes itself. */
  let generation = 0;
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const retries = new Map<string, number>();
  /** Open files whose last check found them in a Fia project: the ones to re-check when another file changes. */
  const fiaDocuments = new Set<string>();
  /** Each open file's last check, for its quick fixes: the text they are for, and the problems with their diagnostics. */
  const checked = new Map<string, { readonly text: string; readonly problems: readonly CheckProblem[]; readonly diagnostics: readonly vscode.Diagnostic[] }>();

  const config = (): vscode.WorkspaceConfiguration => vscode.workspace.getConfiguration("fia.check");
  const enabled = (): boolean => config().get<boolean>("enable", true);
  /** The project's fia-analyzer.json wins over the settings, so that the editor shows what the command reports. */
  const options = ({ config: project }: FileConfig): SessionCheckOptions => ({
    strictErrors: project.strictErrors ?? config().get<boolean>("strictErrors", true),
    accessibility: project.accessibility ?? (config().get<string>("accessibility", "strict") === "proven" ? "proven" : "strict"),
    review: project.review ?? config().get<boolean>("review", true),
  });
  const projectConfig = async (file: string): Promise<FileConfig> => {
    const found = await configFor(file, async (path) => {
      try {
        return await readText(path);
      } catch {
        return undefined; // there is none in this folder
      }
    });
    if (found.mistake !== undefined) {
      log.error(found.mistake);
      void notify(found.mistake, `${found.mistake} Until it is fixed, Fia checks with the extension's settings.`);
    }
    return found;
  };
  const severities = (): SeveritySettings => ({
    accessibility: readSeverity(config().get<unknown>("severity.accessibility"), DEFAULT_SEVERITIES.accessibility),
    mistakes: readSeverity(config().get<unknown>("severity.mistakes"), DEFAULT_SEVERITIES.mistakes),
    performance: readSeverity(config().get<unknown>("severity.performance"), DEFAULT_SEVERITIES.performance),
    review: readSeverity(config().get<unknown>("severity.review"), DEFAULT_SEVERITIES.review),
  });
  const toDiagnostics = (problems: readonly CheckProblem[], { config: project }: FileConfig): vscode.Diagnostic[] => {
    const chosen = severities();
    return problems.map((problem) => {
      const data = toDiagnosticData(problem, chosen);
      const level = levelOf(project, problem.code);
      // A question shows as one, unless the project makes it count
      const counts = problem.review === true && (level === "error" || level === "warning");
      const severity = counts ? level : data.severity === "error" && level === "warning" ? "warning" : data.severity;
      const diagnostic = new vscode.Diagnostic(rangeOf(data), data.message, SEVERITY[severity]);
      diagnostic.relatedInformation = data.related.map((r) => new vscode.DiagnosticRelatedInformation(new vscode.Location(vscode.Uri.file(r.file), rangeOf(r)), r.message));
      diagnostic.source = "fia";
      diagnostic.code = { value: data.code, target: vscode.Uri.parse(data.href) };
      return diagnostic;
    });
  };
  const checkable = (doc: vscode.TextDocument): boolean =>
    doc.uri.scheme === "file" && LANGUAGES.has(doc.languageId) && enabled();

  const schedule = (doc: vscode.TextDocument, delay: number): void => {
    if (!checkable(doc)) return;
    const key = doc.uri.toString();
    clearTimeout(timers.get(key));
    timers.set(key, setTimeout(() => {
      timers.delete(key);
      void run(doc);
    }, delay));
  };
  const scheduleAll = (delay: number, except?: vscode.TextDocument): void => {
    for (const doc of vscode.workspace.textDocuments) if (doc !== except) schedule(doc, delay);
  };
  const forget = (uri: vscode.Uri): void => {
    const key = uri.toString();
    if (fiaDocuments.has(key) || timers.has(key)) void session?.release(uri.fsPath).catch(() => undefined);
    clearTimeout(timers.get(key));
    timers.delete(key);
    retries.delete(key);
    fiaDocuments.delete(key);
    checked.delete(key);
    collection.delete(uri);
  };

  async function run(doc: vscode.TextDocument): Promise<void> {
    const current = session;
    if (current === undefined || doc.isClosed) return;
    const key = doc.uri.toString();
    const project = await projectConfig(doc.uri.fsPath);
    const text = doc.getText();
    let result;
    try {
      result = await current.checkFile(doc.uri.fsPath, { ...options(project), expect: text });
    } catch (error) {
      log.warn(`Checking ${vscode.workspace.asRelativePath(doc.uri)} failed: ${String(error)}`);
      return;
    }
    if (current !== session || doc.isClosed) return;
    if (result.kind === "skipped") {
      fiaDocuments.delete(key);
      checked.delete(key);
      collection.delete(doc.uri);
      return;
    }
    // The language server may not have the latest keystrokes yet: ask again shortly
    if (result.kind === "behind" || result.text !== doc.getText()) {
      const attempt = (retries.get(key) ?? 0) + 1;
      retries.set(key, attempt);
      if (attempt <= MAX_RETRIES) schedule(doc, RETRY_DELAY);
      else log.warn(`${vscode.workspace.asRelativePath(doc.uri)}: the language server's text never matched the editor's; skipped.`);
      return;
    }
    retries.delete(key);
    fiaDocuments.add(key);
    const problems = reported(result.problems, project);
    const diagnostics = toDiagnostics(problems, project);
    checked.set(key, { text: result.text, problems, diagnostics });
    collection.set(doc.uri, diagnostics);
  }

  /** The quick fixes for the problems at a range, and "fix all" for a whole file. */
  function actions(doc: vscode.TextDocument, range: vscode.Range, context: vscode.CodeActionContext): vscode.CodeAction[] {
    const last = checked.get(doc.uri.toString());
    // Fixes are for the text that was checked: after a keystroke the next check brings new ones
    if (last === undefined || last.text !== doc.getText()) return [];
    const wants = (kind: vscode.CodeActionKind): boolean => context.only === undefined || context.only.contains(kind);
    const found: vscode.CodeAction[] = [];
    if (wants(vscode.CodeActionKind.QuickFix)) {
      const copies = new Map<string, vscode.CodeAction>();
      last.problems.forEach((problem, i) => {
        const diagnostic = last.diagnostics[i]!;
        if (diagnostic.range.intersection(range) === undefined) return;
        for (const data of toActions(problem, doc.lineAt(problem.line - 1).text)) {
          const action = new vscode.CodeAction(data.title, vscode.CodeActionKind.QuickFix);
          action.diagnostics = [diagnostic];
          action.isPreferred = data.preferred;
          action.edit = new vscode.WorkspaceEdit();
          action.edit.set(doc.uri, data.edits.map((e) => (e.snippet !== undefined
            ? new vscode.SnippetTextEdit(rangeOf(e), new vscode.SnippetString(e.snippet))
            : new vscode.TextEdit(rangeOf(e), e.text))));
          found.push(action);
        }
        // For the problems no edit can solve, and to see how it is done: the errors page's example
        const example = exampleFor(problem.code);
        if (example === undefined) return;
        const title = `Copy an example of correct code for ${problem.code}`;
        const copy = copies.get(problem.code) ?? new vscode.CodeAction(title, vscode.CodeActionKind.QuickFix);
        copy.command = { command: COPY_COMMAND, title, arguments: [example.code] };
        copy.diagnostics = [...copy.diagnostics ?? [], diagnostic];
        copies.set(problem.code, copy);
      });
      found.push(...copies.values());
    }
    const all = safeEdits(last.problems);
    if (context.only?.contains(FIX_ALL) === true && all.length > 0) {
      const action = new vscode.CodeAction("Fix everything Fia can fix safely", FIX_ALL);
      action.edit = new vscode.WorkspaceEdit();
      action.edit.set(doc.uri, all.map((e) => new vscode.TextEdit(rangeOf(e), e.text)));
      found.push(action);
    }
    return found;
  }

  /** What to write instead, for the problems at a position: under their messages, which VS Code shows as plain text. */
  function remedies(doc: vscode.TextDocument, position: vscode.Position): { readonly text: vscode.MarkdownString; readonly range: vscode.Range } | undefined {
    const last = checked.get(doc.uri.toString());
    if (last === undefined || last.text !== doc.getText()) return undefined;
    const at = new vscode.Range(position.line, position.character, position.line, position.character);
    const here = last.problems.filter((_, i) => last.diagnostics[i]!.range.intersection(at) !== undefined);
    const fixed = here.map((problem) => fixedCode(problem, last.text));
    const examples = [...new Set(here.map((problem) => problem.code))].map((code, _, codes) => {
      const example = exampleFor(code);
      return example !== undefined && codes.length > 1 ? { ...example, title: `${example.title} for ${code}` } : example;
    });
    const snippets = [...fixed, ...examples].filter((s) => s !== undefined);
    if (snippets.length === 0) return undefined;
    const text = new vscode.MarkdownString(toMarkdown(snippets), true);
    // The code comes from the file, so its links may copy and nothing else
    text.isTrusted = { enabledCommands: [COPY_COMMAND] };
    return { text, range: last.diagnostics[last.problems.indexOf(here[0]!)]!.range };
  }

  async function hover(doc: vscode.TextDocument, position: vscode.Position): Promise<vscode.Hover | undefined> {
    if (session === undefined || !fiaDocuments.has(doc.uri.toString()) || !config().get<boolean>("hover", true)) return undefined;
    const said = await session.explain(doc.uri.fsPath, position.line, position.character, doc.getText()).catch((error: unknown) => void log.warn(`Hover failed: ${String(error)}`));
    const remedy = remedies(doc, position);
    if (said === undefined) return remedy === undefined ? undefined : new vscode.Hover(remedy.text, remedy.range);
    const explained = new vscode.MarkdownString(said.lines.join("  \n"));
    return new vscode.Hover(remedy === undefined ? explained : [remedy.text, explained], new vscode.Range(said.line - 1, said.column - 1, said.endLine - 1, said.endColumn - 1));
  }

  /** The classes that make sense in a `classList` call: which ones the element has by then. */
  async function classNames(doc: vscode.TextDocument, position: vscode.Position, token: vscode.CancellationToken): Promise<vscode.CompletionItem[] | undefined> {
    const from = new vscode.Range(Math.max(0, position.line - 3), 0, position.line, position.character);
    if (!checkable(doc) || !IN_CLASS_LIST.test(doc.getText(from))) return undefined;
    const text = doc.getText();
    for (let attempt = 0; attempt <= MAX_SUGGEST_RETRIES; attempt++) {
      if (session === undefined || token.isCancellationRequested) return undefined;
      const found = await session.classNames(doc.uri.fsPath, position.line, position.character, text).catch((error: unknown) => void log.warn(`Suggesting classes failed: ${String(error)}`));
      // The language server may not have the quote just typed yet
      if (found === "behind") {
        await new Promise((resolve) => setTimeout(resolve, SUGGEST_DELAY));
        continue;
      }
      const range = found !== undefined ? new vscode.Range(found.line - 1, found.column - 1, found.endLine - 1, found.endColumn - 1) : undefined;
      return found?.names.map(({ name, has }) => {
        const item = new vscode.CompletionItem(name, vscode.CompletionItemKind.Value);
        item.detail = has === "yes" ? "on the element" : has === "maybe" ? "may be on the element" : "not on the element now";
        // Certain ones first; a class can hold characters VS Code would take for the end of a word
        item.sortText = `${has === "maybe" ? 1 : 0}${name}`;
        if (range !== undefined) item.range = range;
        return item;
      });
    }
    return undefined;
  }

  let hovers: vscode.Disposable | undefined;
  /**
   * Of the hovers for one place, VS Code shows the last registered first. So
   * register again once the language server has its own: under an error, the
   * code that fixes it then comes before TypeScript's long signature.
   */
  function showHoversFirst(): void {
    hovers?.dispose();
    hovers = vscode.languages.registerHoverProvider(SELECTOR, { provideHover: hover });
  }

  /** Each time TypeScript's language server (re)starts: open a new API session on it. */
  async function connect(sdk: unknown): Promise<void> {
    clearTimeout(startTimer);
    const mine = ++generation;
    const previous = session;
    session = undefined;
    collection.clear();
    fiaDocuments.clear();
    checked.clear();
    await previous?.close().catch(() => undefined);
    if (!isTs7Sdk(sdk)) {
      log.error("This version of the TypeScript 7 extension hands out no API session. Update it to 1.1 or later.");
      void notify("update", "Fia's editor checks need version 1.1 or later of the TypeScript 7 extension. Update it from the Extensions view.");
      return;
    }
    try {
      const next = await open(sdk);
      if (mine !== generation) {
        await next.close();
        return;
      }
      session = next;
      showHoversFirst();
      log.info(`Connected to TypeScript ${sdk.version}'s language server.`);
      scheduleAll(0);
    } catch (error) {
      log.error(`Couldn't connect to TypeScript ${sdk.version}'s language server: ${String(error)}`);
      if (/^7\.0\./.test(sdk.version)) {
        const choice = await notify(
          "version",
          `Fia's editor checks need TypeScript 7.1 or later as the editor's TypeScript version, and ${sdk.version} is selected. ` +
            `Pick "Use TypeScript 7" (7.1 or later); if it shows 7.0, reload the window to finish updating the TypeScript 7 extension. ` +
            `Your project keeps building with its own version.`,
          "Select Version",
        );
        if (choice === "Select Version") await vscode.commands.executeCommand("typescript.native-preview.selectVersion");
      }
    }
  }

  async function open(sdk: Ts7Sdk): Promise<FiaSession> {
    const [apiModule, astModule] = await Promise.all([sdk.importModule("typescript/async"), sdk.importModule("typescript/ast")]);
    if (!isApiModule(apiModule)) throw new Error("typescript/async has no language-server API (TypeScript 7.1 or later is needed)");
    if (!isAstModule(astModule)) throw new Error("typescript/ast has no SyntaxKind enum");
    const pipe = await sdk.initializeAPIConnection();
    return createSession(await apiModule.API.fromLSPConnection({ pipe }), astModule.SyntaxKind, readText);
  }

  /** Show a message once per kind, per window. */
  const shown = new Set<string>();
  async function notify(kind: string, message: string, ...actions: string[]): Promise<string | undefined> {
    if (shown.has(kind)) return undefined;
    shown.add(kind);
    return vscode.window.showInformationMessage(message, ...actions);
  }

  context.subscriptions.push(
    vscode.workspace.onDidOpenTextDocument((doc) => schedule(doc, 0)),
    vscode.workspace.onDidChangeTextDocument((event) => {
      if (event.contentChanges.length === 0) return;
      schedule(event.document, CHANGE_DELAY);
      for (const doc of vscode.workspace.textDocuments) {
        if (doc !== event.document && fiaDocuments.has(doc.uri.toString())) schedule(doc, OTHERS_DELAY);
      }
    }),
    vscode.workspace.onDidSaveTextDocument((doc) => {
      if (PROJECT_FILE.test(doc.uri.fsPath)) {
        session?.forgetProjects();
        scheduleAll(OTHERS_DELAY);
      } else schedule(doc, 0);
    }),
    vscode.workspace.onDidCloseTextDocument((doc) => forget(doc.uri)),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (!event.affectsConfiguration("fia.check")) return;
      if (!enabled()) {
        collection.clear();
        fiaDocuments.clear();
        checked.clear();
      }
      scheduleAll(0);
    }),
    vscode.languages.registerCodeActionsProvider(SELECTOR, { provideCodeActions: actions }, { providedCodeActionKinds: [vscode.CodeActionKind.QuickFix, FIX_ALL] }),
    vscode.languages.registerCompletionItemProvider(SELECTOR, { provideCompletionItems: classNames }, '"', "'", "`"),
    // Only the Copy links in a hover run it, so the Command Palette doesn't list it
    vscode.commands.registerCommand(COPY_COMMAND, async (text: unknown) => {
      if (typeof text !== "string") return;
      await vscode.env.clipboard.writeText(text);
      vscode.window.setStatusBarMessage("$(check) Fia: copied", 2000);
    }),
    vscode.commands.registerCommand("fia.checkOpenProjects", async () => {
      const current = session;
      if (current === undefined) {
        void vscode.window.showWarningMessage("Fia isn't connected to TypeScript 7's language server yet: see the Fia output channel.");
        return;
      }
      const byFile = await vscode.window.withProgress(
        { location: vscode.ProgressLocation.Notification, title: "Fia: checking open projects" },
        () => current.checkOpenProjects(async (file) => options(await projectConfig(file))),
      );
      let count = 0;
      for (const [file, all] of byFile) {
        const uri = vscode.Uri.file(file);
        const project = await projectConfig(file);
        const problems = reported(all, project);
        if (problems.length === 0) {
          if (!fiaDocuments.has(uri.toString())) collection.delete(uri);
          continue;
        }
        count += problems.length;
        collection.set(uri, toDiagnostics(problems, project));
      }
      void vscode.window.showInformationMessage(count === 0 ? "Fia: no problems in the open projects." : `Fia: ${count} problem(s); see the Problems panel.`);
    }),
    {
      dispose: () => {
        clearTimeout(startTimer);
        hovers?.dispose();
        for (const timer of timers.values()) clearTimeout(timer);
        void session?.close();
      },
    },
  );

  const ts7 = vscode.extensions.getExtension(TS7_EXTENSION_ID);
  if (ts7 === undefined) {
    log.warn(`The TypeScript 7 extension (${TS7_EXTENSION_ID}) isn't installed; Fia's checks need its language server.`);
    const choice = await notify("install", "Fia shows its checks through the TypeScript 7 extension, which isn't installed.", "Install");
    if (choice === "Install") await vscode.commands.executeCommand("workbench.extensions.installExtension", TS7_EXTENSION_ID);
    return;
  }
  const exported: unknown = await ts7.activate();
  if (!isTs7ExtensionApi(exported)) {
    log.error("The TypeScript 7 extension exports no onLanguageServerInitialized event; update it to 1.1 or later.");
    return;
  }
  // The event replays for a server that is already running; if none starts, TypeScript 7 is probably off
  startTimer = setTimeout(() => {
    if (generation > 0) return;
    log.info("TypeScript 7's language server hasn't started: TypeScript 7 may be turned off (js/ts.experimental.useTsgo).");
    void notify("enable", "Fia's checks run on TypeScript 7's language server, which hasn't started. Is TypeScript 7 turned on?", "Enable TypeScript 7").then(
      (choice) => choice === "Enable TypeScript 7" ? vscode.commands.executeCommand("typescript.native-preview.enable") : undefined,
    );
  }, START_TIMEOUT);
  context.subscriptions.push(exported.onLanguageServerInitialized((sdk) => void connect(sdk)));
}

/** Called by VS Code on shutdown; the subscriptions close the session. */
export function deactivate(): void {}
