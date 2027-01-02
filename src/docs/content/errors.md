# Errors and warnings

Every error Fia throws and every warning it logs starts with a code: `[Fia E001]` for errors, `[Fia W001]` for warnings. The message says what went wrong and how to fix it, and ends with a link to the code's entry below.

```text
[Fia E001] Cannot write a read-only signal. Create it with $(Mut(value)) to make it writable, or derive the value with $(() => ...) instead of writing it. See https://o-sofos.github.io/fia/#/errors#e001
```

Most of these are compile errors first: the types reject the same code the runtime does. You see the runtime error when a value crossed the type checker, through a cast or data from outside (JSON, `localStorage`).

## What catches each code {#caught-by}

| Code | Caught by | Notes |
|---|---|---|
| [E001](#e001) | Compiler |  |
| [E002](#e002) | Compiler |  |
| [E003](#e003) | Compiler |  |
| [E004](#e004) | Compiler | Values from outside the program (JSON, a cast) are checked at run time. |
| [E101](#e101) | Run time | Returned as a `Result` error for a CSS selector. Pass an element and the types reject a lookup that may be null. |
| [E102](#e102) | Compiler | For an element target. A selector matching a non-HTML node returns a `Result` error at run time. |
| [E103](#e103) | Run time | Returned as a `Result` error for a CSS selector. Pass an element and the types reject a lookup that may be null. |
| [E104](#e104) | Run time | Returned as a `Result` error when `{ window }` is omitted. Pass `{ window }` and the call is infallible. |
| [E105](#e105) | Run time | Returned as a `Result` error because whether the entry file exists depends on the project's files. |
| [E106](#e106) | Run time | Returned as a `Result` error because what the entry does outside the browser shows only when it runs. |
| [E107](#e107) | Run time | Returned as a `Result` error for what `fia-analyzer` left out or was told to allow, and for values known only when the page renders. |
| [W001](#w001) | Run time | Keys come from the list's data. |
| [W002](#w002) | Run time | Whether the system has a file watcher left shows only when the dev server starts. |
| [W101](#w101) | `fia-analyzer` | At the top level of a module, in a timer, promise, event or computed callback, and after an `await`, also through the functions called there. One whose dispose function is kept, or that code the source doesn't show creates, is reported by fia/dev. |
| [W102](#w102) | `fia-analyzer` | In its own body, and in the functions it calls that the project shows. A write to a store known only by its type is reported by fia/dev. |
| [W103](#w103) | `fia-analyzer` | At the top level of a module, except `html()`, `head()` and `body()`, which belong there, in a timer, promise, event or `onMount` callback, and after an `await`, also through the functions called there. An element an effect creates when it runs again, or that code the source doesn't show creates, is reported by fia/dev. |
| [W104](#w104) | `fia-analyzer` | Followed from the read to where the page shows it or depends on it: through variables, conditions, loops and the project's functions. A writable signal read in code the source doesn't show is reported by fia/dev. |
| [W105](#w105) | Compiler | Code that bypasses the types still gets the old behaviour, with this warning. |
| [W106](#w106) | `fia-analyzer` | For a signal or a store key written after it is read, in the effect or in what it calls. A store the source doesn't show being made, such as one in a prop, is reported by fia/dev. |
| [W107](#w107) | Run time | Whether a function reads signals shows only when it runs. |
| [W108](#w108) | Run time | The server's HTML and the client's state meet only in the browser. |
| [W109](#w109) | `fia-analyzer` | Any expression statement whose `Result` or `Promise<Result>` is discarded without handling (including `void`). |
| [W110](#w110) | `fia-analyzer` | On by default (`strictErrors: false` opts out). Disallows `throw` statements in favor of returning `err(...)`, unless the types prove the `throw` unreachable. |
| [W111](#w111) | `fia-analyzer` | On by default (`strictErrors: false` opts out). Disallows `try`/`catch` statements in favor of `tryCatch` or `tryAsync`. `try`/`finally` is fine. |
| [W112](#w112) | `fia-analyzer` | On a page `body()` or `mount()` shows, when nothing around the button could handle the click. Other buttons are reported by fia/dev. |
| [W113](#w113) | `fia-analyzer` | `<head>`-only elements (`title`, `base`, `meta`, `link`) called outside `head()`, and misplaced `head()`/`body()`/`html()` nesting. |
| [W114](#w114) | `fia-analyzer` | Invalid HTML5/SVG parent–child, ancestor–descendant, namespace, or ordering nesting (including through helper functions). |
| [W115](#w115) | `fia-analyzer` | When the source shows everything the event could start on. An event that never reaches the element, such as `load` on a `div`, is a compiler error. |
| [W116](#w116) | `fia-analyzer` | When a listener added with `addEventListener` always stops the event. |
| [W117](#w117) | `fia-analyzer` | When only what a `Portal` renders could start the event the handler waits for. |
| [W118](#w118) | `fia-analyzer` | For a fixed selector, in a handler used by one element, when the source shows everything the event could start on. |
| [W119](#w119) | `fia-analyzer` | Anywhere in your code. |
| [W120](#w120) | `fia-analyzer` | When the click handler doesn't call `preventDefault()`, and the form has another submit button or nothing that handles the submit. |
| [W121](#w121) | `fia-analyzer` | In a function that renders elements, when it never removes the listener. |
| [W122](#w122) | `fia-analyzer` | A comment that allows a rule must give a reason, and must have something to allow. |
| [W123](#w123) | `fia-analyzer` | When the source shows that the element can't have the class where it is asked for one, or always has it. For classes a signal decides, `classList.contains()` with one it never gives is a compiler error. |
| [W124](#w124) | `fia-analyzer` | When the source shows everything the project renders. A tag that doesn't exist (`"buton"`) and a broken selector are compiler errors. |
| [W125](#w125) | `fia-analyzer` | On by default (`strictErrors: false` opts out). Disallows the DOM's own lookups in favor of `query()`, `queryAll()` and `closest()`. |
| [W126](#w126) | `fia-analyzer` | On by default (`strictErrors: false` opts out). Disallows `fetch()` in favor of `fetchJson()` and `fetchOk()`, except to hand on a `Request` made elsewhere. |
| [W127](#w127) | `fia-analyzer` | When the source shows everything the project renders, and the order of the code is one the browser promises. What a signal shows or hides isn't followed. |
| [W128](#w128) | `fia-analyzer` | In the element's own children callback, also through the functions called there. Code that runs later, such as a microtask, a timer or `onMount`, is fine. |
| [W129](#w129) | `fia-analyzer` | When the source shows all that is done with the element, and nothing puts it back, copies it or hands it on. |
| [W201](#w201) | `fia-analyzer` | `img` without `alt` is a compiler error. |
| [W202](#w202) | `fia-analyzer` | For alt text written in the source. The audit reports the rest. |
| [W203](#w203) | `fia-analyzer` | `button()` with no arguments is a compiler error. |
| [W204](#w204) | `fia-analyzer` | `a()` and `a(href)` are compiler errors. |
| [W205](#w205) | `fia-analyzer` | Follows ids and labels through components and lists. |
| [W206](#w206) | `fia-analyzer` | `iframe` without `title` is a compiler error. |
| [W207](#w207) | Compiler | `html()` requires `lang`, and a language written there is checked. `fia-analyzer` reports an `index.html` without one. |
| [W208](#w208) | Compiler | For a `lang` written in the source. `fia-analyzer` reports one in an `index.html`, and the audit the rest. |
| [W209](#w209) | `fia-analyzer` | When the source has a `head()`, or an `index.html`. |
| [W210](#w210) | `fia-analyzer` | In the headings one component renders, with the components it calls. The audit reports the whole page. |
| [W211](#w211) | `fia-analyzer` | `h1()` to `h6()` with no arguments are compiler errors. |
| [W212](#w212) | Audit | `fia-analyzer` reports the same mistakes as W114. |
| [W213](#w213) | `fia-analyzer` | Including rows that components and lists render. |
| [W214](#w214) | `fia-analyzer` | Including an id a list repeats. |
| [W215](#w215) | Compiler | Values from outside the program are checked by the audit. `fia-analyzer` compares a value with its range, and checks markup and `setAttribute()`. |
| [W216](#w216) | Compiler | When the role is written in the element's props. `fia-analyzer` checks markup and `setAttribute()`. |
| [W217](#w217) | `fia-analyzer` | Follows ids through components, lists and portals. |
| [W218](#w218) | `fia-analyzer` | Including a region that is hidden only at times. |
| [W219](#w219) | `fia-analyzer` | Runs each handler for every element its event can start on. The audit reports elements built by hand. |
| [W220](#w220) | Compiler | `tabIndex` is `0` or `-1`. `fia-analyzer` checks markup and `setAttribute()`. |
| [W221](#w221) | `fia-analyzer` | Through components and `aria-activedescendant`. |
| [W222](#w222) | `fia-analyzer` | For CSS in `style`, `style()` and the CSS files your app imports. |
| [W223](#w223) | `fia-analyzer` | Including through components. |
| [W224](#w224) | `fia-analyzer` | For colours in `style`, `style()` and the CSS files your app imports, in light and dark mode. |
| [W225](#w225) | `fia-analyzer` |  |
| [W226](#w226) | Compiler | `autoplay` requires `muted`. `fia-analyzer` checks markup and elements made by hand. |
| [W227](#w227) | `fia-analyzer` | The audit reports a page with its own HTML file. |
| [W228](#w228) | `fia-analyzer` |  |
| [W229](#w229) | `fia-analyzer` | Fia has no `marquee()` or `blink()`: it is about markup and elements made by hand. |
| [W230](#w230) | Compiler | For a value written in the source. The audit reports the rest. |
| [W231](#w231) | `fia-analyzer` | When the source has a `body()`, or an `index.html` it mounts the app into. |
| [W232](#w232) | `fia-analyzer` | The types require a name on roles such as `dialog` and `listbox`. |
| [W233](#w233) | `fia-analyzer` | When the source shows the name and the visible text. |
| [W234](#w234) | `fia-analyzer` | When the source has a `body()`, or an `index.html` it mounts the app into. |
| [W235](#w235) | `fia-analyzer` | When both headings are always on the page together. The audit reports the rest. |
| [W236](#w236) | `fia-analyzer` | The types reject it first, where they know the element's props. |
| [W237](#w237) | `fia-analyzer` | The types reject it first, where they know the element's props. |
| [W238](#w238) | `fia-analyzer` | The types reject it first, where they know the element's props. |
| [W239](#w239) | `fia-analyzer` | Follows roles through components. |
| [W240](#w240) | `fia-analyzer` | Follows roles through components. |
| [W241](#w241) | `fia-analyzer` |  |
| [W242](#w242) | `fia-analyzer` |  |
| [W243](#w243) | `fia-analyzer` | In what one component renders, with the components it calls. The audit reports the whole page. |
| [W244](#w244) | `fia-analyzer` | In a handler that does more than change looks, when no key, click or focus does the same. |
| [W245](#w245) | `fia-analyzer` | When the release doesn't undo it. |
| [W246](#w246) | `fia-analyzer` | For listeners on `document` and `window` that compare `e.key` or `e.code`. A true-or-false signal around it counts as a way to turn it off. |
| [W247](#w247) | `fia-analyzer` | For `ondrop`, and for elements that follow the pointer. Drawing on a `canvas` is left out. |
| [W248](#w248) | `fia-analyzer` | For custom widgets. Native controls have their keys. |
| [W249](#w249) | `fia-analyzer` | For the exact words Fia's quick fixes write. |
| [W250](#w250) | `fia-analyzer` | When the source has a `body()` with a `main()` in it, for content that is certainly outside. The audit reports the rest. |
| [W251](#w251) | `fia-analyzer` | In a link, a button or a figure. |
| [W252](#w252) | `fia-analyzer` | For a height and an `overflow` in `style`, `style()` or a CSS file. The audit measures the page. |
| [W253](#w253) | `fia-analyzer` | For a click that turns one signal or store property on and off. A name that changes with it counts as saying so. |
| [W254](#w254) | `fia-analyzer` | The audit reports `required`, `disabled` and `readOnly` with an ARIA twin that says no. |
| [W255](#w255) | `fia-analyzer` | For a control in a `Show` or `Match`, or with `hidden`, when nothing in its component moves focus. |
| [W256](#w256) | `fia-analyzer` | For a modal `role: "dialog"`, and a `dialog` opened with `open`, when nothing in the component moves focus or handles Escape. |
| [W257](#w257) | `fia-analyzer` | When the field and its error follow the same signal, or the field points at an `alert`. |
| [W258](#w258) | `fia-analyzer` | For messages that are only text, after a submit, a timer or something awaited. |
| [W259](#w259) | `fia-analyzer` | For a handler that stops Tab every time, when it doesn't look at Shift and nothing handles Escape. |
| [W260](#w260) | `fia-analyzer` | For a delay written in the source, when nothing can stop the timer. A message that is only text isn't reported. |
| [W261](#w261) | `fia-analyzer` | For an interval of 30 seconds or less that makes the next value from the last one, a `video` with `autoplay` and `loop`, and a CSS animation of something with text that never ends. A clock and a countdown aren't reported. |
| [W262](#w262) | `fia-analyzer` | When one finger does nothing in the handler, and no button or key makes the same change. |
| [W263](#w263) | `fia-analyzer` | For `location`, `history`, `window.open()`, and forms no handler keeps on the page. A field with `ariaDescribedBy` isn't reported: it may say so. |
| [W264](#w264) | `fia-analyzer` | The audit reports `autocomplete: "off"` on a password. |
| [W265](#w265) | `fia-analyzer` | For a tooltip, menu, dialog or list, or something with `position: "absolute"` or `"fixed"` in its own `style`. |
| [W266](#w266) | `fia-analyzer` | For `display`, `visibility` and `opacity`, when no rule for focus, and no class or state, shows it too. |
| [W267](#w267) | `fia-analyzer` | For a border on all sides, from `style`, `style()` or a CSS file. A shadow, an outline or a border on one side isn't judged. |
| [W268](#w268) | `fia-analyzer` | For a link in a paragraph, list item, table cell or the like, when nothing else about it differs. The audit reports the rest. |
| [W269](#w269) | `fia-analyzer` | For a `font-size` with no unit but the window's (`vw`, `vh`, `vmin`…). |
| [W270](#w270) | `fia-analyzer` | For a `width` or `min-width` in fixed units, outside boxes that scroll, rows that shrink it, tables and media. |
| [W271](#w271) | `fia-analyzer` | For text written in the source, by an estimate of the room it takes. One line with `white-space: nowrap` isn't reported. |
| [W272](#w272) | `fia-analyzer` | For keyframes that change `opacity`, `visibility`, `color` or `background-color`. |
| [W273](#w273) | `fia-analyzer` | For `flex-direction: *-reverse` and `order`, when two or more children have controls. |
| [W274](#w274) | `fia-analyzer` | For a `header`, a `footer`, or a bar as wide as the page, when nothing in the project sets `scroll-padding` or `scroll-margin`. |
| [W275](#w275) | `fia-analyzer` | For a `width` or `height` in fixed units, without the margin or gap that makes up for it. The audit measures the page. |
| [W276](#w276) | `fia-analyzer`, to review | A list of common phrases, in English and a few other languages. |
| [W277](#w277) | `fia-analyzer`, to review | For buttons, links and fields in a list, and links and frames with one name and different addresses written in the source. |
| [W278](#w278) | `fia-analyzer`, to review | For names of symbols or emoji only, words such as "button", and the icon names of Material Icons. |
| [W279](#w279) | `fia-analyzer`, to review | For words in another script than the page's language uses, such as Greek on an English page. Two languages in one script aren't told apart. |
| [W280](#w280) | `fia-analyzer`, to review | For alt text written in the source. |
| [W281](#w281) | `fia-analyzer`, to review | For what the component shows. A transcript on another page isn't known. |
| [W282](#w282) | `fia-analyzer`, to review | For large bold text, lines that start with a bullet or a number, and `br()` twice in a row. |
| [W283](#w283) | `fia-analyzer`, to review | For radio buttons with one `name`, and a `fieldset()` with nothing that names it. |
| [W284](#w284) | `fia-analyzer`, to review | For labels and `ariaLabel`s written in the source. |
| [W285](#w285) | `fia-analyzer`, to review | For the types `email` and `tel`, and common names of fields. |
| [W286](#w286) | `fia-analyzer`, to review | English only. |
| [W287](#w287) | `fia-analyzer`, to review | For elements that only hold text, with no handler, role or scrolling. |
| [W288](#w288) | `fia-analyzer`, to review | For a timer under five seconds that nothing stops. |
| [W289](#w289) | `fia-analyzer`, to review | A list of common titles. |
| [P301](#p301) | `fia-analyzer` | Anywhere in your code. A key deleted through a variable, or covered only by an index signature, isn't reported: those objects are dictionaries already. |
| [P302](#p302) | `fia-analyzer` | In an effect's or computed's own body, for reads that run on every iteration. A read in a branch, or in a function the loop calls, isn't reported, and neither is any read when something the loop runs could write a signal. |

**Compiler** means `tsc` rejects the code. **`fia-analyzer`** means it type-checks, but [Fia's check](guide/type-safety.md#fia-check) fails the build on it: apps made with `bun create fia` run it in `bun run check`, and the [Fia extension for VS Code](guide/type-safety.md#fia-check-editor) underlines it as you type. Those marked **to review** are [questions](#review): it shows them, and never fails on them. **Run time** means only the running app can see it; `enableDiagnostics()` from `fia/dev` warns about it while you develop (see [Dev diagnostics](#dev-diagnostics)). **Audit** means the [accessibility audit](guide/accessibility.md) finds it in the rendered page, while you develop and in tests.

Fia's tests hold this table to the truth: each Compiler row has a test whose failing line the type checker must reject and the runtime must reject with the same code, each `fia-analyzer` row has a test that runs the TypeScript compiler on code with that mistake, and each Audit row has a test on a page with that mistake.

> [!TIP]
> Coding agents: search this page for the code in an error message. Each entry names the cause and the fix to apply where the state is declared, not where it fails.

## Errors

### E001

**Cannot write a read-only signal.** Signals are read-only unless created with `Mut()`.

```ts
const count = $(0);
// @ts-expect-error
count.value = 1; // ❌ E001

const writable = $(Mut(0));
writable.value = 1; // ✅
```

Passing a read-only signal to code that writes it is a compile error too: `Property '[WRITABLE]' is missing in type 'Signal<number>' but required in type 'WritableSignal<number>'`. `[WRITABLE]` exists only in the types, so don't add it: make the signal with `Mut()` where it's declared. If both types in the message are `WritableSignal`, the app has two copies of Fia: see [Packages made for Fia](installation.md#packages-made-for-fia).

```ts
function Volume(props: { level: WritableSignal<number> }) {
  return input({ type: "range", ariaLabel: "Volume", value: props.level, oninput: (e) => (props.level.value = e.currentTarget.valueAsNumber) });
}

// @ts-expect-error
Volume({ level: $(3) }); // ❌ $(3) is read-only
Volume({ level: $(Mut(3)) }); // ✅
```

If the value follows other state, don't write it at all: derive it with `$(() => …)`.

### E002

**Cannot write the read-only store key.** A store's keys are read-only unless you opt in when you create it.

```ts
const user = $({ name: "Ada", age: 36 });
// @ts-expect-error
user.age = 37; // ❌ E002

const editable = $({ name: "Ada", age: 36 }, "age"); // list the writable keys
editable.age = 37; // ✅
```

`$(Mut(obj))` makes every top-level key writable; `Mut()` around one value makes that value's keys writable. Nested objects and arrays under a read-only key are read-only too: `push` on them is E002. Replace them through a writable key instead. See [Stores](guide/stores.md).

### E003

**Cannot delete the read-only store key.** Same cause and fix as [E002](#e002): only writable keys can be deleted.

### E004

**`Match` has no case for a value.** The types make `Match` exhaustive, so this means a value outside the matched type reached it at runtime, typically from JSON or a cast. Add the missing case, or `_` for values you don't list:

```ts
const status = $(Mut<string>("idle")); // from a server: any string
Match(status, {
  idle: () => p("Ready"),
  loading: () => p("Loading…"),
  _: (s) => p($(() => `Unknown status: ${s.value}`)),
});
```

Validate outside data at the boundary, so a bad value is rejected where it enters.

### E101

**`mount()` or `hydrate()` found no element for the selector.** Returned inside an `Err<FiaError<"E101">>` when you pass a CSS selector string that matches nothing, usually because the script runs before the element exists. Load the script at the end of `<body>`, with `type="module"` (deferred), mount on `DOMContentLoaded`, or narrow an `HTMLElement` lookup first and pass the element directly.

### E102

**`mount()` or `hydrate()` needs an HTMLElement.** The target is an SVG element, a text node or another non-HTML node. Returned inside an `Err<FiaError<"E102">>` for a CSS selector; rejected at compile time when passing an element directly. Mount into an HTML element such as a `div`.

### E103

**`Portal` found no element for the selector.** Returned inside an `Err<FiaError<"E103">>` when you pass a CSS selector string that matches nothing. Pass the element itself (`Portal(document.body, …)`) for an infallible call, or render the portal after its target exists.

### E104

**`renderToString()` has no DOM to build elements in.** Returned inside an `Err<FiaError<"E104">>` when `{ window }` is omitted and no global `document` exists (as in Bun, Node, or Deno). Pass a window from a DOM implementation, created once when the server starts, for an infallible `string` return:

```ts
import { Window } from "happy-dom";
import { p } from "fia";
import { renderToString } from "fia/server";

const window = new Window();
const html = renderToString(() => p("Hello"), { window });
```

### E105

**`fia dev` or `fia build` found no entry.** Returned inside an `Err<FiaError<"E105">>` from `dev()` and `build()` (and printed by `run()`). Without a name, they look for `src/main.ts`, then `main.ts`, in the folder they run in. Create one of them, or name the entry:

```bash
bun scripts/fia.ts dev app/page.ts
```

### E106

**`main.ts` threw while `fia build` prerendered it.** Returned inside an `Err<FiaError<"E106">>` from `build()` (with `cause` holding the thrown value). The build runs `main.ts` once outside the browser, in happy-dom, to put the page's HTML in `index.html` before any script loads. Code that needs a real browser fails there: layout (`offsetHeight`, `getBoundingClientRect`), or a browser API happy-dom lacks. Move it into `onMount`, which the prerender doesn't run:

```ts
div((el, onMount) => {
  onMount(() => {
    console.log(el.getBoundingClientRect().width); // ✅ runs in the browser only
  });
});
```

Or build without prerendering: `bun run build --no-prerender`. The page then starts empty and fills in when the script runs.

### E107

**The page `fia build` prerendered has accessibility problems.** Returned inside an `Err<FiaError<"E107">>` from `build()`, before anything is written to `dist/`. The message lists each one with its `W2xx` code, the element and the fix:

```text
[Fia E107] the page /app/src/main.ts renders has an accessibility problem. Fix it, or build with --no-audit.
  [Fia W201] <img src="/logo.png"> has no alt text. ...
```

The build runs the [audit](guide/accessibility.md#running-the-audit-yourself) on the page as it is before any script runs, so it sees what [`fia-analyzer`](guide/type-safety.md#names) can't: text loaded while building, markup from a package, and rules you allowed in the source. Fix each problem as its entry below says. To leave a rule out, pass `audit: { disable: ["W231"] }` to `build()`; `--no-audit` or `audit: false` skips the check.

## Warnings

### W001

**`Each` got the same key twice.** Keys must be unique within one list. The duplicate is rendered without a key, so it's recreated on every update. Return a unique id from the key function, or remove the duplicates:

```ts
type Row = { id: number; label: string };
const rows = $({ list: [] as Row[] }, "list");

Each(() => rows.list, (row) => li(row.label), (row) => row.id);
```

### W002

**`fia dev` started without hot reload**, because the system had no file watcher left to give it: Bun reported `EMFILE` (no inotify instance left) or `ENOSPC` (no watch left). Editors, language servers and other dev servers each hold some, and Linux allows 128 instances per user by default. The app is still served: reload the page to see a change. To get hot reload back, close programs that watch files, or raise the limit (`EMFILE` names the first setting, `ENOSPC` the second):

```bash
sudo sysctl fs.inotify.max_user_instances=1024      # EMFILE
sudo sysctl fs.inotify.max_user_watches=524288      # ENOSPC
# keep it after a reboot
echo 'fs.inotify.max_user_instances=1024' | sudo tee /etc/sysctl.d/99-inotify.conf
```

## Dev diagnostics

Some mistakes type-check and throw nothing, but misbehave: a binding that never updates, an effect that is never disposed. [`fia-analyzer`](guide/type-safety.md#fia-check) fails the build on most of them (the table [above](#caught-by) says which), and `enableDiagnostics()` from `fia/dev` warns about all of them while you develop. Load it only in development builds, so production bundles leave it out:

```ts
import { mount, div } from "fia";
import { enableDiagnostics } from "fia/dev";

const isDev = location.hostname === "localhost"; // or your bundler's dev flag
if (isDev) enableDiagnostics();

const mounted = mount(() => div("App"), "#app");
if (!mounted.ok) console.error(mounted.error.message);
```

Each code is reported once per call site, with the stack where it happened. Pass `onWarning` to collect the `Diagnostic` objects yourself (for example, to fail a test on any warning), and `untrackedReads: false` in the `DiagnosticsOptions` to turn W104 off. W106 and W107 catch two mistakes a linter would otherwise look for: an effect that writes what it reads, and control flow over static values. The function returns one that turns diagnostics off again. Without `fia/dev`, the library holds one unset hook and none of the warning text.

```ts
import { enableDiagnostics, type Diagnostic } from "fia/dev";

const warnings: Diagnostic[] = [];
const stop = enableDiagnostics({ onWarning: (d) => warnings.push(d) });
// ... render and exercise the app ...
stop();
if (warnings.length > 0) console.error(warnings.map((d) => d.message).join("\n"));
```

### W101

**An effect was created outside any owner.** Nothing disposes it, so it keeps running and holds its signals for as long as the page lives. Effects created while a component renders (under `mount()` or `render()`) belong to it. For a deliberately long-lived effect, create it in a `root()` and keep the dispose function:

```ts
const theme = $(Mut("light"));

const stopSync = root((dispose) => {
  $e(() => localStorage.setItem("theme", theme.value));
  return dispose;
});
```

A component owns the effects it creates **while it renders**. Code that runs later has no owner, even when it is written in the component: an event handler, a timer or promise callback, and whatever follows an `await`. Each time it runs it adds one more effect that nothing stops. Create the effect while rendering, and let the later code write a signal it reads:

```ts
function Tracker() {
  const on = $(Mut(false));
  const x = $(Mut(0));

  button("Log", () => {
    $e(() => console.log(x.value)); // ❌ W101: one more effect for each click
  });

  $e(() => { if (on.value) console.log(x.value); }); // ✅ the component owns it
  button("Track", () => { on.value = !on.value; });
}
```

A computed owns nothing either, nor does the function you give to `Show`, `Match` or `selector` for its value.

`fia-analyzer` follows the functions you call, and reports the call that has no owner. The same function is fine in a component:

```ts
const theme = $(Mut("light"));
const followTheme = () => {
  $e(() => { document.documentElement.dataset["theme"] = theme.value; });
};

function App() {
  followTheme(); // ✅ App owns the effect
  setTimeout(followTheme, 1000); // ❌ W101: nothing owns it by then
  return p("Hello");
}
```

At the top level of a module, `root(() => followTheme())` keeps it for as long as the page is open. In a handler, keeping the dispose function (`stop = $e(...)`) is enough for `fia-analyzer`, since only what runs can say whether you call it; `fia/dev` still warns.

The first stack frame may be inside Fia, when the effect belongs to a binding (an element created outside a component). Look further down for your code.

### W102

**A signal or store was written while a computed ran.** Computeds should be pure: a write from one makes the result depend on when the computed happens to be read. The functions you give to `Show`, `Each`, `Match` and `selector` for their value run the same way. Derive the value instead, or write it from an effect or an event handler:

```ts
const todos = $({ list: [] as string[] }, "list");

// ❌ $(() => { total.value = todos.list.length; return todos.list; })
const total = $(() => todos.list.length); // ✅ derive it
```

`fia-analyzer` follows the functions a computed calls, and reports the call. A handler may still call the same function:

```ts
const saved = $(Mut(0));
const save = () => { saved.value++; };

const label = $(() => { save(); return "Saved"; }); // ❌ W102: save() writes saved
button("Save", save); // ✅ a click may write
```

**`sort()`, `reverse()` and `splice()` change the list they are called on**, so on a list in a store they are writes too. `toSorted()`, `toReversed()` and `toSpliced()` give a new list. `fia/dev` doesn't see this one, because it isn't told about writes by array methods:

```ts
const scores = $({ list: [3, 1, 2] }, "list");

const wrong = $(() => scores.list.sort()); // ❌ W102: reorders the list itself
const ranked = $(() => scores.list.toSorted()); // ✅ a sorted copy
```

A computed may change what it made itself: a new array, or a signal it creates and returns. `fia/dev` still warns about writing such a signal, so give it its value when you create it.

### W103

**An element was created with no parent context**, so Fia appended it to `document.body`. Create elements inside a parent element's children callback: at the top level of `main.ts`, that's [`body()`](guide/elements.md#the-page-html-head-and-body), which renders into the page's own `<body>`:

```ts
body(() => {
  main(() => {
    h1("My app"); // ✅ inside the page
  });
});
```

Or inside the component you pass to `mount()`, which uses the mount target as the parent:

```ts
const mounted = mount(() => div(() => {
  p("inside the app"); // ✅ appended to the div
}), "#app");
if (!mounted.ok) console.error(mounted.error.message);
```

**Code that runs later creates elements too late.** An element's parent is the one being rendered when you call it. By the time an event handler, an `onMount` callback, the callback of a timer (`setTimeout`, `setInterval`, `requestAnimationFrame`, `queueMicrotask`) or of a promise (`.then()`, `.catch()`, `.finally()`), or the code after an `await` runs, that has ended. What it creates lands at the end of the page, wherever the code is written:

```ts
main(() => {
  h1("Dashboard");
  setTimeout(() => {
    h2("Late"); // ❌ W103: appended to document.body, after main
  }, 100);
  button("Details", () => {
    p("More"); // ❌ W103: one more for each click, after main
  });
});
```

Write a signal there instead, and render from it where the element belongs:

```ts
const ready = $(Mut(false));
const open = $(Mut(false));
setTimeout(() => { ready.value = true; }, 100);

main(() => {
  h1("Dashboard");
  Show(ready, () => h2("Late")); // ✅ inside main
  button("Details", { ariaExpanded: open, onclick: () => { open.value = !open.value; } });
  Show(open, () => p("More")); // ✅ and gone when it closes
});
```

For data you load, [`resource`](guide/reactivity.md#async-data) keeps that signal for you. `fia-analyzer` follows the functions you call, also when a component calls itself again from its own timer, and reports the call to change. It leaves out an element your code places itself (`list.append(li("New"))`), returns to a caller, or renders with `mount()` or `Portal()`. An effect that creates elements puts them in place the first time only; when it runs again they have no parent, which `fia/dev` reports as it happens.

### W104

**A signal, a computed or a store property was read once while rendering**, so the DOM shows its first value and never updates. Pass the signal itself, read it in a function Fia re-runs, or wrap a deliberate one-time read in `untrack()`:

```ts
const count = $(Mut(0));

// ❌ p(`Count: ${count.value}`): the text never changes
p(count); // ✅ bound to the signal
p($(() => `Count: ${count.value}`)); // ✅ a computed re-runs
Show(() => count.value > 0, () => p("positive")); // ✅ read inside a function
const initial = untrack(() => count.value); // ✅ a one-time read on purpose
```

`fia-analyzer` follows the value from the read to the page, so it finds the read wherever it is: before the element, in a helper function, in another component, or in what decides whether an element is there:

```ts
const store = $({ name: "Ada", todos: ["Write", "Test"] }, "name", "todos");
const open = $(Mut(false));

const { name } = store;                        // ❌ W104: name is what it was here
p(`Hello ${name}`);
if (open.value) p("Details");                  // ❌ W104: decided once; use Show(open, ...)
store.todos.forEach((todo) => p(todo));        // ❌ W104: rendered once; use Each

p($(() => `Hello ${store.name}`));             // ✅
Show(open, () => p("Details"));                // ✅
Each(() => store.todos, (todo) => p(todo));    // ✅
```

What never changes can be read anywhere, and isn't reported: a read-only signal (`$(value)` without `Mut`), a store key that isn't writable, and `$raw`. Neither are the signals `Show` and `Match` pass to their branches, nor what an event handler reads. At run time, `fia/dev` warns about writable signals only, not computeds or stores.

### W105

**A children callback was passed after text to `button`, `summary`, `option` or `optgroup`.** After text, a function is the click handler. The `(el, onMount)` form was told apart only by its parameter count, so the types no longer accept it: it's a compile error. Code that bypasses the types still gets the old behaviour, with this warning, until it's removed before 1.0. Pass the text in props instead:

```ts
// ❌ button("Save", (el: HTMLButtonElement, onMount: OnMountCallback) => { … })
button({ textContent: "Save", class: "primary" }, () => {
  span(" ⌘S");
});
```

### W106

**An effect wrote a signal or store key it read in the same run.** The write notifies the effect itself, so it runs again, and again until the value settles. It's usually a value that should be derived, not stored:

```ts
const price = $(Mut(10));
const qty = $(Mut(2));

// ❌ $e(() => { total.value = price.value * qty.value; total.value += tax.value; })
const total = $(() => price.value * qty.value); // ✅ derived, no effect
```

The read and the write can each be in a function the effect calls, or in a callback that runs at once, such as `batch()`'s or `forEach()`'s:

```ts
const cart = $({ items: ["tea"], note: "" }, "items", "note");
const log = (item: string) => { cart.items.push(item); };

$e(() => { console.log(cart.items.length); log("milk"); }); // ❌ W106: log() changes the list that was just read
$e(() => { cart.note = cart.note.trim(); }); // ❌ W106: writes the key it reads
```

Changing a list with `push()`, `sort()` and the like counts when the effect has read its length or gone through its items. A write in `untrack()` counts too: `untrack()` is about what is read.

Only a write that comes after the read counts. An effect that writes a signal and then reads it, or reads it in one branch and writes it in another, doesn't run itself again. Two effects that write what the other reads aren't reported either: that can settle, as two inputs kept in step do.

If the effect really must update what it reads (a counter of its own runs, say), read a signal with `peek()`, and a store key with `untrack(() => store.key)`, so it isn't a dependency.

### W107

**`Show`, `Each` or `Match` got a condition or list that reads no signals**, so it can never change. These blocks exist to update the DOM when state changes. For structure fixed when the component renders, use plain `if` and `for`:

```ts
const config = { compact: true };

// ❌ Show(() => config.compact, () => p("Compact view"))
if (config.compact) p("Compact view"); // ✅ static structure
```

If it should update, make the value reactive (`$(Mut(…))` or a store field) and read it inside the function.

### W108

**Hydration found server HTML that doesn't match what the client renders.** [`hydrate`](guide/server-rendering.md#on-the-client), and `body()` over a page `fia build` prerendered, adopt the server's nodes one by one. Where the client renders a different tag, different text or another branch, the rest of that element or block is rendered fresh. The page still ends up right, but those nodes are built twice, and what the user saw changes as the script loads. The diagnostic's `subject` is the node where the two part.

### W109

**A `Result` (or `Promise<Result>`) was discarded without handling it.** Because a `Result` represents an operation that can fail, ignoring its return value (even with `void`) silently drops the error. Assign it and check `result.ok`, or return it to the caller:

```ts
declare function App(): HTMLElement; // @hide
mount(App, "#app"); // ❌ W109: Result is discarded
void mount(App, "#app"); // ❌ W109: void still discards the Result

const mounted = mount(App, "#app");
if (!mounted.ok) console.error(mounted.error.message); // ✅
```

### W110

**`throw` is disallowed in error-first mode (`strictErrors`, on by default).** Return `err(...)` as a `Result<T, E>` so the caller's types make the failure visible and `W109` ensures it is handled (pass `strictErrors: false` to opt out):

```ts
import { err, ok, type Result } from "fia";
function parsePort(raw: string): Result<number, "invalid-port"> {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? ok(n) : err("invalid-port");
}
```

A `throw` that can't run isn't reported. That is the check that every case is handled: what is left has the type `never`, and when someone adds a case and forgets it here, it no longer does, so the line is an error again:

```ts
type Status = "open" | "closed";
function label(status: Status): string {
  switch (status) {
    case "open": return "Open";
    case "closed": return "Closed";
    default: throw new Error(`unhandled: ${String(status)}`); // ✅ status is never
  }
}
```

### W111

**`try`/`catch` is disallowed in error-first mode (`strictErrors`, on by default).** Wrap throwing JavaScript, DOM or third-party calls at the boundary with `tryCatch` or `tryAsync` (pass `strictErrors: false` to opt out):

```ts
declare const raw: string; // @hide
const parsed = tryCatch(() => JSON.parse(raw) as unknown, () => "invalid-json" as const);
if (!parsed.ok) console.error(parsed.error);
```

`try`/`finally` without a `catch` isn't reported: it cleans up and hides nothing.

The usual cause is a value that differs between the server and the browser while rendering: `localStorage`, the window size, the time, a random id. Render the same thing on both sides, and change it in `onMount`, which runs after hydration:

```ts
const theme = $(Mut("light"));

div((el, onMount) => {
  // ❌ p(localStorage.getItem("theme") ?? "light")   (the server has no localStorage)
  p(theme); // ✅ the server renders "light" too
  onMount(() => {
    theme.value = localStorage.getItem("theme") ?? "light"; // then the browser's value
  });
});
```

Two other causes:
- **A `resource`.** It fetches again in the browser, so a block that showed its data on the server shows the loading state first, with this warning.
- **HTML the browser's parser rewrites.** The parser adds a `<tbody>` to a `table` that has none, and closes a `p` before a `div`. Write the HTML as the parser would leave it, for example `table(() => tbody(() => tr(...)))`.

### W112

**A `<button>` has no behavior, so clicking it does nothing.** A button counts as working when it has a click or key handler, on itself or on an element around it, when it submits or resets a form, or when it uses `popovertarget` or `commandfor`. Buttons that are `disabled` or hidden are skipped.

```ts
declare function save(): void; // @hide
body(() => {
  main(() => {
    h1("Settings");
    button("Cancel"); // ❌ W112: nothing listens to it
    button("Save", save); // ✅ its own handler
  });
});
```

Give it a handler, or take it away:

```ts
declare function save(): void; // @hide
button("Save", save);
```

`fia-analyzer` reports a button on a page it can see all of. `enableDiagnostics()` checks the rest once they are rendered; pass `deadButtons: false` to turn that off.

### W113

**A `<head>`-only element (`title()`, `base()`, `meta()`, `link()`) was called outside `head()`, or document structure tags (`head()`, `body()`, `html()`) were nested illegally.** `fia-analyzer` enforces implicit `<head>` scopes without requiring extra parameters: helper functions that call `<head>`-only elements are inferred automatically via call-graph propagation, and calling them (or the elements directly) inside `body()`, a body element, a mixed helper, or at module scope is flagged. It also flags `head()` inside `body()`, `body()` inside `head()`, and `html()` inside `head()` or `body()`:

```ts
function seo(pageTitle: string) {
  title(pageTitle); // ✅ inferred as head-only helper
}

html({ lang: "en" }, () => {
  head(() => seo("Dashboard")); // ✅ valid inside head()
  body(() => {
    seo("Oops"); // ❌ W113: head-only helper called inside body()
    main(() => h1("Dashboard"));
  });
});
```

Call the helper inside `head()`:

```ts
html({ lang: "en" }, () => {
  head(() => title("Dashboard"));
  body(() => main(() => h1("Dashboard")));
});
```

### W114

**Invalid HTML5 or SVG parent–child nesting.** Browsers silently rewrite invalid markup when parsing SSR/prerendered HTML (auto-closing `<p>`, injecting `<tbody>`, foster-parenting tags out of `<table>`, dropping nested `<form>`s, breaking out of `<svg>`), which causes hydration mismatches (`W108`), broken layout, and accessibility bugs. `fia-analyzer` validates direct-child allowlists, orphan elements, phrasing-only parents (including transparent `<a>`/`<ins>`/`<del>` pass-through), forbidden ancestors, HTML↔SVG namespace boundaries, SVG internals, and ordering/cardinality (`summary`, `legend`, `figcaption`, `source`/`img`, `caption`/`thead`/`tfoot`, `hgroup`, `head`), following components wherever they are called and resetting at `Portal()`, `template()`, and `svgForeignObject()`:

```ts
p(() => {
  div("Block"); // ❌ W114: HTML parser auto-closes <p> before <div>
});

table(() => {
  tr(() => th("Name")); // ❌ W114: wrap in thead(() => tr(...))
});

```

```ts
div(() => p("Block"));

table(() => {
  thead(() => tr(() => th("Name", { scope: "col" })));
  tbody(() => tr(() => td("Ada")));
});
```

Components are checked with the arguments of each call, so content you pass as a callback is checked where the component puts it, and the error is on the line that puts it there:

```ts
function Panel(name: string, children: () => void) {
  p(() => {
    span(name);
    children();
  });
}

Panel("Fine", () => span("inline"));
Panel("Wrong", () => {
  div("block"); // ❌ W114: Panel puts it inside a <p>
});
```

### W115

**An event handler that never runs, because its event can't start there or get there.** Some events don't bubble (`focus`, `blur`, `mouseenter`, `load`): only the element they happen to hears them. Others start on certain elements only: `submit` on a form, `input` on a field, key events on what has focus. And a disabled button gets no clicks.

```ts
declare function highlight(): void; // @hide
declare function save(): void; // @hide
div({ onfocus: highlight }, () => { // ❌ W115: focus doesn't bubble
  input({ type: "text", ariaLabel: "Name" });
});

div({ onfocusin: highlight }, () => { // ✅ focusin does
  input({ type: "text", ariaLabel: "City" });
});

button("Save", { disabled: true }, save); // ❌ W115: disabled for good
```

### W116

**A listener added with `addEventListener` stops an event before Fia sees it.** Fia handles the common events with one listener on `document` ([how events work](guide/elements.md#events)), so an event has to get there. When a native listener on the way calls `stopPropagation()`, no Fia handler for that event runs, not even on the button that was clicked:

```ts
declare function save(): void; // @hide
div((el) => {
  el.addEventListener("click", (event) => {
    event.stopPropagation(); // ❌ W116: the button's handler never runs
  });
  button("Save", save);
});
```

Use Fia's own handler, whose `stopPropagation()` stops only the handlers further out:

```ts
declare function save(): void; // @hide
div({ onclick: (event) => event.stopPropagation() }, () => {
  button("Save", save); // ✅
});
```

Handlers on SVG elements are native listeners too, so the same goes for an `onclick` on an `svgG()` around a `svgForeignObject()` with HTML in it.

### W117

**A handler waits for events from its own `Portal`.** A `Portal` puts its content somewhere else in the document, and events go up through the document, not through components. Put the handler inside the `Portal`:

```ts
declare function pick(event: Event): void; // @hide
div({ onsubmit: pick }, () => { // ❌ W117: the form isn't inside this div
  Portal(document.body, () => {
    form(() => button("Choose"));
  });
});

Portal(document.body, () => {
  div({ onsubmit: pick }, () => { // ✅
    form(() => button("Choose"));
  });
});
```

### W118

**A handler looks for a selector that nothing it covers matches.** One handler on a list can serve every item, by asking which one the event came from. If none of its elements match, `closest()` never finds one and the handler does nothing, with no error:

```ts
declare function remove(id: string): void; // @hide
const items = ["a", "b"];
body(() => {
  main(() => {
    h1("Files");
    ul({
      onclick: (event) => {
        const hit = closest("button.clear", event.target); // ❌ W118: the class is "remove"
        if (hit.ok) remove(hit.value.dataset["id"] ?? "");
      },
    }, () => {
      for (const id of items) li(() => button("Delete", { class: "remove", ariaLabel: `Delete ${id}`, "data-id": id }));
    });
    button("Clear all", { class: "clear", onclick: () => items.forEach(remove) });
  });
});
```

Ask for what the items render:

```ts
declare function remove(id: string): void; // @hide
const files = ["a", "b"]; // @hide
ul({
  onclick: (event) => {
    const hit = closest("button.remove", event.target);
    if (hit.ok) remove(hit.value.dataset["id"] ?? "");
  },
}, () => {
  for (const id of files) li(() => button("Delete", { class: "remove", ariaLabel: `Delete ${id}`, "data-id": id }));
});
```

### W119

**An element has two click handlers, and one is dropped.** An element keeps one handler per event, and `button(text, props, handler)` uses the last argument. Call both from one function:

```ts
declare function save(): void; // @hide
declare function track(): void; // @hide
button("Save", { onclick: track }, save); // ❌ W119: track never runs
button("Save", () => { track(); save(); }); // ✅
```

### W120

**A button in a form runs its click handler and submits the form as well.** In HTML, a `button` in a `form` is a submit button unless its `type` says otherwise. If nothing handles the submit, the page reloads and the click's work is lost:

```ts
declare function addRow(): void; // @hide
declare function save(event: SubmitEvent): void; // @hide
form({ onsubmit: save }, () => {
  button("Add a row", addRow); // ❌ W120: also saves
  button("Add another row", { type: "button" }, addRow); // ✅
  button("Save", { type: "submit" });
});
```

Say which kind each button is:

```ts
declare function addRow(): void; // @hide
declare function save(event: SubmitEvent): void; // @hide
form({ onsubmit: save }, () => {
  button("Add a row", { type: "button" }, addRow);
  button("Save", { type: "submit" });
});
```

### W121

**A component adds a listener to `document` or `window` and never removes it.** The listener outlives the component, and each time it renders there is one more. Remove it in `onCleanup`:

```ts
declare function close(): void; // @hide
function Menu() {
  const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
  document.addEventListener("keydown", onKey); // ❌ W121: stays forever
  nav(() => a("/", "Home"));
}

function Drawer() {
  const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
  document.addEventListener("keydown", onKey);
  onCleanup(() => document.removeEventListener("keydown", onKey)); // ✅
  nav(() => a("/", "Home"));
}
```

### W122

**An `@fia-allow` comment has no reason, or allows nothing.** `// @fia-allow W203: reason` on the line above a statement tells `fia-analyzer` that you know better than one accessibility rule there. It is an escape hatch like a type cast, so it must say why the code is accessible anyway. The reason a quick fix writes for you to replace doesn't count as one. A comment that no longer has an error under it must go:

```ts
declare const iconFont: (el: Element) => void; // @hide
declare function save(): void; // @hide
// @fia-allow W203: the icon font gives each icon an accessible name
button({ onclick: save }, (el) => iconFont(el));
```

Only accessibility rules (`W2xx`) can be allowed. The `W1xx` codes report code that can't work, so there is nothing to allow.

### W123

**A test for a class gives the wrong answer: `className` was searched for text, or `classList` was asked for a class the element can't have by then, or always has.** `className` is one string, so `includes("main")` is also true for `"domain"`. And when none of the element's classes contain the text, the answer is always `false`:

```ts
div({ class: "main domain" }, (el) => {
  if (el.className.includes("main")) return; // ❌ W123: a text in both, so always found
  if (el.className.includes("aside")) return; // ❌ W123: always false
});
```

`classList.contains()` asks for a whole class, and the [VS Code extension](guide/type-safety.md#fia-check-editor) suggests the ones the element has by then:

```ts
div({ class: "card" }, (el) => {
  button("Open", () => { el.classList.toggle("open"); });
  button("Save", () => { if (el.classList.contains("open")) el.title = "Saved while open"; });
});
```

A class the element can't have at that point is reported. The check follows this element, so it doesn't matter that it had the class before, gets it later, or that another element has it:

```ts
div({ class: "main domain" }, (el) => {
  if (el.classList.contains("mian")) return; // ❌ W123: nothing gives it this class
  el.classList.remove("domain");
  if (el.classList.contains("domain")) return; // ❌ W123: just removed
  if (el.classList.contains("open")) return; // ❌ W123: only a click adds it
  button("Open", () => { el.classList.add("open"); });
});
```

So is a class it always has at that point. The test decides nothing, and what you wrote for the other case never runs:

```ts
div({ class: "card" }, (el) => {
  if (el.classList.contains("card")) el.title = "Card"; // ❌ W123: always true
  el.classList.add("new");
  if (!el.classList.contains("new")) return; // ❌ W123: just added
});
```

Remove the test, or ask for a class that comes and goes. What a test of your own expects isn't reported: `expect(el.classList.contains("card")).toBe(true)`, and the same for `assert()` and `console.assert()`.

While a component renders, only the code before the test counts. A handler, a timer or an effect can run after any other code, so there the class is reported only when no code in the project may have given it to this element, or taken it away from it.

Some lines let other code run before the next one: writing a signal or a store runs the effects that read it, `click()` runs the handlers, and an `await` or a call into a package can run anything. So can reading a property whose getter does more than read: `box.open` in `{ get open() { count.value++; return true; } }`. After such a line, a class that other code gives this element is no longer reported, even if you removed it just before; nor is one that other code takes away, even if you just added it.

Looking for the start of a dynamic class is fine: `` class: `item-${i}` `` and `className.includes("item-")`.

Not reported when the source doesn't settle it: the class comes from data, the element was changed in a loop or handed to code that can't be followed, or it was found with `query()`. Text looked for in `className` is reported only when no code in the project gives such a class.

### W124

**A lookup asks for something nothing in the project creates.** The compiler checks that a selector is one and that its tag exists. `fia-analyzer` then compares it with every element your code can render, with its id, classes, attributes and parents:

```ts
body(() => {
  main(() => {
    h1("Settings");
    button("Save", { id: "save", class: "primary" });
  });
});
const save = query("button#save.primary"); // ✅ HTMLButtonElement
const send = query("#send"); // ❌ W124: nothing has the id "send"
const settings = query("dialog"); // ❌ W124: nothing creates a <dialog>
```

Render what you look for, or fix the selector. When a name is close to one that exists, the message suggests it:

```ts
body(() => {
  main(() => {
    h1("Settings");
    button("Send", { id: "send", onclick: () => {
      const settings = query("dialog#settings");
      if (settings.ok) settings.value.showModal();
    } });
    dialog({ id: "settings", ariaLabel: "Settings" }, () => p("Nothing to set yet."));
  });
});
```

Reported is only what can never be found. An element behind `Show`, `Match` or `Each`, in a component, or created by a handler counts as created: whether it is on the page *now* is what the `Result` is for. Ids and classes known only at run time keep their pattern, so with `` id: `item-${i}` `` the check accepts `#item-3` and reports `#item-x`. It looks at the whole project, not at one page of it: an id that exists only on another page isn't reported.

Some elements come from where the source doesn't show: the HTML file you `mount()` into, content set as `innerHTML`, a library. A lookup that only those could answer isn't reported but listed after the check, as `not checked`. A library's function counts only in files the page loads: what your build scripts and test setup call can't put anything on it. For an app mounted into an HTML file, pass the file's text as `pages`, and it is checked too:

```ts nocheck
await checkProject({ api, SyntaxKind, pages: [await readFile("index.html", "utf8")] });
```

### W125

**The DOM's own lookups give `null` when they find nothing,** and a missing element is easy to forget: `!` or a cast hides it from the compiler. Fia's give a [`Result`](guide/type-safety.md#result), whose value you can't reach without handling the other case, and their selector decides the element's type:

```ts
const field = document.querySelector("input"); // ❌ W125
```

```ts
const field = query("input#name"); // Result<HTMLInputElement, QueryError>
if (field.ok) field.value.select();
```

| Instead of | Write |
|---|---|
| `document.querySelector("main")`, `getElementById("main")` | `query("main")`, `query("#main")` |
| `list.querySelector("li")` | `query("li", list)` |
| `querySelectorAll()`, `getElementsBy…()` | `queryAll(selector, root)` |
| `event.target.closest("li")` | `closest("li", event.target)` |

`matches()` is fine: it gives a boolean. Often you need no lookup at all: an element function returns its element, and passes it to its callback. `strictErrors: false` turns this rule off, with W110, W111 and W126.

### W126

**`fetch()` gives an error status as a normal answer.** After a 404 or a 500 its promise resolves, `json()` reads the server's error message, and a cast calls that message a user. The failures it does throw, such as a lost connection, have no type:

```ts
type User = { name: string };
const user = await fetch("/api/me").then((r) => r.json() as Promise<User>); // ❌ W126
```

`fetchJson` checks the status and the data, and returns a [`Result`](guide/type-safety.md#result) that has the user only once you have checked `ok`:

```ts
declare const isUser: (value: unknown) => value is { name: string }; // @hide
const user = await fetchJson("/api/me", isUser);
if (user.ok) console.log(user.value.name);
else console.error(user.error.kind);
```

| Instead of | Write |
|---|---|
| `fetch(url).then((r) => r.json())` | `fetchJson(url, shape)` |
| `fetch(url, { method: "POST", body })`, a file, text or a stream | `fetchOk(url, { method: "POST", body })` |

[Requests](guide/type-safety.md#requests) has the shapes and every failure. `fetch(event.request)` is fine: a service worker hands on a request the page made, and gives it the answer as it is. `fetch.call()` and `fetch.bind()` aren't reported. `strictErrors: false` turns this rule off, with W110, W111 and W125; `"rules": { "W126": "off" }` turns off only this one.

### W127

**A lookup runs when nothing it looks for is on the page.** The element was removed before, or doesn't have its place yet, so the answer is known without running the code:

```ts
body(() => {
  const intro = main(() => { h1("Welcome"); });
  intro.remove();
  const found = query("main"); // ❌ W127: <main> was removed two lines up
});
```

Look for it while it is there, or leave the lookup out:

```ts
body(() => {
  const intro = main(() => { h1("Welcome"); });
  const found = query("main");
  if (found.ok) found.value.classList.add("leaving");
  setTimeout(() => { intro.remove(); }, 300);
});
```

The check knows in which order code runs, through function calls and callbacks:

| This runs first | and this after it |
|---|---|
| a line, with the functions it calls | the next line |
| all the code that runs now | the microtasks, promises, timers, frames, handlers and `onMount` callbacks it starts |
| a microtask | timers, frames and handlers |
| microtasks, and frames | those started after them |
| a timer | one started later with the same delay or a longer one |
| what you `await` | the code after the `await` |
| a step of a `then()` chain | the next step |

Nothing else has an order: a frame and a timer, two requests, two handlers. A lookup is reported only when *every* element it could find is out of reach each time it runs. One that is removed in only one branch, put back later, made again by `Show`, or given to a library may be there, and that is what the `Result` is for.

In an app that calls `mount()`, name its HTML file in [`pages`](guide/type-safety.md#fia-check-config). Without it, nothing is reported here, since the element may be in that file.

The other way around, an element gets its place on the page when its children are done. Until then, a lookup can't find it, or anything in it:

```ts
body(() => {
  main((el) => {
    h1("Welcome");
    const early = query("h1"); // ❌ W127: <main> isn't on the page yet
    const inside = query("h1", el); // ✅ looks in the element itself
  });
});
```

On a page `fia build` prerendered, such an early lookup finds the element the server wrote, so the same code gives two answers. Use the element you have, or look later: after the call, or in `onMount`.

### W128

**`remove()` runs before the element has its place.** Fia puts an element on the page when its children callback has ended. In that callback it is nowhere, so there is nothing to remove it from, and it is shown after all. `before()`, `after()` and `replaceWith()` do nothing there either:

```ts
main((el) => {
  h1("Welcome");
  el.remove(); // ❌ W128: <main> is shown all the same
});
```

On a prerendered page it is the other way around: there the element is the server's, and it goes. Remove the element when it has its place. Code that runs later is fine:

```ts
const splash = section(() => { h2("Loading"); });
splash.remove(); // ✅ it has its place now

main((el, onMount) => {
  h1("Welcome");
  queueMicrotask(() => { el.remove(); }); // ✅ runs when <main> is on the page
  onMount(() => { el.focus(); });
});
```

To decide whether something is shown, use `if`, or [`Show`](guide/control-flow.md) when a signal decides.

### W129

**An element is used after it was removed.** Nothing puts it back, so it isn't on the page any more: nobody sees a change to it, nobody can click it, and it has no size or place to read:

```ts
const notice = section(() => { h2("Saved"); });
notice.remove();
notice.append("Just now"); // ❌ W129: nobody sees what append() changes
notice.addEventListener("click", () => {}); // ❌ W129: nobody can click it
const { width } = notice.getBoundingClientRect(); // ❌ W129: always 0
```

Use the element before you remove it, or put it back on the page. Then the order is right, and nothing is reported:

```ts
const notice = section(() => { h2("Saved"); });
const { width } = notice.getBoundingClientRect();
notice.remove();
notice.append("Just now");
document.body.append(notice); // ✅ shown, with the new text
```

It counts for everything the element has: its text, attributes, classes, styles, size, listeners, `focus()`, `click()`, a `query()` in it and a second `remove()`. That goes for what is in the element too, and in the [order code runs in](#w127). Some of these do give an answer on a removed element, such as `textContent`. They are reported all the same: read it before the removal.

What `query()` and `queryAll()` find in an element you made is followed as well, one by one:

```ts
div({ class: "wrapper" }, (wrapper) => {
  const first = p("1");
  p("2");
  const found = queryAll("p", wrapper);
  if (found.ok) found.value.forEach((each, i) => { if (i === 0) each.remove(); });
  first.classList.add("removed"); // ❌ W129: first was removed in the loop
});
```

Only an element the source shows all of is reported. One that is returned, kept in a list, copied with `cloneNode()` or given to a library may still come back, and so may one whose children are moved elsewhere.

## Performance

The `P3xx` codes mark code that works but is provably slow. Only [`fia-analyzer`](guide/type-safety.md#fia-check-performance) reports them, at compile time, so they fail `bun run check` in apps made with `bun create fia`. A rule is here only when a real engine measurably slows down and the source alone proves the code triggers it. The numbers below are from Node 22 (V8, as in Chrome and Edge) and Bun (JavaScriptCore, as in Safari).

### P301

**`delete` removed a property the object's type declares.** V8 gives objects with the same properties a shared hidden class, so reading a property is a load from a fixed offset. `delete` takes the object out of that scheme: from then on V8 stores it as a dictionary, even when the deleted property was the last one added. Property reads on such objects measured 26× slower in V8; JavaScriptCore showed no difference. Assign `undefined` instead, which keeps the shape:

```ts
type Draft = { title: string; note?: string | undefined };

function clearNote(draft: Draft): void {
  delete draft.note; // ❌ P301: draft becomes a dictionary
  draft.note = undefined; // ✅ same hidden class
}
```

Under `exactOptionalPropertyTypes`, `note?: string` doesn't accept `undefined`: declare it `note?: string | undefined`. To copy an object without a property, destructure it (`const { note, ...rest } = draft`). For keys that come and go, use a `Map`.

Not reported: a key deleted through a variable (`delete cache[key]`) or covered only by an index signature (`Record<string, T>`), since those objects are used as dictionaries already, and an array element, which leaves a hole: filled arrays with holes measured as fast as packed ones in both engines.

Declare the property `T | undefined` and set it:

```ts
type Note = { title: string; text?: string | undefined };

function clearText(note: Note): void {
  note.text = undefined;
}
```

### P302

**A signal or store property is read on every iteration of a loop inside an effect or computed, and nothing in the loop writes it.** Each `.value`, call (`count()`) or store key read runs Fia's dependency tracking, and a store read is a `Proxy` trap too. Nothing in the loop changes the value, so every read after the first is wasted work. Read it once before the loop:

```ts
type Row = { id: number; label: string };
const rows = $({ list: [] as Row[], selected: 0 }, "selected");

const slow = $(() => rows.list.map((row) => row.id === rows.selected)); // ❌ P302: one read per row

const flags = $(() => {
  const selected = rows.selected; // ✅ one read
  return rows.list.map((row) => row.id === selected);
});
```

Over 10,000 rows, reading once was 1.4× to 6.7× faster in V8 and JavaScriptCore: a signal in a `for` loop, a store array indexed in a `for` loop, and a store key compared in a `.map()` callback (about 5× in both engines).

The computed or effect still depends on the value, as before. The one difference: it now depends on it even when the loop runs zero times, which matters only for an effect with side effects.

Loops are `for`, `for…of`, `for…in`, `while` and `do`, plus the callbacks of an array's, `Set`'s or `Map`'s `forEach`, `map`, `filter`, `reduce`, `some`, `every`, `find` and the like. A loop that writes any signal, or calls a function that could, isn't reported: the write may change the value, directly or through another effect, and reading it once would then give another result. Only reads that run on every iteration are reported: not those in an `if` branch, after a `continue`, `break` or `return`, on the right of `&&`, `||` or `??`, or in a function the loop creates. Async effects, and loops that write the value, are skipped.

When each row of a rendered list asks "am I selected?", [`selector()`](guide/reactivity.md#selection-one-value-many-keys) goes further: each row depends on its own key, so a selection change updates two rows instead of re-checking all of them.

## Accessibility

The `W2xx` codes are accessibility problems, held against WCAG 2.2 AA. [`fia-analyzer`](guide/type-safety.md#names) reports what the source can settle, as errors, before the code runs. Fia's accessibility audit checks the rendered page for all of them. You see its warnings in three places: live in the console while you develop (`enableDiagnostics()` runs the audit after every DOM change), as test failures from `expectAccessible()`, and from `audit()` in `fia/a11y` if you call it yourself. Each message names the element, what is wrong, how to fix it and the WCAG success criterion. [Accessibility](guide/accessibility.md) explains how the audit works and what it can't check.

```text
[Fia W203] <button class="icon"> has no accessible name, so screen readers announce only "button". Give it text (button("Save", onSave)), or an aria-label for an icon-only button: button({ "aria-label": "Close" }, () => icon()). (WCAG 4.1.2) See https://o-sofos.github.io/fia/#/errors#w203
```

### W201

**An image has no text alternative** (WCAG 1.1.1). Screen readers read out the file name, or nothing. Say what the image shows or does; if it is purely decorative, give it an empty `alt` so screen readers skip it. `img` requires `alt` at the type level, so you see this for images in markup or made with `document.createElement()`, and for `role="img"` with no name.

A drawing (`svg`) needs a decision too, because nothing in it says whether it matters: hide decoration with `ariaHidden: true`, and give a drawing that shows something `role: "img"` and a name. Inside a button or a link that has its own name, a drawing needs neither.

An `object` or `embed` needs a `title` that says what it holds. An `object` can have content instead, which people get when the browser can't show the file.

```ts
svg({ viewBox: "0 0 8 8", ariaHidden: true }, () => svgCircle({ cx: 4, cy: 4, r: 4 })); // decorative
svg({ viewBox: "0 0 8 8", role: "img", ariaLabel: "Online" }, () => svgCircle({ cx: 4, cy: 4, r: 4 }));
img({ src: "/team.jpg", alt: "The team at the 2025 offsite" });
img({ src: "/divider.svg", alt: "" }); // decorative
span({ role: "img", ariaLabel: "4 out of 5 stars" }, () => span("★★★★☆"));
object({ data: "/prices.pdf", type: "application/pdf", title: "Price list 2026" });
```

### W202

**Alt text is a file name or a placeholder** (`"IMG_2041.jpg"`, `"image"`, `"photo"`), not a description (WCAG 1.1.1). Screen readers already announce it as an image; the alt text should say what it shows or what it does.

```ts
img({ src: "/q3.png", alt: "Revenue doubled from Q2 to Q3" });
```

### W203

**A button has no accessible name** (WCAG 4.1.2), so screen readers announce only "button". Give it text, or an `ariaLabel` if it shows only an icon. The same goes for a `summary`, the button that opens a `details`:

```ts
button("Save", () => {});
button({ ariaLabel: "Close", onclick: () => {} }, () => span("×", { ariaHidden: "true" }));
```

### W204

**A link has no accessible name** (WCAG 2.4.4). Give it text, an `ariaLabel` for an icon link, or alt text on the image it wraps:

```ts
a("/pricing", "Pricing");
a({ href: "/" }, () => img({ src: "/logo.svg", alt: "Acme home" }));
```

### W205

**A form field has no label** (WCAG 3.3.2). Wrap it in a `label`, point a label at its id, or give it an `ariaLabel`. A placeholder is not a label: it disappears as soon as someone types, and many screen readers don't announce it.

```ts
label({ htmlFor: "email", textContent: "Email" });
input({ id: "email", type: "email", autocomplete: "email" });

label(() => {
  input({ type: "checkbox" });
  span(" Remember me");
});
```

### W206

**A frame has no title** (WCAG 4.1.2). Screen readers announce frames by their title; say what the frame holds:

```ts
iframe({ src: "https://maps.example.com/office", title: "Map of our office" });
```

### W207

**The page has no language**, or `<html lang>` isn't a valid language tag (WCAG 3.1.1). Screen readers pick their voice and pronunciation from it. Set it with `html()` in `main.ts`:

```ts
html({ lang: "en" }, () => {
  body(() => main(() => h1("Hello")));
});
```

or in `index.html`, if the app has one: `<html lang="en">`. `fia-analyzer` reports an `index.html` without it, unless the app sets `document.documentElement.lang`.

### W208

**An element's `lang` isn't a valid language tag** (WCAG 3.1.2). Use a BCP 47 tag such as `en`, `en-GB`, `fr` or `pt-BR`, with a hyphen, not an underscore:

```ts
p("Bonjour tout le monde", { lang: "fr" });
```

### W209

**The page has no `<title>`** (WCAG 2.4.2). The title is the first thing a screen reader says and what tabs and history show. Add one with `head(() => title("Prices | Acme"))` in `main.ts`, or in `index.html`. In a single-page app, keep it current as the view changes: `title()` takes a signal.

```ts
html({ lang: "en" }, () => {
  head(() => title("Prices | Acme"));
  body(() => main(() => h1("Prices")));
});
```

### W210

**A heading skips a level**, such as an `h4` right after an `h2` (best practice, WCAG 1.3.1). Screen-reader users move around a page by its headings, and a skipped level suggests missing content. `fia-analyzer` follows headings through components and the callbacks passed to them, so a `Card` that renders an `h2` around an `h4` you passed is reported on your `h4`. Go down one level at a time and change how a heading looks with CSS, not by picking a different level. Turn best-practice rules off with `bestPractices: false`.

```ts
h2("Billing");
h3("Invoices"); // one level down, not h4
```

### W211

**A heading has no text** (WCAG 2.4.6). Give it text, or use a plain element if it isn't a heading.

```ts
h2("Invoices");
```

### W212

**A list is malformed** (WCAG 1.3.1): something other than `li` directly inside `ul` or `ol`, something other than `dt`, `dd` or `div` inside `dl`, or an `li` outside a list. A `ul` you gave another role (`group`, `tablist`) isn't a list, so its items aren't checked. Screen readers announce "list, 3 items" from this structure.

```ts
ul(() => {
  li("First");
  li("Second");
});
```

### W213

**A data table has no header cells** (WCAG 1.3.1), so screen readers can't say which column a cell is in. Use `th`, with `scope` where it helps. A table used only for layout should have `role: "presentation"`. Also reported:

- a `scope` other than `col`, `row`, `colgroup` or `rowgroup`
- a `th` with nothing in it. Say what the column is for (`th("Actions")`), or use `td()` for a corner that heads nothing
- a title written as a cell across the first row. Use `caption()`, which gives the table its name

```ts
table(() => {
  caption("The team");
  thead(() => tr(() => { th("Name", { scope: "col" }); th("Role", { scope: "col" }); }));
  tbody(() => tr(() => { td("Ada"); td("Engineer"); }));
});
```

### W214

**Two elements share an id** (WCAG 4.1.2). Labels and ARIA references reach only the first one, so the second field ends up unlabelled. Components rendered more than once must generate their ids:

```ts
let nextId = 0;
function Field(text: string) {
  const id = `field-${nextId++}`;
  label({ htmlFor: id, textContent: text });
  input({ id });
}
```

Elements that are never there together may share an id: in two branches of a `Show` or `Match`, or when the first has left the page before the second is created. `fia-analyzer` knows it has left when the code has just called its unmount function or `remove()`, or when a later `mount()` has the same target, which it clears:

```ts
declare const left: HTMLElement; // @hide
declare const right: HTMLElement; // @hide
const stop = mount(() => p("Saving", { id: "status" }), left);
setTimeout(() => {
  stop();
  mount(() => p("Saved", { id: "status" }), right); // ✅ the first is gone
}, 1000);
```

### W215

**A role or ARIA attribute doesn't exist, or has a value it doesn't accept** (WCAG 4.1.2): `role="buton"`, `aria-labeledby` (the attribute is `aria-labelledby`), `aria-pressed="yes"`. Fia's ARIA types reject these in props, and `fia-analyzer` in a string of HTML and in `setAttribute()`. Prefer the native element to an ARIA role wherever one exists.

A value outside its range is reported too: `ariaValueNow` must be between `ariaValueMin` and `ariaValueMax`, which are 0 and 100 when a progress bar, meter or slider doesn't set them.

```ts
div({ role: "progressbar", ariaLabel: "Upload", ariaValueNow: 150, ariaValueMax: 200 });
```

### W216

**A role is missing a state it requires** (WCAG 4.1.2), such as `role="checkbox"` without `aria-checked`, `role="slider"` without `aria-valuenow`, or `role="heading"` without `aria-level`. Add the state and keep it in sync, or use the native element, which manages it for you:

```ts
const agreed = $(Mut(false));
label(() => {
  input({ type: "checkbox", checked: agreed, onchange: (e) => (agreed.value = e.currentTarget.checked) });
  span(" I agree");
});
```

### W217

**An ARIA reference or `label for` points at an id that doesn't exist** (WCAG 1.3.1): `aria-labelledby`, `aria-describedby`, `aria-controls` and the rest. Point it at an element on the page, or render the target before the element that refers to it. A closed popup may be missing: `aria-controls` isn't checked while the element says `aria-expanded="false"` or `aria-selected="false"`.

The `headers` of a table cell are checked too: each must be the id of another cell in the same table. Most tables don't need them, only `scope`.

```ts
label("Email", { htmlFor: "contact-email" });
input({ id: "contact-email", type: "email", autocomplete: "email", ariaDescribedBy: "email-help" });
p("We only use it for receipts.", { id: "email-help" });
```

### W218

**Something focusable is inside `aria-hidden="true"`** (WCAG 4.1.2). Keyboard users tab onto it, but screen readers announce nothing. Remove `aria-hidden`, take the element out of the tab order (`tabIndex: -1`, `disabled`), or make the whole hidden region `inert`, which does both.

```ts
div({ inert: true }, () => { // no focus, and nothing announced
  a("/pricing", "Pricing");
});
```

### W219

**A mouse can do something here that a keyboard can't** (WCAG 2.1.1). A `div` or `span` with `onclick` can't take focus, and Enter and Space do nothing on it. Use `button` for actions and `a` for navigation; they do both for free.

```ts
// ❌ div({ class: "card", onclick: open }, …)
button({ class: "card", onclick: () => {} }, () => {
  h3("Project Apollo");
  p("Updated today");
});
```

`fia-analyzer` runs each handler for every element its event can start on, and looks at what it changes. Then it asks whether a key press, focus or a submitted form changes the same thing. So **event delegation is fine**: Enter on a button clicks it, and that click bubbles to the list.

```ts
ul({
  onclick: (e) => {
    const pressed = closest("button", e.target);
    if (pressed.ok) console.log(pressed.value.value);
  },
}, () => {
  li(() => button("Delete", { value: "1" }));
  li(() => button("Delete", { value: "2" }));
});
```

These are fine for the same reason: a backdrop that closes a `dialog` (Escape does too), a clickable `div` next to a button that does the same, and a handler that only calls `stopPropagation()` or moves focus. These aren't:

- One item of the list has no control inside, or has it only some of the time.
- The handler is on a card, and the only control inside is a Delete button: pressing it opens the card *and* deletes. Make the title a button or a link too.
- The handler is for `mousedown` or `dblclick`, which no key fires.
- The only key that does the same is a shortcut that isn't there with it: a `keydown` listener on `document` that another page, another route or the other branch of a `Show` adds. One in the layout around it counts, and so does one a file adds for the whole page.

```ts
interface Project { id: string; name: string } // @hide
declare const projects: readonly Project[]; // @hide
declare function open(id: string): void; // @hide
declare function remove(id: string): void; // @hide
Each(projects, (project) => {
  article({ onclick: () => open(project.id) }, () => {
    h3(() => button(project.name)); // Enter here opens the project, like a click on the card
    button("Delete", { ariaLabel: `Delete ${project.name}`, onclick: (e) => { e.stopPropagation(); remove(project.id); } });
  });
});
```

If it really must stay a `div`, it needs a widget `role`, `tabIndex: 0` and an `onkeydown` that handles the keys of that role; the message says which are missing. The audit looks at the rendered page, where it can't see what a handler does: it reports a click handler when nothing inside its element can be clicked from the keyboard.

### W220

**An element has a positive `tabindex`** (WCAG 2.4.3). It jumps ahead of everything else in the tab order, which is rarely what a keyboard user expects. Use `tabIndex: 0` to make something focusable in reading order, and reorder the DOM if the order is wrong.

```ts
div({ role: "region", ariaLabel: "Log", tabIndex: 0, style: { overflow: "auto", maxHeight: "20rem" } }, () => p("Started"));
```

### W221

**An element has a widget role (`button`, `link`, `checkbox`, `tab`, …) but can't take focus** (WCAG 2.1.1). Add `tabIndex: 0`, or `-1` for the inactive items of a widget that moves focus with a roving tabindex. Items whose widget uses `aria-activedescendant` aren't reported, whether the widget contains them or, like a combobox input, points at their popup with `aria-controls`.

```ts
declare function save(): void; // @hide
button("Save", save); // has the role, the focus and the keys

div({
  role: "button", tabIndex: 0, onclick: save,
  onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") save(); },
}, () => span("Save"));
```

### W222

**The focus outline is removed with no replacement** (WCAG 2.4.7), by an inline `outline: none` or a stylesheet rule like `button:focus { outline: none }`. Keyboard users then can't see where they are. An inline `outline: none` passes when a stylesheet's `:focus` or `:focus-visible` rule for that element shows focus another way (a shadow, border or background); a border that is always there doesn't count. `fia-analyzer` compares how each control looks with focus and without, in your `style` props, your `style()` rules and the CSS files your app imports. It says nothing about text fields, where the caret shows focus. Keep the outline, or style a clear indicator for `:focus-visible`:

```css
button:focus-visible {
  outline: 3px solid #1a73e8;
  outline-offset: 2px;
}
```

### W223

**A button or link contains another interactive element** (WCAG 4.1.2): a link inside a button, a button inside a link. Keyboards and screen readers can't reach the inner control reliably. Put the controls next to each other instead.

```ts
declare function remove(): void; // @hide
div(() => {
  a("/files/report", "Report");
  button("Delete report", remove); // next to the link, not in it
});
```

### W224

**Text doesn't contrast enough with its background** (WCAG 1.4.3). AA needs 4.5:1 for normal text and 3:1 for large text (24px, or 18.66px bold); with `level: "AAA"` the audit holds you to 7:1 and 4.5:1 (WCAG 1.4.6). The message gives the measured ratio and both colours. Darken the text, or lighten what is behind it.

`fia-analyzer` works out both colours from your `style` props, your `style()` rules and the CSS files your app imports: which rule wins, custom properties, what an element takes from those around it, light and dark mode, and the colours under the pointer. A placeholder counts as text. It holds text to 4.5:1 when its size is known to be small, and to 3:1 when it can't tell. When a colour can't be known (a class no stylesheet here mentions, a picture behind the text), it says nothing, and the audit measures the page.

```ts
p("Updated today", { style: { color: "#595959", backgroundColor: "#ffffff" } }); // 7:1
```

Check a pair with `contrastRatio()` from `fia/a11y`:

```ts
import { contrastRatio } from "fia/a11y";

contrastRatio("#999999", "#ffffff"); // 2.85: fails
contrastRatio("#767676", "#ffffff"); // 4.54: passes AA
```

Text over a background image and disabled controls are skipped, since the audit can't measure the first and WCAG exempts the second.

### W225

**A video has no captions** (WCAG 1.2.2). Add a captions track. A video with no meaningful sound, such as a background loop, should be `muted`, which the audit takes as a sign that it needs none.

```ts
video({ src: "/talk.mp4", controls: true }, () => {
  track({ kind: "captions", src: "/talk.en.vtt", srclang: "en", label: "English" });
});
```

### W226

**Audio or video plays sound by itself** (WCAG 1.4.2). Sound that starts on page load talks over screen readers. Add `muted` (people can unmute), or don't autoplay.

```ts
video({ src: "/tour.mp4", autoplay: true, muted: true, controls: true }, () => {
  track({ kind: "captions", src: "/tour.vtt", srclang: "en", label: "English" });
});
```

### W227

**The viewport blocks zoom** with `user-scalable=no` or a `maximum-scale` below 2 (WCAG 1.4.4). People with low vision zoom to read. Use:

```ts
head(() => meta({ name: "viewport", content: "width=device-width, initial-scale=1" }));
```

or, in an HTML file:

```html
<meta name="viewport" content="width=device-width, initial-scale=1">
```

### W228

**The page refreshes or redirects on a timer** with `<meta http-equiv="refresh">` (WCAG 2.2.1), which may not leave people time to finish reading. Redirect on the server, or let people choose when to move on.

```ts
button("Load new results", () => location.reload()); // people choose when
```

### W229

**A `marquee` or `blink` element** moves with no way to stop it (WCAG 2.2.2). Remove it. If motion matters, animate with CSS, give people a pause control, and respect `prefers-reduced-motion`.

```ts
p("The sale ends today.", { class: "notice" });
```

### W230

**An `autocomplete` value isn't an autofill token** (WCAG 1.3.5), so browsers can't fill the field and assistive tech can't tell what it asks for. Use the standard tokens: `name`, `email`, `tel`, `street-address`, `postal-code`, `cc-number`, `one-time-code`, `new-password` and the rest, optionally after `shipping`/`billing` or `section-*`.

```ts
label("Email", { htmlFor: "account-email" });
input({ id: "account-email", type: "email", autocomplete: "email" });
```

### W231

**The page has no `main` landmark** (best practice, WCAG 2.4.1), so keyboard and screen-reader users can't jump past the navigation to the content. Render `main()` around the app (`body(() => main(App))`), or mount it into `<main id="app"></main>` in `index.html`.

```ts
body(() => {
  nav(() => a("/docs", "Docs"));
  main(() => h1("My app"));
});
```

### W232

**A dialog or custom widget has no accessible name** (WCAG 4.1.2). Screen readers announce a dialog by its name when it opens; a custom slider, listbox or tab needs one to be identified. Point `ariaLabelledBy` at its visible title, or use `ariaLabel`:

```ts
dialog({ ariaLabelledBy: "confirm-title" }, () => {
  h2("Delete this file?", { id: "confirm-title" });
  button("Delete", () => {});
});
```

### W233

**A control's accessible name doesn't contain its visible label** (WCAG 2.5.3). People who use speech input say what they see ("click Buy now"), and that works only if the name the control exposes includes those words. An `ariaLabel` replaces the visible text as the name, so it has to repeat it. Usually the fix is to drop the `ariaLabel`; when the name needs more context, start it with the visible text:

```ts
a({ href: "#/" }, () => {
  span("fia");
  span("v0.8.1");
}); // named "fia v0.8.1" by its text

a({ href: "/pricing", ariaLabel: "Read more about pricing" }, () => span("Read more"));
```

Case and punctuation don't matter, and symbols such as `×` or `›` aren't text labels, so an icon button may still say `ariaLabel: "Close dialog"`. A shortcut hint shown inside the control (`kbd("Ctrl K")`) is visible text too: let the content name the control and declare the keys with `ariaKeyShortcuts: "Control+K"` rather than covering both with an `ariaLabel`.

### W234

**The page has no level-1 heading (`<h1>`)** (best practice, WCAG 1.3.1), so screen-reader and keyboard users lack a clear top-level heading for the page's content. Add one `h1()` describing the main content of the page (or an element with `role: "heading"` and `ariaLevel: 1`).

```ts
main(() => {
  h1("Invoices");
  p("Nothing is due.");
});
```

### W235

**The page has more than one level-1 heading (`<h1>`)** (best practice, WCAG 1.3.1). HTML has no document outline algorithm: multiple visible `<h1>` headings make the page hierarchy ambiguous for screen-reader and keyboard users. Keep one `h1()` for the page's main heading and use `h2()`–`h6()` for subsections. `fia-analyzer` enforces this across nested elements and imported helpers (treating `Show(cond, { then, else })`, `Match()`, `if/else`, `switch`, and ternaries as mutually exclusive branches), and `fia/a11y` checks exposed headings on the rendered page. Turn best-practice rules off with `bestPractices: false`.

```ts
main(() => {
  h1("Invoices");
  h2("Due");
  h2("Paid");
});
```

### W236

**An element has a role it can't have.** The role replaces what the element is, and some replacements make no sense: a `main` with `role: "button"` hides the page's content behind a control. [ARIA in HTML](https://www.w3.org/TR/html-aria/) lists the roles each element may have. Remove the role, or put it on a `div`, or use the element made for it.

Also reported: `role: "directory"`, which ARIA has withdrawn (use `list`), and `role: "none"` or `"presentation"` on something that takes focus, where browsers ignore it.

```ts
declare function save(): void; // @hide
div({ role: "group", ariaLabel: "Formatting" }, () => { button("Bold", save); });
button("Dark mode", { role: "switch", ariaChecked: true }, save); // a button may be a switch
```

### W237

**A name on an element that can't have one** (WCAG 4.1.2). Screen readers read a plain `div`, `span` or `p` by its text, and may ignore its `ariaLabel`. Put the words in the text, or give the element a role that has a name:

```ts
span({ role: "img", ariaLabel: "4 out of 5 stars" }, () => span("★★★★☆"));
div({ role: "group", ariaLabel: "Text size" }, () => { button("A", () => {}); });
```

### W238

**An ARIA attribute the element's role doesn't support** (WCAG 4.1.2), so screen readers ignore it. Usually it is on the wrong element: `ariaExpanded` goes on the button that opens a panel, not on the panel, and `ariaSelected` belongs to a `tab` or `option`, while a toggle button has `ariaPressed`. Native checkboxes and radio buttons say themselves whether they are checked, so they take `checked` instead of `ariaChecked`.

```ts
const open = $(Mut(false)); // @hide
button("Filters", { ariaExpanded: open, ariaControls: "filters", onclick: () => { open.value = !open.value; } });
Show(open, () => div({ id: "filters" }, () => p("…")));
button("Bold", { ariaPressed: true, onclick: () => {} });
```

### W239

**A role outside the one it belongs to** (WCAG 1.3.1). A `tab` means something only in a `tablist`, an `option` in a `listbox`, a `row` in a table or grid. Plain elements may be in between, but nothing with a role of its own:

```ts
declare function show(tab: string): void; // @hide
declare function moveWithArrows(e: KeyboardEvent): void; // @hide
div({ role: "tablist", ariaLabel: "Account", onkeydown: moveWithArrows }, () => {
  button("Profile", { role: "tab", ariaSelected: true }, () => show("profile"));
  button("Billing", { role: "tab", ariaSelected: false }, () => show("billing"));
});
```

A tab list also handles the arrow keys ([W248](#w248)).

### W240

**A role without the parts it is made of** (WCAG 1.3.1). A `menu` has menu items, a `tablist` has tabs and a `listbox` has options; without them a screen reader announces an empty widget. A plain button in a menu is reported too, because it can't be reached the way menu items are. Give the items their role, or drop the role around them: a list of links needs no `menu`.

```ts
nav({ ariaLabel: "Main" }, () => {
  ul(() => { li(() => a("/docs", "Docs")); });
});
```

### W241

**A label that labels nothing** (WCAG 1.3.1). Clicking it does nothing, and the field next to it has no name. Put the control inside the label, or point the label at its id. A label can't name a custom widget: give that an `ariaLabelledBy` instead, and use a `span` for its text.

```ts
label("Email", { htmlFor: "work-email" });
input({ id: "work-email", type: "email", autocomplete: "email" });
```

### W242

**A link that goes nowhere.** `href: "#"` jumps to the top of the page and a `javascript:` address isn't a place, but screen readers still announce a link, and people try to open it in a new tab. Use `button()` for an action, and `"#top"` when the top of the page is really meant.

A link to a place in the page, such as `"#content"`, needs an element with that id. `fia-analyzer` checks this when the page's `body()` is in the source, except in an app that reads the hash itself (`location.hash`, `hashchange`, `popstate` or `navigation`), where `#about` may be a route. The audit checks the link people get to first with Tab, which is where a "Skip to content" link goes:

```ts
declare function openHelp(): void; // @hide
button("Help", openHelp);
a("#top", "Back to top");
a("#content", "Skip to content");
main({ id: "content" }, () => h1("Orders"));
```

### W243

**Two landmarks people can't tell apart.** Screen readers list a page's landmarks, so two `nav` elements with no name are announced alike. Name each one after what it holds, without the word "navigation", and keep a single `main`, page `header` and page `footer`:

```ts
nav({ ariaLabel: "Main" }, () => a("/docs", "Docs"));
nav({ ariaLabel: "Breadcrumb" }, () => a("/", "Home"));
```

### W244

**Something happens only on hover** (WCAG 2.1.1). A keyboard doesn't hover, and neither does a finger. Do the same on focus, or when a button is pressed. A hover that only changes colours, or that a click or key does too, isn't reported.

```ts
const tip = $(Mut(false));
button("Password rules", {
  onmouseenter: () => { tip.value = true; },
  onfocus: () => { tip.value = true; },
  onmouseleave: () => { tip.value = false; },
  onblur: () => { tip.value = false; },
});
```

### W245

**Something happens as soon as the pointer goes down** (WCAG 2.5.2). People who touch the wrong thing slide off it before they let go, and `click` respects that; `mousedown`, `pointerdown` and `touchstart` don't. Use `onclick`. A pressed look that ends on release is fine, and so is a `mousedown` that only calls `preventDefault()` to keep focus in a field:

```ts
declare function pick(): void; // @hide
button("Rome", { onmousedown: (e) => e.preventDefault(), onclick: pick });
```

### W246

**A shortcut is one character and works on the whole page** (WCAG 2.1.4). People who control their computer by voice say words, and each letter sets off a shortcut. Ask for Ctrl, Alt or ⌘ with the key, or let people turn it off:

```ts
declare function openSearch(): void; // @hide
const shortcuts = $(Mut(true)); // a setting people can change
document.addEventListener("keydown", (e) => {
  if (e.key === "k" && (e.ctrlKey || e.metaKey)) openSearch();
  if (shortcuts.value && e.key === "/") openSearch();
});
```

A key that works only while something has focus, in an `onkeydown` on that element, is fine.

### W247

**Dragging is the only way to do something** (WCAG 2.5.7). Many people can't hold a button and move at the same time. Keep the drag, and add buttons that make the same change:

```ts
declare const tasks: readonly { id: string; title: string }[]; // @hide
declare function move(id: string, to: number): void; // @hide
ul(() => {
  Each(tasks, (task, i) => {
    li({ draggable: true, ondragover: (e) => e.preventDefault(), ondrop: (e) => move(e.dataTransfer?.getData("text") ?? "", i) }, () => {
      span(task.title);
      button("Move up", { ariaLabel: `Move up: ${task.title}`, onclick: () => move(task.id, i - 1) });
      button("Move down", { ariaLabel: `Move down: ${task.title}`, onclick: () => move(task.id, i + 1) });
    });
  });
});
```

For a file drop zone, add `input({ type: "file" })` that passes its files to the same function. For a splitter or a slider, handle the arrow keys, or use `input({ type: "range" })`.

### W248

**A custom widget doesn't have its keys.** A role tells people how something works: in a `tablist`, `listbox`, `menu`, `radiogroup`, `tree` or `grid` the arrow keys move between items, in a `slider` or `spinbutton` they change the value, and in a `combobox` Down moves into the list. The keys are those of the [ARIA Authoring Practices](https://www.w3.org/WAI/ARIA/apg/patterns/). `fia-analyzer` presses each one on what can have focus in the widget and reports those that do nothing:

```ts
const sizes = ["S", "M", "L"] as const;
const size = $(Mut(0));
div({
  role: "slider", tabIndex: 0, ariaLabel: "Size",
  ariaValueNow: size, ariaValueMin: 0, ariaValueMax: 2, ariaValueText: $(() => sizes[size.value] ?? ""),
  onkeydown: (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowUp") size.value = Math.min(2, size.value + 1);
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") size.value = Math.max(0, size.value - 1);
  },
});
```

Often a simpler element is right: buttons with `ariaPressed` in a `role: "group"` instead of tabs, `select` instead of a `listbox`, radio inputs instead of a `radiogroup`. The [tabs example](examples.md#tabs) shows a complete tab list.

### W249

**The words a quick fix wrote are still there.** Where only you know what to say, a quick fix writes something like `"Say what it does"` with the cursor on it. Left in place, people would see it or hear it as the real name (WCAG 2.4.6, and 1.1.1 for alt text). Replace it with your own words:

```ts
button({ ariaLabel: "Say what it does", onclick: () => {} }, () => span("×", { ariaHidden: true })); // ❌ W249: the quick fix's words
button({ ariaLabel: "Close", onclick: () => {} }, () => span("×", { ariaHidden: true })); // ✅
```

It also reports the empty click handler that the fix for [W112](#w112) writes. The reason in an [`@fia-allow`](#w122) comment is reported as W122.

### W250

**Content outside every landmark** (best practice, WCAG 1.3.1). Landmarks are the parts of a page that `main()`, `header()`, `nav()`, `aside()` and `footer()` make, and `section()` or `form()` when it has a name. Many screen-reader users move from one to the next, so they can miss what is in none of them. Put it in the part it belongs to:

```ts
body(() => {
  main(() => h1("Orders"));
  p("© Acme"); // ❌ W250: in no landmark
});
```

```ts
body(() => {
  main(() => h1("Orders"));
  footer(() => p("© Acme"));
});
```

Some content is fine outside: a "Skip to content" link before `main()`, dialogs, menus and tooltips, and messages that are announced by themselves (`role: "status"`, `ariaLive`, `output()`). `fia-analyzer` reports only content that is certainly outside, on a page whose `body()` is in the source, so a component on its own is never reported for where it might end up. A page with no `main()` at all gets [W231](#w231) instead.

### W251

**Alt text repeats the text next to it** (best practice, WCAG 1.1.1). In a link or button that shows an image and its name, or a figure whose caption is the same as its `alt`, screen readers say the words twice. Next to its name, the image is decoration: give it an empty `alt`. In a figure, say what the image shows, which the caption doesn't:

```ts
a({ href: "/home" }, () => {
  img({ src: "/house.svg", alt: "Home" }); // ❌ W251: "Home" twice
  span("Home");
});
```

```ts
a({ href: "/home" }, () => {
  img({ src: "/house.svg", alt: "" });
  span("Home");
});
figure(() => {
  img({ src: "/team.jpg", alt: "Six people on a roof, with Athens behind them" });
  figcaption("Our team");
});
```

### W252

**A box that scrolls has nothing in it that takes focus** (WCAG 2.1.1). A mouse can scroll it, but not every browser lets a keyboard get to it, so some people can't read the rest. Let it take focus, and give it a role and a name so screen readers can say what it is:

```ts
div({ style: { overflow: "auto", height: "200px" } }, () => p("Terms and conditions...")); // ❌ W252: no way in with a keyboard
div({ tabIndex: 0, role: "group", ariaLabel: "Terms", style: { overflow: "auto", height: "200px" } }, () => p("Terms and conditions...")); // ✅
```

A box with a link, a button or a field in it passes: focus moves into it, and it scrolls. `fia-analyzer` reports a box whose own `style` has both a height and an `overflow` of `auto` or `scroll`. The audit measures the page and reports only boxes with something to scroll, so what it finds can depend on the size of the window.

### W253

**A control turns something on and off, and doesn't say which it is** (WCAG 4.1.2). People who see the page see the panel open or the button change colour. A screen reader says only what the button tells it. Pass the same signal to the attribute that fits:

- `ariaExpanded` when the button shows and hides something
- `ariaPressed` when it is a setting that is on or off
- `ariaChecked` for `role: "switch"`

```ts
const open = $(Mut(false));
button("Filters", () => { open.value = !open.value; }); // ❌ W253: open or closed?
Show(open, () => p("Filters"));
```

```ts
const open = $(Mut(false));
button("Filters", { ariaExpanded: open, onclick: () => { open.value = !open.value; } });
Show(open, () => p("Filters"));
```

It is also reported when the attribute is there but never changes, or says the opposite of what is shown. A button whose name says what it does next ("Show filters", then "Hide filters") needs no attribute.

### W254

**ARIA says the opposite of what the element does** (WCAG 4.1.2). ARIA changes what screen readers say and nothing else. A button with `ariaDisabled: true` is announced as disabled and still works when it is pressed, so its handler must return early. And `required: true` with `ariaRequired: "false"` says two things at once: leave the ARIA attribute out, because the native one says it already.

```ts
declare function pay(): void; // @hide
const ready = $(Mut(false));
button("Pay", { disabled: $(() => !ready.value), onclick: pay }); // can't be pressed, or reached with Tab
button("Pay", { // can be reached, so people can find out why it doesn't work yet
  ariaDisabled: $(() => !ready.value),
  onclick: () => { if (ready.value) pay(); },
});
```

### W255

**A button is gone once it is pressed, and focus with it** (WCAG 2.4.3). When the element that has focus leaves the page, focus goes back to the page itself. People who use a keyboard or a screen reader lose their place and may have to start from the top. Move focus to what takes the button's place:

```ts
const editing = $(Mut(false));
Show(editing, {
  then: () => {
    label("Name", { htmlFor: "name" });
    const field = input({ id: "name", type: "text", autocomplete: "name" });
    queueMicrotask(() => field.focus());
  },
  else: () => { button("Edit", () => { editing.value = true; }); },
});
```

When something closes, focus belongs on what opened it. A `dialog()` opened with `showModal()` does that by itself.

### W256

**A dialog opens without what `showModal()` does** (WCAG 2.4.3). `role: "dialog"` with `ariaModal: "true"` only says that it is a modal dialog. Focus stays on the page behind it, and Escape does nothing, until you write both. The `open` attribute of a `dialog()` has the same gap. `showModal()` moves focus in, keeps it there, closes on Escape, and gives focus back:

```ts
const sure = dialog({ ariaLabelledBy: "sure" }, () => {
  h2("Delete the file?", { id: "sure" });
  button("Cancel", () => { sure.close(); });
});
button("Delete", () => { sure.showModal(); });
```

### W257

**A field and its error don't know of each other** (WCAG 3.3.1). Someone who tabs back to a field hears its label and whether it is wrong, and nothing else on the page. Two attributes tell them the rest: `ariaInvalid` says that it is wrong, and `ariaDescribedBy` reads the error out with the field.

```ts
const failed = $(Mut(false));
label("Email", { htmlFor: "email" });
input({ id: "email", type: "email", autocomplete: "email", ariaInvalid: failed, ariaDescribedBy: $(() => (failed.value ? "email-error" : undefined)) });
Show(failed, () => p("Enter an email like ana@example.org", { id: "email-error", role: "alert" }));
```

### W258

**A message comes up and nothing reads it out** (WCAG 4.1.3). "Saved", "12 results" and "Name is required" are for people to notice without going to look for them. Screen readers read out changes inside an element with `role: "status"`, or `role: "alert"` for something urgent, and it must be on the page before its text is. So render it always, and put the `Show` inside:

```ts
declare function save(): Promise<void>; // @hide
const saved = $(Mut(false));
button("Save", async () => { await save(); saved.value = true; });
div({ role: "status" }, () => { Show(saved, () => p("Saved")); });
```

It is reported for a message that is only text and comes up after a form is sent, or after something was waited for, and for a `status` that is added together with its text. It isn't reported when the component moves focus, because people then hear what focus lands on.

### W259

**Tab doesn't leave an element** (WCAG 2.1.2). Tab is how people who use a keyboard move on. A handler that calls `preventDefault()` on it, to indent code for example, keeps them there. Let Escape give Tab back, and say so next to the field:

```ts
const code = $(Mut(""));
const indents = $(Mut(true));
label("Code", { htmlFor: "code" });
textarea({
  id: "code", ariaDescribedBy: "code-help",
  onfocus: () => { indents.value = true; },
  onkeydown: (e) => {
    if (e.key === "Escape") indents.value = false;
    if (e.key === "Tab" && indents.value) { e.preventDefault(); code.value += "  "; }
  },
});
p("Tab indents. Press Escape, then Tab, to move on.", { id: "code-help" });
```

A handler that moves focus itself, like one that keeps it inside a dialog, isn't reported.

### W260

**A timer leaves the page, or takes a control away** (WCAG 2.2.1). People who read with a screen reader, type with one hand or were called away need more time than you do. When the page reloads or goes elsewhere after five minutes, their work is gone. When "Undo" is there for five seconds, they never reach it. Leave a message with a control in it until people close it, and let them ask for more time:

```ts
const asks = $(Mut(false));
const leave = () => { location.href = "/signed-out"; };
let timer = setTimeout(leave, 20 * 60_000);
setTimeout(() => { asks.value = true; }, 18 * 60_000);
div({ role: "alert" }, () => {
  Show(asks, () => p("You will be signed out in 2 minutes."));
});
button("Stay signed in", () => { clearTimeout(timer); timer = setTimeout(leave, 20 * 60_000); asks.value = false; });
```

A timer that something else than `onCleanup` can clear isn't reported, nor one of 20 hours or more, nor a redirect in less than a second.

### W261

**Something moves by itself and can't be stopped** (WCAG 2.2.2). Slides that change every few seconds, blinking text and a video in a loop pull the eyes away from what people try to read, and some can't read on at all. Give them a button that pauses it:

```ts
const slide = $(Mut(0));
const paused = $(Mut(false));
const timer = setInterval(() => { if (!paused.value) slide.value = (slide.value + 1) % 3; }, 6000);
onCleanup(() => clearInterval(timer));
button("Pause", { ariaPressed: paused, onclick: () => { paused.value = !paused.value; } });
p($(() => `Slide ${slide.value + 1} of 3`));
```

A `video()` that starts by itself and loops needs `controls: true`, or a button that calls `pause()`.

The same goes for a CSS animation of text that never ends. Give it a number of times to run, turn it off under `@media (prefers-reduced-motion: reduce)`, or let a button set `animation-play-state: paused`.

### W262

**Only two fingers can do it** (WCAG 2.5.1). A pinch or a two-finger turn is impossible with a mouse, a head pointer or one finger. Keep the gesture, and add buttons that make the same change:

```ts
const zoom = $(Mut(1));
div({
  role: "img", ariaLabel: "Map of the centre",
  ontouchmove: (e) => { if (e.touches.length === 2) zoom.value = Math.abs(e.touches[0]!.clientX - e.touches[1]!.clientX) / 100; },
});
button("Zoom in", () => { zoom.value += 0.5; });
button("Zoom out", () => { zoom.value -= 0.5; });
```

### W263

**A field leaves the page, or sends the form, on focus or change** (WCAG 3.2.1 and 3.2.2). In a closed `select()`, arrow keys change the choice at each press on some systems, so people who use a keyboard end up at the first country in the list. On focus it is worse: they can't Tab past the field. Let the field hold the choice, and a button act on it:

```ts
const country = $(Mut("/gr"));
label("Country", { htmlFor: "country" });
select({ id: "country", onchange: (e) => { country.value = e.currentTarget.value; } }, () => {
  option("Greece", { value: "/gr" });
  option("France", { value: "/fr" });
});
button("Go", () => { location.href = country.value; });
```

A form whose `onsubmit` calls `preventDefault()` saves without leaving the page, so sending it on a change isn't reported.

### W264

**A password can't be pasted or filled in** (WCAG 3.3.8). Remembering a password and typing it without a mistake is a memory test, and many people can't pass it. Password managers do it for them, unless `onpaste` stops them or `autocomplete: "off"` asks them to stay away. Name what the field wants instead:

```ts
label("Password", { htmlFor: "password" });
input({ id: "password", type: "password", autocomplete: "current-password" });
```

Use `"new-password"` where people choose one, which makes the manager offer a strong one.

### W265

**Something shown on hover is in the way, or out of reach** (WCAG 1.4.13). People who zoom in see a small part of the page, and a tooltip may cover all of it. They must be able to close it with Escape, without moving the pointer, and to move the pointer onto it to read it. Put the handlers around both the control and what it shows:

```ts
declare function pay(): void; // @hide
const tip = $(Mut(false));
const show = () => { tip.value = true; };
const hide = () => { tip.value = false; };
div({ onmouseenter: show, onmouseleave: hide }, () => {
  button("Total", {
    ariaDescribedBy: "vat", onclick: pay, onfocus: show, onblur: hide,
    onkeydown: (e) => { if (e.key === "Escape") hide(); },
  });
  div({ id: "vat", role: "tooltip", hidden: $(() => !tip.value), textContent: "With 24% VAT" });
});
```

With `popover: "auto"`, the browser closes it on Escape.

### W266

**Only a pointer shows this** (WCAG 2.1.1). A menu or a row of buttons that appears on `:hover` isn't there for people who use a keyboard, a screen reader or a touch screen. With `opacity: 0` it is worse: Tab gets to buttons nobody sees. Show it on focus too:

```css
.menu:hover .links,
.menu:focus-within .links { display: block; }
```

Something in or around it must take focus for `:focus-within` to work. A button with `ariaExpanded` that opens the menu works for everyone, on touch screens too:

```ts
const open = $(Mut(false));
button("Products", { ariaExpanded: open, onclick: () => { open.value = !open.value; } });
ul({ hidden: $(() => !open.value) }, () => { li(() => a("/shoes", "Shoes")); });
```

### W267

**People can't see where a field is** (WCAG 1.4.11). A pale border on a pale background leaves nothing to aim at. The border must have 3:1 against what is inside or around it, or the field's own background must have that against the page. On white, `#949494` is the lightest gray that does.

```ts
label("City", { htmlFor: "city" });
input({ id: "city", type: "text", style: { border: "1px solid #767676", backgroundColor: "#ffffff" } });
```

A border only at the bottom is fine when it has the contrast, and so is a shadow. Disabled fields are exempt.

### W268

**Only its color tells a link from the text around it** (WCAG 1.4.1). About one man in twelve doesn't see colors well, and in bright sun nobody does. Keep the underline that browsers draw:

```ts
p(() => {
  span("By signing up you agree to the ");
  a("/terms", "terms", { style: { color: "#1a5fb4" } }); // underlined
});
```

Without one, the link's color must have 3:1 against the text's, and the underline must come back on `:hover` and `:focus-visible`. A bold link or one with a border passes, and links in a `nav` aren't checked: their place says what they are.

### W269

**Zooming in doesn't make this text larger** (WCAG 1.4.4). A size such as `4vw` depends on the window alone, and zooming doesn't change the window. Add a part that grows with the text size:

```css
h1 { font-size: calc(1rem + 3vw); }
h2 { font-size: clamp(1.25rem, 1rem + 2vw, 2.5rem); }
```

### W270

**This is wider than a small screen** (WCAG 1.4.10). At 400% zoom a page is 320 pixels wide, as on a small phone. A fixed width beyond that makes people scroll sideways and back for every line they read. Set the most it may be, not what it is:

```ts
div({ style: { maxWidth: "900px" } }, () => { p("Takes the room there is, up to 900 pixels."); });
```

Or set the width only where there is room for it, in `@media (min-width: 900px)`. Tables, pictures and code may be wider: put them in a box of their own with `overflow-x: auto`.

### W271

**Text is cut off when it takes more room** (WCAG 1.4.12). People set wider letter, word and line spacing to be able to read, and on a small screen text takes more lines. With a fixed height and `overflow: hidden`, what doesn't fit is gone. Give it a `min-height` instead, and let it grow:

```ts
p("Orders placed before noon are sent the same day.", { style: { minHeight: "3rem" } });
```

`fia-analyzer` estimates the room the text needs at 320 pixels with that spacing. One line that ends in an ellipsis isn't reported: make sure the whole text is somewhere people can get to.

### W272

**This flashes more than three times a second** (WCAG 2.3.1). Flashing light can cause seizures in people with photosensitive epilepsy, and it takes only a moment. `prefers-reduced-motion` is no excuse here, as people can be hurt before they set it. Fade slowly, or change once:

```css
.sale { animation: glow 3s 3; }
@keyframes glow { 50% { background: #fff3c4; } }
```

### W273

**Tab goes through these controls in another order than people see** (WCAG 2.4.3). `flex-direction: row-reverse` and `order` move things on the screen only. Tab and screen readers keep to the source, so focus jumps right, then left, then right again. Write them in the order people see:

```ts
declare function back(): void; // @hide
declare function next(): void; // @hide
div({ style: { display: "flex", justifyContent: "end", gap: "0.5rem" } }, () => {
  button("Back", back);
  button("Next", next);
});
```

### W274

**A bar covers what has focus** (WCAG 2.4.11). When people Tab back up a page, the browser scrolls just far enough to show the control, and a `header` with `position: sticky` or `fixed` is then on top of it. Tell the browser how much room the bar takes:

```css
html { scroll-padding-top: 5rem; }
```

For a bar at the bottom, set `scroll-padding-bottom`.

### W275

**This is too small to press** (WCAG 2.5.8). People with shaking hands, large fingers or a bumpy ride miss a target of 16 pixels. Make it at least 24 by 24. Padding counts, so an icon can stay small:

```ts
declare function close(): void; // @hide
button({ ariaLabel: "Close", style: { padding: "0.5rem" }, onclick: close }, () => {
  svg({ ariaHidden: true, width: 16, height: 16 });
});
```

A smaller one passes when it has enough room around it: a circle of 24 pixels on its middle must not touch another target. Links in a line of text are exempt, and so is a checkbox in a `label`, which people can press as well.

## To review {#review}

These codes are questions, not errors. Correct code can have any of them, so no tool can say they are wrong, and only a person can tell whether they help. [`fia-analyzer`](guide/type-safety.md#review) prints them as `review` and never fails on them. When the answer is that it's fine as it is, say why in a comment on the line above, and the question is gone: `// @fia-allow W281: this drawing is only decoration`.

### W276

**A link says only "click here" or "read more"** (WCAG 2.4.4). Screen reader users often go through a list of a page's links, where the text around them is missing. Say where the link goes:

```ts
a("/pricing", "Click here"); // ❌ W276: for what?
```

```ts
a("/pricing", "See the prices"); // ✅
```

When the design needs a short link, `ariaLabel: "Read more about prices"` gives it a longer name. Keep the words people see in it ([W233](#w233)).

### W277

**Several controls have the same name and do different things** (WCAG 2.4.6 and 2.4.4). In a list where every row has a "Delete" button, someone who can't see the row hears "Delete, Delete, Delete", and someone who says "click Delete" gets ten answers. Put the item in the name:

```ts
declare const files: readonly { id: string; name: string }[]; // @hide
declare function remove(id: string): void; // @hide
ul(() => {
  Each(files, (file) => li(() => {
    span(file.name);
    button("Delete", { ariaLabel: `Delete ${file.name}`, onclick: () => remove(file.id) });
  }));
});
```

A group with the item's name around the controls does the same: `div({ role: "group", ariaLabel: file.name }, ...)`. The code also asks about two links with one name and different addresses, and about two frames with one title.

### W278

**A name says nothing** (WCAG 2.4.6). A button called "×" is read as "multiplication sign", an emoji by its official name, and an icon font's `delete_forever` as those words. "Button" or "Label" says only what the role says already. Give it a name that says what it does:

```ts
declare function close(): void; // @hide
button("×", { ariaLabel: "Close", onclick: close });
```

### W279

**Words are in another language than the page** (WCAG 3.1.2). A screen reader reads Greek with an English voice as noise, or skips it. Say which language it is:

```ts
html({ lang: "en" }, () => {
  head(() => title("Languages | Acme"));
  body(() => main(() => {
    h1("Languages");
    a("/el", "Ελληνικά", { lang: "el" });
  }));
});
```

The letters give it away, so it is asked only where the two languages use different scripts. A proper name can stay as it is.

### W280

**Alt text may not say what the image shows** (WCAG 1.1.1). It is asked when:

- it starts with "image of" or "picture of", which screen readers say themselves
- it is longer than 150 characters, which is read in one go, with no way to stop and go back
- every image of a list has the same one
- two different images have the same one

```ts
img({ src: "/team.jpg", alt: "The team on a hike in Pelion" });
```

### W281

**A picture, sound or video may have no alternative** (WCAG 1.1.1, 1.2.1 and 1.2.2). It is asked about:

- a `canvas()` with no name and nothing in it. If it shows something, say what. If it is decoration, add `ariaHidden: true`.
- `audio()` with controls, and nothing called a transcript near it
- a `video()` that starts muted, but whose controls turn the sound on, with no captions
- a caption `track()` that doesn't say its language in `srclang`

```ts
canvas({ role: "img", ariaLabel: "Sales by month: they doubled from May to June" });
audio({ src: "/episode-1.mp3", controls: true });
a("/episode-1.txt", "Transcript of episode 1");
```

### W282

**Text looks like a heading, a list or paragraphs, and isn't one** (WCAG 1.3.1). Large bold text, lines that start with "•" and two `br()`s in a row show structure only to people who see it. Screen reader users move by headings, and hear how long a list is. Use the elements:

```ts
h2("Why Acme");
ul(() => {
  li("Fast");
  li("Small");
});
p("One paragraph.");
p("And another.");
```

### W283

**A group of choices doesn't say what they are for** (WCAG 1.3.1). "Basic, radio button, 1 of 2" leaves out the question. Put the choices in a `fieldset()` that starts with a `legend()`:

```ts
fieldset(() => {
  legend("Which plan?");
  for (const plan of ["Basic", "Pro"]) {
    label(() => { input({ type: "radio", name: "plan", value: plan }); span(plan); });
  }
});
```

A `fieldset()` with no `legend()` is asked about too, unless it has `disabled`, which people use to turn off a whole form.

### W284

**A field and its label say different things** (WCAG 3.3.2 and 2.5.3). It is asked when:

- the label has a star or "(required)", and the field has no `required` or `ariaRequired`
- the field's `ariaLabel` leaves out the label people see
- a field has two labels: some screen readers read only one

```ts
label("Name *", { htmlFor: "full-name" });
input({ id: "full-name", type: "text", autocomplete: "name", required: true });
```

### W285

**A field asks for something about a person, and doesn't tell browsers so** (WCAG 1.3.5). With `autocomplete`, browsers fill it in, which matters most to people for whom typing or remembering is hard. It applies to fields about the person who fills them in, not to a friend's email address:

```ts
label("Email", { htmlFor: "your-email" });
input({ id: "your-email", type: "email", autocomplete: "email" });
```

### W286

**Instructions take seeing the page** (WCAG 1.3.3). "Press the green button on the right" means nothing to someone who hears the page, and little to someone who doesn't see green. Name the thing too:

```ts
p("Press Save, the green button on the right.");
```

### W287

**Tab stops at plain text** (WCAG 2.4.3). Screen readers read text without `tabIndex`, so the stop only gives people who use a keyboard one more key to press. Leave it out:

```ts
p("Orders are sent within two days.");
```

A box that scrolls needs one ([W252](#w252)), and so does a custom widget. For an element that a script gives focus, use `tabIndex: -1`.

### W288

**A message is gone after a few seconds** (WCAG 2.2.1). People who read slowly, or who see only a part of the screen because they zoom in, may miss it. If it matters, leave it there until people close it, or until the next message:

```ts
const saved = $(Mut(false)); // @hide
div({ role: "status" }, () => {
  Show(saved, () => p("Your changes are saved."));
});
```

### W289

**The page's title fits any page** (WCAG 2.4.2). The title is how people find a tab, and the first thing a screen reader says. "Home" or "My app" doesn't tell pages or sites apart. Say the page, then the site:

```ts
head(() => title("Prices | Acme"));
```
