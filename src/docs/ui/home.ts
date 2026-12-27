import { a, code, div, h1, h2, h3, li, main, p, section, span, strong, ul } from "fia";
import count from "../demos/count";
import { CodeLines, CopyButton } from "./code";
import { Icon } from "./icons";
import { SiteFooter } from "./layout";
import { BARRIERS, INFERRED, NEVER_UPDATES, SURPRISES, WRONG_PARENT, type Mistake } from "./mistakes";
import { ProblemCode } from "./problem";
import { SITE, VERSION } from "./site";
import { Speed } from "./speed";

const INSTALL = "bun create fia my-app";

function More(href: string, text: string) {
  return a({ class: "more", href }, () => {
    span(text);
    Icon("arrowRight", 16);
  });
}

/** What the demo's div() holds, as written in demos/count.ts */
function countSource(): string {
  const lines = (SITE.demos["count"] ?? "").split("\n");
  const start = lines.findIndex((line) => line.includes("return div("));
  const end = lines.findIndex((line) => line === "  });");
  return lines
    .slice(start + 1, end)
    .map((line) => line.slice(4))
    .join("\n");
}

function Hero() {
  section({ class: "band hero" }, () => {
    h1(() => {
      span("Near vanilla speed. ");
      span("Safe for agents.");
    });
    p({
      class: "lead",
      textContent:
        "Fia is a reactive UI library in plain TypeScript. A write updates only the text or attribute that reads it, and whole kinds of mistakes are caught before the code runs.",
    });
    div({ class: "hero-actions" }, () => {
      a({ class: "btn primary", href: "#/tutorial/1-first-app", textContent: "Start the tutorial" });
      a({ class: "btn", href: "#/introduction", textContent: "Read the docs" });
    });
    p({ class: "status", textContent: `v${VERSION}, under active development: APIs may change.` });
  });
}

function Strength(name: string, figure: string, body: string) {
  div(() => {
    h2(name);
    strong(figure);
    p(body);
  });
}

function Strengths() {
  const { all, accessibility } = SITE.caught;
  const kb = ((SITE.sizes.find((size) => size.name === "full")?.gzip ?? 0) / 1024).toFixed(1);
  section({ class: "band strengths", ariaLabel: "Why Fia" }, () => {
    Strength("Fast", `${kb}\u00a0KB`, "That's all of Fia, gzipped. When something changes, only that spot on the page is updated.");
    Strength("Reliable", `${all}`, "kinds of mistakes are caught before the code runs.");
    Strength("Accessible", `${accessibility}`, "accessibility rules are checked before the code runs.");
  });
}

/** Mistakes one under the other: what goes wrong, and the code */
function MistakeList(mistakes: readonly Mistake[]) {
  ul({ class: "mistakes" }, () => {
    for (const mistake of mistakes) {
      li(() => {
        div(() => {
          h3(mistake.title);
          p(mistake.body);
        });
        ProblemCode(mistake);
      });
    }
  });
}

function Analyzer() {
  section({ class: "analyzer" }, () => {
    div({ class: "band" }, () => {
      div({ class: "analyzer-row" }, () => {
        div(() => {
          p({ class: "analyzer-name", textContent: "fia-analyzer" });
          h2("It reads your code before anyone runs it");
          p({
            class: "band-lead",
            textContent:
              "Some mistakes look fine to TypeScript. fia-analyzer finds them: numbers that never update, failures nobody handles, slow code, and pages some people can't use. It comes with Fia and adds nothing to your bundle.",
          });
          p({ class: "hint", textContent: "Point at a red line, or tap it, to see the problem and the fix." });
          More("#/guide/type-safety#fia-check", "What fia-analyzer finds");
        });
        ProblemCode(NEVER_UPDATES);
      });
      div({ class: "analyzer-row" }, () => {
        div(() => {
          h3(WRONG_PARENT.title);
          p({ class: "band-lead", textContent: WRONG_PARENT.body });
          More("#/guide/type-safety#dom-nesting", "How nesting is checked");
        });
        ProblemCode(WRONG_PARENT);
      });
      MistakeList(SURPRISES);
    });
  });
}

function Accessibility() {
  section({ class: "band" }, () => {
    h2("Accessibility is checked before the code runs");
    p({
      class: "band-lead",
      textContent: "Fia stops code that would leave someone out, and says how to fix it. The rules follow WCAG 2.2 level AA, the level accessibility laws point to.",
    });
    MistakeList(BARRIERS);
    More("#/guide/accessibility", "How Fia checks accessibility");
  });
}

function Types() {
  section({ class: "band types" }, () => {
    h2("Fia works out the types for you");
    p({
      class: "band-lead",
      textContent: "None of the code below names a type. Fia infers what each element, event and value can be from what you wrote, and TypeScript stops what doesn't fit.",
    });
    MistakeList(INFERRED);
    More("#/guide/type-safety", "What Fia's types check");
  });
}

function Helps() {
  section({ class: "band" }, () => {
    h2("An early error is a cheap error");
    div({ class: "helps" }, () => {
      div(() => {
        h3("For developers");
        p("You see the mistake while you build, with the line it's on and what to change. There's less to track down later, and less for a visitor to find.");
        More("#/guide/type-safety", "See what Fia checks");
      });
      div(() => {
        h3("For coding agents");
        p("An agent can't always see that a page is broken, but it can read an error. The error says what to change, so the agent fixes the cause instead of spending tokens hunting for it.");
        More("#/agents", "Set up an agent");
      });
    });
  });
}

function Start() {
  section({ class: "band start" }, () => {
    h2("Start a new app");
    div({ class: "install-line" }, () => {
      code(INSTALL);
      CopyButton(INSTALL);
    });
    div({ class: "start-actions" }, () => {
      More("#/tutorial/1-first-app", "Start the tutorial");
      More("#/installation", "Other ways to install");
    });
  });
}

export function Home() {
  return main({ class: "home" }, () => {
    Hero();
    section({ class: "band tight", ariaLabel: "Example" }, () => {
      div({ class: "count" }, () => {
        CodeLines(countSource());
        count();
      });
    });
    Strengths();
    Speed();
    Analyzer();
    Accessibility();
    Types();
    Helps();
    Start();
    SiteFooter();
  });
}
