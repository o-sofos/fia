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
| [W123](#w123) | `fia-analyzer` | When the source fixes every class the element gets. `classList.contains()` with a class it never has is a compiler error. |
| [W124](#w124) | `fia-analyzer` | When the source shows everything the project renders. A tag that doesn't exist (`"buton"`) and a broken selector are compiler errors. |
| [W125](#w125) | `fia-analyzer` | On by default (`strictErrors: false` opts out). Disallows the DOM's own lookups in favor of `query()`, `queryAll()` and `closest()`. |
| [W201](#w201) | `fia-analyzer` | `img` without `alt` is a compiler error. The audit reports images built by hand. |
| [W202](#w202) | `fia-analyzer` | For alt text written in the source. The audit reports the rest. |
| [W203](#w203) | `fia-analyzer` | `button()` with no arguments is a compiler error. |
| [W204](#w204) | `fia-analyzer` | `a()` and `a(href)` are compiler errors. |
| [W205](#w205) | `fia-analyzer` | Follows ids and labels through components and lists. |
| [W206](#w206) | `fia-analyzer` | `iframe` without `title` is a compiler error. |
| [W207](#w207) | Compiler | `html()` requires `lang`, and a language written there is checked. The audit reports a page with its own HTML file. |
| [W208](#w208) | Compiler | For a `lang` written in the source. The audit reports the rest. |
| [W209](#w209) | `fia-analyzer` | When the source has a `head()`. The audit reports a page with its own HTML file. |
| [W210](#w210) | `fia-analyzer` | In the headings one component renders, with the components it calls. The audit reports the whole page. |
| [W211](#w211) | `fia-analyzer` | `h1()` to `h6()` with no arguments are compiler errors. |
| [W212](#w212) | Audit | `fia-analyzer` reports the same mistakes as W114. |
| [W213](#w213) | `fia-analyzer` | Including rows that components and lists render. |
| [W214](#w214) | `fia-analyzer` | Including an id a list repeats. |
| [W215](#w215) | Compiler | Values from outside the program are checked by the audit. |
| [W216](#w216) | Compiler | When the role is written in the element's props. |
| [W217](#w217) | `fia-analyzer` | Follows ids through components, lists and portals. |
| [W218](#w218) | `fia-analyzer` | Including a region that is hidden only at times. |
| [W219](#w219) | `fia-analyzer` | Runs each handler for every element its event can start on. The audit reports elements built by hand. |
| [W220](#w220) | Compiler | `tabIndex` is `0` or `-1`. |
| [W221](#w221) | `fia-analyzer` | Through components and `aria-activedescendant`. |
| [W222](#w222) | `fia-analyzer` | For a rule in `style()`. The audit reads CSS files. |
| [W223](#w223) | `fia-analyzer` | Including through components. |
| [W224](#w224) | `fia-analyzer` | For colours in one element's `style`. The audit reads CSS files. |
| [W225](#w225) | `fia-analyzer` |  |
| [W226](#w226) | Compiler | `autoplay` requires `muted`. |
| [W227](#w227) | `fia-analyzer` | The audit reports a page with its own HTML file. |
| [W228](#w228) | `fia-analyzer` |  |
| [W229](#w229) | Audit |  |
| [W230](#w230) | Compiler | For a value written in the source. The audit reports the rest. |
| [W231](#w231) | `fia-analyzer` | When the source has a `body()`. The audit reports a page with its own HTML file. |
| [W232](#w232) | `fia-analyzer` | The types require a name on roles such as `dialog` and `listbox`. |
| [W233](#w233) | `fia-analyzer` | When the source shows the name and the visible text. |
| [W234](#w234) | `fia-analyzer` | When the source has a `body()`. The audit reports a page with its own HTML file. |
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
| [P301](#p301) | `fia-analyzer` | Anywhere in your code. A key deleted through a variable, or covered only by an index signature, isn't reported: those objects are dictionaries already. |
| [P302](#p302) | `fia-analyzer` | In an effect's or computed's own body, for reads that run on every iteration. A read in a branch, or in a function the loop calls, isn't reported, and neither is any read when something the loop runs could write a signal. |

**Compiler** means `tsc` rejects the code. **`fia-analyzer`** means it type-checks, but [Fia's check](guide/type-safety.md#fia-check) fails the build on it: apps made with `bun create fia` run it in `bun run check`, and the [Fia extension for VS Code](guide/type-safety.md#fia-check-editor) underlines it as you type. **Run time** means only the running app can see it; `enableDiagnostics()` from `fia/dev` warns about it while you develop (see [Dev diagnostics](#dev-diagnostics)). **Audit** means the [accessibility audit](guide/accessibility.md) finds it in the rendered page, while you develop and in tests.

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
  button("Details", () => { open.value = !open.value; });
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
      for (const id of items) li(() => button("Delete", { class: "remove", "data-id": id }));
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
  for (const id of files) li(() => button("Delete", { class: "remove", "data-id": id }));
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

**`className` was searched for text, not for a class.** `className` is one string, so `includes("main")` is also true for `"domain"`. And when none of the element's classes contain the text, the answer is always `false`:

```ts
div({ class: "main domain" }, (el) => {
  if (el.className.includes("main")) return; // ❌ W123: also finds "domain"
  if (el.className.includes("aside")) return; // ❌ W123: always false
});
```

`classList.contains()` asks for a whole class, and its type knows the ones the element was created with, so a name it can't have doesn't compile:

```ts
div({ class: "main domain" }, (el) => {
  if (el.classList.contains("main")) el.title = "The main part";
});
```

Looking for the start of a dynamic class is fine: `` class: `item-${i}` `` and `className.includes("item-")`.

Reported only when the source fixes every class the element gets and no code adds others.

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

`matches()` is fine: it gives a boolean. Often you need no lookup at all: an element function returns its element, and passes it to its callback. `strictErrors: false` turns this rule off, with W110 and W111.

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

**An image has no text alternative** (WCAG 1.1.1). Screen readers read out the file name, or nothing. Say what the image shows or does; if it is purely decorative, give it an empty `alt` so screen readers skip it. `img` requires `alt` at the type level, so you see this for images built by hand, cast, or given `role="img"` with no name.

A drawing (`svg`) needs a decision too, because nothing in it says whether it matters: hide decoration with `ariaHidden: true`, and give a drawing that shows something `role: "img"` and a name. Inside a button or a link that has its own name, a drawing needs neither.

```ts
svg({ viewBox: "0 0 8 8", ariaHidden: true }, () => svgCircle({ cx: 4, cy: 4, r: 4 })); // decorative
svg({ viewBox: "0 0 8 8", role: "img", ariaLabel: "Online" }, () => svgCircle({ cx: 4, cy: 4, r: 4 }));
img({ src: "/team.jpg", alt: "The team at the 2025 offsite" });
img({ src: "/divider.svg", alt: "" }); // decorative
span({ role: "img", ariaLabel: "4 out of 5 stars" }, () => span("★★★★☆"));
```

### W202

**Alt text is a file name or a placeholder** (`"IMG_2041.jpg"`, `"image"`, `"photo"`), not a description (WCAG 1.1.1). Screen readers already announce it as an image; the alt text should say what it shows or what it does.

```ts
img({ src: "/q3.png", alt: "Revenue doubled from Q2 to Q3" });
```

### W203

**A button has no accessible name** (WCAG 4.1.2), so screen readers announce only "button". Give it text, or an `ariaLabel` if it shows only an icon:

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

or in `index.html`, if the app has one: `<html lang="en">`.

### W208

**An element's `lang` isn't a valid language tag** (WCAG 3.1.2). Use a BCP 47 tag such as `en`, `en-GB`, `fr` or `pt-BR`, with a hyphen, not an underscore:

```ts
p("Bonjour tout le monde", { lang: "fr" });
```

### W209

**The page has no `<title>`** (WCAG 2.4.2). The title is the first thing a screen reader says and what tabs and history show. Add one with `head(() => title("My app"))` in `main.ts`, or in `index.html`. In a single-page app, keep it current as the view changes: `title()` takes a signal.

```ts
html({ lang: "en" }, () => {
  head(() => title("My app"));
  body(() => main(() => h1("My app")));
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

**A data table has no header cells** (WCAG 1.3.1), so screen readers can't say which column a cell is in. Use `th`, with `scope` where it helps. A table used only for layout should have `role: "presentation"`. Also reported for a `scope` other than `col`, `row`, `colgroup` or `rowgroup`.

```ts
table(() => {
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

**A role or ARIA attribute doesn't exist, or has a value it doesn't accept** (WCAG 4.1.2): `role="buton"`, `aria-labeledby` (the attribute is `aria-labelledby`), `aria-pressed="yes"`. Fia's ARIA types reject these at compile time; the warning catches markup that crossed the type checker. Prefer the native element to an ARIA role wherever one exists.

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

```ts
label("Email", { htmlFor: "contact-email" });
input({ id: "contact-email", type: "email", ariaDescribedBy: "email-help" });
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

```ts
interface Project { id: string; name: string } // @hide
declare const projects: readonly Project[]; // @hide
declare function open(id: string): void; // @hide
declare function remove(id: string): void; // @hide
Each(projects, (project) => {
  article({ onclick: () => open(project.id) }, () => {
    h3(() => button(project.name)); // Enter here opens the project, like a click on the card
    button("Delete", (e) => { e.stopPropagation(); remove(project.id); });
  });
});
```

If it really must stay a `div`, it needs a widget `role`, `tabIndex: 0` and an `onkeydown` that handles the keys of that role; the message says which are missing. The audit looks at the rendered page, where it can't see what a handler does: it reports a click handler when nothing inside its element can be clicked from the keyboard.

### W220

**An element has a positive `tabindex`** (WCAG 2.4.3). It jumps ahead of everything else in the tab order, which is rarely what a keyboard user expects. Use `tabIndex: 0` to make something focusable in reading order, and reorder the DOM if the order is wrong.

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

**The focus outline is removed with no replacement** (WCAG 2.4.7), by an inline `outline: none` or a stylesheet rule like `button:focus { outline: none }`. Keyboard users then can't see where they are. An inline `outline: none` passes when a stylesheet's `:focus` or `:focus-visible` rule for that element shows focus another way (a shadow, border or background); a border that is always there doesn't count. Keep the outline, or style a clear indicator for `:focus-visible`:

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

**Text doesn't contrast enough with its background** (WCAG 1.4.3). AA needs 4.5:1 for normal text and 3:1 for large text (24px, or 18.66px bold); with `level: "AAA"` the audit holds you to 7:1 and 4.5:1 (WCAG 1.4.6). The message gives the measured ratio and both colours. Darken the text, or lighten what is behind it:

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

**An element has a role it can't have.** The role replaces what the element is, and some replacements make no sense: a `main` with `role: "button"` hides the page's content behind a control. [ARIA in HTML](https://www.w3.org/TR/html-aria/) lists the roles each element may have. Remove the role, or put it on a `div`, or use the element made for it:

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
input({ id: "work-email", type: "email" });
```

### W242

**A link that goes nowhere.** `href: "#"` jumps to the top of the page and a `javascript:` address isn't a place, but screen readers still announce a link, and people try to open it in a new tab. Use `button()` for an action, and `"#top"` when the top of the page is really meant:

```ts
declare function openHelp(): void; // @hide
button("Help", openHelp);
a("#top", "Back to top");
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
      button("Move up", () => move(task.id, i - 1));
      button("Move down", () => move(task.id, i + 1));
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
