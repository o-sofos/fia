import { describe, expect, test } from "bun:test";
import { Window } from "happy-dom";
import { renderToString, renderToStringAsync } from "./server";
import { $, Mut } from "../reactivity/reactivity";
import { resource } from "../reactivity/resource";
import { Each, Match, Show } from "../control/control";
import { button, div, h1, li, p, ul } from "../elements/elements";
import { expectNoLeaks, fire, render } from "../../testing/mod";

const App = () => {
  const count = $(Mut(2));
  const items = $({ list: ["a", "b"] }, "list");
  return div({ class: "app", id: "root" }, () => {
    h1("Hello");
    p($(() => `Count: ${count.value}`));
    Show(() => count.value > 1, () => p("many"));
    ul(() => Each(() => items.list, (item) => li(item)));
    button("Add", () => count.value++);
  });
};

const unwrap = <T, E>(r: { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: E }): T => {
  if (!r.ok) throw new Error(`unexpected err: ${JSON.stringify(r.error)}`);
  return r.value;
};

describe("renderToString", () => {
  test("renders elements, bindings and control flow to HTML", () => {
    const html = unwrap(renderToString(App));
    expect(html).toContain('<div class="app" id="root">');
    expect(html).toContain("<h1>Hello</h1>");
    expect(html).toContain("<p>Count: 2</p>");
    expect(html).toContain("<p>many</p>");
    expect(html).toContain("<li>a</li><li>b</li>");
    expect(html).toContain("<!--Show-->"); // region markers stay in the output
    expect(html).toContain("<button>Add</button>");
  });

  test("leaves nothing behind: the tree is disposed and nothing was mounted", () => {
    expectNoLeaks(() => {
      unwrap(renderToString(App));
    });
    expect(document.body.innerHTML).toBe("");
  });

  test("renders with a separate window and restores the global document", () => {
    const original = document;
    const window = new Window();
    const html = renderToString(() => p("from the server"), { window: window });
    expect(html).toBe("<p>from the server</p>");
    expect(document).toBe(original);
    void window.happyDOM.close();
  });

  test("registers no event handlers, so client delegation still works", () => {
    const window = new Window();
    let serverClicks = 0;
    renderToString(() => div({ onmouseout: () => serverClicks++ }), { window: window });
    void window.happyDOM.close();

    // If the server render had claimed the delegated listener, it would sit
    // on the server window's document and this handler would never run
    let clientHits = 0;
    const view = render(() => div({ onmouseout: () => clientHits++ }));
    fire(view.get("div"), "mouseout");
    expect(clientHits).toBe(1);
    expect(serverClicks).toBe(0);
    view.dispose();
  });

  test("onMount callbacks don't run", async () => {
    let mounted = 0;
    unwrap(renderToString(() => div((_el, onMount) => onMount(() => void mounted++))));
    await new Promise((r) => setTimeout(r, 20));
    expect(mounted).toBe(0);
  });

  test("a resource renders its loading state", () => {
    const html = unwrap(renderToString(() => {
      const user = resource(() => new Promise<string>(() => {}));
      Match(user, "status", {
        loading: () => p("Loading…"),
        ready: (u) => p($(() => u.value.data)),
        error: () => p("failed"),
      });
    }));
    expect(html).toContain("<p>Loading…</p>");
  });

  test("E104 without any DOM returns an Err Result", () => {
    const had = Object.getOwnPropertyDescriptor(globalThis, "document")!;
    Object.defineProperty(globalThis, "document", { value: undefined, configurable: true, writable: true });
    try {
      const res = renderToString(() => p("x"));
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe("E104");
        expect(res.error.message).toContain("[Fia E104]");
      }
    } finally {
      Object.defineProperty(globalThis, "document", had);
    }
  });
});

describe("renderToStringAsync", () => {
  test("waits for resources, including ones started as data arrives", async () => {
    const later = <T,>(value: T, ms = 5) => new Promise<T>((r) => setTimeout(() => r(value), ms));
    const html = unwrap(await renderToStringAsync(() => {
      const user = resource(() => later({ id: 7, name: "Ada" }));
      Match(user, "status", {
        loading: () => p("Loading…"),
        ready: (u) => {
          p($(() => u.value.data.name));
          // A second request that only starts once the first one is in
          const posts = resource(() => later(["Notes on the engine"]));
          Match(posts, "status", {
            loading: () => p("Loading posts…"),
            ready: (ps) => ul(() => ps.value.data.forEach((t) => li(t))),
            error: () => p("no posts"),
          });
        },
        error: () => p("failed"),
      });
    }));
    expect(html).toContain("<p>Ada</p>");
    expect(html).toContain("<li>Notes on the engine</li>");
    expect(html).not.toContain("Loading");
  });

  test("renders an error state", async () => {
    const html = unwrap(await renderToStringAsync(() => {
      const data = resource(() => Promise.reject(new Error("down")));
      Match(data, "status", {
        loading: () => p("Loading…"),
        ready: () => p("ok"),
        error: (e) => p($(() => `Failed: ${String((e.value.error as Error).message)}`)),
      });
    }));
    expect(html).toContain("<p>Failed: down</p>");
  });

  test("gives up after the timeout and renders what's there", async () => {
    const html = unwrap(await renderToStringAsync(
      () => {
        const never = resource(() => new Promise<string>(() => {}));
        Match(never, "status", { loading: () => p("Loading…"), ready: () => p("ok"), error: () => p("failed") });
      },
      { timeout: 20 },
    ));
    expect(html).toContain("<p>Loading…</p>");
  });

  test("with a separate window", async () => {
    const window = new Window();
    const html = await renderToStringAsync(() => p("async"), { window: window });
    expect(html).toBe("<p>async</p>");
    void window.happyDOM.close();
  });
});
