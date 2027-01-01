/**
 * W124: `query("dialog")` when nothing the project creates can match.
 *
 * What a lookup can find is worked out for the whole project: each element a
 * page renders, in its place, and each one code outside a page creates. Then
 * what may add to that or change it: elements made with `createElement()`,
 * classes and ids set later, elements that are moved. A lookup is reported only
 * when none of it can match. When an element can come from somewhere the source
 * doesn't show (an HTML file, content set as HTML, a package), a lookup nothing
 * matches is listed as unchecked instead ({@link CheckLookup}).
 *
 * An element behind `Show`, `Match` or `Each` counts as created: whether it is
 * there now is what the `Result` is for.
 */

import type { TsNode, TsSyntaxKind } from "./analyzer";
import { layOut, type Place } from "./event-rules";
import { editAt, type CheckFix } from "./fixes";
import { LoadedTogether, importedBy, withoutEnding } from "./loads";
import { formatTag } from "./nesting";
import { Timeline, type Away, type Sought } from "./presence";
import { ANY_NUMBER, ANY_TEXT, LOOKUPS, alternatives, attrName, lit, type CallNode, type FnNode, type Interpreter, type RenderElement, type RenderNode, type TreeFile, type Value } from "./render-tree";
import { current, matches, meet, parseSelector, type Changed, type Described, type Selector } from "./selectors";
import type { PlacedFinding, TreeRules } from "./tree-rules";

/** Why a lookup isn't checked. */
export type Unchecked = "selector" | "root" | "no-page" | "html-file" | "html" | "element" | "external" | "limit";

/** An element a lookup may find, with those around it. */
interface Spot {
  readonly el: Described;
  readonly ancestors: readonly Described[];
  /** Whether nothing is around the last of them. */
  readonly whole: boolean;
  /** The call that renders it, and those of its ancestors. */
  readonly call: CallNode | undefined;
  readonly inside: ReadonlySet<CallNode>;
  /** The file it is made in; undefined for one of an HTML file. */
  readonly file: TreeFile | undefined;
  /** For one that is rendered: itself. */
  readonly made: RenderElement | undefined;
}

/** A reason there may be more elements than the source shows. */
interface More {
  readonly why: Unchecked;
  /** Where it comes from; undefined when it goes for every file. */
  readonly file: TreeFile | undefined;
}

/** Everything a lookup may find. */
interface World {
  readonly spots: readonly Spot[];
  /** Why there may be more than what is rendered; undefined when there isn't. */
  readonly more: Unchecked | undefined;
  /** All those reasons, with the files they are in. */
  readonly mores: readonly More[];
  /** The files that render a page, or into one. */
  readonly entries: readonly TreeFile[];
  /** The files the pages load; undefined when that isn't known. */
  readonly loaded: ReadonlySet<TreeFile> | undefined;
  readonly changed: Changed;
  /** Whether code moves elements, so that what is around one isn't known. */
  readonly moves: boolean;
}

interface AccessNode extends TsNode { readonly expression: TsNode; readonly name: TsNode }
interface AssignNode extends TsNode { readonly left: TsNode; readonly operatorToken: TsNode; readonly right: TsNode }
interface NewNode extends TsNode { readonly expression: TsNode }
interface ObjectNode extends TsNode { readonly properties: readonly (TsNode & { readonly name?: TsNode })[] }

/** Elements every page has, whoever writes them: a browser or `fia build` adds the ones that are missing. */
const STANDING: ReadonlySet<string> = new Set(["html", "head", "body", "meta", "title", "base", "link", "script", "style"]);
/** Attributes the browser, a person or Fia itself changes. */
const LIVE = /^(?:open|style|popover|value|checked|selected|muted|data-fia-.*)$/;
const MOVES: ReadonlySet<string> = new Set(["append", "appendChild", "prepend", "insertBefore", "replaceChildren", "replaceChild", "replaceWith", "before", "after", "insertAdjacentElement", "moveBefore", "insertNode", "surroundContents", "setDragImage", "attachShadow", "assign"]);
/** Methods that read HTML from text, and properties that do. */
const PARSES: ReadonlySet<string> = new Set(["insertAdjacentHTML", "setHTML", "setHTMLUnsafe", "parseHTMLUnsafe", "parseHTML", "createContextualFragment", "parseFromString", "write", "writeln", "execCommand", "importNode", "adoptNode"]);
const HTML_PROPS: ReadonlySet<string> = new Set(["innerHTML", "outerHTML", "designMode"]);
/** A table's own methods, and what they create. */
const TABLE_PARTS: ReadonlyMap<string, readonly string[]> = new Map([["insertRow", ["tr", "tbody"]], ["insertCell", ["td"]], ["createTHead", ["thead"]], ["createTFoot", ["tfoot"]], ["createTBody", ["tbody"]], ["createCaption", ["caption"]]]);
/** Lists of words that are an attribute, besides `classList`. */
const TOKEN_LISTS: ReadonlyMap<string, string> = new Map([["relList", "rel"], ["sandbox", "sandbox"], ["part", "part"], ["htmlFor", "for"], ["controlsList", "controlslist"]]);
const CONSTRUCTED: ReadonlyMap<string, string> = new Map([["Image", "img"], ["Option", "option"], ["Audio", "audio"]]);

const element = (tag: string, attrs: ReadonlyMap<string, { readonly value: Value }> = new Map(), open = false): Described => ({ tag, attrs, open, escaped: false });
const HTML = element("html:html", new Map(), true);
const BODY = element("html:body", new Map(), true);
const tagOf = (el: Described): string => el.tag.slice(el.tag.indexOf(":") + 1).toLowerCase();

/** A string value as a form: its text, with {@link ANY_TEXT} for what isn't known. */
function formsOf(v: Value): readonly string[] {
  return alternatives(current(v)).flatMap((a) => (a.k === "lit" ? (a.v === null || a.v === undefined || a.v === false ? [] : [String(a.v)]) : a.k === "num" ? [ANY_NUMBER] : a.k === "str" ? [a.form ?? ANY_TEXT] : a.k === "bool" ? [] : [ANY_TEXT]));
}

/** The attribute of a `dataset` property: `rowId` → `data-row-id`. */
const dataName = (prop: string): string => `data-${prop.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;

/** Code that gives an element classes, or takes them away. */
export interface ClassSite {
  readonly file: TreeFile;
  /** The call, or what is assigned: what a {@link ClassStep} is at. */
  readonly node: TsNode;
  /** The classes, as forms; {@link ANY_TEXT} for those the source doesn't fix. */
  readonly forms: readonly string[];
  /** For code that writes the whole `class`, and so takes all others away: what it writes, one for each way it may turn out. */
  readonly keeps?: readonly string[];
}

/** What the code of one file does to elements besides rendering them. */
interface Changes {
  readonly file: TreeFile;
  /** Forms of the classes and ids it sets, and the attributes. */
  readonly classes: readonly string[];
  /** Where it gives an element classes, and which. Taking one away gives none. */
  readonly gives: readonly ClassSite[];
  /** Where it takes classes away, or may. */
  readonly takes: readonly ClassSite[];
  readonly ids: readonly string[];
  readonly attributes: readonly string[];
  readonly made: readonly { readonly tag: string; readonly call: CallNode | undefined }[];
  readonly moves: boolean;
  readonly more: Unchecked | undefined;
}

/** Read what a file's code changes. */
function changesOf(file: TreeFile, interpreter: Interpreter, K: TsSyntaxKind): Changes {
  const classes: string[] = [];
  const gives: ClassSite[] = [];
  const give = (node: TsNode, ...forms: readonly string[]): void => { classes.push(...forms); gives.push({ file, node, forms }); };
  const takes: ClassSite[] = [];
  const take = (node: TsNode, forms: readonly string[] = [ANY_TEXT], keeps?: readonly string[]): void => { takes.push({ file, node, forms, ...(keeps !== undefined ? { keeps } : {}) }); };
  const ids: string[] = [];
  const attributes: string[] = [];
  const made: { readonly tag: string; readonly call: CallNode | undefined }[] = [];
  let moves = false;
  let more: Unchecked | undefined;
  const text = (n: TsNode): string => n.getText(file.file);
  const valueOf = (n: TsNode | undefined): Value => (n === undefined ? { k: "?" } : interpreter.valueAt(file, n));
  const set = (name: string, value: Value, at: TsNode): void => {
    if (name === "class") { const forms = formsOf(value); give(at, ...forms); take(at, [ANY_TEXT], forms); }
    else if (name === "id") ids.push(...formsOf(value));
    else attributes.push(name);
  };
  const setNamed = (name: TsNode | undefined, value: TsNode | undefined, at: TsNode, removes = false): void => {
    for (const form of formsOf(valueOf(name))) {
      if (form.includes(ANY_TEXT)) { if (removes) classes.push(ANY_TEXT); else give(at, ANY_TEXT); take(at); ids.push(ANY_TEXT); attributes.push(ANY_TEXT); }
      else if (removes && form.toLowerCase() === "class") { classes.push(ANY_TEXT); take(at); }
      else set(form.toLowerCase(), valueOf(value), at);
    }
  };
  /** `x.name`, or `x["name"]`: what is asked for, and of what. */
  const member = (n: TsNode): { readonly of: TsNode; readonly name: string } | undefined => {
    if (n.kind === K.PropertyAccessExpression) return { of: (n as AccessNode).expression, name: text((n as AccessNode).name) };
    if (n.kind !== K.ElementAccessExpression) return undefined;
    const { expression, argumentExpression } = n as TsNode & { readonly expression: TsNode; readonly argumentExpression: TsNode };
    return argumentExpression.kind === K.StringLiteral ? { of: expression, name: text(argumentExpression).slice(1, -1) } : undefined;
  };
  /** A list handed on: `const { classList } = el`, `Object.assign(el.dataset, …)`. What is done with it isn't followed. */
  const handedOn = (name: string, at: TsNode): void => {
    if (name === "classList") { give(at, ANY_TEXT); take(at); }
    else if (name === "dataset") attributes.push(dataName(ANY_TEXT));
    else attributes.push(...[TOKEN_LISTS.get(name)].filter((a) => a !== undefined));
  };
  /** `el.id = …`. `right`: undefined when it isn't known what is written. */
  const write = (left: TsNode, right: TsNode | undefined): void => {
    if (left.kind === K.ObjectLiteralExpression || left.kind === K.ArrayLiteralExpression) {
      // ({ id: el.id } = saved), [el.id] = ids
      const into = (n: TsNode): void => { if (member(n) !== undefined) write(n, undefined); else n.forEachChild(into); };
      into(left);
      return;
    }
    const to = member(left);
    if (to !== undefined) {
      const { name } = to;
      const from = member(to.of)?.name;
      if (HTML_PROPS.has(name)) more ??= "html";
      else if (from === "dataset") attributes.push(dataName(name));
      else if (from === "classList" || name === "classList") { give(right ?? left, ANY_TEXT); take(right ?? left); }
      else set(attrName(name), right === undefined ? { k: "str" } : valueOf(right), right ?? left);
    } else if (left.kind === K.ElementAccessExpression) {
      // el[name] = value, and el.dataset[key] = value
      const { expression, argumentExpression } = left as TsNode & { readonly expression: TsNode; readonly argumentExpression: TsNode };
      if (/\bdataset$/.test(text(expression))) attributes.push(...formsOf(valueOf(argumentExpression)).map(dataName));
      else setNamed(argumentExpression, right, left);
    }
  };
  const visit = (n: TsNode): void => {
    if (file.external.has(n) && mayRender(file, n)) more ??= "external";
    switch (n.kind) {
      case K.BinaryExpression: {
        const { left, operatorToken, right } = n as AssignNode;
        if (operatorToken.kind !== K.EqualsToken && !(operatorToken.kind >= K.FirstCompoundAssignment && operatorToken.kind <= K.LastCompoundAssignment)) break;
        write(left, operatorToken.kind === K.EqualsToken ? right : undefined);
        break;
      }
      case K.NewExpression: {
        const tag = CONSTRUCTED.get(text((n as NewNode).expression));
        if (tag !== undefined) made.push({ tag: `html:${tag}`, call: undefined });
        break;
      }
      case K.ForOfStatement: case K.ForInStatement:
        write((n as TsNode & { readonly initializer: TsNode }).initializer, undefined); // for (el.id of ids)
        break;
      case K.BindingElement: {
        const { propertyName, name } = n as TsNode & { readonly propertyName?: TsNode; readonly name?: TsNode };
        const from = propertyName ?? name; // none for the first of `const [, second] = pair`
        if (from !== undefined) handedOn(text(from), n);
        break;
      }
      case K.PropertyAccessExpression: case K.ElementAccessExpression: {
        const p = n.parent;
        const name = member(n)?.name;
        const read = p !== undefined && (p.kind === K.PropertyAccessExpression || p.kind === K.ElementAccessExpression) && (p as AccessNode).expression === n;
        // console.log(el.classList) only shows it
        const logged = p?.kind === K.CallExpression && (p as CallNode).expression !== n && /^console\??\.\w+$/.test(text((p as CallNode).expression));
        if (name !== undefined && !logged && (!read || p.kind === K.ElementAccessExpression && name === "classList")) handedOn(name, n);
        break;
      }
      case K.CallExpression: {
        const call = n as CallNode;
        const name = file.libOf.get(call);
        const [first, second] = call.arguments;
        if (file.fia.has(call) && file.fia.get(call) === "element" && !file.tagOf.has(call)) more ??= "element";
        if (name === undefined) break;
        const spread = call.arguments.some((a) => a.kind === K.SpreadElement);
        const list = member(call.expression);
        const on = list === undefined ? undefined : member(list.of)?.name;
        const words = on === undefined ? undefined : TOKEN_LISTS.get(on);
        if (words !== undefined) attributes.push(words);
        made.push(...(TABLE_PARTS.get(name) ?? []).map((tag) => ({ tag: `html:${tag}`, call: undefined })));
        if (/^set(?:NamedItem|AttributeNode)/.test(name) || (name === "set" && text(call.expression) === "Reflect.set")) setNamed(undefined, undefined, call);
        if (on === "classList" && /^(?:add|remove|toggle|replace)$/.test(name)) {
          const forms = call.arguments.map((arg) => (spread ? [ANY_TEXT] : formsOf(valueOf(arg))));
          if (name !== "add") take(call, name === "remove" || spread ? forms.flat() : forms[0]);
          if (name === "remove") classes.push(...forms.flat());
          else if (name === "replace" && !spread) { classes.push(...(forms[0] ?? [])); give(call, ...forms.slice(1).flat()); }
          else give(call, ...forms.flat());
        } else if (/^(?:set|toggle)Attribute$/.test(name)) setNamed(first, second, call);
        else if (name === "removeAttribute") setNamed(first, undefined, call, true);
        else if (/^setAttribute(?:NS|Node|NodeNS)$/.test(name)) setNamed(undefined, undefined, call);
        else if (/^remove(?:NamedItem(?:NS)?|Attribute(?:NS|Node))$/.test(name)) take(call);
        else if (name === "createElement" || name === "createElementNS") {
          for (const form of formsOf(valueOf(name === "createElement" ? first : second))) {
            if (form.includes(ANY_TEXT)) more ??= "element";
            else made.push({ tag: `html:${form.toLowerCase()}`, call });
          }
        } else if (PARSES.has(name)) more ??= "html";
        else if (name === "assign" && first?.kind !== K.ObjectLiteralExpression) {
          // Object.assign(el, { id: "x" })
          for (const from of call.arguments.slice(1)) {
            if (from.kind !== K.ObjectLiteralExpression) setNamed(undefined, undefined, call);
            else for (const p of (from as ObjectNode).properties) { if (p.name === undefined) setNamed(undefined, undefined, call); else set(attrName(text(p.name).replace(/^["']|["']$/g, "")), { k: "str" }, call); }
          }
        }
        if (MOVES.has(name) && name !== "assign") moves = true;
        break;
      }
    }
    n.forEachChild(visit);
  };
  file.file.forEachChild(visit);
  return { file, classes, gives, takes, ids, attributes, made, moves, more };
}

/** Whether what a function outside the project returns lets it have put something on the page, as `unfollowed` has it. */
function mayRender(file: TreeFile, n: TsNode): boolean {
  const type = file.types.get(n);
  return type === undefined || alternatives(type).some((r) => (r.k === "lit" && r.v === undefined) || (r.k === "?" && r.is !== "fn"));
}

const VOID = /^(?:area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/;

/** The elements of an HTML file, each with those around it. */
export function readHtml(html: string): readonly { readonly el: Described; readonly ancestors: readonly Described[] }[] {
  const found: { el: Described; ancestors: readonly Described[] }[] = [];
  let around: Described[] = []; // nearest first
  const decoded = (value: string): string => value.replace(/&(?:amp|quot|lt|gt|#39);/g, (e) => ({ "&amp;": "&", "&quot;": "\"", "&lt;": "<", "&gt;": ">", "&#39;": "'" })[e] ?? e);
  const TOKEN = /<!--[\s\S]*?(?:-->|$)|<![^>]*>|<(\/?)([a-z][^\s/>]*)((?:"[^"]*"|'[^']*'|[^"'>])*)>/gi;
  for (let m = TOKEN.exec(html); m !== null; m = TOKEN.exec(html)) {
    const tag = m[2]?.toLowerCase();
    if (tag === undefined) continue;
    if (m[1] === "/") {
      const at = around.findIndex((a) => tagOf(a) === tag);
      if (at !== -1) around = around.slice(at + 1);
      continue;
    }
    const attrs = new Map<string, { readonly value: Value }>();
    for (const [, name, a, b, c] of m[3]!.matchAll(/([^\s=/"'>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) if (!attrs.has(name!.toLowerCase())) attrs.set(name!.toLowerCase(), { value: lit(decoded(a ?? b ?? c ?? "")) });
    const el = element(`html:${tag}`, attrs);
    found.push({ el, ancestors: around });
    if (VOID.test(tag) || m[3]!.endsWith("/")) continue;
    if (tag === "script" || tag === "style" || tag === "textarea" || tag === "title") {
      const end = html.toLowerCase().indexOf(`</${tag}`, TOKEN.lastIndex);
      TOKEN.lastIndex = end === -1 ? html.length : end;
      if (end === -1) break;
    }
    around = [el, ...around];
  }
  return found;
}

/** How many letters to change, add or take to make one text the other. */
function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next.push(Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)));
    row = next;
  }
  return row[b.length]!;
}
/** The one of `names` that `wanted` was probably meant to be. */
export function nearest(wanted: string, names: Iterable<string>): string | undefined {
  const plain = (s: string): string => s.toLowerCase().replace(/[-_]/g, "");
  let best: { readonly name: string; readonly by: number } | undefined;
  for (const name of names) {
    const by = plain(name) === plain(wanted) ? 0 : distance(name, wanted);
    if (by <= Math.max(1, Math.floor(wanted.length / 4)) && (best === undefined || by < best.by)) best = { name, by };
  }
  return best?.name;
}

/** A script written in an HTML file that imports: `<script type="module">import "./main.ts"</script>`. */
const IMPORTS_INLINE = /<script\b(?![^>]*\ssrc\s*=)[^>]*>(?:(?!<\/script)[\s\S])*?\bimport\b/i;

/** Whether what a file's top level renders is a page, or goes into one. */
function makesPage(nodes: readonly RenderNode[]): boolean {
  let found = layOut(nodes).some((p) => p.el.tag === "html:html" || p.el.tag === "html:body");
  mountsIn(nodes, () => { found = true; });
  return found;
}

/** What {@link Lookups.check} found out about a file's lookups. */
export interface CheckedLookups {
  readonly findings: readonly PlacedFinding[];
  readonly unchecked: readonly { readonly call: CallNode; readonly selector: string; readonly why: Unchecked }[];
}

/** Checks every `query()`, `queryAll()` and `closest()` of a project. */
export class Lookups {
  private readonly interpreter: Interpreter;
  private readonly rules: TreeRules;
  /** The text of every page there is; undefined when nobody said. */
  private readonly pages: readonly string[] | undefined;
  /** The text of the pages that were found: there may be others. */
  private readonly found: readonly string[];
  private world: World | undefined;
  private changes: readonly Changes[] | undefined;
  private readonly checked = new Map<TreeFile, CheckedLookups>();
  private together: LoadedTogether | undefined;
  private readonly timelines = new Map<TreeFile, ReturnType<Lookups["timelineOf"]>>();

  constructor(interpreter: Interpreter, rules: TreeRules, pages: readonly string[] | undefined, found: readonly string[]) {
    this.interpreter = interpreter;
    this.rules = rules;
    this.pages = pages;
    this.found = found;
  }

  /** What the code of each file changes. */
  private get changed(): readonly Changes[] {
    return (this.changes ??= [...this.interpreter.files.values()].map((f) => changesOf(f, this.interpreter, this.interpreter.K)));
  }

  /** The code of the project that may give an element the class `name`. */
  givesClass(name: string): readonly ClassSite[] {
    return this.changed.flatMap((c) => c.gives.filter((g) => g.forms.some((form) => form.split(/\s+/).some((f) => meet(f, name)))));
  }

  /** The code of the project that may take the class `name` away from an element. */
  takesClass(name: string): readonly ClassSite[] {
    const isKept = ({ keeps }: ClassSite): boolean => keeps !== undefined && keeps.length > 0 && keeps.every((text) => text.split(/\s+/).includes(name));
    return this.changed.flatMap((c) => c.takes.filter((t) => !isKept(t) && t.forms.some((form) => meet(form, name))));
  }

  /** Whether code sets a class with this text in it; `whole`: a class of this name, alone or with others. */
  setsClassWith(text: string, whole = false): boolean {
    const wanted = whole ? text : ANY_TEXT + text + ANY_TEXT;
    return this.changed.some((c) => c.classes.some((form) => (whole ? form.split(/\s+/) : [form]).some((f) => meet(f, wanted))));
  }

  /** Code that renders outside what a page's own statements run: handlers, and functions nothing in the project calls. */
  private unrun(ran: ReadonlySet<TsNode>): { readonly file: TreeFile; readonly fn: FnNode }[] {
    const { interpreter } = this;
    const found: { file: TreeFile; fn: FnNode }[] = [];
    for (const file of interpreter.files.values()) {
      const starts = new Set<FnNode>();
      for (const call of [...file.fia.keys(), ...file.targets.keys(), ...file.helperOf.keys()]) {
        let start: FnNode | undefined;
        for (let n = call.parent; n !== undefined; n = n.parent) if (interpreter.isFunction(n) && !ran.has(n)) start = n;
        if (start !== undefined) starts.add(start);
      }
      for (const fn of starts) found.push({ file, fn });
    }
    return found;
  }

  private read(): World {
    const { interpreter } = this;
    // The modules as they run; then handlers by themselves, which don't know their elements
    for (const file of interpreter.files.values()) this.rules.moduleOf(file);
    interpreter.noting = false;
    const world = this.readAll();
    interpreter.noting = true;
    return world;
  }

  private readAll(): World {
    const { interpreter } = this;
    const before = new Map(interpreter.unfollowed);
    const trees: (readonly RenderNode[])[] = [];
    const entries: TreeFile[] = [];
    const ran = new Set<TsNode>();
    for (const file of interpreter.files.values()) {
      const root = this.rules.moduleOf(file);
      trees.push(root.nodes);
      if (makesPage(root.nodes)) entries.push(file);
      for (const fn of root.runs) ran.add(fn);
    }
    let endless = false;
    const executed = new Set(interpreter.executed);
    interpreter.executed.clear(); // from here on, what these runs run
    for (let fresh: readonly (readonly RenderNode[])[] = [...trees]; fresh.length > 0;) {
      // A component that calls itself: the tree has the first, and stops at the call
      const cuts = interpreter.presence.loosely(undefined, () => interpreter.renderCuts(fresh, ran));
      endless ||= cuts === undefined;
      const started: (readonly RenderNode[])[] = [];
      for (const { file, fn } of this.unrun(ran)) {
        const lookups = new Map(interpreter.lookups);
        started.push(interpreter.presence.loosely(fn, () => interpreter.renderFunction(file, fn)));
        ran.add(fn);
        for (const inner of interpreter.executed) ran.add(inner);
        // A handler was run where it is written, which says more about what it looks for than running it alone
        if (interpreter.traced.has(fn)) { interpreter.lookups.clear(); for (const [call, seen] of lookups) interpreter.lookups.set(call, seen); }
      }
      trees.push(...(cuts ?? []), ...started);
      fresh = started; // those may hold handlers of their own
    }
    for (const fn of executed) interpreter.executed.add(fn);

    const changes = this.changed;
    const moves = changes.some((c) => c.moves);
    let more: Unchecked | undefined;
    const mores: More[] = [];
    if ([...interpreter.unfollowed.values()].some((u) => u.why === "limit") || endless) { more = "limit"; mores.push({ why: "limit", file: undefined }); }
    // The handlers were run only for the elements they create: the summary is about what is rendered
    for (const call of interpreter.unfollowed.keys()) if (!before.has(call)) interpreter.unfollowed.delete(call);

    const html = (this.pages ?? this.found).map(readHtml);
    const spots: Spot[] = html.flat().map(({ el, ancestors }) => ({ el, ancestors, whole: true, call: undefined, file: undefined, made: undefined, inside: new Set() }));
    const seen = new Set<CallNode>();
    let page = this.pages !== undefined && html.length > 0;
    let mounts = false;
    const places = trees.map(layOut);
    const rendered = places.flat();
    for (const place of rendered) for (const at of this.around(place, html)) {
      spots.push({ el: place.el, ancestors: at.ancestors, whole: at.whole, call: place.el.call, file: place.el.file, made: place.el, inside: new Set(place.ancestors.map((a) => a.call)) });
      seen.add(place.el.call);
      if (place.el.tag === "html:body") page = true;
      if (place.el.attrs.has("innerhtml") || place.el.attrs.has("outerhtml") || place.el.attrs.has("contenteditable")) { more ??= "html"; mores.push({ why: "html", file: place.el.file }); }
    }
    for (const [i, nodes] of trees.entries()) mountsIn(nodes, (target) => {
      // Into something Fia renders, or into a file of HTML
      if (typeof target === "object") return;
      const selector = target?.startsWith("selector ") === true ? parseSelector(target.slice(9)) : undefined;
      if (selector !== undefined && rendered.some((p) => matches(p.el, p.ancestors, selector, false) === true)) return;
      if ((target === "body" || target?.startsWith("element ") === true) && page) return;
      mounts = true;
      if (this.pages === undefined) mores.push({ why: "html-file", file: [...interpreter.files.values()][i] });
    });
    if (this.pages === undefined && mounts) more ??= "html-file";
    if (!page && !mounts) more ??= "no-page";

    // What no tree has: its tag is known, and nothing else about it
    for (const file of interpreter.files.values()) {
      for (const [call, tag] of file.tagOf) if (!seen.has(call)) spots.push({ el: element(tag, new Map(), true), ancestors: [], whole: false, call, file, made: undefined, inside: new Set() });
    }
    for (const file of interpreter.files.values()) for (const tag of file.passed) spots.push({ el: element(tag, new Map(), true), ancestors: [], whole: false, call: undefined, file, made: undefined, inside: new Set() });
    for (const { made, file } of changes) for (const { tag, call } of made) spots.push({ el: element(tag), ancestors: [], whole: false, call, file, made: undefined, inside: new Set() });

    const of = { class: changes.flatMap((c) => c.classes.flatMap((f) => f.split(/\s+/))), id: changes.flatMap((c) => c.ids), attribute: changes.flatMap((c) => c.attributes) };
    const known = new Map<string, boolean>();
    const changed: Changed = (what, name) => {
      if (what === "attribute" && LIVE.test(name)) return true;
      const key = `${what} ${name}`;
      let is = known.get(key);
      if (is === undefined) known.set(key, (is = of[what].some((form) => meet(form, name)) || (what === "attribute" && (name === "class" || name === "id") && of[name].length > 0)));
      return is;
    };
    return { spots, more, mores, entries, loaded: this.loadedBy(entries, spots), changed, moves };
  }

  /**
   * The files the pages load: those that render one, what a `<script>` names,
   * and all they import. Undefined when something else may be loaded too.
   */
  private loadedBy(entries: readonly TreeFile[], spots: readonly Spot[]): ReadonlySet<TreeFile> | undefined {
    const { files } = this.interpreter;
    if (entries.length === 0) return undefined;
    const project = [...files.values()];
    const next = [...entries];
    let started = false;
    for (const { el } of spots) {
      if (el.tag !== "html:script") continue;
      const src = el.attrs.get("src")?.value;
      // Code in the page itself: what an HTML file has is read below, what Fia writes is seldom more than data
      if (src === undefined) { if (el.open) return undefined; continue; }
      for (const form of formsOf(src)) {
        if (/^(?:https?:)?\/\//.test(form)) continue; // another site's
        const path = withoutEnding(form.replace(/[?#].*$/, "").replace(/^(?:\.{0,2}\/)+/, ""));
        const named = project.filter((f) => withoutEnding(f.file.fileName).endsWith(`/${path}`));
        if (named.length === 0) return undefined;
        started = true;
        next.push(...named);
      }
    }
    if (this.pages !== undefined && (!started || this.pages.some((html) => IMPORTS_INLINE.test(html)))) return undefined;
    const loaded = new Set<TreeFile>();
    for (let file = next.pop(); file !== undefined; file = next.pop()) {
      if (loaded.has(file)) continue;
      loaded.add(file);
      if (file.loads.computed) return undefined;
      next.push(...importedBy(file, files));
    }
    // document.createElement("script") may load any file
    return this.changed.some((c) => loaded.has(c.file) && c.made.some((m) => m.tag === "html:script")) ? undefined : loaded;
  }

  /** Why there may be more than the lookups in `file` can be compared with; undefined when there isn't. */
  private moreFor(world: World, file: TreeFile): Unchecked | undefined {
    // A build script or a test's setup file calls packages too, but not in the page. In such a file, everything counts
    const loaded = world.loaded?.has(file) === true ? world.loaded : undefined;
    return this.changed.find((c) => c.more !== undefined && loaded?.has(c.file) !== false)?.more ?? world.more;
  }

  /** What is around a place in the document, the parts Fia doesn't render included. */
  private around(place: Place, html: readonly ReturnType<typeof readHtml>[]): { readonly ancestors: readonly Described[]; readonly whole: boolean }[] {
    const own = place.ancestors;
    if (own.some((a) => a.tag === "html:html")) return [{ ancestors: own, whole: true }];
    if (place.el.tag === "html:body" || own.some((a) => a.tag === "html:body")) return [{ ancestors: [...own, HTML], whole: true }];
    const by = place.mounted !== undefined && !place.mounted.portal ? place.mounted.by : undefined;
    if (by?.target === "body") return [{ ancestors: [...own, BODY, HTML], whole: true }];
    if (by?.selector !== undefined) {
      const selector = parseSelector(by.selector);
      const hosts = selector === undefined ? [] : html.flat().filter((h) => matches(h.el, h.ancestors, selector, true) !== false);
      if (hosts.length > 0) return hosts.map((h) => ({ ancestors: [...own, h.el, ...h.ancestors], whole: true }));
    }
    return [{ ancestors: own, whole: false }];
  }

  /** Whether nothing can match: `false` also when it may. */
  private never(world: World, selector: Selector, from: ReadonlySet<CallNode> | undefined): boolean {
    return !world.spots.some((s) => this.mayMatch(world, s, selector, from));
  }
  private mayMatch({ changed, moves }: World, s: Spot, selector: Selector, from: ReadonlySet<CallNode> | undefined): boolean {
    if (from !== undefined && !moves && s.whole && ![...s.inside].some((c) => from.has(c))) return false;
    return matches(s.el, moves ? [] : s.ancestors, selector, s.whole && !moves, undefined, changed) !== false;
  }

  // ── W127 ───────────────────────────────────────────────────────────────────

  /** What the pages that load a file do, and when; undefined when the source doesn't show all of it. */
  private timelineOf(world: World, file: TreeFile): { readonly files: ReadonlySet<TreeFile>; readonly timeline: Timeline } | undefined {
    if (this.timelines.has(file)) return this.timelines.get(file);
    const { interpreter } = this;
    this.together ??= new LoadedTogether(interpreter.files);
    const files = new Set([...interpreter.files.values()].filter((f) => this.together!.together(f, file)));
    const isOpen = !world.entries.some((e) => files.has(e)) || world.mores.some((m) => m.file === undefined || files.has(m.file)) || this.changed.some((c) => c.more !== undefined && files.has(c.file));
    const found = isOpen ? undefined : {
      files,
      timeline: new Timeline(interpreter, interpreter.presence.roots.filter((r) => r.fn === undefined && files.has(r.file)), files, (text) => this.onlyOne(world, files, text)),
    };
    this.timelines.set(file, found);
    return found;
  }

  /** The call that makes what a selector finds, when only one element of these files can match it, and it does for certain. */
  private onlyOne(world: World, files: ReadonlySet<TreeFile>, text: string): CallNode | undefined {
    const selector = parseSelector(text);
    if (selector === undefined) return undefined;
    const may = world.spots.filter((s) => (s.file === undefined || files.has(s.file)) && this.mayMatch(world, s, selector, undefined));
    const [one] = may;
    return may.length === 1 && matches(one!.el, world.moves ? [] : one!.ancestors, selector, one!.whole && !world.moves, undefined, world.changed) === true ? one!.call : undefined;
  }

  /** W127: a lookup that runs only when nothing it looks for is on the page. */
  private untimely(world: World, call: CallNode, name: string, written: string, file: TreeFile, selectors: readonly Selector[], from: ReadonlySet<CallNode> | undefined): PlacedFinding | undefined {
    const on = this.timelineOf(world, file);
    if (on === undefined) return undefined;
    const sought: Sought[] = [];
    for (const s of world.spots) {
      if ((s.file !== undefined && !on.files.has(s.file)) || !selectors.some((selector) => this.mayMatch(world, s, selector, from))) continue;
      if (s.call === undefined) return undefined;
      sought.push({ el: s.made, call: s.call });
    }
    const away = on.timeline.away(call, sought);
    const why = away?.[0];
    if (away === undefined || why === undefined) return undefined;
    const related = away.slice(0, 3).flatMap(({ holder: { el, call: made, file: inFile }, by }) => {
      const tag = el.kind === "element" ? formatTag(el.tag) : "What mount() renders";
      return [
        ...(by === undefined ? [] : [{ spot: { node: by.node, file: by.file }, says: `${tag} is removed here` }]),
        { spot: { node: made.expression, file: inFile }, says: `${tag} is made here` },
      ];
    });
    return {
      code: "W127", node: call.arguments[0]!, fixes: [], related,
      message: `${explainAway(why, away.length)}, so ${name}(${written}) ${why.when === "gone" ? "always gives" : "gives"} ${name === "queryAll" ? "an empty list" : "a \"not-found\" error"}${why.when === "gone" ? ". Look for it before it is removed, or leave the lookup out." : ", or on a prerendered page the server's copy. Look for it later: after the call that makes it, or in its onMount()."}`,
    };
  }

  /** Check the lookups in one file. */
  check(file: TreeFile): CheckedLookups {
    let known = this.checked.get(file);
    if (known === undefined) this.checked.set(file, (known = this.lookupsIn(file)));
    return known;
  }

  private lookupsIn(file: TreeFile): CheckedLookups {
    const findings: PlacedFinding[] = [];
    const unchecked: CheckedLookups["unchecked"][number][] = [];
    const { interpreter } = this;
    const { K } = interpreter;
    const calls = [...file.helperOf].filter(([, name]) => LOOKUPS.has(name));
    if (calls.length === 0) return { findings, unchecked };
    this.rules.trees(file);
    const world = (this.world ??= this.read());
    for (const [call, name] of calls) {
      const [arg, start] = call.arguments;
      if (arg === undefined) continue;
      const seen = interpreter.lookups.get(call) ?? [{ selector: interpreter.valueAt(file, arg), from: start === undefined ? undefined : interpreter.valueAt(file, start) }];
      const written = arg.getText(file.file);
      const skip = (why: Unchecked): void => { unchecked.push({ call, selector: written, why }); };
      const root = this.rootsOf(file, start, seen.map((s) => s.from), name);
      let texts: string[] = [];
      for (const { selector } of seen) for (const v of alternatives(current(selector))) texts = [...texts, ...(v.k === "lit" && typeof v.v === "string" ? [v.v] : v.k === "str" && v.form !== undefined ? [v.form] : [ANY_TEXT])];
      texts = [...new Set(texts)];
      if (texts.includes(ANY_TEXT)) { skip("selector"); continue; }
      const parsed = texts.map(parseSelector);
      if (parsed.some((s) => s === undefined)) { skip("selector"); continue; }
      const selectors = parsed.filter((s) => s !== undefined);
      if (selectors.some(meansPage)) continue;
      const from = name === "closest" || root === "page" || root === "unknown" ? undefined : root;
      if (!selectors.every((s) => this.never(world, s, from))) {
        const found = name === "closest" ? undefined : this.untimely(world, call, name, written, file, selectors, from);
        if (found !== undefined) findings.push(found);
        continue;
      }
      if (root === "unknown") { skip("root"); continue; }
      const more = this.moreFor(world, file);
      if (more !== undefined) { skip(more); continue; }
      const { says, instead, related } = this.explain(world, selectors[0]!, root === "page" ? undefined : root);
      const literal = arg.kind === K.StringLiteral || arg.kind === K.NoSubstitutionTemplateLiteral;
      const fixes: CheckFix[] = instead !== undefined && literal && selectors.length === 1 && !selectors[0]!.text.includes("\\")
        ? [{ title: `Look for "${instead}"`, applicability: "needs-input", edits: [editAt(file.file, arg.getStart(file.file) + 1, arg.end - 1, instead)] }] : [];
      const gives = name === "queryAll" ? "an empty list" : "a \"not-found\" error";
      findings.push({
        code: "W124", node: arg, fixes, related,
        message: `${says}, so ${name}(${written}) always gives ${gives}.${instead !== undefined ? ` Did you mean "${instead}"?` : " Look for something this project renders, or render what you are looking for."}`,
      });
    }
    return { findings, unchecked };
  }

  /** Where a lookup starts: the page, the calls that render the element it starts from, or unknown. */
  private rootsOf(file: TreeFile, start: TsNode | undefined, values: readonly (Value | undefined)[], name: string): "page" | "unknown" | ReadonlySet<CallNode> {
    if (start === undefined || /^(?:(?:window|globalThis)\.)?document(?:\.(?:body|documentElement))?$/.test(start.getText(file.file))) return "page";
    if (name === "closest") return "page";
    const calls = new Set<CallNode>();
    let page = false;
    for (const v of values) {
      if (v === undefined) return "unknown";
      for (const a of alternatives(v)) {
        // (a variable that code assigns may hold another one by then)
        if (a.k === "el") { if (this.interpreter.presence.doubtful.has(a.el)) return "unknown"; calls.add(a.el.call); }
        else if (a.k === "dom") page = true;
        else if (a.k !== "lit") return "unknown";
      }
    }
    return page ? "page" : calls.size > 0 ? calls : "unknown";
  }

  /** Say which part of a selector nothing has, and what was probably meant. */
  private explain(world: World, selector: Selector, from: ReadonlySet<CallNode> | undefined): { readonly says: string; readonly instead: string | undefined; readonly related: NonNullable<PlacedFinding["related"]> } {
    const [complex] = selector.list;
    const { compound } = complex!.compounds[0]!;
    const has = (text: string): boolean => { const s = parseSelector(text); return s !== undefined && !this.never(world, s, undefined); };
    const names = (attr: "id" | "class"): Set<string> => new Set(world.spots.flatMap((s) => formsOfAttr(s.el, attr)));
    const shown = (text: string): string => text.replaceAll(ANY_TEXT, "…").replaceAll(ANY_NUMBER, "1");
    const simple = !new RegExp(`[${ANY_TEXT}${ANY_NUMBER}]`).test(selector.text) && selector.list.length === 1;
    const swap = (mark: string, was: string, now: string | undefined): string | undefined => {
      const text = now === undefined || !simple ? undefined : selector.text.replace(mark + was, mark + now);
      return text !== undefined && text !== selector.text && has(text) ? text : undefined;
    };
    const { tag, id, classes } = compound;
    if (tag !== undefined && !has(tag)) return { says: `Nothing in this project creates <${shown(tag)}>`, instead: undefined, related: [] };
    if (id !== undefined && !has(`#${escapeName(id)}`)) return { says: `Nothing in this project has the id "${shown(id)}"`, instead: swap("#", id, nearest(id, names("id"))), related: [] };
    const missing = classes.find((c) => !has(`.${escapeName(c)}`));
    if (missing !== undefined) return { says: `Nothing in this project has the class "${shown(missing)}"`, instead: swap(".", missing, nearest(missing, names("class"))), related: [] };
    const near = tag === undefined ? undefined : world.spots.find((s) => s.call !== undefined && tagOf(s.el) === tag);
    const el = near?.el as RenderElement | undefined;
    return {
      says: `Nothing ${from !== undefined && has(selector.text) ? "inside this element" : "in this project"} matches "${shown(selector.text)}"`, instead: undefined,
      related: el?.call !== undefined ? [{ spot: { node: el.call.expression, file: el.file }, says: `<${tag}> is rendered here` }] : [],
    };
  }
}

/** Why what is looked for isn't there, as the start of a sentence. */
function explainAway({ when, holder: { el } }: Away, count: number): string {
  const what = el.kind === "element" ? formatTag(el.tag) : "What mount() renders";
  const others = count > 1 ? `, and nothing else that could match is on the page then` : "";
  return when === "gone" ? `${what} is removed before this runs${others}` : `${what} isn't on the page yet when this runs: it gets its place once its children are made${others}`;
}

const escapeName = (name: string): string => name.replace(/[^\w\uE000\uE001\u0080-\uffff-]/g, "\\$&").replace(/^\d/, (d) => `\\3${d} `);

/** The ids or classes the source gives an element, without those it doesn't fix. */
export function formsOfAttr(el: Described, attr: "id" | "class"): string[] {
  const v = el.attrs.get(attr)?.value;
  if (v === undefined) return [];
  const names = (value: Value): string[] => alternatives(current(value)).flatMap((a) => (a.k === "arr" ? names(a.item) : a.k === "obj" ? [...a.props.keys()] : a.k === "lit" && typeof a.v === "string" ? [a.v] : []));
  return names(v).flatMap((n) => (attr === "class" ? n.split(/\s+/) : [n])).filter((n) => n !== "");
}

/** Whether what a selector looks for is always there, or part of what `fia build` writes. */
function meansPage(selector: Selector): boolean {
  return selector.list.some(({ compounds }) => STANDING.has(compounds[0]!.compound.tag ?? ""));
}

/** Call `each` with the target of every `mount()`. */
function mountsIn(nodes: readonly RenderNode[], each: (target: string | RenderElement | undefined) => void): void {
  for (const n of nodes) {
    if (n.kind === "alt") for (const b of n.branches) mountsIn(b, each);
    else if (n.kind === "element") mountsIn(n.children, each);
    else if (n.kind !== "opaque") {
      if (n.kind === "detached" && n.via === "mount") each(n.target);
      mountsIn(n.body, each);
    }
  }
}
