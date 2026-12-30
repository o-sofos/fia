/**
 * The script of run.html, the frame an edited example runs in (page.ts). The
 * frame is sandboxed into an origin of its own, so the code can't reach the
 * site around it; they talk through lib/run-messages.ts.
 */

import { query } from "fia";
import { isToFrame, type FromFrame, type Problem } from "../lib/run-messages";
import { problemOf, runCode } from "./run-code";

// "*": a sandboxed frame isn't told the page's origin, and nothing here is secret
const send = (message: FromFrame): void => parent.postMessage(message, "*");
const report = (problem: Problem | null): void => send({ kind: "ran", problem });

// What fails later: in a handler, an effect, a timer or a promise
window.addEventListener("error", (e) => report(problemOf(e.error ?? e.message)));
window.addEventListener("unhandledrejection", (e) => report(problemOf(e.reason)));

window.addEventListener("message", (e: MessageEvent<unknown>) => {
  if (e.source !== parent || !isToFrame(e.data)) return;
  document.documentElement.dataset["theme"] = e.data.theme;
  const target = query("div#app");
  if (e.data.kind === "run" && target.ok) report(runCode(e.data.code, e.data.cls, target.value));
});

send({ kind: "ready" });
