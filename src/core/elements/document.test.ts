import { describe, expect, test } from "bun:test";
import { body, head, html, title, meta, link, style, h1, p, div, button } from "./elements";
import { $, $e, Mut } from "../reactivity/reactivity";
import { enableDiagnostics, type Diagnostic } from "../dev/dev";
import { renderToString } from "../server/server";
import { fire } from "../../testing/mod";

/** Put tags in the head as a static HTML file or a prerender would. */
function staticHead(markup: string): void {
  document.head.innerHTML = markup;
}

describe("body() at the top level", () => {
  test("renders into document.body and returns it, with no nested <body>", () => {
    const el = body(() => {
      h1("Hello");
      p("No index.html");
    });
    expect(el === document.body).toBe(true);
    expect(document.body.innerHTML).toBe("<h1>Hello</h1><p>No index.html</p>");
    expect(document.querySelectorAll("body").length).toBe(1);
  });

  test("applies props to document.body, reactively", () => {
    const dark = $(Mut(false));
    body({ class: $(() => (dark.value ? "dark" : "light")) }, () => p("themed"));
    expect(document.body.className).toBe("light");
    dark.value = true;
    expect(document.body.className).toBe("dark");
  });

  test("replaces what was in the body: a prerendered page", () => {
    document.body.innerHTML = "<h1>Hello</h1><button>Clicked 0 times</button>";
    const count = $(Mut(0));
    body(() => {
      h1("Hello");
      button({ textContent: $(() => `Clicked ${count.value} times`), onclick: () => count.value++ });
    });
    expect(document.querySelectorAll("h1").length).toBe(1);
    fire.click(document.querySelector("button")!);
    expect(document.querySelector("button")!.textContent).toBe("Clicked 1 times");
  });

  test("a second call (a hot-reload re-run) disposes the first one's effects", () => {
    const count = $(Mut(0));
    let firstRuns = 0;
    body(() => {
      $e(() => {
        count.value;
        firstRuns++;
      });
      p("first");
    });
    body(() => p("second"));
    expect(document.body.innerHTML).toBe("<p>second</p>");
    const before = firstRuns;
    count.value++;
    expect(firstRuns).toBe(before);
  });

  test("onMount runs once the children are in the document", async () => {
    let connected = false;
    body((el, onMount) => {
      const box = div("box");
      onMount(() => {
        connected = box.isConnected && el === document.body;
      });
    });
    await Promise.resolve();
    expect(connected).toBe(true);
  });
});

describe("head() at the top level", () => {
  test("renders into document.head and returns it", () => {
    const el = head(() => {
      title("My app");
      meta({ name: "description", content: "An app" });
    });
    expect(el === document.head).toBe(true);
    expect(document.title).toBe("My app");
    expect(document.head.querySelector('meta[name="description"]')!.getAttribute("content")).toBe("An app");
    expect(document.querySelectorAll("head").length).toBe(1);
  });

  test("a reactive title updates the tab title", () => {
    const unread = $(Mut(0));
    head(() => title($(() => `Inbox (${unread.value})`)));
    expect(document.title).toBe("Inbox (0)");
    unread.value = 3;
    expect(document.title).toBe("Inbox (3)");
  });

  test("keyed tags replace the matching tags already in the page", () => {
    staticHead(
      '<meta charset="utf-8"><title>Old</title><meta name="description" content="old">' +
        '<meta property="og:title" content="old"><link rel="canonical" href="/old">' +
        '<link rel="stylesheet" href="/app.css"><meta name="viewport" content="width=device-width">',
    );
    head(() => {
      title("New");
      meta({ name: "description", content: "new" });
      meta({ property: "og:title", content: "new" });
      link({ rel: "canonical", href: "/new" });
    });
    expect(document.head.querySelectorAll("title").length).toBe(1);
    expect(document.title).toBe("New");
    expect(document.head.querySelectorAll('meta[name="description"]').length).toBe(1);
    expect(document.head.querySelector('meta[name="description"]')!.getAttribute("content")).toBe("new");
    expect(document.head.querySelector('meta[property="og:title"]')!.getAttribute("content")).toBe("new");
    expect(document.head.querySelectorAll('link[rel="canonical"]').length).toBe(1);
    expect(document.head.querySelector('link[rel="canonical"]')!.getAttribute("href")).toBe("/new");
    // Tags head() didn't render stay
    expect(document.head.querySelector("meta[charset]")).not.toBeNull();
    expect(document.head.querySelector('meta[name="viewport"]')).not.toBeNull();
    expect(document.head.querySelector('link[rel="stylesheet"]')).not.toBeNull();
  });

  test("tags a build prerendered (marked data-fia-head) are replaced, keyed or not", () => {
    staticHead('<meta charset="utf-8"><title data-fia-head="">Prerendered</title><style data-fia-head="">p{}</style>');
    head(() => {
      title("Live");
      style({ textContent: "p{}" });
    });
    expect(document.head.querySelectorAll("title").length).toBe(1);
    expect(document.title).toBe("Live");
    expect(document.head.querySelectorAll("style").length).toBe(1);
    expect(document.head.querySelector("[data-fia-head]")).toBeNull();
    expect(document.head.querySelector("meta[charset]")).not.toBeNull();
  });

  test("a stylesheet replaces only the same stylesheet; unkeyed tags are never replaced", () => {
    staticHead('<link rel="stylesheet" href="/a.css"><style>p{}</style>');
    head(() => {
      link({ rel: "stylesheet", href: "/a.css" });
      link({ rel: "stylesheet", href: "/b.css" });
      style({ textContent: "h1{}" });
    });
    expect(document.head.querySelectorAll('link[href="/a.css"]').length).toBe(1);
    expect(document.head.querySelectorAll('link[href="/b.css"]').length).toBe(1);
    expect(document.head.querySelectorAll("style").length).toBe(2);
  });

  test("a second call (a hot-reload re-run) removes the first one's tags and disposes them", () => {
    const name = $(Mut("a"));
    head(() => {
      title($(() => name.value));
      style({ textContent: "p{}" });
    });
    const firstTitle = document.head.querySelector("title")!;
    head(() => title("second"));
    expect(document.head.querySelectorAll("style").length).toBe(0);
    expect(document.head.querySelectorAll("title").length).toBe(1);
    expect(document.title).toBe("second");
    name.value = "changed";
    expect(firstTitle.textContent).toBe("a");
  });
});

describe("html() at the top level", () => {
  test("sets attributes on the page's <html>; head() and body() inside render into the page's own", () => {
    const el = html({ lang: "en", dir: "ltr" }, () => {
      head(() => title("Whole page"));
      body(() => h1("From main.ts"));
    });
    expect(el === document.documentElement).toBe(true);
    expect(document.documentElement.getAttribute("lang")).toBe("en");
    expect(document.documentElement.getAttribute("dir")).toBe("ltr");
    expect(document.title).toBe("Whole page");
    expect(document.body.innerHTML).toBe("<h1>From main.ts</h1>");
    expect(document.querySelectorAll("html").length).toBe(1);
    expect(document.querySelectorAll("head").length).toBe(1);
    expect(document.querySelectorAll("body").length).toBe(1);
  });

  test("reactive props update, and a second call (a hot-reload re-run) disposes the first one's", () => {
    const lang = $(Mut("en"));
    html({ lang }, () => body(() => p("one")));
    lang.value = "el";
    expect(document.documentElement.lang).toBe("el");
    html({ lang: "fr" }, () => body(() => p("two")));
    lang.value = "de";
    expect(document.documentElement.lang).toBe("fr");
    expect(document.body.innerHTML).toBe("<p>two</p>");
  });

  test("a div inside a top-level html() makes body() inside it a new element again", () => {
    let inner: HTMLElement | undefined;
    html({ lang: "en" }, () => {
      body(() => {
        div(() => {
          inner = body();
        });
      });
    });
    expect(inner).not.toBe(document.body);
    expect(document.querySelectorAll("body").length).toBe(2);
  });
});

describe("head() and body() inside a parent", () => {
  test("create new elements, as before", () => {
    let inner: HTMLElement | undefined;
    const host = div(() => {
      inner = body(() => p("nested"));
    });
    expect(inner).not.toBe(document.body);
    expect(inner!.tagName).toBe("BODY");
    expect(host.firstChild).toBe(inner!);
    host.remove();
  });

  test("a server render of a whole document builds new elements and leaves the page alone", () => {
    const out = renderToString(() =>
      html({ lang: "en" }, () => {
        head(() => title("SSR"));
        body(() => h1("Rendered"));
      }),
    );
    expect(out.ok).toBe(true);
    if (out.ok) {
      expect(out.value).toContain("<title>SSR</title>");
      expect(out.value).toContain("<h1>Rendered</h1>");
    }
    expect(document.title).toBe("");
    expect(document.body.innerHTML).toBe("");
  });
});

describe("diagnostics", () => {
  test("top-level html(), head() and body() are not W103, and their effects have an owner (no W101)", () => {
    const seen: Diagnostic[] = [];
    const off = enableDiagnostics({ onWarning: (d) => seen.push(d) });
    try {
      const count = $(Mut(0));
      html({ lang: "en" }, () => {
        head(() => title($(() => `${count.value}`)));
        body(() => {
          $e(() => {
            count.value;
          });
          p("hi");
        });
      });
    } finally {
      off();
    }
    expect(seen.map((d) => d.code)).toEqual([]);
  });
});
