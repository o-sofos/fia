/**
 * The extension end to end, without an editor: `activate()` runs against a
 * fake VS Code (test/fake-vscode.ts) and a fake TypeScript 7 extension whose
 * SDK is backed by TypeScript 7.1's real language server. What the user would
 * see, the diagnostics and the messages, is asserted.
 */
import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { exampleFor } from "../src/examples";
import { CodeActionKind, Range, SnippetString, fakeVscode, freshState, TextDocument, type Diagnostic, type FakeState } from "./fake-vscode";
import { startLanguageServer, type LanguageServer } from "./lsp-server";

let state: FakeState = freshState();
mock.module("vscode", () => fakeVscode(() => state));
const { activate } = await import("../src/extension");

const TSC_71 = resolve(import.meta.dir, "../../node_modules/typescript-7-1/bin/tsc");
const FIA = resolve(import.meta.dir, "../../src/core/mod.ts");
const CLEAN = `import { $, Mut, p, div } from "fia";
const count = $(Mut(0));
export const App = () => div(() => {
  p(count);
});
`;
const BROKEN = CLEAN.replace("p(count);", "p(count.value);");

let dir = "";
let app = "";
let server: LanguageServer | undefined;
let subscriptions: { dispose(): unknown }[] = [];

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "fia-vscode-ext-"));
  mkdirSync(join(dir, "app"));
  writeFileSync(join(dir, "app/tsconfig.json"), JSON.stringify({
    compilerOptions: {
      strict: true, target: "ES2024", module: "ESNext", moduleResolution: "bundler", lib: ["ES2024", "DOM"],
      types: [], noEmit: true, skipLibCheck: true, allowImportingTsExtensions: true, paths: { fia: [FIA] },
    },
    include: ["*.ts"],
  }));
  app = join(dir, "app/app.ts");
  writeFileSync(app, CLEAN);
  server = await startLanguageServer(TSC_71, dir);
}, 60_000);

afterEach(() => {
  for (const s of subscriptions) s.dispose();
  subscriptions = [];
});

afterAll(async () => {
  await server?.stop();
  rmSync(dir, { recursive: true, force: true });
});

/** The SDK the TypeScript 7 extension (1.1+) hands its listeners, on the real language server. */
function sdk(version = "7.1.2") {
  return {
    version,
    importModule: (specifier: string) =>
      version.startsWith("7.0.")
        ? import(specifier.replace(/^typescript\//, "typescript/unstable/"))
        : import(specifier.replace(/^typescript\//, "typescript-7-1/")),
    initializeAPIConnection: () => server!.initializeAPISession(),
  };
}

/** Install a fake TypeScript 7 extension; returns the function that (re)starts its language server. */
function installTs7(): (handed: unknown) => void {
  let listener: ((sdk: unknown) => unknown) | undefined;
  state.extensions.set("TypeScriptTeam.native-preview", {
    activate: () => Promise.resolve({
      onLanguageServerInitialized: (l: (sdk: unknown) => unknown) => {
        listener = l;
        return { dispose: () => (listener = undefined) };
      },
    }),
  });
  return (handed) => listener?.(handed);
}

async function start(): Promise<void> {
  const context = { subscriptions: [] as { dispose(): unknown }[] };
  await activate(context as never);
  subscriptions = context.subscriptions;
}

async function until<T>(read: () => T | undefined, what: string): Promise<T> {
  for (let i = 0; i < 300; i++) {
    const value = read();
    if (value !== undefined) return value;
    await Bun.sleep(10);
  }
  throw new Error(`timed out waiting for ${what}; log:\n${state.log.join("\n")}`);
}

const diagnosticsOf = (doc: TextDocument): Diagnostic[] | undefined => state.diagnostics.get(doc.uri.toString());

describe("the extension in a (fake) editor on TypeScript 7.1's language server", () => {
  test("an unsaved mistake is underlined, as a warning whose code links to the errors page; fixing it clears it", async () => {
    state = freshState();
    const restart = installTs7();
    const doc = new TextDocument(app, BROKEN);
    state.documents.push(doc);
    server!.open(app, BROKEN);
    await start();
    restart(sdk());

    const [diagnostic, ...rest] = await until(() => diagnosticsOf(doc)?.length ? diagnosticsOf(doc) : undefined, "the W104 diagnostic");
    expect(rest).toEqual([]);
    expect(diagnostic!.range).toEqual(new Range(3, 4, 3, 15));
    expect(diagnostic!.severity).toBe(1); // Warning
    expect(diagnostic!.source).toBe("fia");
    expect(diagnostic!.code?.value).toBe("W104");
    expect(diagnostic!.code?.target.toString()).toBe("https://o-sofos.github.io/fia/#/errors#w104");
    expect(diagnostic!.message).toStartWith("count.value is read once while rendering");

    doc.edit(CLEAN);
    server!.change(app, CLEAN);
    state.change.fire({ document: doc, contentChanges: [{}] });
    await until(() => diagnosticsOf(doc)?.length === 0 ? true : undefined, "the diagnostic to clear");
  }, 30_000);

  test("an edit to a CSS file, not saved yet, brings and clears the problems of the page that imports it", async () => {
    state = freshState();
    const restart = installTs7();
    mkdirSync(join(dir, "styled"));
    writeFileSync(join(dir, "styled/tsconfig.json"), JSON.stringify({ extends: "../app/tsconfig.json", include: ["*.ts"] }));
    writeFileSync(join(dir, "styled/css.d.ts"), 'declare module "*.css";\n');
    const css = join(dir, "styled/style.css");
    const right = ".note { color: #333; background: #fff; }\n";
    writeFileSync(css, right);
    const page = join(dir, "styled/page.ts");
    const text = `import "./style.css";\nimport { p } from "fia";\nexport const Note = () => p("A note", { class: "note" });\n`;
    writeFileSync(page, text);
    const doc = new TextDocument(page, text);
    const sheet = new TextDocument(css, right);
    state.documents.push(doc, sheet);
    server!.open(page, text);
    await start();
    restart(sdk());
    await until(() => diagnosticsOf(doc), "the first check");
    expect(diagnosticsOf(doc)).toEqual([]);

    sheet.edit(right.replace("#333", "#ccc"));
    state.change.fire({ document: sheet, contentChanges: [{}] });
    const [diagnostic] = await until(() => diagnosticsOf(doc)?.length ? diagnosticsOf(doc) : undefined, "the W224 diagnostic");
    expect(diagnostic!.code?.value).toBe("W224");
    expect(diagnostic!.message).toContain("style.css, line 1");

    sheet.edit(right);
    state.change.fire({ document: sheet, contentChanges: [{}] });
    await until(() => diagnosticsOf(doc)?.length === 0 ? true : undefined, "the diagnostic to clear");
  }, 30_000);

  test("a question for a person shows as information, and fia.check.review turns it off", async () => {
    const source = 'import { a, button } from "fia";\nexport function Links() { a("/r", "Click here"); button("", () => {}); }\n';
    for (const [review, shown] of [[undefined, [["W276", 2], ["W203", 0]]], [false, [["W203", 0]]]] as const) {
      state = freshState();
      if (review !== undefined) state.settings.set("fia.check.review", review);
      const restart = installTs7();
      const doc = new TextDocument(app, source);
      state.documents.push(doc);
      server!.change(app, source);
      await start();
      restart(sdk());
      const found = await until(() => diagnosticsOf(doc)?.length ? diagnosticsOf(doc) : undefined, "the diagnostics");
      expect(found.map((d) => [d.code?.value, d.severity])).toEqual(shown.map((s) => [...s]));
      for (const s of subscriptions) s.dispose();
    }
  }, 30_000);

  test("the severity settings apply, and closing the file removes its diagnostics", async () => {
    state = freshState();
    state.settings.set("fia.check.severity.mistakes", "error");
    const restart = installTs7();
    const doc = new TextDocument(app, BROKEN);
    state.documents.push(doc);
    server!.change(app, BROKEN);
    await start();
    restart(sdk());
    const [diagnostic] = await until(() => diagnosticsOf(doc)?.length ? diagnosticsOf(doc) : undefined, "the diagnostic");
    expect(diagnostic!.severity).toBe(0); // Error

    doc.isClosed = true;
    state.close.fire(doc);
    expect(diagnosticsOf(doc)).toBeUndefined();
  }, 30_000);

  test("the project's fia-analyzer.json decides what shows, as for the command, and saving it checks again", async () => {
    state = freshState();
    const config = join(dir, "app/fia-analyzer.json");
    const restart = installTs7();
    const doc = new TextDocument(app, BROKEN);
    state.settings.set("fia.check.severity.mistakes", "error");
    state.documents.push(doc);
    server!.change(app, BROKEN);
    const saved = (text: string): void => {
      writeFileSync(config, text);
      state.save.fire(new TextDocument(config, text));
    };
    try {
      writeFileSync(config, `{ "rules": { "W104": "warning" } }`);
      await start();
      restart(sdk());
      const [warning] = await until(() => diagnosticsOf(doc)?.length ? diagnosticsOf(doc) : undefined, "the warning");
      expect(warning!.severity).toBe(1);
      for (const text of [`{ "rules": { "W104": "off" } }`, `{ "exclude": ["app.ts"] }`]) {
        saved(text);
        await until(() => diagnosticsOf(doc)?.length === 0 ? true : undefined, `nothing with ${text}`);
        await state.commands.get("fia.checkOpenProjects")!();
        expect(state.messages.at(-1)).toBe("Fia: no problems in the open projects.");
        saved("{}");
        await until(() => diagnosticsOf(doc)?.length === 1 ? true : undefined, "the problem again");
      }
      // A mistake in it is said, and the settings apply
      saved(`{ "rules": { "W104": "none" } }`);
      await until(() => state.messages.find((m) => m.includes("fia-analyzer.json has a mistake")), "the message");
      expect(diagnosticsOf(doc)?.map((d) => d.severity)).toEqual([0]);
    } finally {
      rmSync(config, { force: true });
    }
  }, 30_000);

  test("the project's fia-analyzer.json says whether questions are asked, and whether one counts", async () => {
    state = freshState();
    const config = join(dir, "app/fia-analyzer.json");
    const source = 'import { a } from "fia";\nexport function Links() { a("/r", "Click here"); }\n';
    const restart = installTs7();
    const doc = new TextDocument(app, source);
    state.documents.push(doc);
    server!.change(app, source);
    try {
      await start();
      restart(sdk());
      const severity = (): number | undefined => diagnosticsOf(doc)?.[0]?.severity;
      await until(() => severity() === 2 ? true : undefined, "the question");
      for (const [text, shown] of [[`{ "review": false }`, undefined], [`{ "review": true, "rules": { "W276": "error" } }`, 0], [`{ "review": true, "rules": { "W276": "warning" } }`, 1], ["{}", 2]] as const) {
        writeFileSync(config, text);
        state.save.fire(new TextDocument(config, text));
        await until(() => diagnosticsOf(doc) !== undefined && severity() === shown ? true : undefined, `severity ${shown} with ${text}`);
      }
    } finally {
      rmSync(config, { force: true });
    }
  }, 30_000);

  test("Fia: Check Open Projects reports the problems of the language server's projects", async () => {
    state = freshState();
    const restart = installTs7();
    const doc = new TextDocument(app, BROKEN);
    state.documents.push(doc);
    server!.change(app, BROKEN);
    await start();
    restart(sdk());
    await until(() => diagnosticsOf(doc)?.length ? true : undefined, "the first check");
    state.diagnostics.clear();
    await state.commands.get("fia.checkOpenProjects")!();
    expect(diagnosticsOf(doc)?.map((d) => d.code?.value)).toEqual(["W104"]);
    expect(state.messages.at(-1)).toBe("Fia: 1 problem(s); see the Problems panel.");
  }, 30_000);

  test("a restarted language server gets a new session, and the open files are checked again", async () => {
    state = freshState();
    const restart = installTs7();
    const doc = new TextDocument(app, BROKEN);
    state.documents.push(doc);
    server!.change(app, BROKEN);
    await start();
    restart(sdk());
    await until(() => diagnosticsOf(doc)?.length ? true : undefined, "the first check");
    restart(sdk());
    expect(diagnosticsOf(doc)).toBeUndefined(); // cleared while reconnecting
    await until(() => diagnosticsOf(doc)?.length ? true : undefined, "the check after the restart");
    expect(state.log.filter((l) => l.startsWith("info: Connected"))).toHaveLength(2);
  }, 30_000);

  test("on TypeScript 7.0 as the editor's version, it says 7.1 is needed and offers to select another", async () => {
    state = freshState();
    state.answers.push("Select Version");
    const restart = installTs7();
    await start();
    restart(sdk("7.0.2"));
    await until(() => state.executed.length > 0 ? true : undefined, "the select-version command");
    expect(state.messages[0]).toContain("need TypeScript 7.1 or later as the editor's TypeScript version, and 7.0.2 is selected");
    expect(state.messages[0]).toContain("reload the window to finish updating the TypeScript 7 extension");
    expect(state.executed[0]?.command).toBe("typescript.native-preview.selectVersion");
  }, 30_000);

  test("an older TypeScript 7 extension, with no SDK, gets a message to update it", async () => {
    state = freshState();
    const restart = installTs7();
    await start();
    restart(undefined);
    await until(() => state.messages.length > 0 ? true : undefined, "the message");
    expect(state.messages[0]).toContain("need version 1.1 or later of the TypeScript 7 extension");
  }, 30_000);

  test("fia.check.strictErrors reports W109, W110 and W111 by default and suppresses W110/W111 when turned off", async () => {
    const strictSource = `import { ok, err, type Result } from "fia";
export function run(raw: string): Result<unknown, string> {
  ok(1);
  try {
    if (!raw) throw new Error("empty");
    return ok(JSON.parse(raw));
  } catch (e) {
    return err(String(e));
  }
}
`;
    state = freshState();
    const restart = installTs7();
    const doc = new TextDocument(app, strictSource);
    state.documents.push(doc);
    server!.change(app, strictSource);
    await start();
    restart(sdk());

    const initial = await until(() => (diagnosticsOf(doc)?.length ?? 0) === 3 ? diagnosticsOf(doc) : undefined, "W109 + W110 + W111 by default");
    expect(initial.map((d) => d.code?.value).sort()).toEqual(["W109", "W110", "W111"]);

    state.settings.set("fia.check.strictErrors", false);
    state.configuration.fire({ affectsConfiguration: (section) => section === "fia.check" });
    const relaxed = await until(() => (diagnosticsOf(doc)?.length ?? 0) === 1 ? diagnosticsOf(doc) : undefined, "W109 only when strictErrors is false");
    expect(relaxed.map((d) => d.code?.value)).toEqual(["W109"]);
  }, 30_000);

  test("quick fixes, fix all, related places and hovers, on what was checked last", async () => {
    const source = `import { $, Mut, button, form, main, p, svg } from "fia";
const count = $(Mut(0));
export const App = () => main(() => {
  p(count.value);
  form(() => {
    button("Add", () => count.value++);
    button({ onclick: () => count.value-- }, () => { svg({ ariaHidden: true }, () => {}); });
  });
});
`;
    state = freshState();
    const restart = installTs7();
    const doc = new TextDocument(app, source);
    state.documents.push(doc);
    server!.change(app, source);
    await start();
    // Registered once the language server is up: VS Code shows the last registered hover first
    expect(state.hovers).toBeUndefined();
    restart(sdk());
    const diagnostics = await until(() => (diagnosticsOf(doc)?.length ?? 0) > 0 ? diagnosticsOf(doc) : undefined, "the diagnostics");
    expect(diagnostics.map((d) => [d.code?.value, d.severity])).toEqual([["W104", 1], ["W120", 1], ["W120", 1], ["W203", 0]]);
    const submits = diagnostics.find((d) => d.code?.value === "W120")!;
    expect(submits.relatedInformation!.map((r) => [r.message, r.location.range.start.line])).toEqual([["<form> is rendered here", 4]]);

    const offered = (range: Range, only?: CodeActionKind) => state.codeActions!.provideCodeActions(doc, range, { only });
    const [pass, copy, ...others] = offered(new Range(3, 6, 3, 6));
    expect(others).toEqual([]);
    expect([copy!.title, copy!.isPreferred, copy!.edit, copy!.diagnostics]).toEqual(["Copy an example of correct code for W104", undefined, undefined, [diagnostics[0]!]]);
    expect(copy!.command!.command).toBe("fia.copy");
    await state.commands.get("fia.copy")!(copy!.command!.arguments![0]);
    expect(state.clipboard).toBe(exampleFor("W104")!.code);
    expect([pass!.title, pass!.isPreferred, pass!.diagnostics]).toEqual(["Pass the signal itself: count", true, [diagnostics[0]!]]);
    expect(pass!.edit!.files.get(doc.uri.toString())!.map((e) => e.newText)).toEqual(["count"]);
    const named = offered(new Range(6, 6, 6, 6), CodeActionKind.QuickFix);
    expect(named.map((a) => a.title)).toEqual(['Add type: "button"', "Add ariaLabel", "Allow W203 here, with a reason", "Copy an example of correct code for W120", "Copy an example of correct code for W203"]);
    expect(named[1]!.edit!.files.get(doc.uri.toString())![0]!.newText).toEqual(new SnippetString(', ariaLabel: "${1:Say what it does}"'));

    const [all, ...none] = offered(new Range(0, 0, 0, 0), CodeActionKind.SourceFixAll);
    expect(none).toEqual([]);
    expect(all!.edit!.files.get(doc.uri.toString())!.map((e) => e.newText)).toEqual(["count", ', { type: "button" }', ', type: "button"']);

    const hover = await state.hovers!.provideHover(doc, { line: 5, character: 6 });
    expect(hover!.contents.at(-1)!.value).toBe('`<button>` · role `button` · name "Add", from its text  \nTakes focus.');
    expect(hover!.range).toEqual(new Range(5, 4, 5, 10));

    // What to write instead comes first: the line with its fix, then the errors page's example, each with a Copy link
    const [remedy] = hover!.contents;
    expect(hover!.contents).toHaveLength(2);
    expect(remedy!.value).toContain('```ts\nbutton("Add", { type: "button" }, () => count.value++);\n```');
    expect(remedy!.value).toContain("**Example**");
    expect(remedy!.isTrusted).toEqual({ enabledCommands: ["fia.copy"] });
    expect(remedy!.supportThemeIcons).toBe(true);
    const link = /command:fia\.copy\?(\S+) /.exec(remedy!.value)![1]!;
    const [text] = JSON.parse(decodeURIComponent(link)) as [string];
    await state.commands.get("fia.copy")!(text);
    expect(state.clipboard).toBe('button("Add", { type: "button" }, () => count.value++);');
    // Nothing wrong at main(): only what it is
    expect((await state.hovers!.provideHover(doc, { line: 2, character: 27 }))?.contents ?? []).not.toContainEqual(expect.objectContaining({ supportThemeIcons: true }));
    state.settings.set("fia.check.hover", false);
    expect(await state.hovers!.provideHover(doc, { line: 5, character: 6 })).toBeUndefined();

    // Nothing is offered for text that hasn't been checked
    doc.edit(source + "\n");
    expect(offered(new Range(3, 6, 3, 6))).toEqual([]);
  }, 30_000);

  test("in a classList call it suggests the classes the element has by then, as the quote is typed", async () => {
    const source = (last: string): string => `import { main } from "fia";
export const App = () => main({ class: "old-css ninja" }, (el) => {
  el.classList.add("bro");
  el.classList.remove("ninja");
  ${last}
});
`;
    state = freshState();
    const restart = installTs7();
    const doc = new TextDocument(app, source(""));
    state.documents.push(doc);
    server!.change(app, source(""));
    await start();
    expect(state.triggers).toEqual(['"', "'", "`"]);
    const cancelled = { isCancellationRequested: false };
    const suggested = (code: string) => {
      doc.edit(source(code.replace("|", "")));
      return state.completions!.provideCompletionItems(doc, { line: 4, character: 2 + code.indexOf("|") }, cancelled);
    };
    // Not connected yet
    expect(await suggested('el.classList.contains("|");')).toBeUndefined();
    restart(sdk());
    await until(() => state.log.find((l) => l.includes("Connected")), "the connection");

    // The language server gets the text a moment after the editor asks
    const code = 'el.classList.contains("|");';
    const asked = suggested(code);
    await Bun.sleep(30);
    server!.change(app, doc.getText());
    const items = (await asked)!;
    expect(items.map((i) => [i.label, i.detail])).toEqual([["bro", "on the element"], ["old-css", "on the element"]]);
    expect(items[0]!.range).toEqual(new Range(4, 25, 4, 25));

    const now = async (line: string): Promise<string[] | undefined> => {
      const wanted = suggested(line);
      server!.change(app, doc.getText());
      return (await wanted)?.map((i) => i.label);
    };
    expect(await now('el.classList.add("|");')).toEqual(["ninja"]);
    expect(await now('el.classList.remove("old-|");')).toEqual(["bro", "old-css"]);
    expect(await now('el.classList.replace(\'bro\', "|");')).toEqual(["ninja"]);
    // Anywhere else it doesn't even ask
    expect(await now('el.setAttribute("|", "");')).toBeUndefined();
    cancelled.isCancellationRequested = true;
    expect(await now('el.classList.add("|");')).toBeUndefined();
    cancelled.isCancellationRequested = false;
    state.settings.set("fia.check.enable", false);
    expect(await now('el.classList.add("|");')).toBeUndefined();
  }, 30_000);

  test("without the TypeScript 7 extension, it offers to install it and does nothing else", async () => {
    state = freshState();
    state.answers.push("Install");
    await start();
    expect(state.messages[0]).toContain("isn't installed");
    expect(state.executed).toEqual([{ command: "workbench.extensions.installExtension", args: ["TypeScriptTeam.native-preview"] }]);
  }, 30_000);
});
