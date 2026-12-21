/**
 * Error and warning messages with codes. Every message Fia throws or logs
 * starts with `[Fia E###]` (errors) or `[Fia W###]` (warnings), says what went
 * wrong and how to fix it, and links to the code's entry on the errors page
 * (src/docs/content/errors.md). `bun run check:docs` checks that every code
 * used here is documented there.
 */

const ERRORS_PAGE = "https://o-sofos.github.io/fia/#/errors#";

/**
 * Structured error returned inside a `Result` by Fia's own fallible APIs
 * (`mount`/`hydrate`/`Portal` with a selector, `renderToString` without a
 * window, `fia/build`'s `dev`/`build`).
 */
export interface FiaError<C extends string = string> {
  /** Fia's error code, e.g. `"E101"`. */
  readonly code: C;
  /** The formatted diagnostic message starting with `[Fia E###]` and linking to the errors page. */
  readonly message: string;
  /** Underlying error when Fia wrapped an external failure (such as `E106`). */
  readonly cause?: unknown;
}

/**
 * Formats a coded message: `[Fia E001] <what and how to fix>. See <link>`.
 * @internal
 */
export function fiaMessage(code: string, message: string): string {
  return `[Fia ${code}] ${message} See ${ERRORS_PAGE}${code.toLowerCase()}`;
}

/**
 * Build a {@link FiaError} with a formatted `[Fia E###]` message.
 * @internal
 */
export function fiaError<C extends string>(code: C, message: string, cause?: unknown): FiaError<C> {
  return cause !== undefined
    ? { code, message: fiaMessage(code, message), cause }
    : { code, message: fiaMessage(code, message) };
}

/**
 * Receives a diagnostic code and the value it's about (a signal, an effect
 * function, or nothing). Set by `enableDiagnostics()` from `fia/dev`.
 * @internal
 */
export type DiagnoseHook = (code: string, subject?: unknown) => void;

/**
 * The dev-mode diagnostics hook: unset unless `enableDiagnostics()` ran, so
 * production code pays one `undefined` check at each hook point and carries
 * none of the warning text.
 * @internal
 */
export let diagnoseHook: DiagnoseHook | undefined = undefined;

/**
 * Install (or clear, with `undefined`) the diagnostics hook. Returns the
 * previous one.
 * @internal
 */
export function setDiagnoseHook(hook: DiagnoseHook | undefined): DiagnoseHook | undefined {
  const prev = diagnoseHook;
  diagnoseHook = hook;
  return prev;
}
