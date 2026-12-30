/**
 * What the page and the sandboxed frame an edited example runs in
 * (src/docs/run) say to each other. The frame holds code a visitor wrote, so
 * both sides check what they receive.
 */

/** What went wrong, and the line of the example it is on when that is known */
export interface Problem {
  readonly message: string;
  readonly line: number | null;
}

type Theme = "light" | "dark";

/** From the page: run this, in a div() of this class; or follow the theme */
export type ToFrame =
  | { readonly kind: "run"; readonly code: string; readonly cls: string; readonly theme: Theme }
  | { readonly kind: "theme"; readonly theme: Theme };

/** From the frame: it has loaded; or the code ran, or failed (which it still can later, on a click) */
export type FromFrame = { readonly kind: "ready" } | { readonly kind: "ran"; readonly problem: Problem | null };

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

const isTheme = (value: unknown): value is Theme => value === "light" || value === "dark";

const isProblem = (value: unknown): value is Problem =>
  isRecord(value) && typeof value["message"] === "string" && (value["line"] === null || typeof value["line"] === "number");

export const isToFrame = (value: unknown): value is ToFrame =>
  isRecord(value) &&
  isTheme(value["theme"]) &&
  (value["kind"] === "theme" || (value["kind"] === "run" && typeof value["code"] === "string" && typeof value["cls"] === "string"));

export const isFromFrame = (value: unknown): value is FromFrame =>
  isRecord(value) && (value["kind"] === "ready" || (value["kind"] === "ran" && (value["problem"] === null || isProblem(value["problem"]))));
