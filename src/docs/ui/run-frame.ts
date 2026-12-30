import { $e, iframe, onCleanup } from "fia";
import { isFromFrame, type Problem, type ToFrame } from "../lib/run-messages";
import { theme } from "./theme";

/** For the script to load, then for the code to give the page a sign of life */
const LOAD_MS = 20_000;
const RUN_MS = 3_000;
/** An open dialog holds the code up as a loop that never ends does, and looks the same from here */
const DIALOG = /\b(?:alert|confirm|prompt)\s*\(/;

/**
 * Runs `code` in a frame. Its sandbox gives it an origin of its own, so what
 * a visitor writes or pastes can't reach this page or its storage.
 */
export function RunFrame(props: { readonly title: string; readonly code: string; readonly cls: string; readonly onresult: (problem: Problem | null) => void }) {
  const frame = iframe({
    class: "ide-frame",
    title: props.title,
    // Never allow-same-origin: it would undo the rest
    sandbox: "allow-scripts allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox",
    src: `run.html#${theme.peek()}`,
  });
  // "*": a sandboxed frame has no origin to name
  const post = (message: ToFrame) => frame.contentWindow?.postMessage(message, "*");

  const giveUp = (message: string) => () => {
    frame.remove(); // also ends a loop that never does
    props.onresult({ message, line: null });
  };
  let timer = setTimeout(giveUp("The preview didn't load. Check your connection and press Run again."), LOAD_MS);

  const hear = (e: MessageEvent<unknown>) => {
    if (e.source !== frame.contentWindow || !isFromFrame(e.data)) return;
    clearTimeout(timer);
    if (e.data.kind === "ran") {
      props.onresult(e.data.problem);
      return;
    }
    post({ kind: "run", code: props.code, cls: props.cls, theme: theme.peek() });
    if (!DIALOG.test(props.code)) timer = setTimeout(giveUp(`Stopped: the code was still busy after ${RUN_MS / 1000} seconds. Does a loop never end?`), RUN_MS);
  };
  addEventListener("message", hear);
  onCleanup(() => {
    clearTimeout(timer);
    removeEventListener("message", hear);
  });

  $e(() => {
    post({ kind: "theme", theme: theme.value });
  });
  return frame;
}
