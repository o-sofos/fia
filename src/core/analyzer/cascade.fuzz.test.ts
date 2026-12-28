/**
 * Property test: what the {@link Cascade} says of an element is what the
 * page's own style engine says.
 *
 * Random stylesheets (specificity, order, custom properties,
 * inheritance, `:is()`, `:not()`, media queries, `style` attributes) apply to
 * random trees. Each tree is built twice, as render tree and as DOM, and for
 * every element the winning declaration must be the computed one. The cascade
 * may say it doesn't know only about what the tree leaves open.
 *
 * The page here is happy-dom's, which weighs `*`, selector lists, `:is()` of an id
 * and inherited `!important` wrong, so those have tests of their own below.
 */
import { describe, expect, test } from "bun:test";
import { checkProperty, type Rng } from "../../testing/mod";
import { Cascade, NO_STYLES } from "./cascade";
import { matchesMedia, parseCss, type Window } from "./css";
import { layOut } from "./event-rules";
import type { CallNode, PropValue, RenderElement, TreeFile } from "./render-tree";

const WINDOW: Window = { width: 1024, height: 768, dark: false };
const COLORS = ["red", "green", "blue", "black", "white", "gray"] as const;
const CLASSES = ["a", "b", "c"] as const;
const TAGS = ["div", "p", "span"] as const;

interface Node { readonly tag: string; readonly id: string | undefined; readonly classes: readonly string[]; readonly style: Readonly<Record<string, string>>; readonly children: readonly Node[] }
interface Program { readonly css: string; readonly tree: Node }

function treeOf(r: Rng, depth = 0): Node {
  return {
    tag: depth === 0 ? "div" : r.pick(TAGS), id: r.bool(0.15) ? r.pick(["x", "y"]) : undefined, classes: CLASSES.filter(() => r.bool(0.4)),
    style: r.bool(0.2) ? { [r.pick(["color", "background-color", "--v"])]: r.pick(COLORS) } : {},
    children: depth > 2 ? [] : Array.from({ length: 1 + r.int(2) }, () => treeOf(r, depth + 1)),
  };
}

function compound(r: Rng): string {
  const base = r.weighted<() => string>([[3, () => `.${r.pick(CLASSES)}`], [2, () => r.pick(TAGS)], [1, () => `#${r.pick(["x", "y"])}`], [1, () => `.${r.pick(CLASSES)}.${r.pick(CLASSES)}`]])();
  return r.bool(0.15) ? `${base}:not(.${r.pick(CLASSES)})` : r.bool(0.1) ? `${base}:is(.${r.pick(CLASSES)}, .${r.pick(CLASSES)})` : base;
}
const selector = (r: Rng): string => { const one = compound(r); return r.bool(0.4) ? `${compound(r)}${r.pick([" ", " > "])}${one}` : one; };
function rule(r: Rng): string {
  const name = r.pick(["color", "background-color", "--v", "background"]);
  const value = name !== "--v" && r.bool(0.3) ? `var(--v${r.bool() ? `, ${r.pick(COLORS)}` : ""})` : r.pick(COLORS);
  return `${selector(r)} { ${name}: ${value}; }`;
}
const generate = (r: Rng): Program => ({
  tree: treeOf(r),
  css: `:root { --v: ${r.pick(COLORS)}; }\n${Array.from({ length: 2 + r.int(8) }, () => (r.bool(0.15) ? `@media ${r.pick(["(min-width: 600px)", "(max-width: 600px)", "print", "screen and (min-width: 40em)"])} { ${rule(r)} }` : rule(r))).join("\n")}`,
});

/** The render tree of a component that shows `tree`, on a page. */
function rendered(tree: Node): { readonly root: RenderElement; readonly of: Map<Node, RenderElement> } {
  const of = new Map<Node, RenderElement>();
  const file = {} as TreeFile;
  const call = {} as CallNode;
  const prop = (value: PropValue["value"]): PropValue => ({ value, node: call, file });
  const text = (v: string): PropValue => prop({ k: "lit", v });
  const element = (tag: RenderElement["tag"], attrs: ReadonlyMap<string, PropValue>, children: readonly RenderElement[]): RenderElement =>
    ({ kind: "element", tag, call, file, frame: undefined, attrs, open: false, text: undefined, onclick: undefined, children, native: [], escaped: false, uses: [] });
  const build = (n: Node): RenderElement => {
    const attrs = new Map<string, PropValue>();
    if (n.id !== undefined) attrs.set("id", text(n.id));
    if (n.classes.length > 0) attrs.set("class", text(n.classes.join(" ")));
    if (Object.keys(n.style).length > 0) attrs.set("style", prop({ k: "obj", open: false, props: new Map(Object.entries(n.style).map(([k, v]) => [k.startsWith("--") ? k : k.replace(/-(\w)/g, (_, c: string) => c.toUpperCase()), text(v)])) }));
    const el = element(`html:${n.tag}` as RenderElement["tag"], attrs, n.children.map(build));
    of.set(n, el);
    return el;
  };
  return { root: element("html:body", new Map(), [build(tree)]), of };
}

const each = (n: Node): readonly Node[] => [n, ...n.children.flatMap(each)];
const RGB: Readonly<Record<string, string>> = { red: "rgb(255, 0, 0)", green: "rgb(0, 128, 0)", blue: "rgb(0, 0, 255)", black: "rgb(0, 0, 0)", white: "rgb(255, 255, 255)", gray: "rgb(128, 128, 128)" };
const plain = (color: string): string => RGB[color] ?? (color === "transparent" || color === "rgba(0, 0, 0, 0)" ? "" : color);

describe("the cascade", () => {
  test("property: it says what the page's style engine says", () => {
    let answered = 0;
    let open = 0;
    checkProperty("the cascade is the computed style", {
      generate,
      show: (p) => `${p.css}\n${JSON.stringify(p.tree, null, 1)}`,
      check: ({ css, tree }) => {
        const { root, of } = rendered(tree);
        const places = layOut([root]);
        const cascade = new Cascade(places, { ...NO_STYLES, sheets: [parseCss(css, "a.css")] });
        document.head.innerHTML = "";
        document.body.innerHTML = "";
        const sheet = document.createElement("style");
        sheet.textContent = css;
        document.head.append(sheet);
        const dom = new Map<Node, HTMLElement>();
        const build = (n: Node): HTMLElement => {
          const el = document.createElement(n.tag);
          if (n.id !== undefined) el.id = n.id;
          if (n.classes.length > 0) el.className = n.classes.join(" ");
          for (const [k, v] of Object.entries(n.style)) el.style.setProperty(k, v);
          el.append(...n.children.map(build));
          dom.set(n, el);
          return el;
        };
        document.body.append(build(tree));
        for (const n of each(tree)) {
          const place = places.find((p) => p.el === of.get(n))!;
          const computed = getComputedStyle(dom.get(n)!);
          // A class no rule mentions may come from CSS that isn't here
          const known = [n, ...each(tree).filter((o) => each(o).includes(n))].every((o) => o.classes.every((c) => css.includes(`.${c}`)));
          for (const [name, answer] of [["color", cascade.inherited(place, "color", WINDOW)], ["background-color", cascade.of(place, "background-color", WINDOW)]] as const) {
            if (answer.is === "unknown") { open++; if (known) throw new Error(`${name} of <${n.tag} class="${n.classes.join(" ")}"> isn't known`); continue; }
            answered++;
            const said = answer.is === "set" ? plain(answer.values[0]!) : "";
            const real = plain(computed.getPropertyValue(name));
            if (said !== real && !(answer.is === "none" && name === "color" && real === RGB["black"])) throw new Error(`${name} of <${n.tag} id="${n.id ?? ""}" class="${n.classes.join(" ")}"> is ${real || "not set"}, not ${said || "not set"}`);
          }
        }
      },
    });
    // It isn't right by never saying anything
    expect(answered).toBeGreaterThan(open * 2);
  });

  test("nested rules, layers and conditions", () => {
    const { rules, layers, keyframes, imports } = parseCss(`@import "./base.css"; /* { */ @layer reset, base;
      .card { color: red; &:hover { color: blue; } .title, > b { color: green } @media (width < 600px) { color: gray } }
      .a, .b { & i { color: red } } @layer base { p { color: red } } @supports (display: grid) { p { margin: 0 4px } }
      @keyframes spin { from { opacity: 0 } 50%, to { opacity: 1 } } a[title="}"] { color: red }`, "x.css");
    expect(imports).toEqual(["./base.css"]);
    expect(layers).toEqual(["reset", "base"]);
    expect(rules.map((r) => [r.selector, r.media.join(), r.layer, r.unsure])).toEqual([
      [".card", "", undefined, false], [".card:hover", "", undefined, false], [".card .title, .card > b", "", undefined, false], [".card", "(width < 600px)", undefined, false],
      [":is(.a, .b) i", "", undefined, false], ["p", "", "base", false], ["p", "", undefined, true], ['a[title="}"]', "", undefined, false],
    ]);
    expect(rules[6]!.declarations.map((d) => `${d.name}: ${d.value}`)).toEqual(["margin-top: 0", "margin-right: 4px", "margin-bottom: 0", "margin-left: 4px"]);
    expect(keyframes[0]!.steps.map((s) => s.at)).toEqual([[0], [50, 100]]);
    expect(rules[1]!.where).toBe("x.css, line 2");
  });

  test("what wins: selector lists, :is(), !important, layers", () => {
    const wins = (css: string, tree: Node): string | undefined => {
      const { root, of } = rendered(tree);
      const places = layOut([root]);
      const deepest = each(tree).at(-1)!;
      const answer = new Cascade(places, { ...NO_STYLES, sheets: [parseCss(css)] }).inherited(places.find((p) => p.el === of.get(deepest))!, "color", WINDOW);
      return answer.is === "set" ? answer.values[0] : answer.is;
    };
    const node = (tag: string, classes: readonly string[], children: readonly Node[] = []): Node => ({ tag, id: undefined, classes, style: {}, children });
    const tree = node("div", ["a"], [node("p", ["b"])]);
    expect(wins("*, .a > p { color: red } .b { color: blue }", tree)).toBe("red");
    expect(wins("div:is(.a, #x) p { color: red } .a.a.a p.b { color: blue }", tree)).toBe("red");
    expect(wins("div:where(.a, #x) p { color: red } .b { color: blue }", tree)).toBe("blue");
    expect(wins("p { color: red } * > * { color: blue }", tree)).toBe("red");
    expect(wins("div { color: red !important } p { color: blue }", tree)).toBe("blue");
    expect(wins("p { color: red !important } p.b { color: blue }", tree)).toBe("red");
    expect(wins("@layer one, two; @layer two { p { color: red } } @layer one { p.b { color: blue } }", tree)).toBe("red");
    expect(wins("@layer one { p { color: red !important } } p.b { color: blue !important }", tree)).toBe("red");
    expect(wins("p { color: red } @supports (color: blue) { p { color: blue } }", tree)).toBe("unknown");
    expect(wins(".b { color: var(--none) }", tree)).toBe("unknown");
    // A class nothing here mentions may come with CSS that isn't here
    expect(wins("div { color: red }", tree)).toBe("unknown");
  });

  test("media queries", () => {
    const says = (q: string, w: Partial<Window> = {}): boolean | undefined => matchesMedia(q, { ...WINDOW, ...w });
    expect(["screen", "print", "(min-width: 1024px)", "(width > 1024px)", "(40em <= width < 80em)", "not print", "(prefers-color-scheme: dark)", "(hover: hover) and (pointer: fine)", "print, (min-width: 1px)", "(prefers-reduced-motion: reduce)", "(prefers-reduced-motion)", "(display-mode: standalone)"].map((q) => says(q)))
      .toEqual([true, false, true, false, true, true, false, true, true, false, false, undefined]);
    expect([says("(prefers-color-scheme: dark)", { dark: true }), says("(max-width: 20em)", { width: 320 })]).toEqual([true, true]);
  });
});
