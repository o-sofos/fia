/**
 * A signal can be called, so TypeScript would take it for a function that
 * renders, or a handler. It isn't one: `p({ id }, signal)` showed nothing,
 * `ul({ id }, signal)` wrote the list element into the signal, and a click on
 * `button("Save", signal)` the event. Each `@ts-expect-error` is a call that
 * used to compile.
 */
import { describe, expect, test } from "bun:test";
import {
  $, a, body, button, Catch, colgroup, div, Each, form, fragment, h1, head, img, input, li, Match, Mut, p, Portal, select, Show, span, summary, svg, svgAnimate, svgCircle, svgG, svgText, template, ul,
  type Signal, type WritableSignal,
} from "./mod";
import { render } from "../testing/mod";

const text = $(Mut("hi"));
const upper = $(() => text.value.toUpperCase());
const open = $(Mut(true));
const store = $({ names: ["Ada", "Grace"] });

/** Type-checked, never run. */
const compiles = (_calls: () => void): void => {};

describe("a signal isn't content", () => {
  test("after the props of an element", () => {
    compiles(() => {
      // @ts-expect-error a computed
      p({ id: "a" }, upper);
      // @ts-expect-error a writable signal
      p({ id: "a" }, text);
      // @ts-expect-error a heading
      h1({ id: "a" }, upper);
      // @ts-expect-error a button
      button({ id: "a" }, upper);
      // @ts-expect-error a link
      a({ href: "/about" }, upper);
      // @ts-expect-error an element that takes no text
      ul({ id: "a" }, text);
      // @ts-expect-error a select
      select({ ariaLabel: "Size" }, text);
      // @ts-expect-error a template
      template({ id: "a" }, text);
      // @ts-expect-error the page's body
      body({ id: "a" }, text);
      // @ts-expect-error an svg
      svg({ ariaHidden: true }, text);
      // @ts-expect-error an svg group
      svgG({ id: "a" }, text);
    });
  });

  test("after the text, where children go", () => {
    compiles(() => {
      // @ts-expect-error
      p("Name: ", upper);
      // @ts-expect-error
      p("Name: ", { id: "a" }, upper);
      // @ts-expect-error
      h1("Name: ", upper);
    });
  });

  test("alone, in an element that takes no text", () => {
    compiles(() => {
      // @ts-expect-error
      ul(text);
      // @ts-expect-error
      colgroup(text);
      // @ts-expect-error
      head(text);
      // @ts-expect-error
      svg(text);
      // @ts-expect-error
      svgCircle(text);
      // @ts-expect-error nor does it take children
      svgCircle(() => {});
    });
  });

  test("as text, when what it holds isn't text", () => {
    const name = $(Mut<string | null>(null));
    compiles(() => {
      // @ts-expect-error it would show "null"
      p(name);
      // @ts-expect-error it would show "true"
      p(open);
      p($(() => name.value ?? "Nobody"));
    });
  });

  test("in control flow", () => {
    compiles(() => {
      // @ts-expect-error
      Show(open, text);
      // @ts-expect-error
      Show(open, { then: text });
      // @ts-expect-error
      Show(open, { then: () => p("yes"), else: text });
      // @ts-expect-error
      Show(() => text.value, (value): value is "hi" => value === "hi", upper);
      // @ts-expect-error
      Each(() => store.names, text);
      // @ts-expect-error
      Catch(text, () => p("Failed"));
      // @ts-expect-error
      Catch(() => p("Fine"), text);
      // @ts-expect-error
      Portal(document.body, text);
      // @ts-expect-error
      Portal("#modals", text);
      // @ts-expect-error
      fragment(text);
    });
  });

  test("whatever type it goes by", () => {
    const show = (readable: Signal<string>, writable: WritableSignal<string>): void => {
      // @ts-expect-error
      p({ id: "a" }, readable);
      // @ts-expect-error
      p({ id: "a" }, writable);
    };
    expect(show).toBeFunction();
  });
});

describe("a signal isn't a handler", () => {
  test("after the text of a button", () => {
    compiles(() => {
      // @ts-expect-error
      button("Save", text);
      // @ts-expect-error
      button("Save", upper);
      // @ts-expect-error
      button("Save", { class: "primary" }, text);
      // @ts-expect-error
      summary("More", open);
    });
  });

  test("in the props", () => {
    compiles(() => {
      // @ts-expect-error
      button("Save", { onclick: text });
      // @ts-expect-error
      button({ textContent: "Save", onclick: upper });
      // @ts-expect-error
      div({ onpointerenter: open });
      // @ts-expect-error
      input({ ariaLabel: "Name", value: text, oninput: text });
      // @ts-expect-error
      input({ type: "checkbox", ariaLabel: "On", onchange: open });
      // @ts-expect-error
      select({ ariaLabel: "Size", onchange: text }, () => {});
      // @ts-expect-error
      form({ onsubmit: text }, () => {});
      // @ts-expect-error
      a("/about", "About", { onclick: text });
      // @ts-expect-error
      img({ src: "/a.png", alt: "", onload: open });
      // @ts-expect-error
      svgCircle({ r: 4, onclick: text });
      // @ts-expect-error
      svgAnimate({ attributeName: "r", onend: text });
    });
  });
});

describe("what still compiles", () => {
  test("handlers: inline, by name, without the event, async, and maybe none", () => {
    let calls = 0;
    const save = (): void => void calls++;
    const saveLater = async (): Promise<void> => void calls++;
    const onEvent = (e: Event): void => void (calls += e.type === "click" ? 1 : 0);
    const maybe: { readonly onclick?: () => void } = {};
    const count = $(Mut(0));
    const view = render(() => {
      button("Save", save);
      button("Save", { class: "primary" }, save);
      button("Save", { onclick: saveLater });
      button("Save", { onclick: onEvent });
      button("Save", { ...maybe });
      button("Count", () => count.value++);
      button("Save", (e) => void (e.currentTarget.disabled = true));
      input({ ariaLabel: "Name", value: text, oninput: (e) => (text.value = e.currentTarget.value) });
      svg({ ariaHidden: true }, () => void svgCircle({ r: 4, onclick: (e) => void e.currentTarget.r }));
    });
    for (const one of view.all("button")) one.click();
    expect(calls).toBe(4);
    expect(count.value).toBe(1);
  });

  test("a signal as the text, which goes first", () => {
    expect(render(() => p(upper, { id: "a" })).html()).toBe('<p id="a">HI</p>');
    expect(render(() => p({ id: "a", textContent: upper })).html()).toBe('<p id="a">HI</p>');
    expect(render(() => svgText({ x: 1 }, upper)).html()).toBe('<text x="1">HI</text>');
  });

  test("a signal as what a case of Match gives", () => {
    const size = $(Mut<"s" | "l">("s"));
    render(() => p(Match(size, { s: upper, l: text }))).dispose();
  });

  test("functions by name, and the ones a component takes", () => {
    const Names = (): void => Each(() => store.names, (name) => li(name));
    const Card = (children: () => void): HTMLDivElement => div({ class: "card" }, children);
    const Row = (name: string, index: number): void => void li(`${index} ${name}`);
    const view = render(() => {
      ul({ id: "names" }, Names);
      ul(Names);
      Card(() => p("In a card"));
      Show(open, Names);
      Each(() => store.names, Row);
      fragment(Names);
    });
    expect(view.all("li")).toHaveLength(10);
  });

  test("the callback's parameters keep their types", () => {
    render(() => {
      ul({ id: "a" }, (el, onMount) => {
        const list: HTMLUListElement = el;
        onMount(() => void list.id);
      });
      Show(() => text.value, (value) => span($(() => value.value.toLowerCase())));
      Each(() => store.names, (name, i) => li(`${i.toFixed(0)} ${name.trim()}`));
      Catch(() => p("Fine"), (_error, reset) => button("Again", () => reset()));
    });
  });
});
