/**
 * Runs an example someone edited: sucrase takes the types out, and the code
 * runs with Fia's exports in scope, inside a div() as the demos' own code does.
 */

import * as fia from "fia";
import { transform } from "sucrase";
import type { Problem } from "../lib/run-messages";

/** The name the code has in stack traces, which is how an error's line is found */
const FILE = "example.ts";

const lineIn = (stack: string | undefined): number | null => {
  const line = new RegExp(`${FILE}:(\\d+)`).exec(stack ?? "")?.[1];
  return line === undefined ? null : Number(line);
};

/** `code` as a function of Fia's exports and `require`. A block of its own lets it declare a `label` or an `a`. */
const compile = (code: string) => new Function(...Object.keys(fia), "require", "exports", `{${code}\n}\n//# sourceURL=${FILE}`);

/** Lines the browser puts before a function's code: they count in its stack traces */
const HEADER = ((): number => {
  const probe = fia.tryCatch(() => compile("null.x")());
  return probe.ok || !(probe.error instanceof Error) ? 0 : (lineIn(probe.error.stack) ?? 1) - 1;
})();

/** sucrase says where a syntax error is in `loc`, and again at the end of the message */
const locOf = (error: Error): number | null => {
  const loc: unknown = "loc" in error ? error.loc : null;
  return typeof loc === "object" && loc !== null && "line" in loc && typeof loc.line === "number" ? loc.line : null;
};

export function problemOf(error: unknown): Problem {
  if (!(error instanceof Error)) return { message: String(error), line: null };
  const at = locOf(error);
  if (at !== null) return { message: error.message.replace(/ \(\d+:\d+\)$/, ""), line: at };
  const line = lineIn(error.stack);
  return { message: String(error).replace(/^Error: /, ""), line: line === null ? null : line - HEADER };
}

/** Samples from the docs start with an import. sucrase makes it a require(), on the line it was on */
const IMPORT = /\brequire\('([^']+)'\);/;
const isFia = (name: string): boolean => name === "fia" || name === "@fia/core";

function otherImport(compiled: string): Problem | null {
  for (const [i, line] of compiled.split("\n").entries()) {
    const name = IMPORT.exec(line)?.[1];
    if (name !== undefined && !isFia(name)) return { message: `Only "fia" can be imported here, not "${name}".`, line: i + 1 };
  }
  return null;
}

/** Render `source` into `target`, in a div() of class `cls`. Returns what went wrong, or null. */
export function runCode(source: string, cls: string, target: HTMLElement): Problem | null {
  const compiled = fia.tryCatch(() => transform(source, { transforms: ["typescript", "imports"], disableESTransforms: true }).code, problemOf);
  if (!compiled.ok) return compiled.error;
  const other = otherImport(compiled.value);
  if (other) return other;
  const ran = fia.tryCatch(() => {
    const example = compile(compiled.value);
    fia.mount(
      () =>
        fia.div({ class: cls }, () => {
          example(...Object.values(fia), () => fia, {});
        }),
      target,
    );
  }, problemOf);
  return ran.ok ? null : ran.error;
}
