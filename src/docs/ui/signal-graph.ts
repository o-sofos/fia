/**
 * The landing page's picture: Fia's logo, an F drawn as a signal graph, with
 * the score demo (demos/score.ts) running on its three nodes. The light on the
 * bars and the write log both come from a MutationObserver on the demo, so
 * they show what the browser saw change, not what we say changes.
 */

import { $, $e, div, onCleanup, p, code, span, svg, svgCircle, svgDefs, svgLinearGradient, svgPath, svgStop } from "fia";
import score from "../demos/score";

/** The demo's text nodes, in the order it creates them */
export const NODES = ["points", "toGo", "level"] as const;
export type NodeName = (typeof NODES)[number];

/** One press: which text nodes the browser saw change */
export type Press = NodeName[];

export interface WriteLog {
  readonly presses: readonly Press[];
  /** Elements added or removed since the demo rendered */
  readonly elements: number;
}

const F = {
  toGo: "M78 200V128H146",
  level: "M78 200V56H190",
} as const;

const NOTES: readonly { node: NodeName; text: string; source: string }[] = [
  { node: "level", text: "Written every fifth press", source: "Math.floor(points.value / 5)" },
  { node: "toGo", text: "Written on every press", source: "5 - (points.value % 5)" },
  { node: "points", text: "The signal. Press it.", source: "$(Mut(0))" },
];

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Records what each press changes under `root` until the owner is disposed */
function observe(root: HTMLElement, record: (press: Press, moved: number) => void) {
  const parts = [...root.children];
  const observer = new MutationObserver((records) => {
    const written = new Set<NodeName>();
    let moved = 0;
    for (const { type, target, addedNodes, removedNodes } of records) {
      if (type === "childList") moved += [...addedNodes, ...removedNodes].filter((n) => n instanceof Element).length;
      const name = NODES[parts.findIndex((part) => part.contains(target))];
      if (name) written.add(name);
    }
    record(NODES.filter((n) => written.has(n)), moved);
  });
  observer.observe(root, { subtree: true, characterData: true, childList: true });
  onCleanup(() => observer.disconnect());
}

/** The F. Returns its log and a function that presses its button. */
export function SignalGraph(): { log: WriteLog; press: () => void } {
  const empty: WriteLog = { presses: [], elements: 0 };
  const log = $(empty, "presses", "elements");
  let press = () => {};

  div({ class: $(() => (log.presses.length > 0 ? "graph" : "graph untouched")) }, () => {
    const lights: Partial<Record<NodeName, SVGPathElement>> = {};
    const art = svg({ class: "graph-art", viewBox: "40 20 200 214" }, () => {
      svgDefs(() => {
        svgLinearGradient({ id: "graph-ink", gradientUnits: "userSpaceOnUse", x1: 56, y1: 40, x2: 200, y2: 216 }, () => {
          svgStop({ offset: 0, class: "graph-from" });
          svgStop({ offset: 1, class: "graph-to" });
        });
      });
      svgPath({ class: "graph-bar", d: `${F.level}M78 128H146` });
      svgCircle({ class: "graph-node", cx: 190, cy: 56, r: 27 });
      svgCircle({ class: "graph-node", cx: 146, cy: 128, r: 27 });
      svgCircle({ class: "graph-node", cx: 78, cy: 200, r: 27 });
      lights.level = svgPath({ class: "graph-light", d: F.level, pathLength: 100 });
      lights.toGo = svgPath({ class: "graph-light", d: F.toGo, pathLength: 100 });
    });
    art.setAttribute("aria-hidden", "true"); // the demo on top carries the content

    const demo = score();
    observe(demo, (pressed, moved) => {
      log.presses = [...log.presses, pressed];
      log.elements += moved;
    });
    press = () => demo.querySelector("button")?.click();

    for (const note of NOTES) {
      p({ class: `graph-note at-${note.node}` }, () => {
        span(note.text);
        code(note.source);
      });
    }

    $e(() => {
      const last = log.presses.at(-1);
      if (!last || calm()) return;
      for (const name of last) {
        lights[name]?.animate([{ strokeDashoffset: 14 }, { strokeDashoffset: -100 }], { duration: 420, easing: "ease-out" });
        demo.children[NODES.indexOf(name)]?.animate([{ scale: 1 }, { scale: 1.09 }, { scale: 1 }], {
          duration: 260,
          delay: name === "points" ? 0 : 260,
        });
      }
    });
  });

  return { log, press };
}
