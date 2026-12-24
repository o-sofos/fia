/**
 * Live demos embedded in docs pages with `:::demo <name>`. Each demo is a
 * real module, type-checked with the library, and its source is shown next
 * to the running result (the build reads it into `__SITE__.demos`).
 * Add a demo: create `<name>.ts` with a default-exported component, then
 * register it here.
 */

import counter from "./counter";
import score from "./score";
import tutorial1 from "./tutorial-1";
import tutorial2 from "./tutorial-2";
import tutorial3 from "./tutorial-3";
import tutorial4 from "./tutorial-4";
import tutorial5 from "./tutorial-5";
import tutorial6 from "./tutorial-6";

export const demos: Record<string, () => HTMLElement> = {
  counter,
  score,
  "tutorial-1": tutorial1,
  "tutorial-2": tutorial2,
  "tutorial-3": tutorial3,
  "tutorial-4": tutorial4,
  "tutorial-5": tutorial5,
  "tutorial-6": tutorial6,
};
