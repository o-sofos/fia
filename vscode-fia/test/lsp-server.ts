/**
 * A minimal LSP client for tests: starts TypeScript 7's language server
 * (`tsc --lsp --stdio`) the way the VS Code extension does, opens and edits
 * documents, and asks for an API session, so the extension's session code
 * runs against a real language server with unsaved buffers, without VS Code.
 */
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { pathToFileURL } from "node:url";

export type Json = null | boolean | number | string | readonly Json[] | { readonly [key: string]: Json };
interface Message { readonly id?: number | string; readonly method?: string; readonly result?: Json; readonly error?: Json; readonly params?: Json }

/** A running language server. */
export interface LanguageServer {
  /** Open a document with text that may differ from the file on disk. */
  open(file: string, text: string): void;
  /** Replace a document's whole text, as an editor does on a keystroke. */
  change(file: string, text: string): void;
  /** Send any request, as the editor does after a change (diagnostics, semantic tokens, hovers). */
  request(method: string, params: Json): Promise<Json>;
  /** `custom/initializeAPISession`: the pipe to pass to `API.fromLSPConnection`. */
  initializeAPISession(): Promise<string>;
  /** Shut the server down. */
  stop(): Promise<void>;
}

/** Start the language server of the TypeScript package whose `bin/tsc` is given, for a workspace folder. */
export async function startLanguageServer(tsc: string, root: string): Promise<LanguageServer> {
  const child: ChildProcessWithoutNullStreams = spawn(tsc, ["--lsp", "--stdio"], { cwd: root, stdio: "pipe" });
  const pending = new Map<number, { resolve: (value: Json) => void; reject: (error: Error) => void }>();
  const versions = new Map<string, number>();
  let nextId = 1;
  let buffer = Buffer.alloc(0);

  const send = (message: Record<string, Json>): void => {
    const body = Buffer.from(JSON.stringify({ jsonrpc: "2.0", ...message }), "utf8");
    child.stdin.write(`Content-Length: ${body.length}\r\n\r\n`);
    child.stdin.write(body);
  };
  const request = (method: string, params: Json): Promise<Json> => {
    const id = nextId++;
    send({ id, method, params });
    return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
  };
  const notify = (method: string, params: Json): void => send({ method, params });

  const handle = (message: Message): void => {
    if (message.method !== undefined && message.id !== undefined) {
      // A request from the server (configuration, registrations, progress): answer it
      const result: Json = message.method === "workspace/configuration" ? configurationResult(message.params) : null;
      send({ id: message.id, result });
      return;
    }
    if (typeof message.id === "number") {
      const waiter = pending.get(message.id);
      pending.delete(message.id);
      if (message.error !== undefined) waiter?.reject(new Error(JSON.stringify(message.error)));
      else waiter?.resolve(message.result ?? null);
    }
  };
  child.stdout.on("data", (chunk: Buffer) => {
    buffer = Buffer.concat([buffer, chunk]);
    for (;;) {
      const headerEnd = buffer.indexOf("\r\n\r\n");
      if (headerEnd < 0) return;
      const length = Number(/Content-Length: (\d+)/i.exec(buffer.subarray(0, headerEnd).toString())?.[1] ?? NaN);
      if (Number.isNaN(length) || buffer.length < headerEnd + 4 + length) return;
      const body = buffer.subarray(headerEnd + 4, headerEnd + 4 + length).toString("utf8");
      buffer = buffer.subarray(headerEnd + 4 + length);
      handle(JSON.parse(body) as Message);
    }
  });
  child.stderr.on("data", () => {});

  const rootUri = pathToFileURL(root).href;
  await request("initialize", {
    // Not this process's id: a server that can't see it (another PID namespace, as
    // in a container) takes it for dead and exits. `stop()` ends it.
    processId: null,
    rootUri,
    workspaceFolders: [{ uri: rootUri, name: "test" }],
    capabilities: { workspace: { configuration: true, workspaceFolders: true } },
  });
  notify("initialized", {});

  return {
    open(file, text) {
      versions.set(file, 1);
      notify("textDocument/didOpen", { textDocument: { uri: pathToFileURL(file).href, languageId: "typescript", version: 1, text } });
    },
    change(file, text) {
      const version = (versions.get(file) ?? 1) + 1;
      versions.set(file, version);
      notify("textDocument/didChange", { textDocument: { uri: pathToFileURL(file).href, version }, contentChanges: [{ text }] });
    },
    request,
    async initializeAPISession() {
      const result = await request("custom/initializeAPISession", {});
      const pipe = isRecord(result) ? result["pipe"] : undefined;
      if (typeof pipe !== "string") throw new Error(`custom/initializeAPISession returned no pipe: ${JSON.stringify(result)}`);
      return pipe;
    },
    async stop() {
      await request("shutdown", null).catch(() => null);
      notify("exit", null);
      child.kill();
    },
  };
}

function isRecord(value: Json | undefined): value is { readonly [key: string]: Json } {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** One `null` per requested configuration item: the server's defaults. */
function configurationResult(params: Json | undefined): Json {
  const items = isRecord(params) ? params["items"] : undefined;
  return Array.isArray(items) ? items.map(() => null) : [];
}
