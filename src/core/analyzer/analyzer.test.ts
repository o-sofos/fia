/**
 * fia-analyzer against the real TypeScript 7 compiler. Fixtures are written to a
 * temporary project that imports this checkout as "fia"; every line ending
 * in `// W1xx` must be reported with that code, and nothing else may be.
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { API as API71 } from "typescript-7-1/async";
import { SyntaxKind as SyntaxKind71 } from "typescript-7-1/ast";
import { applyEdits, check, checkFile, checkProject, formatProblem, formatSummary, type CheckEdit, type CheckOptions, type CheckProblem, type TsSnapshot } from "./analyzer";
import { isFiller } from "./fixes";
import { Interpreter, type DeclRef, type TreeFile } from "./render-tree";
import { readSummary, writeSummary } from "./summary";
import { FIA_FILE, TypeFacts, defaultInclude, readTreeFile } from "./tree-file";
import { TreeRules } from "./tree-rules";

const FIXTURES: Record<string, string> = {
  "module-scope.ts": `
import { $, $e, Mut, p, Show, mount, root } from "fia";
const count = $(Mut(0));
$e(() => console.log(count.value)); // W101
p("loose"); // W103
Show(() => count.value > 0, () => p("positive")); // W103
export const stop = root((dispose) => { $e(() => console.log(count.value)); return dispose; });
const mounted = mount(() => p(count), "#app");
if (!mounted.ok) console.error(mounted.error.message);
`,
  "owner-lib.ts": `
import { $, $e, Mut } from "fia";
export const theme = $(Mut("light"));
export function follow(): void { $e(() => { document.documentElement.dataset["theme"] = theme.value; }); }
export function watch(fn: () => void): () => void { return $e(fn); }
export function soon(fn: () => void): void { setTimeout(() => { fn(); }, 10); }
export async function load(): Promise<void> {
  follow();
  await Promise.resolve();
  follow(); // W101
}
export const made = watch(() => {}); // W101
`,
  // What a module creates at its top level, itself or through a helper
  "owner.ts": `
import { $, $e, batch, body, h1, main, mount, Mut, p, root, untrack } from "fia";
import { follow, soon, watch } from "./owner-lib";
const count = $(Mut(0));
const log = () => { console.log(count.value); };
function start(): void { $e(log); }
function each(fn: () => void): void { [1].forEach(() => fn()); }
function createTheme(): { stop: () => void } { return { stop: $e(log) }; }
start(); // W101
follow(); // W101
const stop = watch(log); // W101
batch(() => { start(); }); // W101
batch(() => { $e(log); }); // W101
untrack(() => start()); // W101
if (location.hash === "") start(); // W101
export const theme = createTheme(); // W101
each(() => { $e(log); }); // W101
each(start); // W101
$e(() => { start(); }); // W101
soon(() => { follow(); }); // W101
soon(start); // W101
const ready = async (): Promise<void> => { await Promise.resolve(); start(); }; // W101
void ready();
// Owned, or nothing says it isn't
root(() => { start(); $e(log); });
export const owned = root(() => createTheme());
root(() => each(start));
body(() => { start(); main(() => { h1("Hi"); }); });
const mounted = mount(() => { start(); follow(); return p("x"); }, "#app");
if (!mounted.ok) console.error(mounted.error.message);
export function calledSomewhere(): void { start(); $e(log); }
export { stop };
`,
  // A component owns what it creates while it renders, and nothing else
  "owner-later.ts": `
import { $, $e, batch, button, div, Each, h2, Match, Mut, onCleanup, p, Portal, root, selector, Show, untrack } from "fia";
import { follow, load, soon, watch } from "./owner-lib";
const count = $(Mut(0));
const log = () => { console.log(count.value); };
const start = (): void => { $e(log); };
export function Rendering() {
  start();
  follow();
  batch(start);
  untrack(() => { $e(log); });
  soon(() => { console.log("no effect"); });
  div({}, (_, onMount) => { start(); onMount(() => { $e(log); }); });
  Show(count, () => { $e(log); });
  Each(() => [count.value], () => { $e(log); p("x"); });
  Match(count, { 0: () => { start(); }, _: () => { $e(log); } });
  Portal(document.body, () => { start(); });
  $e(() => { start(); });
  const safe = $(() => { root(() => start()); return 1; });
  setTimeout(() => { root(() => start()); }, 10);
  button("Mine", () => { root(() => start()); });
  void load();
  return h2(safe);
}
export function Later() {
  Show(() => { start(); return count.value > 1; }, () => { p("x"); }); // W101
  const is = selector(() => { $e(log); return count.value; }); // W101
  void is;
  const double = $(() => { start(); return count.value * 2; }); // W101
  setTimeout(() => { start(); }, 10); // W101
  setTimeout(start, 10); // W101
  void Promise.resolve(1).then(() => { $e(log); }); // W101
  void Promise.resolve(1).then(() => {}).finally(start); // W101
  button("Track", () => { $e(log); }); // W101
  button("Start", start); // W101
  button({ onclick: start }, () => { p("Start"); }); // W101
  button("Later", () => { setTimeout(() => { start(); }, 5); }); // W101
  Press({ press: () => { start(); } }); // W101
  Press({ press: () => { count.value++; } });
  matchMedia("print").addEventListener("change", () => { $e(log); }); // W101
  const box = div("Box");
  box.addEventListener("scroll", () => { start(); }); // W101
  $e(() => { start(); setTimeout(() => { $e(log); }); }); // W101
  $e(async () => { start(); await load(); start(); }); // W101
  soon(() => { $e(log); }); // W101
  soon(() => { soon(start); }); // W101
  return h2(double);
}
function Press(props: { press: () => void }) { button("Press", () => props.press()); }
export async function rounds(urls: readonly string[]): Promise<void> {
  for (const url of urls) {
    start(); // W101
    await fetch(url);
  }
}
export async function sometimes(url: string): Promise<void> {
  if (url !== "") await fetch(url);
  start(); // W101
}
export async function before(url: string): Promise<void> {
  if (url !== "") { await fetch(url); return; }
  start();
  const answer = url === "" ? watch(log) : await fetch(url);
  void answer;
}
// Something keeps the dispose function: only what runs can say whether it is called
export function Kept() {
  let stop: (() => void) | undefined;
  onCleanup(() => stop?.());
  button("a", () => { stop?.(); stop = $e(log); });
  button("b", () => { stop = watch(log); });
  setTimeout(() => { stop = $e(log); }, 1);
  const later = Promise.resolve().then(() => $e(log));
  void later;
  button("c", () => { watch(log); }); // W101
  button("d", () => $e(log)); // W101
  button("e", () => { if (count.peek() > 1) $e(log); }); // W101
  button("f", () => { [1].forEach(() => $e(log)); }); // W101
  button("g", () => { count.peek() > 1 && $e(log); }); // W101
  return h2("Kept");
}
`,
  // Elements made where nothing is being rendered: at the top level through a helper, in handlers, in onMount, after an await
  "loose.ts": `
import { $, $e, a, batch, button, div, Each, fragment, li, mount, Mut, p, Portal, root, Show, span } from "fia";
import { Note, Rows } from "./loose-parts";
declare function load(): Promise<string>;
declare const host: HTMLElement;
const count = $(Mut(0));
const card = (text: string) => { div(() => { p(text); }); };
const tracked = () => { div(() => { $e(() => { console.log(count.value); }); }); };
function each(fn: () => void): void { [1].forEach(() => fn()); }
card("top"); // W103
Note(); // W103
batch(() => { p("x"); }); // W103
root(() => card("x")); // W103
fragment(() => { Note(); }); // W103
each(() => { p("x"); }); // W103
each(Note); // W103
if (location.hash === "") card("y"); // W103
// One problem: in a component the effect has an owner too
tracked(); // W103
each(() => { host.append(li("placed")); });
Portal(host, () => { card("in the portal"); });
export function Handlers() {
  const open = $(Mut(false));
  button("a", () => { p("x"); }); // W103
  button("b", () => p("x")); // W103
  button("c", () => { card("x"); }); // W103
  button("d", Note); // W103
  button({ onclick: () => { Note(); } }, () => { span("e"); }); // W103
  button("f", () => { Show(open, () => { p("x"); }); }); // W103
  button("g", () => { Each([1, 2], (n) => { p(String(n)); }); }); // W103
  button("h", () => { root(() => { p("x"); }); }); // W103
  button("i", () => { tracked(); }); // W103
  button("j", async () => { await load(); p("x"); }); // W103
  button("k", () => { if (open.peek()) p("x"); }); // W103
  Press({ press: () => { card("x"); } }); // W103
  matchMedia("print").addEventListener("change", () => { p("x"); }); // W103
  div("Box").addEventListener("scroll", () => { Rows(["a"]); }); // W103
  // The handler gives it a place, or writes state that does
  button("l", () => { open.value = !open.value; });
  button("m", () => { host.append(p("x")); });
  button("n", () => { const row = li("x"); host.prepend(row); });
  button("o", () => { mount(() => p("x"), host); });
  button("q", () => { Portal(host, () => { card("x"); }); });
  button("r", () => { const link = a("/file", "Save"); link.click(); link.remove(); });
  Show(open, () => { card("x"); });
  return div();
}
export function Mounted() {
  return div({}, (el, onMount) => {
    onMount(() => { el.focus(); });
    onMount(() => { p("x"); }); // W103
    onMount(() => { card("x"); }); // W103
    onMount(Note); // W103
    onMount(() => { el.append(p("x")); });
    onMount(() => { el.append(...["a"].map((text) => p(text))); });
  });
}
export async function Late() {
  p("in place");
  card("in place");
  const text = await load();
  p(text); // W103
  card(text); // W103
}
export function Wrapped() {
  return div(() => { void Late(); });
}
export async function Again(): Promise<void> {
  p("again");
  await load();
  void Again(); // W103
}
// Its caller has the element, and may place it
export async function made() { return p(await load()); }
export async function Placing() { host.append(await made()); }
export async function pair() { const text = await load(); return { term: p(text), more: [span(text)] }; }
export async function Dropped(on: boolean) {
  if (on) { await load(); return; }
  p("in place");
}
function Press(props: { press: () => void }) { button("Press", () => props.press()); }
// Nothing says what calls it
export function Unknown() { card("x"); Rows(["a"]); }
`,
  "loose-parts.ts": `
import { li, p } from "fia";
export function Note() { p("note"); }
export function Rows(rows: readonly string[]) { rows.forEach((row) => { li(row); }); }
`,
  "deferred.ts": `
import { $, $e, Mut, Show, Each, Portal, body, button, div, fragment, h1, h2, li, main, mount, p, root, span, ul } from "fia";
import { Late, Notice } from "./deferred-parts";
interface User { readonly name: string }
declare function load(): Promise<User>;
declare const rows: HTMLElement;
const renderh2 = () => { h2("Late"); };
const Pair = (text: string) => { p(text); p(text); };
const Row = (text: string) => li(text);
body(() => {
  setTimeout(() => {
    renderh2(); // W103
  }, 100);
  main(() => {
    h1("Dashboard");
  });
});
export function Timers(ready: boolean, onDone: () => void) {
  div(() => {
    setTimeout(() => { p("late"); }, 100); // W103
    setTimeout(() => p("late"), 100); // W103
    setTimeout(renderh2, 100); // W103
    window.setTimeout(() => { p("late"); }); // W103
    setInterval(() => { p("tick"); }, 1000); // W103
    requestAnimationFrame(() => { p("frame"); }); // W103
    queueMicrotask(() => { p("soon"); }); // W103
    setTimeout(() => { if (ready) p("maybe"); }); // W103
    setTimeout(() => { for (const n of [1, 2]) Pair(String(n)); }); // W103
    setTimeout(() => { fragment(() => { p("in a fragment"); }); }); // W103
    setTimeout(() => { root(() => { p("owned"); }); }); // W103
    setTimeout((text: string) => { p(text); }, 10, "passed"); // W103
    setTimeout(() => {
      div(() => { // W103
        p("only the outermost has no parent");
      });
      Show(() => ready, () => p("shown")); // W103
    });
    setTimeout(onDone, 100);
  });
}
export function Promises() {
  div(() => {
    void load().then((user) => { p(user.name); }); // W103
    void load().then((user) => p(user.name)).catch(() => {}); // W103
    void load().then(() => {}, () => { p("failed"); }); // W103
    load().catch(() => { p("failed"); }); // W103
    void load().finally(() => { p("done"); }); // W103
    void load().then(async () => { await load(); p("after more"); }); // W103
    button("Save", () => { void load().then(() => { p("saved"); }); }); // W103
  });
}
export function Nested() {
  const later = () => { setTimeout(() => { p("from a helper"); }); }; // W103
  div(() => { later(); later(); });
  Late();
}
// A component that calls itself from its timer renders without a parent the second time
export function Countdown(n: number) {
  p(String(n));
  if (n > 0) setTimeout(() => { Countdown(n - 1); }, 1000); // W103
}
export function ByName() {
  p("again");
  setTimeout(ByName, 1000); // W103
}
export function Tick() {
  p("tick");
  Tock();
}
function Tock() { setTimeout(() => { Tick(); }, 1000); } // W103
export function StartsLate() {
  setTimeout(() => { ByName(); }, 1000); // W103
}
export function Local() {
  const again = (text: string) => {
    p(text);
    setTimeout(() => { again("more"); }, 1000); // W103
  };
  const byName = () => { p("again"); setTimeout(byName, 1000); }; // W103
  const blink = (on: boolean) => {
    if (on) p("on");
    setTimeout(() => { blink(!on); }, 1000); // W103
  };
  div(() => { again("first"); byName(); blink(false); });
}
// Correct: the callback writes state, or gives what it creates a parent
export function StateInstead() {
  const user = $(Mut(""));
  const items = $({ list: [] as string[] }, "list");
  void load().then((loaded) => { user.value = loaded.name; items.list = [loaded.name]; });
  div(() => {
    Show(user, () => { p(user); });
    ul(() => { Each(() => items.list, (item) => { li(item); }); });
  });
}
export function Placed(host: HTMLElement) {
  setTimeout(() => { mount(() => p("mounted"), host); });
  setTimeout(() => { Portal(host, () => { p("in a portal"); }); });
  setTimeout(() => { rows.append(li("appended")); });
  setTimeout(() => { const row = Row("kept"); rows.prepend(row); });
  setTimeout(() => { rows.append(...["a", "b"].map((text) => Row(text))); });
  void load().then((user) => p(user.name)).then((el) => { host.append(el); });
  setTimeout(() => { const probe = span("measured"); console.log(probe.offsetWidth); probe.remove(); });
}
export function OnlyFirst(first: boolean) {
  if (first) p("shown once");
  setTimeout(() => { OnlyFirst(false); }, 1000);
}
export function PlacedAgain(host: HTMLElement) {
  host.append(p("appended"));
  setTimeout(() => { PlacedAgain(host); }, 1000);
}
export function LocalAgain(host: HTMLElement) {
  const onlyFirst = (first: boolean) => {
    if (first) p("shown once");
    setTimeout(() => { onlyFirst(false); }, 1000);
  };
  const row = () => {
    const el = li("a row");
    setTimeout(() => { rows.append(row()); }, 1000);
    return el;
  };
  const show = () => {
    const stop = mount(() => p("mounted", { id: "mounted-again" }), host);
    setTimeout(() => { stop(); show(); }, 1000);
  };
  const poll = () => { setTimeout(poll, 1000); };
  div(() => { onlyFirst(true); poll(); });
  rows.append(row());
  show();
}
export function Poll() { void load().then(() => { setTimeout(Poll, 1000); }); }
export async function Handed(host: HTMLElement) {
  const el = await load().then((user) => p(user.name));
  host.append(el);
}
export function RunsAtOnce() {
  div(() => { [1, 2].forEach((n) => { p(String(n)); }); });
  $e(() => { console.log("no element"); });
  setTimeout(function tick() { setTimeout(tick, 1000); });
}
export const Shown = () => { div(() => { Notice(); }); };
`,
  "deferred-parts.ts": `
import { p } from "fia";
export function Notice() { p("in place"); }
export function Late() {
  setTimeout(() => {
    Notice(); // W103
  }, 100);
}
`,
  "render-reads.ts": `
import { $, Mut, p, div, button, Show, Each, untrack, svg, svgText } from "fia";
const count = $(Mut(0));
const name = $(Mut("Ada"));
const total = $(() => count.value * 2);
export function App() {
  return div(() => {
    p(\`Count: \${count.value}\`); // W104
    div({ class: count() > 1 ? "big" : "small" }); // W104
    Each(count.value > 1 ? [1] : [2], (n) => p(String(n))); // W104
    svg(() => svgText(name.value)); // W104
    p(count);
    p($(() => \`Count: \${count.value}\`));
    p(total.value); // W104
    button("+", () => count.value++);
    Show(() => count.value > 0, () => p("positive"));
    p(untrack(() => String(count.value)));
    div({ onclick: () => { name.value = "Grace"; } }); // W219
  });
}
`,
  "stale.ts": `
import { $, $e, Mut, Shallow, batch, button, div, Each, fragment, li, Match, p, Show, span, ul, untrack, type Signal, type WritableSignal } from "fia";
interface Row { id: number; name: string }
const count = $(Mut(0));
const open = $(Mut(false));
const total = $(() => count.value * 2);
const store = $({ name: "Ada", title: "Dr", rows: [] as Row[], user: { name: "Ada" }, settings: Mut({ dense: false }), size: Mut(1) }, "name", "rows", "user");
const all = $(Mut({ a: 1, b: "x" }));
const list = $(Mut(["a", "b"]));
const loaded = $(Shallow<Row[]>([]));
const atStart = count.value;
const label = () => \`n \${count.value}\`;
const plural = (n: number) => { if (n === 1) return "one"; return "many"; };
const status = () => { if (open.value) return "open"; return "closed"; };
const view = $(() => ({ text: \`n \${count.value}\`, fixed: "x" }));

export function Values() {
  p(store.name); // W104
  p(store.user.name); // W104
  p(all.b); // W104
  p(String(store.size)); // W104
  p(String(store.settings.dense)); // W104
  p(String(total.value)); // W104
  p(total().toFixed(2)); // W104
  p(view.value.text); // W104
  p({ title: store.name, textContent: "x" }); // W104
  p("x", { class: ["a", open.value ? "b" : "c"] }); // W104
  p(list[0] ?? ""); // W104
  p(String(list.length)); // W104
  p(list.join(", ")); // W104
}
export function Through() {
  const now = count.value; // W104
  p("n " + now);
  const { name } = store; // W104
  p(name);
  const { user: { name: inner } } = store; // W104
  p(inner);
  const [first] = store.rows; // W104
  p(first?.name ?? "");
  p(label()); // W104
  p(status()); // W104
  p(plural(count.value)); // W104
  let text = "none";
  if (open.value) text = "open"; // W104
  p(text);
  let sum = 0;
  for (const row of store.rows) sum += row.id; // W104
  p(String(sum));
  p(String(atStart)); // W104
  Line(store.title);
  Line(store.name); // W104
  p($(() => \`from \${now}\`));
}
function Line(text: string) { p(text); }
export function Structure() {
  if (open.value) p("open"); // W104
  if (!open.value) { p("closed"); } else { span("open"); } // W104
  open.value && span("x"); // W104
  open.value ? span("x") : p("y"); // W104
  switch (count.value) { case 0: p("none"); break; default: p("some"); } // W104
  ul(() => { store.rows.forEach((row) => li(row.name)); }); // W104
  ul(() => { store.rows.filter((row) => row.id > 1).map((row) => li(row.name)); }); // W104
  ul(() => { for (const row of store.rows) li(row.name); }); // W104
  ul(() => { for (let i = 0; i < count.value; i++) li("x"); }); // W104
  Each(store.rows.filter((row) => row.id > 1), (row) => p(row.name)); // W104
  Each(loaded.value, (row) => p(row.name)); // W104
}
export function Early() {
  if (open.value) return; // W104
  p("closed");
}
export function LeavesLoop() {
  for (const name of ["a", "b"]) { p(name); if (open.value) return; } // W104
  for (const name of ["a", "b"]) { p(name); if (open.value) break; } // W104
  ul(() => { for (const name of ["a", "b"]) { li(name); if (open.value) break; return; } li("after"); }); // W104
}
// Every path leaves the same way, so what is read decides nothing
export function LeavesAnyway() {
  ul(() => { for (const name of ["a", "b"]) { li(name); if (open.value) return; return; } li("none"); });
  ul(() => { for (const name of ["a", "b"]) { li(name); if (open.value) break; break; } li("after"); });
  ul(() => { for (const name of ["a", "b"]) { li(name); if (open.value) continue; } li("after"); });
}
export function InBranches() {
  Show(open, () => { p(store.name); }); // W104
  $e(() => { Show(open, () => { p(store.name); }); }); // W104
  Each(() => store.rows, (row) => { p(row.name); p(store.name); }); // W104
}
// Correct code
export function Follows({ given, id }: { given: Signal<number>; id: number }) {
  const untouched = store.title;
  p(untouched);
  p(count);
  p(total);
  p($(() => store.name));
  p($(() => { if (open.value) return "open"; return "closed"; }));
  p(view.value.fixed ? $(() => view.value.text) : "x");
  p(untrack(() => store.name));
  p(untrack(label));
  p(String(count.peek()));
  p(store.$raw.name);
  p(store.title);
  p(String(given.value));
  p(typeof count.value);
  p(String(id));
  Each(store.rows, (row) => p(row.name));
  Each(() => store.rows, (row) => p(row.name));
  Each(list, (item) => p(item));
  Show(() => store.rows.length > 0, () => p("some"));
  Show(count, (n) => { p(String(n.value)); p($(() => \`n \${n.value}\`)); });
  const mode = $(Mut<"a" | "b">("a"));
  Match(mode, { a: () => p("a"), b: () => p("b") });
  const rows = store.rows;
  p($(() => String(rows.length)));
  let last = store.name;
  last = "fixed";
  p(last);
  const [, second] = [count.value, "second"];
  p(String(second));
  if (open.value) console.log("open");
  const flag = open.value;
  void flag;
  const setLater: WritableSignal<number> = $(Mut(count.value));
  p(setLater);
  batch(() => { count.value = 1; });
  fragment(() => { p("x"); });
}
export function Redraws() {
  div((el) => {
    $e(() => {
      el.textContent = "";
      const n = count.value;
      if (n > 1) Bar(n);
      InEffect();
    });
  });
  button("Copy", () => { const now = count.value; if (now > 1) navigator.clipboard.writeText(\`\${now} \${store.name}\`); });
}
function Bar(n: number) { p(String(n)); }
function InEffect() { p(String(count.value)); }
`,
  "writes.ts": `
import { $, $e, Mut } from "fia";
const count = $(Mut(0));
const step = $(Mut(1));
export const doubled = $(() => { count.value = 2; return count.value * 2; }); // W102
export const tripled = $(() => { step(3); return step.value; }); // W102
export function wire(): void {
  $e(() => { count.value = count.value + step.value; }); // W106
  $e(() => { count.value += 1; }); // W106
  $e(() => { step.value++; }); // W106
  $e(() => { count(count() + 1); }); // W106
  $e(() => { step.value = count.value; });
  $e(() => { count.value = count.peek() + 1; });
  $e(() => { const later = () => count.value; count.value = 1; void later; });
}
// The effect hasn't read what it writes, so the write doesn't run it again
export function once(ready: () => boolean): void {
  $e(() => { count.value = step.value; console.log(count.value); });
  $e(() => { if (ready()) count.value = 1; else console.log(count.value); });
  $e(() => { if (ready()) { console.log(count.value); return; } count.value = 1; });
  $e(() => { switch (step.value) { case 1: console.log(count.value); break; default: count.value = 1; } });
  $e(() => { console.log(count.value); { const count = $(Mut(1)); count.value = 2; } });
  $e(() => { for (const n of [1, 2]) { const own = $(Mut(n)); own.value = n + 1; console.log(own.value); } });
  $e(async () => { await Promise.resolve(); console.log(count.value); count.value = 1; });
  // Making a signal throws nothing, so the catch never runs
  $e(() => { console.log(count.value); try { const own = $(Mut(1)); void own; return; } catch { count.value = 1; } }); // W111
}
export function again(ready: () => boolean, rows: readonly number[]): void {
  $e(() => { if (count.value > 10) count.value = 10; }); // W106
  $e(() => { if (ready()) console.log(count.value); count.value = 1; }); // W106
  $e(() => { for (const n of rows) { count.value = n; console.log(count.value); } }); // W106
  $e(() => { switch (step.value) { case 1: console.log(count.value); default: count.value = 1; } }); // W106
  $e(() => { try { console.log(count.value); } finally { count.value = 1; } }); // W106
  $e(() => { console.log(count.value); try { const own = $(Mut(rows.indexOf(1))); void own; } catch { count.value = 1; } }); // W111 W106
  $e(async () => { console.log(count.value); await Promise.resolve(); count.value = 1; }); // W106
  // A loop that may not run leaves own as it was; one that always does gives it another signal
  $e(() => { let own = $(Mut(0)); console.log(own.value); for (const n of rows) { void n; own = count; } own.value = 1; }); // W106
  $e(() => { let own = $(Mut(0)); console.log(own.value); for (let i = 0; i < rows.length; i++) own = count; own.value = 1; }); // W106
  $e(() => { let own = $(Mut(0)); console.log(own.value); for (let i = 0; i < 2; i++) own = count; own.value = 1; });
  $e(() => { let own = $(Mut(0)); console.log(own.value); for (const n of [1, 2]) { void n; own = count; } own.value = 1; });
  $e(() => { let own = $(Mut(0)); console.log(own.value); do { own = count; } while (ready()); own.value = 1; });
  $e(() => { for (let i = 0; i < 2; i++) console.log(count.value); count.value = 1; }); // P302 W106
}
`,
  "rerun-lib.ts": `
import { $, Mut, type WritableSignal } from "fia";
export const shared = $(Mut(0));
export function reset(): void { shared.value = 0; }
export function add(n: WritableSignal<number>, by = 1): void { n.value += by; }
export const sync = (): void => { shared.value++; };
`,
  "rerun.ts": `
import { $, $e, Mut, batch, div, p, root, tryCatch, untrack, type WritableSignal } from "fia";
import { add, reset, shared, sync } from "./rerun-lib";
interface Row { id: number; done: boolean; tags: string[] }
const count = $(Mut(0));
const other = $(Mut(0));
const store = $({ name: "Ada", title: "Dr", rows: [] as Row[], hits: 0, view: Mut({ dense: false }) }, "name", "rows", "hits");
const names = $(Mut(["a", "b"]));
const bump = () => { count.value++; };
const save = () => { count.value = 1; };
const twice = () => { save(); };
const load = () => count.value;
const actions = { save() { count.value = 1; }, add: () => { count.value++; } };
class Clock { readonly now = $(Mut(0)); constructor() { $e(() => { this.now.value = this.now.value + 1; }); } } // W106
void Clock;

export function helpers(): void {
  $e(() => { bump(); }); // W106
  $e(() => { console.log(count.value); save(); }); // W106
  $e(() => { console.log(count.value); twice(); }); // W106
  $e(() => { console.log(load()); count.value = 1; }); // W106
  $e(() => { console.log(load()); save(); }); // W106
  $e(() => { add(count); }); // W106
  $e(() => { const cell = $(Mut(0)); add(cell, 1); }); // W106
  $e(() => { console.log(shared.value); reset(); }); // W106
  $e(() => { actions.add(); }); // W106
  $e(() => { console.log(count()); actions.save(); }); // W106
  $e(byName);
  $e(sync); // W106
  $e(() => { const inc = () => { count.value++; }; inc(); }); // W106
}
function byName() { count.value++; } // W106
export function callbacks(rows: readonly number[], jobs: readonly (() => void)[]): void {
  $e(() => { batch(() => { count.value = count.value + 1; }); }); // W106
  $e(() => { const seen = untrack(() => other.value); void seen; console.log(count.value); untrack(() => { count.value = 1; }); }); // W106
  $e(() => { const r = tryCatch(() => { count.value++; }); console.log(r.ok); }); // W106
  $e(() => { rows.forEach((n) => { count.value += n; }); }); // W106
  $e(() => { console.log(count.value); rows.forEach(save); }); // W106
  $e(() => { console.log(count.value); $e(() => { count.value = 1; }); }); // W106
  $e(() => { console.log(count.value); root(() => { count.value = 1; }); }); // W106
  $e(() => { div(() => { p(String(count.value)); }); count.value = 1; }); // W106
  $e(() => { console.log(count.value); jobs.forEach((job) => { job(); }); });
}
export function stores(i: number): void {
  $e(() => { store.hits = store.hits + 1; }); // W106
  $e(() => { store.hits++; }); // W106
  $e(() => { const { name } = store; store.name = name.trim(); }); // W106
  $e(() => { console.log(store.rows.length); store.rows.push({ id: 1, done: false, tags: [] }); }); // W106
  $e(() => { store.rows = store.rows.filter((r) => r.done); }); // W106
  $e(() => { for (const row of store.rows) if (!row.done) row.done = true; }); // W106
  $e(() => { store.rows.forEach((row) => { if (!row.done) row.done = true; }); }); // W106
  $e(() => { const row = store.rows.find((r) => r.id === 1); if (row && !row.done) row.done = true; }); // W106
  $e(() => { const { rows } = store; if (rows.length > 9) store.rows.pop(); }); // W106
  $e(() => { console.log(store.rows[i]?.done); store.rows[i]!.done = true; }); // W106
  $e(() => { console.log({ ...store }); store.name = "x"; }); // W106
  $e(() => { console.log(JSON.stringify(store)); store.hits = 1; }); // W106
  $e(() => { console.log(names.join()); names.push("c"); }); // W106
  $e(() => { const last = names.map((n) => n); names[0] = String(last.length); }); // W106
  $e(() => { names.forEach((n) => { console.log(n); }); names.sort(); }); // W106
  $e(() => { console.log(names.length); names[names.length] = "z"; }); // W106
  $e(() => { if (store.view.dense) store.view.dense = false; }); // W106
}
function useCounter() { const n = $(Mut(0)); return { n, add: () => { n.value++; }, clear: () => { n.value = 0; } }; }
export function returned(): void {
  const { n, clear } = useCounter();
  const a = useCounter();
  const b = useCounter();
  const again = a.n;
  $e(() => { console.log(n.value); clear(); }); // W106
  $e(() => { a.add(); }); // W106
  $e(() => { console.log(a.n.value); a.clear(); }); // W106
  $e(() => { console.log(again.value); a.n.value = 1; }); // W106
  $e(() => { console.log(a.n.value); b.clear(); });
  $e(() => { console.log(n.value); a.clear(); });
  const cells = [1, 2].map(() => useCounter());
  $e(() => { cells[0]!.add(); }); // W106
  $e(() => { console.log(cells[0]!.n.value); cells[1]!.clear(); });
  $e(() => { cells[0]!.clear(); console.log(cells[1]!.n.value); });
}
// Correct code: another signal, another key, an order that doesn't read first, or a read that isn't one
export function fine(rows: readonly WritableSignal<number>[], first: WritableSignal<number>, pick: () => WritableSignal<number>, later: (fn: () => void) => void): void {
  $e(() => { save(); console.log(count.value); });
  $e(() => { console.log(other.value); save(); });
  $e(() => { console.log(untrack(load)); save(); });
  $e(() => { const seen = untrack(() => count.value); count.value = seen + 1; });
  $e(() => { console.log(count.value); first.value = 1; });
  $e(() => { console.log(count.value); setTimeout(save, 10); later(save); });
  $e(() => { console.log(count.value); const undo = () => { save(); }; later(undo); });
  $e(() => { for (const row of rows) row.value = 1; });
  $e(() => { for (const row of rows) { console.log(row.value); } });
  $e(() => { console.log(rows[0]!.value); rows[1]!.value = 1; });
  $e(() => { console.log(pick().value); pick().value = 1; });
  $e(() => { console.log(store.name); store.hits = 1; });
  $e(() => { console.log(store.title); store.name = "x"; });
  $e(() => { console.log(store.rows); store.rows.push({ id: 1, done: false, tags: [] }); });
  $e(() => { store.rows.push({ id: 1, done: false, tags: [] }); store.rows.push({ id: 2, done: false, tags: [] }); });
  $e(() => { console.log(store.$raw.hits); store.hits = 1; });
  $e(() => { console.log(names[0]); names.push("x"); });
  $e(() => { console.log(names.length); names[0] = "x"; });
  $e(() => { console.log(names.length); [...names].sort(); names.slice().push("x"); });
  $e(() => { for (const row of store.rows) row.done = true; });
  $e(() => { const row = store.rows[0]; if (row) { console.log(row.id); row.done = true; } });
  $e(() => { console.log(Object.keys(store)); store.name = "x"; });
  $e(() => { const own = useCounter(); own.clear(); console.log(own.n.value); });
  $e(() => { const list: number[] = []; console.log(list.length); list.push(count.value); });
  $e(() => { [count.value, other.value] = [1, 2]; console.log(count.value); });
}
`,
  "pure-lib.ts": `
import { $, Mut, type Signal } from "fia";
export const lines = $(Mut(["a"]));
export function log(line: string): void { lines.push(line); }
export function reset(user: { name: string }): void { user.name = ""; }
// Right for a plain object, wrong for a store: the problem is where a store is passed
export function meter(user: { name: string }): Signal<number> { return $(() => { user.name = "seen"; return user.name.length; }) as Signal<number>; }
`,
  "pure.ts": `
import { $, $e, Match, Mut, Show, Each, batch, button, div, p, root, selector, tryCatch, untrack, type Signal, type WritableSignal } from "fia";
import { log, meter, reset } from "./pure-lib";
interface Row { id: number; done: boolean; tags: string[] }
const count = $(Mut(0));
const seen = $(Mut(0));
const store = $({ name: "Ada", title: "Dr", rows: [] as Row[], hits: 0 as number | undefined, view: Mut({ dense: false }) }, "name", "rows", "hits");
const names = $(Mut(["a", "b"]));
const save = () => { seen.value = 1; };
const twice = () => { save(); save(); };
function bump(s: WritableSignal<number>) { s.value++; }
function rename(to: string) { store.name = to; }
const quiet = false;

export const inStore = $(() => { store.name = "Bo"; return 1; }); // W102
export const nested = $(() => { store.view.dense = true; return 1; }); // W102
export const pushed = $(() => { names.push("c"); return names.length; }); // W102
export const sorted = $(() => store.rows.sort((a, b) => a.id - b.id)); // W102
export const emptied = $(() => { store.rows.length = 0; return 1; }); // W102
export const removed = $(() => { delete store.hits; return 1; }); // P301 W102
export const assigned = $(() => { Object.assign(store, { name: "Cy" }); return 1; }); // W102
export const stepped = $(() => { store.hits! += 2; return 1; }); // W102
export const counted = $(() => { store.hits!++; return 1; }); // W102
export const spread = $(() => { [count.value] = [1]; return 1; }); // W102
export const spreadStore = $(() => { [, store.name = "y"] = [1, "x"]; return 1; }); // W102
export const taken = $(() => { ({ name: store.name } = { name: "x" }); return 1; }); // W102
export const items = $(() => { for (const row of store.rows) row.done = true; return 1; }); // W102
export const each = $(() => { store.rows.forEach((row) => { row.done = true; }); return 1; }); // W102
export const tagged = $(() => { store.rows[0]?.tags.push("x"); return 1; }); // W102
export const chosen = $(() => { (count.value > 1 ? count : seen).value = 1; return 1; }); // W102
export const mapped = $(() => names.map((n) => { count.value = n.length; return n; })); // W102

export const helped = $(() => { save(); return 1; }); // W102
export const deeper = $(() => { twice(); return 1; }); // W102
export const given = $(() => { bump(count); return 1; }); // W102
export const renamed = $(() => { rename("x"); return 1; }); // W102
export const logged = $(() => { log("x"); return 1; }); // W102
export const metered = meter(store); // W102
export const metering = meter({ name: "x" });
export const cleared = $(() => { reset(store); return 1; }); // W102
export const byName = $(compute);
function compute() { count.value = 3; return 1; } // W102
const derived = <T>(get: () => T): Signal<T> => $(() => get()) as Signal<T>;
export const passed = derived(() => { count.value = 1; return 2; }); // W102
export const passedOn = derived(() => { save(); return 2; }); // W102
export const passedName = derived(compute2); // W102
function compute2() { save(); return 1; }
export const batched = $(() => { batch(() => { count.value = 1; }); return 1; }); // W102
export const caught = $(() => { const r = tryCatch(() => { count.value = 1; }); return r.ok; }); // W102
export const pick = selector(() => { count.value = 1; return seen.value; }); // W102

export function Panel() {
  Show(() => { count.value = 1; return seen.value > 0; }, () => p("x")); // W102
  Show(() => { save(); return seen.value > 0; }, () => p("x")); // W102
  Each(() => { names.push("x"); return names; }, (n) => p(n)); // W102
  Match(() => { save(); return seen.value > 0 ? "a" : "b"; }, { a: () => p("a"), b: () => p("b") }); // W102
  Badge(count);
  button("Save", () => { const late = $(() => { count.value = 1; return 1; }); console.log(late.value); }); // W102
}
function Badge(n: WritableSignal<number>) {
  p($(() => { n.value = 1; return "x"; })); // W102
}
export class Counter {
  readonly n = $(Mut(0));
  readonly twice = $(() => { this.n.value = 1; return 2; }); // W102
}

interface Props { count: WritableSignal<number>; store: { n: number } }
export function Field(props: Props) {
  p($(() => { props.count.value = 1; return "x"; })); // W102
  p($(() => { props.count(1); return "x"; })); // W102
  p($(() => { props.count.value++; return "x"; })); // W102
}

// Correct code: what is written is the computed's own, or it is written later, or on purpose
function makeRow(id: number) { const done = $(Mut(false)); done.value = id > 2; const own = $({ tags: [] as string[] }, "tags"); own.tags.push("a"); return { id, done, own }; }
export const made = $(() => [1, 2].map(makeRow));
export const madeOne = $(() => { const row = makeRow(1); row.done.value = true; row.own.tags.push("b"); return row; });
export const own = $(() => { const n = $(Mut(0)); n.value = count.value; bump(n); return n.peek(); });
export const copy = $(() => { const list = [...names]; list.push("x"); return list.sort(); });
export const copies = $(() => [
  store.rows.filter((r) => r.done).sort((a, b) => a.id - b.id), names.slice().reverse(), names.map((n) => n).sort(), names.toSorted(), Array.from(names).reverse(),
  store.rows.map((r) => ({ ...r })).map((r) => { r.done = true; return r; }), names.concat("x").sort(), Object.keys(store).sort(),
]);
export const plain = $(() => { const total = { n: 0 }; for (const r of store.rows) total.n += r.id; let i = 0; i++; return total.n + i; });
export const raw = $(() => { const all = store.rows.map((r) => r.id); all.reverse(); all.length = 1; return all; });
export const meant = $(() => { untrack(() => { count.value = 1; }); root(() => { count.value = 1; }); return 1; });
export const later = $(() => { const stop = () => { count.value = 1; }; setTimeout(() => { count.value = 1; }, 10); return stop; });
export const never = $(() => { if (quiet) count.value = 1; return 1; });
export const reads = $(() => count.value + (store.hits ?? 0) + seen());
export function Page() {
  $e(() => { save(); });
  $e(() => { seen.value = count.value; rename("x"); });
  save();
  div(() => { button("Save", () => { save(); names.push("x"); store.rows.sort(); }); });
  p($(() => { const n = count.value; return String(n); }));
  Show(() => count.value > 0, () => { save(); p("shown"); });
}
`,
  "deletes.ts": `
type Draft = { title: string; note?: string };
const dict: Record<string, number> = {};
const mixed: { [key: string]: number | undefined; known?: number } = {};
const list = [1, 2, 3];
export function clean(draft: Draft, key: string): void {
  delete draft.note; // P301
  delete draft["note"]; // P301
  delete mixed.known; // P301
  delete dict[key];
  delete dict.anything;
  delete mixed.other;
  delete list[0];
}
`,
  "loops.ts": `
import { $, $e, Mut } from "fia";
type Row = { id: number; n: number };
const factor = $(Mut(2));
const rows = $({ list: [] as Row[], selected: 0 }, "selected");
const doubled = $(() => factor.value * 2);
const signals = [$(Mut(1)), $(Mut(2))];
const ids = $(Mut([1, 2, 3]));
class Mine { map(f: () => number): number { return f(); } }
const mine = new Mine();
export function slow(): void {
  $e(() => {
    let s = 0;
    for (const row of rows.list) {
      s += row.n * factor.value; // P302
    }
    console.log(s);
  });
  $e(() => {
    let s = 0;
    for (let i = 0; i < 10; i++) s += factor(); // P302
    console.log(s);
  });
}
export const flags = $(() => rows.list.map((row) => row.id === rows.selected)); // P302
export const sum = $(() => {
  let s = 0;
  for (let i = 0;
    i < rows.list.length; // P302
    i++) s += rows.list[i]!.n;
  return s;
});
export const pairs = $(() => {
  let s = 0;
  for (const a of rows.list) {
    for (const b of rows.list) { // P302
      s += a.n * b.n * doubled.value; // P302
    }
  }
  return s;
});
export function fine(): void {
  $e(() => {
    const f = factor.value;
    let s = 0;
    for (const row of rows.list) s += row.n * f;
    console.log(s);
  });
  $e(() => {
    for (const row of rows.list) {
      if (row.id === 3) console.log(factor.value);
    }
  });
  $e(() => {
    for (const row of rows.list) {
      if (row.n < 0) continue;
      console.log(factor.value);
    }
  });
  $e(() => {
    let ok = true;
    for (const row of rows.list) ok = ok && row.n > factor.value;
    console.log(ok);
  });
  $e(() => {
    for (let i = 0; i < 3; i++) factor.value = factor.peek() + i;
  });
  $e(() => {
    for (const s of signals) console.log(s.value);
  });
  $e(() => {
    rows.list.forEach((row) => console.log(row.n));
  });
  $e(() => {
    for (let i = 0; i < 3; i++) setTimeout(() => console.log(factor.value));
  });
  $e(async () => {
    for (let i = 0; i < 3; i++) { await Promise.resolve(); console.log(factor.value); }
  });
  for (let i = 0; i < 3; i++) console.log(factor.value);
  $(() => mine.map(() => factor.value));
  $(() => rows.list.map((row) => row.id === rows.$raw.selected));
  $(() => rows.list.filter((row) => ids.slice().length > row.id));
}
// What the loop runs may write the signal, or run an effect that does: a read before the loop is another value
const label = (n: number): string => \`\${n}\`;
const refresh = () => { factor.value = 3; };
function indirect(): void { refresh(); }
declare function elsewhere(): void;
export function calls(given: () => void, box: { tick(): void }, canvas: { width: number }): void {
  const other = $(Mut(0));
  const out: number[] = [];
  $e(() => { for (const n of [1, 2]) { refresh(); out.push(n * factor.value); } }); // W106
  $e(() => { for (const n of [1, 2]) { indirect(); out.push(n * factor.value); } }); // W106
  $e(() => { for (const n of [1, 2]) { given(); out.push(n * factor.value); } });
  $e(() => { for (const n of [1, 2]) { box.tick(); out.push(n * factor.value); } });
  $e(() => { for (const n of [1, 2]) { elsewhere(); out.push(n * factor.value); } });
  $e(() => { for (const n of [1, 2]) { [n].forEach(refresh); out.push(n * factor.value); } }); // W106
  $e(() => { for (const n of [1, 2]) { other.value = n; out.push(n * factor.value); } });
  $e(() => { for (const n of [1, 2]) { rows.selected = n; out.push(n * factor.value); } });
  $e(() => { for (const n of [1, 2]) { console.log(label(n)); out.push(n * factor.value); } }); // P302
  $e(() => { for (const n of [1, 2]) { out[n] = Math.max(n, factor.value); } }); // P302
  $e(() => { for (const n of [1, 2]) { canvas.width = n * factor.value; } }); // P302
}
`,
  "top-level-page.ts": `
import { $, Mut, html, head, body, body as page, title, h1 } from "fia";
const theme = $(Mut("light"));
html({ lang: "en" }, () => {
  head(() => title("No index.html"));
  body(() => h1("html(), head() and body() belong at the top level")); // W231
});
head(() => title("also without html()"));
page({ class: theme.value }, () => h1("still a render read")); // W104 W231
`,
  "head-scope.ts": `
import { html, head, body, title, meta, link, base, style, script, div, h1, Show } from "fia";
function seo(pageTitle: string) {
  title(pageTitle);
  meta({ name: "description", content: "Overview" });
}
function pageMeta() {
  seo("Home");
}
function mixed() {
  title("Bad"); // W113
  div("Body content");
}
html({ lang: "en" }, () => {
  head(() => {
    title("Direct");
    base("https://example.com/");
    link({ rel: "stylesheet", href: "/app.css" });
    Show(() => true, () => meta({ name: "robots", content: "index" }));
    pageMeta(); // W114
    body(() => {}); // W113 W231 W234
    html({ lang: "en" }, () => {}); // W113
  });
  body(() => { // W231
    h1("Page");
    style("p { color: red; }");
    script("console.log('ok')");
    head(); // W113 W209
    html({ lang: "en" }, () => {}); // W113
    title("Wrong"); // W113
    div(() => {
      meta({ name: "description", content: "Wrong" }); // W113
    });
    pageMeta(); // W113
  });
});
link({ rel: "canonical", href: "/loose" }); // W113
void mixed;
`,
  "heading-order.ts": `
import { div, h1, h2, h3 } from "fia";
export function BadOrder() {
  div(() => {
    h2("Examples"); // W210
    h1("Welcome");
  });
}
export function SkippedLevel() {
  div(() => {
    h1("Title");
    h3("Too deep"); // W210
  });
}
export function GoodOrder() {
  div(() => {
    h1("Title");
    h2("Section");
    h3("Detail");
  });
}
export function Card() {
  div(() => {
    h2("Card title");
  });
}
const renderh2 = (text: string) => {
  return h2(text);
};
const renderh3 = (text: string) => h3(text);
export function HelperBeforeH1() {
  div(() => {
    renderh2("Examples"); // W210
    h1("Welcome");
  });
}
export function HelperSkipped() {
  div(() => {
    h1("Title");
    renderh3("Too deep"); // W210
  });
}
`,
  "dom-nesting.ts": `
import {
  head, body, html, title, meta, link, noscript, div, span, p, section, a, button, form,
  ul, li, dl, dt, dd, table, tbody, tr, td, select, optgroup, option, details, summary,
  picture, img, source, label, dialog, template, Portal,
  svg, svgCircle, svgClipPath, svgG, svgForeignObject,
} from "fia";

function Row(text: string) {
  tr(() => td(text));
}
function DeleteBtn() {
  button("Delete", () => {});
}

export function BadNesting() {
  div(() => {
    p(() => {
      span("inline ok");
      div("block in p"); // W114
      a({ href: "/x" }, () => {
        div("transparent p"); // W114
      });
    });
    section(() => {
      a({ href: "/x" }, () => {
        div("transparent section ok");
      });
    });
    table(() => { // W213
      tr(() => td("bare tr")); // W114
      div("foster"); // W114
    });
    table(() => { // W213
      tbody(() => {
        Row("valid helper row");
        tr(() => {
          td("ok");
          div("bad cell"); // W114
        });
      });
    });
    Row("orphan helper row"); // W114
    a({ href: "/items/1" }, () => {
      span("Item");
      DeleteBtn(); // W223
      a("/nested", "Nested"); // W114
    });
    button(() => {
      button("inner"); // W114
    });
    form(() => {
      div(() => {
        form(); // W114
      });
    });
    ul(() => {
      li("ok");
      div("bad li"); // W114
    });
    dl(() => {
      div(() => {
        dt("term");
        dd("desc");
        p("bad in dl div"); // W114
      });
    });
    select({ ariaLabel: "Letter" }, () => {
      option("a");
      optgroup(() => {
        option("b");
        optgroup({ label: "More" }); // W114
      });
    });
    details(() => {
      p("body first");
      summary("late summary"); // W114
    });
    picture(() => {
      img("/hero.jpg", "Hero");
      source({ srcset: "/hero.avif" }); // W114
    });
    label(() => { // W241
      span("ok");
      div("bad label child"); // W114
    });
    span(() => {
      div("bad span child"); // W114
    });
    svgCircle({ cx: 8, cy: 8, r: 6 }); // W114
    svg({ viewBox: "0 0 100 100" }, () => {
      div("html in svg"); // W114
      svgForeignObject({ width: 100, height: 40 }, () => {
        div("ok in foreignObject");
      });
      svgClipPath({ id: "c" }, () => {
        svgG(); // W114
      });
    });
    button({ ariaLabel: "Open", onclick: () => {} }, () => {
      Portal(document.body, () => {
        dialog({ ariaLabel: "Confirm" }, () => button("Close", () => {}));
      });
    });
    template(() => {
      tr(() => td("inert ok"));
    });
    meta({ itemProp: "name", content: "Fia" });
  });
}

html({ lang: "en" }, () => {
  head(() => {
    title("App");
    div("body tag in head"); // W114
    noscript(() => {
      link({ rel: "stylesheet", href: "/no-js.css" });
      p("bad in head noscript"); // W114
    });
  });
  body(() => div("ok")); // W231 W234
});
`,
  // The render tree: components run with their arguments and callbacks
  "tree-card.ts": `
import { article, h2, h3, div } from "fia";
export function Card(heading: string, children: () => void) {
  article(() => {
    h2(heading);
    children();
  });
}
export function Titled(level: 2 | 3, text: string) {
  if (level === 2) return h2(text);
  return h3(text);
}
export const Slot = ({ body, footer }: { body: () => void; footer?: () => void }) => {
  div(() => {
    body();
    footer?.();
  });
};
export const layout = { Row: (cells: () => void) => div(cells) };
`,
  "render-tree.ts": `
import { $, Mut, Each, Show, a, article, button, div, h1, h2, h3, h4, input, li, main, p, span, td, tr, ul, p as Text, div as Box } from "fia";
import { Card, Slot, Titled, layout } from "./tree-card";
import * as cards from "./tree-card";

const open = $(Mut(false));
const names = ["a", "b"];

// A callback's content goes where the component calls it
export function Callback() {
  main(() => {
    h1("Title");
    Card("One", () => h3("fine"));
    Card("Two", () => h4("too deep")); // W210
    Card("Three", () => { li("orphan"); }); // W114
    cards.Card("Four", () => h1("again")); // W235
  });
}
export function CallbackInLink() {
  a({ href: "/x" }, () => {
    Slot({ body: () => span("ok") });
    Slot({ body: () => { button("no"); } }); // W223
    Slot({ body: () => span("ok"), footer: () => { button("no"); } }); // W223
    layout.Row(() => { input({ ariaLabel: "x" }); }); // W223
  });
}
// The argument decides which branch runs
export function Arguments() {
  main(() => {
    h1("Title");
    Titled(2, "ok");
    Titled(3, "ok");
  });
  main(() => { // W243
    h1("Other"); // W235
    Titled(3, "skips h2"); // W210
  });
}
// An imported name can be anything: the type says which tag it is
export function Renamed() {
  Text(() => {
    Box("no"); // W114
    Text("no"); // W114
  });
}
// Components declared inside a component, and passed by name
export function Local() {
  const Cell = (text: string) => td(text);
  const Item = () => li("x");
  tr(() => { Cell("ok"); });
  div(() => {
    Cell("no"); // W114
  });
  ul(Item);
  div(Item); // W114
}
// Loops, lists and early returns
export function Repeats(items: readonly string[], empty: boolean) {
  ul(() => {
    for (const item of items) li(item);
    names.forEach((n) => li(n));
    names.map((n) => span(n)); // W114
    Each(() => items, (item) => { p(item); }); // W114
  });
  if (empty) {
    h1("Nothing here");
    return;
  }
  h1("Items");
}
// Elements created later still have rules
export function Later() {
  button("Add", () => {
    p(() => { div("no"); }); // W103 W114
  });
}
// A component that calls itself ends
export function Tree(depth: number) {
  ul(() => { li(() => { span(String(depth)); Tree(depth - 1); }); });
}
// A callback written at the top level belongs to the call it is in
Card("Top", () => { li("orphan"); }); // W103 W114
// Optional and unknown parts are not guessed at
export function Unknown(props: { ariaLabel: string }, slot: () => void, tag: "a" | "b") {
  a({ href: "/x", ariaLabel: "x" }, () => { slot(); });
  a({ href: "/x", ariaLabel: "x" }, () => { input({ type: "hidden" }); });
  Show(open, { then: () => h1("On"), else: () => h1(tag) });
  div(() => { input({ ...props, title: "x" }); });
  article(() => { h2(open.value ? "a" : "b"); }); // W104
}
`,
  // Events: whether a handler is attached, can be reached, and covers something
  "events.ts": `
import { $, Mut, Each, Portal, Show, onCleanup, button, closest, details, dialog, div, form, img, input, label, li, mount, p, section, span, summary, svg, svgCircle, ul, video } from "fia";

declare const items: readonly { id: string; name: string }[];
declare function save(): void;
declare function log(e: Event): void;
const open = $(Mut(false));

// W115: the event can't start anywhere the handler hears it
export function NeverRuns() {
  div({ onfocus: () => save() }, () => { input({ ariaLabel: "Name" }); }); // W115
  div({ onfocusin: () => save() }, () => { input({ ariaLabel: "Name" }); });
  button("Save", { disabled: true, onclick: save }); // W115
  button("Save", { disabled: open, onclick: save });
  ul({ onkeydown: () => save() }, () => { li("no control"); }); // W115
  ul({ onkeydown: () => save() }, () => { li(() => { button("a", save); }); });
  div({ onkeydown: () => save(), tabIndex: 0 }, () => { span("focusable itself"); });
  div({ onsubmit: () => save() }, () => { input({ ariaLabel: "x" }); }); // W115
  div({ onsubmit: (e) => { e.preventDefault(); } }, () => { form(() => { button("Go"); }); });
  section({ onchange: () => save() }, () => { p("no field"); }); // W115
  // @ts-expect-error - the types say so too
  section({ onplay: () => save() }, () => { video({ src: "a.mp4" }); }); // W115 W225
  video({ src: "a.mp4", onplay: () => save() }); // W225
  div({ onscroll: () => save(), onmouseenter: () => save() }, () => { p("any element"); });
  details({ ontoggle: () => save() }, () => { summary("More"); });
  dialog({ ariaLabel: "x", onkeydown: () => save() }, () => { p("a dialog can hold focus"); });
  img("a.png", "A", { onload: () => save() });
}
// Not known: a callback the caller passes may render anything
export function Toolbar(children: () => void) {
  div({ onkeydown: () => save() }, () => { children(); });
}
export function UsesToolbar() {
  Toolbar(() => { button("a", save); });
  Toolbar(() => { span("nothing to focus"); }); // W115
}

// W116: native listeners run before Fia's, which are on document
export function Blocked() {
  div((el) => {
    el.addEventListener("click", (e) => e.stopPropagation()); // W116
    button("Save", save);
  });
  div((el) => {
    el.addEventListener("click", (e) => { if (open.value) e.stopPropagation(); });
    button("Save", save);
  });
  div((el) => {
    el.addEventListener("keydown", (e) => e.stopPropagation());
    button("Save", save);
  });
  div({ onclick: (e) => e.stopPropagation() }, () => { button("Save", save); });
  svg({ role: "img", ariaLabel: "Map", viewBox: "0 0 9 9", onclick: (e: Event) => stopIt(e) }, () => { // the call in stopIt() does it
    svgCircle({ r: 1 });
  });
  div({ onclick: save }, () => {
    svg({ role: "img", ariaLabel: "Map", viewBox: "0 0 9 9" }, () => { svgCircle({ r: 1, onclick: (e: Event) => log(e) }); }); // W219
    button("Save", save);
  });
  div((el, onMount) => {
    onMount(() => el.addEventListener("click", stopIt));
    button("Save", save);
  });
}
function stopIt(e: Event) {
  e.stopPropagation(); // W116
}

// W117: a Portal's events don't come up through the component
export function Portals() {
  div({ onkeydown: () => save() }, () => { // W117
    span("no control here");
    Portal(document.body, () => { button("Close", save); });
  });
  div(() => {
    Portal(document.body, () => { div({ onkeydown: () => save() }, () => { button("Close", save); }); });
  });
}

// W118: a selector nothing rendered matches
export function Selects() {
  ul({ onclick: (e) => { if (e.target instanceof Element && e.target.matches(".delete")) save(); } }, () => { // W118
    li(() => { button("Delete", { class: "remove" }); });
  });
  ul({ onclick: (e) => { if (e.target instanceof Element && e.target.matches(".delete, .remove")) save(); } }, () => {
    li(() => { button("Delete", { class: "remove" }); });
  });
  ul({ onclick: (e) => { if (e.target instanceof Element && e.target.matches("[data-id]")) save(); } }, () => {
    Each(() => items, (item) => { li(() => { button(item.name, { "data-id": item.id }); }); });
  });
  ul({ onclick: (e) => { if (e.target instanceof Element && e.target.closest(".outside")) save(); } }, () => { li(() => { button("ok, may be around this component"); }); }); // W125
}
function onList(e: Event) {
  const { target } = e;
  if (!(target instanceof Element)) return;
  const hit = target.closest("button.delete"); // W118 W125
  if (hit) save();
}
function onRows(e: Event) {
  const row = e.target instanceof Element ? e.target.closest("li") : null; // W125
  if (row) save();
}
mount(() => ul({ onclick: onList }, () => { li(() => { button("Delete", { class: { remove: open } }); }); }), document.body);
mount(() => ul({ onclick: onRows }, () => { li(() => { button("Open"); }); }), document.body);

// Shared by two lists: each has only one of the two
function onEither(e: Event) {
  const { target } = e;
  if (target instanceof Element && (closest(".a", target).ok || closest(".b", target).ok)) save();
}
mount(() => ul({ onclick: onEither }, () => { li(() => { button("A", { class: "a" }); }); }), document.body);
mount(() => ul({ onclick: onEither }, () => { li(() => { button("B", { class: "b" }); }); }), document.body);

// W119: an element keeps one handler for each event
export function Twice() {
  button("Save", { onclick: save }, () => log(new Event("x"))); // W119
  button("Save", { class: "x" }, save);
}

// W120: a button in a form submits it
export function Submits() {
  form({ onsubmit: (e) => { e.preventDefault(); save(); } }, () => {
    label(() => { span("Tag"); input(); });
    button("Add another", () => save()); // W120
    button("Clear", { type: "button" }, () => save());
    button("Skip", (e) => { e.preventDefault(); save(); });
    button("Send");
  });
  form(() => {
    button("Reload?", save); // W120
  });
  form({ action: "/search" }, () => { button("Search", save); });
  form({ onsubmit: (e) => { e.preventDefault(); } }, () => { button("Save and track", save); });
}

// W121: a listener outside the component outlives it
export function Shortcuts() {
  div((el, onMount) => {
    onMount(() => { document.addEventListener("visibilitychange", log); }); // W121
    onMount(() => {
      window.addEventListener("resize", log);
      return () => window.removeEventListener("resize", log);
    });
    const stop = new AbortController();
    window.addEventListener("scroll", log, { signal: stop.signal });
    onCleanup(() => stop.abort());
    window.addEventListener("load", log, { once: true });
    el.addEventListener("wheel", log);
  });
}
export function startRouter() {
  window.addEventListener("hashchange", log); // for as long as the page is open
}
`,
  "names.ts": `
import { $, Mut, Each, Portal, Show, a, area, button, dialog, div, fieldset, form, h2, iframe, img, input, label, legend, li, map, mount, p, select, span, svg, svgPath, svgTitle, textarea, ul, option } from "fia";
import { Field, IconButton, Row, SearchBox, Trigger } from "./names-parts";
declare const user: { name: string; nick?: string; bio: string | null; avatar?: string };
declare const words: string[];
declare function save(): void;
declare function lib(el: Element): void;
const busy = $(Mut(false));
const title = $(Mut("Save"));
export function Names() {
  // Buttons and links
  button({ onclick: save }, () => {}); // W203
  button("", save); // W203
  button("  ", save); // W203
  button("Save", save);
  button(user.name, save);
  button(title, save);
  button(user.nick ?? "Profile", save);
  button({ ariaLabel: user.nick, onclick: save }, () => span("×", { ariaHidden: true })); // W203
  button({ ariaLabel: user.nick, onclick: save }, () => span("Open"));
  button({ onclick: save }, () => span("×", { ariaHidden: true })); // W203
  button({ onclick: save }, () => { svg({ ariaHidden: true }, () => svgPath({ d: "M0 0" })); }); // W203
  button({ onclick: save }, () => { svg(() => { svgTitle("Close"); svgPath({ d: "M0 0" }); }); });
  button({ onclick: save }, () => { img("/x.png", "Close"); });
  button({ onclick: save }, () => { img("/x.png", ""); }); // W203
  button({ onclick: save }, () => { Show(busy, () => span("Saving")); }); // W203
  button({ onclick: save }, () => { Show(busy, { then: () => span("Saving"), else: () => span("Save") }); });
  button({ onclick: save }, () => { if (user.nick) span(user.nick); else span("No name"); });
  button({ onclick: save }, () => { for (const w of words) span(w); }); // W203
  button({ onclick: save, textContent: "Save" });
  button({ onclick: save, title: "Save" }, () => {});
  button({ onclick: save }, (el) => { lib(el); }); // W203
  a({ href: "/" }, () => {}); // W204
  a({ href: "/" }, () => img("/logo.svg", "Home"));
  a({ href: "/" }, () => img({ src: "/logo.svg", alt: user.avatar ?? "" })); // W204
  a("/", "Home");
  // Fields
  input({ type: "text" }); // W205
  input({ type: "text", placeholder: "Name" }); // W205
  input({ type: "text", ariaLabel: "Name" });
  input({ type: "hidden" });
  input({ type: "submit" });
  input({ type: "button", onclick: save }); // W203
  label("Name", { htmlFor: "name" });
  input({ type: "text", id: "name" });
  label("Mail", { htmlFor: "mial" }); // W217
  input({ type: "email", id: "mail" }); // W205
  label(() => { span("Age"); input({ type: "number" }); });
  label(() => { input({ type: "number" }); }); // W205
  Show(busy, () => label("Sometimes", { htmlFor: "some" }));
  input({ type: "text", id: "some" }); // W205
  Show(busy, () => { label("Both", { htmlFor: "both" }); input({ type: "text", id: "both" }); });
  p("Notes", { id: "notes-title" });
  textarea({ ariaLabelledBy: "notes-title" });
  textarea({ ariaLabelledBy: "nothing" }); // W205
  select({ ariaLabel: "Size" }, () => { option("S"); });
  Each(words, (word) => { const id = \`f-\${word}\`; label(word, { htmlFor: id }); input({ type: "text", id }); });
  Each(words, (word) => { label(word, { htmlFor: word }); input({ type: "text", id: \`f-\${word}\` }); }); // W205 W214
  // Images, frames and drawings
  img({ src: "/a.png", alt: "" });
  img("/a.png", "IMG_2034.jpg"); // W202
  img("/a.png", "image"); // W202
  svg(() => svgPath({ d: "M0 0" })); // W201
  svg({ ariaHidden: true }, () => svgPath({ d: "M0 0" }));
  svg({ role: "img", ariaLabel: "Sales" }, () => svgPath({ d: "M0 0" }));
  div({ role: "img", ariaLabel: "" }); // W201
  iframe({ src: "/map", title: "" }); // W206
  iframe({ src: "/map", title: "Map" });
  // Headings, dialogs and widgets
  h2({}, () => {}); // W211
  h2(user.bio ?? "About");
  dialog(() => { p("Sure?"); }); // W232
  dialog({ ariaLabelledBy: "sure" }, () => { h2("Sure?", { id: "sure" }); });
  div({ role: "checkbox", ariaChecked: false, tabIndex: 0 }, () => {}); // W232
  div({ role: "checkbox", ariaChecked: false, tabIndex: 0 }, () => { span("Dark"); });
  // What people see is in the name
  button("Delete", { ariaLabel: "Remove item" }, save); // W233
  button("Delete", { ariaLabel: "Delete item" }, save);
  button("×", { ariaLabel: "Close" }, save);
  button(user.name, { ariaLabel: \`Open \${user.name}\` }, save);
  button(user.name, { ariaLabel: "Open" }, save); // W233
  button($(() => (busy.value ? "Hide" : "Show")), { ariaLabel: $(() => (busy.value ? "Hide menu" : "Show menu")) }, save);
  // Hidden content needs no name
  div({ hidden: true }, () => { input({ type: "text" }); });
  div({ ariaHidden: true }, () => { button("", { tabIndex: -1 }, save); });
}
export function Uses() {
  const id = "city";
  label("City", { htmlFor: id });
  Field(id);
  label(() => { span("Street"); SearchBox(); });
  SearchBox(); // W205
  IconButton("Close", save);
  IconButton("", save); // W203
  Row({ label: "Edit" });
  Row({}); // W203
  Trigger(() => span("Menu"));
  Trigger(() => span("•", { ariaHidden: true })); // W203
}
// @fia-allow W203: the icon font reads its own name
export const Allowed = () => button({ onclick: save }, () => {});
export function Escapes() {
  // @fia-allow W203: named by the icon font
  button({ onclick: save }, () => {});
  // @fia-allow W203: it has text, so there is nothing to allow // W122
  button("Fine", save);
  button("Fine", save);
}
`,
  "names-parts.ts": `
import { a, button, div, input, label, span } from "fia";
export function Field(id: string) { div(() => { input({ type: "text", id }); }); }
export function SearchBox() { input({ type: "search" }); }
export function IconButton(name: string, onPress: () => void) { button({ ariaLabel: name, onclick: onPress }, () => span("×", { ariaHidden: true })); }
export function Row(props: { label?: string }) { button({ ariaLabel: props.label, type: "submit" }, () => {}); }
export function Trigger(children: () => void) { button({ type: "submit" }, () => { children(); }); }
// Nothing calls these, or no caller names them: reported here
export function Never(props: { label?: string }) { button({ ariaLabel: props.label, type: "submit" }, () => {}); } // W203
export function NoOne() { input({ type: "text" }); } // W205
export function Both() { NoOne(); }
`,
  "structure.ts": `
import {
  img, script, search,
  $, Mut, Each, Match, Portal, Show, a, article, aside, button, dialog, div, footer, h1, h2, header, input, label, li, main, map, mount, nav, ol, option, p, section, select,
  span, style, svg, svgPath, table, tbody, td, th, thead, title, body, head, html, meta, tr, track, ul, video, output,
} from "fia";
import { Frame, Panel, Tab, Tabs } from "./structure-parts";
declare const tabs: readonly { id: string; name: string }[];
declare const words: string[];
declare const user: { id: string; help?: string };
declare function go(): void;
declare function lib(el: Element): void;
const open = $(Mut(false));
const active = $(Mut("a"));
export function Roles() {
  // W236: a role the element can't have
  // @ts-expect-error - the types say so too
  main({ role: "group" }, () => { p("x"); }); // W236
  ul(() => { li({ role: "listitem" }, () => { p("x"); }); });
  ol(() => { li({ role: "button", tabIndex: 0 }, () => { p("x"); }); }); // W236
  button("Dark", { role: "switch", ariaChecked: true }, go);
  // W237: a name where none is read
  // @ts-expect-error - the types say so too
  span("4 stars", { ariaLabel: "4 out of 5" }); // W237
  // @ts-expect-error - the types say so too
  div({ ariaLabel: "Tools" }, () => { p("x"); }); // W237
  div({ role: "group", ariaLabel: "Tools" }, () => { p("x"); });
  section({ ariaLabel: "Tools" }, () => { p("x"); });
  // @ts-expect-error - the types say so too
  div({ ariaLabel: "" }, () => { p("x"); });
  Frame({ role: "group" });
  Frame({}); // W237
  // W238: an attribute the role doesn't support
  // @ts-expect-error - the types say so too
  button("One", { ariaSelected: true }, go); // W238
  // @ts-expect-error - the types say so too
  div({ ariaExpanded: true }, () => { p("x"); }); // W238
  button("More", { ariaExpanded: open }, go);
  p("x", { ariaLive: "polite", ariaBusy: open });
  // @ts-expect-error - the types say so too
  label(() => { span("Dark"); input({ type: "checkbox", ariaChecked: true }); }); // W238
  // W239 and W240: roles that belong together
  div(() => { button("One", { role: "tab" }, go); }); // W239
  div({ role: "tablist" }, () => { button("One", { role: "tab" }, go); }); // W248
  ul({ role: "tablist" }, () => { li(() => { button("One", { role: "tab" }, go); }); }); // W248
  div({ role: "listbox", ariaLabel: "Size" }, () => { Each(words, (w) => { div(w, { role: "option", tabIndex: -1 }); }); }); // W248
  div({ role: "listbox", ariaLabel: "Size" }, () => { div({ role: "group", ariaLabel: "Small" }, () => { div("S", { role: "option", tabIndex: -1 }); }); }); // W248
  div({ role: "menu", ariaLabel: "File", onkeydown: (e) => { if (e.key === "ArrowDown" || e.key === "ArrowUp") go(); } }, () => { button("Open", go); }); // W240
  div({ role: "menu", ariaLabel: "File" }, () => { button("Open", { role: "menuitem" }, go); div({ role: "separator" }); }); // W248
  div({ role: "tablist" }, () => { p("no tabs"); }); // W240
  div({ role: "tablist" }, (el) => { lib(el); }); // W240
  Tabs(() => { Tab("One"); }); // W248
  Tabs(() => { p("none"); }); // W240
  Tab("alone"); // W239
}
export function Labels() {
  label("Name"); // W241
  label(() => { span("Name"); input({ type: "hidden" }); }); // W241
  label(() => { span("Name"); input({ type: "text" }); });
  label(() => { span("Size"); select(() => { option("S"); }); });
}
export function Links() {
  a("#", "Open"); // W242
  a({ href: "javascript:void(0)" }, () => { span("Open"); }); // W242
  a("", "Open"); // W242
  a("#top", "Top");
  a("#/", "Home");
  a("#", "Delete", { role: "button", onclick: go });
}
export function Tables() {
  table(() => { tbody(() => { tr(() => td("1")); }); }); // W213
  table(() => { thead(() => { tr(() => th("N")); }); tbody(() => { tr(() => td("1")); }); });
  table({ role: "presentation" }, () => { tbody(() => { tr(() => td("1")); }); });
  table(() => { tbody(() => { Each(words, (w) => { tr(() => { th(w); td("1"); }); }); }); });
}
export function Landmarks() {
  nav(() => { a("/", "Home"); });
  nav(() => { a("/a", "A"); }); // W243
  nav({ ariaLabel: "Breadcrumb" }, () => { a("/b", "B"); });
  Show(open, { then: () => { aside(() => { p("a"); }); }, else: () => { aside(() => { p("b"); }); } });
  header(() => { h1("Page"); });
  article(() => { header(() => { h2("Post"); }); footer(() => { p("x"); }); });
  footer(() => { p("x"); });
}
export function Ids() {
  p("One", { id: "one" });
  p("Two", { id: "one" }); // W214
  Match(active, { a: () => { p("A", { id: "panel" }); }, _: () => { p("B", { id: "panel" }); } });
  Each(words, () => { p("x", { id: "row" }); }); // W214
  Each(words, (w) => { p(w, { id: \`row-\${w}\` }); });
  for (const w of ["just one"]) p(w, { id: "single" });
  Panel("left");
  Panel("right");
  Panel("left"); // W214
  Panel(user.id);
}
// Correct: the first one is gone before the second is there
const Note = () => p("note", { id: "note" });
export function StopsFirst(hosts: { readonly a: HTMLElement; readonly b: HTMLElement }) {
  const stop = mount(Note, hosts.a);
  setTimeout(() => { stop(); mount(Note, hosts.b); }, 1000);
}
export function StopsInHelper(hosts: { readonly a: HTMLElement; readonly b: HTMLElement }) {
  const stop = mount(Note, hosts.a);
  const close = () => { stop(); };
  setTimeout(() => { close(); if (words.length > 1) mount(Note, hosts.b); }, 1000);
}
export function StopsItself(host: HTMLElement) {
  const stop = mount(() => p("mounted", { id: "stops-itself" }), host);
  setTimeout(() => { stop(); StopsItself(host); }, 1000);
}
export function SameTarget(host: HTMLElement) {
  mount(Note, host);
  setTimeout(() => { mount(Note, host); }, 1000);
}
export function SameSelector() {
  const shown = mount(Note, "#notes");
  if (!shown.ok) return;
  setTimeout(() => { const again = mount(Note, "#notes"); if (!again.ok) console.error(again.error.message); }, 1000);
}
export function SamePage() {
  mount(Note);
  setTimeout(() => { mount(Note, document.body); }, 1000);
}
export function RemovesFirst(host: HTMLElement) {
  const note = p("note", { id: "removed" });
  host.append(note);
  setTimeout(() => { note.remove(); host.append(p("note", { id: "removed" })); }, 1000);
}
// Not gone, or not for certain
export function TwoTargets(a: HTMLElement, b: HTMLElement) {
  mount(() => p("a", { id: "two" }), a);
  mount(() => p("b", { id: "two" }), b); // W214
}
export function MayStop(a: HTMLElement, b: HTMLElement) {
  const stop = mount(() => p("a", { id: "may-stop" }), a);
  setTimeout(() => {
    if (words.length > 1) stop();
    mount(() => p("b", { id: "may-stop" }), b); // W214
  }, 1000);
}
export function StopsOrShows(a: HTMLElement, b: HTMLElement) {
  const stop = mount(() => p("a", { id: "or" }), a);
  setTimeout(() => { void (words.length > 1 ? stop() : mount(() => p("b", { id: "or" }), b)); }, 1000); // W214
}
export function MayReturn(a: HTMLElement, b: HTMLElement) {
  const stop = mount(() => p("a", { id: "may-return" }), a);
  const close = () => { if (words.length > 1) return; stop(); };
  setTimeout(() => { close(); mount(() => p("b", { id: "may-return" }), b); }, 1000); // W214
}
export function StopsLater(a: HTMLElement, b: HTMLElement) {
  const stop = mount(() => p("a", { id: "later" }), a);
  const close = async () => { await Promise.resolve(); stop(); };
  setTimeout(() => { void close(); mount(() => p("b", { id: "later" }), b); }, 1000); // W214
}
export function StopsInOther(a: HTMLElement, b: HTMLElement) {
  const stop = mount(() => p("a", { id: "other" }), a);
  setTimeout(() => { stop(); }, 1000);
  setTimeout(() => { mount(() => p("b", { id: "other" }), b); }, 500); // W214
}
// Both are there until stop() runs
export function StopsAfter(a: HTMLElement, b: HTMLElement) {
  const stop = mount(() => p("a", { id: "after" }), a);
  setTimeout(() => { mount(() => p("b", { id: "after" }), b); stop(); }, 1000); // W214
}
export function ChangingTarget(a: HTMLElement, b: HTMLElement) {
  let host = a;
  mount(() => p("a", { id: "changing" }), host);
  host = b;
  mount(() => p("b", { id: "changing" }), host); // W214
}
export function PutBack(host: HTMLElement) {
  const note = p("note", { id: "back" });
  setTimeout(() => {
    note.remove();
    host.append(note);
    host.append(p("note", { id: "back" })); // W214
  }, 1000);
}
export function MountedBack(a: HTMLElement, b: HTMLElement) {
  const note = p("note", { id: "mounted-back" });
  setTimeout(() => {
    note.remove();
    mount(() => note, a);
    b.append(p("note", { id: "mounted-back" })); // W214
  }, 1000);
}
export function References() {
  button("Go", { ariaDescribedBy: "nope" }, go); // W217
  button("Go", { ariaDescribedBy: "hint" }, go);
  p("Hint", { id: "hint" });
  button("Menu", { ariaExpanded: open, ariaControls: "menu" }, go);
  Show(open, () => { ul({ id: "menu" }, () => { li("x"); }); });
  button("Pop", { ariaExpanded: open, ariaControls: "pop" }, go);
  Portal(document.body, () => { div({ id: "pop" }, () => { p("x"); }); });
  div({ role: "tablist" }, () => { Each(tabs, (t) => { button(t.name, { role: "tab", id: \`tab-\${t.id}\`, ariaControls: \`panel-\${t.id}\` }, go); }); }); // W248
  Each(tabs, (t) => { div({ role: "tabpanel", id: \`panel-\${t.id}\`, ariaLabelledBy: \`tab-\${t.id}\` }, () => { p("x"); }); });
  div({ role: "tablist" }, () => { Each(tabs, (t) => { button(t.name, { role: "tab", ariaControls: \`pane-\${t.id}\` }, go); }); }); // W217 W248
  input({ ariaLabel: "City", role: "combobox", ariaExpanded: open, ariaControls: "cities", ariaActiveDescendant: $(() => \`city-\${active.value}\`) }); // W248
  div({ role: "listbox", id: "cities", ariaLabel: "Cities" }, () => { Each(words, (w) => { div(w, { role: "option", id: \`city-\${w}\`, tabIndex: -1 }); }); }); // W248
}
export function HiddenFocus() {
  div({ ariaHidden: true }, () => { button("X", go); }); // W218
  div({ ariaHidden: true }, () => { button("X", { tabIndex: -1 }, go); });
  div({ ariaHidden: true, inert: true }, () => { button("X", go); });
  div({ ariaHidden: $(() => !open.value) }, () => { a("/", "Home"); }); // W218
  div({ hidden: $(() => !open.value) }, () => { a("/", "Home"); });
}
export function Media() {
  video({ src: "/a.mp4", controls: true }); // W225
  video({ src: "/a.mp4", muted: true });
  video({ src: "/a.mp4", controls: true }, () => { track({ kind: "captions", src: "/a.vtt", srclang: "en", label: "English" }); });
  p("Bonjour", { lang: "fr_FR" as string }); // W208
  input({ type: "text", ariaLabel: "City", autocomplete: "shipping town" as string }); // W230
  input({ type: "text", ariaLabel: "City", autocomplete: "shipping address-level2" });
  p("Bonjour", { lang: "fr" });
  p("Grey", { style: { color: "#999999", backgroundColor: "#ffffff" } }); // W224
  p("Grey", { style: { color: "#555555", backgroundColor: "#ffffff" } });
  style("button:focus { outline: none; }"); // W222
  style("button:focus { outline: none; box-shadow: 0 0 0 2px blue; }");
  style(".card { outline: none; }");
}
export function BadPage() {
  html({ lang: "english!" as string }, () => { // W207
    head(() => { // W209
      meta({ name: "viewport", content: "width=device-width, user-scalable=no" }); // W227
      meta({ httpEquiv: "refresh", content: "5; url=/next" }); // W228
    });
    body(() => { p("No main, no heading"); }); // W231 W234
  });
}
const Logo = () => { div(() => { a("/", "Acme"); }); };
const Shell = (content: () => void) => { nav({ ariaLabel: "Main" }, () => { a("/", "Home"); }); content(); };
const Chrome = () => { nav({ ariaLabel: "More" }, () => { a("/more", "More"); }); p("New here?"); };
export function StrayPage() {
  html({ lang: "en" }, () => {
    head(() => { title("Stray"); });
    body(() => {
      Logo(); // W250
      main(() => { h1("Page"); });
      p("All rights reserved"); // W250
    });
  });
}
export function StrayParts() {
  html({ lang: "en" }, () => {
    head(() => { title("Stray"); });
    body(() => {
      header(() => { p("Acme"); });
      Show(open, () => { p("New version"); }); // W250
      Chrome(); // W250
      div(() => {
        img({ src: "/a.png", alt: "" });
        button("Menu", go); // W250
        aside(() => { p("Tip"); });
      });
      section(() => { p("No name, so no landmark"); }); // W250
      main(() => { h1("Page"); });
      input({ type: "search", ariaLabel: "Search" }); // W250
      footer(() => { p("Acme"); });
    });
  });
}
export function SettledPage(children: () => void) {
  html({ lang: "en" }, () => {
    head(() => { title("Settled"); });
    body(() => {
      div(() => { a("#content", "Skip to content"); });
      Shell(() => { search(() => { input({ type: "search", ariaLabel: "Search" }); }); });
      section({ ariaLabel: "News" }, () => { p("New version"); });
      section({ ariaLabel: user.id }, () => { p("New version"); });
      div({ hidden: true }, () => { p("Later"); });
      div({ ariaHidden: true }, () => { p("Decoration"); });
      main({ id: "content" }, () => { h1("Page"); });
      children();
      p("", { role: "status" });
      output("Saved");
      div({ ariaLive: "polite" }, () => { p("Saved"); });
      dialog({ ariaLabel: "Sure?" }, () => { p("It can't be undone"); });
      div({ class: "backdrop" });
      Portal(document.body, () => { p("Copied"); });
      script("console.log(1)");
    });
  });
}
export function GoodPage() {
  html({ lang: "en-GB" }, () => {
    head(() => { title("Good"); meta({ name: "viewport", content: "width=device-width, initial-scale=1" }); });
    body(() => { main(() => { Match(active, { a: () => { h1("A"); }, _: () => { h1("B"); } }); output("x"); }); });
  });
}
`,
  "structure-parts.ts": `
import { button, div, p } from "fia";
export function Frame(props: { role?: "group" }) { div({ role: props.role ?? "generic", ariaLabel: "Tools" }, () => { p("x"); }); }
export function Tabs(children: () => void) { div({ role: "tablist" }, () => { children(); }); }
export function Tab(name: string) { button(name, { role: "tab" }, () => {}); }
export function Panel(id: string) { div({ id }, () => { p("x"); }); }
`,
  "keyboard.ts": `
import { $, Each, Mut, Portal, Show, a, article, button, canvas, closest, dialog, div, h2, img, input, label, li, onCleanup, p, span, ul, type Signal, type WritableSignal } from "fia";

declare const items: readonly { id: string; name: string; done: boolean }[];
declare function act(what: string): void;
declare function remove(id: string): void;
declare function openCard(id: string): void;
declare function reveal(id: string): void;
declare function mark(id: string): void;
declare function upload(files: FileList | null): void;
const open = $(Mut(false));
const current = $(Mut(""));
const width = $(Mut(100));

// ── Delegation ───────────────────────────────────────────────────────────────

export function Delegated() {
  // A button in every item: Enter on it clicks it, and the click gets to the list
  ul({ onclick: (e) => { const hit = closest("button", e.target); if (hit.ok && hit.value.dataset["id"]) remove(hit.value.dataset["id"]); } }, () => {
    Each(() => items, (item) => { li(() => { span(item.name); button("Delete", { "data-id": item.id }); }); });
  });
  // By the item around it
  ul({ onclick: (e) => { const row = closest("li", e.target); if (row.ok && row.value.dataset["id"]) openCard(row.value.dataset["id"]); } }, () => {
    Each(() => items, (item) => { li({ "data-id": item.id }, () => { span(item.name); button("Open"); }); });
  });
  // Some items have none
  ul({ onclick: (e) => { const row = closest("li", e.target); if (row.ok && row.value.dataset["id"]) reveal(row.value.dataset["id"]); } }, () => { // W219
    Each(() => items, (item) => { li({ "data-id": item.id }, () => { span(item.name); if (item.done) button("Open"); }); });
  });
  ul({ onclick: (e) => { const row = closest("li", e.target); if (row.ok) mark(\`row \${row.value.id}\`); } }, () => { // W219
    li({ id: "a" }, () => { button("Open"); });
    li({ id: "b" }, () => { span("No button here"); });
  });
  // The target itself
  div({ onclick: (e) => { const t = e.target as HTMLElement; if (t.tagName === "BUTTON") remove(t.id); } }, () => { p("Text"); button("Delete", { id: "x" }); });
  div({ onclick: (e) => { if (e.target instanceof HTMLButtonElement) remove(e.target.value); } }, () => { p("Text"); button("Delete", { value: "x" }); });
  div({ onclick: (e) => { const t = e.target as HTMLElement; if (t.classList.contains("row")) mark(t.id); } }, () => { p("Text", { class: "row", id: "r" }); button("Delete", { id: "z" }); }); // W219
}

export function Named() {
  const pick = (e: Event) => { const hit = (e.target as HTMLElement).closest<HTMLElement>("[data-tab]"); if (hit) current.value = hit.dataset["tab"] ?? ""; }; // W125
  div({ onclick: pick }, () => { button("One", { "data-tab": "1" }); button("Two", { "data-tab": "2" }); });
}
export function NamedSpan() {
  const pick = (e: Event) => { const hit = (e.target as HTMLElement).closest<HTMLElement>("[data-tab]"); if (hit) current.value = hit.dataset["tab"] ?? ""; }; // W125
  div({ onclick: pick }, () => { button("One", { "data-tab": "1" }); span("Two", { "data-tab": "2" }); }); // W219
}

// ── Elements that aren't controls ────────────────────────────────────────────

export function Clickable() {
  div({ onclick: () => act("41") }, () => { span("Save"); }); // W219
  span("Save", { onclick: () => act("42") }); // W219
  img("a.png", "Zoom in", { onclick: () => { open.value = true; } }); // W219
  li("Save", { ondblclick: () => act("44") }); // W219
  div((el) => { el.addEventListener("click", () => act("45")); span("Save"); }); // W219
  div((el) => { el.onclick = () => act("46"); span("Save"); }); // W219
  div({ onclick: (e) => e.stopPropagation() }, () => { span("does nothing"); });
  div({ onmousedown: (e) => e.preventDefault() }, () => { span("keeps focus"); });
  div({ onclick: () => console.log("clicked") }, () => { span("only logs"); });
  button("Save", { onmousedown: () => act("50") }); // W219
  button("Save", { tabIndex: -1 }, () => (current.value = "only here")); // W219
  a("/x", "Go", { onclick: () => act("52") });
  label({ onclick: () => { current.value = "label"; } }, () => { input({ type: "checkbox" }); span("Agree"); });
}
// The field is a Tab away
export function FocusesField() {
  div((el) => { const field = input({ ariaLabel: "Name" }); el.addEventListener("click", () => field.focus()); span("Name"); });
}
// Another control does the same
export function Same() {
  const { id } = items[0]!;
  div({ onclick: () => { open.value = !open.value; } }, () => { span("Details"); });
  button("Details", () => (open.value = !open.value));
  span("Remove", { onclick: () => remove(id) });
  button("Remove", () => remove(id));
}
export function NotTheSame() {
  div({ onclick: () => { current.value = "a"; } }, () => { span("A"); }); // W219
  button("B", () => (current.value = "b"));
}

// ── Cards ────────────────────────────────────────────────────────────────────

export function Cards() {
  Each(() => items, (item) => {
    // Enter on Delete deletes as well
    article({ onclick: () => reveal(item.id) }, () => { // W219
      h2(item.name);
      button("Delete", () => remove(item.id));
    });
  });
}
export function GoodCards() {
  Each(() => items, (item) => {
    article({ onclick: () => openCard(item.id) }, () => {
      h2(() => { button(item.name); });
      button("Delete", (e) => { e.stopPropagation(); remove(item.id); });
    });
  });
  article((el) => {
    let link: HTMLAnchorElement | undefined;
    h2(() => { link = a("/one", "One"); });
    el.addEventListener("click", () => link?.click());
    p("The whole card follows its link");
  });
}
function Card(title: string, onOpen: () => void, children: () => void) {
  div({ onclick: onOpen }, () => { h2(title); children(); });
}
export function UsesCard() {
  Card("Settled by its content", () => act("101"), () => { button("Open"); });
  Card("Not settled", () => act("102"), () => { p("Text"); }); // W219
}
function Clicky(onOpen: () => void) {
  div({ onclick: onOpen }, () => { span("Open"); }); // W219
}
export function UsesClicky() { Clicky(() => act("x")); }

// ── Dialogs ──────────────────────────────────────────────────────────────────

export function Dialogs() {
  dialog({ ariaLabel: "Settings", onclick: (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); } }, () => { p("Hello"); });
  const el = dialog({ ariaLabel: "Search" }, () => { p("Hello"); });
  el.addEventListener("click", (e) => { if (e.target === el) el.close(); });
}
export function Modal() {
  Show(() => open.value, () => {
    div({ class: "backdrop", onclick: () => { open.value = false; } }, () => {
      div({ role: "dialog", ariaLabel: "Settings", onclick: (e) => e.stopPropagation() }, () => { p("Hello"); button("Close", () => (open.value = false)); });
    });
  });
}
export function ModalWithEscape() {
  const shown = $(Mut(true));
  const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") shown.value = false; };
  document.addEventListener("keydown", onKey);
  onCleanup(() => document.removeEventListener("keydown", onKey));
  div({ onclick: (e) => { if (e.target === e.currentTarget) shown.value = false; } }, () => { div(() => { p("Hello"); }); });
}
export function ModalWithout() {
  const shown = $(Mut(true));
  div({ onclick: (e) => { if (e.target === e.currentTarget) shown.value = false; } }, () => { div(() => { p("Hello"); }); }); // W219
}
function Sheet(props: { open: WritableSignal<boolean>; children: () => void }) {
  div({ onclick: () => { props.open.value = false; } }, () => {});
  div({ role: "dialog", ariaLabel: "Sheet" }, () => { props.children(); });
}
export function UsesSheet() {
  const one = $(Mut(true));
  const two = $(Mut(true));
  Sheet({ open: one, children: () => { button("Close", () => (one.value = false)); } });
  Sheet({ open: two, children: () => { p("No way out"); } }); // W219
}

// ── Custom controls ──────────────────────────────────────────────────────────

const press = (run: () => void) => (e: KeyboardEvent) => {
  if (e.key !== "Enter" && e.key !== " ") return;
  e.preventDefault();
  run();
};
export function Custom() {
  div("Save", { role: "button", tabIndex: 0, onclick: () => act("153"), onkeydown: press(() => act("153")) });
  div("Save", { role: "button", tabIndex: 0, onclick: () => act("154"), onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") act("154"); } });
  div("Save", { role: "button", tabIndex: 0, onclick: () => act("155"), onkeydown: (e) => { if (["Enter", " "].includes(e.key)) act("155"); } });
  div("Save", { role: "button", tabIndex: 0, onclick: () => act("156"), onkeydown: (e) => { switch (e.code) { case "Enter": case "Space": act("156"); } } });
  div("Save", { role: "button", tabIndex: 0, onclick: () => act("157"), onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") e.currentTarget.click(); } });
  div("Save", { role: "button", tabIndex: 0, onclick: () => act("158"), onkeydown: (e) => { if (e.key === "Enter") act("158"); } }); // W219
  div("Save", { role: "button", tabIndex: 0, onclick: () => act("159") }); // W219
  span("Save", { role: "button", onclick: () => act("160") }); // W219
  span("Save", { role: "button" }); // W221
  span("Docs", { role: "link", tabIndex: 0, onclick: () => act("161"), onkeydown: (e) => { if (e.key === "Enter") act("161"); } });
  div({ role: "switch", tabIndex: 0, ariaLabel: "Dark", ariaChecked: "true", onclick: () => { open.value = !open.value; }, onkeydown: (e) => { if (e.key === " ") open.value = !open.value; } });
  div({ role: "switch", tabIndex: 0, ariaLabel: "Dark", ariaChecked: "true", onclick: () => { current.value = "s"; }, onkeydown: (e) => { if (e.key === "Enter") current.value = "s"; } }); // W219
}

const names = ["One", "Two", "Three"];
export function Tabs() {
  const at = $(Mut(0));
  const tabs: HTMLElement[] = [];
  const go = (i: number) => { at.value = (i + names.length) % names.length; tabs[at.value]?.focus(); };
  div({ role: "tablist", ariaLabel: "Sections" }, () => {
    names.forEach((name, i) => {
      tabs.push(button(name, { role: "tab", ariaSelected: $(() => at.value === i), onclick: () => go(i), onkeydown: (e) => {
        if (e.key === "ArrowRight") go(i + 1);
        else if (e.key === "ArrowLeft") go(i - 1);
      } }));
    });
  });
  // One handler around them
  div({ role: "tablist", ariaLabel: "More", onkeydown: (e) => { const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (by !== undefined) go(at.value + by); } }, () => {
    names.forEach((name, i) => { button(name, { role: "tab", tabIndex: $(() => (at.value === i ? 0 : -1)), ariaSelected: $(() => at.value === i), onclick: () => go(i) }); });
  });
  div({ role: "tablist", ariaLabel: "No arrows" }, () => { // W248
    names.forEach((name, i) => { button(name, { role: "tab", ariaSelected: $(() => at.value === i), onclick: () => go(i) }); });
  });
  div({ role: "tablist", ariaLabel: "One arrow", onkeydown: (e) => { if (e.key === "ArrowRight") go(at.value + 1); } }, () => { // W248
    names.forEach((name, i) => { button(name, { role: "tab", ariaSelected: $(() => at.value === i), onclick: () => go(i) }); });
  });
}

export function Listbox() {
  const at = $(Mut(0));
  const keys = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown") at.value++;
    else if (e.key === "ArrowUp") at.value--;
    else if (e.key === "Enter") remove(names[at.value]!);
  };
  // Focus stays in the field, which points at the option
  input({ role: "combobox", ariaLabel: "Number", ariaExpanded: true, "aria-controls": "numbers", "aria-activedescendant": $(() => \`n-\${at.value}\`), onkeydown: keys });
  ul({ id: "numbers", role: "listbox", ariaLabel: "Numbers" }, () => {
    names.forEach((name, i) => { li(name, { id: \`n-\${i}\`, role: "option", ariaSelected: $(() => at.value === i), onclick: () => remove(name) }); });
  });
}
export function BadListbox() {
  ul({ role: "listbox", ariaLabel: "Numbers" }, () => { // W248
    names.forEach((name) => { li(name, { role: "option", ariaSelected: false, onclick: () => remove(name) }); }); // W219
  });
}
export function Sliders() {
  div({ role: "slider", tabIndex: 0, ariaLabel: "Width", ariaValueNow: width, onkeydown: (e) => { if (e.key === "ArrowRight") width.value += 1; if (e.key === "ArrowLeft") width.value -= 1; } });
  div({ role: "slider", tabIndex: 0, ariaLabel: "Width", ariaValueNow: width }); // W248
}

// ── Pressing down, hovering, dragging ────────────────────────────────────────

export function Down() {
  const held = $(Mut(false));
  button("Hold", { onclick: () => act("218"), onpointerdown: () => { held.value = true; }, onpointerup: () => { held.value = false; } });
  button("Quick", { onclick: () => act("219"), onpointerdown: () => act("219") }); // W245
  div({ role: "button", tabIndex: 0, onmousedown: () => act("220"), onkeydown: press(() => act("220")) }, () => { span("Quick"); }); // W245
}
export function Hover() {
  const tip = $(Mut(false));
  div({ onmouseenter: () => { tip.value = true; }, onmouseleave: () => { tip.value = false; } }, () => { span("Hover me"); }); // W244
  const other = $(Mut(false));
  button("Help", { onclick: () => act("226"), onmouseenter: () => { other.value = true; }, onfocus: () => { other.value = true; }, onmouseleave: () => { other.value = false; } });
  const menu = $(Mut(false));
  div({ onmouseenter: () => { menu.value = true; } }, () => { button("Menu", () => (menu.value = !menu.value)); });
  a("/x", "Colour", { onmouseover: (e) => ((e.target as HTMLElement).style.color = "red") });
  div({ onmousemove: (e) => { width.value = e.clientX; } }, () => { p("The path is what matters"); });
}
export function Drags() {
  const order = $(Mut(""));
  ul({ ondragover: (e) => e.preventDefault(), ondrop: (e) => { order.value = e.dataTransfer?.getData("text") ?? ""; } }, () => { li("a", { draggable: true }); }); // W247
  div({ ondragover: (e) => e.preventDefault(), ondrop: (e) => { e.preventDefault(); upload(e.dataTransfer?.files ?? null); } }, () => { input({ type: "file", ariaLabel: "Photos", onchange: (e) => upload(e.currentTarget.files) }); });
  const size = $(Mut(10));
  div({ onpointerdown: (e) => e.currentTarget.setPointerCapture(e.pointerId), onpointermove: (e) => { size.value = e.clientX; } }); // W247
  const wide = $(Mut(10));
  div({ onpointerdown: (e) => e.currentTarget.setPointerCapture(e.pointerId), onpointermove: (e) => { wide.value = e.clientX; } });
  button("Wider", () => (wide.value += 10));
  canvas((el) => {
    let down = false;
    el.addEventListener("pointerdown", () => { down = true; });
    el.addEventListener("pointermove", (e) => { if (down) el.getContext("2d")?.lineTo(e.offsetX, e.offsetY); });
    el.addEventListener("pointerup", () => { down = false; });
  });
}

// ── One-character shortcuts ──────────────────────────────────────────────────

const shortcuts = $(Mut(true));
export function startShortcuts() {
  document.addEventListener("keydown", (e) => { if (e.key === "/") act("253"); }); // W246
  document.addEventListener("keydown", (e) => { if (e.key === "k" && (e.metaKey || e.ctrlKey)) act("254"); });
  document.addEventListener("keydown", (e) => { if (shortcuts.value && e.key === "/") act("255"); });
  document.addEventListener("keydown", (e) => { if (!shortcuts.value) return; if (e.key === "/") act("256"); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") act("257"); });
  document.addEventListener("keydown", (e) => { // W246
    if (closest("input, textarea", e.target as HTMLElement).ok) return;
    switch (e.key.toLowerCase()) { case "j": act("260"); break; case "Escape": break; }
  });
}

// ── Other ways an element gets on the page ───────────────────────────────────

export function InPortal() {
  Portal(document.body, () => { div({ onclick: () => act("267") }, () => { span("x"); }); }); // W219
}
export function Hidden() {
  div({ hidden: true, onclick: () => act("270") }, () => { span("x"); });
}
export function Many(props: { done: Signal<boolean>; onToggle: () => void }) {
  div({ onclick: props.onToggle }, () => { span("Toggle"); });
  button("Toggle", props.onToggle);
}
`,
  "idle-buttons.ts": `
import { Show, $, Mut, button, dialog, div, form, h1, mount, ul, li } from "fia";
declare function save(): void;
const on = $(Mut(false));
function Bar(action?: () => void) {
  div(() => { button("Act", { onclick: action }); });
}
mount(() => div(() => {
  h1("Page");
  button("Nothing"); // W112
  button("Works", save);
  Bar(save);
  Bar(); // W112
  div({ onclick: save }, () => { button("The div hears it"); });
  ul({ onclick: save }, () => { li(() => { button("Delegated"); }); });
  form({ onsubmit: (e) => { e.preventDefault(); } }, () => { button("Submits"); button("Idle", { type: "button" }); }); // W112
  button("Opens", { popoverTarget: "menu" });
  div((el) => { button("Known later"); el.addEventListener("click", save); });
  Show(on, () => { dialog({ ariaLabel: "x" }, () => { button("Close"); }); }); // W112
}), document.body);
export function Library() { button("The page may listen around this one"); }
`,
  // Fia installed from JSR's npm layer: its types are declaration files (see INSTALLED below)
  "installed.ts": `
import { $, Mut, p, ok } from "fia-installed";
const count = $(Mut(0));
export const App = () => p(count.value); // W104
export const Fine = () => p(count);
export function unusedInstalled(): void {
  ok(1); // W109
}
`,
  // Pure non-UI module: W109 still runs even with no signals or elements
  "results.ts": `
import { ok, err, tryCatch, tryAsync, mount, Portal, div, type Result } from "fia";
const parse = (s: string): Result<number, string> => (s ? ok(Number(s)) : err("empty"));
const load = async (): Promise<Result<string, string>> => tryAsync(async () => "hi", String);
export async function bad(elOrSel: HTMLElement | string, flag: boolean): Promise<void> {
  parse("1"); // W109
  void parse("3"); // W109
  ok(42); // W109
  err("nope"); // W109
  await load(); // W109
  load(); // W109
  mount(() => div(), "#app"); // W109
  Portal(elOrSel, () => {}); // W109
  flag && parse("2"); // W109
}
export async function good(el: HTMLElement): Promise<Result<number, string>> {
  const parsed = parse("1");
  if (!parsed.ok) return parsed;
  let stored: Result<number, string>;
  stored = parse("2");
  if (!stored.ok) return stored;
  mount(() => div(), el);
  Portal(el, () => {});
  const loaded = await load();
  if (!loaded.ok) console.error(loaded.error);
  const safe = tryCatch(() => 1);
  if (!safe.ok) return err("fail");
  return ok(safe.value);
}
`,
  // Strict error-first rules (W110/W111): reported by default, opt out with strictErrors: false
  "strict-errors.ts": `
import { err, tryCatch, type Result } from "fia";
export function usesExceptions(raw: string): Result<unknown, string> {
  try { // W111
    if (!raw) throw new Error("empty"); // W110
    return tryCatch(() => JSON.parse(raw), String);
  } catch (e) {
    return err(String(e));
  }
}
type Shape = { kind: "dot" } | { kind: "line"; length: number };
export function assertNever(value: never): never { throw new Error(\`unhandled \${String(value)}\`); }
export function assertNone(_value: never): never { throw new Error("unhandled"); }
export function size(shape: Shape): number {
  switch (shape.kind) {
    case "dot": return 0;
    case "line": return shape.length;
    default: throw new Error(\`unhandled \${JSON.stringify(shape)}\`);
  }
}
export function named(shape: Shape): string {
  if (shape.kind === "dot") return "dot";
  if (shape.kind === "line") return "line";
  const missing: never = shape;
  void missing;
  throw new Error("a new shape has no name");
}
export function half(shape: Shape): number {
  switch (shape.kind) {
    case "line": return shape.length / 2;
    default: throw new Error(\`unhandled \${shape.kind}\`); // W110
  }
}
export function locked(work: () => void, unlock: () => void): void {
  try { work(); } finally { unlock(); }
}
export function both(work: () => void, unlock: () => void): void {
  try { work(); } catch { unlock(); } finally { unlock(); } // W111
}
`,
  "filler.ts": `
import { a, button, h1, iframe, img, input, label, nav, p, span } from "fia";
declare function save(): void;
export function Leftovers() {
  h1("Say what the page is about"); // W249
  img("/a.png", "Say what the image shows"); // W249
  button({ ariaLabel: "Say what it does", onclick: save }, () => span("x", { ariaHidden: true })); // W249
  label("Say what to enter", () => { input({ type: "email" }); }); // W249
  iframe({ src: "/map", title: "Say what it holds" }); // W249
  nav({ ariaLabel: "Tell it apart" }, () => { a("/", "Home"); }); // W249
  button("Go", { onclick: () => { /* what it does */ } }); // W249
  Icon("Say what it does"); // W249
  Icon("Close");
  // The same words where people write them, and names that start like them
  p("Say what it does, then do it");
  button("Say what it does best", save);
  // @fia-allow W203: why this is accessible anyway // W122
  button({ onclick: save }, () => {}); // W203
}
function Icon(name: string) { button({ ariaLabel: name, onclick: save }, () => span("x", { ariaHidden: true })); }
`,
  "filler-page.ts": `
import { body, h1, head, html, main, title } from "fia";
html({ lang: "en" }, () => {
  head(() => { title("Say what the page is about"); }); // W249
  body(() => { main(() => { h1("Hello"); }); });
});
`,
  "fixable.ts": `
import { button, div, iframe, input, li, p, span, tryAsync, ul } from "fia";
declare function save(): void;
declare function load(): Promise<string>;
export function half(n: number) {
  if (n % 2 === 1) throw new Error("odd"); // W110
  return n / 2;
}
export function read(raw: string): void {
  try { // W111
    console.log(JSON.parse(raw));
  } catch (error) {
    console.warn(error);
  }
}
export async function fetchIt(): Promise<void> {
  try { // W111
    console.log(await load());
  } catch {
  }
  await tryAsync(load); // W109
}
const onHide = (): void => save();
export function Named() {
  document.addEventListener("visibilitychange", onHide); // W121
  p("Named");
}
export function Inline() {
  window.addEventListener("resize", () => { save(); }); // W121
  p("Inline");
}
export function Silent() {
  div((el) => {
    el.addEventListener("click", (e) => e.stopPropagation()); // W116
    button("Save", save);
  });
}
export function Lone(): void {
  div(() => {
    li("A"); // W114
    li("B"); // W114
  });
  div(() => {
    iframe({ src: "/map" as string, title: "" }); // W206
    button({ onclick: save }, () => { span("Out"); button("In", save); }); // W114
  });
}
function Bare(name: string) { input({ name }); } // W205
export function Fields(): void {
  div(() => {
    Bare("a");
    Bare("b");
  });
  ul(() => { li("x"); });
}
`,
  // Cross-file call-graph propagation (W113, W114, W223, W210)
  "cross-head-app.ts": `
import { title } from "fia";
export default function App() {
  title("Forma — The spatial canvas for teams");
}
`,
  "cross-head-anon.ts": `
import { title } from "fia";
export default () => {
  title("Anonymous");
};
`,
  "cross-head-id.ts": `
import { title } from "fia";
const IdApp = () => {
  title("Identifier default");
};
export default IdApp;
`,
  "cross-head-seo.ts": `
import { meta } from "fia";
export const crossSeo = () => {
  meta({ name: "description", content: "ok" });
};
`,
  "cross-head-mid.ts": `
import { crossSeo } from "./cross-head-seo";
export function crossPageMeta() {
  crossSeo();
}
`,
  "cross-barrel.ts": `
export { crossSeo } from "./cross-head-seo";
`,
  "cross-cycle-a.ts": `
import { crossCycleB } from "./cross-cycle-b";
export function crossCycleA(depth: number): void {
  if (depth > 0) crossCycleB(depth - 1);
}
`,
  "cross-cycle-b.ts": `
import { title } from "fia";
import { crossCycleA } from "./cross-cycle-a";
export function crossCycleB(depth: number): void {
  title("Cycle");
  if (depth > 0) crossCycleA(depth - 1);
}
`,
  "cross-nest-item.ts": `
import { li } from "fia";
export const CrossItem = () => li("x");
`,
  "cross-nest-btn.ts": `
import { button } from "fia";
export const CrossBtn = () => button("Go", () => {});
`,
  "cross-heading-sub.ts": `
import { h3 } from "fia";
export const CrossSub = () => h3("Sub");
`,
  "cross-h1-a.ts": `
import { h1 } from "fia";
export const CrossH1A = () => h1("Alpha");
`,
  "cross-h1-b.ts": `
import { h1 } from "fia";
export const CrossH1B = () => h1("Beta");
`,
  "cross-h2.ts": `
import { h2 } from "fia";
export const CrossH2 = () => h2("Sub first");
`,
  "heading-flow.ts": `
import { $, Mut, Each, Match, Show, body, dialog, div, h1, h2, main, mount, section } from "fia";
import { CrossH1A } from "./cross-h1-a";
import { CrossH1B } from "./cross-h1-b";
import { CrossH2 } from "./cross-h2";
import { CrossSub } from "./cross-heading-sub";

const cond = $(Mut(true));
const view = $(Mut<"home" | "about">("home"));
const items = $(Mut(["a", "b"]));

// Nested h2 before h1 inside mount() -> main() -> div()
mount(() => {
  return main(() => {
    h2("hi"); // W210
    return div(() => {
      h1("hello world");
    });
  });
}, document.body);

// Nested duplicate h1
export function NestedDupH1() {
  main(() => {
    h1("First");
    section(() => {
      h1("Second"); // W235
    });
  });
}

// Cross-file duplicate h1, nested cross-file order, and skipped level
export function CrossFileFlow() {
  body(() => { // W231
    CrossH1A();
    section(() => {
      CrossH1B(); // W235
      CrossSub(); // W210
    });
  });
}

export function CrossFileH2BeforeH1() {
  main(() => {
    CrossH2(); // W210
    div(() => {
      CrossH1A();
    });
  });
}

// Mutually exclusive branches are valid (no false positives)
export function ExclusiveShow() {
  Show(() => cond.value, { then: () => h1("On"), else: () => h1("Off") });
}
export function ExclusiveMatch() {
  Match(view, {
    home: () => h1("Home"),
    about: () => h1("About"),
  });
}
export function ExclusiveIfElse(flag: boolean) {
  if (flag) {
    h1("Yes");
  } else {
    h1("No");
  }
}
export function OptionalShowBeforeH1() {
  Show(() => cond.value, () => h1("Maybe"));
  h1("Main");
}
export function DialogH1() {
  h1("Main");
  dialog({ ariaLabel: "Settings" }, () => {
    h1("Modal heading");
  });
}
export function EachH2() {
  Each(items, (it) => h2(it));
}

// Guaranteed h1 after all branches of Show(c, { then, else })
export function AfterExhaustiveShow() {
  Show(() => cond.value, { then: () => h1("A"), else: () => h1("B") });
  h1("C"); // W235
}

// Guaranteed h1 followed by optional Show containing another h1
export function OptionalAfterH1() {
  h1("Main");
  Show(() => cond.value, () => {
    h1("Dup"); // W235
  });
}

// Static ARIA heading (role="heading" ariaLevel: 1 / "aria-level": 1)
export function AriaDupH1() {
  h1("Main");
  div({ role: "heading", ariaLevel: 1, textContent: "Aria dup" }); // W235
}

// Internal duplicate reports once inside the helper, not again at the caller
function InternalDup() {
  h1("One");
  h1("Two"); // W235
}
export function CallsInternalDup() {
  body(() => { // W231
    InternalDup();
  });
}
`,
  "cross-clean-util.ts": `
export function crossAdd(a: number, b: number): number {
  return a + b;
}
`,
  "cross-no-fia-main.ts": `
import App from "./cross-head-app";
App(); // W113
`,
  "cross-main.ts": `
import { a, body, div, h1, head, html, link, meta } from "fia";
import App from "./cross-head-app";
import AnonApp from "./cross-head-anon";
import IdApp from "./cross-head-id";
import { crossPageMeta } from "./cross-head-mid";
import { crossSeo as barreledSeo } from "./cross-barrel";
import * as SeoNs from "./cross-head-seo";
import { crossCycleA } from "./cross-cycle-a";
import { CrossItem } from "./cross-nest-item";
import { CrossBtn } from "./cross-nest-btn";
import { CrossSub } from "./cross-heading-sub";
import { crossAdd } from "./cross-clean-util";

export function crossValid() {
  html({ lang: "en" }, () => {
    head(() => { // W209
      link({ rel: "icon", href: "/favicon.ico" });
      meta({ name: "description", content: String(crossAdd(1, 2)) });
      barreledSeo();
      SeoNs.crossSeo();
    });
    body(() => { // W231
      div(() => {
        h1("Ok");
      });
    });
  });
}

export function crossBad() {
  html({ lang: "en" }, () => {
    head(() => { // W209
      meta({ name: "description", content: "ok" });
    });
    body(() => { // W231
      App(); // W113
      AnonApp(); // W113
      IdApp(); // W113
      crossPageMeta(); // W113
      barreledSeo(); // W113
      SeoNs.crossSeo(); // W113
      crossCycleA(1); // W113
      div(() => {
        CrossItem(); // W114
      });
      a({ href: "/" }, () => {
        CrossBtn(); // W223
      });
      div(() => {
        h1("Title");
        CrossSub(); // W210
      });
    });
  });
}

export function crossMixed() {
  barreledSeo(); // W113
  div("body");
}
`,
};

/**
 * A stand-in for Fia as JSR's npm layer installs it: declaration files under
 * `_dist/src/core/`, the layout of `npm:@jsr/fia__core`. check() must find Fia's
 * functions and types there as it does in the TypeScript source.
 */
const INSTALLED: Record<string, string> = {
  "_dist/src/core/reactivity/reactivity.d.ts": `
export interface WritableSignal<T> { value: T; (): T; (next: T): void }
export interface Mutable<T> { readonly mutable: T }
export declare function Mut<T>(value: T): Mutable<T>;
export declare function $<T>(value: Mutable<T>): WritableSignal<T>;
`,
  "_dist/src/core/result/result.d.ts": `
export interface Ok<T> { readonly ok: true; readonly status: "ok"; readonly value: T }
export interface Err<E> { readonly ok: false; readonly status: "err"; readonly error: E }
export type Result<T, E> = Ok<T> | Err<E>;
export declare function ok<T>(value: T): Ok<T>;
`,
  "_dist/src/core/elements/ElementFactory.d.ts": `
export interface TextElementFactory<K extends string> { (content: unknown): HTMLElement; readonly tag?: K }
`,
  "_dist/src/core/elements/elements.d.ts": `
import type { TextElementFactory } from "./ElementFactory.d.ts";
export declare const p: TextElementFactory<"p">;
`,
  "_dist/src/core/mod.d.ts": `
export { $, Mut } from "./reactivity/reactivity.d.ts";
export { ok, type Ok, type Err, type Result } from "./result/result.d.ts";
export { p } from "./elements/elements.d.ts";
`,
};

let dir = "";
let api: API | undefined;
let problems: CheckProblem[] = [];

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "fia-check-"));
  const fia = resolve(import.meta.dir, "../mod.ts");
  writeFileSync(
    join(dir, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        strict: true, target: "ES2024", module: "ESNext", moduleResolution: "bundler",
        lib: ["ES2024", "DOM"], types: [], noEmit: true, skipLibCheck: true, allowImportingTsExtensions: true,
        paths: { fia: [fia], "fia-installed": ["./installed/_dist/src/core/mod.d.ts"] },
      },
      include: ["*.ts"],
    }),
  );
  for (const [name, source] of Object.entries(FIXTURES)) writeFileSync(join(dir, name), source);
  for (const [name, source] of Object.entries(INSTALLED)) {
    mkdirSync(dirname(join(dir, "installed", name)), { recursive: true });
    writeFileSync(join(dir, "installed", name), source);
  }
  // A second project in the same API: check() must read the one it's given
  writeFileSync(join(dir, "clean.tsconfig.json"), JSON.stringify({ extends: "./tsconfig.json", include: ["clean/*.ts"] }));
  mkdirSync(join(dir, "clean"));
  writeFileSync(join(dir, "clean/app.ts"), `import { $, Mut, p } from "fia";\nconst count = $(Mut(0));\nexport const App = () => p(count);\n`);
  api = new API({ cwd: dir });
  // The real API satisfies check()'s structural interfaces: this line is the type test
  const options: CheckOptions = { api, SyntaxKind, project: "tsconfig.json" };
  problems = await check(options);
}, 30_000);

afterAll(async () => {
  await api?.close();
  rmSync(dir, { recursive: true, force: true });
});

/** Every `// W1xx` marker (or `// W1xx W2xx`) in the fixtures, as "file:line code". */
function expected(code: string): string[] {
  const marks: string[] = [];
  for (const [name, source] of Object.entries(FIXTURES)) {
    source.split("\n").forEach((line, i) => {
      if (/\/\/ ((?:[WP]\d{3} ?)+)$/.exec(line)?.[1]?.split(" ").includes(code) === true) marks.push(`${name}:${i + 1} ${code}`);
    });
  }
  return marks.sort();
}
function found(code: string): string[] {
  return problems.filter((p) => p.code === code).map((p) => `${p.file.slice(dir.length + 1)}:${p.line} ${p.code}`).sort();
}

describe("fia-analyzer reports what the runtime would warn about, at compile time", () => {
  test("W101: an effect that nothing owns, created directly or through what is called", () => {
    expect(found("W101")).toEqual(expected("W101"));
  });
  test("W101 says why nothing owns the effect, and where it is created", () => {
    const of = (file: string, source: string): CheckProblem => {
      const line = FIXTURES[file]!.split("\n").findIndex((l) => l.includes(source)) + 1;
      return problems.find((p) => p.code === "W101" && basename(p.file) === file && p.line === line)!;
    };
    const says = (file: string, source: string): string => of(file, source).message.replace(/^\[Fia W101\] | See https:.*$/g, "");
    const related = (file: string, source: string): string[] => (of(file, source).related ?? []).map((r) => `${basename(r.file)} ${r.message}`);
    expect(says("owner.ts", "batch(() => { $e(log)")).toBe("$e() runs at the top level of the module, outside any owner, so nothing disposes it for you. Create it inside a component (under mount() or render()), or in root() and keep the dispose function.");
    expect(says("owner.ts", "const theme")).toStartWith("createTheme() creates an effect at the top level of the module, outside any owner, so nothing disposes the effect for you. Call it inside a component");
    expect(of("owner.ts", "const theme").fixes!.map((f) => f.edits.map((e) => e.text))).toEqual([["root(() => ", ")"]]);
    expect(related("owner.ts", "follow(); // W101")).toEqual(["owner-lib.ts the effect is created here"]);
    expect(says("owner-later.ts", "const double")).toStartWith("start() creates an effect in a computed, which owns nothing,");
    expect(says("owner-later.ts", "const is =")).toStartWith("$e() runs in the function given to selector(), which owns nothing,");
    expect(says("owner-later.ts", "setTimeout(start, 10)")).toStartWith("start creates an effect in a setTimeout() callback, outside any owner,");
    expect(says("owner-later.ts", "then(() => { $e(log); }); // W101")).toStartWith("$e() runs in a .then() callback,");
    expect(says("owner-later.ts", "button(\"Track\"")).toBe("$e() runs in an event handler, outside any owner, so nothing disposes it for you. Create the effect while the component renders, reading a signal that the handler writes, or create it in root() and keep the dispose function.");
    expect(says("owner-lib.ts", "follow(); // W101")).toStartWith("follow() creates an effect after an await, when there is no owner any more,");
    expect(related("owner-lib.ts", "follow(); // W101")).toEqual(["owner-lib.ts the effect is created here", "owner-lib.ts what follows this has no owner"]);
    expect(related("owner-later.ts", "Press({ press: () => { start()")).toEqual(["owner-later.ts the effect is created here", "owner-later.ts this is what runs it"]);
    // root() here would only hide it: one more effect for each click
    expect(of("owner-later.ts", "button(\"Track\"").fixes ?? []).toEqual([]);
  });
  test("W102: a computed that writes a signal or a store, itself or through what it calls", () => {
    expect(found("W102")).toEqual(expected("W102"));
  });
  test("W102 names the write and the call that makes it, and what to do instead", () => {
    const of = (source: string): CheckProblem => {
      const line = FIXTURES["pure.ts"]!.split("\n").findIndex((l) => l.includes(source)) + 1;
      return problems.find((p) => p.code === "W102" && p.file.endsWith("/pure.ts") && p.line === line)!;
    };
    const says = (source: string): string => of(source).message.replace(/^\[Fia W102\] | See https:.*$/g, "");
    const related = (source: string): string[] => (of(source).related ?? []).map((r) => `${basename(r.file)} ${r.message}`);
    expect(says("const inStore")).toBe("This computed writes store.name. Computeds must be pure: derive store.name with its own $(() => ...), or write it from an effect or an event handler.");
    expect(says("const helped")).toStartWith("This computed calls save(), which writes seen.");
    expect(related("const helped")).toEqual(["pure.ts seen is written here"]);
    expect(related("const logged")).toEqual(["pure-lib.ts lines is written here"]);
    expect(says("const passedOn")).toStartWith("This computed calls save(), which writes seen.");
    expect(says("const passedName")).toStartWith("derived() runs a computed that writes seen.");
    expect(says("const metered")).toStartWith("meter() runs a computed that writes user.name.");
    expect(related("const metered")).toEqual(["pure-lib.ts user.name is written here", "pure-lib.ts this computed runs it"]);
    expect(says("Show(() => { save();")).toStartWith("This function given to Show() calls save(), which writes seen. It must be pure, like a computed:");
    // sort() is there for its result: a copy has it too
    expect(says("const sorted")).toBe("This computed writes store.rows. Computeds must be pure: use toSorted(), which gives a new list and leaves store.rows as it is.");
    expect(of("const sorted").fixes!.map((f) => [f.title, f.applicability, ...f.edits.map((e) => e.text)])).toEqual([["Use toSorted()", "safe", "toSorted"]]);
    expect(of("const helped").fixes!.map((f) => f.title)).toEqual(["Take the call out"]);
    // Nothing to take out: the write is part of an expression
    expect(of("const passedName").fixes ?? []).toEqual([]);
  });
  test("W103: an element or control flow at the top level of a module, or an element made after rendering", () => {
    expect(found("W103")).toEqual(expected("W103"));
  });
  test("W103 names the way to an element a timer creates, and points to both", () => {
    const line = 1 + FIXTURES["deferred.ts"]!.split("\n").findIndex((l) => l.includes("renderh2(); // W103"));
    const problem = problems.find((p) => p.code === "W103" && p.file.endsWith("/deferred.ts") && p.line === line)!;
    expect(problem.message).toStartWith("[Fia W103] renderh2() → h2() is created in a setTimeout() callback, which runs after rendering has ended");
    const says = (source: string): string => {
      const at = 1 + FIXTURES["loose.ts"]!.split("\n").findIndex((l) => l.includes(source));
      return problems.find((p) => p.code === "W103" && basename(p.file) === "loose.ts" && p.line === at)!.message.replace(/^\[Fia W103\] | See https:.*$/g, "");
    };
    expect(says('card("top")')).toBe("card() → div() is created at the top level of the module, so it has no parent and is appended to document.body. Create it inside a component passed to mount(), or inside a parent element's children callback.");
    expect(says('button("a"')).toBe("p() is created in an event handler, which runs after rendering has ended, so it has no parent and is appended to document.body. Write a signal in the handler instead, and render this from it with Show() or Each(), inside the element it belongs to.");
    expect(says('button("d"')).toStartWith("Note() → p() is created in an event handler,");
    expect(says('button("f"')).toStartWith("Show() is created in an event handler,");
    expect(says('onMount(() => { p("x"); });')).toStartWith("p() is created in an onMount() callback,");
    expect(says("p(text); // W103")).toStartWith("p() is created after an await, when rendering has ended,");
    expect(problem.related?.map((r) => `${r.line}: ${r.message}`)).toEqual([
      "7: <h2> is rendered here",
      `${line - 1}: this runs its callback after rendering has ended`,
    ]);
    expect(problems.find((p) => p.message.includes("p() is created in a .then() callback"))).toBeDefined();
  });
  test("W104: what is read once while rendering and shown, or decides what is", () => {
    expect(found("W104")).toEqual(expected("W104"));
  });
  test("W104 says what is read and what it does to the page, and fixes what one change can", () => {
    const of = (source: string): CheckProblem => {
      const line = FIXTURES["stale.ts"]!.split("\n").findIndex((l) => l.includes(source)) + 1;
      return problems.find((p) => p.file.endsWith("/stale.ts") && p.line === line)!;
    };
    const says = (source: string): string => of(source).message.replace(/^\[Fia W104\] | See https:.*$/g, "");
    expect(says("const { user: { name: inner } } = store;")).toStartWith("store.user is read once while rendering, so p() shows its first value and never updates. Derive the value:");
    expect(says("const [first] = store.rows;")).toStartWith("store.rows[0] is read once while rendering");
    expect(says('if (open.value) p("open");')).toBe("open.value is read once while rendering, so whether p() is there is decided once and never updates. Decide it with Show(() => ..., ...) or Match(), which read open.value again when it changes.");
    expect(says("store.rows.forEach(")).toBe("store.rows is read once while rendering, so the list that renders li() never updates. Render it with Each(() => ..., ...), which reads store.rows again when it changes.");
    expect(says("Line(store.name);")).toContain("so Line() → p() shows its first value");
    // Both reads of a helper, at the one call to change
    expect(of("p(status());").related!.map((r) => r.message)).toContain("open.value is read here");
    expect(of("p(label());").fixes!.map((f) => f.edits.at(-1)!.text)).toEqual(["$(() => label())"]);
    expect(of("p(store.name);").fixes!.map((f) => f.edits.at(-1)!.text)).toEqual(["$(() => store.name)"]);
    // Wrapping what shows it wouldn't make a value read earlier follow
    expect(of("const now = count.value;").fixes ?? []).toEqual([]);
  });
  test("W106: an effect that writes a signal it reads", () => {
    expect(found("W106")).toEqual(expected("W106"));
  });
  test("W106 says what is written, the call that does it, and how to read it without following it", () => {
    const of = (source: string): CheckProblem => {
      const line = FIXTURES["rerun.ts"]!.split("\n").findIndex((l) => l.includes(source)) + 1;
      return problems.find((p) => p.code === "W106" && p.file.endsWith("/rerun.ts") && p.line === line)!;
    };
    const says = (source: string): string => of(source).message.replace(/^\[Fia W106\] | See https:.*$/g, "");
    const related = (source: string): string[] => (of(source).related ?? []).map((r) => `${basename(r.file)} ${r.message}`);
    const fixes = (source: string): string[][] => (of(source).fixes ?? []).map((f) => f.edits.map((e) => e.text));
    expect(says("batch(() => { count.value = count.value + 1")).toBe("This effect writes count after reading it in the same run, so it re-runs itself. Derive the value with $(() => ...) instead, or read it with count.peek() if the effect shouldn't depend on it.");
    expect(says("console.log(count.value); twice();")).toStartWith("This effect reads count and then calls twice(), which writes it in the same run, so it re-runs itself.");
    expect(related("console.log(count.value); twice();")).toEqual(["rerun.ts count is read here", "rerun.ts count is written here"]);
    expect(fixes("console.log(count.value); twice();")).toEqual([["count.peek()"]]);
    expect(says("$e(() => { bump(); });")).toStartWith("This effect calls bump(), which reads count and then writes it, so it re-runs itself.");
    // The read isn't in the effect: there is nothing to change here
    expect(fixes("$e(() => { bump(); });")).toEqual([]);
    expect(says("$e(sync);")).toStartWith("This effect runs sync, which reads shared and then writes it, so it re-runs itself.");
    expect(related("$e(sync);")).toEqual(["rerun-lib.ts shared is read here", "rerun-lib.ts shared is written here"]);
    // What a store holds has no peek()
    expect(says("store.hits = store.hits + 1")).toEndWith("or read it with untrack(() => store.hits) if the effect shouldn't depend on it.");
    expect(fixes("store.hits++;")).toEqual([["store.hits = untrack(() => store.hits) + 1"]]);
    expect(says("store.rows.push({ id: 1")).toStartWith("This effect changes store.rows with push() after reading it in the same run");
    expect(says("const { name } = store; store.name")).toContain("This effect writes store.name after reading it");
    expect(fixes("const { name } = store; store.name")).toEqual([]);
  });
  test("W109: a discarded Result or Promise<Result>", () => {
    expect(found("W109")).toEqual(expected("W109"));
  });
  test("W110: throw statement is reported by default and suppressed when strictErrors is false", async () => {
    expect(found("W110")).toEqual(expected("W110"));
    const relaxed = await check({ api: api!, SyntaxKind, project: "tsconfig.json", strictErrors: false });
    expect(relaxed.filter((p) => p.code === "W110")).toEqual([]);
  }, 30_000);
  test("W111: try/catch statement is reported by default and suppressed when strictErrors is false", async () => {
    expect(found("W111")).toEqual(expected("W111"));
    const relaxed = await check({ api: api!, SyntaxKind, project: "tsconfig.json", strictErrors: false });
    expect(relaxed.filter((p) => p.code === "W111")).toEqual([]);
  }, 30_000);
  test("W113: head-only elements called outside head(), directly or through helpers", () => {
    expect(found("W113")).toEqual(expected("W113"));
    const helper = problems.find((p) => p.code === "W113" && p.message.includes("pageMeta() → seo() → title()"));
    expect(helper).toBeDefined();
    expect(problems.some((p) => p.code === "W113" && p.file.endsWith("/cross-main.ts") && p.message.includes("App() → title()"))).toBe(true);
    expect(problems.some((p) => p.code === "W113" && p.file.endsWith("/cross-main.ts") && p.message.includes("AnonApp() → title()"))).toBe(true);
    expect(problems.some((p) => p.code === "W113" && p.file.endsWith("/cross-main.ts") && p.message.includes("IdApp() → title()"))).toBe(true);
    expect(problems.some((p) => p.code === "W113" && p.file.endsWith("/cross-main.ts") && p.message.includes("crossPageMeta() → crossSeo() → meta()"))).toBe(true);
    expect(problems.some((p) => p.code === "W113" && p.file.endsWith("/cross-main.ts") && p.message.includes("crossCycleA() → crossCycleB() → title()"))).toBe(true);
    expect(problems.some((p) => p.code === "W113" && p.file.endsWith("/cross-no-fia-main.ts") && p.message.includes("App() → title()"))).toBe(true);
  });
  test("W114: invalid DOM/SVG parent-child, namespace, and ordering nesting", () => {
    expect(found("W114")).toEqual(expected("W114"));
    expect(problems.some((p) => p.code === "W114" && p.file.endsWith("/cross-main.ts") && p.message.includes("CrossItem() → li()"))).toBe(true);
  });
  test("W223: interactive controls nested inside <a> or <button>", () => {
    expect(found("W223")).toEqual(expected("W223"));
    const hit = problems.find((p) => p.code === "W223" && p.message.includes("DeleteBtn() → button()"));
    expect(hit).toBeDefined();
    expect(problems.some((p) => p.code === "W223" && p.file.endsWith("/cross-main.ts") && p.message.includes("CrossBtn() → button()"))).toBe(true);
  });
  test("W210: same-block heading order (h2 before h1, skipped levels)", () => {
    expect(found("W210")).toEqual(expected("W210"));
    expect(problems.some((p) => p.code === "W210" && p.file.endsWith("/cross-main.ts") && p.message.includes("CrossSub() → h3()"))).toBe(true);
    expect(problems.some((p) => p.code === "W210" && p.file.endsWith("/heading-flow.ts") && p.message.includes("CrossH2() → h2()"))).toBe(true);
  });
  test("W235: more than one guaranteed level-1 heading (<h1>)", () => {
    expect(found("W235")).toEqual(expected("W235"));
    expect(problems.some((p) => p.code === "W235" && p.file.endsWith("/heading-flow.ts") && p.message.includes("CrossH1B() → h1()"))).toBe(true);
  });
  test("P301: delete of a property the type declares", () => {
    expect(found("P301")).toEqual(expected("P301"));
  });
  test("P302: a signal or store property read on every iteration of a loop in an effect or computed", () => {
    expect(found("P302")).toEqual(expected("P302"));
  });
  // The ones that don't are marked, and reported here too: an app may pass untyped props
  test("the fixtures type-check: each of these mistakes compiles", async () => {
    const snapshot = await api!.updateSnapshot({ openProject: "tsconfig.json" });
    const program = snapshot.getProjects()[0]!.program;
    const messages: string[] = [];
    for (const [name, source] of Object.entries(FIXTURES)) {
      for (const d of await program.getSemanticDiagnostics(join(dir, name))) messages.push(`${name}: ${source.slice(source.lastIndexOf("\n", d.pos) + 1, source.indexOf("\n", d.pos)).trim()} → ${d.text}`);
    }
    expect(messages).toEqual([]);
  }, 30_000);
  test("W112: a button on a page that nothing listens to", () => expect(found("W112")).toEqual(expected("W112")));
  test("W115: a handler whose event can't get to it", () => expect(found("W115")).toEqual(expected("W115")));
  test("W116: a native stopPropagation() that silences Fia's handlers", () => expect(found("W116")).toEqual(expected("W116")));
  test("W117: a handler waiting for events from a Portal", () => expect(found("W117")).toEqual(expected("W117")));
  test("W118: closest() or matches() with a selector nothing matches", () => expect(found("W118")).toEqual(expected("W118")));
  test("W119: two click handlers on one button", () => expect(found("W119")).toEqual(expected("W119")));
  test("W120: a button that also submits its form", () => expect(found("W120")).toEqual(expected("W120")));
  test("W121: a document or window listener that outlives its component", () => expect(found("W121")).toEqual(expected("W121")));
  test("W125: the DOM's own lookups", () => expect(found("W125")).toEqual(expected("W125")));
  test("W122: an @fia-allow without a reason, or with nothing to allow", () => expect(found("W122")).toEqual(expected("W122")));
  test("W201: an image or drawing with no text alternative", () => expect(found("W201")).toEqual(expected("W201")));
  test("W202: alt text that is a file name or a placeholder", () => expect(found("W202")).toEqual(expected("W202")));
  test("W203: a button that may have no name", () => expect(found("W203")).toEqual(expected("W203")));
  test("W204: a link that may have no name", () => expect(found("W204")).toEqual(expected("W204")));
  test("W205: a field that may have no label", () => expect(found("W205")).toEqual(expected("W205")));
  test("W206: a frame with no title", () => expect(found("W206")).toEqual(expected("W206")));
  test("W211: a heading that may be empty", () => expect(found("W211")).toEqual(expected("W211")));
  test("W232: a dialog or widget that may have no name", () => expect(found("W232")).toEqual(expected("W232")));
  test("W233: a name without the text people see", () => expect(found("W233")).toEqual(expected("W233")));
  test("W207: a page whose language isn't one", () => expect(found("W207")).toEqual(expected("W207")));
  test("W208: a passage whose language isn't one", () => expect(found("W208")).toEqual(expected("W208")));
  test("W209: a page with no title", () => expect(found("W209")).toEqual(expected("W209")));
  test("W213: a data table with no header cells", () => expect(found("W213")).toEqual(expected("W213")));
  test("W214: an id that is used twice", () => expect(found("W214")).toEqual(expected("W214")));
  test("W217: a reference to an id nothing has", () => expect(found("W217")).toEqual(expected("W217")));
  test("W218: a control that can take focus while hidden", () => expect(found("W218")).toEqual(expected("W218")));
  test("W222: a style that removes the focus outline", () => expect(found("W222")).toEqual(expected("W222")));
  test("W224: text too close to its background", () => expect(found("W224")).toEqual(expected("W224")));
  test("W225: a video with no captions", () => expect(found("W225")).toEqual(expected("W225")));
  test("W227: a viewport that stops zooming", () => expect(found("W227")).toEqual(expected("W227")));
  test("W228: a page that refreshes by itself", () => expect(found("W228")).toEqual(expected("W228")));
  test("W230: an autocomplete value browsers don't know", () => expect(found("W230")).toEqual(expected("W230")));
  test("W231: a page with no main landmark", () => expect(found("W231")).toEqual(expected("W231")));
  test("W234: a page with no h1", () => expect(found("W234")).toEqual(expected("W234")));
  test("W236: a role the element can't have", () => expect(found("W236")).toEqual(expected("W236")));
  test("W237: a name on an element that can't have one", () => expect(found("W237")).toEqual(expected("W237")));
  test("W238: an ARIA attribute the role doesn't support", () => expect(found("W238")).toEqual(expected("W238")));
  test("W239: a role outside the one it belongs to", () => expect(found("W239")).toEqual(expected("W239")));
  test("W240: a role without the parts it is made of", () => expect(found("W240")).toEqual(expected("W240")));
  test("W241: a label for nothing", () => expect(found("W241")).toEqual(expected("W241")));
  test("W242: a link that goes nowhere", () => expect(found("W242")).toEqual(expected("W242")));
  test("W243: two landmarks nobody can tell apart", () => expect(found("W243")).toEqual(expected("W243")));
  test("W219: a pointer does what no key does; delegation is fine", () => expect(found("W219")).toEqual(expected("W219")));
  test("W221: a widget role that can't take focus", () => expect(found("W221")).toEqual(expected("W221")));
  test("W244: something only hovering does", () => expect(found("W244")).toEqual(expected("W244")));
  test("W245: an action on the way down", () => expect(found("W245")).toEqual(expected("W245")));
  test("W246: a one-character shortcut for the page", () => expect(found("W246")).toEqual(expected("W246")));
  test("W247: something only dragging does", () => expect(found("W247")).toEqual(expected("W247")));
  test("W248: a widget without its keys", () => expect(found("W248")).toEqual(expected("W248")));
  test("W250: content outside every landmark of a page", () => expect(found("W250")).toEqual(expected("W250")));
  test("W249: the words of a quick fix, left in place", () => expect(found("W249")).toEqual(expected("W249")));
  test("nothing else is reported: correct code passes", () => {
    const codes = ["W101", "W102", "W103", "W104", "W106", "W109", "W110", "W111", "W112", "W113", "W114", "W115", "W116", "W117", "W118", "W119", "W120", "W121", "W122", "W125", "W201", "W202", "W203", "W204", "W205", "W206", "W210", "W211", "W223", "W232", "W233", "W235", "P301", "P302",
      "W207", "W208", "W209", "W213", "W214", "W217", "W218", "W222", "W224", "W225", "W227", "W228", "W230", "W231", "W234", "W236", "W237", "W238", "W239", "W240", "W241", "W242", "W243", "W219", "W221", "W244", "W245", "W246", "W247", "W248", "W249", "W250"];
    const known = new Set(codes.flatMap(expected));
    expect(problems.map((p) => `${p.file.slice(dir.length + 1)}:${p.line} ${p.code}: ${p.message}`).filter((p) => !known.has(p.slice(0, p.indexOf(": "))))).toEqual([]);
    expect(problems.length).toBe(codes.flatMap(expected).length);
  });
  test("W103: Bun's types declare the timers themselves, as in the starter template", async () => {
    mkdirSync(join(dir, "bun"));
    writeFileSync(join(dir, "bun.tsconfig.json"), JSON.stringify({ extends: "./tsconfig.json", compilerOptions: { types: ["bun"], typeRoots: [resolve(import.meta.dir, "../../../node_modules/@types")] }, include: ["bun/*.ts"] }));
    writeFileSync(join(dir, "bun/app.ts"), `import { div, p } from "fia";
export const App = () => div(() => {
  setTimeout(() => { p("late"); }, 10);
  setInterval(() => { p("late"); }, 10);
  queueMicrotask(() => { p("late"); });
  requestAnimationFrame(() => { p("late"); });
  void Promise.resolve().then(() => { p("late"); });
});
`);
    const found = await check({ api: api!, SyntaxKind, project: "bun.tsconfig.json" });
    expect(found.map((p) => `${p.line} ${p.code}`)).toEqual(["3 W103", "4 W103", "5 W103", "6 W103", "7 W103"]);
  }, 30_000);
  test("checkProject() says which files it checked and what it couldn't follow", async () => {
    const report = await checkProject({ api: api!, SyntaxKind, project: "clean.tsconfig.json" });
    expect(report).toEqual({ problems: [], files: [join(dir, "clean/app.ts")], unfollowed: [], lookups: [], packages: [] });
    expect(formatSummary(report, dir)).toBe("fia-analyzer: no problems in 1 file");

    const chain = (n: number): string => Array.from({ length: n }, (_, i) => `function C${i}(text: string): void { div(() => { ${i === n - 1 ? "button(text, () => {})" : `C${i + 1}(text)`}; }); }`).join("\n");
    mkdirSync(join(dir, "seen"));
    writeFileSync(join(dir, "seen.tsconfig.json"), JSON.stringify({ extends: "./tsconfig.json", include: ["seen/*.ts"] }));
    writeFileSync(join(dir, "seen/kit.d.ts"), "export declare function Icon(name: string): void;\nexport declare function total(): number;\n");
    writeFileSync(join(dir, "seen/package.ts"), `import { div, p } from "fia";\nimport { Icon, total } from "./kit";\nexport function App(content: () => void) {\n  div(() => { Icon("close"); p(String(total())); content(); });\n  void import("./deep");\n}\n`);
    writeFileSync(join(dir, "seen/deep.ts"), `import { button, div } from "fia";\n${chain(60)}\nexport function Deep() { C0(""); }\n`);
    writeFileSync(join(dir, "seen/deeper.ts"), `import { button, div } from "fia";\n${chain(90)}\nexport function Deeper() { C0(""); }\n`);
    const seen = await checkProject({ api: api!, SyntaxKind, project: "seen.tsconfig.json" });
    // Sixty components deep is followed; past the limit, the report says where it stopped
    expect(seen.problems.filter((p) => p.file.endsWith("/deep.ts")).map((p) => p.code)).toEqual(["W203"]);
    expect(seen.unfollowed.filter((u) => u.why === "unknown")).toEqual([{ file: join(dir, "seen/package.ts"), line: 4, column: 15, name: "Icon", why: "unknown" }]);
    expect(new Set(seen.unfollowed.filter((u) => u.why === "limit").map((u) => u.file))).toEqual(new Set([join(dir, "seen/deeper.ts")]));
    expect(formatSummary(seen, dir)).toContain("not seen: the content of 1 call the project's source doesn't show: Icon (first at seen/package.ts:4:15)");
    expect(formatSummary(seen, dir)).toContain("inside components that nest too deep or render too much: ");
  }, 30_000);
  test("a project with nothing to check is an error, not a pass", async () => {
    mkdirSync(join(dir, "solution"));
    writeFileSync(join(dir, "solution/tsconfig.json"), JSON.stringify({ files: [], references: [{ path: "../clean.tsconfig.json" }] }));
    await expect(check({ api: api!, SyntaxKind, project: "solution/tsconfig.json" })).rejects.toThrow("solution/tsconfig.json has no files to check, so nothing was checked");
    await expect(check({ api: api!, SyntaxKind, project: "clean.tsconfig.json", include: () => false })).rejects.toThrow("no files to check that `include` and `exclude` let through");
    const api71 = new API71({ cwd: dir });
    try {
      expect(await check({ api: api71, SyntaxKind: SyntaxKind71, project: "solution/tsconfig.json" }).then(() => "passed", String)).toContain("has no files to check");
    } finally {
      await api71.close();
    }
  }, 30_000);
  test("with several projects open in one API, check() reads the one it's given", async () => {
    expect(await check({ api: api!, SyntaxKind, project: "clean.tsconfig.json" })).toEqual([]);
    expect(await check({ api: api!, SyntaxKind, project: "tsconfig.json" })).toHaveLength(problems.length);
  }, 30_000);
  test("messages carry the code, the fix and the errors-page link; formatProblem prints file:line:column", () => {
    const first = problems.find((p) => p.code === "W104" && p.file.endsWith("/render-reads.ts"))!;
    expect(first.message).toStartWith("[Fia W104] count.value is read once while rendering");
    expect(first.message).toEndWith("See https://o-sofos.github.io/fia/#/errors#w104");
    expect(formatProblem(first, dir)).toStartWith(`render-reads.ts:${first.line}:${first.column} - error W104: [Fia W104]`);
  });
});

/** Problems in file, then position, order: check() follows the program's file order. */
const byPlace = (list: readonly CheckProblem[]): CheckProblem[] =>
  [...list].sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.column - b.column);

/** The fixture text a problem's range covers. */
function spanText(problem: CheckProblem): string {
  const lines = FIXTURES[problem.file.slice(dir.length + 1)]!.split("\n");
  if (problem.line === problem.endLine) return lines[problem.line - 1]!.slice(problem.column - 1, problem.endColumn - 1);
  const first = lines[problem.line - 1]!.slice(problem.column - 1);
  const middle = lines.slice(problem.line, problem.endLine - 1);
  const last = lines[problem.endLine - 1]!.slice(0, problem.endColumn - 1);
  return [first, ...middle, last].join("\n");
}

/** checkFile() on every fixture, through the project the snapshot says each file belongs to, as an editor does. */
async function checkEachFile(snapshot: TsSnapshot & { getDefaultProjectForFile(file: string): Promise<Parameters<typeof checkFile>[0]["project"] | undefined> }, K: CheckOptions["SyntaxKind"]): Promise<CheckProblem[]> {
  const all: CheckProblem[] = [];
  for (const name of Object.keys(FIXTURES)) {
    const file = join(dir, name);
    const project = await snapshot.getDefaultProjectForFile(file);
    if (project === undefined) throw new Error(`no project for ${name}`);
    all.push(...(await checkFile({ project, SyntaxKind: K, file })));
  }
  return all;
}

describe("fia-analyzer on TypeScript 7.1, and checkFile() for editors", () => {
  test("check() takes TypeScript 7.1's API and reports the same problems", async () => {
    const api71 = new API71({ cwd: dir });
    try {
      const options: CheckOptions = { api: api71, SyntaxKind: SyntaxKind71, project: "tsconfig.json" };
      expect(await check(options)).toEqual(problems);
    } finally {
      await api71.close();
    }
  }, 30_000);
  test("checkFile() reports, file by file, what check() reports for the project (7.0)", async () => {
    const snapshot = await api!.updateSnapshot({ openProject: "tsconfig.json" });
    try {
      expect(byPlace(await checkEachFile(snapshot, SyntaxKind))).toEqual(byPlace(problems));
    } finally {
      await snapshot.dispose();
    }
  }, 30_000);
  test("checkFile() reports, file by file, what check() reports for the project (7.1)", async () => {
    const api71 = new API71({ cwd: dir });
    try {
      const snapshot = await api71.createSnapshot({ openFiles: Object.keys(FIXTURES).map((name) => join(dir, name)) });
      expect(byPlace(await checkEachFile(snapshot, SyntaxKind71))).toEqual(byPlace(problems));
      await snapshot.dispose();
    } finally {
      await api71.close();
    }
  }, 30_000);
  test("checkFile() skips declaration files, node_modules and files the project doesn't have", async () => {
    const snapshot = await api!.updateSnapshot({ openProject: "tsconfig.json" });
    try {
      const project = snapshot.getProjects().find((p) => p.configFileName.endsWith("/tsconfig.json"))!;
      for (const file of [join(dir, "missing.ts"), join(dir, "node_modules/x/index.ts"), join(dir, "types.d.ts")]) {
        expect(await checkFile({ project, SyntaxKind, file })).toEqual([]);
      }
    } finally {
      await snapshot.dispose();
    }
  }, 30_000);
  test("each problem's range covers the code it is about, so an editor can underline it", () => {
    const spans = problems.map((p) => `${p.code} ${spanText(p)}`);
    expect(spans).toContain("W104 count.value");
    expect(spans).toContain("W104 count()");
    expect(spans).toContain("W106 count.value");
    expect(spans).toContain("P301 delete draft.note");
    expect(spans.find((s) => s.startsWith("W101 "))).toBe("W101 $e(() => console.log(count.value))");
    for (const p of problems) expect(p.endLine * 10_000 + p.endColumn).toBeGreaterThan(p.line * 10_000 + p.column);
  });
});

/** The codes with a fix: for at least one shape of the mistake, the source shows what to write. */
const FIRST_FIXES: readonly CheckProblem["code"][] = ["P301", "P302", "W101", "W102", "W103", "W104", "W106", "W109", "W110", "W111", "W112", "W113", "W114", "W115", "W116", "W117", "W118", "W119", "W120", "W121", "W122", "W201", "W202", "W203", "W204", "W205", "W206", "W207", "W208", "W209", "W210", "W211", "W213", "W214", "W217", "W218", "W219", "W221", "W222", "W223", "W224", "W225", "W227", "W228", "W230", "W231", "W232", "W233", "W234", "W235", "W236", "W237", "W238", "W239", "W240", "W241", "W242", "W243", "W245", "W246", "W248", "W250"];
const SECOND_FIXES: readonly CheckProblem["code"][] = ["W114", "W115", "W201", "W202", "W205", "W219", "W225", "W230", "W250"];

describe("the changes fia-analyzer offers", () => {
  /** Problems whose fixes don't touch the same code or declare the same name, so they can be applied at once. */
  function rounds(nth: number): CheckProblem[][] {
    const left = problems.filter((p) => p.fixes?.[nth] !== undefined);
    const found: CheckProblem[][] = [];
    while (left.length > 0) {
      const round: CheckProblem[] = [];
      const taken = new Map<string, { readonly edits: CheckEdit[]; readonly names: Set<string> }>();
      for (const p of [...left]) {
        const { edits } = p.fixes![nth]!;
        const file = taken.get(p.file) ?? { edits: [], names: new Set() };
        const at = (line: number, column: number): number => line * 1e5 + column;
        const names = edits.flatMap((e) => [...e.text.matchAll(/\b(?:const|function) ([\w$]+)|^(main|title|head)\(/g)].map((m) => m[1] ?? m[2]!));
        const clash = names.some((n) => file.names.has(n)) || edits.some((e) => file.edits.some((o) =>
          at(e.line, e.column) <= at(o.endLine, o.endColumn) && at(o.line, o.column) <= at(e.endLine, e.endColumn)
          && !(/^, [\w$]+$/.test(e.text) && /^, [\w$]+$/.test(o.text)))) // two imports of names
          // An element that is moved, wrapped or renamed is what another fix may be about
          || round.some((q) => q.file === p.file && Math.abs(q.line - p.line) < 2);
        if (clash) continue;
        file.edits.push(...edits);
        for (const n of names) file.names.add(n);
        taken.set(p.file, file);
        round.push(p);
        left.splice(left.indexOf(p), 1);
      }
      found.push(round);
    }
    return found;
  }
  let written = 0;
  /** An edit after its author replaced the words it leaves to them. */
  const own = (e: CheckEdit): CheckEdit => (e.placeholder !== undefined && isFiller(e.placeholder) ? { ...e, text: e.text.replace(e.placeholder, e.placeholder.startsWith("/*") ? "/* done */" : `Words ${++written}`) } : e);
  /** Problems' nth fix, applied to the fixtures: what is reported then, and what no longer compiles. */
  async function applied(round: readonly CheckProblem[], nth: number, name: string, write = own): Promise<{ readonly left: readonly CheckProblem[]; readonly errors: readonly string[] }> {
    const target = join(dir, `../${basename(dir)}-${name}`);
    cpSync(dir, target, { recursive: true });
    try {
      for (const [name, source] of Object.entries(FIXTURES)) {
        writeFileSync(join(target, name), applyEdits(source, round.filter((p) => p.file === join(dir, name)).flatMap((p) => p.fixes![nth]!.edits.map(write))));
      }
      const fresh = new API({ cwd: target });
      try {
        const left = await check({ api: fresh, SyntaxKind, project: "tsconfig.json" });
        const { program } = (await fresh.updateSnapshot({ openProject: "tsconfig.json" })).getProjects()[0]!;
        const errors: string[] = [];
        for (const name of Object.keys(FIXTURES)) for (const d of await program.getSemanticDiagnostics(join(target, name))) if (!d.text.startsWith("Unused '@ts-expect-error'")) errors.push(`${name}: ${d.text}`);
        return { left, errors };
      } finally {
        await fresh.close();
      }
    } finally {
      rmSync(target, { recursive: true, force: true });
    }
  }
  const count = (list: readonly CheckProblem[]): Map<string, number> => {
    const counts = new Map<string, number>();
    for (const p of list) { const key = `${basename(p.file)} ${p.code}`; counts.set(key, (counts.get(key) ?? 0) + 1); }
    return counts;
  };
  for (const [nth, title, codes] of [
    [0, "the first fix of each problem", FIRST_FIXES],
    [1, "the second", SECOND_FIXES],
  ] as const) {
    test(`${title} settles it, adds no other problem, and compiles`, async () => {
      const all = rounds(nth);
      const results: string[] = [];
      const run = async (round: readonly CheckProblem[], i: number): Promise<void> => {
        const { left, errors } = await applied(round, nth, `fixed-${nth}-${i}`);
        const about = (file: string): string => round.filter((p) => basename(p.file) === file).map((p) => `${p.line} ${p.code} ${p.fixes![nth]!.title}`).join("; ");
        for (const e of errors) results.push(`round ${i}: ${e} (after ${about(e.split(":")[0]!)})`);
        const before = count(problems.filter((p) => !round.includes(p)));
        for (const [key, n] of count(left)) if (n > (before.get(key) ?? 0)) results.push(`round ${i}: ${n - (before.get(key) ?? 0)} more ${key} (after ${about(key.split(" ")[0]!)})`);
      };
      // A few compilers at a time
      const queue = all.map((round, i) => [round, i] as const);
      await Promise.all(Array.from({ length: 4 }, async () => { for (let next = queue.shift(); next !== undefined; next = queue.shift()) await run(...next); }));
      expect(results).toEqual([]);
      expect([...new Set(all.flat().map((p) => p.code))].sort()).toEqual([...codes]);
    }, 110_000);
  }
  test("the words a fix leaves to its author are reported until they are replaced", async () => {
    const filled = (p: CheckProblem): boolean => p.fixes?.[0]?.edits.some((e) => e.placeholder !== undefined && isFiller(e.placeholder)) === true;
    const before = problems.filter((p) => p.code === "W249").length;
    const round = rounds(0)[0]!.filter(filled);
    expect(new Set(round.map((p) => p.code)).size).toBeGreaterThan(6);
    const { left } = await applied(round, 0, "filler", (e) => e);
    expect(left.filter((p) => p.code === "W249").length - before).toBe(round.length);
  }, 60_000);
  test("applyEdits() writes edits in any order, and leaves out one that overlaps another", () => {
    const edit = (line: number, column: number, endLine: number, endColumn: number, text: string) => ({ line, column, endLine, endColumn, text });
    expect(applyEdits("one\ntwo\nthree", [edit(3, 1, 3, 6, "3"), edit(1, 4, 1, 4, "!"), edit(2, 1, 3, 1, "")])).toBe("one!\n3");
    expect(applyEdits("abc", [edit(1, 1, 1, 3, "x"), edit(1, 2, 1, 4, "y")])).toBe("xc");
    expect(applyEdits("abc", [])).toBe("abc");
  });
  test("a problem names the other code it is about, and formatProblem prints it with the fixes", () => {
    const at = (code: string, file: string): CheckProblem => problems.find((p) => p.code === code && p.file.endsWith(`/${file}`))!;
    const line = (r: { readonly file: string; readonly line: number }): string => FIXTURES[r.file.slice(dir.length + 1)]!.split("\n")[r.line - 1]!;
    // The form around the button that also submits it
    const submits = problems.find((p) => p.code === "W120")!;
    expect(submits.related!.map((r) => r.message)).toEqual(["<form> is rendered here"]);
    expect(line(submits.related![0]!)).toContain("form(");
    expect(formatProblem(submits, dir).split("\n").slice(1)).toEqual([
      `  ${submits.file.slice(dir.length + 1)}:${submits.related![0]!.line}:${submits.related![0]!.column} - <form> is rendered here`,
      '  fix: Add type: "button"',
    ]);
    // Reported where a component is used: where the element is, in the other file
    const crossed = problems.find((p) => p.code === "W114" && p.file.endsWith("/cross-main.ts") && p.message.includes("CrossItem() → li()"))!;
    expect(crossed.related!.map((r) => r.message)).toContain("<li> is rendered here");
    expect(crossed.related!.some((r) => !r.file.endsWith("/cross-main.ts"))).toBe(true);
    expect(crossed.fixes!.map((f) => f.title)).toEqual(["Put it in ul()"]);
    expect(at("W104", "render-reads.ts").fixes!.map((f) => f.applicability)).toEqual(["safe"]);
  });
});

describe("a component summary", () => {
  test("gives every rule what the source gives it: each fixture has the same findings when it runs from one", async () => {
    const snapshot = await api!.updateSnapshot({ openProject: "tsconfig.json" });
    const project = snapshot.getProjects().find((p) => p.configFileName === join(dir, "tsconfig.json"))!;
    const core = resolve(import.meta.dir, "..");
    const facts = new TypeFacts(project, SyntaxKind, [`${core}/`]);
    const files = new Map<string, TreeFile>();
    const names = (await project.program.getSourceFileNames()).filter((f) => defaultInclude(f) && !FIA_FILE.test(f) && !f.startsWith(core));
    await Promise.all(names.map(async (name) => { files.set(name, (await readTreeFile((await project.program.getSourceFile(name))!, project, SyntaxKind, facts)).tree); }));
    // Every file as an entry point, exporting whatever it declares first
    const exports = new Map([...files].flatMap(([fileName, { decls }]) => { const [key] = decls.keys(); return key === undefined ? [] : [[fileName.slice(dir.length + 1), new Map<string, DeclRef>([["any", { fileName, key }]])] as const]; }));
    const text = writeSummary({ K: SyntaxKind, root: dir, versions: ["1.0.0"], files, exports });
    await snapshot.dispose();
    const said = (from: ReadonlyMap<string, TreeFile>): readonly string[] => {
      const rules = new TreeRules(new Interpreter(SyntaxKind, from));
      return [...from.values()].filter((f) => exports.has(f.file.fileName.slice(dir.length + 1))).flatMap((f) => rules.check(f).map((p) => {
        // The summary has no types and comments, so its text is another: the place is told by how it starts
        const starts = /^[\w$.]*/.exec(p.node.getText(f.file))![0];
        return `${f.file.fileName.slice(dir.length + 1)} ${p.code} at ${p.node.kind} ${starts}, ${p.related?.length ?? 0} related: ${p.message}`;
      }));
    };
    const source = said(files);
    for (const K of [SyntaxKind, SyntaxKind71]) {
      const read = readSummary(text, dir, K);
      if (!read.ok) throw new Error(read.error);
      const revived = new Map(read.value.files.map(({ packaged: _, ...f }) => [f.file.fileName, f]));
      expect(revived.size).toBeGreaterThan(40);
      if (K === SyntaxKind) expect(said(revived)).toEqual(source);
    }
    expect(source.length).toBeGreaterThan(200);
    // Nothing of where the author keeps the files, and no comments
    expect(text).not.toContain(dir);
    expect(text).not.toContain("// W1");
    expect(text.length).toBeLessThan(6 * [...files.values()].reduce((sum, f) => sum + f.source.length, 0));
  }, 60_000);
});
