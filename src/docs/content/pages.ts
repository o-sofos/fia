/**
 * The docs site's pages, in sidebar order. Each Markdown file here is a page;
 * its slug is its path without `.md` (`guide/reactivity.md` → `#/guide/reactivity`)
 * and its title is its first `# ` heading.
 *
 * To add a page: write the .md file, import it below and add it to a
 * section. `bun run check:docs` fails on a page that isn't listed, a broken
 * link, or a code sample that doesn't type-check.
 */

import introduction from "./introduction.md" with { type: "text" };
import installation from "./installation.md" with { type: "text" };
import tutorial1 from "./tutorial/1-first-app.md" with { type: "text" };
import tutorial2 from "./tutorial/2-signals.md" with { type: "text" };
import tutorial3 from "./tutorial/3-stores.md" with { type: "text" };
import tutorial4 from "./tutorial/4-lists-and-conditions.md" with { type: "text" };
import tutorial5 from "./tutorial/5-components.md" with { type: "text" };
import tutorial6 from "./tutorial/6-effects.md" with { type: "text" };
import elements from "./guide/elements.md" with { type: "text" };
import reactivity from "./guide/reactivity.md" with { type: "text" };
import stores from "./guide/stores.md" with { type: "text" };
import controlFlow from "./guide/control-flow.md" with { type: "text" };
import components from "./guide/components.md" with { type: "text" };
import accessibility from "./guide/accessibility.md" with { type: "text" };
import performance from "./guide/performance.md" with { type: "text" };
import typeSafety from "./guide/type-safety.md" with { type: "text" };
import svg from "./guide/svg.md" with { type: "text" };
import fromReact from "./migrate/from-react.md" with { type: "text" };
import fromVue from "./migrate/from-vue.md" with { type: "text" };
import fromSolid from "./migrate/from-solid.md" with { type: "text" };
import bestPractices from "./best-practices.md" with { type: "text" };
import agents from "./agents.md" with { type: "text" };
import errors from "./errors.md" with { type: "text" };
import measured from "./measured.md" with { type: "text" };
import testing from "./guide/testing.md" with { type: "text" };
import debugging from "./guide/debugging.md" with { type: "text" };
import serverRendering from "./guide/server-rendering.md" with { type: "text" };
import devAndBuild from "./guide/dev-and-build.md" with { type: "text" };
import examples from "./examples.md" with { type: "text" };
import contributing from "./contributing.md" with { type: "text" };

export interface PageDef {
  slug: string;
  /** Markdown source, or null for a page the site generates (the API reference) */
  source: string | null;
}

export interface SectionDef {
  title: string;
  pages: PageDef[];
}

export const SECTIONS: SectionDef[] = [
  {
    title: "Getting started",
    pages: [
      { slug: "introduction", source: introduction },
      { slug: "installation", source: installation },
    ],
  },
  {
    title: "Tutorial",
    pages: [
      { slug: "tutorial/1-first-app", source: tutorial1 },
      { slug: "tutorial/2-signals", source: tutorial2 },
      { slug: "tutorial/3-stores", source: tutorial3 },
      { slug: "tutorial/4-lists-and-conditions", source: tutorial4 },
      { slug: "tutorial/5-components", source: tutorial5 },
      { slug: "tutorial/6-effects", source: tutorial6 },
    ],
  },
  {
    title: "Guides",
    pages: [
      { slug: "guide/elements", source: elements },
      { slug: "guide/reactivity", source: reactivity },
      { slug: "guide/stores", source: stores },
      { slug: "guide/control-flow", source: controlFlow },
      { slug: "guide/components", source: components },
      { slug: "guide/accessibility", source: accessibility },
      { slug: "guide/performance", source: performance },
      { slug: "guide/type-safety", source: typeSafety },
      { slug: "guide/dev-and-build", source: devAndBuild },
      { slug: "guide/server-rendering", source: serverRendering },
      { slug: "guide/testing", source: testing },
      { slug: "guide/debugging", source: debugging },
      { slug: "guide/svg", source: svg },
    ],
  },
  {
    title: "Migrating",
    pages: [
      { slug: "migrate/from-react", source: fromReact },
      { slug: "migrate/from-vue", source: fromVue },
      { slug: "migrate/from-solid", source: fromSolid },
    ],
  },
  {
    title: "Best practices",
    pages: [
      { slug: "best-practices", source: bestPractices },
      { slug: "agents", source: agents },
      { slug: "examples", source: examples },
    ],
  },
  {
    title: "Reference",
    pages: [
      { slug: "api", source: null },
      { slug: "errors", source: errors },
      { slug: "measured", source: measured },
      { slug: "contributing", source: contributing },
    ],
  },
];
