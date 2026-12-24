/**
 * The rules about where elements may appear, checked on the render tree:
 * W113 (head-only elements), W114 and W223 (nesting), W210 and W235 (headings).
 *
 * A finding is about two elements, one of them possibly missing: a `div` and
 * the `p` around it. Each file reports the findings of its own functions, and
 * a finding is reported once: in the function that contains both elements, or
 * else at the call that brings them together.
 */

import type { CheckProblem, TsNode } from "./check";
import {
  ALL_TRAITS,
  DIRECT_CHILD_ALLOWLIST,
  DL_DIV_ALLOWED,
  HEAD_NOSCRIPT_ALLOWED,
  REQUIRED_DIRECT_PARENT,
  forbiddenRulesFor,
  formatTag,
  traitsOfTag,
  type CallAttrHints,
  type QualTag,
} from "./nesting";
import { events, leaks } from "./event-rules";
import { alternatives, declKey, truthy, type FnNode, type Frame, type Interpreter, type RenderElement, type RenderNode, type TreeFile, type Value } from "./render-tree";

/** A place in a file. */
export interface Spot {
  readonly node: TsNode;
  readonly file: TreeFile;
  /** It is something a handler does, so it is the place to change even in another function of the file. */
  readonly inHandler?: boolean;
}

/** Something wrong in a render tree. */
export interface Finding {
  readonly code: CheckProblem["code"];
  /** The element the message is about. */
  readonly at: RenderElement;
  /** The element that makes it wrong; undefined when the place itself does. */
  readonly with: RenderElement | undefined;
  /** The code to change, when it is narrower than the element: a handler, a selector. */
  readonly spot?: Spot | undefined;
  /** The message, given how to name an element: `Row() → tr()`. */
  readonly message: (name: (el: RenderElement) => string) => string;
}

/** A finding, placed in the file that is checked. */
export interface PlacedFinding { readonly code: CheckProblem["code"]; readonly node: TsNode; readonly message: string }

// =============================================================================
// Where a finding is reported
// =============================================================================

const elementKey = (el: RenderElement | undefined): string => (el === undefined ? "-" : `${el.file.file.fileName}:${declKey(el.file.file, el.call)}`);
const findingKey = (f: Finding): string => `${f.code}|${elementKey(f.at)}|${elementKey(f.with)}`;

const frames = (el: RenderElement): Frame[] => {
  const list: Frame[] = [];
  for (let f = el.frame; f !== undefined; f = f.parent) list.push(f);
  return list.reverse();
};

/** Runs the rules on every function of a file, and places what they find. */
export class TreeRules {
  private readonly interpreter: Interpreter;
  private readonly alone = new Map<TsNode, ReadonlySet<string>>();

  constructor(interpreter: Interpreter) { this.interpreter = interpreter; }

  /** What a function's own check reports, as keys: a caller doesn't repeat it. */
  private foundAlone(file: TreeFile, fn: FnNode): ReadonlySet<string> {
    const known = this.alone.get(fn);
    if (known !== undefined) return known;
    this.alone.set(fn, new Set());
    const found = new Set(findings(this.interpreter.renderFunction(file, fn), false, this.interpreter).map(findingKey));
    this.alone.set(fn, found);
    return found;
  }

  /** Whether a function is declared or assigned to a name, so other code can call it. */
  private isNamed(fn: FnNode): boolean {
    return fn.name !== undefined || !this.interpreter.isArgument(fn);
  }

  private enclosingFunction(n: TsNode): FnNode | undefined {
    for (let p = n.parent; p !== undefined; p = p.parent) if (this.interpreter.isFunction(p)) return p;
    return undefined;
  }

  check(file: TreeFile): PlacedFinding[] {
    const interpreter = this.interpreter;
    const placed: PlacedFinding[] = [];
    const done = new Set<string>();

    // Each function outside any other is run by itself; so are the top-level statements
    const roots = new Map<FnNode | undefined, RenderNode[]>();
    interpreter.visited.clear();
    interpreter.executed.clear();
    roots.set(undefined, interpreter.renderModule(file));
    const inline = new Set(interpreter.executed); // a callback written in a top-level call belongs to that call
    for (const n of file.decls.values()) {
      if (interpreter.isFunction(n) && this.enclosingFunction(n) === undefined && (this.isNamed(n) || !inline.has(n))) roots.set(n, interpreter.renderFunction(file, n));
    }
    // Callbacks nothing here runs (event handlers, effects) may still create elements
    for (const [call, kind] of file.fia) {
      if (kind === "effect" || kind === "signal" || kind === "mount" || interpreter.visited.has(call)) continue;
      let start: FnNode | undefined;
      for (let fn = this.enclosingFunction(call); fn !== undefined; fn = this.enclosingFunction(fn)) if (!interpreter.executed.has(fn)) start = fn;
      if (start !== undefined) roots.set(start, interpreter.renderFunction(file, start));
    }

    const ownerOf = (n: TsNode): FnNode | undefined => {
      for (let p: TsNode | undefined = n; p !== undefined; p = p.parent) if (interpreter.isFunction(p) && roots.has(p)) return p;
      return undefined;
    };
    for (const [root, nodes] of roots) {
      const inRoot = (f: TreeFile, n: TsNode): boolean => f.file.fileName === file.file.fileName && ownerOf(n) === root;
      for (const finding of findings(nodes, root === undefined, interpreter)) {
        const { at } = finding;
        // Both elements' calls are the same up to where their paths split: the
        // call after that brings them together, so that is the place to change
        const path = frames(at);
        const otherPath = finding.with !== undefined ? frames(finding.with) : [];
        let split = 0;
        while (split < path.length && path[split] === otherPath[split]) split++;
        const here = path.map((f) => inRoot(f.file, f.call));
        let from = here.indexOf(true, split);
        const direct = from === -1 && inRoot(at.file, at.call);
        if (!direct && from === -1) from = here.lastIndexOf(true);
        if (!direct && from === -1) continue;
        // Reported by the function both elements are in, when it is checked by itself
        const key = findingKey(finding);
        const inside = finding.with !== undefined ? path.slice(0, split) : root === undefined ? [] : path;
        if (inside.some((f) => this.enclosingFunction(f.fn) === undefined && this.foundAlone(f.fnFile, f.fn).has(key))) continue;
        const spot = finding.spot !== undefined && (finding.spot.inHandler === true ? finding.spot.file.file.fileName === file.file.fileName : inRoot(finding.spot.file, finding.spot.node)) ? finding.spot.node : undefined;
        const node = spot ?? (direct ? at.call : path[from]!.call);
        const group = finding.code === "W223" ? "W114" : finding.code;
        const place = `${group}:${declKey(file.file, node)}`;
        if (done.has(place)) continue;
        done.add(place);
        placed.push({
          code: finding.code, node,
          message: finding.message((el) => {
            // Named from the place reported, or from the first call in this function that leads to it
            const list = frames(el);
            const start = el === at ? (direct ? -1 : from) : list.findIndex((f) => inRoot(f.file, f.call));
            const names = start === -1 || (el !== at && inRoot(el.file, el.call)) ? [] : list.slice(start).map((f) => f.name);
            return [...names, leaf(el)].map((n) => `${n}()`).join(" → ");
          }),
        });
      }
    }
    const rendering = (list: readonly RenderNode[]): boolean => list.some((n) => n.kind === "element" || (n.kind === "alt" ? n.branches.some(rendering) : n.kind !== "opaque" && rendering(n.body)));
    const outermost = (n: TsNode): FnNode | undefined => {
      let found: FnNode | undefined;
      for (let p: TsNode | undefined = n; p !== undefined; p = p.parent) if (interpreter.isFunction(p) && roots.has(p)) found = p;
      return found;
    };
    for (const leak of leaks(file, outermost, (fn) => rendering(roots.get(fn as FnNode) ?? []))) placed.push({ code: "W121", ...leak });
    return placed;
  }
}

const leaf = (el: RenderElement): string => el.call.expression.getText(el.file.file).split(".").pop() ?? el.tag;

// =============================================================================
// Reading an element
// =============================================================================

/** An attribute's value when the source fixes it. */
export function constant(el: RenderElement, attr: string): string | number | boolean | null | undefined {
  const v = el.attrs.get(attr)?.value;
  return v?.k === "lit" ? v.v : undefined;
}

const mayBe = (v: Value | undefined, value: string): boolean => v !== undefined && alternatives(v).some((a) => a.k === "lit" && a.v === value);

function hintsOf(el: RenderElement): CallAttrHints {
  const controls = el.attrs.get("controls")?.value;
  return {
    isHiddenInput: el.tag === "html:input" && mayBe(el.attrs.get("type")?.value, "hidden"),
    hasControls: controls !== undefined && truthy(controls) === true,
    hasItemProp: el.attrs.has("itemprop"),
    isLinkWithoutHref: el.tag === "html:a" && !el.attrs.has("href"),
  };
}

/** A heading's level: `h2()`, or `role: "heading"` with `ariaLevel`; undefined when it isn't one. */
function headingLevel(el: RenderElement): number | undefined {
  const role = el.attrs.get("role")?.value;
  if (role !== undefined) {
    if (role.k !== "lit" || role.v !== "heading") return undefined;
    const level = el.attrs.get("aria-level")?.value;
    if (level !== undefined) return level.k === "lit" && Number(level.v) >= 1 ? Number(level.v) : undefined;
    if (el.open) return undefined;
  }
  const m = /^html:h([1-6])$/.exec(el.tag);
  return m !== null ? Number(m[1]) : role !== undefined ? 2 : undefined;
}

// =============================================================================
// The rules
// =============================================================================

/** Every finding in a tree, in document order. `atTop`: it is what a module's top level renders. */
export function findings(nodes: readonly RenderNode[], atTop: boolean, interpreter: Interpreter): Finding[] {
  const found: Finding[] = [];
  headScopes(nodes, atTop, found);
  nesting(nodes, found);
  // At the top level each statement is on its own: an element there has no page around it (W103)
  if (atTop) for (const n of nodes) headings([n], found);
  else headings(nodes, found);
  events(nodes, interpreter, found);
  return found;
}

/** Call `visit` for each node and go into it with the context `visit` returns, or not at all when it returns undefined. */
function walk<C>(nodes: readonly RenderNode[], context: C, visit: (el: RenderElement, context: C) => C | undefined, detached: C): void {
  for (const n of nodes) {
    if (n.kind === "element") {
      const inner = visit(n, context);
      if (inner !== undefined) walk(n.children, inner, visit, detached);
    } else if (n.kind === "alt") for (const b of n.branches) walk(b, context, visit, detached);
    else if (n.kind === "opt" || n.kind === "repeat") walk(n.body, context, visit, detached);
    else if (n.kind === "detached") walk(n.body, detached, visit, detached);
  }
}

/** W113: `title()`, `base()`, `meta()` and `link()` belong in `head()`; `head()` and `body()` don't nest. */
function headScopes(nodes: readonly RenderNode[], atTop: boolean, found: Finding[]): void {
  const HEAD_ONLY = new Set(["html:title", "html:base", "html:meta", "html:link"]);
  type Place = { readonly in: "head" | "body"; readonly el: RenderElement | undefined } | { readonly in: "none"; readonly el: undefined };
  const loose: RenderElement[] = [];
  let body: RenderElement | undefined;
  walk<Place>(nodes, { in: "none", el: undefined }, (el, place) => {
    const add = (message: Finding["message"]): void => { found.push({ code: "W113", at: el, with: place.el, message }); };
    if (HEAD_ONLY.has(el.tag)) {
      // Microdata `<meta itemprop>` and `<link itemprop>` are valid in the body
      if ((el.tag === "html:meta" || el.tag === "html:link") && el.attrs.has("itemprop")) return undefined;
      if (place.in === "body" || (place.in === "none" && atTop)) add((name) => `${name(el)} renders ${formatTag(el.tag)}, which is only valid inside head(). Move ${name(el).split(" → ")[0]} into head(() => ...).`);
      else if (place.in === "none") loose.push(el);
      return undefined;
    }
    if (el.tag === "html:head") {
      if (place.in === "body") add(() => "head() cannot be called inside body() or a body element. Call head() at the top level or directly inside html(() => ...).");
      return { in: "head", el };
    }
    if (el.tag === "html:body") {
      if (place.in === "head") add(() => "body() cannot be called inside head(). Call body() at the top level or directly inside html(() => ...).");
      return { in: "body", el };
    }
    if (el.tag === "html:html") {
      if (place.in !== "none") add(() => "html() cannot be called inside head() or body(). Call html() at the top level of the page.");
      return { in: "none", el: undefined };
    }
    if (el.tag === "html:noscript" || el.tag === "html:style" || el.tag === "html:script" || el.tag === "html:template") return place;
    if (place.in === "head") return place; // W114's to report
    if (place.in === "none") body ??= el;
    return { in: "body", el };
  }, { in: "body", el: undefined });
  // A function that renders both can't be called anywhere
  if (body !== undefined && !atTop) {
    const other = body;
    for (const el of loose) found.push({ code: "W113", at: el, with: other, message: (name) => `This function calls both ${name(el)} (head-only) and body content (${name(other)}). Move ${name(el).split(" → ")[0]} into head(() => ...).` });
  }
}

/** W114 and W223: what may be inside what. */
function nesting(nodes: readonly RenderNode[], found: Finding[]): void {
  type Chain = readonly RenderElement[]; // nearest first
  const HEAD_NESTED = new Set(["html:head>html:body", "html:body>html:head", "html:head>html:html", "html:body>html:html"]);

  const directChild = (el: RenderElement, chain: Chain): boolean => {
    const child = el.tag;
    const parentEl = chain[0];
    const parent = parentEl?.tag;
    const has = (tag: QualTag): RenderElement | undefined => chain.find((a) => a.tag === tag);
    const add = (other: RenderElement | undefined, message: Finding["message"]): true => { found.push({ code: "W114", at: el, with: other, message }); return true; };
    if (parentEl === undefined || parent === undefined) return false;
    // W113's to report
    if (HEAD_NESTED.has(`${parent}>${child}`)) return true;
    if ((child === "html:title" || child === "html:base" || ((child === "html:meta" || child === "html:link") && !el.attrs.has("itemprop"))) && has("html:head") === undefined) return true;

    const svg = has("svg:svg");
    if (child.startsWith("svg:") && child !== "svg:svg") {
      if (svg === undefined && parent !== "svg:foreignObject" && !parent.startsWith("svg:")) return add(parentEl, (name) => `${name(el)} is an SVG element and must be rendered inside svg(() => ...), not ${formatTag(parent)}.`);
    } else if (child.startsWith("html:") && svg !== undefined) {
      return add(svg, (name) => `${name(el)} is an HTML element inside <svg>: the HTML parser breaks out of SVG. Wrap it in svgForeignObject(() => ...).`);
    }

    const head = has("html:head");
    if (parent === "html:noscript" && head !== undefined && !HEAD_NOSCRIPT_ALLOWED.has(child)) {
      return add(parentEl, (name) => `${name(el)} cannot appear inside <head><noscript>. Only link(), style(), and meta() are valid there.`);
    }
    const inDlDiv = parent === "html:div" && chain[1]?.tag === "html:dl";
    if (inDlDiv && !DL_DIV_ALLOWED.has(child)) {
      return add(parentEl, (name) => `${name(el)} cannot be a direct child of <div> inside <dl>. Only dt(), dd(), script(), and template() belong there.`);
    }
    const allow = DIRECT_CHILD_ALLOWLIST[parent];
    if (allow !== undefined && !allow.allowed.has(child)) return add(parentEl, (name) => `${name(el).includes(" → ") ? `${name(el)}: ` : ""}${allow.message(parent, child)}`);
    const required = REQUIRED_DIRECT_PARENT[child];
    if (required !== undefined && !required.parents.includes(parent) && !((child === "html:dt" || child === "html:dd") && inDlDiv)) {
      return add(parentEl, (name) => `${name(el)} must be rendered inside ${required.hint}, not ${formatTag(parent)}.`);
    }
    if (child === "html:area" && has("html:map") === undefined) return add(parentEl, (name) => `${name(el)} must appear inside a <map> element.`);
    return false;
  };

  const ancestors = (el: RenderElement, chain: Chain): void => {
    const traits = traitsOfTag(el.tag, hintsOf(el));
    for (const ancestor of chain) {
      if (ancestor.tag === "html:summary") continue; // may hold a heading
      for (const rule of forbiddenRulesFor(ancestor.tag)) {
        if (!ALL_TRAITS.some((bit) => (traits & rule.trait & bit) !== 0)) continue;
        found.push({ code: rule.code, at: el, with: ancestor, message: (name) => rule.message(ancestor.tag, name(el)) });
        return;
      }
    }
  };

  walk<Chain>(nodes, [], (el, chain) => {
    if (!directChild(el, chain)) ancestors(el, chain);
    order(el, found);
    if (el.tag === "html:template") return [];
    if (el.tag === "svg:foreignObject") return [el];
    return [el, ...chain];
  }, []);
}

/** W114: how many of a child there may be, and where among its siblings. */
function order(parent: RenderElement, found: Finding[]): void {
  const items = parent.children.filter((n) => n.kind === "element");
  const add = (at: RenderElement, other: RenderElement, message: string): void => { found.push({ code: "W114", at, with: other, message: () => message }); };
  const only = (matches: (tag: QualTag) => boolean, what: string): RenderElement | undefined => {
    const same = items.filter((it) => matches(it.tag));
    for (const extra of same.slice(1)) add(extra, same[0]!, `${formatTag(parent.tag)} may contain only one ${what}.`);
    return same[0];
  };
  const is = (tag: QualTag) => (t: QualTag): boolean => t === tag;
  const first = (it: RenderElement | undefined, name: string): void => {
    if (it !== undefined && items[0] !== it) add(it, items[0]!, `${name}() must be the first child of ${formatTag(parent.tag)}.`);
  };
  switch (parent.tag) {
    case "html:details": first(only(is("html:summary"), "summary()"), "summary"); break;
    case "html:fieldset": first(only(is("html:legend"), "legend()"), "legend"); break;
    case "html:figure": {
      const caption = only(is("html:figcaption"), "figcaption()");
      if (caption !== undefined && items[0] !== caption && items[items.length - 1] !== caption && !parent.children.slice(parent.children.indexOf(caption) + 1).every((n) => n.kind !== "element")) {
        add(caption, items[0]!, "figcaption() must be the first or last child of <figure>.");
      }
      break;
    }
    case "html:picture": {
      const img = only(is("html:img"), "img()");
      if (img !== undefined) for (const it of items.slice(items.indexOf(img))) if (it.tag === "html:source") add(it, img, "source() after img() inside <picture> is ignored by browsers. Put source() before img().");
      break;
    }
    case "html:table":
      first(only(is("html:caption"), "caption()"), "caption");
      only(is("html:thead"), "thead()");
      only(is("html:tfoot"), "tfoot()");
      break;
    case "html:hgroup": only((t) => /^html:h[1-6]$/.test(t), "heading (h1–h6)"); break;
    case "html:head":
      only(is("html:title"), "title()");
      only(is("html:base"), "base()");
      break;
  }
}

/** W210 and W235: heading levels go down one at a time, from a single `h1`. */
function headings(nodes: readonly RenderNode[], found: Finding[]): void {
  type Item =
    | { readonly kind: "heading"; readonly level: number; readonly el: RenderElement }
    | { readonly kind: "alt"; readonly branches: readonly (readonly Item[])[] }
    | { readonly kind: "opt" | "scope"; readonly body: readonly Item[] };
  const flow = (list: readonly RenderNode[]): Item[] => list.flatMap((n): Item[] => {
    switch (n.kind) {
      case "alt": return [{ kind: "alt", branches: n.branches.map(flow) }];
      case "opt":
      case "repeat": return [{ kind: "opt", body: flow(n.body) }];
      case "detached": return [{ kind: "scope", body: flow(n.body) }];
      case "opaque": return [];
      case "element": {
        const level = headingLevel(n);
        if (level !== undefined) return [{ kind: "heading", level, el: n }];
        if (n.tag === "html:head" || n.tag === "html:template" || n.tag === "html:noscript" || n.tag.startsWith("svg:")) return [];
        return n.tag === "html:dialog" ? [{ kind: "scope", body: flow(n.children) }] : flow(n.children);
      }
    }
  });
  /** An `h1` that `items` always render. */
  const always = (items: readonly Item[]): RenderElement | undefined => {
    for (const it of items) {
      if (it.kind === "heading" && it.level === 1) return it.el;
      if (it.kind === "alt" && it.branches.length > 0) {
        const each = it.branches.map(always);
        if (each.every((el) => el !== undefined)) return each[0];
      }
    }
    return undefined;
  };
  interface State { previous: { readonly level: number; readonly el: RenderElement } | undefined; h1: RenderElement | undefined }
  const run = (items: readonly Item[], state: State, later: RenderElement | undefined): State => {
    items.forEach((it, i) => {
      const next = it.kind === "scope" ? undefined : always(items.slice(i + 1)) ?? later;
      if (it.kind === "heading") {
        const { level, el } = it;
        const { previous, h1 } = state;
        if (level === 1 && h1 !== undefined) {
          found.push({ code: "W235", at: el, with: h1, message: (name) => `${name(el)} creates a second level-1 heading (<h1>) after ${name(h1)}. Use a single h1() for the page's main heading and h2()–h6() for subsections.` });
        } else if (previous === undefined && level > 1 && h1 === undefined && next !== undefined) {
          found.push({ code: "W210", at: el, with: next, message: (name) => `${name(el)} appears before h1(). Put h1() first and go down one heading level at a time.` });
        } else if (previous !== undefined && level > previous.level + 1) {
          found.push({ code: "W210", at: el, with: previous.el, message: (name) => `${name(el)} follows h${previous.level}() without h${previous.level + 1}(). Go one heading level at a time and use CSS to change how it looks.` });
        }
        state.previous = { level, el };
        if (level === 1) state.h1 ??= el;
      } else if (it.kind === "alt") {
        const ends = it.branches.map((b) => run(b, { ...state }, next));
        if (ends.every((s) => s.h1 !== undefined)) state.h1 ??= ends[0]?.h1;
        const levels = ends.map((s) => s.previous);
        if (levels.length > 0 && levels.every((p) => p !== undefined)) state.previous = levels.reduce((a, b) => (b.level < a.level ? b : a));
      } else if (it.kind === "opt") run(it.body, { ...state }, next);
      else run(it.body, { previous: undefined, h1: undefined }, undefined);
    });
    return state;
  };
  run(flow(nodes), { previous: undefined, h1: undefined }, undefined);
}
