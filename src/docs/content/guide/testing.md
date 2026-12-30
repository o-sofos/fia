# Testing

`@fia/core/testing` is the harness Fia tests itself with: render a component, fire events, check that nothing leaks, and run property tests. It works in any test runner with a DOM: Bun or Vitest with happy-dom or jsdom, or a browser runner.

## Setup

Install a DOM for your runner. With Bun and happy-dom:

```sh
bun add -d @happy-dom/global-registrator
```

Register the DOM in a preload, and reset Fia's state around every test:

```ts nocheck
// test/setup.ts (in bunfig.toml: [test] preload = ["./test/setup.ts"])
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { afterEach, beforeEach } from "bun:test";
import { assertRuntimeIdle, resetDom } from "@fia/core/testing";

GlobalRegistrator.register({ url: "http://localhost/" });
beforeEach(resetDom);
afterEach(assertRuntimeIdle);
```

`resetDom()` empties the document and drains Fia's element stack. `assertRuntimeIdle()` fails the test that left Fia's runtime dirty (an open batch, queued effects, an unbalanced element stack), instead of letting it break the next test. With Vitest, use `environment: "jsdom"` and the same two hooks in a setup file.

## Rendering

`render(ui)` renders into a fresh container under its own scope. Query the result, fire events, and `dispose()` at the end, which tears down every effect and binding the UI created:

```ts
import { $, Mut, button, div, span } from "fia";
import { fire, render } from "fia/testing";
declare function test(name: string, fn: () => void | Promise<void>): void; // @hide
declare function expect(value: unknown): { toBe(expected: unknown): void }; // @hide

function Counter() {
  const count = $(Mut(0));
  return div(() => {
    span({ class: "count", textContent: count });
    button("Add one", () => count.value++);
  });
}

test("counts clicks", () => {
  const view = render(() => Counter());
  fire.click(view.get("button"));
  fire.click(view.get("button"));
  expect(view.get(".count").textContent).toBe("2");
  view.dispose();
});
```

- `get(selector)` returns the first match or throws with the rendered HTML, so a test never asserts on `null` by accident. `query` returns `null` instead, and `all` returns every match.
- `text()` and `html()` read the container.
- `fire.click`, `fire.input(el, value)`, `fire.change`, `fire.keydown(el, key)`, `fire.submit` and the rest dispatch bubbling events, so they reach Fia's delegated listeners just like real input. `fire(el, type)` dispatches any other event.
- `onMount` callbacks run on the next animation frame: `await nextFrame()` before checking what they did.

## Requests

[`fetchJson` and `fetchOk`](type-safety.md#requests) call the global `fetch` with a `Request`. Replace it in a test, and answer each address with a `Response`, an error status included. Put the real one back afterwards. The page needs an address for `"/api/me"` to mean something: without the `url` in the [setup](#setup), happy-dom's is `about:blank`, and every such request is an `"invalid-request"`:

```ts
import { Match, div, fetchJson, p, resource } from "fia";
import { render } from "fia/testing";
declare function test(name: string, fn: () => void | Promise<void>): void; // @hide
declare function expect(value: unknown): { toBe(expected: unknown): void }; // @hide
declare const isUser: (value: unknown) => value is { name: string }; // @hide

const Profile = () => div(() => {
  const user = resource((signal) => fetchJson("/api/me", isUser, { signal }));
  Match(user, "status", { loading: () => p("Loading…"), ready: () => p("Hello"), error: () => p("Sign in") });
});

test("asks to sign in", async () => {
  const real = globalThis.fetch;
  globalThis.fetch = (input) => {
    const { pathname } = new URL(input instanceof Request ? input.url : input);
    return Promise.resolve(new Response("", { status: pathname === "/api/me" ? 401 : 404 }));
  };
  const view = render(() => Profile());
  await new Promise((done) => setTimeout(done, 10));
  expect(view.text()).toBe("Sign in");
  view.dispose();
  globalThis.fetch = real;
});
```

## Accessibility

`expectAccessible(view)` fails the test with every WCAG 2.2 AA problem the [accessibility audit](accessibility.md) finds in the rendered UI, each with its fix. Call it after the first render and again after interactions that change the DOM:

```ts
import { button, input, label } from "fia";
import { expectAccessible, render } from "fia/testing";
declare function test(name: string, fn: () => void | Promise<void>): void; // @hide

test("the search form is accessible", () => {
  const view = render(() => {
    label({ htmlFor: "q", textContent: "Search" });
    input({ id: "q", type: "search" });
    button("Go", () => {});
  });
  expectAccessible(view);
  view.dispose();
});
```

It takes the same options as `audit()`: `expectAccessible(view, { level: "AAA" })` for stricter contrast, `{ disable: ["heading-order"] }` to skip a rule.

## Leaks

`expectNoLeaks(fn)` fails if an effect or computed created inside `fn` is still subscribed after `fn` disposed what it rendered. The error lists each leak with the stack that created it. Pass an async function to check code that awaits:

```ts
import { $, Mut, Show, p } from "fia";
import { expectNoLeaks, render } from "fia/testing";
declare function test(name: string, fn: () => void | Promise<void>): void; // @hide

test("the panel releases its bindings", () => {
  const open = $(Mut(true));
  expectNoLeaks(() => {
    const view = render(() => Show(open, () => p("panel")));
    open.value = false;
    open.value = true;
    view.dispose();
  });
});
```

Create long-lived signals (like `open`) before the check starts: they outlive it on purpose. For finer control, `trackLeaks()` returns a tracker with `leaked()`, `stop()` and `expectNone()`.

## Property tests

`checkProperty(name, spec)` runs a check over many generated cases. When one fails, it shrinks the case to a minimal one and throws with a seed that replays it:

```ts
import { $, Each, Mut, li, ul } from "fia";
import { checkProperty, render, shrinkArray } from "fia/testing";
declare function test(name: string, fn: () => void | Promise<void>): void; // @hide
declare function expect(value: unknown): { toEqual(expected: unknown): void }; // @hide

test("property: the list always shows the items, in order", () => {
  checkProperty("list matches items", {
    generate: (rng) => rng.shuffle(rng.subset(["a", "b", "c", "d", "e"])),
    shrink: (items) => shrinkArray(items),
    check: (items) => {
      const list = $({ items: [] as string[] }, "items");
      const view = render(() => ul(() => Each(() => list.items, (x) => li(x))));
      list.items = items;
      expect(view.all("li").map((el) => el.textContent)).toEqual(items);
      view.dispose();
    },
  });
});
```

- `rng` (the generator passed to `generate`) has `int`, `range`, `bool`, `pick`, `weighted`, `shuffle` and `subset`; `rng(seed)` creates one directly.
- `shrinkArray(items, shrinkItem?)` and `shrinkInt(n)` produce smaller candidates; `shrink` returns any iterable of them.
- Set `FIA_FUZZ_SEED=<seed> FIA_FUZZ_RUNS=1` to replay a failure, and `FIA_FUZZ_SCALE=20` to run 20× the cases (Fia's CI does this with a random seed).
- `checkProperty` calls `resetDom()` before every attempt; pass `reset` to use your own.
