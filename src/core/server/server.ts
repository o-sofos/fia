/**
 * Server rendering: render a component to an HTML string, in Bun, Node or
 * Deno, with a DOM implementation you provide (happy-dom, linkedom, ...).
 * Fia itself stays dependency-free.
 *
 * @module
 */

import { popExecutionContext, pushExecutionContext, setServerRendering } from "../context/context";
import { fiaError, type FiaError } from "../errors";
import { root } from "../reactivity/reactivity";
import { resourcesInFlight } from "../reactivity/resource";
import { err, ok, type Result } from "../result/result";

/**
 * The part of a DOM `window` server rendering uses: its `document`, which
 * becomes the global `document` while rendering. Typed loosely so windows
 * from happy-dom, linkedom or jsdom fit without casts.
 */
export interface ServerWindow {
  readonly document: object;
}

/** Options for {@link renderToString} and {@link renderToStringAsync}. */
export interface RenderToStringOptions {
  /**
   * A DOM window to build the elements in, e.g. `new Window()` from
   * happy-dom or `parseHTML("")` from linkedom. Omit it where a global
   * `document` already exists (a browser, or tests with a DOM).
   */
  window?: ServerWindow;
}

/** Options for {@link renderToStringAsync}. */
export interface RenderToStringAsyncOptions extends RenderToStringOptions {
  /** Give up waiting for resources after this many milliseconds and render what's there. Default 10000. */
  timeout?: number;
}

/** `globalThis` seen as a holder of the `document` that element functions use. */
type DocumentHolder = { document?: Document };

const NO_DOM = "renderToString() has no DOM to build elements in. Pass { window } from a DOM implementation such as happy-dom or linkedom.";

/**
 * Run `fn` with `window.document` as the global `document` (Fia's element
 * functions create nodes through it), then put the previous one back.
 */
function withDocument<T>(window: ServerWindow | undefined, fn: (doc: Document) => T): Result<T, FiaError<"E104">> {
  const g = globalThis as DocumentHolder;
  const had = Object.getOwnPropertyDescriptor(globalThis, "document");
  if (window !== undefined) {
    Object.defineProperty(globalThis, "document", { value: window.document, configurable: true, writable: true });
  }
  try {
    const doc = g.document;
    if (doc === undefined) return err(fiaError("E104", NO_DOM));
    return ok(fn(doc));
  } finally {
    if (window !== undefined) {
      if (had) Object.defineProperty(globalThis, "document", had);
      else delete g.document;
    }
  }
}

/**
 * Begin a render: a detached container as the parent context, under a root
 * scope, with event handlers and `onMount` switched off.
 */
function begin(doc: Document, component: () => unknown): { container: HTMLElement; dispose: () => void } {
  const container = doc.createElement("div");
  setServerRendering(true);
  pushExecutionContext(container);
  try {
    return root((dispose) => {
      component();
      return { container, dispose };
    });
  } finally {
    popExecutionContext();
    setServerRendering(false);
  }
}

/**
 * Render a component to HTML. Everything runs once, synchronously: effects
 * and bindings produce their current values, then the whole tree is
 * disposed. No event handlers are registered and `onMount` callbacks don't
 * run. A `resource` still loading renders its loading state; use
 * {@link renderToStringAsync} to wait for data.
 *
 * Control-flow blocks leave comment markers (`<!--Show-->`) in the output.
 * Elements are created through the global `document` while it runs, so
 * create one `window` at startup and use it for every render.
 *
 * Passing `{ window }` returns the HTML `string` directly. Omitting it
 * returns a {@link Result} (`E104` when there is no global `document`).
 *
 * @example
 * ```ts
 * import { Window } from "happy-dom";
 * import { renderToString } from "@fia/core/server";
 *
 * function respond(App: () => void): Response {
 *   const html = renderToString(() => App(), { window: new Window() });
 *   return new Response(`<!doctype html><main id="app">${html}</main>`, {
 *     headers: { "content-type": "text/html" },
 *   });
 * }
 * ```
 *
 * @example
 * ```ts
 * import { renderToString } from "@fia/core/server";
 *
 * // No window: renders through the global document and returns a Result
 * const rendered = renderToString(() => p("Hello from the server"));
 * if (rendered.ok) console.log(rendered.value);
 * else console.error(rendered.error.message);
 * ```
 *
 * @param component - Renders the UI, as you'd pass it to `mount`
 * @param options - The DOM window to render with, if there's no global `document`
 * @returns The rendered HTML (when `{ window }` is passed) or a Result of it
 */
export function renderToString(
  component: () => unknown,
  options: RenderToStringOptions & { readonly window: ServerWindow },
): string;
export function renderToString(
  component: () => unknown,
  options?: RenderToStringOptions,
): Result<string, FiaError<"E104">>;
export function renderToString(
  component: () => unknown,
  options: RenderToStringOptions = {},
): string | Result<string, FiaError<"E104">> {
  const rendered = withDocument(options.window, (doc) => {
    const { container, dispose } = begin(doc, component);
    try {
      return container.innerHTML;
    } finally {
      dispose();
    }
  });
  if (options.window !== undefined && rendered.ok) return rendered.value;
  return rendered;
}

/**
 * Render a component to HTML once its data has loaded: like
 * {@link renderToString}, but waits until every `resource` request started
 * while rendering (including ones started as the data arrives) has settled,
 * so async data renders in its `ready` or `error` state.
 *
 * Passing `{ window }` returns `Promise<string>`. Omitting it returns
 * `Promise<Result<string, FiaError<"E104">>>`.
 *
 * @example
 * ```ts
 * import { Window } from "happy-dom";
 * import { renderToStringAsync } from "@fia/core/server";
 * import { div, p, resource, Match, $ } from "@fia/core";
 *
 * const UserPage = () => div(() => {
 *   const user = resource(async () => "Ada");
 *   Match(user, "status", {
 *     loading: () => p("Loading…"),
 *     ready: (u) => p($(() => `Hello, ${u.value.data}`)),
 *     error: () => p("Could not load"),
 *   });
 * });
 *
 * const html = await renderToStringAsync(UserPage, { window: new Window(), timeout: 5000 });
 * ```
 *
 * @example
 * ```ts
 * import { renderToStringAsync } from "@fia/core/server";
 * import { p } from "@fia/core";
 *
 * // No window: returns a Promise of a Result
 * const page = await renderToStringAsync(() => p("Hello"));
 * if (page.ok) console.log(page.value);
 * else console.error(page.error.message);
 * ```
 *
 * @param component - Renders the UI, as you'd pass it to `mount`
 * @param options - The DOM window, and how long to wait for data
 * @returns The rendered HTML (when `{ window }` is passed) or a Result of it
 */
export function renderToStringAsync(
  component: () => unknown,
  options: RenderToStringAsyncOptions & { readonly window: ServerWindow },
): Promise<string>;
export function renderToStringAsync(
  component: () => unknown,
  options?: RenderToStringAsyncOptions,
): Promise<Result<string, FiaError<"E104">>>;
export async function renderToStringAsync(
  component: () => unknown,
  options: RenderToStringAsyncOptions = {},
): Promise<string | Result<string, FiaError<"E104">>> {
  const timeout = options.timeout ?? 10_000;
  // The document stays installed, and handlers off, while data loads:
  // branches rendered as results arrive are built the same way
  const g = globalThis as DocumentHolder;
  const had = Object.getOwnPropertyDescriptor(globalThis, "document");
  const window = options.window;
  if (window !== undefined) {
    Object.defineProperty(globalThis, "document", { value: window.document, configurable: true, writable: true });
  }
  setServerRendering(true);
  let rendered: { container: HTMLElement; dispose: () => void } | undefined;
  try {
    const started = withDocument(undefined, (doc) => begin(doc, component));
    if (!started.ok) return started;
    rendered = started.value;
    const deadline = Date.now() + timeout;
    while (resourcesInFlight() > 0 && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    const html = rendered.container.innerHTML;
    return window !== undefined ? html : ok(html);
  } finally {
    rendered?.dispose();
    setServerRendering(false);
    if (window !== undefined) {
      if (had) Object.defineProperty(globalThis, "document", had);
      else delete g.document;
    }
  }
}
