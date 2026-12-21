/**
 * Dev-mode diagnostics: warnings for mistakes that type-check but misbehave
 * at runtime. Import this entry only in development builds; production code
 * carries none of it (the library keeps a single unset hook).
 *
 * @module
 */

import { fiaMessage, setDiagnoseHook } from "../errors";
import { audit, type AuditOptions } from "../a11y/audit";

/** A diagnostic Fia reported. */
export interface Diagnostic {
  /** The warning code, e.g. `"W101"`; see the errors page. */
  code: string;
  /** The full message: code, what went wrong, how to fix it, and a docs link. */
  message: string;
  /**
   * The value the warning is about: the signal read or written, the effect
   * function, the element at fault (accessibility warnings, W2xx), or `undefined`.
   */
  subject: unknown;
  /** Where it happened, captured when the warning fired. */
  stack: string;
}

/** Options for {@link enableDiagnostics}. */
export interface DiagnosticsOptions {
  /**
   * Warn when a writable signal is read once inside a render scope where a binding was
   * probably meant (W104). Default `true`.
   */
  untrackedReads?: boolean;
  /**
   * Audit the page for accessibility problems (W201–W233) after each render
   * and DOM change, against WCAG 2.2 AA. Default `true`. Pass audit options
   * to change the level or skip rules: `{ a11y: { level: "AAA" } }`, or
   * `false` to turn it off.
   */
  a11y?: boolean | AuditOptions;
  /**
   * Receives each diagnostic instead of the default `console.warn`. A given
   * code at a given call site is reported once.
   */
  onWarning?: (diagnostic: Diagnostic) => void;
}

const MESSAGES: Record<string, string> = {
  W101:
    "An effect was created outside any owner, so nothing will ever dispose it. Create it inside a component (under mount() or render()), or wrap long-lived effects in root() and keep its dispose.",
  W102:
    "A signal or store was written while a computed ran. Computeds must be pure: derive the value instead, or write from an effect or an event handler.",
  W103:
    "An element was created with no parent context, so it was appended to document.body. Create it inside a parent element's children callback, or inside a component passed to mount().",
  W104:
    "A writable signal was read once while rendering, so the DOM won't follow later changes. Pass the signal itself (p(count)), read it in a function (Show(() => count.value > 0, ...)) or $e(), or wrap a deliberate one-time read in untrack().",
  W106:
    "An effect wrote a signal or store key it read in the same run, so it re-runs itself. Derive the value with $(() => ...) instead, or read it with untrack()/peek() if the effect shouldn't depend on it.",
  W107:
    "Show, Each or Match got a condition or list that reads no signals, so it can never change. Use a plain if or for loop for static structure; pass a signal or a function that reads one if it should update.",
  W108:
    "Hydration found server HTML that doesn't match what the client renders, so the rest of this element or block was rendered fresh. Render the same component with the same data on the server and in the browser; read browser-only values (localStorage, the window size, the time) in onMount, after hydration.",
  W105:
    "A children callback was passed after text to button/summary/option/optgroup. This shape is deprecated (after text, a function is the click handler) and is removed before 1.0. Pass the text in props: button({ textContent: \"Save\" }, (el, onMount) => { ... }).",
};

/**
 * Turn on dev-mode warnings (`[Fia W1xx]`) for common mistakes:
 *
 * - **W101**: an effect created outside any owner, which leaks.
 * - **W102**: a write inside a computed.
 * - **W103**: an element created with no parent context (it lands in `document.body`).
 * - **W104**: a writable signal read once while rendering where a reactive binding was meant.
 * - **W105**: a deprecated call shape (children after text on `button` and the other interactive elements).
 * - **W106**: an effect that writes a signal it read in the same run (it re-runs itself).
 * - **W107**: `Show`, `Each` or `Match` over something that reads no signals (static structure).
 * - **W108**: `hydrate` (or a prerendered `body()`) found server HTML the client renders differently;
 *   the diagnostic's `subject` is the node where they part.
 * - **W201–W233**: accessibility problems in the rendered page, checked against
 *   WCAG 2.2 AA after every DOM change (see `audit` in `fia/a11y`). Each is
 *   reported once per element, with the element as the diagnostic's `subject`.
 *
 * Each code is reported once per call site. Returns a function that turns
 * the warnings off again.
 *
 * Load it only in development, so production bundles leave it out:
 *
 * @example
 * ```ts
 * if (import.meta.env?.DEV) {
 *   const { enableDiagnostics } = await import("@fia/core/dev");
 *   enableDiagnostics();
 * }
 * ```
 *
 * @param options - Which checks to run and where warnings go
 * @returns A function that disables diagnostics
 */
export function enableDiagnostics(options: DiagnosticsOptions = {}): () => void {
  const report =
    options.onWarning ??
    ((d: Diagnostic) => {
      // An element logs as a live node the console can reveal in the page
      if (d.code.startsWith("W2")) console.warn(d.message, d.subject);
      else if (d.code === "W108") console.warn(d.message, d.subject, `\n${d.stack}`);
      else console.warn(`${d.message}\n${d.stack}`);
    });
  const reads = options.untrackedReads ?? true;
  const seen = new Set<string>();
  let reporting = false;

  const hook = (code: string, subject?: unknown): void => {
    if (reporting || (code === "W104" && !reads)) return;
    // Drop the frames of this hook and the library function that fired it
    const stack = (new Error().stack ?? "").split("\n").slice(3).join("\n");
    const key = code + stack;
    if (seen.has(key)) return;
    seen.add(key);
    // A handler that reads signals must not report itself
    reporting = true;
    try {
      report({ code, message: fiaMessage(code, MESSAGES[code] ?? ""), subject, stack });
    } finally {
      reporting = false;
    }
  };

  const prev = setDiagnoseHook(hook);
  const stopAudit = options.a11y === false ? undefined : watchAccessibility(options.a11y === true ? {} : (options.a11y ?? {}), report);
  return () => {
    setDiagnoseHook(prev);
    stopAudit?.();
  };
}

/**
 * Audit the document once the DOM settles after each change, reporting every
 * violation once per element and code. Returns a function that stops it.
 */
function watchAccessibility(options: AuditOptions, report: (d: Diagnostic) => void): (() => void) | undefined {
  if (typeof document === "undefined" || typeof MutationObserver === "undefined") return undefined;
  const reported = new WeakMap<Element, Set<string>>();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const run = (): void => {
    timer = undefined;
    for (const v of audit(document, options)) {
      let codes = reported.get(v.element);
      if (!codes) reported.set(v.element, (codes = new Set()));
      if (codes.has(v.code)) continue;
      codes.add(v.code);
      report({ code: v.code, message: v.message, subject: v.element, stack: "" });
    }
  };
  // Coalesce bursts of mutations (a render, a list update) into one audit
  const schedule = (): void => {
    if (timer === undefined) timer = setTimeout(run, 100);
  };

  const observer = new MutationObserver(schedule);
  observer.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
  schedule();
  return () => {
    observer.disconnect();
    if (timer !== undefined) clearTimeout(timer);
  };
}
