/**
 * Every element call shape means one thing (ROADMAP item 3). Type claims are
 * checked by `bun run test:types`; each test also checks what the runtime
 * did with the same call.
 */
import { describe, expect, test } from "bun:test";
import { button, div, option, p, span, a, img } from "./elements";
import { $, Mut, type Signal } from "../reactivity/reactivity";
import { enableDiagnostics } from "../dev/dev";
import type { OnMountCallback } from "./elements";

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2 ? true : false;
const assertType = <T extends true>(_: T) => {};

/** Collect the diagnostics codes raised while `fn` runs. */
function codesDuring(fn: () => void): string[] {
  const codes: string[] = [];
  const off = enableDiagnostics({ onWarning: (d) => codes.push(d.code) });
  try {
    fn();
  } finally {
    off();
  }
  return codes;
}

describe("interactive elements: a function after text is the click handler", () => {
  test("(text, fn): the handler gets the typed click event", () => {
    let clicked = 0;
    const el = button("Save", (e) => {
      assertType<typeof e.currentTarget extends HTMLButtonElement ? true : false>(true);
      assertType<typeof e extends PointerEvent ? true : false>(true);
      clicked++;
    });
    el.click();
    expect(el.textContent).toBe("Save");
    expect(clicked).toBe(1);
  });

  test("(text, fn) with no parameters is the handler too", () => {
    let clicked = 0;
    const el = option("One", () => clicked++);
    el.click();
    expect(clicked).toBe(1);
  });

  test("(text, props, fn): the handler, after props", () => {
    let clicked = 0;
    const el = button("Save", { type: "button", class: "primary" }, (e) => {
      assertType<typeof e.currentTarget extends HTMLButtonElement ? true : false>(true);
      clicked++;
    });
    el.click();
    expect(el.className).toBe("primary");
    expect(el.childNodes).toHaveLength(1); // only the text: nothing rendered
    expect(clicked).toBe(1);
  });

  test("children go with props, not text", () => {
    const el = button({ class: "icon", ariaLabel: "Close" }, (el, onMount) => {
      assertType<Equal<typeof el extends HTMLButtonElement ? true : false, true>>(true);
      assertType<Equal<typeof onMount, OnMountCallback>>(true);
      span("×");
    });
    expect(el.innerHTML).toBe("<span>×</span>");
  });

  test("removed: (text, (el, onMount)) is a compile error; untyped callers still get children, and W105", () => {
    let el!: HTMLButtonElement;
    const codes = codesDuring(() => {
      // @ts-expect-error after text, a function is the click handler
      el = button("Save", (_el: HTMLButtonElement, _onMount: OnMountCallback) => {
        span("!");
      });
    });
    expect(el.innerHTML).toBe("Save<span>!</span>");
    expect(codes).toContain("W105");
  });

  test("removed: (text, props, (el, onMount))", () => {
    let el!: HTMLButtonElement;
    const codes = codesDuring(() => {
      // @ts-expect-error after text and props, a function is the click handler
      el = button("Save", { class: "x" }, (_el: HTMLButtonElement, _onMount: OnMountCallback) => {
        span("!");
      });
    });
    expect(el.innerHTML).toBe("Save<span>!</span>");
    expect(codes).toContain("W105");
  });
});

describe("text elements: a function after text is children", () => {
  test("(text, fn): children, with the element typed and no annotations needed", () => {
    const el = p("Hello", (el, onMount) => {
      assertType<Equal<typeof el, HTMLParagraphElement>>(true);
      assertType<Equal<typeof onMount, OnMountCallback>>(true);
      span(" world");
    });
    expect(el.innerHTML).toBe("Hello<span> world</span>");
  });

  test("(text, props, fn): children", () => {
    const el = div("Hi", { class: "card" }, () => {
      span("!");
    });
    expect(el.outerHTML).toBe('<div class="card">Hi<span>!</span></div>');
  });

  test("text elements have no handler shorthand", () => {
    // @ts-expect-error: a click handler goes in props (onclick) on text elements
    p("Hello", { class: "x" }, (e: MouseEvent) => void e);
  });
});

describe("a signal is always text", () => {
  test("whatever it holds when the element is created", () => {
    const label = $(Mut<string | number>(""));
    const el = span(label);
    label.value = 42;
    expect(el.textContent).toBe("42");
  });

  test("a computed that starts out empty is still text", () => {
    const name = $(Mut(""));
    const greeting: Signal<string> = $(() => (name.value ? `Hi ${name.value}` : ""));
    const el = button(greeting, () => {});
    name.value = "Ada";
    expect(el.textContent).toBe("Hi Ada");
  });

  test("any other signal renders as text too, never as children", () => {
    // A signal is callable, so the types accept it where a children callback
    // goes; at runtime it is text, so it can't run as a callback.
    const flag = $(Mut(false));
    const el = span(flag);
    flag.value = true;
    expect(el.textContent).toBe("true");
  });
});

describe("anchors and images: the first string is always the href or src", () => {
  test("a(href, text) with any href shape", () => {
    expect(a("about", "About").getAttribute("href")).toBe("about");
    expect(a("?q=1", "Search").getAttribute("href")).toBe("?q=1");
  });

  test("img(src, alt) with any src shape", () => {
    const el = img("photo", "A photo");
    expect(el.getAttribute("src")).toBe("photo");
    expect(el.alt).toBe("A photo");
  });
});
