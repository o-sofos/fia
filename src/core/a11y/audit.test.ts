import { describe, expect, test } from "bun:test";
import { audit, accessibleName, contrastRatio, A11Y_RULES, type AuditOptions } from "./audit";
import {
  a, b, button, dd, dialog, div, dl, dt, form, h1, h2, h4, header, iframe, img, input, kbd, label, li, main, nav, option, p,
  section, select, span, table, tbody, td, textarea, th, thead, tr, track, ul, video,
} from "../elements/elements";
import { circle as svgCircle, svg, text as svgText } from "../svg/svg";
import { render } from "../../testing/mod";

/** Render `ui` and return the codes the audit reports for it. */
function codes(ui: () => unknown, options?: AuditOptions): string[] {
  const view = render(ui);
  try {
    return audit(view.container, options).map((v) => v.code);
  } finally {
    view.dispose();
  }
}

/** Run the audit over the whole document, with `setup` applied to it. */
function pageCodes(setup: (doc: Document) => void, options?: AuditOptions): string[] {
  const doc = document.implementation.createHTMLDocument("Page");
  doc.title = "Page";
  doc.documentElement.lang = "en";
  const mainEl = doc.createElement("main");
  const h1El = doc.createElement("h1");
  h1El.textContent = "Hello";
  mainEl.appendChild(h1El);
  doc.body.appendChild(mainEl);
  setup(doc);
  return audit(doc, options).map((v) => v.code);
}

describe("audit: rule table", () => {
  test("every rule has a unique code and id, in W2xx", () => {
    const codeSet = new Set(A11Y_RULES.map((r) => r.code));
    const idSet = new Set(A11Y_RULES.map((r) => r.id));
    expect(codeSet.size).toBe(A11Y_RULES.length);
    expect(idSet.size).toBe(A11Y_RULES.length);
    for (const r of A11Y_RULES) expect(r.code).toMatch(/^W2\d\d$/);
  });

  test("an accessible page has no violations", () => {
    expect(
      codes(() =>
        main(() => {
          h1("Settings");
          nav({ "aria-label": "Sections" }, () => ul(() => li(() => a("/profile", "Profile"))));
          img({ src: "/me.png", alt: "Your avatar" });
          label(() => {
            span("Email");
            input({ type: "email", autocomplete: "email" });
          });
          button("Save", () => {});
        }),
      ),
    ).toEqual([]);
  });

  test("messages carry the code, element, fix, WCAG criterion and docs link", () => {
    const view = render(() => img({ src: "/logo.png" } as never));
    const [v] = audit(view.container);
    view.dispose();
    expect(v!.code).toBe("W201");
    expect(v!.rule).toBe("img-alt");
    expect(v!.wcag).toBe("1.1.1");
    expect(v!.message).toContain("[Fia W201]");
    expect(v!.message).toContain('<img src="/logo.png">');
    expect(v!.message).toContain('alt: ""');
    expect(v!.message).toContain("(WCAG 1.1.1)");
    expect(v!.message).toContain("#/errors#w201");
  });
});

describe("audit: text alternatives", () => {
  test("W201: img without alt; decorative alt=\"\" is fine", () => {
    expect(codes(() => img({ src: "/a.png" } as never))).toEqual(["W201"]);
    expect(codes(() => img({ src: "/a.png", alt: "" }))).toEqual([]);
    expect(codes(() => img({ src: "/a.png", "aria-label": "Chart" } as never))).toEqual([]);
  });

  test("W201: role=img and image inputs need a name", () => {
    expect(codes(() => span({ role: "img" } as never))).toEqual(["W201"]);
    expect(codes(() => span({ role: "img", "aria-label": "4 stars" }))).toEqual([]);
    // @ts-expect-error the types reject it too
    expect(codes(() => input({ type: "image", src: "/go.png" }))).toEqual(["W201"]);
    expect(codes(() => input({ type: "image", src: "/go.png", alt: "Search" }))).toEqual([]);
  });

  test("W201: a drawing is hidden, named, or part of a control", () => {
    const dot = () => svgCircle({ cx: 4, cy: 4, r: 4 });
    expect(codes(() => svg({ viewBox: "0 0 8 8" }, dot))).toEqual(["W201"]);
    expect(codes(() => svg({ viewBox: "0 0 8 8", ariaHidden: true }, dot))).toEqual([]);
    expect(codes(() => svg({ viewBox: "0 0 8 8", role: "img", ariaLabel: "Online" }, dot))).toEqual([]);
    expect(codes(() => svg({ viewBox: "0 0 8 8" }, () => { svgText({ x: 0, y: 4 }, "42%"); }))).toEqual([]);
    expect(codes(() => button({ ariaLabel: "Close" }, () => svg({ viewBox: "0 0 8 8" }, dot)))).toEqual([]);
  });

  test("W201: hidden images are skipped", () => {
    expect(codes(() => div({ hidden: true }, () => img({ src: "/a.png" } as never)))).toEqual([]);
    expect(codes(() => div({ "aria-hidden": "true" }, () => img({ src: "/a.png" } as never)))).toEqual([]);
  });

  test("W202: file names and placeholders as alt text", () => {
    expect(codes(() => img({ src: "/a.png", alt: "IMG_2041.jpg" }))).toEqual(["W202"]);
    expect(codes(() => img({ src: "/a.png", alt: "image" }))).toEqual(["W202"]);
    expect(codes(() => img({ src: "/a.png", alt: "Team photo at the 2025 offsite" }))).toEqual([]);
  });
});

describe("audit: names and labels", () => {
  test("W203: buttons need a name", () => {
    expect(codes(() => button({}))).toEqual(["W203"]);
    expect(codes(() => button(() => img({ src: "/x.svg", alt: "" })))).toEqual(["W203"]);
    expect(codes(() => button("Save"))).toEqual([]);
    expect(codes(() => button({ "aria-label": "Close" }))).toEqual([]);
    expect(codes(() => button(() => img({ src: "/x.svg", alt: "Close" })))).toEqual([]);
    expect(codes(() => input({ type: "submit" }))).toEqual([]);
    expect(codes(() => div({ role: "button", tabIndex: 0 }))).toEqual(["W203"]);
  });

  test("W203: aria-labelledby names a button", () => {
    expect(
      codes(() => {
        span("Delete file", { id: "t" });
        button({ "aria-labelledby": "t" });
      }),
    ).toEqual([]);
  });

  test("W204: links need a name", () => {
    expect(codes(() => a({ href: "/home" }))).toEqual(["W204"]);
    expect(codes(() => a("/home", "Home"))).toEqual([]);
    expect(codes(() => a({ href: "/home" }, () => img({ src: "/logo.svg", alt: "Acme home" })))).toEqual([]);
    expect(codes(() => a({}))).toEqual([]); // no href: not a link
  });

  test("W205: form fields need a label, and a placeholder isn't one", () => {
    expect(codes(() => input({ type: "text" }))).toEqual(["W205"]);
    const view = render(() => input({ placeholder: "Email" }));
    const [v] = audit(view.container);
    view.dispose();
    expect(v!.code).toBe("W205");
    expect(v!.message).toContain("placeholder doesn't count");
    expect(codes(() => select(() => option("A")))).toEqual(["W205"]);
    expect(codes(() => textarea())).toEqual(["W205"]);
  });

  test("W205: label[for], wrapping label, aria-label and title all label a field", () => {
    expect(
      codes(() => {
        label("Email", { htmlFor: "e" });
        input({ id: "e" });
      }),
    ).toEqual([]);
    expect(codes(() => label(() => { span("Name"); input(); }))).toEqual([]);
    expect(codes(() => input({ "aria-label": "Search" }))).toEqual([]);
    expect(codes(() => input({ title: "Search" }))).toEqual([]);
    expect(codes(() => input({ type: "hidden" }))).toEqual([]);
  });

  test("W206: iframes need a title", () => {
    // @ts-expect-error the types reject it too
    expect(codes(() => iframe({ src: "/map" }))).toEqual(["W206"]);
    expect(codes(() => iframe({ src: "/map", title: "Office map" }))).toEqual([]);
  });

  test("W232: dialogs and custom widgets need a name", () => {
    expect(codes(() => dialog({ open: true }, () => p("Hi")))).toEqual(["W232"]);
    expect(codes(() => dialog({ open: true, "aria-label": "Settings" }, () => p("Hi")))).toEqual([]);
    expect(codes(() => div({ role: "slider", tabIndex: 0, "aria-valuenow": 3 } as never))).toEqual(["W232"]);
    expect(
      codes(() => {
        h2("Delete?", { id: "dt" });
        div({ role: "alertdialog", "aria-labelledby": "dt" });
      }),
    ).toEqual([]);
  });

  test("W233: the accessible name contains the visible label", () => {
    // The docs site's brand link, before the fix
    expect(
      codes(() =>
        a({ href: "#/", "aria-label": "Fia home" }, () => {
          span("fia");
          span("v0.8.1");
        }),
      ),
    ).toEqual(["W233"]);
    expect(codes(() => button({ "aria-label": "Submit order" }, () => span("Buy now")))).toEqual(["W233"]);
    expect(codes(() => input({ type: "submit", value: "Send", "aria-label": "Post" }))).toEqual(["W233"]);
    // The docs site's search button: its shortcut hint is on screen too
    expect(codes(() => button({ "aria-label": "Search the docs" }, () => { span("Search"); kbd("Ctrl K"); }))).toEqual(["W233"]);
    expect(
      codes(() => {
        span("Remove", { id: "rm" });
        button({ "aria-labelledby": "rm" }, () => span("Delete"));
      }),
    ).toEqual(["W233"]);
  });

  test("W233: names that contain the visible label pass", () => {
    // Visible text at the start, extended with context
    expect(codes(() => a({ href: "/r", "aria-label": "Read more about pricing" }, () => span("Read more")))).toEqual([]);
    // Case, punctuation and inline tags don't matter
    expect(codes(() => button({ "aria-label": "Save draft" }, () => { b("S"); span("ave"); }))).toEqual([]);
    expect(codes(() => button({ "aria-label": "Next: page 2" }, () => span("Next page 2")))).toEqual([]);
    // Symbols and single characters aren't text labels
    expect(codes(() => button({ "aria-label": "Close dialog" }, () => span("×")))).toEqual([]);
    // A shortcut hint is visible text: name the control by its content and declare the keys
    expect(codes(() => button({ "aria-keyshortcuts": "Control+K" }, () => { span("Search"); kbd("Ctrl K"); }))).toEqual([]);
    expect(codes(() => button({ "aria-label": "Next" }, () => span("›")))).toEqual([]);
    // Naming itself together with a heading
    expect(codes(() => { h2("Report", { id: "rep" }); a({ id: "more", href: "/r", "aria-labelledby": "more rep" }, () => span("Read more")); })).toEqual([]);
    // Hidden text isn't visible; a checkbox's value isn't a label; no aria-label, nothing to compare
    expect(codes(() => button({ "aria-label": "Menu" }, () => { span("Menu"); span("open", { hidden: true }); }))).toEqual([]);
    expect(codes(() => input({ type: "checkbox", "aria-label": "Subscribe" }))).toEqual([]);
    expect(codes(() => button("Save"))).toEqual([]);
  });

  test("accessibleName follows accname order", () => {
    const view = render(() => {
      button({ "aria-label": "Close" }, () => span("×"));
      button(() => {
        span("★", { "aria-hidden": "true" });
        span("Favourite");
      });
      input({ placeholder: "Search" });
    });
    const [close, fav, search] = view.all("button, input");
    expect(accessibleName(close!)).toBe("Close");
    expect(accessibleName(fav!)).toBe("Favourite");
    expect(accessibleName(search!)).toBe("Search");
    view.dispose();
  });
});

describe("audit: page-level rules", () => {
  test("whole-document rules don't run on a subtree", () => {
    expect(codes(() => div("Hi"))).toEqual([]);
  });

  test("W207: <html lang> missing or invalid", () => {
    expect(pageCodes((d) => d.documentElement.removeAttribute("lang"))).toEqual(["W207"]);
    expect(pageCodes((d) => (d.documentElement.lang = "english!"))).toEqual(["W207"]);
    expect(pageCodes(() => {})).toEqual([]);
  });

  test("W208: invalid lang on an element", () => {
    expect(codes(() => p("Bonjour", { lang: "fr_FR" as string }))).toEqual(["W208"]);
    expect(codes(() => p("Bonjour", { lang: "fr-FR" }))).toEqual([]);
    expect(codes(() => p("Bonjour", { lang: "fr_FR" as string }), { level: "A" })).toEqual([]);
  });

  test("W209: no <title>", () => {
    expect(pageCodes((d) => (d.title = ""))).toEqual(["W209"]);
  });

  test("W227: zoom blocked by the viewport", () => {
    const viewport = (content: string) => (d: Document) => {
      const m = d.createElement("meta");
      m.name = "viewport";
      m.content = content;
      d.head.appendChild(m);
    };
    expect(pageCodes(viewport("width=device-width, user-scalable=no"))).toEqual(["W227"]);
    expect(pageCodes(viewport("width=device-width, maximum-scale=1"))).toEqual(["W227"]);
    expect(pageCodes(viewport("width=device-width, initial-scale=1"))).toEqual([]);
  });

  test("W228: timed refresh", () => {
    const refresh = (content: string) => (d: Document) => {
      const m = d.createElement("meta");
      m.httpEquiv = "refresh";
      m.content = content;
      d.head.appendChild(m);
    };
    expect(pageCodes(refresh("5; url=/next"))).toEqual(["W228"]);
    expect(pageCodes(refresh("0; url=/next"))).toEqual([]);
  });

  test("W231: no main landmark (best practice)", () => {
    const noMain = (d: Document) => {
      const m = d.querySelector("main")!;
      m.replaceWith(...m.childNodes);
    };
    expect(pageCodes(noMain)).toEqual(["W231"]);
    expect(pageCodes(noMain, { bestPractices: false })).toEqual([]);
  });

  test("W250: content outside every landmark (best practice)", () => {
    /** The ids of what is reported, with `before` and `after` the page's main content. */
    const strays = (before: string, after = ""): string[] => {
      const doc = document.implementation.createHTMLDocument("Page");
      doc.documentElement.lang = "en";
      doc.body.innerHTML = `${before}<main id="content"><h1>Hello</h1></main>${after}`;
      return audit(doc).filter((v) => v.code === "W250").map((v) => v.element.id);
    };
    expect(strays('<p id="a">Hi</p>', '<div id="b"><span><button>Go</button></span></div>')).toEqual(["a", "b"]);
    // Only the part that is outside, next to a landmark
    expect(strays('<div id="a"><nav><a href="/">Home</a></nav><p id="b">Hi</p><img alt="" src="/a.png"></div>')).toEqual(["b"]);
    expect(strays('<section id="a"><p>No name</p></section><section aria-label="News"><p>Named</p></section>')).toEqual(["a"]);
    expect(strays('<img id="a" src="/a.png" alt="A lake"><input type="hidden"><input id="b" aria-label="City">')).toEqual(["a", "b"]);
    expect(strays("", '<a id="a" href="#content">Back to the content</a>')).toEqual(["a"]);
    // Skip links, what pops up, what is announced, and what nobody reads
    expect(strays('<div><a href="#content">Skip to content</a></div>', '<dialog open aria-label="Sure?"><p>Really?</p></dialog><div role="tooltip">Tip</div><div popover>More</div>')).toEqual([]);
    expect(strays("", '<div role="status">Saved</div><output>3</output><div aria-live="polite"><p>Saved</p></div>')).toEqual([]);
    expect(strays('<div></div><p hidden>Later</p><div aria-hidden="true">x</div><script>1</script><noscript>No</noscript>')).toEqual([]);
    expect(strays("<header><p>Acme</p></header><nav>x</nav><aside>x</aside>", "<footer>x</footer>")).toEqual([]);
    // Without a main, W231 says it all; and a part of a page isn't judged as one
    const loose = (d: Document) => { d.body.innerHTML = "<h1>Hello</h1><p>Hi</p>"; };
    expect(pageCodes(loose)).toEqual(["W231"]);
    expect(codes(() => { p("x"); main(() => p("y")); })).toEqual([]);
    const beside = (d: Document) => { d.body.append("Hi"); };
    expect(pageCodes(beside)).toEqual(["W250"]);
    expect(pageCodes(beside, { bestPractices: false })).toEqual([]);
  });

  test("W234: no level-1 heading (best practice)", () => {
    const noH1 = (d: Document) => d.querySelector("h1")!.remove();
    expect(pageCodes(noH1)).toEqual(["W234"]);
    expect(pageCodes(noH1, { bestPractices: false })).toEqual([]);
    const ariaH1 = (d: Document) => {
      d.querySelector("h1")!.remove();
      const el = d.createElement("div");
      el.setAttribute("role", "heading");
      el.setAttribute("aria-level", "1");
      el.textContent = "Heading";
      d.querySelector("main")!.appendChild(el);
    };
    expect(pageCodes(ariaH1)).toEqual([]);
  });

  test("W235: more than one level-1 heading on the page (best practice)", () => {
    const twoH1 = (d: Document) => {
      const extra = d.createElement("h1");
      extra.textContent = "Second title";
      d.querySelector("main")!.appendChild(extra);
    };
    expect(pageCodes(twoH1)).toEqual(["W235"]);
    expect(pageCodes(twoH1, { bestPractices: false })).toEqual([]);
    const ariaH1 = (d: Document) => {
      const el = d.createElement("div");
      el.setAttribute("role", "heading");
      el.setAttribute("aria-level", "1");
      el.textContent = "Another";
      d.querySelector("main")!.appendChild(el);
    };
    expect(pageCodes(ariaH1)).toEqual(["W235"]);
    const hiddenH1 = (d: Document) => {
      const extra = d.createElement("h1");
      extra.textContent = "Hidden";
      extra.hidden = true;
      d.querySelector("main")!.appendChild(extra);
    };
    expect(pageCodes(hiddenH1)).toEqual([]);
  });

  test("W210: h2 before h1 on the whole page (best practice)", () => {
    const h2First = (d: Document) => {
      const m = d.querySelector("main")!;
      const sub = d.createElement("h2");
      sub.textContent = "Eyebrow";
      m.prepend(sub);
    };
    expect(pageCodes(h2First)).toEqual(["W210"]);
    expect(pageCodes(h2First, { bestPractices: false })).toEqual([]);
  });

  test("W222: a stylesheet that removes :focus outlines", () => {
    const css = (text: string) => (d: Document) => {
      const s = d.createElement("style");
      s.textContent = text;
      d.head.appendChild(s);
    };
    expect(pageCodes(css("button:focus { outline: none }"))).toEqual(["W222"]);
    expect(pageCodes(css("button:focus { outline: none; box-shadow: 0 0 0 3px blue }"))).toEqual([]);
    expect(pageCodes(css("button:focus:not(:focus-visible) { outline: none }"))).toEqual([]);
  });
});

describe("audit: structure", () => {
  test("W210: skipped heading levels (best practice)", () => {
    expect(codes(() => { h1("A"); h4("B"); })).toEqual(["W210"]);
    expect(codes(() => { h1("A"); h2("B"); h1("C"); h2("D"); })).toEqual([]);
    expect(codes(() => { h1("A"); h4("B"); }, { bestPractices: false })).toEqual([]);
  });

  test("W211: empty heading", () => {
    // @ts-expect-error empty headings are rejected by HeadingElementFactory too
    expect(codes(() => h2())).toEqual(["W211"]);
  });

  test("W212: list structure", () => {
    expect(codes(() => ul(() => div("x")))).toEqual(["W212"]);
    expect(codes(() => div(() => li("x")))).toEqual(["W212"]);
    expect(codes(() => dl(() => p("x")))).toEqual(["W212"]);
    expect(codes(() => dl(() => { dt("Term"); dd("Def"); }))).toEqual([]);
    expect(codes(() => ul(() => li("x")))).toEqual([]);
    // A ul with another role is not a list, and its li has no role to misplace
    expect(codes(() => ul({ role: "group", "aria-label": "Tools" }, () => li("x")))).toEqual([]);
  });

  test("W213: data tables need header cells", () => {
    expect(codes(() => table(() => tbody(() => tr(() => td("1")))))).toEqual(["W213"]);
    expect(
      codes(() =>
        table(() => {
          thead(() => tr(() => th("N", { scope: "col" })));
          tbody(() => tr(() => td("1")));
        }),
      ),
    ).toEqual([]);
    expect(codes(() => table({ role: "presentation" }, () => tbody(() => tr(() => td("1")))))).toEqual([]);
    expect(codes(() => table(() => tr(() => { th("N", { scope: "column" } as never); td("1"); })))).toEqual(["W213"]);
  });

  test("W214: duplicate ids", () => {
    expect(codes(() => { p("a", { id: "x" }); p("b", { id: "x" }); })).toEqual(["W214"]);
  });
});

describe("audit: ARIA", () => {
  test("W215: unknown role, unknown attribute, bad value", () => {
    expect(codes(() => div({ role: "buton" } as never))).toEqual(["W215"]);
    const el = render(() => div({ "aria-labeledby": "x" } as never));
    expect(audit(el.container).map((v) => v.code)).toEqual(["W215"]);
    el.dispose();
    expect(codes(() => button("B", { "aria-pressed": "yes" } as never))).toEqual(["W215"]);
    expect(codes(() => div("x", { role: "heading", "aria-level": "two" } as never))).toEqual(["W215"]);
    expect(codes(() => button("B", { "aria-pressed": "mixed" }))).toEqual([]);
  });

  test("W216: role without its required state", () => {
    expect(codes(() => div({ role: "checkbox", tabIndex: 0, "aria-label": "Agree" } as never))).toEqual(["W216"]);
    expect(codes(() => div({ role: "checkbox", tabIndex: 0, "aria-label": "Agree", "aria-checked": "false" }))).toEqual([]);
    expect(codes(() => input({ type: "checkbox", role: "checkbox", "aria-label": "Agree" }))).toEqual([]);
  });

  test("W217: references to ids that don't exist", () => {
    expect(codes(() => button("Go", { "aria-describedby": "nope" }))).toEqual(["W217"]);
    expect(codes(() => { label("Name", { htmlFor: "missing" }); })).toEqual(["W217"]);
    // A closed popup needn't be rendered; an open one must be
    expect(codes(() => button("Menu", { "aria-expanded": "false", "aria-controls": "menu" }))).toEqual([]);
    expect(codes(() => button("Menu", { "aria-expanded": "true", "aria-controls": "menu" }))).toEqual(["W217"]);
    expect(codes(() => { p("Help", { id: "help" }); button("Go", { "aria-describedby": "help" }); })).toEqual([]);
  });

  test("W218: focusable content inside aria-hidden", () => {
    expect(codes(() => div({ "aria-hidden": "true" }, () => button("X")))).toEqual(["W218"]);
    expect(codes(() => div({ "aria-hidden": "true" }, () => button("X", { tabIndex: -1 })))).toEqual([]);
    expect(codes(() => div({ "aria-hidden": "true", inert: true }, () => button("X")))).toEqual([]);
  });
});

describe("audit: keyboard and focus", () => {
  test("W219: a clickable div has no keyboard path", () => {
    expect(codes(() => div("Open", { onclick: () => {} }))).toEqual(["W219"]);
    expect(codes(() => div("Open", { role: "button", onclick: () => {} }))).toContain("W219");
    expect(codes(() => div("Open", { role: "button", tabIndex: 0, onclick: () => {} }))).toEqual(["W219"]);
    expect(codes(() => div("Open", { role: "button", tabIndex: 0, onclick: () => {}, onkeydown: () => {} }))).toEqual([]);
    expect(codes(() => button("Open", () => {}))).toEqual([]);
  });

  test("W219: a disabled button with a handler is still a button", () => {
    expect(codes(() => button("Clear done", { disabled: true }, () => {}))).toEqual([]);
    expect(codes(() => input({ type: "checkbox", ariaLabel: "Done", disabled: true, onclick: () => {} }))).toEqual([]);
  });

  test("W219: a handler that covers a control is event delegation", () => {
    // Enter on the button clicks it, and the click reaches the ul
    expect(codes(() => ul({ onclick: () => {} }, () => li(() => button("Delete"))))).toEqual([]);
    expect(codes(() => ul({ onclick: () => {} }, () => li(() => a("/x", "Open"))))).toEqual([]);
    expect(codes(() => dialog({ open: true, "aria-label": "Settings", onclick: () => {} }, () => button("Close")))).toEqual([]);
    expect(codes(() => ul({ onclick: () => {} }, () => {}))).toEqual([]);
    // Nothing inside a keyboard can click: plain text, a text field, a disabled button, a hidden one
    expect(codes(() => ul({ onclick: () => {} }, () => li("Delete")))).toEqual(["W219"]);
    expect(codes(() => div({ onclick: () => {} }, () => input({ "aria-label": "Name" })))).toEqual(["W219"]);
    expect(codes(() => div({ onclick: () => {} }, () => button("Save", { disabled: true })))).toEqual(["W219"]);
    expect(codes(() => div({ onclick: () => {} }, () => { span("Open"); button("x", { hidden: true }); }))).toEqual(["W219"]);
    expect(codes(() => div({ onclick: () => {}, style: { height: "2rem" } }))).toEqual(["W219"]);
  });

  test("W219, W221: aria-activedescendant holds focus for the options", () => {
    const options = () => ul({ id: "cities", role: "listbox", "aria-label": "Cities" }, () => {
      li("Rome", { id: "rome", role: "option", "aria-selected": "true", onclick: () => {} });
    });
    const box = { role: "combobox", "aria-label": "City", "aria-expanded": "true", "aria-controls": "cities", "aria-activedescendant": "rome" } as const;
    expect(codes(() => { input({ ...box, onkeydown: () => {} }); options(); })).toEqual([]);
    // The combobox handles no keys, so Enter can't pick an option
    expect(codes(() => { input(box); options(); })).toEqual(["W219"]);
  });

  test("W219: a focusable separator is a splitter", () => {
    const splitter = { role: "separator", tabIndex: 0, "aria-label": "Resize", "aria-valuenow": 50, onclick: () => {} } as const;
    expect(codes(() => div({ ...splitter, onkeydown: () => {} }))).toEqual([]);
    expect(codes(() => div(splitter))).toEqual(["W219"]);
  });

  test("W220: positive tabindex", () => {
    // @ts-expect-error the types reject it too
    expect(codes(() => button("Go", { tabIndex: 3 }))).toEqual(["W220"]);
    expect(codes(() => div("x", { tabIndex: 0 }))).toEqual([]);
  });

  test("W221: widget role that can't take focus", () => {
    expect(codes(() => span("Docs", { role: "link" }))).toEqual(["W221"]);
    expect(codes(() => span("Docs", { role: "link", tabIndex: 0 }))).toEqual([]);
    expect(
      codes(() =>
        div({ role: "listbox", tabIndex: 0, "aria-label": "Fruit", "aria-activedescendant": "o1" }, () =>
          div("Apple", { role: "option", id: "o1", "aria-selected": "true" }),
        ),
      ),
    ).toEqual([]);
  });

  test("W222: inline outline: none on a focusable element", () => {
    expect(codes(() => button("Go", { style: { outline: "none" } }))).toEqual(["W222"]);
    expect(codes(() => button("Go", { style: { outline: "none" } }), { level: "A" })).toEqual([]);
    expect(codes(() => div("x", { style: { outline: "none" } }))).toEqual([]);
    // A border that is always there doesn't show focus
    expect(codes(() => button("Go", { style: { outline: "none", border: "2px solid blue" } }))).toEqual(["W222"]);
  });

  test("W222: inline outline: none is fine when a stylesheet shows focus another way", () => {
    const page = (rule: string) => pageCodes((d) => {
      const style = d.createElement("style");
      style.textContent = rule;
      d.head.append(style);
      const go = d.createElement("button");
      go.textContent = "Go";
      go.className = "go";
      go.style.outline = "none";
      d.querySelector("main")!.append(go);
    });
    expect(page(".go:focus-visible { box-shadow: 0 0 0 3px blue }")).toEqual([]);
    expect(page(":focus-visible { border-color: blue }")).toEqual([]);
    // A rule for something else, or one the inline style overrides
    expect(page(".other:focus-visible { box-shadow: 0 0 0 3px blue }")).toEqual(["W222"]);
    expect(page(".go:focus-visible { outline: 3px solid blue }")).toEqual(["W222"]);
  });

  test("W223: interactive content inside a button or link", () => {
    expect(codes(() => button(() => { span("Row"); a("/x", "Edit"); }))).toEqual(["W223"]);
    expect(codes(() => a({ href: "/x" }, () => button("Go")))).toEqual(["W223"]);
    expect(codes(() => a({ href: "/x" }, () => span("Go")))).toEqual([]);
  });
});

describe("audit: colour contrast", () => {
  test("contrastRatio", () => {
    expect(contrastRatio("#000", "#fff")).toBeCloseTo(21, 1);
    expect(contrastRatio("#767676", "white")).toBeCloseTo(4.54, 2);
    expect(contrastRatio("rgb(255, 255, 255)", "hsl(0, 0%, 100%)")).toBeCloseTo(1, 5);
    expect(contrastRatio("rgba(0, 0, 0, 0.5)", "#fff")).toBeCloseTo(3.95, 1);
    expect(contrastRatio("oklch(0.5 0.1 200)", "#fff")).toBeUndefined();
  });

  test("W224: low-contrast text", () => {
    expect(codes(() => p("Faint", { style: { color: "#999999" } }))).toEqual(["W224"]);
    expect(codes(() => p("Fine", { style: { color: "#767676" } }))).toEqual([]);
    expect(codes(() => div({ style: { backgroundColor: "#000" } }, () => p("Dark", { style: { color: "#333" } })))).toEqual(["W224"]);
    expect(codes(() => div({ style: { backgroundColor: "#000" } }, () => p("Bright", { style: { color: "#fff" } })))).toEqual([]);
  });

  test("W224: large text needs 3:1; AAA raises the bar", () => {
    expect(codes(() => p("Big", { style: { color: "#949494", fontSize: "24px" } }))).toEqual([]);
    expect(codes(() => p("Small", { style: { color: "#949494" } }))).toEqual(["W224"]);
    expect(codes(() => p("AA only", { style: { color: "#767676" } }), { level: "AAA" })).toEqual(["W224"]);
    const view = render(() => p("AA only", { style: { color: "#767676" } }));
    expect(audit(view.container, { level: "AAA" })[0]!.wcag).toBe("1.4.6");
    view.dispose();
  });

  test("W224: background images and disabled controls are skipped", () => {
    expect(codes(() => p("On photo", { style: { color: "#999", backgroundImage: "url(/bg.png)" } }))).toEqual([]);
    expect(codes(() => button("Off", { disabled: true, style: { color: "#bbb" } }))).toEqual([]);
  });
});

describe("audit: media, motion and forms", () => {
  test("W225: video without captions", () => {
    expect(codes(() => video({ src: "/talk.mp4", controls: true }))).toEqual(["W225"]);
    expect(codes(() => video({ src: "/talk.mp4", controls: true }, () => track({ kind: "captions", src: "/talk.vtt", srclang: "en" })))).toEqual([]);
    expect(codes(() => video({ src: "/bg.mp4", muted: true, autoplay: true }))).toEqual([]);
  });

  test("W226: autoplay with sound", () => {
    // @ts-expect-error the types reject it too
    expect(codes(() => video({ src: "/a.mp4", autoplay: true }, () => track({ kind: "captions", src: "/a.vtt" })))).toEqual(["W226"]);
  });

  test("W229: marquee", () => {
    expect(codes(() => section(() => { document.createElement("marquee"); }))).toEqual([]);
    const view = render(() => section());
    view.container.firstElementChild!.appendChild(document.createElement("marquee")).textContent = "Sale!";
    expect(audit(view.container).map((v) => v.code)).toEqual(["W229"]);
    view.dispose();
  });

  test("W230: invalid autocomplete tokens", () => {
    expect(codes(() => input({ "aria-label": "Email", autocomplete: "e-mail" } as never))).toEqual(["W230"]);
    expect(codes(() => input({ "aria-label": "Phone", autocomplete: "shipping tel" } as never))).toEqual([]);
    expect(codes(() => input({ "aria-label": "Code", autocomplete: "section-a one-time-code" } as never))).toEqual([]);
    expect(codes(() => form(() => input({ "aria-label": "Email", autocomplete: "off" }))) ).toEqual([]);
  });

  test("disable skips rules by id or code", () => {
    expect(codes(() => button({}), { disable: ["button-name"] })).toEqual([]);
    expect(codes(() => button({}), { disable: ["W203"] })).toEqual([]);
  });
});

describe("audit: roles, landmarks and links", () => {
  /** Props the types reject: the audit also sees HTML that Fia didn't make. */
  const raw = (props: Record<string, string | number | boolean>) => props as never;

  test("W236: a role the element can't have", () => {
    expect(codes(() => main(raw({ role: "button", tabindex: 0 }), () => p("Save")))).toEqual(["W236"]);
    expect(codes(() => input(raw({ type: "text", role: "button", "aria-label": "Go" })))).toEqual(["W236"]);
    expect(codes(() => ul(raw({ role: "tablist" }), () => { li(() => button("One", raw({ role: "tab" }))); }))).toEqual([]);
    expect(codes(() => button("Dark", raw({ role: "switch", "aria-checked": "true" })))).toEqual([]);
    expect(codes(() => ul(() => { li("x", raw({ role: "listitem" })); }))).toEqual([]);
  });

  test("W237: a name on an element that can't have one", () => {
    expect(codes(() => span("4 stars", raw({ "aria-label": "4 out of 5" })))).toEqual(["W237"]);
    expect(codes(() => div(raw({ "aria-label": "Tools" }), () => p("x")))).toEqual(["W237"]);
    expect(codes(() => div(raw({ role: "group", "aria-label": "Tools" }), () => p("x")))).toEqual([]);
    expect(codes(() => section(raw({ "aria-label": "Tools" }), () => p("x")))).toEqual([]);
    expect(codes(() => div(raw({ "aria-label": "" }), () => p("x")))).toEqual([]);
  });

  test("W238: an attribute the role doesn't support", () => {
    expect(codes(() => button("One", raw({ "aria-selected": "true" })))).toEqual(["W238"]);
    expect(codes(() => div(raw({ "aria-expanded": "true" }), () => p("x")))).toEqual(["W238"]);
    expect(codes(() => label(() => { span("Dark"); input(raw({ type: "checkbox", "aria-checked": "true" })); }))).toEqual(["W238"]);
    expect(codes(() => label(() => { span("Dark"); input(raw({ type: "checkbox", "aria-describedby": "" })); }))).toEqual([]);
    expect(codes(() => button("One", raw({ "aria-expanded": "true", "aria-description": "Opens a menu" })))).toEqual([]);
    expect(codes(() => p("x", raw({ "aria-live": "polite", "aria-busy": "true" })))).toEqual([]);
  });

  test("W239: a role outside the one it belongs to", () => {
    expect(codes(() => div(() => button("One", raw({ role: "tab" }))))).toEqual(["W239"]);
    expect(codes(() => div(raw({ role: "listbox", "aria-label": "Size" }), () => nav(() => div("S", raw({ role: "option", tabindex: 0 })))))).toContain("W239");
    expect(codes(() => div(raw({ role: "listbox", "aria-label": "Size" }), () => div(raw({ role: "group", "aria-label": "Small" }), () => div(() => div("S", raw({ role: "option", tabindex: 0 }))))))).toEqual([]);
    expect(codes(() => { div(raw({ role: "tablist", "aria-owns": "one" })); div(() => button("One", raw({ role: "tab", id: "one" }))); })).toEqual([]);
  });

  test("W240: a role without the parts it is made of", () => {
    expect(codes(() => div(raw({ role: "tablist" }), () => button("One")))).toEqual(["W240"]);
    expect(codes(() => ul(raw({ role: "menu", "aria-label": "File" }), () => li("Open")))).toEqual(["W240"]);
    expect(codes(() => ul(raw({ role: "menu", "aria-label": "File" }), () => { li(() => button("Open", raw({ role: "menuitem" }))); li(raw({ role: "separator" })); }))).toEqual([]);
    expect(codes(() => div(raw({ role: "listbox", "aria-label": "Size" })))).toEqual([]);
    expect(codes(() => ul(raw({ role: "list" }), () => li("One")))).toEqual([]);
  });

  test("W241: a label for nothing", () => {
    expect(codes(() => label("Name"))).toEqual(["W241"]);
    expect(codes(() => label(() => { span("Name"); input(raw({ type: "hidden" })); }))).toEqual(["W241"]);
    expect(codes(() => label(() => { span("Name"); input({ type: "text" }); }))).toEqual([]);
  });

  test("W242: a link that goes nowhere", () => {
    expect(codes(() => a("#", "Open"))).toEqual(["W242"]);
    expect(codes(() => a("javascript:void(0)", "Open"))).toEqual(["W242"]);
    expect(codes(() => a("", "Open"))).toEqual(["W242"]);
    expect(codes(() => { a("#top", "Top"); a("#/", "Home"); })).toEqual([]);
  });

  test("W243: two landmarks alike", () => {
    expect(codes(() => { nav(() => a("/", "Home")); nav(() => a("/a", "A")); })).toEqual(["W243"]);
    expect(codes(() => { nav(raw({ "aria-label": "Main" }), () => a("/", "Home")); nav(raw({ "aria-label": "Breadcrumb" }), () => a("/a", "A")); })).toEqual([]);
    expect(codes(() => { header(() => p("x")); section(() => header(() => p("y"))); })).toEqual([]);
    expect(codes(() => { header(() => p("x")); header(() => p("y")); })).toEqual(["W243"]);
  });
});

describe("audit: gaps axe-core covers", () => {
  /** The codes reported for `markup` as the content of a page. */
  const page = (markup: string): string[] => pageCodes((doc) => { doc.querySelector("main")!.insertAdjacentHTML("beforeend", markup); });

  test("W225: a video muted by its property, which browsers don't write to the attribute", () => {
    const only = (muted: boolean): string[] => {
      const view = render(() => video({ src: "/bg.mp4", controls: true }));
      const el = view.get<HTMLVideoElement>("video");
      // happy-dom reflects `muted` to its attribute; browsers don't
      Object.defineProperty(el, "muted", { value: muted });
      expect(el.hasAttribute("muted")).toBe(false);
      try {
        return audit(view.container).map((v) => v.code);
      } finally {
        view.dispose();
      }
    };
    expect(only(true)).toEqual([]);
    expect(only(false)).toEqual(["W225"]);
  });

  test("W201: objects and embeds say what they hold", () => {
    expect(page('<object data="/a.pdf"></object>')).toEqual(["W201"]);
    expect(page('<embed src="/a.pdf">')).toEqual(["W201"]);
    expect(page('<object data="/a.pdf" title="Price list"></object><embed src="/a.pdf" title="Price list">')).toEqual([]);
    expect(page('<object data="/a.pdf"><a href="/a.pdf">Price list (PDF)</a></object>')).toEqual([]);
  });

  test("W203: a summary says what it opens", () => {
    expect(page('<details><summary><svg aria-hidden="true"></svg></summary><p>Two days</p></details>')).toEqual(["W203"]);
    expect(page("<details><summary>Delivery</summary><p>Two days</p></details>")).toEqual([]);
  });

  test("W213: header cells have text, and a title is a caption", () => {
    const table = (head: string, before = ""): string => `<table>${before}<tbody><tr>${head}<th>Price</th></tr><tr><td>A</td><td>5</td></tr></tbody></table>`;
    expect(page(table("<th></th>"))).toEqual(["W213"]);
    expect(page(table("<td></td>"))).toEqual([]);
    expect(page(table('<th aria-label="Name"></th>'))).toEqual([]);
    expect(page(table("<th>Name</th>", '<tr><td colspan="2">Prices</td></tr>'))).toEqual(["W213"]);
    expect(page(table("<th>Name</th>", "<caption>Prices</caption>"))).toEqual([]);
  });

  test("W217: headers names cells of the same table", () => {
    const table = (headers: string): string => `<table><tbody><tr><th id="price">Price</th></tr><tr><td headers="${headers}">5</td></tr></tbody></table>`;
    expect(page(table("cost"))).toEqual(["W217"]);
    expect(page(`<p id="cost">Cost</p>${table("price cost")}`)).toEqual(["W217"]);
    expect(page(table("price"))).toEqual([]);
  });

  test("W236: withdrawn roles, and none on something that takes focus", () => {
    expect(page('<ul role="directory"><li>a</li></ul>')).toEqual(["W236"]);
    expect(page('<ul role="none" tabindex="0"><li>a</li></ul>')).toEqual(["W236"]);
    expect(page('<ul role="none"><li>a</li></ul>')).toEqual([]);
  });

  test("W242: a skip link goes somewhere", () => {
    const skip = (href: string, id: string): string[] =>
      pageCodes((doc) => {
        doc.body.insertAdjacentHTML("afterbegin", `<a href="${href}">Skip to content</a>`);
        doc.querySelector("main")!.id = id;
      });
    expect(skip("#content", "main")).toEqual(["W242"]);
    expect(skip("#content", "content")).toEqual([]);
    // Not a skip link: an address the app may handle itself
    expect(page('<a href="/a">A</a><a href="#about">About</a>')).toEqual([]);
  });

  test("W251: alt text that repeats the text next to it", () => {
    expect(page('<a href="/a"><img src="/h.png" alt="Home"> home</a>')).toEqual(["W251"]);
    expect(page('<a href="/a"><img src="/h.png" alt=""> Home</a><a href="/b"><img src="/b.png" alt="Shop"></a>')).toEqual([]);
    expect(page('<figure><img src="/t.jpg" alt="Our team"><figcaption>Our team</figcaption></figure>')).toEqual(["W251"]);
    expect(page('<figure><img src="/t.jpg" alt="Six people on a roof"><figcaption>Our team</figcaption></figure>')).toEqual([]);
  });

  test("W252: a box that scrolls lets a keyboard in", () => {
    const box = (attrs: string, content: string, height = 400): string[] => {
      const view = render(() => div());
      try {
        view.container.innerHTML = `<div id="box" style="overflow-y: auto; height: 100px" ${attrs}>${content}</div>`;
        // happy-dom has no layout
        Object.defineProperties(view.get("#box"), { scrollHeight: { value: height }, clientHeight: { value: 100 } });
        return audit(view.container).map((v) => v.code);
      } finally {
        view.dispose();
      }
    };
    expect(box("", "<p>Long</p>")).toEqual(["W252"]);
    expect(box('tabindex="0" role="group" aria-label="Orders"', "<p>Long</p>")).toEqual([]);
    expect(box("", '<a href="/a">Order 1</a>')).toEqual([]);
    expect(box("", "<p>Short</p>", 100)).toEqual([]);
  });

  test("W215: a value outside its range", () => {
    expect(page('<div role="progressbar" aria-label="Upload" aria-valuenow="150"></div>')).toEqual(["W215"]);
    expect(page('<div role="meter" aria-label="Disk" aria-valuenow="-1" aria-valuemin="0" aria-valuemax="10"></div>')).toEqual(["W215"]);
    expect(page('<div role="progressbar" aria-label="Upload" aria-valuenow="150" aria-valuemax="200"></div>')).toEqual([]);
  });

  test("W254: ARIA that contradicts the element", () => {
    expect(page('<label>Name <input required aria-required="false"></label>')).toEqual(["W254"]);
    expect(page('<label>Name <input readonly aria-readonly="false"></label>')).toEqual(["W254"]);
    expect(page('<label>Name <input required aria-required="true"></label><label>City <input aria-required="false"></label>')).toEqual([]);
  });
  /** The codes of HTML that is on the page, so it has styles. */
  const shown = (html: string): string[] => {
    const view = render(() => div());
    try {
      view.container.innerHTML = html;
      return audit(view.container).map((v) => v.code);
    } finally {
      view.dispose();
    }
  };

  test("W267: a field people can't see the edges of", () => {
    const field = (style: string): string[] => shown(`<label>Search <input type="text" style="border: 1px solid; background-color: #fff; ${style}"></label>`);
    expect(field("border-color: #eee")).toEqual(["W267"]);
    expect(field("border-color: #767676")).toEqual([]);
    expect(field("border-color: #eee; box-shadow: 0 0 0 1px #555")).toEqual([]);
    expect(field("border-style: none; background-color: #333; color: #fff")).toEqual([]);
  });

  test("W268: a link only its color tells apart", () => {
    const link = (style: string, text = "Read the "): string[] => shown(`<p style="color: #333">${text}<a href="/terms" style="display: inline; text-decoration: none; color: #1a5fb4; ${style}">terms</a></p>`);
    expect(link("")).toEqual(["W268"]);
    expect(link("text-decoration: underline")).toEqual([]);
    expect(link("font-weight: bold")).toEqual([]);
    expect(link("border-bottom: 1px solid")).toEqual([]);
    expect(link("", "")).toEqual([]); // on its own it is no part of a text
  });

  test("W273: controls that show in another order", () => {
    const row = (style: string, second = ""): string[] => shown(`<div style="display: flex; ${style}"><button>Next</button><button style="${second}">Back</button></div>`);
    expect(row("flex-direction: row-reverse")).toEqual(["W273"]);
    expect(row("flex-direction: row", "order: -1")).toEqual(["W273"]);
    expect(row("flex-direction: row", "order: 1")).toEqual([]);
    expect(shown('<div style="display: flex; flex-direction: row-reverse"><p>One</p><button>Two</button></div>')).toEqual([]);
  });

  test("W275: something small to press, next to another", () => {
    const pair = (size: number, gap: number): string[] => {
      const view = render(() => div());
      try {
        view.container.innerHTML = '<button id="one" style="display: block">One</button><button id="two" style="display: block">Two</button>';
        // happy-dom has no layout
        ["#one", "#two"].forEach((id, i) => { view.get(id).getBoundingClientRect = () => new DOMRect(i * (size + gap), 0, size, size); });
        return audit(view.container).map((v) => v.code);
      } finally {
        view.dispose();
      }
    };
    expect(pair(16, 0)).toEqual(["W275", "W275"]);
    expect(pair(16, 8)).toEqual([]);
    expect(pair(24, 0)).toEqual([]);
  });

  test("W264: a password that password managers leave alone", () => {
    expect(page('<label>Password <input type="password" autocomplete="off"></label>')).toEqual(["W264"]);
    expect(page('<label>Password <input type="password" autocomplete="current-password"></label>')).toEqual([]);
    expect(page('<label>Coupon <input type="text" autocomplete="off"></label>')).toEqual([]);
  });
});
