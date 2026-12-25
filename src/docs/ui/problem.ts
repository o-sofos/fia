import { button, code, div, onCleanup, p, pre, span, strong } from "fia";
import { visibleCode } from "../lib/markdown";
import { CodeLines, highlight } from "./code";
import type { Mistake } from "./mistakes";

const EDGE = 16;
/** Long enough to move the pointer from the line into the popup */
const LINGER = 200;

let count = 0;

/**
 * A mistake's code, with the line that is wrong underlined. The problem and
 * the fix open over that line: on hover, on focus or with a tap. Escape, or a
 * press elsewhere, closes them (popover="auto").
 */
export function ProblemCode(mistake: Mistake) {
  const id = `problem-${++count}`;
  const lines = mistake.source.split("\n");
  // The markers check:docs needs are hidden, the line they mark is the wrong one
  const wrong = lines.findIndex((line) => line.includes("❌"));
  const marked = wrong >= 0 ? wrong : lines.findIndex((line) => line.includes("@ts-expect-error")) + 1;
  const bad = (lines[marked] ?? "").replace(/\s*\/\/ ❌.*$/, "");
  const shown = visibleCode(lines.with(marked, bad).join("\n")).split("\n");

  return div(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stay = (): void => clearTimeout(timer);
    const show = (): void => {
      stay();
      if (!popup.matches(":popover-open")) popup.showPopover();
      const at = line.getBoundingClientRect();
      const { offsetWidth: width, offsetHeight: height } = popup;
      // Below the line, or above it when only that side has the room
      const above = at.bottom + height + EDGE > innerHeight && at.top > height + EDGE;
      popup.style.top = `${scrollY + (above ? at.top - height - 4 : at.bottom + 4)}px`;
      popup.style.left = `${scrollX + Math.max(EDGE, Math.min(at.left, document.documentElement.clientWidth - width - EDGE))}px`;
    };
    const hide = (): void => {
      stay();
      if (popup.matches(":popover-open")) popup.hidePopover();
    };
    const leave = (): void => {
      stay();
      timer = setTimeout(() => {
        if (document.activeElement !== line) hide();
      }, LINGER);
    };
    onCleanup(stay);

    let line!: HTMLButtonElement;
    pre({ class: "code-lines" }, () => {
      code(() => {
        for (const text of shown) {
          span({ class: "line" }, (row) => {
            if (text !== bad) {
              highlight(row, `${text}\n`, "ts");
              return;
            }
            const start = text.trimStart();
            row.append(text.slice(0, text.length - start.length));
            line = button(
              {
                type: "button",
                class: "wrong",
                ariaLabel: `${start} (has a problem)`,
                ariaDescribedBy: id,
                onmouseenter: show,
                onmouseleave: leave,
                onfocus: show,
                onblur: hide,
                onclick: show,
              },
              (el) => highlight(el, start, "ts"),
            );
            row.append("\n");
          });
        }
      });
    });

    const popup = div({ id, class: "problem", popover: "auto", onmouseenter: stay, onmouseleave: leave }, () => {
      p(() => {
        strong(mistake.error);
        span({ class: "by", textContent: ` ${mistake.by}` });
      });
      p({ class: "fix", textContent: `Fix: ${mistake.fix}` });
      CodeLines(visibleCode(mistake.fixed));
    });
  });
}
