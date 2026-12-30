import { $, Match, Mut, button, div, query, span } from "fia";
import count from "../demos/count";
import components from "../demos/home-components";
import computed from "../demos/home-computed";
import each from "../demos/home-each";
import effects from "../demos/home-effects";
import elements from "../demos/home-elements";
import match from "../demos/home-match";
import loading from "../demos/home-resource";
import show from "../demos/home-show";
import stores from "../demos/home-stores";
import { CodeLines } from "./code";
import { SITE } from "./site";

/** One file each in the explorer */
const TABS = [
  { id: "signals", file: "signals.ts" },
  { id: "elements", file: "elements.ts" },
  { id: "computed", file: "computed.ts" },
  { id: "stores", file: "stores.ts" },
  { id: "show", file: "conditions.ts" },
  { id: "each", file: "lists.ts" },
  { id: "match", file: "match.ts" },
  { id: "components", file: "components.ts" },
  { id: "loading", file: "loading.ts" },
  { id: "effects", file: "effects.ts" },
] as const;
type Tab = (typeof TABS)[number]["id"];

/** What the demo's div() holds, as written in demos/<name>.ts */
function sourceOf(name: string): string {
  const lines = (SITE.demos[name] ?? "").split("\n");
  const start = lines.findIndex((line) => line.includes("return div("));
  const end = lines.findIndex((line) => line === "  });");
  return lines
    .slice(start + 1, end)
    .map((line) => line.slice(4))
    .join("\n");
}

/** The tab a key leads to from `from`: the arrows go round, Home and End go to the ends */
function tabFor(key: string, from: Tab): Tab | undefined {
  const at = TABS.findIndex((tab) => tab.id === from);
  switch (key) {
    case "ArrowDown":
    case "ArrowRight":
      return TABS.at((at + 1) % TABS.length)?.id;
    case "ArrowUp":
    case "ArrowLeft":
      return TABS.at(at - 1)?.id;
    case "Home":
      return TABS.at(0)?.id;
    case "End":
      return TABS.at(-1)?.id;
    default:
      return undefined;
  }
}

function FileName(name: string) {
  span({ class: "ide-ts", ariaHidden: true, textContent: "TS" });
  span(name);
}

/** Short examples in a small editor: the files, the code, and the same code running next to it */
export function Examples() {
  const active = $(Mut<Tab>("signals"));

  function onKey(e: KeyboardEvent) {
    const next = tabFor(e.key, active.value);
    if (!next) return;
    e.preventDefault();
    active.value = next;
    const tab = query(`button#example-${next}`);
    if (tab.ok) tab.value.focus();
  }

  return div({ class: "ide" }, () => {
    div({ class: "ide-files" }, () => {
      div({ class: "ide-bar", textContent: "Examples" });
      div({ class: "ide-tabs", role: "tablist", ariaLabel: "Examples", ariaOrientation: "vertical", onkeydown: onKey }, () => {
        for (const { id, file } of TABS) {
          button(
            {
              type: "button",
              role: "tab",
              id: `example-${id}`,
              tabIndex: $(() => (active.value === id ? 0 : -1)),
              ariaSelected: $(() => (active.value === id ? "true" : "false")),
              ariaControls: "example",
              onclick: () => (active.value = id),
            },
            () => FileName(file),
          );
        }
      });
    });
    div({ class: "ide-open", id: "example", role: "tabpanel", tabIndex: 0, ariaLabelledBy: $(() => `example-${active.value}`) }, () => {
      const example = (file: (typeof TABS)[number]["file"], demo: string, live: () => HTMLElement) => () => {
        div({ class: "ide-code" }, () => {
          div({ class: "ide-bar" }, () => {
            span({ class: "ide-file" }, () => FileName(file));
          });
          CodeLines(sourceOf(demo));
        });
        div({ class: "ide-preview" }, () => {
          div({ class: "ide-bar", textContent: "Preview" });
          live();
        });
      };
      Match(active, {
        signals: example("signals.ts", "count", count),
        elements: example("elements.ts", "home-elements", elements),
        computed: example("computed.ts", "home-computed", computed),
        stores: example("stores.ts", "home-stores", stores),
        show: example("conditions.ts", "home-show", show),
        each: example("lists.ts", "home-each", each),
        match: example("match.ts", "home-match", match),
        components: example("components.ts", "home-components", components),
        loading: example("loading.ts", "home-resource", loading),
        effects: example("effects.ts", "home-effects", effects),
      });
    });
    // True of every file here: check:docs and check:fia fail otherwise
    div({ class: "ide-status" }, () => {
      span("No problems");
      span("TypeScript");
    });
  });
}
