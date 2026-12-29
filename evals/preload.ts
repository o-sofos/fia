/**
 * Preloaded into a run of the hidden checks: writes the code of every mistake
 * Fia sees while they run to the file named by FIA_RAISED, one per line. That
 * is every `fia/dev` warning, and what the accessibility audit finds in the
 * page before and after each event the checks fire.
 */
import { appendFileSync } from "node:fs";
import { audit } from "@fia/core/a11y";
import { enableDiagnostics } from "@fia/core/dev";

const file = process.env["FIA_RAISED"];
if (file === undefined) throw new Error("FIA_RAISED isn't set");
const raise = (code: string): void => appendFileSync(file, `${code}\n`);

enableDiagnostics({ a11y: false, onWarning: ({ code }) => raise(code) });

let auditing = false;
const look = (): void => {
  if (auditing || document.body.childElementCount === 0) return;
  auditing = true;
  // The checks mount the app alone, without the page around it, so only the app is audited
  for (const { code } of audit(document.body)) raise(code);
  auditing = false;
};
const dispatch = EventTarget.prototype.dispatchEvent;
EventTarget.prototype.dispatchEvent = function (this: EventTarget, event: Event): boolean {
  look();
  const allowed = dispatch.call(this, event);
  look();
  return allowed;
};
