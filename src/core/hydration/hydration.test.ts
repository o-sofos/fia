import { describe, expect, test } from "bun:test";
import { hydrate, mount } from "../mount";
import { renderToString } from "../server/server";
import { $, Mut } from "../reactivity/reactivity";
import { Catch, Each, Match, Portal, Show } from "../control/control";
import { fragment } from "../context/context";
import { setDiagnoseHook } from "../errors";
import { a, body, button, div, h1, img, input, li, main, p, span, template, textarea, ul } from "../elements/elements";
import { circle as svgCircle, svg as svgSvg, text as svgText } from "../svg/svg";
import { expectNoLeaks, fire } from "../../testing/mod";

/** Put `html` in a host element in the page, as the server's response would. */
function serve(html: string): HTMLElement {
  const host = document.createElement("main");
  host.innerHTML = html;
  document.body.appendChild(host);
  return host;
}

/** Every node under `root`, in document order. */
function nodes(root: Node): Node[] {
  const out: Node[] = [];
  const walk = (n: Node): void => {
    for (let c = n.firstChild; c !== null; c = c.nextSibling) {
      out.push(c);
      walk(c);
    }
  };
  walk(root);
  return out;
}

/** Collect the W108 warnings `fn` triggers. */
function warnings(fn: () => void): unknown[] {
  const seen: unknown[] = [];
  const prev = setDiagnoseHook((code, subject) => {
    if (code === "W108") seen.push(subject);
  });
  try {
    fn();
  } finally {
    setDiagnoseHook(prev);
  }
  return seen;
}

const ssr = (fn: () => unknown): string => {
  const res = renderToString(fn);
  if (!res.ok) throw new Error(res.error.message);
  return res.value;
};

/** Server-render `App`, hydrate it, and check every server node was kept with no warning. */
function roundTrip(App: () => HTMLElement): { host: HTMLElement; unmount: () => void } {
  const html = ssr(App);
  const host = serve(html);
  const before = nodes(host);
  let unmount = (): void => {};
  expect(warnings(() => (unmount = hydrate(App, host)))).toEqual([]);
  expect(host.innerHTML).toBe(html);
  const after = nodes(host);
  expect(after.length).toBe(before.length);
  for (let i = 0; i < after.length; i++) expect(after[i] === before[i]).toBe(true);
  return { host, unmount };
}

describe("hydrate", () => {
  test("adopts the server's nodes, then bindings and handlers work", () => {
    const App = () =>
      div({ class: "app" }, () => {
        const count = $(Mut(0));
        h1("Hello");
        p($(() => `Count: ${count.value}`));
        button("Add", () => count.value++);
      });
    const { host, unmount } = roundTrip(App);
    fire.click(host.querySelector("button")!);
    expect(host.querySelector("p")!.textContent).toBe("Count: 1");
    unmount();
    expect(host.innerHTML).toBe("");
  });

  test("adopts control flow: Show, Each, Match, Catch and nested blocks", () => {
    const state = $({ items: ["a", "b", "c"], open: true, mode: "list" as "list" | "grid" }, "items", "open", "mode");
    const App = () =>
      div(() => {
        Show(() => state.open, {
          then: () => p("open"),
          else: () => p("closed"),
        });
        Match(() => state.mode, {
          list: () => ul(() => Each(() => state.items, (item) => li(() => Show(() => item !== "b", () => span(item))))),
          grid: () => p("grid"),
        });
        Catch(() => p("safe"), () => p("failed"));
        Show(() => !state.open, () => p("hidden"));
      });
    const { host, unmount } = roundTrip(App);
    const firstLi = host.querySelector("li");
    state.items = ["c", "a"];
    expect(Array.from(host.querySelectorAll("li")).map((l) => l.textContent)).toEqual(["c", "a"]);
    expect(host.querySelector("li:last-child") === firstLi).toBe(true); // "a" moved, not rebuilt
    state.open = false;
    expect(host.textContent).toContain("closed");
    expect(host.textContent).toContain("hidden");
    state.mode = "grid";
    expect(host.querySelector("ul")).toBeNull();
    expect(host.textContent).toContain("grid");
    unmount();
  });

  test("adopts fragment(), SVG and the other element kinds", () => {
    const label = $(Mut("r"));
    const App = () =>
      div(() => {
        fragment(() => {
          span("one");
          span("two");
        });
        a("/home", "Home");
        img({ src: "/x.png", alt: "x" });
        input({ type: "text", name: "q" });
        svgSvg({ viewBox: "0 0 10 10" }, () => {
          svgCircle({ cx: 5, cy: 5, r: 4 });
          svgText({ x: 1, y: 9 }, label);
        });
      });
    const { host, unmount } = roundTrip(App);
    label.value = "s";
    expect(host.querySelector("text")!.textContent).toBe("s");
    unmount();
  });

  test("a mismatch warns W108 and renders the rest of that element fresh", () => {
    const html = ssr(() => div(() => {
      h1("Server");
      p("kept");
      span("extra");
    }));
    const host = serve(html);
    const server = host.querySelector("div")!;
    let unmount = (): void => {};
    const seen = warnings(() => (unmount = hydrate(() => div(() => {
      h1("Client");
      button("fresh");
    }), host)));
    expect(seen.length).toBe(2); // the h1's text, then the p where a button was rendered
    expect(host.innerHTML).toBe("<div><h1>Client</h1><button>fresh</button></div>");
    expect(host.querySelector("div") === server).toBe(true); // the outer element was still adopted
    unmount();
  });

  test("server nodes the client doesn't render are removed, with a warning", () => {
    const host = serve("<div><p>a</p><p>b</p></div>");
    let unmount = (): void => {};
    const seen = warnings(() => (unmount = hydrate(() => div(() => p("a")), host)));
    expect(seen.length).toBe(1);
    expect(host.innerHTML).toBe("<div><p>a</p></div>");
    unmount();
  });

  test("a block whose branch differs on the client renders that branch fresh", () => {
    const host = serve(ssr(() => div(() => Show(() => true, () => p("yes")))));
    let unmount = (): void => {};
    const seen = warnings(() => (unmount = hydrate(() => div(() => Show(() => false, {
      then: () => p("yes"),
      else: () => p("no"),
    })), host)));
    expect(seen.length).toBe(1);
    expect(host.innerHTML).toBe("<div><!--Show--><p>no</p><!--/Show--></div>");
    unmount();
  });

  test("an Each with more items on the client adopts the server's and appends the rest", () => {
    const host = serve(ssr(() => ul(() => Each(["a", "b"], (x) => li(x)))));
    const server = Array.from(host.querySelectorAll("li"));
    let unmount = (): void => {};
    const items = $({ list: ["a", "b", "c"] }, "list");
    warnings(() => (unmount = hydrate(() => ul(() => Each(() => items.list, (x) => li(x))), host)));
    const lis = Array.from(host.querySelectorAll("li"));
    expect(lis.map((l) => l.textContent)).toEqual(["a", "b", "c"]);
    expect(lis[0] === server[0] && lis[1] === server[1]).toBe(true);
    items.list = ["c", "b"];
    expect(Array.from(host.querySelectorAll("li")).map((l) => l.textContent)).toEqual(["c", "b"]);
    unmount();
  });

  test("whitespace a template put between tags is ignored", () => {
    const host = serve("\n  <div>\n    <p>a</p>\n  </div>\n");
    let unmount = (): void => {};
    expect(warnings(() => (unmount = hydrate(() => div(() => p("a")), host)))).toEqual([]);
    expect(host.innerHTML).toBe("<div><p>a</p></div>");
    unmount();
  });

  test("keeps what the user typed before the script ran, and reports it", () => {
    const query = $(Mut("start"));
    const agree = $(Mut(false));
    const App = () =>
      div(() => {
        input({ type: "text", value: query, oninput: (e) => (query.value = e.currentTarget.value) });
        input({ type: "checkbox", checked: agree, onchange: (e) => (agree.value = e.currentTarget.checked) });
        textarea({ value: "note" });
      });
    const html = ssr(App);
    expect(html).toContain('value="start"'); // the server shows the value
    expect(ssr(() => input({ type: "checkbox", checked: true }))).toBe('<input type="checkbox" checked="">');
    const host = serve(html);
    const [text, box] = Array.from(host.querySelectorAll("input"));
    text!.value = "typed";
    box!.checked = true;
    const unmount = hydrate(App, host);
    expect(text!.value).toBe("typed");
    expect(query.value).toBe("typed");
    expect(agree.value).toBe(true);
    unmount();
  });

  test("a portal's server copy is skipped and removed; the portal renders into its host again", () => {
    // The server appends a portal to its host while the host's children are
    // still rendering, so its range comes before the siblings after it
    const App = () => div((el) => {
      Portal(el, () => p("toast"));
      p("main");
    });
    const html = ssr(App);
    expect(html).toBe("<div><!--Portal--><p>toast</p><!--/Portal--><p>main</p></div>");
    const host = serve(html);
    const main = host.querySelectorAll("p")[1];
    let unmount = (): void => {};
    expect(warnings(() => (unmount = hydrate(App, host)))).toEqual([]);
    expect(host.innerHTML).toBe("<div><p>main</p><!--Portal--><p>toast</p><!--/Portal--></div>");
    expect(host.querySelector("p") === main).toBe(true); // adopted, not rebuilt
    unmount();
  });

  test("a body with a portal, as fia build prerenders it, is adopted", () => {
    document.body.innerHTML = "<!--Portal--><p>toast</p><!--/Portal--><main><h1>Hi</h1></main>";
    document.body.setAttribute("data-fia-hydrate", "");
    const h = document.body.querySelector("h1");
    const seen = warnings(() => body(() => main(() => {
      Portal(document.body, () => p("toast"));
      h1("Hi");
    })));
    expect(seen).toEqual([]);
    expect(document.body.querySelector("h1") === h).toBe(true);
    expect(document.body.innerHTML).toBe("<main><h1>Hi</h1></main><!--Portal--><p>toast</p><!--/Portal-->");
  });

  test("server attributes the client doesn't set are removed", () => {
    let admin = true;
    const color = $(Mut<"red" | "">("red"));
    const App = () => div(() => {
      div(admin ? { class: "admin", hidden: true, title: "Admin" } : { title: "User" });
      span({ style: { color } }, () => {});
    });
    const host = serve(ssr(App));
    admin = false;
    color.value = "";
    let unmount = (): void => {};
    warnings(() => (unmount = hydrate(App, host)));
    expect(host.innerHTML).toBe('<div><div title="User"></div><span></span></div>');
    unmount();
  });

  test("attributes code sets in a children callback stay", () => {
    const host = serve('<div data-x="1"></div>');
    let unmount = (): void => {};
    expect(warnings(() => (unmount = hydrate(() => div((el) => el.setAttribute("data-x", "2")), host)))).toEqual([]);
    expect(host.innerHTML).toBe('<div data-x="2"></div>');
    unmount();
  });

  test("a children callback that replaces the element's content isn't a mismatch", () => {
    const App = () => div((el) => {
      el.textContent = "hi";
    });
    const host = serve(ssr(App));
    let unmount = (): void => {};
    expect(warnings(() => (unmount = hydrate(App, host)))).toEqual([]);
    expect(host.innerHTML).toBe("<div>hi</div>");
    unmount();
  });

  test("a textarea's text is its value, not a mismatch", () => {
    const App = () => div(() => textarea({ textContent: "note" }));
    const host = serve(ssr(App));
    let unmount = (): void => {};
    expect(warnings(() => (unmount = hydrate(App, host)))).toEqual([]);
    expect(host.querySelector("textarea")!.value).toBe("note");
    unmount();
  });

  test("adopts children inside a <template>'s content DocumentFragment", () => {
    const App = () => div(() => template(() => span("inert")));
    const html = ssr(App);
    const host = serve(html);
    const tmpl = host.querySelector("template")!;
    const kept = tmpl.content.querySelector("span")!;
    let unmount = (): void => {};
    expect(warnings(() => (unmount = hydrate(App, host)))).toEqual([]);
    expect(tmpl.content.querySelector("span") === kept).toBe(true);
    expect(tmpl.content.textContent).toBe("inert");
    unmount();
  });

  test("a Catch that failed on the server and fails again adopts the fallback", () => {
    const App = () => div(() => Catch(() => {
      throw new Error("boom");
    }, () => p("fallback")));
    const html = ssr(App);
    expect(html).toBe("<div><!--Catch--><!--Catch:failed--><p>fallback</p><!--/Catch--></div>");
    const host = serve(html);
    const fallback = host.querySelector("p");
    let unmount = (): void => {};
    expect(warnings(() => (unmount = hydrate(App, host)))).toEqual([]);
    expect(host.innerHTML).toBe("<div><!--Catch--><p>fallback</p><!--/Catch--></div>");
    expect(host.querySelector("p") === fallback).toBe(true);
    unmount();
  });

  test("a Catch that failed on the server but renders on the client replaces the fallback", () => {
    const host = serve("<div><!--Catch--><!--Catch:failed--><p>fallback</p><!--/Catch--></div>");
    let unmount = (): void => {};
    const seen = warnings(() => (unmount = hydrate(() => div(() => Catch(() => p("ok"), () => p("fallback"))), host)));
    expect(seen.length).toBe(1);
    expect(host.innerHTML).toBe("<div><!--Catch--><p>ok</p><!--/Catch--></div>");
    unmount();
  });

  test("a block whose first run threw drops the server's content when it runs again", () => {
    const ok = $(Mut(false));
    const App = () => div(() => {
      Show(() => {
        if (!ok.value) throw new Error("not yet");
        return true;
      }, () => p("new"));
    });
    const host = serve("<div><!--Show--><p>old</p><!--/Show--></div>");
    expect(() => hydrate(App, host)).toThrow("not yet");
    ok.value = true;
    expect(host.innerHTML).toBe("<div><!--Show--><p>new</p><!--/Show--></div>");
  });

  test("scripts in the page are never removed", () => {
    const host = serve("<div><p>a</p></div><script>void 0</script>");
    let unmount = (): void => {};
    expect(warnings(() => (unmount = hydrate(() => div(() => p("a")), host)))).toEqual([]);
    expect(host.innerHTML).toBe("<div><p>a</p></div><script>void 0</script>");
    unmount();
  });

  test("a block whose end marker is missing is rendered fresh", () => {
    const host = serve("<div><!--Show--><p>a</p></div>");
    let unmount = (): void => {};
    const seen = warnings(() => (unmount = hydrate(() => div(() => Show(() => true, () => p("a"))), host)));
    expect(seen.length).toBe(1);
    expect(host.innerHTML).toBe("<div><!--Show--><p>a</p><!--/Show--></div>");
    unmount();
  });

  test("leaves nothing subscribed after unmount", () => {
    const count = $(Mut(1));
    const App = () => div(() => {
      p(count);
      Show(() => count.value > 0, () => Each(() => [count.value], (n) => span(String(n))));
    });
    const host = serve(ssr(App));
    expectNoLeaks(() => {
      hydrate(App, host)();
    });
  });

  test("returns E101 Result for a missing selector and rejects non-HTMLElement targets with E102", () => {
    const missing = hydrate(() => div(), "#missing");
    expect(missing.ok).toBe(false);
    if (!missing.ok) {
      expect(missing.error.code).toBe("E101");
      expect(missing.error.message).toContain("[Fia E101]");
      expect(missing.error.message).toContain("hydrate()");
    }
    // @ts-expect-error: an SVG element isn't an HTMLElement
    expect(() => hydrate(() => div(), document.createElementNS("http://www.w3.org/2000/svg", "svg"))).toThrow("[Fia E102]");
  });

  test("mount still replaces the target's content", () => {
    const host = serve("<p>old</p>");
    const unmount = mount(() => div("new"), host);
    expect(host.innerHTML).toBe("<div>new</div>");
    unmount();
  });
});

describe("body() over a prerendered body", () => {
  test("adopts the body fia build marked, then renders fresh on the next call", () => {
    document.body.innerHTML = "<main><h1>Hi</h1></main>";
    document.body.setAttribute("data-fia-hydrate", "");
    const h = document.body.querySelector("h1");
    let clicks = 0;
    body(() => div({ onclick: () => clicks++ }, () => h1("Hi")));
    // The server had <main>, the client renders <div>: rendered fresh, with a handler
    expect(document.body.hasAttribute("data-fia-hydrate")).toBe(false);
    expect(document.body.innerHTML).toBe("<div><h1>Hi</h1></div>");

    document.body.innerHTML = "<div><h1>Hi</h1></div>";
    document.body.setAttribute("data-fia-hydrate", "");
    const kept = document.body.querySelector("h1");
    body(() => div({ onclick: () => clicks++ }, () => h1("Hi")));
    expect(document.body.querySelector("h1") === kept).toBe(true);
    fire.click(kept!);
    expect(clicks).toBe(1);
    expect(h === kept).toBe(false);
  });
});
