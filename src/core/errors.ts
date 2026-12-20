/**
 * Error and warning messages with codes. Every message Fia throws or logs
 * starts with `[Fia E###]` (errors) or `[Fia W###]` (warnings), says what went
 * wrong and how to fix it, and links to the code's entry on the errors page
 * (src/docs/content/errors.md). `bun run check:docs` checks that every code
 * used here is documented there.
 */

const ERRORS_PAGE = "https://o-sofos.github.io/fia/#/errors#";

/**
 * Formats a coded message: `[Fia E001] <what and how to fix>. See <link>`.
 * @internal
 */
export function fiaMessage(code: string, message: string): string {
  return `[Fia ${code}] ${message} See ${ERRORS_PAGE}${code.toLowerCase()}`;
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
