/**
 * What an element's type says about the values it was created with, held to
 * what the DOM returns: `test:types` checks the types, `bun test` the DOM.
 */
import { describe, expect, test } from "bun:test";
import { $, Mut, type Signal } from "../reactivity/reactivity";
import { Each } from "../control/control";
import { circle, g, svg, text as svgText } from "../svg/svg";
import type { ClassList } from "./class-names";
import { a, button, canvas, details, div, img, input, label, li, main, option, p, select, textarea, ul } from "./elements";

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2 ? true : false;
const assertType = <T extends true>(_: T): void => {};
/** The names `contains()` takes, when a signal decides them. */
type Names<E> = E extends { classList: { contains(token: infer N): boolean } } ? N : never;
/** The names `add()` takes, when a signal decides them. */
type Switchable<E> = E extends { classList: { add(...tokens: (infer N)[]): void } } ? N : never;
/** Whether an element's classes are free: `classList` takes any name. */
type IsFree<E> = E extends { classList: infer C } ? Equal<C, ClassList> : false;

const row = 3 as number;
const wide = "from a server" as string;

describe("classes", () => {
  test("a string is where the element starts: its classes change as in the DOM", () => {
    main({ class: "main old", id: "maain" }, (el) => {
      expect(el.id === "maain" && el.classList.contains("main")).toBe(true);
      el.classList.add("super");
      el.classList.remove("old");
      expect(el.className).toBe("main super");
      expect(el.classList.contains("super")).toBe(true);
      expect(el.classList.toggle("open")).toBe(true);
      expect(el.classList.replace("open", "closed")).toBe(true);
      expect(el.getAttribute("class")).toBe("main super closed");
      el.className = "other";
      expect(el.classList.contains("main")).toBe(false);
      // @ts-expect-error - a class is a string
      if (false) el.classList.add(5);
    });
    const el = div({ class: "card  big" });
    assertType<IsFree<typeof el>>(true);
    assertType<Equal<typeof el.className, string>>(true);
    expect(el.className).toBe("card  big");
    expect(el.classList.contains("big")).toBe(true);
  });

  test("a pattern is suggested, and in a signal it takes every name that fits it", () => {
    const el = li({ class: `item-${row}` });
    assertType<IsFree<typeof el>>(true);
    expect(el.classList.contains("item-3")).toBe(true);
    expect(el.classList.contains("item-1")).toBe(false);
    expect(el.classList.contains(`item-${row}`)).toBe(true);

    const at = $(Mut(row));
    const bound = li({ class: $(() => `item-${at.value}` as const) });
    assertType<Equal<Names<typeof bound>, `item-${number}`>>(true);
    expect(bound.classList.contains("item-3")).toBe(true);
    // @ts-expect-error - not a number
    expect(bound.classList.contains("item-x")).toBe(false);
    // @ts-expect-error - misspelled
    expect(bound.classList.contains("itm-1")).toBe(false);

    const kind = "tip" as "note" | "tip";
    const callout = div({ class: `callout callout-${kind}` });
    assertType<IsFree<typeof callout>>(true);
    expect(callout.classList.contains("callout-tip")).toBe(true);
  });

  test("an array suggests its names, patterns included", () => {
    const el = li({ class: ["item", `item-${row}`] });
    assertType<IsFree<typeof el>>(true);
    el.classList.remove(`item-${row}`);
    el.classList.add("item-4");
    expect(el.className).toBe("item item-4");
    expect(el.classList.replace("item-4", "item-5")).toBe(true);
    expect(el.classList.toggle("open")).toBe(true);
  });

  test("an array leaves out what isn't a string", () => {
    const done = false as boolean;
    const el = li({ class: ["item", done && "done", null, undefined, !done && "todo"] });
    assertType<IsFree<typeof el>>(true);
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

  test("a class name isn't empty and has no spaces: the browser throws at one", () => {
    const el = div({ class: "card" });
    const both = "big wide" as const;
    // Only the types are tested: happy-dom takes them
    if (false) {
      // @ts-expect-error - no class is empty
      el.classList.add("");
      // @ts-expect-error - two names in one text
      el.classList.add("big wide");
      // @ts-expect-error - the same, from a const
      el.classList.remove("card", both);
      // @ts-expect-error - no class is empty
      el.classList.toggle("");
      // @ts-expect-error - two names in one text
      el.classList.replace("card", "big wide");
      // @ts-expect-error - no element has a class with a space
      el.classList.contains("card big");
    }
    el.classList.add(...["big", "wide"], `item-${row}`, wide.slice(0, 4));
    expect(el.className).toBe("card big wide item-3 from");
    // Asking for no name at all doesn't throw
    expect(el.classList.contains("")).toBe(false);
  });

  test("an object takes any name, and is the signal's when one decides a name", () => {
    const el = div({ class: { card: true, open: false } });
    assertType<IsFree<typeof el>>(true);
    expect(el.classList.contains("open")).toBe(false);
    expect(el.classList.toggle("open")).toBe(true);
    expect(el.className).toBe("card open");
    el.classList.add("closed");
    expect(el.className).toBe("card open closed");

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
    assertType<IsFree<typeof byName>>(true);
    const byList = div({ classList: ["zed", "why"] });
    assertType<IsFree<typeof byList>>(true);
    expect(byList.className).toBe("zed why");
    const text = p("Hi", { class: "note" });
    assertType<IsFree<typeof text>>(true);
    const save = button("Save", { class: "primary" }, () => {});
    assertType<IsFree<typeof save>>(true);
    const link = a("/x", "X", { class: "nav" });
    assertType<IsFree<typeof link>>(true);
  });

  test("items of a list keep their pattern", () => {
    const seen: string[] = [];
    ul(() => {
      Each(() => [1, 2], (n) => {
        li({ class: `item-${n}` }, (el) => {
          assertType<IsFree<typeof el>>(true);
          if (el.classList.contains("item-2")) seen.push(el.className);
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
      assertType<Equal<typeof o.value, string>>(true);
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
    assertType<Equal<typeof picture.alt, string>>(true);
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
      assertType<IsFree<typeof dot>>(true);
      expect(dot.id).toBe("dot-3");
      expect(dot.classList.contains("big")).toBe(true);
      dot.classList.add("small");
      dot.classList.remove("big");
      expect(dot.getAttribute("class")).toBe("dot small");
      const same: SVGCircleElement = dot;
      const label = svgText({ class: "label" }, "A");
      assertType<IsFree<typeof label>>(true);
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
  test("a value is where an attribute starts: code may change it or take it off", () => {
    const save = button("Save", { id: "save", type: "submit", title: "Save it", disabled: true, tabIndex: 0, ariaLabel: "Save", "data-state": "idle" });
    save.setAttribute("title", "Saved");
    save.setAttribute("aria-label", "Saved");
    save.removeAttribute("disabled");
    expect(save.toggleAttribute("hidden")).toBe(true);
    save.type = "button";
    save.tabIndex = -1;
    save.dataset.state = "done";
    expect(save.outerHTML).toBe('<button id="save" type="button" title="Saved" tabindex="-1" aria-label="Saved" data-state="done" hidden="">Save</button>');
    save.ariaLabel = "Again"; // happy-dom doesn't write the attribute, as browsers do
    save.title = "";
    delete save.dataset.state;
    expect([save.ariaLabel, save.title, save.hasAttribute("data-state")]).toEqual(["Again", "", false]);
    // @ts-expect-error - not a type a button has
    if (false) save.type = "sumbit";
    // @ts-expect-error - the id stays
    if (false) save.id = "other";
    // @ts-expect-error - under its attribute's name too
    if (false) save.setAttribute("id", "other");
  });

  test("what a signal decides is the signal's", () => {
    const label = $(Mut("Open" as "Open" | "Close"));
    const el = button({ ariaLabel: label, title: label, "data-now": label, type: "button" }, () => {});
    assertType<Equal<typeof el.title, "Open" | "Close">>(true);
    assertType<Equal<typeof el.dataset.now, "Open" | "Close">>(true);
    label.value = "Close";
    expect([el.getAttribute("aria-label") satisfies "Open" | "Close", el.title, el.dataset.now]).toEqual(["Close", "Close", "Close"]);
    // @ts-expect-error - the signal would write over it
    if (false) el.setAttribute("aria-label", "Shut");
    // @ts-expect-error
    if (false) el.title = "Shut";
    // @ts-expect-error
    if (false) el.dataset.now = "Shut";
    // @ts-expect-error - nor does it ever give none
    if (false) el.removeAttribute("title");
  });

  test("getAttribute reads what the props wrote", () => {
    const busy = $(Mut(true));
    const note = $(Mut(null as "a" | "b" | null));
    const el = main({
      id: "maain", class: "main", tabIndex: -1, hidden: true, inert: false, draggable: false, ariaBusy: busy, ariaLabel: "Files",
      "aria-live": "polite", "data-row": `r-${row}`, title: note, lang: "en", contentEditable: "true",
    });
    const read = [
      el.getAttribute("id") satisfies "maain", el.getAttribute("class") satisfies string | null, el.getAttribute("tabindex"),
      el.getAttribute("hidden"), el.getAttribute("inert"), el.getAttribute("draggable"),
      el.getAttribute("aria-busy") satisfies "true" | "false", el.getAttribute("aria-label"),
      el.getAttribute("aria-live"), el.getAttribute("data-row"),
      el.getAttribute("title") satisfies string | null, el.getAttribute("contenteditable"),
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
    expect(l.getAttribute("for")).toBe("email");
    const field = $(Mut("a" as "a" | "b"));
    expect(label({ htmlFor: field, textContent: "A" }).getAttribute("for") satisfies "a" | "b").toBe("a");
    const link = a({ href: "/x", textContent: "X" });
    // The attribute has the text; the property resolves it, and writing that writes the attribute
    assertType<Equal<ReturnType<typeof href>, string | null>>(true);
    function href() { return link.getAttribute("href"); }
    expect(href()).toBe("/x");
    const cell = input({ type: "text", readOnly: true, maxLength: 5, value: "x", ariaLabel: "Name" });
    expect([cell.getAttribute("readonly"), cell.getAttribute("maxlength")]).toEqual(["", "5"]);
    // Set as a property, so the attribute isn't known
    assertType<Equal<ReturnType<typeof value>, string | null>>(true);
    function value() { return cell.getAttribute("value"); }
    const more = details({ open: true });
    assertType<Equal<ReturnType<typeof open>, string | null>>(true);
    function open() { return more.getAttribute("open"); }
    expect([typeof value, typeof open]).toEqual(["function", "function"]);
    const empty = div({ class: "" });
    expect(empty.getAttribute("class") satisfies string | null).toBeNull();
    // What a signal of strings decides is what it can give
    const on = $(Mut(true));
    const bound = div({ class: $(() => (on.value ? "a b" : "")) });
    assertType<Equal<ReturnType<typeof text>, "a b" | null>>(true);
    function text() { return bound.getAttribute("class"); }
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
    // Nor when a signal gives it: the property resolves an address
    const from = $(Mut("/a.png" as "/a.png" | "/b.png"));
    const bound = img({ src: from, alt: "" });
    const address = () => bound.getAttribute("src");
    assertType<Equal<ReturnType<typeof address>, string | null>>(true);
    expect(address()).toBe("/a.png");
    // What the property keeps, the attribute keeps
    const busy = $(Mut(false));
    const area = main({ ariaBusy: busy });
    area.getAttribute("aria-busy") satisfies "true" | "false";
    assertType<Equal<typeof area.ariaBusy, "true" | "false">>(true);
    // @ts-expect-error - not what a signal of booleans gives
    if (false) area.ariaBusy = "mixed";
  });

  test("an id can't be changed or taken off", () => {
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
      el.dataset.id, el.dataset.rowId, el.dataset["a-2"], el.dataset.on, el.dataset.off,
    ]).toEqual(["5", "r-3", "x", "", undefined]);
    assertType<Equal<(typeof el.dataset)["other"], string | undefined>>(true);
    assertType<Equal<typeof el.dataset.rowId, string | undefined>>(true);
    el.dataset.id = "6";
    expect(el.getAttribute("data-id")).toBe("6");
  });

  test("SVG attributes, by the names SVG gives them", () => {
    svg({ viewBox: "0 0 9 9", ariaLabel: "Chart" }, () => {
      const dot = circle({ r: 4, strokeWidth: 2, "fill-opacity": 0.5, id: "dot", class: "big" });
      expect([
        dot.getAttribute("r"), dot.getAttribute("stroke-width"), dot.getAttribute("fill-opacity"),
        dot.getAttribute("id") satisfies "dot", dot.getAttribute("class") satisfies string | null,
      ]).toEqual(["4", "2", "0.5", "dot", "big"]);
      dot.setAttribute("r", "5");
      dot.removeAttribute("stroke-width");
      expect([dot.getAttribute("r"), dot.getAttribute("stroke-width")]).toEqual(["5", null]);
      // @ts-expect-error - the id stays
      if (false) dot.setAttribute("id", "other");
      const fill = $(Mut("red" as "red" | "blue"));
      const bound = circle({ r: 4, fill });
      expect(bound.getAttribute("fill") satisfies "red" | "blue").toBe("red");
      // @ts-expect-error - the signal would write over it
      if (false) bound.setAttribute("fill", "green");
    });
    const chart = svg({ viewBox: "0 0 9 9", ariaLabel: "Chart" });
    expect([chart.getAttribute("viewBox"), chart.getAttribute("aria-label")]).toEqual(["0 0 9 9", "Chart"]);
  });
});
