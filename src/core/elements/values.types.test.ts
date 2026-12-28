/**
 * What an element's type says about the values it was created with, held to
 * what the DOM returns: `test:types` checks the types, `bun test` the DOM.
 */
import { describe, expect, test } from "bun:test";
import { $, Mut, type Signal } from "../reactivity/reactivity";
import { Each } from "../control/control";
import { circle, g, svg, text as svgText } from "../svg/svg";
import { a, button, canvas, details, div, img, input, label, li, main, option, p, select, textarea, ul } from "./elements";

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2 ? true : false;
const assertType = <T extends true>(_: T): void => {};
/** The names `contains()` takes. */
type Names<E> = E extends { classList: { contains(token: infer N): boolean } } ? N : never;
/** The names `add()` takes. */
type Switchable<E> = E extends { classList: { add(...tokens: (infer N)[]): void } } ? N : never;

const row = 3 as number;
const wide = "from a server" as string;

describe("classes", () => {
  test("a string is fixed: only its names can be asked for", () => {
    main({ class: "main", id: "maain" }, (el) => {
      expect(el.id === "maain" && el.classList.contains("main")).toBe(true);
      // @ts-expect-error - no such class
      expect(el.classList.contains("aasd")).toBe(false);
      // @ts-expect-error - nor can one be added that the element never declared
      if (false) el.classList.add("open");
      // @ts-expect-error - nor its own taken away: a string is fixed
      if (false) el.classList.remove("main");
      // @ts-expect-error - "main" is all className can be
      expect(el.className === "aasd").toBe(false);
      // @ts-expect-error - and it isn't written over
      if (false) el.className = "other";
    });
    const el = div({ class: "card  big" });
    assertType<Equal<Names<typeof el>, "card" | "big">>(true);
    assertType<Equal<typeof el.className, "card  big">>(true);
    expect(el.className).toBe("card  big");
    expect(el.classList.contains("big")).toBe(true);
    // The error for add("open") says what to write
    assertType<Equal<Switchable<typeof el>, `to switch classes, pass class as an array or an object${string}`>>(true);
  });

  test("a pattern takes every name that fits it", () => {
    const el = li({ class: `item-${row}` });
    assertType<Equal<Names<typeof el>, `item-${number}`>>(true);
    expect(el.classList.contains("item-3")).toBe(true);
    expect(el.classList.contains("item-1")).toBe(false);
    expect(el.classList.contains(`item-${row}`)).toBe(true);
    // @ts-expect-error - not a number
    expect(el.classList.contains("item-x")).toBe(false);
    // @ts-expect-error - misspelled
    expect(el.classList.contains("itm-1")).toBe(false);

    const kind = "tip" as "note" | "tip";
    const callout = div({ class: `callout callout-${kind}` });
    assertType<Equal<Names<typeof callout>, "callout" | "callout-note" | "callout-tip">>(true);
    expect(callout.classList.contains("callout-tip")).toBe(true);
  });

  test("an array is a set to switch, patterns included", () => {
    const el = li({ class: ["item", `item-${row}`] });
    assertType<Equal<Names<typeof el>, "item" | `item-${number}`>>(true);
    assertType<Equal<Switchable<typeof el>, "item" | `item-${number}`>>(true);
    el.classList.remove(`item-${row}`);
    el.classList.add("item-4");
    expect(el.className).toBe("item item-4");
    expect(el.classList.replace("item-4", "item-5")).toBe(true);
    // @ts-expect-error - not declared
    if (false) el.classList.toggle("open");
  });

  test("an array leaves out what isn't a string", () => {
    const done = false as boolean;
    const el = li({ class: ["item", done && "done", null, undefined, !done && "todo"] });
    assertType<Equal<Names<typeof el>, "item" | "done" | "todo">>(true);
    expect(el.className).toBe("item todo");

    const on = $(Mut(false));
    const bound = li({ class: $(() => ["item", on.value && "on"]) });
    expect(bound.className).toBe("item");
    on.value = true;
    expect(bound.className).toBe("item on");
    assertType<Equal<Names<typeof bound>, string>>(true); // the computed's array is string[]
    // @ts-expect-error - a number isn't a class
    if (false) li({ class: ["item", 5] });
  });

  test("an object is a set to switch, unless a signal decides one", () => {
    const el = div({ class: { card: true, open: false } });
    assertType<Equal<Names<typeof el>, "card" | "open">>(true);
    expect(el.classList.contains("open")).toBe(false);
    expect(el.classList.toggle("open")).toBe(true);
    expect(el.className).toBe("card open");
    // @ts-expect-error - not declared
    if (false) el.classList.add("closed");

    const open = $(Mut(false));
    const bound = div({ class: { card: true, open } });
    assertType<Equal<Names<typeof bound>, "card" | "open">>(true);
    assertType<Equal<Switchable<typeof bound>, `a signal decides these classes: change the signal${string}`>>(true);
    open.value = true;
    expect(bound.classList.contains("open")).toBe(true);
    // @ts-expect-error - the signal would write over it
    if (false) bound.classList.remove("open");
  });

  test("a signal of strings gives every name it can hold", () => {
    const on = $(Mut(false));
    const el = li({ class: $(() => (on.value ? "row on" : "row")) });
    assertType<Equal<Names<typeof el>, "row" | "on">>(true);
    assertType<Equal<typeof el.className, "row on" | "row">>(true);
    assertType<Equal<Switchable<typeof el>, `a signal decides these classes: change the signal${string}`>>(true);
    on.value = true;
    expect(el.className).toBe("row on");
  });

  test("text known only at run time, or no class at all, leaves the element as the DOM has it", () => {
    const el = div({ class: wide });
    el.classList.add("anything");
    expect(el.classList.contains("anything")).toBe(true);
    const mixed = div({ class: `card ${wide}` });
    expect(mixed.classList.contains("server")).toBe(true);
    const bare = div({ id: "x" });
    bare.classList.add("later");
    expect(bare.className).toBe("later");
    // TypeScript widens a computed key to string
    const keyed = div({ class: { card: true, [`item-${row}`]: true } });
    expect(keyed.classList.contains("item-3")).toBe(true);
  });

  test("className and classList are the same prop, and every call shape narrows", () => {
    const byName = div({ className: "zed" });
    assertType<Equal<Names<typeof byName>, "zed">>(true);
    const byList = div({ classList: ["zed", "why"] });
    assertType<Equal<Names<typeof byList>, "zed" | "why">>(true);
    expect(byList.className).toBe("zed why");
    const text = p("Hi", { class: "note" });
    assertType<Equal<Names<typeof text>, "note">>(true);
    const save = button("Save", { class: "primary" }, () => {});
    assertType<Equal<Names<typeof save>, "primary">>(true);
    const link = a("/x", "X", { class: "nav" });
    assertType<Equal<Names<typeof link>, "nav">>(true);
  });

  test("items of a list keep their pattern", () => {
    const seen: string[] = [];
    ul(() => {
      Each(() => [1, 2], (n) => {
        li({ class: `item-${n}` }, (el) => {
          if (el.classList.contains("item-2")) seen.push(el.className);
          // @ts-expect-error - no such pattern
          if (el.classList.contains("row-2")) seen.push("never");
        });
      });
    });
    expect(seen).toEqual(["item-2"]);
  });

  test("an element with classes is still its DOM element", () => {
    const plain: HTMLDivElement = div({ class: "card", id: "x" });
    const node: Node = div({ class: { open: false } });
    const takes = (el: HTMLElement): string => el.className;
    expect(takes(button("x", { class: "b", type: "button" }))).toBe("b");
    let kept: HTMLCanvasElement | null = null;
    canvas({ class: "board", width: 9 }, (el) => { kept = el; });
    expect(kept).toBeInstanceOf(HTMLCanvasElement);
    expect(plain.contains(node)).toBe(false);
  });
});

describe("what people and the browser change isn't narrowed", () => {
  test("state", () => {
    const text = input({ type: "text", value: "x" });
    assertType<Equal<typeof text.value, string>>(true);
    text.value = "typed";
    const box = input({ type: "checkbox", checked: true, ariaLabel: "On" });
    assertType<Equal<typeof box.checked, boolean>>(true);
    box.click();
    expect(box.checked).toBe(false);
    const more = details({ open: false });
    assertType<Equal<typeof more.open, boolean>>(true);
    more.open = true;
    const area = textarea({ value: "a" });
    assertType<Equal<typeof area.value, string>>(true);
    select({ value: "a" }, (el) => {
      assertType<Equal<typeof el.value, string>>(true);
      const o = option("A", { value: "a", selected: true });
      assertType<Equal<typeof o.selected, boolean>>(true);
      // An option's own value stays
      assertType<Equal<typeof o.value, "a">>(true);
      expect(o.value).toBe("a");
    });
  });

  test("text, URLs and measures", () => {
    const box = p({ textContent: "Hi" });
    assertType<Equal<typeof box.textContent, HTMLParagraphElement["textContent"]>>(true);
    box.append("!");
    expect(box.textContent).toBe("Hi!");
    const link = a({ href: "/x", textContent: "X" });
    assertType<Equal<typeof link.href, string>>(true);
    const picture = img({ src: "/x.png", alt: "X", width: 80, crossOrigin: "" });
    assertType<Equal<typeof picture.src, string>>(true);
    assertType<Equal<typeof picture.width, number>>(true);
    assertType<Equal<typeof picture.alt, "X">>(true);
    assertType<Equal<typeof picture.crossOrigin, string | null>>(true);
    expect(picture.alt).toBe("X");
  });
});


describe("ids and computed text", () => {
  test("a computed keeps the pattern of its text", () => {
    const n = $(Mut(1));
    const name = $(() => `row-${n.value}`);
    assertType<Equal<typeof name, Signal<`row-${number}`>>>(true);
    const el = div({ id: name });
    assertType<Equal<typeof el.id, `row-${number}`>>(true);
    const inline = div({ id: $(() => `row-${n.value}`), class: $(() => `item item-${n.value}`) });
    assertType<Equal<typeof inline.id, `row-${number}`>>(true);
    assertType<Equal<Names<typeof inline>, "item" | `item-${number}`>>(true);
    n.value = 2;
    expect(inline.id).toBe("row-2");
    expect(inline.classList.contains("item-2")).toBe(true);
    // @ts-expect-error - no id looks like that
    expect(inline.id === "col-2").toBe(false);
  });

  test("a computed of anything else is typed as before", () => {
    const n = $(Mut(1));
    const twice = $(() => n.value * 2);
    assertType<Equal<typeof twice, Signal<number>>>(true);
    const maybe = $(() => (n.value > 1 ? `row-${n.value}` : null));
    assertType<Equal<typeof maybe, Signal<`row-${number}` | null>>>(true);
    const user = $(() => ({ name: "Ada" }));
    assertType<Equal<typeof user.value, { name: string }>>(true);
    const list = $(() => ["a", "b"]);
    assertType<Equal<typeof list.value, string[]>>(true);
    const nothing = $(() => undefined);
    expect([twice.value, maybe.value, user.value.name, list.value.length, nothing.value]).toEqual([2, null, "Ada", 2, undefined]);
  });

  test("SVG elements have the id and classes they were created with", () => {
    svg({ viewBox: "0 0 9 9", class: "chart" }, () => {
      const dot = circle({ id: `dot-${row}`, class: "dot big", r: 4, onclick: (e) => { const r: SVGCircleElement = e.currentTarget; void r; } });
      assertType<Equal<typeof dot.id, `dot-${number}`>>(true);
      assertType<Equal<Names<typeof dot>, "dot" | "big">>(true);
      expect(dot.id).toBe("dot-3");
      expect(dot.classList.contains("big")).toBe(true);
      // @ts-expect-error - no such class
      expect(dot.classList.contains("small")).toBe(false);
      const same: SVGCircleElement = dot;
      const label = svgText({ class: "label" }, "A");
      assertType<Equal<Names<typeof label>, "label">>(true);
      const group: SVGGElement = g({ id: "all" }, () => {});
      const plain: SVGCircleElement = circle();
      expect([same.tagName, group.id, plain.id]).toEqual(["circle", "all", ""]);
      // @ts-expect-error - a circle has no href
      if (false) circle({ r: 4, href: "/" });
      // @ts-expect-error - nor a misspelled fill
      if (false) circle({ r: 4, fil: "red" });
      // @ts-expect-error - an id is text
      if (false) circle({ id: 5 });
    });
  });
});

describe("attributes", () => {
  test("getAttribute reads what the props wrote", () => {
    const busy = $(Mut(true));
    const note = $(Mut(null as "a" | "b" | null));
    const el = main({
      id: "maain", class: "main", tabIndex: -1, hidden: true, inert: false, draggable: false, ariaBusy: busy, ariaLabel: "Files",
      "aria-live": "polite", "data-row": `r-${row}`, title: note, lang: "en", contentEditable: "true",
    });
    const read = [
      el.getAttribute("id") satisfies "maain", el.getAttribute("class") satisfies "main", el.getAttribute("tabindex") satisfies "-1",
      el.getAttribute("hidden") satisfies "", el.getAttribute("inert") satisfies null, el.getAttribute("draggable") satisfies "false",
      el.getAttribute("aria-busy") satisfies "true" | "false", el.getAttribute("aria-label") satisfies "Files",
      el.getAttribute("aria-live") satisfies "polite", el.getAttribute("data-row") satisfies `r-${number}`,
      el.getAttribute("title") satisfies string | null, el.getAttribute("contenteditable") satisfies "true",
    ];
    expect(read).toEqual(["maain", "main", "-1", "", null, "false", "true", "Files", "polite", "r-3", null, "true"]);
    busy.value = false;
    note.value = "a";
    expect([el.getAttribute("aria-busy"), el.getAttribute("title")]).toEqual(["false", "a"]);
    // One the props don't mention is as the DOM says
    assertType<Equal<ReturnType<typeof plain>, string | null>>(true);
    function plain() { return el.getAttribute("role"); }
    expect(plain()).toBeNull();
    // @ts-expect-error - the id is "maain"
    expect(el.getAttribute("id") === "main").toBe(false);
  });

  test("props whose attribute has another name", () => {
    const l = label({ htmlFor: "email", textContent: "Email" });
    expect(l.getAttribute("for") satisfies "email").toBe("email");
    const link = a({ href: "/x", textContent: "X" });
    // The attribute has the text; the property resolves it, and writing that writes the attribute
    assertType<Equal<ReturnType<typeof href>, string | null>>(true);
    function href() { return link.getAttribute("href"); }
    expect(href()).toBe("/x");
    const cell = input({ type: "text", readOnly: true, maxLength: 5, value: "x", ariaLabel: "Name" });
    expect([cell.getAttribute("readonly") satisfies "", cell.getAttribute("maxlength") satisfies "5"]).toEqual(["", "5"]);
    // Set as a property, so the attribute isn't known
    assertType<Equal<ReturnType<typeof value>, string | null>>(true);
    function value() { return cell.getAttribute("value"); }
    const more = details({ open: true });
    assertType<Equal<ReturnType<typeof open>, string | null>>(true);
    function open() { return more.getAttribute("open"); }
    expect([typeof value, typeof open]).toEqual(["function", "function"]);
    const empty = div({ class: "" });
    expect(empty.getAttribute("class") satisfies null).toBeNull();
    const set = div({ class: ["a", "b"] });
    assertType<Equal<ReturnType<typeof classes>, string | null>>(true);
    function classes() { return set.getAttribute("class"); }
    expect(classes()).toBe("a b");
  });

  test("an attribute whose property can be written over isn't claimed to stay", () => {
    const pic = img({ src: "/a.png", alt: "", width: 100 });
    const read = () => [pic.getAttribute("src"), pic.getAttribute("width")] as const;
    assertType<Equal<ReturnType<typeof read>, readonly [string | null, string | null]>>(true);
    pic.src = "/b.png";
    pic.width = 200;
    expect(read()).toEqual(["/b.png", "200"]);
    // What the property keeps, the attribute keeps
    pic.getAttribute("alt") satisfies "";
    const area = main({ ariaBusy: false });
    area.getAttribute("aria-busy") satisfies "false";
    assertType<Equal<typeof area.ariaBusy, "false">>(true);
    // @ts-expect-error - the props say it isn't busy
    if (false) area.ariaBusy = "true";
  });

  test("setAttribute doesn't contradict the props", () => {
    const shown = $(Mut(true));
    const el = div({ id: "x", inert: shown, title: wide });
    el.setAttribute("lang", "en");
    el.removeAttribute("lang");
    el.setAttribute("title", "other");
    el.removeAttribute("title");
    el.removeAttribute("inert"); // a signal may turn it off, so it may be off
    expect(el.toggleAttribute("inert")).toBe(true);
    expect(el.toggleAttribute("data-new")).toBe(true);
    el.setAttribute("id", "x");
    // @ts-expect-error - the props say "x"
    if (false) el.setAttribute("id", "other");
    // @ts-expect-error - and that it is there
    if (false) el.removeAttribute("id");
    // @ts-expect-error
    if (false) el.toggleAttribute("id");
    expect(el.id).toBe("x");
  });

  test("dataset reads the data-* props", () => {
    const el = li({ "data-id": 5, "data-row-id": `r-${row}`, "data-a-2": "x", "data-on": true, "data-off": false, id: "x" });
    expect([
      el.dataset.id satisfies "5", el.dataset.rowId satisfies `r-${number}`, el.dataset["a-2"] satisfies "x",
      el.dataset.on satisfies "", el.dataset.off satisfies undefined,
    ]).toEqual(["5", "r-3", "x", "", undefined]);
    assertType<Equal<(typeof el.dataset)["other"], string | undefined>>(true);
    // @ts-expect-error - the props say "5"
    if (false) el.dataset.id = "6";
  });

  test("SVG attributes, by the names SVG gives them", () => {
    svg({ viewBox: "0 0 9 9", ariaLabel: "Chart" }, () => {
      const dot = circle({ r: 4, strokeWidth: 2, "fill-opacity": 0.5, id: "dot", class: "big" });
      expect([
        dot.getAttribute("r") satisfies "4", dot.getAttribute("stroke-width") satisfies "2", dot.getAttribute("fill-opacity") satisfies "0.5",
        dot.getAttribute("id") satisfies "dot", dot.getAttribute("class") satisfies "big",
      ]).toEqual(["4", "2", "0.5", "dot", "big"]);
      // @ts-expect-error - the props say 4
      if (false) dot.setAttribute("r", "5");
    });
    const chart = svg({ viewBox: "0 0 9 9", ariaLabel: "Chart" });
    expect([chart.getAttribute("viewBox") satisfies "0 0 9 9", chart.getAttribute("aria-label") satisfies "Chart"]).toEqual(["0 0 9 9", "Chart"]);
  });
});
