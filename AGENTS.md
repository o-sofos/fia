# AGENTS.md

This file provides guidance to any AI coding agent working in this repository, regardless of model or vendor (Claude, GPT/Codex, Gemini, Llama, Mistral, or others) and regardless of tool (CLI, IDE extension, or web agent). Tool-specific notes live in CLAUDE.md and in `.claude/`; everything a model needs to work on this codebase is in this file.

## Repository purpose

Fia (`@fia/core` on JSR) is a zero-dependency, type-safe reactive UI library: fine-grained signals + direct DOM manipulation, no VDOM, no JSX, no compiler. The library ships as TypeScript source (JSR publishes `src/` directly; there is no build step for the library itself). Bun is the runtime for everything — dev server, tests, bundling, benchmarks.

## Never `any`

No agent ever writes `any` in this repository: not `: any`, not `as any`, not `any[]` or `Bench<any>`, not in tests, scripts, benchmarks, demos or the starter template. Implicit `any` counts too: an untyped parameter, or a type that degrades to `any` because an import doesn't resolve. Use the real type; use `unknown` and narrow it; in a test that deliberately feeds a value past the types, use `as never` or `// @ts-expect-error` on the line (which must then fail). A type error is a design message, the way a Rust compiler error is: fix its cause, never silence it. `bun run check:escapes` fails on any `any` anywhere in the repo, with no budget (the same goes for `// @fia-allow`, which switches off an accessibility rule), and every tsconfig is `strict`.

If your editor shows implicit `any` in `create-fia/template/`, its `node_modules` isn't linked: run `bun run link:template` (`bun install` does it too).

## Commands

| Task | Command |
|---|---|
| Dev server (port 4000, HMR) | `bun run dev` |
| Run all tests | `bun run test` (= `bun test src/core src/testing`) |
| Run a single test file | `bun test src/core/elements/elements.test.ts` |
| Run tests matching a name | `bun test src/core -t "should create empty element"` |
| Type-check (lib + tests + tooling) | `bun run test:types` — incremental; ~1–5s warm, ~100s cold |
| Coverage gate (totals vs coverage-thresholds.json) | `bun run test:coverage` (`--update` ratchets up) |
| Deep fuzz (property tests ×20) | `bun run test:fuzz` · replay: `FIA_FUZZ_SEED=<seed> FIA_FUZZ_RUNS=1 bun test -t "<name>"` |
| Benchmarks | `bun run bench` · A/B vs HEAD: `bun run bench:ab` · vs any ref: `bun run bench --against <ref>` |
| Bundle size budgets (gzip, size-limits.json) | `bun run size` (`--update` to accept growth) |
| Tree-shaking guard | `bun run check:pure` |
| Type escapes: no `any` anywhere in the repo; budget for `as unknown as` and `@ts-` in src/core (type-escapes.json) | `bun run check:escapes` (`--list` shows each, `--update` lowers) |
| Publish dry run: what JSR would refuse, such as an export without an explicit type; lists the files that would ship | `bun run check:publish` |
| `fia-analyzer` over the repo's own apps (docs site, demos, playground, examples, template; `fia-analyzer.json` lists them): timing, event, structure, speed and accessibility mistakes at compile time | `bun run check:fia` (`--fix`, `--help`) |
| Starter template (create-fia/: scaffold, then the app's type-check, tests and build against this checkout) | `bun run check:template` |
| VS Code extension (vscode-fia/: tests against TS 7.1's language server, bundle, .vsix contents, version = jsr.json) · keep the .vsix for publishing | `bun run check:vscode` · `bun run package:vscode` |
| Agent evals: references pass the hidden checks (gate) · score an agent | `bun run check:evals` · `bun run eval --agent '<cmd with {prompt}>'` (see evals/README.md) |
| Numbers for a release: plants mistakes in the evals' apps and counts what is caught before they run (writes evals/numbers/<version>.json and the tables in src/docs/content/measured.md; about a minute) | `bun run measure` · a released version: `bun run measure --ref v<version>` |
| Docs site: preview with live reload (port 4001) | `bun run dev:docs` |
| Docs site: rebuild docs/ (commit the result) | `bun run build:docs` |
| Docs gate (samples type-check, links, API coverage, docs/ fresh, this version's numbers measured, site passes the accessibility audit) | `bun run check:docs` |
| Docs site accessibility only (every page, both themes, WCAG 2.2 AA) | `bun run check:a11y` |
| Link the starter template to this checkout, for editors (also runs on `bun install`) | `bun run link:template` |
| Fia against other frameworks in Chrome, about an hour (writes bench/frameworks/results.json, which the landing page shows; see bench/frameworks/README.md) | `bun run bench:frameworks` |

Note: tsconfig.json loads no Bun types (`"types": []`), so library and browser code can't use Bun APIs by accident. It excludes `**/*.test.ts`, `src/testing/setup.ts` and `src/examples`, but includes the published harness (`src/testing`, so it stays runner-agnostic); `tsconfig.tests.json` type-checks the excluded files with Bun types (this is what makes `@ts-expect-error` in `*.types.test.ts` a gate — `bun test` strips types), and `tsconfig.tools.json` covers `bench/`, `scripts/` gates and `.claude/hooks/`. `test:types` runs all three, plus `vscode-fia/tsconfig.json` (the extension, VS Code types only) and `vscode-fia/tsconfig.test.json`.

CI (`.github/workflows/ci.yml`, every push/PR): types, tests+coverage, size, check:pure, check:escapes, check:publish, check:fia, check:docs, check:template, check:evals, check:vscode; a deep-fuzz job with a random seed (printed in the job summary); an informational A/B bench vs the base ref.

## Publishing

Push a `v*` tag → GitHub Actions (`.github/workflows/publish.yml`) runs `tsc --noEmit`, `bun test`, then `bunx jsr publish`. **The published version lives in `jsr.json`** — bump it there (package.json's `version` is not what JSR publishes and has drifted). `jsr.json` exposes the same entry points as package.json (`.`, `./signals`, `./elements`, `./control`, `./svg`, `./dev`, `./a11y`, `./devtools`, `./server`, `./analyzer`, `./check` (its old name), `./build`, `./testing`); keep the two in sync, and add a new one to `ENTRY_POINTS` in `scripts/docs/api.ts` so the docs gate covers it. The docs site shows jsr.json's version, so a bump needs `bun run build:docs` too, after `bun run measure`, which measures the new version for the "What is caught, measured" page. Its `publish.include` allowlist ships only `src/core`, `src/testing` and the README, minus `*.test.ts` and `src/testing/setup.ts`; check with `bun run check:publish`. Pushing the tag publishes irreversibly, so it needs the maintainer's go-ahead. A release isn't done at the push: watch the publish run to the end, confirm on JSR that the version is live and the package score is still 100%, and write the GitHub release notes for users (upgrade notes first). `.claude/skills/release/SKILL.md` walks through it.

## Architecture

All library code is in `src/core/`. Everything else (`src/docs`, `src/examples`, `src/playground`, `dev.ts`, `scripts/`) consumes it.

### Reactivity (`src/core/reactivity/reactivity.ts`)

The heart of the library. One polymorphic function `$` (aliased as `signal`) dispatches on its argument:

- `$(primitive)` → **read-only** `Signal<T>` — immutable by default; writing throws
- `$(Mut(primitive))` → `WritableSignal<T>` (`.value` setter or call-as-function to write)
- `$(() => ...)` → computed `Signal` with version-based dirty checking (lazy recompute on read)
- `$(object)` → Proxy-based `ReactiveStore` with per-property `ReactiveNode` tracking — shallowly **immutable by default**; strictly-immutable stores are frozen
- `$(object, "key1", "key2")` → store with only those keys mutable; `$(Mut(object))` → fully mutable store; `Mut()`-wrapped individual properties become mutable

**Immutable-by-default is a deliberate design pillar** (see README "Immutability") enforced both at the type level (readonly/`Widen`/`Readable` mapped types) and at runtime (Proxy set/delete traps, `Object.freeze`). Don't add mutation paths that bypass it. `store.$raw` is the escape hatch.

Effects are `$e(fn)` (returns a dispose function); `batch(fn)` coalesces effect runs; `signal.peek()` reads without tracking. Dependency tracking is the standard active-subscriber pattern (`track`/`trigger`) with SolidJS-style subscriber cleanup before each re-run. Hot paths deliberately use arrays instead of Sets/Maps — this file is performance-tuned; keep allocations minimal.

### Execution context (`src/core/context/context.ts`)

A module-level LIFO stack of parent contexts (anything with `appendChild`). Element factories append themselves to the current top of stack; a `children` callback pushes the new element, runs, and pops. This is how nesting works without JSX — falls back to `document.body` when the stack is empty. `fragment()` batches many siblings into one DOM insertion. Control-flow components push DocumentFragments/comment anchors as contexts. Tests must drain this stack in `beforeEach` (see existing tests).

### Elements (`src/core/elements/`)

`elements.ts` exports one factory per HTML tag, each created by a factory-of-factories (`ElementFactory`, `TextElementFactory`, `InteractiveElementFactory`, `VoidElementFactory`, plus specialized `AnchorElementFactory`/`ImgElementFactory`). The unified call convention across all elements:

```ts
el()                       // empty
el({ props })              // props only
el(() => { ... })          // children callback
el({ props }, () => {})    // props + children
```

Text/interactive elements add overloads for text content, signals as content, and shorthand handlers (e.g. `button("Save", onClick)`, on `button`/`summary`/`option`/`optgroup` only); `a(href, text)` takes the href first. Signals passed as content or prop values are bound reactively via effects. Prop application (`applyProps`/`assignProp`/`applyStyle`/`applyClass`) handles the property-vs-attribute distinction (`PROP_TO_ATTR` map).

### Requests (`src/core/result/fetch.ts`)

`fetchJson(url, shape, options)` and `fetchOk(url, options)`, exported from `fia/result` and `fia`: `fetch()` as a `Result`. The error type holds only what can happen to that call (no `aborted` without a `signal`), status codes are literals (`HttpErrorStatus`, IANA's registry, with `"other"` for the rest), and `errors: { 422: shape }` types an API's own error bodies. `fetch.types.test.ts` is the gate for all of it. Whether a signal was aborted is asked of the signal, never of what was thrown, before the answer and while reading its body. In apps, docs and the template, `fetch()` itself is `W126`.

### Errors (`src/core/errors.ts`)

Every thrown error and logged warning goes through `fiaMessage(code, message)`: `[Fia E###]`/`[Fia W###]`, what went wrong, how to fix it, and a link to the code's entry on the errors page (`src/docs/content/errors.md`). A new error gets the next free code and a `### E###` entry in the same change; `check:docs` fails otherwise. It also gets a row in the errors page's "What catches each code" table and a witness test in `src/core/soundness.codes.test.ts`, which fails until both exist. Prefer making the mistake a compile error: a "Compiler" witness puts the throwing line under `@ts-expect-error`, so `test:types` proves the types reject it and the test proves the runtime throws the same code. Mark a code "Run time" only when no type can see its cause (the DOM, the component tree, the environment), and say why in the note. Write the fix as something to change where the state is declared, since that's where agents and people act on it.

**Every element export carries a `/*#__PURE__*/` annotation** — this is what makes tree-shaking work (20–24% bundle reduction, see TREE_SHAKING_RESULTS.md). New element exports must keep this pattern, and `package.json` declares `sideEffects: false` — don't introduce module-level side effects in `src/core`.

### Events (`src/core/events/events.ts`)

Global event delegation: one `document`-level listener per event type in `DELEGATED_EVENTS`, handlers stored in a `WeakMap<Element, ...>`, bubbling simulated manually (with `currentTarget` patched via `defineProperty`). Non-delegated events fall back to native `addEventListener`.

### Control flow (`src/core/control/control.ts`)

`Show`, `Each`, `Match` — each drops a comment-node anchor into the current context and re-renders via `$e`. `Each` does keyed reconciliation: automatic stable keys (objects get identity-based ids, unique primitives key by value), with an optional third `keyFn` argument for duplicates/DB ids. `each-optimized.ts` and `reconcile.ts` hold an alternative keyed implementation and the list-diffing algorithm. Philosophy (from README): use plain `if`/`forEach` for static structure; `Show`/`Each` are only for *reactive* DOM updates.

### Type-only layers

`src/core/css/` (branded CSS value types, per-property typing), `src/core/attributes/` (per-element HTML attribute types), and `src/core/a11y/aria.ts` are almost entirely type-level — they exist for autocomplete/safety and must not add runtime weight.

### Accessibility audit (`src/core/a11y/audit.ts`)

The `fia/a11y` entry: a WCAG 2.2 rule engine over rendered DOM (`audit`, `accessibleName`, `contrastRatio`, `A11Y_RULES`). Each rule has a `W2xx` code with an entry on the errors page. `fia/dev`'s `enableDiagnostics()` runs it after DOM changes (MutationObserver, debounced) and `fia/testing`'s `expectAccessible()` asserts on it. It must never be imported from `mod.ts` or another production entry: accessibility checking costs production bundles nothing. A new rule gets the next free `W2xx` code, a row in the table in `src/docs/content/guide/accessibility.md`, an errors-page entry, and a failing and a passing case in `audit.test.ts`. The keyboard rule reads Fia's delegated-handler map through `hasHandler` in `events.ts`.

### Compile-time check (`src/core/analyzer/analyzer.ts`)

The `fia/analyzer` entry (fia-analyzer) finds, at compile time, the mistakes that type-check but misbehave because of *when* code runs: an effect nothing owns (W101) and an element with no parent (W103), both from `strays.ts`, on the `Stray` calls the interpreter notes: it keeps what the code it runs doesn't have, and why, in `missing`, and `strays.fuzz.test.ts` holds both to the runtime's own checks, a write in a computed (W102), a signal, computed or store property read once while rendering and shown, or used to decide what is shown (W104), an effect writing what it reads (W106). It also reports code that works but is measurably slow: `delete` of a declared property (P301), and a signal or store property read on every iteration of a loop or array callback in an effect or computed that never writes it (P302). A performance rule needs a measured slowdown in V8 and the reason in its errors-page entry; most deopts depend on run-time values, so don't add rules the source can't prove. It walks the AST and asks TypeScript 7's compiler API for types (7.0's `typescript/unstable/async` or 7.1's `typescript/async`: `TsApi` is a union, and `analyzer.types.test.ts` proves both real APIs fit, with 7.1 installed as the dev-only alias `typescript-7-1`): a call is Fia's when its callee's type symbol is one of Fia's functions or a `*ElementFactory` interface (which also finds Fia's globals in docs samples), and a value is a signal when its type is `WritableSignal`. Fia imports nothing from TypeScript: the caller passes the API and its `SyntaxKind` enum, typed structurally in analyzer.ts (TS 7 renumbered `SyntaxKind`, so never hard-code kinds). `check:docs` runs it on every docs sample too, minus the module-scope rules (samples are fragments of a component). `W1xx` and `P3xx` rules report only what the source proves (no false positives); `fia/dev` catches the rest at run time. The accessibility rules (`W2xx`) are strict: each is *proven*, a *violation* or *unproven*, and the last two are errors (`accessibility: "proven"` drops the unproven ones). A strict rule must still pass correct code as people write it: run it over the repo's apps, and if it mostly flags correct code, make it proven-only. What a component renders is worked out by a small abstract interpreter: `tree-file.ts` reads a file's types and symbols (all the async compiler requests, batched, cached per type), `render-tree.ts` runs its functions on those values and returns a tree of elements, branches, repeats and opaque parts, running a component again for each call with that call's arguments and callbacks, and `tree-rules.ts` checks W113, W114, W210, W223 and W235 on the tree. A finding is about two elements, and is reported where their call paths split. `render-tree.fuzz.test.ts` generates programs and checks that the DOM they render is one the tree allows, and that the tree isn't vague; a language feature or Fia function the interpreter learns goes into its generator. `tags.test.ts` checks every element function's tag. Events (W112, W115–W121) are followed on the same tree by `event-rules.ts`: `deliver()` is Fia's dispatch (native listeners first, then the delegated ones from `document`; SVG handlers are native; portals bubble by DOM position), `event-data.ts` holds the facts per event type, `selectors.ts` matches a handler's selectors against the tree, and `Interpreter.trace()` runs a handler to see what it stops and asks for. `events.fuzz.test.ts` compares it with real dispatch, so a change to `events.ts` that alters who hears an event must change `deliver()` too. W104 is on the tree too (`stale.ts`): each `Value` carries the reads it was made from (`Read`), which the interpreter adds only in `render` mode (`Mode`: an effect or a computed reads again, `untrack()` and a handler read once on purpose), and a `Use` is where such a value ends up: an argument, a condition, a list. An operation the interpreter learns must pass the reads of its operands on (`madeFrom`), and reading from a store goes through `access()`. `stale.fuzz.test.ts` changes the state of random components and holds W104 to what the page then shows. W102 comes from the same runs (`pure.ts`): the interpreter notes each write (`Impure`, in `changes()` and `changedBy()`) while a function Fia runs for its value runs (`Computing`; `as()` ends it for `untrack()`, `root()`, effects and content), leaving out what that function made itself (`own`), and `placeOf()` puts the problem at the write or at the call that leads to it. A new way to write a store goes there. `pure.fuzz.test.ts` compares the state before and after each line of random computeds. What an effect does in which order is in `order.ts`: W106 follows the effect, the functions it calls and the callbacks those run at once, on every path, and reports a write only after a read of the same thing in the same run. Which signal or store key an expression stands for is a `Thing` (by name, parameter, property, or the `id` the interpreter gives each `$()` it evaluates); two expressions that may stand for the same one don't, unless the source says so. P302 reports a read only when nothing the loop runs could write any signal (`flow.ts`). `flow.fuzz.test.ts` runs random effects and holds both to what happens. `checkProject()` also returns the files it checked and the calls the interpreter couldn't follow (`Interpreter.unfollowed`), and throws when a project has no files to check: the check never skips something in silence. The accessibility rules are in `a11y.ts`, on names computed by `names.ts`; `structure.ts` holds the ones about roles, ids, landmarks and the page. Strings carry a `form`: `item-${i}` is `item-` and `ANY_NUMBER`, so ids, classes and selectors with a part known at run time still compare (`meet()` in `selectors.ts`). `query-rules.ts` holds W124: `Lookups` collects every element any page, handler or unused function of the project can create (`renderCuts()` follows a component used inside itself), what code changes later (`changesOf()`), and why there may be more (`Unchecked`: an HTML file, `innerHTML`, a package); a lookup nothing matches is reported, or listed in `CheckReport.lookups` when there may be more. The `pages` option gives it the HTML files. `query.fuzz.test.ts` runs random pages in every state and holds W124 to what they show, both ways. `class-rules.ts` holds W123, and W125 (the DOM's own lookups) goes with `strictErrors`. All three look at the whole project, so `check:docs` checks samples that show W123 or W124 as projects of their own. `landmarks.fuzz.test.ts` holds W250 there and in the audit to the same answer on random pages. `keyboard.ts` holds the ones about what a mouse can do and a keyboard can't (W219, W221, W244 to W248): `Interpreter.play()` runs a handler in a `Scenario` (the element the event starts on, the key pressed) and lists its `Act`s (what it writes, calls or focuses), and each change a pointer makes must also be one a key, focus or a form makes. A new handler pattern it can't follow belongs in `play()`, not in a rule. What a `Catch` renders is an `alt` marked `caught`: its two branches are never there together, and rules about what is *always* there (`usual()`, `thereWith()`) take it that the content doesn't fail. A key handler on `document` or `window` counts only where it can be there with the element: the interpreter notes the branches it is added in (`pageListeners`, `isApart()`), and `TreeRules.stands()` runs a component again with what other code adds to its page (`loads.ts` says which files a page loads together; `page-keys.test.ts` has the cases). Elements made without Fia are in the tree too, marked `made`: `document.createElement()` and what fills it (`create()`, `insert()`, `fill()` in `render-tree.ts`), and strings of HTML, which `markup.ts` parses into elements whose place is in the string (`MarkupSpot`). `fork()`/`branch()`/`join()` give each branch of an `if` the elements as they were, and put the outcomes together. `markup.fuzz.test.ts` compares all of it with the DOM. `page-file.ts` finds the `index.html` an app is mounted into through `readFile`, and puts the app in the element `mount()` names; `checkPage()` reports what is wrong in the file itself. `state.ts` holds the ones about what people are told when the page changes (W253 to W258): `play()` and `valueWhen()` take a `Given`, a value a signal is taken to have, so a rule runs a click with the signal on and off and compares what each attribute, `Show` and text gives. `limits.ts` holds the ones about time, movement and surprises (W259 to W261, W263 to W265): the interpreter lists the timers a render starts (`Interpreter.timers`), an `Act` says which timer it waited for (`after`) and whether it always happens (`sure`), and a timer that something other than `onCleanup` can clear is left alone. Both files use `state-model.ts`: what a signal's value shows, hides and says. They report only what is proven, and stay quiet when the component moves focus in any way. `state.fuzz.test.ts` compares W253 with rendered, clicked components. What CSS does is in `look.ts` (W222, W224, W252, endless animations for W261, and W266 to W275), on four files: `css.ts` parses a stylesheet or a `style()` text, `stylesheets.ts` finds which CSS files apply to which source file (imports, `link()`, `@import`, read with the caller's `readFile`), and `cascade.ts` (`Cascade`) answers what an element's property computes to at rest, under the pointer and with focus, in light and dark mode. It answers *unknown* rather than guess: for a class no known stylesheet mentions, an unreadable file, `@supports` or `@container`. A new rule about looks asks `Cascade`, never the `style` prop. A mistake in a CSS rule is reported once per file (`Finding.once`). `cascade.fuzz.test.ts` compares `Cascade` with happy-dom's computed style on random pages; happy-dom gets the weight of `*`, selector lists, `:is(#id)` and inherited `!important` wrong, so those have direct tests instead. `review.ts` asks what only a person can judge (W276 to W289, listed in `REVIEW`; W288 is in `limits.ts`): only with `review: true`, marked `review` on the problem, never failing a build, and only on words the source fixes. Before adding one, run it over the repo's apps and the docs samples: it must mostly be a fair question. Its tests are in `review.test.ts`. The ARIA vocabulary they share with the audit is `src/core/a11y/aria-data.ts`, on tables that `bun scripts/aria-tables.ts` writes to `aria-tables.ts` from the dated W3C pages (run it by hand for a new edition; `--check` compares). What a caller can still settle (a label around a component, the text it passes) is marked `fromCaller`, and `TreeRules.reports()` puts the error on the calls that don't settle it. A new rule gets a `// W1xx` (or `// P3xx`) fixture line in `analyzer.test.ts`, negative fixtures of correct code next to it, and its row in the errors page's "What catches each code" table. `bun run check:fia` runs it over this repo's apps; scaffolded apps run it in `bun run check` via `create-fia/template/scripts/fia-analyzer.ts`. Both call `run()` in `command.ts`, the `fia-analyzer` command: like `fia/build` it imports nothing outside Fia, so the script passes TypeScript's `API`, `SyntaxKind` and `node:fs/promises`. `config.ts` reads `fia-analyzer.json` (the editor uses the same parser, in `vscode-fia/src/config.ts`), `baseline.ts` the accepted problems, `sarif.ts` writes SARIF, and `mergeSafeFixes()` in `fixes.ts` picks the fixes that can be made together, for `--fix` and the editor's fix-all. Whatever a run leaves out must be in its summary, and a mistake in the settings must stop it. A new code goes into `CheckCode` and `TITLES` in `codes.ts`, and into `REVIEW` in `review.ts` if it is a question: those have the level `review`, are asked only with `"review": true` in the settings, and never fail a run unless `rules` gives them a level. Fia's files are matched by path (`FIA_FILE`) as TypeScript source *or* declaration files: apps that install from JSR's npm layer get `_dist/src/core/**/*.d.ts`, which `check:template` (linked to this checkout) never sees, so the `installed.ts` fixture covers it. A component from a package is followed through the package's summary, `fia-analyzer.components.json` (`summary.ts`): the syntax trees of its files with the facts `tree-file.ts` read about them, without types and comments, so the same interpreter runs it and there is no second description to keep true. `packages.ts` finds it, refuses one for another version, and links `TreeFile.foreign` (what a file imports from packages) to its files, which carry `packaged`: nothing is reported there, what a component leaves to its caller is reported at the app's call, and `Interpreter.lose()` puts what isn't seen inside a package at the call that led there. A node property a rule starts to read goes in `NODE_PROPERTIES`, and a change that an older analyzer would misread raises `FORMAT`; `summary.test.ts`, the fixtures in `analyzer.test.ts` and `render-tree.fuzz.test.ts` hold a summary to what the source gives. `checkFile()` checks one file of a project someone else opened: the VS Code extension's path. Its `CheckCache` (`cache.ts`) keeps each file's facts until its text, or the surface (`surface.ts`: the text without function bodies that can't change a type) of something it imports, changes; `cache.fuzz.test.ts` holds cached and fresh checks to the same answer. Fixes live in `fixes.ts`, by code: `analyzer.test.ts` applies every one to the fixtures and requires that it settles its problem, adds none and compiles. `explain.ts` is what hovers show. `a11y.corpus.test.ts` holds accessibility mistakes people really make, each with what catches it (a code, the types, or a named `gap`), and correct widgets nothing may report. A new accessibility rule starts there, and one that closes a gap changes its line, or the test fails.

### Dev server and build (`src/core/build/build.ts`)

The `fia/build` entry: `dev()`, `build()` and `run()` (the `fia dev` / `fia build` command line) for an app with no HTML file. At the top level, `html()`/`head()`/`body()` (`elements/DocumentElementFactory.ts`) render into the page's own elements, so `main.ts` describes the whole page; `fia/build` writes the page shell to `.fia/index.html` and serves or bundles it with Bun. `build()` prerenders by importing the entry once in a DOM the caller passes (happy-dom's `GlobalRegistrator`) with server rendering on, and marks the head tags it wrote `data-fia-head` so `head()` replaces them in the browser. It runs the accessibility audit on the prerendered page and returns `E107` when it finds something, minus the rules that need layout or colors (`NEEDS_BROWSER`): a new audit rule that does goes in that list. Like `fia/analyzer`, it imports nothing outside Fia: the caller passes `Bun` and the DOM, typed structurally (`BuildRuntime`, `PrerenderDom`), so `tsconfig.json` still loads no Bun types; the template's `scripts/fia.ts` is what proves the real `Bun` fits. The starter template has no `index.html` and uses it for `bun run dev`/`build`.

### Hydration (`src/core/hydration/hydration.ts`)

`hydrate(component, target)` (in `mount.ts`), and `body()` over a body `fia build` marked `data-fia-hydrate`, render over server HTML and adopt its nodes. While one runs, the `hydration` hook in `context.ts` is set (otherwise `undefined`: one check per element, and `mount` alone doesn't bundle the module). Each scope has a cursor: element factories `claim` the next node of their tag and `close` it after their children (they skip `appendChild` for an adopted node), text writes ask `text()` first, control-flow regions claim their markers and hand the content to their first render (`renderFragment(fn, region)`, `Each` items share one cursor), and `fragment()` and SVG children share their parent's. `assignProp` reports each attribute it sets (`attr()`), and server attributes the client never set are removed at close. The first mismatch in a scope warns W108, removes the rest of that scope's server nodes and renders it fresh, so adopted nodes always precede new ones and the normal append/insert paths stay correct. A new element factory or control-flow block must take part the same way; `hydration.fuzz.test.ts` is the gate.

### Entry points

`src/core/mod.ts` (full), `signals.ts` (reactivity only), `elements-entry.ts`, `control-entry.ts`, `svg/svg.ts` (separate namespace; also re-exported from mod.ts with `svg`-prefixed names to avoid HTML collisions), and `src/testing/mod.ts` (the test harness). package.json `exports` maps these to `fia`, `fia/signals`, `fia/elements`, `fia/control`, `fia/svg`, `fia/testing`. If you add a public API, wire it through the appropriate entry point(s).

## Documentation (the official docs)

The docs site (GitHub Pages, https://o-sofos.github.io/fia/) is the user-facing source of truth, and **keeping it current is part of every change**. If a change adds, removes or alters anything a user can observe (an export, a signature, a behaviour, an error message), update the docs in the same change:

1. The **JSDoc** on the declaration. The API reference is generated from it (`scripts/docs/api.ts`), so a new export without JSDoc, or a function or value without an `@example` in it, fails the gate. Exports that aren't public API get `@internal`, with a one-sentence description first and `@internal` on its own line (`/** @internal Text */` reads as no description). JSR scores the package on this, and the gate holds it at 100%: every export (element factories and `@internal` ones included) has a description, every entry point starts with an `@module` doc, and every type declared in an entry file has JSDoc.
2. The **guide page** in `src/docs/content/` that owns the topic, plus any tutorial step, demo (`src/docs/demos/`), example or best-practice entry that uses it.
3. **`bun run build:docs`**, and commit `docs/` with the change.

How the site is built:

- `src/docs/content/*.md`: every page as Markdown; `src/docs/content/pages.ts` lists them in sidebar order. Pages link to each other with relative `.md` paths, so they also read correctly on GitHub.
- `src/docs/demos/*.ts`: live demos embedded with `:::demo <name>`, type-checked like library code and shown with their source.
- `src/docs/page.ts`: the page around the site (head tags, `#app`, what shows without JavaScript), written in Fia too. `scripts/build-docs.ts` renders it to `docs/index.html` with `renderToString`.
- `src/docs/ui`, `src/docs/lib`: the site itself, written in Fia (Markdown renderer, hash router, search, layout). `scripts/build-docs.ts` bundles it into `docs/` and injects facts from the repo (`__SITE__`: version from jsr.json, size budgets, the extracted API, demo sources). It also writes `docs/llms.txt` and `docs/llms-full.txt` for coding agents.
- `bun run check:docs` (CI, stop hook) fails when: a `ts` sample doesn't type-check (fences marked `nocheck` are skipped; lines ending in `// @hide` and `// @ts-expect-error` are checked but not shown) or fails `fia-analyzer` (a deliberate mistake ends its line with `// ❌ W104: why`, and must then be reported), a link or `:::demo` is broken, a page isn't listed, a public export lacks JSDoc (or, for functions and values, an `@example`) or isn't mentioned in any guide, any export has an empty description, an entry point has no `@module` doc, or `docs/` differs from a fresh build.

README.md is the short package overview for GitHub and JSR. It links into the site; don't grow a second copy of the docs there. Full recipe: `.claude/skills/update-docs/SKILL.md`.

## Starter template (`create-fia/`)

The `create-fia` npm package (`bun create fia my-app`): `index.js` (plain ESM, runs under Node and Bun) copies `template/` and fills in `{{name}}` and `{{fiaVersion}}`. Its version must equal jsr.json's, and `template/AGENTS.md` must contain the agent snippet from `src/docs/content/agents.md` verbatim; `check:template` enforces both and runs the scaffolded app's gates against this checkout. Dotfiles ship as `_gitignore`/`_npmrc` because npm drops them from packages.

## VS Code extension (`vscode-fia/`)

`fia-analyzer` as you type. TypeScript 7 has no tsserver plugins, so the extension asks TypeScript 7's VS Code extension (`TypeScriptTeam.native-preview` ≥ 1.1) for an API session on its language server (`onLanguageServerInitialized` hands an SDK: `importModule`, `initializeAPIConnection`), connects with `API.fromLSPConnection`, and runs `checkFile()` on the server's snapshot, which holds unsaved text. Pass the file in `getCurrentLanguageServerSnapshot({ openFiles: [file] })`: without it the server applies the editor's latest changes only at its next LSP request. It needs TypeScript 7.1+ as the editor's version: 7.0's sessions don't follow edits. It passes the previous snapshot as the base of the next, so unchanged files aren't sent again. `src/session.ts`, `src/diagnostics.ts` and `src/ts7.ts` use no VS Code API; `src/extension.ts` is the glue. Tests start the real 7.1 language server (`test/lsp-server.ts`) and drive `activate()` against a fake `vscode` module (`test/fake-vscode.ts`). It bundles this checkout's `analyzer.ts` (`check:vscode` builds `dist/extension.js` with Bun and packages it with vsce); its version equals jsr.json's, and publishing (Marketplace + Open VSX) is step 9 of the release skill.

## Dev server & sandbox

`bun run dev` runs `dev.ts`, which serves `src/example.ts` on port 4000 with Fia's own dev server (`fia/build`), so a change to `dev()` can be tried here. There is no `index.html`: `src/example.ts` describes the page with `html()`, `head()` and `body()`, and `src/playground/index.ts` is another such page. Use `src/playground/` as the scratch area for manual testing; `src/examples/` holds the larger demo pages.

## Tests

`bun:test` with happy-dom, via the harness in `src/testing/` (published as `@fia/core/testing`, so app authors get the same fixtures; keep it free of Bun APIs, only `setup.ts` may use them). `bunfig.toml` preloads `src/testing/setup.ts`, which registers happy-dom, resets the DOM + execution-context stack before **every** test, and **fails any test that leaves the runtime dirty** (unbalanced push/pop, open batch, queued effects, leaked tracking/owner scope). New test files need no setup boilerplate.

Fixtures (`import { ... } from "../../testing/mod"`):

- `render(() => ui)` → `{ container, dispose, text, html, get, query, all }`. Runs the UI under a root owner so `dispose()` tears down every binding.
- `fire.click/input/change/keydown/submit/...` — bubbling events that reach Fia's document-level delegation.
- `trackLeaks()` / `expectNoLeaks(fn)` — records every effect/computed created (via the internal `setDevHook` in reactivity.ts) and reports any still subscribed after disposal, with creation stacks. Create long-lived signals *before* starting the tracker.
- `checkProperty(name, { generate, check, shrink, show })` + `rng`/`shrinkArray`/`shrinkInt` — seeded property tests with greedy shrinking; failures print a replay command. Name such tests with "property" (CI's deep fuzz selects them with `-t property`). Existing: `reactivity/tests/graph.fuzz.test.ts` (DAG vs eager model), `control/each.fuzz.test.ts` (keyed reconciliation vs array model).

When a property fails: replay the seed, decide library bug vs model bug, add a focused regression test, then fix (full procedure: `.claude/skills/fuzz-repro/SKILL.md`).

## Before finishing a change (any agent)

Run these yourself before reporting a change as done. They are the same gates the automation in `.claude/` enforces, and they are plain shell commands any agent can run:

- `bun run test:types` — type-check lib, tests and tooling
- `bun run test` — unit and harness tests (add `bun run test:coverage` if you touched `src/core`)
- `bun run size` — bundle-size budgets (only use `--update` if the growth is intentional)
- `bun run check:pure` — tree-shaking guard
- `bun run check:escapes` — no `any` anywhere in the repo, and no new `as unknown as` or `@ts-` directive in `src/core`
- `bun run check:publish` — JSR would accept the package (if you touched an export, an import or `jsr.json`; it needs the network)
- `bun run check:fia` — nothing `fia-analyzer` rejects (`W1xx`, `W2xx`, `P3xx`) in the repo's own Fia apps
- `bun run check:docs` — the docs gate; if the change is user-observable, update the docs first (see "Documentation" above) and run `bun run build:docs`
- `bun run check:template` and `bun run check:evals` — if you touched `create-fia/`, `evals/`, an entry point, the agent snippet in `src/docs/content/agents.md`, or the version
- `bun run check:vscode` — if you touched `vscode-fia/`, `src/core/analyzer/`, or the version

Do not edit generated or ratcheted files directly: `docs/`, `dist/`, `coverage/`, `size-limits.json`, `coverage-thresholds.json`, `type-escapes.json`. Regenerate them with the matching command instead.

## Reviewer checklists and task recipes (`.claude/`)

The files under `.claude/` are Markdown instructions. They are not tied to one model, so any agent can read and follow them by hand:

- `.claude/agents/reactivity-reviewer.md` — checklist for scheduling/ownership/leaks/hot paths (reactivity, control, context changes)
- `.claude/agents/api-surface-reviewer.md` — checklist for entry points, type tests, tree-shaking and size (public API changes)
- `.claude/skills/fuzz-repro/SKILL.md` — reproducing and fixing a failing property test
- `.claude/skills/perf-check/SKILL.md` — A/B benchmarking a hot-path change
- `.claude/skills/release/SKILL.md` — cutting a JSR release
- `.claude/skills/update-docs/SKILL.md` — updating the official docs for a change, or writing a page

The hook scripts in `.claude/hooks/` are specific to Claude Code and are described in CLAUDE.md.

## Other notes

- `docs/` is the **built** GitHub Pages site, generated by `bun run build:docs` from `src/docs/` (itself written in Fia). Edit `src/docs/content/` for pages, never `docs/`.
- `dist/`, `benchmark_repo/`, `*.tsbuildinfo` are gitignored build/benchmark artifacts.
- `*:Zone.Identifier` files scattered through the tree are WSL download-metadata artifacts — ignore them and never commit them.
- tsconfig is full-strict with `erasableSyntaxOnly` and `verbatimModuleSyntax`: no enums/namespaces/parameter properties, and type imports must use `import type`. Beyond `strict` it sets `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noPropertyAccessFromIndexSignature`, `noImplicitOverride`, `noImplicitReturns` and `allowUnreachableCode: false`, for the library, tests, tooling, docs samples and the starter template alike. An indexed read is `T | undefined`: narrow it, or assert with `!` only where a loop bound proves it (hot paths in `reactivity.ts`/`control.ts` do this so the check costs nothing at runtime). Fia's public types must keep compiling under these flags; `soundness.types.test.ts` covers array stores.
