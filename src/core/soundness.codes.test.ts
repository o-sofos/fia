/**
 * The soundness gate for Fia's error codes. Each code on the errors page is
 * classified here by what catches it first:
 *
 * - "compiler": the types reject the code that throws it. Its witness test
 *   below has the throwing line under `@ts-expect-error`, so `bun run
 *   test:types` fails if the types ever accept it, and the runtime half
 *   checks that the same line really throws (or warns with) that code.
 * - "check": `fia-analyzer` reports it at compile time, from the TypeScript
 *   compiler's types. Its witness is the test of that code in
 *   analyzer/analyzer.test.ts or query-rules.test.ts, which run the real
 *   compiler on fixtures.
 * - "review": `fia-analyzer` asks about it, and no tool can call it wrong. Its
 *   witness is the test of that code in analyzer/review.test.ts.
 * - "audit": the accessibility audit finds it in the rendered page. Its
 *   witness is the test of that code in a11y/audit.test.ts.
 * - "runtime": no type can see the cause (it lives in the DOM, the component
 *   tree or the environment). The note says why, and the witness test shows
 *   the runtime catching it.
 *
 * The table "What catches each code" on the errors page must say the same as
 * GATES, so the docs can't promise more than the compiler does.
 */
import { describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { build, dev, type BuildRuntime } from "./build/build";
import { Each, Match, Portal, Show } from "./control/control";
import { enableDiagnostics } from "./dev/dev";
import { audit } from "./a11y/audit";
import { button, div, html, input, li, p, span, track, video } from "./elements/elements";
import { hydrate, mount } from "./mount";
import { $, Mut } from "./reactivity/reactivity";
import { renderToString } from "./server/server";
import { render } from "../testing/mod";

type Gate = { readonly by: "compiler" | "check" | "review" | "audit" | "runtime"; readonly note: string };

/** Every code on the errors page, with what catches it first. */
const GATES: Readonly<Record<string, Gate>> = {
  E001: { by: "compiler", note: "" },
  E002: { by: "compiler", note: "" },
  E003: { by: "compiler", note: "" },
  E004: { by: "compiler", note: "Values from outside the program (JSON, a cast) are checked at run time." },
  E101: { by: "runtime", note: "Returned as a `Result` error for a CSS selector. Pass an element and the types reject a lookup that may be null." },
  E102: { by: "compiler", note: "For an element target. A selector matching a non-HTML node returns a `Result` error at run time." },
  E103: { by: "runtime", note: "Returned as a `Result` error for a CSS selector. Pass an element and the types reject a lookup that may be null." },
  E104: { by: "runtime", note: "Returned as a `Result` error when `{ window }` is omitted. Pass `{ window }` and the call is infallible." },
  E105: { by: "runtime", note: "Returned as a `Result` error because whether the entry file exists depends on the project's files." },
  E106: { by: "runtime", note: "Returned as a `Result` error because what the entry does outside the browser shows only when it runs." },
  E107: { by: "runtime", note: "Returned as a `Result` error for what `fia-analyzer` left out or was told to allow, and for values known only when the page renders." },
  W001: { by: "runtime", note: "Keys come from the list's data." },
  W002: { by: "runtime", note: "Whether the system has a file watcher left shows only when the dev server starts." },
  W101: { by: "check", note: "At the top level of a module, in a timer, promise, event or computed callback, and after an `await`, also through the functions called there. One whose dispose function is kept, or that code the source doesn't show creates, is reported by fia/dev." },
  W102: { by: "check", note: "In its own body, and in the functions it calls that the project shows. A write to a store known only by its type is reported by fia/dev." },
  W103: { by: "check", note: "At the top level of a module, except `html()`, `head()` and `body()`, which belong there, in a timer, promise, event or `onMount` callback, and after an `await`, also through the functions called there. An element an effect creates when it runs again, or that code the source doesn't show creates, is reported by fia/dev." },
  W104: { by: "check", note: "Followed from the read to where the page shows it or depends on it: through variables, conditions, loops and the project's functions. A writable signal read in code the source doesn't show is reported by fia/dev." },
  W105: { by: "compiler", note: "Code that bypasses the types still gets the old behaviour, with this warning." },
  W106: { by: "check", note: "For a signal or a store key written after it is read, in the effect or in what it calls. A store the source doesn't show being made, such as one in a prop, is reported by fia/dev." },
  W107: { by: "runtime", note: "Whether a function reads signals shows only when it runs." },
  W108: { by: "runtime", note: "The server's HTML and the client's state meet only in the browser." },
  W109: { by: "check", note: "Any expression statement whose `Result` or `Promise<Result>` is discarded without handling (including `void`)." },
  W110: { by: "check", note: "On by default (`strictErrors: false` opts out). Disallows `throw` statements in favor of returning `err(...)`, unless the types prove the `throw` unreachable." },
  W111: { by: "check", note: "On by default (`strictErrors: false` opts out). Disallows `try`/`catch` statements in favor of `tryCatch` or `tryAsync`. `try`/`finally` is fine." },
  W112: { by: "check", note: "On a page `body()` or `mount()` shows, when nothing around the button could handle the click. Other buttons are reported by fia/dev." },
  W113: { by: "check", note: "`<head>`-only elements (`title`, `base`, `meta`, `link`) called outside `head()`, and misplaced `head()`/`body()`/`html()` nesting." },
  W114: { by: "check", note: "Invalid HTML5/SVG parent–child, ancestor–descendant, namespace, or ordering nesting (including through helper functions)." },
  W115: { by: "check", note: "When the source shows everything the event could start on. An event that never reaches the element, such as `load` on a `div`, is a compiler error." },
  W116: { by: "check", note: "When a listener added with `addEventListener` always stops the event." },
  W117: { by: "check", note: "When only what a `Portal` renders could start the event the handler waits for." },
  W118: { by: "check", note: "For a fixed selector, in a handler used by one element, when the source shows everything the event could start on." },
  W119: { by: "check", note: "Anywhere in your code." },
  W120: { by: "check", note: "When the click handler doesn't call `preventDefault()`, and the form has another submit button or nothing that handles the submit." },
  W121: { by: "check", note: "In a function that renders elements, when it never removes the listener." },
  W122: { by: "check", note: "A comment that allows a rule must give a reason, and must have something to allow." },
  W123: { by: "check", note: "When the source shows that the element can't have the class where it is asked for one, or always has it. For classes a signal decides, `classList.contains()` with one it never gives is a compiler error." },
  W124: { by: "check", note: "When the source shows everything the project renders. A tag that doesn't exist (`\"buton\"`) and a broken selector are compiler errors." },
  W125: { by: "check", note: "On by default (`strictErrors: false` opts out). Disallows the DOM's own lookups in favor of `query()`, `queryAll()` and `closest()`." },
  W126: { by: "check", note: "On by default (`strictErrors: false` opts out). Disallows `fetch()` in favor of `fetchJson()` and `fetchOk()`, except to hand on a `Request` made elsewhere." },
  W127: { by: "check", note: "When the source shows everything the project renders, and the order of the code is one the browser promises. What a signal shows or hides isn't followed." },
  W128: { by: "check", note: "In the element's own children callback, also through the functions called there. Code that runs later, such as a microtask, a timer or `onMount`, is fine." },
  W129: { by: "check", note: "When the source shows all that is done with the element, and nothing puts it back, copies it or hands it on." },
  W201: { by: "check", note: "`img` without `alt` is a compiler error." },
  W202: { by: "check", note: "For alt text written in the source. The audit reports the rest." },
  W203: { by: "check", note: "`button()` with no arguments is a compiler error." },
  W204: { by: "check", note: "`a()` and `a(href)` are compiler errors." },
  W205: { by: "check", note: "Follows ids and labels through components and lists." },
  W206: { by: "check", note: "`iframe` without `title` is a compiler error." },
  W207: { by: "compiler", note: "`html()` requires `lang`, and a language written there is checked. `fia-analyzer` reports an `index.html` without one." },
  W208: { by: "compiler", note: "For a `lang` written in the source. `fia-analyzer` reports one in an `index.html`, and the audit the rest." },
  W209: { by: "check", note: "When the source has a `head()`, or an `index.html`." },
  W210: { by: "check", note: "In the headings one component renders, with the components it calls. The audit reports the whole page." },
  W211: { by: "check", note: "`h1()` to `h6()` with no arguments are compiler errors." },
  W212: { by: "audit", note: "`fia-analyzer` reports the same mistakes as W114." },
  W213: { by: "check", note: "Including rows that components and lists render." },
  W214: { by: "check", note: "Including an id a list repeats." },
  W215: { by: "compiler", note: "Values from outside the program are checked by the audit. `fia-analyzer` compares a value with its range, and checks markup and `setAttribute()`." },
  W216: { by: "compiler", note: "When the role is written in the element's props. `fia-analyzer` checks markup and `setAttribute()`." },
  W217: { by: "check", note: "Follows ids through components, lists and portals." },
  W218: { by: "check", note: "Including a region that is hidden only at times." },
  W219: { by: "check", note: "Runs each handler for every element its event can start on. The audit reports elements built by hand." },
  W220: { by: "compiler", note: "`tabIndex` is `0` or `-1`. `fia-analyzer` checks markup and `setAttribute()`." },
  W221: { by: "check", note: "Through components and `aria-activedescendant`." },
  W222: { by: "check", note: "For CSS in `style`, `style()` and the CSS files your app imports." },
  W223: { by: "check", note: "Including through components." },
  W224: { by: "check", note: "For colours in `style`, `style()` and the CSS files your app imports, in light and dark mode." },
  W225: { by: "check", note: "" },
  W226: { by: "compiler", note: "`autoplay` requires `muted`. `fia-analyzer` checks markup and elements made by hand." },
  W227: { by: "check", note: "The audit reports a page with its own HTML file." },
  W228: { by: "check", note: "" },
  W229: { by: "check", note: "Fia has no `marquee()` or `blink()`: it is about markup and elements made by hand." },
  W230: { by: "compiler", note: "For a value written in the source. The audit reports the rest." },
  W231: { by: "check", note: "When the source has a `body()`, or an `index.html` it mounts the app into." },
  W232: { by: "check", note: "The types require a name on roles such as `dialog` and `listbox`." },
  W233: { by: "check", note: "When the source shows the name and the visible text." },
  W234: { by: "check", note: "When the source has a `body()`, or an `index.html` it mounts the app into." },
  W235: { by: "check", note: "When both headings are always on the page together. The audit reports the rest." },
  W236: { by: "check", note: "The types reject it first, where they know the element's props." },
  W237: { by: "check", note: "The types reject it first, where they know the element's props." },
  W238: { by: "check", note: "The types reject it first, where they know the element's props." },
  W239: { by: "check", note: "Follows roles through components." },
  W240: { by: "check", note: "Follows roles through components." },
  W241: { by: "check", note: "" },
  W242: { by: "check", note: "" },
  W243: { by: "check", note: "In what one component renders, with the components it calls. The audit reports the whole page." },
  W244: { by: "check", note: "In a handler that does more than change looks, when no key, click or focus does the same." },
  W245: { by: "check", note: "When the release doesn't undo it." },
  W246: { by: "check", note: "For listeners on `document` and `window` that compare `e.key` or `e.code`. A true-or-false signal around it counts as a way to turn it off." },
  W247: { by: "check", note: "For `ondrop`, and for elements that follow the pointer. Drawing on a `canvas` is left out." },
  W248: { by: "check", note: "For custom widgets. Native controls have their keys." },
  W249: { by: "check", note: "For the exact words Fia's quick fixes write." },
  W250: { by: "check", note: "When the source has a `body()` with a `main()` in it, for content that is certainly outside. The audit reports the rest." },
  W251: { by: "check", note: "In a link, a button or a figure." },
  W252: { by: "check", note: "For a height and an `overflow` in `style`, `style()` or a CSS file. The audit measures the page." },
  W253: { by: "check", note: "For a click that turns one signal or store property on and off. A name that changes with it counts as saying so." },
  W254: { by: "check", note: "The audit reports `required`, `disabled` and `readOnly` with an ARIA twin that says no." },
  W255: { by: "check", note: "For a control in a `Show` or `Match`, or with `hidden`, when nothing in its component moves focus." },
  W256: { by: "check", note: "For a modal `role: \"dialog\"`, and a `dialog` opened with `open`, when nothing in the component moves focus or handles Escape." },
  W257: { by: "check", note: "When the field and its error follow the same signal, or the field points at an `alert`." },
  W258: { by: "check", note: "For messages that are only text, after a submit, a timer or something awaited." },
  W259: { by: "check", note: "For a handler that stops Tab every time, when it doesn't look at Shift and nothing handles Escape." },
  W260: { by: "check", note: "For a delay written in the source, when nothing can stop the timer. A message that is only text isn't reported." },
  W261: { by: "check", note: "For an interval of 30 seconds or less that makes the next value from the last one, a `video` with `autoplay` and `loop`, and a CSS animation of something with text that never ends. A clock and a countdown aren't reported." },
  W262: { by: "check", note: "When one finger does nothing in the handler, and no button or key makes the same change." },
  W263: { by: "check", note: "For `location`, `history`, `window.open()`, and forms no handler keeps on the page. A field with `ariaDescribedBy` isn't reported: it may say so." },
  W264: { by: "check", note: "The audit reports `autocomplete: \"off\"` on a password." },
  W265: { by: "check", note: "For a tooltip, menu, dialog or list, or something with `position: \"absolute\"` or `\"fixed\"` in its own `style`." },
  W266: { by: "check", note: "For `display`, `visibility` and `opacity`, when no rule for focus, and no class or state, shows it too." },
  W267: { by: "check", note: "For a border on all sides, from `style`, `style()` or a CSS file. A shadow, an outline or a border on one side isn't judged." },
  W268: { by: "check", note: "For a link in a paragraph, list item, table cell or the like, when nothing else about it differs. The audit reports the rest." },
  W269: { by: "check", note: "For a `font-size` with no unit but the window's (`vw`, `vh`, `vmin`…)." },
  W270: { by: "check", note: "For a `width` or `min-width` in fixed units, outside boxes that scroll, rows that shrink it, tables and media." },
  W271: { by: "check", note: "For text written in the source, by an estimate of the room it takes. One line with `white-space: nowrap` isn't reported." },
  W272: { by: "check", note: "For keyframes that change `opacity`, `visibility`, `color` or `background-color`." },
  W273: { by: "check", note: "For `flex-direction: *-reverse` and `order`, when two or more children have controls." },
  W274: { by: "check", note: "For a `header`, a `footer`, or a bar as wide as the page, when nothing in the project sets `scroll-padding` or `scroll-margin`." },
  W275: { by: "check", note: "For a `width` or `height` in fixed units, without the margin or gap that makes up for it. The audit measures the page." },
  W276: { by: "review", note: "A list of common phrases, in English and a few other languages." },
  W277: { by: "review", note: "For buttons, links and fields in a list, and links and frames with one name and different addresses written in the source." },
  W278: { by: "review", note: 'For names of symbols or emoji only, words such as "button", and the icon names of Material Icons.' },
  W279: { by: "review", note: "For words in another script than the page's language uses, such as Greek on an English page. Two languages in one script aren't told apart." },
  W280: { by: "review", note: "For alt text written in the source." },
  W281: { by: "review", note: "For what the component shows. A transcript on another page isn't known." },
  W282: { by: "review", note: "For large bold text, lines that start with a bullet or a number, and `br()` twice in a row." },
  W283: { by: "review", note: "For radio buttons with one `name`, and a `fieldset()` with nothing that names it." },
  W284: { by: "review", note: "For labels and `ariaLabel`s written in the source." },
  W285: { by: "review", note: "For the types `email` and `tel`, and common names of fields." },
  W286: { by: "review", note: "English only." },
  W287: { by: "review", note: "For elements that only hold text, with no handler, role or scrolling." },
  W288: { by: "review", note: "For a timer under five seconds that nothing stops." },
  W289: { by: "review", note: "A list of common titles." },
  P301: { by: "check", note: "Anywhere in your code. A key deleted through a variable, or covered only by an index signature, isn't reported: those objects are dictionaries already." },
  P302: { by: "check", note: "In an effect's or computed's own body, for reads that run on every iteration. A read in a branch, or in a function the loop calls, isn't reported, and neither is any read when something the loop runs could write a signal." },
};

const BY_LABEL = { compiler: "Compiler", check: "`fia-analyzer`", review: "`fia-analyzer`, to review", audit: "Audit", runtime: "Run time" } as const;

const errorsPage = readFileSync(resolve(import.meta.dir, "../docs/content/errors.md"), "utf8");
const ownSource = readFileSync(import.meta.path, "utf8");
const checkSource = ["analyzer", "query-rules"].map((name) => readFileSync(resolve(import.meta.dir, `analyzer/${name}.test.ts`), "utf8")).join("\n");
const reviewSource = readFileSync(resolve(import.meta.dir, "analyzer/review.test.ts"), "utf8");
const auditSource = readFileSync(resolve(import.meta.dir, "a11y/audit.test.ts"), "utf8");

describe("every error code is classified, and the errors page says the same", () => {
  test("GATES lists exactly the codes on the errors page", () => {
    const documented = [...errorsPage.matchAll(/^### ([EWP]\d{3})$/gm)].map((m) => m[1]!);
    expect(Object.keys(GATES).sort()).toEqual(documented.sort());
  });

  test('the "What catches each code" table matches GATES', () => {
    const rows = new Map<string, { by: string; note: string }>();
    for (const m of errorsPage.matchAll(/^\| \[([EWP]\d{3})\]\(#[ewp]\d{3}\) \| ([^|]+?) \| (.*?) \|$/gm)) {
      rows.set(m[1]!, { by: m[2]!, note: m[3]! });
    }
    for (const [code, gate] of Object.entries(GATES)) {
      expect({ code, ...rows.get(code) }).toEqual({ code, by: BY_LABEL[gate.by], note: gate.note });
    }
  });

  test("every compiler-caught code has a witness the types reject; every code has a witness", () => {
    for (const [code, gate] of Object.entries(GATES)) {
      if (gate.by === "check") {
        expect(checkSource.includes(`test("${code}: `) || checkSource.includes(`describe("${code}: `), `${code} has no fia-analyzer test in analyzer/analyzer.test.ts or query-rules.test.ts`).toBe(true);
        continue;
      }
      if (gate.by === "review") {
        expect(reviewSource.includes(`test("${code}: `), `${code} has no test in analyzer/review.test.ts`).toBe(true);
        continue;
      }
      if (gate.by === "audit") {
        expect(auditSource.includes(`test("${code}: `), `${code} has no audit test in a11y/audit.test.ts`).toBe(true);
        continue;
      }
      const start = ownSource.indexOf(`test("${code}: `);
      expect(start, `${code} has no witness test`).toBeGreaterThan(-1);
      const end = ownSource.indexOf('\ntest("', start + 1);
      const body = ownSource.slice(start, end === -1 ? undefined : end);
      expect(body.includes(`[Fia ${code}]`), `${code}'s witness doesn't check the runtime code`).toBe(true);
      expect(body.includes("@ts-expect-error"), `${code}'s witness ${gate.by === "compiler" ? "needs" : "must not have"} @ts-expect-error`).toBe(gate.by === "compiler");
    }
  });
});

// =============================================================================
// Witnesses. A "compiler" witness marks its throwing line as an expected type
// error: test:types proves the types reject it, and the test proves the
// runtime throws the same code for it.
// =============================================================================

test("E001: writing a read-only signal", () => {
  const count = $(0);
  // @ts-expect-error a read-only signal has no setter
  expect(() => { count.value = 1; }).toThrow("[Fia E001]");
});

test("E002: writing a read-only store key", () => {
  const user = $({ name: "Ada", age: 36 });
  // @ts-expect-error the key wasn't opted in
  expect(() => { user.age = 37; }).toThrow("[Fia E002]");
  const tags = $({ list: ["a"] });
  // @ts-expect-error an array under a read-only key is readonly
  expect(() => tags.list.push("b")).toThrow("[Fia E002]");
});

test("E003: deleting a read-only store key", () => {
  const user = $({ name: "Ada", nickname: "ada" as string | undefined });
  // @ts-expect-error a read-only key can't be deleted
  expect(() => { delete user.nickname; }).toThrow("[Fia E003]");
});

test("E004: Match with a value it has no case for", () => {
  type Status = "idle" | "busy";
  const status = $(Mut<Status>("busy"));
  expect(() =>
    render(() => {
      // @ts-expect-error "busy" has no case, and there's no "_"
      Match(status, { idle: () => p("Ready") });
    }),
  ).toThrow("[Fia E004]");
});

test("E101: mount on a selector that matches nothing", () => {
  const res = mount(() => div(), "#missing");
  expect(res.ok).toBe(false);
  if (!res.ok) expect(res.error.message).toContain("[Fia E101]");
});

test("mount and Portal reject an element lookup that may be null (the note on E101 and E103)", () => {
  const target = document.getElementById("missing");
  // @ts-expect-error HTMLElement | null: check for null first
  expect(() => mount(() => div(), target)).toThrow();
  // @ts-expect-error Element | null
  expect(() => render(() => Portal(document.querySelector("#missing"), () => p("x")))).toThrow();
  if (target !== null) mount(() => div(), target); // ✅ narrowed
});

test("E102: mount on something that isn't an HTMLElement", () => {
  const chart = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  // @ts-expect-error an SVG element is not an HTMLElement
  expect(() => mount(() => div(), chart)).toThrow("[Fia E102]");
});

test("E103: Portal on a selector that matches nothing", () => {
  render(() => {
    const res = Portal("#missing", () => p("x"));
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.message).toContain("[Fia E103]");
  }).dispose();
});

test("E104: renderToString with no DOM", () => {
  const had = Object.getOwnPropertyDescriptor(globalThis, "document")!;
  Object.defineProperty(globalThis, "document", { value: undefined, configurable: true, writable: true });
  try {
    const res = renderToString(() => p("x"));
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.message).toContain("[Fia E104]");
  } finally {
    Object.defineProperty(globalThis, "document", had);
  }
});

test("E105: fia build with no entry file", async () => {
  const dir = mkdtempSync(join(tmpdir(), "fia-e105-"));
  try {
    const res = await build({ bun: Bun, cwd: dir });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.message).toContain("[Fia E105]");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("E106: fia build when main.ts throws while prerendering", async () => {
  const dir = mkdtempSync(join(tmpdir(), "fia-e106-"));
  try {
    writeFileSync(join(dir, "main.ts"), `throw new Error("window.matchMedia is not a function");`);
    const dom = { register: () => {}, unregister: async () => {} };
    const res = await build({ bun: Bun, dom, cwd: dir });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.message).toContain("[Fia E106]");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("E107: fia build when the page has accessibility problems", async () => {
  const dir = mkdtempSync(join(tmpdir(), "fia-e107-"));
  try {
    writeFileSync(join(dir, "main.ts"), `import { body, p } from "${resolve(import.meta.dir, "mod.ts")}";\nbody(() => p("No heading"));`);
    const dom = { register: () => {}, unregister: async () => {} };
    const res = await build({ bun: Bun, dom, cwd: dir });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.message).toContain("[Fia E107]");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("W002: fia dev when the system has no file watcher left", async () => {
  const dir = mkdtempSync(join(tmpdir(), "fia-w002-"));
  try {
    writeFileSync(join(dir, "main.ts"), "");
    const warnings: string[] = [];
    const bun: BuildRuntime = {
      build: (options) => Bun.build(options),
      write: (path, data) => Bun.write(path, data),
      file: (path) => Bun.file(path),
      // What Bun throws when no inotify instance is left
      serve: (options) => {
        if (typeof options.development === "object" && options.development.hmr) {
          throw new Error("Failed to start the file watcher of the development server: EMFILE");
        }
        return Bun.serve({ ...options, port: 0 });
      },
    };
    const started = await dev({ bun, cwd: dir, warn: (m) => void warnings.push(m) });
    expect(started.ok).toBe(true);
    if (started.ok) started.value.stop();
    expect(warnings[0]).toStartWith("[Fia W002]");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("W001: Each with a duplicate key", () => {
  const warnings: string[] = [];
  const warn = console.warn;
  console.warn = (message: string) => warnings.push(message);
  try {
    const rows = $(Mut([{ id: 1 }, { id: 1 }]));
    const view = render(() => Each(rows, (row) => li(String(row.id)), (row) => row.id));
    view.dispose();
  } finally {
    console.warn = warn;
  }
  expect(warnings.join("\n")).toContain("[Fia W001]");
});

test("W105: a children callback after text on an interactive element", () => {
  const codes: string[] = [];
  const stop = enableDiagnostics({ onWarning: (d) => codes.push(d.message), a11y: false });
  try {
    const view = render(() => {
      // @ts-expect-error after text, a function is the click handler
      button("Save", (_el: HTMLButtonElement, _onMount: (fn: () => void) => void) => span("!"));
    });
    view.dispose();
  } finally {
    stop();
  }
  expect(codes.join("\n")).toContain("[Fia W105]");
});

test("W107: Show over a condition that reads no signals", () => {
  const codes: string[] = [];
  const stop = enableDiagnostics({ onWarning: (d) => codes.push(d.message), a11y: false });
  const config = { compact: true };
  try {
    const view = render(() => Show(() => config.compact, () => p("Compact view")));
    view.dispose();
  } finally {
    stop();
  }
  expect(codes.join("\n")).toContain("[Fia W107]");
});

test("W108: hydrating server HTML the client renders differently", () => {
  const codes: string[] = [];
  const stop = enableDiagnostics({ onWarning: (d) => codes.push(d.message), a11y: false });
  const host = document.createElement("main");
  const rendered = renderToString(() => div(() => p("light")));
  if (!rendered.ok) throw new Error(rendered.error.message);
  host.innerHTML = rendered.value;
  document.body.appendChild(host);
  try {
    hydrate(() => div(() => p("dark")), host)();
  } finally {
    stop();
  }
  expect(codes.join("\n")).toContain("[Fia W108]");
});

test("W112: a button with no handler or wrapping context", async () => {
  const codes: string[] = [];
  const stop = enableDiagnostics({ onWarning: (d) => codes.push(d.message), a11y: false });
  const view = render(() => button("Save"));
  try {
    await new Promise((r) => setTimeout(r, 150));
  } finally {
    stop();
    view.dispose();
  }
  expect(codes.join("\n")).toContain("[Fia W112]");
});

/** The first message the accessibility audit gives for a rendered UI. */
function audited(ui: () => unknown): string {
  const view = render(ui);
  try {
    return audit(view.container)[0]?.message ?? "";
  } finally {
    view.dispose();
  }
}

test("W207: html() without a language", () => {
  const lang = document.documentElement.getAttribute("lang");
  document.documentElement.removeAttribute("lang");
  try {
    // @ts-expect-error lang is required
    html({});
    const message = audit(document).find((v) => v.code === "W207")?.message;
    expect(message).toContain("[Fia W207]");
  } finally {
    if (lang !== null) document.documentElement.setAttribute("lang", lang);
  }
});

test("W220: a positive tabIndex", () => {
  // @ts-expect-error tabIndex is 0 or -1
  expect(audited(() => button("Go", { tabIndex: 3 }))).toContain("[Fia W220]");
});

test("W226: autoplay with sound", () => {
  // @ts-expect-error autoplay needs muted
  expect(audited(() => video({ src: "/a.mp4", autoplay: true }, () => track({ kind: "captions", src: "/a.vtt" })))).toContain("[Fia W226]");
});

test("W208: a lang that isn't a language tag", () => {
  // @ts-expect-error a language and a region are joined by a hyphen
  expect(audited(() => p("Bonjour", { lang: "fr_FR" }))).toContain("[Fia W208]");
});

test("W230: an autocomplete browsers don't know", () => {
  // @ts-expect-error the field is called "email"
  expect(audited(() => input({ ariaLabel: "Email", autocomplete: "e-mail" }))).toContain("[Fia W230]");
});

test("W215: a role ARIA doesn't have", () => {
  // @ts-expect-error there is no such role
  expect(audited(() => div({ role: "buton" }, () => p("x")))).toContain("[Fia W215]");
});

test("W216: a role without the state it requires", () => {
  // @ts-expect-error a checkbox needs ariaChecked
  expect(audited(() => div({ role: "checkbox", ariaLabel: "Agree", tabIndex: 0 }))).toContain("[Fia W216]");
});
