/**
 * Live demos embedded in docs pages with `:::demo <name>`. Each demo is a
 * real module, type-checked with the library, and its source is shown next
 * to the running result (the build reads it into `__SITE__.demos`).
 * Add a demo: create `<name>.ts` with a default-exported component, then
 * register it here.
 */

import count from "./count";
import counter from "./counter";
import homeComponents from "./home-components";
import homeComputed from "./home-computed";
import homeEach from "./home-each";
import homeEffects from "./home-effects";
import homeElements from "./home-elements";
import homeMatch from "./home-match";
import homeResource from "./home-resource";
import homeShow from "./home-show";
import homeStores from "./home-stores";
import tutorial1 from "./tutorial-1";
import tutorial2 from "./tutorial-2";
import tutorial3 from "./tutorial-3";
import tutorial4 from "./tutorial-4";
import tutorial5 from "./tutorial-5";
import tutorial6 from "./tutorial-6";

export const demos: Record<string, () => HTMLElement> = {
  count,
  counter,
  "home-components": homeComponents,
  "home-computed": homeComputed,
  "home-each": homeEach,
  "home-effects": homeEffects,
  "home-elements": homeElements,
  "home-match": homeMatch,
  "home-resource": homeResource,
  "home-show": homeShow,
  "home-stores": homeStores,
  "tutorial-1": tutorial1,
  "tutorial-2": tutorial2,
  "tutorial-3": tutorial3,
  "tutorial-4": tutorial4,
  "tutorial-5": tutorial5,
  "tutorial-6": tutorial6,
};
