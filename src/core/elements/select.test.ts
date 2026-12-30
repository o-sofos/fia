import { describe, expect, test } from "bun:test";
import { Window } from "happy-dom";
import { $, batch, Each, Mut, hydrate, option, optgroup, resource, select, Show, Match, type WritableSignal } from "../mod";
import { renderToString, renderToStringAsync } from "../server/server";
import { fire, render } from "../../testing/mod";

const sizes = ["s", "m", "l"];
const options = (): void => { for (const s of sizes) option(s, { value: s }); };
/** Until the select has seen its options change. */
const settled = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe("select({ value })", () => {
  test("shows a static value, not the first option", () => {
    const ui = render(() => select({ ariaLabel: "Size", value: "m" }, options));
    expect(ui.get("select").value).toBe("m");
  });

  test("shows a signal's value and follows it", () => {
    const size = $(Mut("l"));
    const ui = render(() => select({ ariaLabel: "Size", value: size }, options));
    const el = ui.get("select");
    expect(el.value).toBe("l");
    size.value = "s";
    expect(el.value).toBe("s");
    ui.dispose();
    size.value = "m";
    expect(el.value).toBe("s");
  });

  test("finds options in an optgroup, and options without a value prop", () => {
    const ui = render(() => select({ ariaLabel: "Fruit", value: "Pear" }, () => {
      option("Apple");
      optgroup({ label: "More" }, () => { option("Plum"); option("Pear"); });
    }));
    expect(ui.get("select").selectedIndex).toBe(2);
  });

  test("wins over an option's selected, and shows nothing when no option has the value", () => {
    const size = $(Mut("s"));
    const ui = render(() => select({ ariaLabel: "Size", value: size }, () => {
      option("s", { value: "s" });
      option("m", { value: "m", selected: true });
    }));
    expect(ui.get("select").value).toBe("s");
    size.value = "xl";
    expect(ui.get("select").selectedIndex).toBe(-1);
  });

  test("without value, an option's selected still decides", () => {
    const ui = render(() => select({ ariaLabel: "Size" }, () => {
      option("s", { value: "s" });
      option("m", { value: "m", selected: true });
    }));
    expect(ui.get("select").value).toBe("m");
  });

  test("picks the option when it is rendered later", async () => {
    const state = $({ list: [] as string[] }, "list");
    const ui = render(() => select({ ariaLabel: "Size", value: "m" }, () => {
      Each(() => state.list, (s) => { option(s, { value: s }); });
    }));
    state.list = sizes;
    await settled();
    expect(ui.get("select").value).toBe("m");
  });

  test("a value and its option can arrive in one batch", async () => {
    const size = $(Mut("s"));
    const more = $(Mut(false));
    const ui = render(() => select({ ariaLabel: "Size", value: size }, () => {
      options();
      Show(more, () => { option("xl", { value: "xl" }); });
    }));
    batch(() => { size.value = "xl"; more.value = true; });
    await settled();
    expect(ui.get("select").value).toBe("xl");
  });

  test("keeps what the user picked when the options change", async () => {
    const more = $(Mut(false));
    const ui = render(() => select({ ariaLabel: "Size", value: "s" }, () => {
      options();
      Show(more, () => { option("xl", { value: "xl" }); });
    }));
    const el = ui.get("select");
    fire.change(el, "l");
    more.value = true;
    await settled();
    expect(el.value).toBe("l");
  });

  test("picks an option that gets the value from a signal", async () => {
    const second = $(Mut("x"));
    const ui = render(() => select({ ariaLabel: "Size", value: "m" }, () => {
      option("First", { value: "s" });
      option("Second", { value: second });
    }));
    second.value = "m";
    await settled();
    expect(ui.get("select").selectedIndex).toBe(1);
  });

  test("picks an option whose text, which is its value, becomes the value", async () => {
    const second = $(Mut("…"));
    const ui = render(() => select({ ariaLabel: "Size", value: "Medium" }, () => {
      option("Small");
      option(second);
    }));
    second.value = "Medium";
    await settled();
    expect(ui.get("select").selectedIndex).toBe(1);
  });

  test("shows nothing when the option it shows gets another value", async () => {
    const first = $(Mut("s"));
    const size = $(Mut("s"));
    const ui = render(() => select({ ariaLabel: "Size", value: size }, () => {
      option("First", { value: first });
      option("Second", { value: "m" });
    }));
    first.value = "xs";
    await settled();
    expect(ui.get("select").selectedIndex).toBe(-1);
  });

  test("keeps the option the user picked when its value changes", async () => {
    const german = $(Mut(false));
    const ui = render(() => select({ ariaLabel: "Size", value: "Small" }, () => {
      option($(() => (german.value ? "Klein" : "Small")));
      option($(() => (german.value ? "Groß" : "Large")));
    }));
    const el = ui.get("select");
    fire.change(el, "Large");
    german.value = true;
    await settled();
    expect(el.value).toBe("Groß");
  });

  test("a new value from the signal wins over what the user picked", async () => {
    const size = $(Mut("s"));
    const more = $(Mut(false));
    const ui = render(() => select({ ariaLabel: "Size", value: size }, () => {
      options();
      Show(more, () => { option("xl", { value: "xl" }); });
    }));
    fire.change(ui.get("select"), "l");
    size.value = "m";
    more.value = true;
    await settled();
    expect(ui.get("select").value).toBe("m");
  });

  test("a list box of several choices keeps them when the options change", async () => {
    const more = $(Mut(false));
    const ui = render(() => select({ ariaLabel: "Sizes", multiple: true, value: "s" }, () => {
      options();
      Show(more, () => { option("xl", { value: "xl" }); });
    }));
    const el = ui.get("select");
    el.options[2]!.selected = true;
    el.dispatchEvent(new Event("change", { bubbles: true }));
    more.value = true;
    await settled();
    expect(Array.from(el.selectedOptions, (o) => o.value)).toEqual(["s", "l"]);
  });
});

describe("select({ value }) from the server", () => {
  const component = (size: WritableSignal<string>) => () =>
    select({ ariaLabel: "Size", value: size, onchange: (e) => (size.value = e.currentTarget.value) }, options);

  test("the HTML marks the option", () => {
    const html = renderToString(component($(Mut("m"))), { window: new Window() });
    expect(html).toContain('<option value="m" selected="">m</option>');
    expect(html.split("selected").length).toBe(2);
  });

  test("the HTML marks an option with selected", () => {
    const html = renderToString(() => select({ ariaLabel: "Size" }, () => {
      option("s", { value: "s" });
      option("m", { value: "m", selected: true });
    }), { window: new Window() });
    expect(html).toContain('<option value="m" selected="">');
  });

  test("the HTML marks an option that loaded later", async () => {
    const html = await renderToStringAsync(() => {
      const list = resource(() => Promise.resolve(sizes));
      select({ ariaLabel: "Size", value: "m" }, () => {
        Match(list, "status", { loading: () => {}, ready: options, error: () => {} });
      });
    }, { window: new Window() });
    expect(html).toContain('<option value="m" selected="">');
  });

  test("hydrating shows the value and adopts the options", () => {
    const target = document.createElement("div");
    document.body.appendChild(target);
    target.innerHTML = renderToString(component($(Mut("m"))), { window: new Window() });
    const before = target.querySelector("select")!;
    hydrate(component($(Mut("m"))), target);
    const el = target.querySelector("select")!;
    expect(el).toBe(before);
    expect(el.value).toBe("m");
    expect(target.querySelectorAll("option")).toHaveLength(3);
  });

  test("hydrating keeps what the user picked before the script ran, and reports it", () => {
    const target = document.createElement("div");
    document.body.appendChild(target);
    target.innerHTML = renderToString(component($(Mut("m"))), { window: new Window() });
    target.querySelector("select")!.value = "l";
    const size = $(Mut("m"));
    hydrate(component(size), target);
    expect(target.querySelector("select")!.value).toBe("l");
    expect(size.value).toBe("l");
  });
});
