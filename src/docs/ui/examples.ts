import { $, Each, Match, Mut, Show, batch, button, div, query, span } from "fia";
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
import { exampleSource } from "../lib/example-source";
import type { Problem } from "../lib/run-messages";
import { CodeEditor } from "./code";
import { RunFrame } from "./run-frame";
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

/** Where an example is: as the site was built, or on its way through the frame */
type Phase = "built" | "running" | "ran" | "failed";

/** One example: its code to edit and to run. What was typed stays when another tab opens. */
function example(file: (typeof TABS)[number]["file"], demo: string, live: () => HTMLElement) {
  const { code, cls } = exampleSource(SITE.demos[demo] ?? "");
  const text = $(Mut(code));
  /** The code the preview shows */
  const shown = $(Mut(code));
  /** Every run gets a frame of its own, so nothing is left of the one before. 0: the demo itself, built into the site */
  const run = $(Mut(0));
  const phase = $(Mut<Phase>("built"));
  const problem = $(Mut(""));

  const start = () =>
    batch(() => {
      shown.value = text.value;
      phase.value = "running";
      run.value++;
    });
  const reset = () =>
    batch(() => {
      text.value = code;
      shown.value = code;
      phase.value = "built";
      run.value = 0;
    });
  const finish = (found: Problem | null) =>
    batch(() => {
      phase.value = found ? "failed" : "ran";
      problem.value = found ? `${found.line === null ? "" : `Line ${found.line}: `}${found.message}` : "";
    });

  return {
    phase,
    status: $(() => {
      // Stays while the visitor fixes it
      if (phase.value === "failed") return problem.value;
      if (text.value !== shown.value) return "Edited. Press Run to see the change.";
      if (phase.value === "running") return "Running…";
      // True of every file here: check:docs and check:fia fail otherwise. Nothing checks what a visitor writes
      return phase.value === "ran" ? "Ran without errors. Types aren't checked here." : "No problems";
    }),
    view: () => {
      div({ class: "ide-code" }, () => {
        div({ class: "ide-bar" }, () => {
          span({ class: "ide-file" }, () => FileName(file));
          div({ class: "ide-actions" }, () => {
            button("Reset", { type: "button", class: "ide-reset", onclick: reset });
            button("Run", { type: "button", class: "ide-run", onclick: start });
          });
        });
        CodeEditor({ label: `Code of ${file}`, text, onrun: start });
      });
      div({ class: "ide-preview" }, () => {
        div({ class: "ide-bar", textContent: "Preview" });
        Show(() => run.value === 0, () => live());
        Each(
          () => (run.value === 0 ? [] : [run.value]),
          () => RunFrame({ title: `Preview of ${file}`, code: shown.peek(), cls, onresult: finish }),
        );
      });
    },
  };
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

/** Short examples in a small editor: the files, the code to change, and what it does next to it */
export function Examples() {
  const active = $(Mut<Tab>("signals"));
  const examples = {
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
  };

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
    div({ class: "ide-open", id: "example", role: "tabpanel", ariaLabelledBy: $(() => `example-${active.value}`) }, () => {
      Match(active, {
        signals: examples.signals.view,
        elements: examples.elements.view,
        computed: examples.computed.view,
        stores: examples.stores.view,
        show: examples.show.view,
        each: examples.each.view,
        match: examples.match.view,
        components: examples.components.view,
        loading: examples.loading.view,
        effects: examples.effects.view,
      });
    });
    div({ class: "ide-status" }, () => {
      span({ role: "status", class: $(() => (examples[active.value].phase.value === "failed" ? "failed" : "")), textContent: $(() => examples[active.value].status.value) });
      span("TypeScript");
    });
  });
}
