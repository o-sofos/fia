import { a, caption, details, div, h2, li, ol, p, section, span, strong, summary, table, tbody, td, th, thead, tr } from "fia";
import { REPO, SITE } from "./site";

const { benchmark } = SITE;

/** How much longer Fia takes than plain JavaScript over all tests, in percent */
const score = (framework: string): number => benchmark.frameworks.find(({ name }) => name === framework)?.score ?? NaN;
const slower = Math.round((score("Fia") / score("Vanilla JS") - 1) * 100);

/** One bar per framework, fastest first. Bars start at zero, so lengths compare as the scores do */
function Scores() {
  const ranked = benchmark.frameworks.toSorted((x, y) => x.score - y.score);
  const longest = Math.max(...ranked.map(({ score }) => score));
  ol({ class: "speed-bars" }, () => {
    for (const { name, version, score } of ranked) {
      li({ class: name === "Fia" ? "fia" : "" }, () => {
        span({ class: "speed-name" }, () => {
          strong(name);
          if (version) span(` ${version}`);
        });
        span({ class: "speed-track" }, () => {
          span({ class: "speed-bar", style: { width: `${(score / longest) * 100}%` } });
          span({ class: "speed-value", textContent: `${score.toFixed(2)}×` });
        });
      });
    }
  });
}

function AllTests() {
  details({ class: "speed-all" }, () => {
    summary("See all nine tests, in milliseconds");
    div({ class: "table-wrap", tabIndex: 0, role: "region", ariaLabel: "Results of all nine tests" }, () => {
      table(() => {
        caption("Median milliseconds. Lower is better.");
        thead(() => {
          tr(() => {
            th({ scope: "col", textContent: "Test" });
            for (const { name, version } of benchmark.frameworks) th({ scope: "col", class: name === "Fia" ? "fia" : "", textContent: `${name} ${version}`.trim() });
          });
        });
        tbody(() => {
          for (const { name, ms } of benchmark.tests) {
            tr(() => {
              th({ scope: "row", textContent: name });
              ms.forEach((value, i) => td({ class: benchmark.frameworks[i]?.name === "Fia" ? "fia" : "", textContent: value.toFixed(1) }));
            });
          }
        });
      });
    });
  });
}

export function Speed() {
  section({ class: "band speed" }, () => {
    h2("How fast Fia is");
    p({
      class: "band-lead",
      textContent: `We timed the same table app in each framework: creating, changing, swapping and removing rows in Chrome. Fia takes ${slower}% longer than plain JavaScript with no framework.`,
    });
    p({
      class: "speed-note",
      textContent: "Shorter is better. The score compares each one's time with the fastest in every test, so 1.00× means fastest at everything.",
    });
    Scores();
    AllTests();
    p({ class: "speed-note" }, () => {
      span(
        `js-framework-benchmark, keyed, Chrome ${benchmark.chrome} on ${benchmark.cpu}, ${benchmark.date}. Medians of at least ${benchmark.samples} runs per test. Your numbers will differ. `,
      );
      a(`${REPO}/tree/main/bench/frameworks`, "How it was measured, and every sample");
    });
  });
}
