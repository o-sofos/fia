/**
 * HTML in strings: `box.innerHTML = "<img src=x>"`, `insertAdjacentHTML()`,
 * and the `index.html` an app is mounted into. {@link parseMarkup} reads a
 * text the way browsers do, as far as pages need it; {@link buildMarkup} makes
 * the elements of a render tree of it, so every rule checks them like the
 * ones Fia creates. Each has the place of its tag in the source.
 */

import type { TsNode, TsSourceFile, TsSyntaxKind } from "./analyzer";
import type { QualTag } from "./nesting";
import { lit, type CallNode, type Frame, type PropValue, type RenderElement, type RenderNode, type TreeFile, type Value } from "./render-tree";

// =============================================================================
// Parsing
// =============================================================================

/** An attribute as written: `value` is undefined when it has none. */
export interface MarkupAttribute { readonly name: string; readonly value: string | undefined; readonly start: number; readonly end: number }
/** An element: `start` and `end` are those of its opening tag. */
export interface MarkupElement { readonly kind: "element"; readonly tag: QualTag; readonly attrs: readonly MarkupAttribute[]; readonly children: MarkupNode[]; readonly start: number; readonly end: number }
/** Text between tags, with its entities read. */
export interface MarkupText { readonly kind: "text"; readonly text: string; readonly start: number; readonly end: number }
/** What {@link parseMarkup} gives. */
export type MarkupNode = MarkupElement | MarkupText;

const words = (s: string): ReadonlySet<string> => new Set(s.split(" "));
const VOID = words("area base br col embed hr img input link meta source track wbr");
/** Elements whose content is text, whatever is in it. */
const RAW = words("script style textarea title iframe noembed noframes xmp");
const DECODED = words("textarea title");
/** Elements that end an open `p`. */
const ENDS_P = words("address article aside blockquote center details dialog dir div dl fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hgroup hr main menu nav ol p pre search section summary table ul");
/** Which open elements a tag ends, and what stops the search for them. */
const ENDS: Readonly<Record<string, readonly [closes: ReadonlySet<string>, within: ReadonlySet<string>]>> = {
  body: [words("head"), words("")],
  li: [words("li"), words("ul ol menu")],
  dt: [words("dt dd"), words("dl")],
  dd: [words("dt dd"), words("dl")],
  option: [words("option"), words("select datalist optgroup")],
  optgroup: [words("option optgroup"), words("select")],
  td: [words("td th"), words("tr table")],
  th: [words("td th"), words("tr table")],
  tr: [words("tr td th"), words("table tbody thead tfoot")],
  tbody: [words("tbody thead tfoot tr td th caption colgroup"), words("table")],
  thead: [words("tbody thead tfoot tr td th caption colgroup"), words("table")],
  tfoot: [words("tbody thead tfoot tr td th caption colgroup"), words("table")],
};
const ENTITIES: Readonly<Record<string, string>> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0", copy: "©", reg: "®", trade: "™", hellip: "…", mdash: "—", ndash: "–", times: "×", laquo: "«", raquo: "»",
  lsaquo: "‹", rsaquo: "›", larr: "←", rarr: "→", uarr: "↑", darr: "↓", bull: "•", middot: "·", check: "✓", euro: "€", pound: "£", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", shy: "\u00ad",
};

/** Read the entities of a text. One this doesn't know stays as it is: it shows something either way. */
export function decode(s: string): string {
  return s.replace(/&(?:#(\d+)|#[xX]([\da-fA-F]+)|([a-zA-Z]+));/g, (whole, decimal: string | undefined, hex: string | undefined, name: string | undefined) => {
    if (name !== undefined) return ENTITIES[name] ?? whole;
    const code = Number.parseInt(decimal ?? hex ?? "", decimal !== undefined ? 10 : 16);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });
}

const TAG_NAME = /^<(\/?)([a-zA-Z][^\s/>]*)/;

/** Read HTML. Tags without an end, wrong nesting and stray ends are read as browsers read them, for the cases people write. */
export function parseMarkup(html: string): MarkupNode[] {
  const top: MarkupNode[] = [];
  const open: MarkupElement[] = [];
  const name = (el: MarkupElement): string => el.tag.slice(el.tag.indexOf(":") + 1);
  const into = (): MarkupNode[] => open[open.length - 1]?.children ?? top;
  const isHtml = (el: MarkupElement | undefined): boolean => el === undefined || el.tag.startsWith("html:") || el.tag === "svg:foreignObject" || el.tag === "svg:desc" || el.tag === "svg:title";
  const text = (from: number, to: number, plain = false): void => {
    if (to > from) into().push({ kind: "text", text: plain ? html.slice(from, to) : decode(html.slice(from, to)), start: from, end: to });
  };
  /** Close the nearest open element that is one of `closes`, unless one of `within` comes first. */
  const close = (closes: ReadonlySet<string>, within: ReadonlySet<string>): void => {
    for (let i = open.length - 1; i >= 0; i--) {
      if (closes.has(name(open[i]!))) {
        open.length = i;
        i = open.length;
        continue;
      }
      if (within.has(name(open[i]!)) || !isHtml(open[i])) return;
    }
  };
  let at = 0;
  let from = 0;
  while (at < html.length) {
    const next = html.indexOf("<", at);
    if (next === -1) break;
    if (html.startsWith("<!--", next)) {
      text(from, next);
      const end = html.indexOf("-->", next + 4);
      at = from = end === -1 ? html.length : end + 3;
      continue;
    }
    const m = TAG_NAME.exec(html.slice(next, next + 200));
    if (m === null) {
      if (html[next + 1] !== "!" && html[next + 1] !== "?") { at = next + 1; continue; }
      // <!doctype html>
      text(from, next);
      const end = html.indexOf(">", next);
      at = from = end === -1 ? html.length : end + 1;
      continue;
    }
    text(from, next);
    const attrs: MarkupAttribute[] = [];
    let i = next + m[0].length;
    let closed = false;
    while (i < html.length) {
      const c = html[i]!;
      if (c === ">") { i++; break; }
      if (c === "/" || /\s/.test(c)) { closed = c === "/"; i++; continue; }
      closed = false;
      const start = i;
      while (i < html.length && !/[\s=/>]/.test(html[i]!)) i++;
      if (i === start) i++; // a stray "="
      const attribute = html.slice(start, i);
      const nameEnd = i;
      while (i < html.length && /\s/.test(html[i]!)) i++;
      let value: string | undefined;
      if (html[i] === "=") {
        i++;
        while (i < html.length && /\s/.test(html[i]!)) i++;
        const quote = html[i];
        if (quote === '"' || quote === "'") {
          const end = html.indexOf(quote, i + 1);
          value = html.slice(i + 1, end === -1 ? html.length : end);
          i = end === -1 ? html.length : end + 1;
        } else {
          const begin = i;
          while (i < html.length && !/[\s>]/.test(html[i]!)) i++;
          value = html.slice(begin, i);
        }
      } else i = nameEnd;
      if (!attrs.some((a) => a.name === attribute.toLowerCase())) attrs.push({ name: attribute.toLowerCase(), value: value !== undefined ? decode(value) : undefined, start, end: i });
    }
    at = from = i;
    const foreign = !isHtml(open[open.length - 1]);
    const written = m[2]!;
    const tag = foreign ? written : written.toLowerCase();
    if (m[1] === "/") {
      for (let k = open.length - 1; k >= 0; k--) if (name(open[k]!).toLowerCase() === tag.toLowerCase()) { open.length = k; break; }
      continue;
    }
    if (!foreign) {
      if (ENDS_P.has(tag)) close(words("p"), words("button table td th caption object"));
      const rule = ENDS[tag];
      if (rule !== undefined) close(rule[0], rule[1]);
      const parent = open[open.length - 1];
      // <table><tr>: the parser puts a tbody around it
      if (tag === "tr" && parent?.tag === "html:table") {
        const body: MarkupElement = { kind: "element", tag: "html:tbody", attrs: [], children: [], start: next, end: i };
        parent.children.push(body);
        open.push(body);
      }
    }
    const svg = foreign || tag === "svg";
    const el: MarkupElement = { kind: "element", tag: `${svg ? "svg" : "html"}:${tag}`, attrs, children: [], start: next, end: i };
    into().push(el);
    if (svg ? closed : VOID.has(tag)) continue;
    if (!svg && RAW.has(tag)) {
      const end = html.slice(i).search(new RegExp(`</${tag}[\\s/>]`, "i"));
      const stop = end === -1 ? html.length : i + end;
      open.push(el);
      text(i, stop, !DECODED.has(tag));
      open.pop();
      const past = html.indexOf(">", stop);
      at = from = past === -1 ? html.length : past + 1;
      continue;
    }
    open.push(el);
  }
  text(from, html.length);
  return top;
}

// =============================================================================
// Positions
// =============================================================================

/**
 * A place in a string or an HTML file that stands for a node of the syntax
 * tree, so that a tag can be what a finding is about. It has no children and
 * no arguments, and its parent is the string it is in.
 */
export class MarkupSpot implements CallNode {
  /** None of the compiler's kinds. */
  readonly kind = -1;
  readonly parent: TsNode | undefined;
  readonly expression: TsNode;
  readonly arguments: readonly TsNode[] = [];
  readonly end: number;
  private readonly start: number;
  private readonly name: string;
  constructor(name: string, start: number, end: number, parent: TsNode | undefined) {
    this.name = name;
    this.start = start;
    this.end = end;
    this.parent = parent;
    this.expression = this;
  }
  forEachChild(): undefined { return undefined; }
  getStart(): number { return this.start; }
  getText(): string { return this.name; }
}

/** A part of a string the source leaves open: `${name}`. */
export interface MarkupHole {
  readonly value: Value;
  readonly node: TsNode;
  /** What it renders between tags, when it is markup itself: a list of rows, one of two texts. */
  readonly content?: readonly RenderNode[];
}

/** The first of the characters that stand for holes; they mean nothing in Unicode. */
const HOLES = 0xe000;
/** The most holes a text can have. */
export const MAX_HOLES = 0x1000;
/** The character that stands for hole number `i`. */
export const holeAt = (i: number): string => String.fromCharCode(HOLES + i);
const HOLE = /[\ue000-\uefff]/g;

/** Where markup comes from. */
export interface MarkupSource {
  readonly K: TsSyntaxKind;
  readonly file: TreeFile;
  /** The string it is in; undefined for a whole file. */
  readonly parent: TsNode | undefined;
  readonly frame: Frame | undefined;
  readonly holes: readonly MarkupHole[];
  /** Where in the file a position in the text is. */
  readonly position: (offset: number) => number;
}

/** Elements that hold only elements: text in them is white space, or a mistake of its own. */
const NO_TEXT = words("html:ul html:ol html:menu html:dl html:table html:thead html:tbody html:tfoot html:tr html:select html:optgroup html:colgroup html:picture html:html html:head");

/** A template of texts and holes, as the syntax tree has one, so that ids made the same way compare equal. */
function templateOf(text: string, spot: TsNode, source: MarkupSource): TsNode {
  const texts = text.split(HOLE);
  const holes = [...text.matchAll(HOLE)].map((m) => source.holes[m[0].charCodeAt(0) - HOLES]!);
  const head = { text: texts[0]! };
  const template = {
    kind: source.K.TemplateExpression, parent: spot, end: spot.end, head,
    templateSpans: holes.map((h, i) => ({ expression: h.node, literal: { text: texts[i + 1]! } })),
    forEachChild<T>(visit: (node: TsNode) => T): T | undefined {
      for (const h of holes) { const found = visit(h.node); if (found !== undefined) return found; }
      return undefined;
    },
    getStart: () => spot.getStart(), getText: () => spot.getText(),
  };
  return template;
}

/** The value of a text with holes in it, and the code it is made of. */
function valueOf(text: string, start: number, end: number, source: MarkupSource): PropValue {
  const spot = new MarkupSpot(text.replace(HOLE, "…"), source.position(start), source.position(end), source.parent);
  const holes = text.match(HOLE);
  if (holes === null) return { value: lit(text), node: spot, file: source.file };
  if (text.length === 1) {
    const { value, node } = source.holes[text.charCodeAt(0) - HOLES]!;
    // `${undefined}` is a text too
    return { value: asText(value), node, file: source.file };
  }
  return { value: { k: "str" }, node: templateOf(text, spot, source), file: source.file };
}

/** A value once it is part of a string. */
function asText(v: Value): Value {
  switch (v.k) {
    case "lit": return lit(String(v.v));
    case "one": return { k: "one", of: v.of.map(asText) };
    case "num": return v;
    default: return { k: "str" };
  }
}

/** The elements of parsed markup, with a place and values the rules can read. */
export function buildMarkup(nodes: readonly MarkupNode[], source: MarkupSource, inside?: QualTag): RenderNode[] {
  const out: RenderNode[] = [];
  const wordsIn = (n: MarkupText): readonly RenderNode[] => {
    const parts: RenderNode[] = [];
    if (inside !== undefined && NO_TEXT.has(inside) && !n.text.match(HOLE)?.some((h) => source.holes[h.charCodeAt(0) - HOLES]!.content !== undefined)) return parts;
    let run = "";
    let from = n.start;
    const flush = (to: number): void => {
      if (run.trim() !== "" && (inside === undefined || !NO_TEXT.has(inside))) parts.push(textNode(valueOf(run.replace(/\s+/g, " "), from, to, source), source, from, to));
      run = "";
    };
    [...n.text].forEach((c, i) => {
      const code = c.charCodeAt(0);
      const hole = code >= HOLES && code < HOLES + MAX_HOLES ? source.holes[code - HOLES] : undefined;
      if (hole?.content === undefined) { run += c; return; }
      flush(n.start + i);
      parts.push(...hole.content);
      from = n.start + i + 1;
    });
    flush(n.end);
    return parts;
  };
  for (const n of nodes) {
    if (n.kind === "text") { out.push(...wordsIn(n)); continue; }
    const spot = new MarkupSpot(n.tag.slice(n.tag.indexOf(":") + 1), source.position(n.start), source.position(n.end), source.parent);
    const attrs = new Map<string, PropValue>();
    let open = false;
    for (const a of n.attrs) {
      // <div ${more}>
      if (a.name.search(HOLE) !== -1) { open = true; continue; }
      const p = valueOf(a.value ?? "", a.start, a.end, source);
      attrs.set(a.name, /^on[a-z]/.test(a.name) ? { ...p, value: { k: "?", is: "fn" } } : p);
    }
    const [only, ...more] = n.children;
    const whole = only?.kind === "text" && more.length === 0 && !NO_TEXT.has(n.tag) && !only.text.match(HOLE)?.some((h) => source.holes[h.charCodeAt(0) - HOLES]!.content !== undefined) ? only : undefined;
    const raw = n.tag === "html:style" || n.tag === "html:script";
    const said = whole !== undefined ? (raw ? whole.text : whole.text.replace(/\s+/g, " ").trim()) : "";
    const el: RenderElement = {
      kind: "element", tag: n.tag, call: spot, file: source.file, frame: source.frame, attrs, open, made: "markup",
      text: said !== "" ? valueOf(said, whole!.start, whole!.end, source) : undefined,
      onclick: undefined, children: whole !== undefined ? [] : buildMarkup(n.children, source, n.tag), native: [], escaped: false, uses: [],
    };
    // An element the page defines itself may show anything
    if (n.tag.startsWith("html:") && n.tag.includes("-")) (el.children as RenderNode[]).push({ kind: "opaque", call: spot, file: source.file, frame: source.frame, why: "external" });
    out.push(el);
  }
  return out;
}

/** Text between elements, as an element that means nothing. */
export function textNode(text: PropValue, source: Pick<MarkupSource, "file" | "parent" | "frame" | "position">, start: number, end: number): RenderElement {
  return {
    kind: "element", tag: "html:span", call: new MarkupSpot("text", source.position(start), source.position(end), source.parent), file: source.file, frame: source.frame,
    attrs: new Map(), open: false, text, onclick: undefined, children: [], native: [], escaped: false, made: "text", uses: [],
  };
}

// =============================================================================
// Whole files
// =============================================================================

/** An HTML file as the kind of file the rules know. */
export function markupFile(fileName: string, text: string): TreeFile {
  const starts = [0, ...[...text.matchAll(/\n/g)].map((m) => m.index + 1)];
  const file: TsSourceFile = {
    fileName, text, isDeclarationFile: false, kind: -1, parent: undefined, end: text.length,
    forEachChild: () => undefined, getStart: () => 0, getText: () => text,
    getLineAndCharacterOfPosition: (position) => {
      let line = 0;
      while (line + 1 < starts.length && starts[line + 1]! <= position) line++;
      return { line, character: position - starts[line]! };
    },
  };
  const none = new Map<never, never>();
  return { file, source: text, fia: none, tagOf: none, factoryOf: none, helperOf: none, libOf: none, targets: none, imports: none, types: none, globalListeners: [], foreign: new Map(), external: new Set(), getters: new Map(), passed: new Set(), setsTitle: false, css: [], made: [], decls: none, loads: { files: [], unresolved: [], computed: false } };
}
