import { $, $e, Each, Mut, a, button, code, div, h1, h2, li, main, p, section, span, strong, ul } from "fia";
import { CodeLines, CopyButton } from "./code";
import { Icon } from "./icons";
import { SiteFooter } from "./layout";
import { MISTAKES, type Mistake } from "./mistakes";
import { NODES, SignalGraph, type NodeName, type WriteLog } from "./signal-graph";
import { SITE, VERSION } from "./site";

const INSTALL = [
  { label: "Deno", command: "deno add jsr:@fia/core" },
  { label: "Bun", command: "bunx jsr add @fia/core" },
  { label: "npm", command: "npx jsr add @fia/core" },
  { label: "pnpm", command: "pnpm dlx jsr add @fia/core" },
] as const;

function Install() {
  // The selected entry, not its index: nothing to look up, so nothing to miss
  const current = $(Mut<(typeof INSTALL)[number]["command"]>(INSTALL[0].command));
  return div({ class: "install" }, () => {
    div({ class: "install-tabs", role: "tablist", ariaLabel: "Package manager" }, () => {
      INSTALL.forEach((pm) => {
        button({
          type: "button",
          role: "tab",
          textContent: pm.label,
          ariaSelected: $(() => (current.value === pm.command ? "true" : "false")),
          class: $(() => (current.value === pm.command ? "active" : "")),
          onclick: () => {
            current.value = pm.command;
          },
        });
      });
    });
    div({ class: "install-line" }, () => {
      span({ class: "prompt", textContent: "$" });
      code(current);
      CopyButton(() => current.value);
    });
  });
}

/** How many presses the write log shows */
const COLUMNS = 20;

const LABELS: Record<NodeName, string> = { points: "Points", toGo: "To go", level: "Level" };

/** Which text nodes each press wrote: one column a press, the latest 20 */
function Writes(log: WriteLog) {
  const shown = $(() => log.presses.slice(-COLUMNS));
  div({ class: "writes" }, () => {
    for (const name of NODES) {
      div({ class: "writes-row" }, () => {
        span({ class: "writes-name", textContent: LABELS[name] });
        div({ class: "writes-dots", ariaHidden: "true" }, () => {
          for (let i = 0; i < COLUMNS; i++) {
            span({ class: $(() => (shown.value[i]?.includes(name) ? "on" : "")) });
          }
        });
        strong($(() => log.presses.filter((press) => press.includes(name)).length));
      });
    }
    div({ class: "writes-row total" }, () => {
      span("Elements created or removed since the first render");
      strong($(() => log.elements));
    });
  });
}

/** The demo's source; the lines behind a text node light up when it's written */
function ScoreSource(log: WriteLog) {
  const el = CodeLines(SITE.demos["score"] ?? "");
  const lines = [...el.querySelectorAll(".line")];
  $e(() => {
    const last = log.presses.at(-1);
    if (!last || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (const name of last) {
      for (const line of lines) {
        const text = line.textContent ?? "";
        if (!text.includes(`const ${name} `) && !text.includes(`strong(${name})`)) continue;
        line.animate([{ backgroundColor: "rgb(20 184 166 / 0.35)" }, { backgroundColor: "rgb(20 184 166 / 0)" }], { duration: 900, easing: "ease-out" });
      }
    }
  });
}

/** A mistake's code: the markers check:docs needs are hidden, the line they mark is underlined */
function MistakeCode(mistake: Mistake) {
  const lines = mistake.source.split("\n");
  const wrong = lines.findIndex((line) => line.includes("❌"));
  const marked = wrong >= 0 ? wrong : lines.findIndex((line) => line.includes("@ts-expect-error")) + 1;
  const bad = (lines[marked] ?? "").replace(/\s*\/\/ ❌.*$/, "");
  const shown = lines.map((line, i) => (i === marked ? bad : line)).filter((line) => !line.includes("@ts-expect-error"));
  CodeLines(shown.join("\n"), (line) => (line === bad ? "wrong" : ""));
}

function Mistakes() {
  const current = $(Mut(MISTAKES[0].title));
  div({ class: "mistakes" }, () => {
    div({ class: "mistake-list", role: "group", ariaLabel: "Mistakes" }, () => {
      for (const mistake of MISTAKES) {
        button({
          type: "button",
          textContent: mistake.title,
          ariaPressed: $(() => (current.value === mistake.title ? "true" : "false")),
          onclick: () => {
            current.value = mistake.title;
          },
        });
      }
    });
    div({ class: "mistake", ariaLive: "polite" }, () => {
      Each(
        () => MISTAKES.filter((mistake) => mistake.title === current.value),
        (mistake) =>
          div(() => {
            MistakeCode(mistake);
            p({ class: "mistake-error" }, () => {
              strong(mistake.by);
              span(mistake.error);
            });
            a({ class: "mistake-link", href: mistake.href }, () => {
              span("How to fix it");
              Icon("arrowRight", 16);
            });
          }),
      );
    });
  });
}

const sizeOf = (name: string): string => ((SITE.sizes.find((s) => s.name === name)?.gzip ?? 0) / 1024).toFixed(1);

const SIZES = [
  { name: "signals-only", label: "Signals alone" },
  { name: "hello-world", label: "A hello-world page" },
  { name: "full", label: "Everything Fia exports" },
].flatMap(({ name, label }) => {
  const entry = SITE.sizes.find((s) => s.name === name);
  return entry ? [{ label, bytes: entry.gzip, kb: sizeOf(name) }] : [];
});

function Sizes() {
  const largest = Math.max(...SIZES.map((s) => s.bytes));
  ul({ class: "sizes" }, () => {
    for (const size of SIZES) {
      li(() => {
        span({ class: "size-label", textContent: size.label });
        div({ class: "size-bar", style: { width: `${((size.bytes / largest) * 100).toFixed(1)}%` } }, () => {
          strong(`${size.kb} KB`);
        });
      });
    }
  });
}

const LEARN = [
  { title: "Tutorial", body: "Build a small task app in six steps.", href: "#/tutorial/1-first-app" },
  { title: "Guides", body: "Elements, reactivity, stores, control flow and components.", href: "#/guide/elements" },
  { title: "Best practices", body: "Conventions that keep Fia apps fast, typed and leak-free.", href: "#/best-practices" },
  { title: "Coding agents", body: "Set up an agent to write Fia, check it and fix its own errors.", href: "#/agents" },
  { title: "API reference", body: "Every export, generated from the source.", href: "#/api" },
];

function Hero(): ReturnType<typeof SignalGraph> {
  div({ class: "hero-text" }, () => {
    h1(() => {
      span("Fast as vanilla. ");
      span("Safe for agents.");
    });
    p({
      class: "lead",
      textContent:
        "Fia is a reactive UI library in plain TypeScript. A write updates only the text or attribute that reads it, and whole kinds of mistakes are caught before the code runs.",
    });
    div({ class: "hero-actions" }, () => {
      a({ class: "btn primary", href: "#/tutorial/1-first-app" }, () => {
        span("Start the tutorial");
        Icon("arrowRight", 16);
      });
      a({ class: "btn", href: "#/introduction", textContent: "Read the docs" });
    });
    p({ class: "status", textContent: `v${VERSION}, under active development: APIs may change.` });
  });
  return SignalGraph();
}

function Measured({ log, press }: ReturnType<typeof SignalGraph>) {
  div({ class: "band measured" }, () => {
    div({ class: "measured-log" }, () => {
      h2("Five presses change eleven numbers. Nothing re-renders.");
      p("Each dot is a text node the browser saw change, counted by a MutationObserver on the F above. The component ran once, when this page opened.");
      Writes(log);
      button({ class: "btn", type: "button", textContent: "Add a point", onclick: press });
    });
    div({ class: "measured-code" }, () => {
      ScoreSource(log);
    });
  });
}

export function Home() {
  return main({ class: "home" }, () => {
    // The F and the write log below it share one run of the demo
    section(() => {
      let graph: ReturnType<typeof SignalGraph> | undefined;
      div({ class: "hero" }, () => {
        graph = Hero();
      });
      if (graph) Measured(graph);
    });

    // Dark in both themes: every colour below comes from the dark palette
    section({ class: "refused", "data-theme": "dark" }, () => {
      div({ class: "band" }, () => {
        h2("Mistakes caught before the code runs");
        p({ class: "band-lead" }, () => {
          span("TypeScript refuses some on its own. ");
          code("fia/check");
          span(" finds others in CI and in VS Code, and adds nothing to your bundle.");
        });
        Mistakes();
      });
    });

    section({ class: "band" }, () => {
      h2(`${sizeOf("signals-only")}\u00a0KB of signals, ${sizeOf("full")}\u00a0KB for everything`);
      p({ class: "band-lead", textContent: "Gzipped, with no dependencies. These are the budgets CI enforces: a change that outgrows one fails." });
      Sizes();
    });

    section({ class: "band start" }, () => {
      div(() => {
        h2("Add it to a project");
        Install();
      });
      ul({ class: "learn" }, () => {
        for (const l of LEARN) {
          li(() => {
            a({ href: l.href }, () => {
              strong(l.title);
              span(l.body);
              Icon("arrowRight", 18);
            });
          });
        }
      });
    });

    SiteFooter();
  });
}
