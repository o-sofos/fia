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
