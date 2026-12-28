/**
 * Accessible names, worked out on the render tree: what a screen reader will
 * call an element, as far as the source says.
 *
 * It follows the same steps as `accessibleName()` in `fia/a11y`, on values
 * the source may leave open. So a name isn't just there or missing: a label
 * that may be `undefined`, or text inside an `if`, leaves it unproven, and
 * {@link Text.open} says what does.
 */

import { NAME_FROM_CONTENT, implicitRoleOf } from "../a11y/aria-data";
import type { TsNode } from "./analyzer";
import { present, type Guard, type Place } from "./event-rules";
import { alternatives, type Frame, type Interpreter, type PropValue, type RenderElement, type RenderNode, type TreeFile, type Value } from "./render-tree";
import { current } from "./selectors";

/** What leaves a text unproven. */
export interface Open {
  readonly node: TsNode;
  readonly file: TreeFile;
  readonly frame: Frame | undefined;
  /** What is open about it, for a message: `ariaLabel may be undefined`. */
  readonly says: string;
  /** Whether it is a callback the caller passes. */
  readonly passed?: boolean;
}

/** What the source says about a text. */
export interface Text {
  /** Whether it has any characters but spaces: undefined when the source doesn't say. */
  readonly some: boolean | undefined;
  /** What it may be, with tokens for unknown parts (see `Interpreter.origin`); undefined when that isn't known. */
  readonly forms: readonly string[] | undefined;
  /** Why `some` is undefined. */
  readonly open?: Open | undefined;
  /** Whether what is around the component could still provide it: a `label`, an element with the `id` it points at. */
  readonly outside?: boolean;
}

const NONE: Text = { some: false, forms: [""] };
/** More combinations than this aren't kept apart. */
const MAX_FORMS = 24;

const formsOf = (sets: readonly (readonly string[] | undefined)[]): readonly string[] | undefined => {
  let forms: string[] = [""];
  for (const set of sets) {
    if (set === undefined || forms.length * set.length > MAX_FORMS) return undefined;
    forms = forms.flatMap((f) => set.map((s) => f + s));
  }
  return [...new Set(forms)];
};

/** Texts one after another. */
function join(parts: readonly Text[], between = ""): Text {
  const real = parts.filter((p) => p !== NONE);
  if (real.length === 0) return NONE;
  if (real.length === 1) return real[0]!;
  const some = real.some((p) => p.some === true) ? true : real.some((p) => p.some === undefined) ? undefined : false;
  const forms = formsOf(real.flatMap((p, i) => (i > 0 && between !== "" ? [[between], p.forms] : [p.forms])));
  return { some, forms, open: some === undefined ? real.find((p) => p.open !== undefined)?.open : undefined, outside: real.some((p) => p.outside === true) };
}

/** Exactly one of several texts. */
function either(parts: readonly Text[], open: Open | undefined): Text {
  if (parts.length === 1) return parts[0]!;
  const some = parts.every((p) => p.some === true) ? true : parts.every((p) => p.some === false) ? false : undefined;
  const sets = parts.map((p) => p.forms);
  const all = sets.some((s) => s === undefined) ? undefined : [...new Set(sets.flatMap((s) => s!))];
  return {
    some, forms: all !== undefined && all.length <= MAX_FORMS ? all : undefined,
    open: some === undefined ? parts.find((p) => p.open !== undefined)?.open ?? open : undefined,
    outside: parts.some((p) => p.outside === true),
  };
}

/** The first text that isn't empty, as the name computation takes them. */
function first(steps: readonly (() => Text)[]): Text {
  let before: Text | undefined;
  let outside = false;
  for (const step of steps) {
    const t = step();
    if (t.outside === true) outside = true;
    if (t.some === false) continue;
    const forms = before === undefined ? t.forms : before.forms === undefined || t.forms === undefined ? undefined : [...new Set([...before.forms.filter((f) => f.trim() !== ""), ...t.forms])];
    if (t.some === true) return { some: true, forms };
    before = { some: undefined, forms, open: before?.open ?? t.open };
  }
  return { ...(before ?? NONE), outside };
}

const isTag = (el: RenderElement, ...tags: readonly string[]): boolean => tags.some((t) => el.tag === `html:${t}`);

/** An attribute's text when the source fixes it. */
export function fixed(el: RenderElement, name: string): string | undefined {
  const p = el.attrs.get(name);
  if (p === undefined) return undefined;
  const v = current(p.value);
  return v.k === "lit" && v.v !== undefined && v.v !== null && v.v !== false ? String(v.v === true ? "" : v.v) : undefined;
}

/** Every role an element may have: its `role`, or the one its tag gives it. */
export function rolesOf(el: RenderElement): readonly string[] {
  const own = el.attrs.get("role");
  const implied = (): string => (el.tag.startsWith("html:")
    ? implicitRoleOf(el.tag.slice(5), (name) => fixed(el, name) ?? (el.attrs.has(name) && present(el, name) !== false ? "\u0001" : undefined))
    : el.tag === "svg:a" ? "link" : "generic");
  if (own === undefined) return [implied()];
  return [...new Set(alternatives(current(own.value)).flatMap((a) => (a.k !== "lit" ? [] : typeof a.v === "string" && a.v.trim() !== "" ? [a.v.trim().toLowerCase().split(/\s+/)[0]!] : [implied()])))];
}

/** Whether an element, and what is in it, is kept from screen readers. */
export function hidden(el: RenderElement): boolean | undefined {
  const tests = [present(el, "hidden"), ...(el.attrs.has("aria-hidden") ? alternatives(current(el.attrs.get("aria-hidden")!.value)).map((a) => (a.k === "lit" ? String(a.v) === "true" : undefined)) : [])];
  return tests.includes(true) ? true : tests.includes(undefined) ? (el.attrs.has("hidden") || el.attrs.has("aria-hidden") ? undefined : false) : false;
}

/** Computes names for one render tree. */
export class Names {
  private readonly interpreter: Interpreter;
  private readonly placeOf = new Map<RenderElement, Place>();
  /** Elements by the origin of their `id`. */
  private readonly ids = new Map<string, Place[]>();
  /** `label({ htmlFor })`, by the origin of what it points at. */
  private readonly labels = new Map<string, Place[]>();

  constructor(places: readonly Place[], interpreter: Interpreter) {
    this.interpreter = interpreter;
    const put = (map: Map<string, Place[]>, key: string | undefined, place: Place): void => {
      if (key === undefined || key === "") return;
      const list = map.get(key);
      if (list === undefined) map.set(key, [place]);
      else list.push(place);
    };
    for (const p of places) {
      this.placeOf.set(p.el, p);
      put(this.ids, this.keyOf(p.el, "id"), p);
      if (isTag(p.el, "label")) put(this.labels, this.keyOf(p.el, "for"), p);
    }
  }

  /** What an attribute is made of, to compare it with another; undefined when it isn't there. */
  keyOf(el: RenderElement, name: string): string | undefined {
    const p = el.attrs.get(name);
    if (p === undefined || present(el, name) === false) return undefined;
    return fixed(el, name) ?? this.interpreter.origin(p.file, p.node, el.frame).key;
  }

  /** The elements an attribute like `aria-labelledby` points at, by id; undefined for an id nothing rendered has. */
  targets(el: RenderElement, name: string): readonly { readonly id: string; readonly place: Place | undefined }[] {
    const key = this.keyOf(el, name);
    if (key === undefined) return [];
    // Spaces inside a token are part of a file name
    const ids = key.replace(/\u0001[^\u0002]*\u0002/g, (t) => t.replaceAll(" ", "\u0003")).split(/\s+/).filter((id) => id !== "").map((id) => id.replaceAll("\u0003", " "));
    return ids.map((id) => ({ id, place: this.ids.get(id)?.[0] }));
  }

  /** The `label()`s of a field: those that point at it, and those around it. */
  labelsOf({ el, ancestors }: Place): readonly Place[] {
    const id = this.keyOf(el, "id");
    const around = ancestors.filter((a) => isTag(a, "label")).flatMap((a) => this.placeOf.get(a) ?? []);
    return [...new Set([...(id !== undefined && id !== "" ? this.labels.get(id) ?? [] : []), ...around])];
  }

  private open(p: PropValue, el: RenderElement, says: string): Open {
    return { node: p.node, file: p.file, frame: el.frame, says };
  }

  /** The text a value shows. */
  private value(v: Value, p: PropValue, el: RenderElement, what: string, content: boolean): Text {
    const token = (): readonly string[] => [this.interpreter.origin(p.file, p.node, el.frame).key];
    switch (v.k) {
      case "lit": {
        if (v.v === undefined || v.v === null || (v.v === false && !content)) return NONE;
        const s = v.v === true && !content ? "" : String(v.v);
        return { some: s.trim() !== "", forms: [s] };
      }
      case "str": case "num": return { some: true, forms: token() };
      case "bool": return { some: content ? true : undefined, forms: token(), open: this.open(p, el, `${what} may be false`) };
      case "sig": return this.value(v.of, p, el, what, content);
      case "one": {
        const parts = v.of.map((a) => this.value(a, p, el, what, content));
        const missing = v.of.find((a) => a.k === "lit" && (a.v === undefined || a.v === null || a.v === false || a.v === ""));
        return either(parts, this.open(p, el, `${what} may be ${missing?.k !== "lit" ? "empty" : missing.v === "" ? "empty" : String(missing.v)}`));
      }
      default: return { some: undefined, forms: undefined, open: this.open(p, el, `the source doesn't fix ${what}`) };
    }
  }

  private attribute(el: RenderElement, name: string): Text {
    const p = el.attrs.get(name);
    if (p === undefined) return el.open ? { some: undefined, forms: undefined, open: { node: el.call, file: el.file, frame: el.frame, says: `the props spread into it may or may not have ${name}` } } : NONE;
    return this.value(p.value, p, el, name, false);
  }

  /** The text `nodes` render, for the name of the element around them. */
  private content(nodes: readonly RenderNode[], seen: ReadonlySet<RenderElement>): Text {
    return join(nodes.map((n): Text => {
      switch (n.kind) {
        case "alt": return either(n.branches.map((b) => this.content(b, seen)), undefined);
        case "opt": case "repeat": {
          const inner = this.content(n.body, seen);
          if (inner.some === false) return NONE;
          const at = firstElement(n.body);
          const says = n.kind === "opt" ? "its text is only there some of the time" : "its text comes from a list, which may be empty";
          return { some: undefined, forms: inner.forms !== undefined && n.kind === "opt" ? ["", ...inner.forms] : undefined, open: inner.open ?? (at !== undefined ? { node: at.call, file: at.file, frame: at.frame, says } : undefined) };
        }
        case "detached": return n.onPage === true ? this.content(n.body, seen) : NONE;
        case "opaque": return {
          some: undefined, forms: undefined,
          open: { node: n.call, file: n.file, frame: n.frame, passed: n.why === "param", says: n.why === "param" ? "its content is passed in" : `the source doesn't show what ${n.call.expression.getText(n.file.file)}() renders` },
        };
        case "element": {
          if (seen.has(n) || isTag(n, "script", "style", "template")) return NONE;
          const off = hidden(n);
          if (off === true) return NONE;
          const name = this.compute(n, seen, false, true);
          if (off === undefined && name.some === true) return { ...name, some: undefined, open: { node: n.call, file: n.file, frame: n.frame, says: `${n.tag.slice(n.tag.indexOf(":") + 1)}() may be hidden` } };
          return name;
        }
      }
    }), " ");
  }

  /** Its text argument, the props that set text, and its children. */
  private inside(el: RenderElement, seen: ReadonlySet<RenderElement>): Text {
    const parts: Text[] = [];
    for (const p of [el.text, el.attrs.get("textcontent"), el.attrs.get("innertext")]) if (p !== undefined) parts.push(this.value(p.value, p, el, "its text", true));
    if (present(el, "innerhtml") !== false && el.attrs.has("innerhtml")) parts.push({ some: undefined, forms: undefined, open: this.open(el.attrs.get("innerhtml")!, el, "innerHTML isn't checked") });
    parts.push(this.content(el.children, seen));
    const text = join(parts, " ");
    if (text.some === false && el.escaped) return { some: undefined, forms: undefined, open: { node: el.call, file: el.file, frame: el.frame, says: "code that has a reference to it may fill it later" } };
    return text;
  }

  /** Whether `other` is on the page whenever `el` is: undefined means only at times. */
  private together(other: Place, el: RenderElement): true | undefined {
    const own: readonly Guard[] = this.placeOf.get(el)?.guards ?? [];
    return other.guards.every((g) => own.some((o) => o.node === g.node && o.branch === g.branch)) ? true : undefined;
  }

  private beside(other: Place, el: RenderElement, text: Text, what: string): Text {
    if (text.some !== true || this.together(other, el) === true) return text;
    return { ...text, some: undefined, open: { node: other.el.call, file: other.el.file, frame: other.el.frame, says: `${what} is only there some of the time` } };
  }

  /** The labels of a form control: the ones around it, and the ones that point at its `id`. */
  labelOf(el: RenderElement, seen: ReadonlySet<RenderElement> = new Set()): Text {
    const place = this.placeOf.get(el);
    const around = place?.ancestors.filter((a) => isTag(a, "label") && !a.attrs.has("for")).slice(0, 1) ?? [];
    const key = this.keyOf(el, "id");
    const pointing = key !== undefined ? this.labels.get(key) ?? [] : [];
    const within = new Set([...seen, el]);
    const found = [
      ...around.map((l) => this.inside(l, within)),
      ...pointing.map((l) => this.beside(l, el, this.inside(l.el, within), "its label")),
    ];
    const text = join(found, " ");
    // A component's caller may wrap it in a label, or point one at its id
    return text.some !== true && place?.onPage !== true ? { ...text, outside: true } : text;
  }

  private native(el: RenderElement, seen: ReadonlySet<RenderElement>): Text {
    const type = fixed(el, "type")?.toLowerCase() ?? "";
    if (isTag(el, "img", "area") || (isTag(el, "input") && type === "image")) return this.attribute(el, "alt");
    if (isTag(el, "input") && (type === "submit" || type === "reset")) {
      const value = this.attribute(el, "value");
      return value.some === true ? value : { some: true, forms: value.some === false ? [type === "submit" ? "Submit" : "Reset"] : undefined };
    }
    if (isTag(el, "input") && type === "button") return this.attribute(el, "value");
    if (isTag(el, "input", "select", "textarea", "meter", "progress", "output", "button")) {
      const label = this.labelOf(el, seen);
      return isTag(el, "button") ? { ...label, outside: false } : label;
    }
    const child = (tag: string): Text => {
      const find = (nodes: readonly RenderNode[]): readonly RenderNode[] => nodes.flatMap((n): readonly RenderNode[] => {
        if (n.kind === "element") return n.tag === tag ? [n] : [];
        if (n.kind === "alt") return [{ kind: "alt", branches: n.branches.map(find) }];
        return n.kind === "opt" || n.kind === "repeat" ? [{ kind: "opt", body: find(n.body) }] : [];
      });
      return this.content(find(el.children), seen);
    };
    if (isTag(el, "fieldset")) return child("html:legend");
    if (isTag(el, "table")) return child("html:caption");
    if (isTag(el, "figure")) return child("html:figcaption");
    if (el.tag === "svg:svg") return child("svg:title");
    return NONE;
  }

  private labelledBy(el: RenderElement, seen: ReadonlySet<RenderElement>): Text {
    const p = el.attrs.get("aria-labelledby");
    if (p === undefined) return NONE;
    const on = present(el, "aria-labelledby");
    if (on === false) return NONE;
    const place = this.placeOf.get(el);
    const text = join(this.targets(el, "aria-labelledby").map(({ id, place: target }): Text => {
      if (target === undefined) {
        const shown = id.includes("\u0001") ? "the id aria-labelledby points at" : `id "${id}"`;
        return { some: undefined, forms: undefined, open: this.open(p, el, `nothing rendered here has ${shown}`), outside: place?.onPage !== true };
      }
      if (target.el === el) return this.compute(el, new Set(), true, true);
      return this.beside(target, el, this.compute(target.el, seen, true, true), "the element aria-labelledby points at");
    }), " ");
    if (on === undefined && text.some === true) return { ...text, some: undefined, open: this.open(p, el, "aria-labelledby may be undefined") };
    return text;
  }

  private compute(el: RenderElement, seenBefore: ReadonlySet<RenderElement>, referenced: boolean, recursing: boolean): Text {
    if (seenBefore.has(el)) return NONE;
    return first(this.steps(el, new Set([...seenBefore, el]), referenced, recursing).map(([, step]) => step));
  }

  /** Where a name can come from, in the order they are tried. */
  private steps(el: RenderElement, seen: ReadonlySet<RenderElement>, referenced: boolean, recursing: boolean): readonly (readonly [from: string, step: () => Text])[] {
    const native = isTag(el, "img", "area") || fixed(el, "type")?.toLowerCase() === "image" ? "alt"
      : isTag(el, "fieldset") ? "its legend()" : isTag(el, "table") ? "its caption()" : isTag(el, "figure") ? "its figcaption()" : el.tag === "svg:svg" ? "its svgTitle()"
      : isTag(el, "input") && ["submit", "reset", "button"].includes(fixed(el, "type")?.toLowerCase() ?? "") ? "value" : "its label()";
    return [
      ...(referenced ? [] : [["ariaLabelledBy", () => this.labelledBy(el, seen)] as const]),
      ["ariaLabel", () => this.attribute(el, "aria-label")],
      [native, () => this.native(el, seen)],
      ...(recursing || referenced || rolesOf(el).some((r) => NAME_FROM_CONTENT.has(r)) ? [["its text", () => this.inside(el, seen)] as const] : []),
      ["title", () => this.attribute(el, "title")],
    ];
  }

  /** An element's name, and which of its props or parts gives it. */
  explain(el: RenderElement): { readonly name: Text; readonly from: string | undefined } {
    const name = this.name(el);
    return { name, from: this.steps(el, new Set([el]), false, false).find(([, step]) => step().some !== false)?.[0] };
  }

  /** What a screen reader calls the element. `placeholder` counts only when asked: it isn't a label. */
  name(el: RenderElement, placeholder = false): Text {
    const name = this.compute(el, new Set(), false, false);
    return name.some === true || !placeholder ? name : first([() => name, () => this.attribute(el, "placeholder")]);
  }

  /** The text people see on a control: its text and what is in it, hidden from screen readers or not. */
  visible(el: RenderElement): Text {
    if (isTag(el, "input")) return ["submit", "reset", "button"].includes(fixed(el, "type") ?? "") ? this.attribute(el, "value") : NONE;
    const go = (nodes: readonly RenderNode[]): Text => join(nodes.map((n): Text => {
      if (n.kind === "alt") return either(n.branches.map(go), undefined);
      if (n.kind === "opt") { const t = go(n.body); return { ...t, some: t.some === true ? undefined : t.some, forms: t.forms !== undefined ? ["", ...t.forms] : undefined }; }
      if (n.kind === "element") return isTag(n, "script", "style", "template") || n.tag === "svg:title" || n.tag === "svg:desc" || present(n, "hidden") === true ? NONE : own(n);
      if (n.kind === "detached") return n.onPage === true ? go(n.body) : NONE;
      return { some: undefined, forms: undefined };
    }), " ");
    const own = (e: RenderElement): Text => join([...(e.text !== undefined ? [this.value(e.text.value, e.text, e, "its text", true)] : []), go(e.children)], " ");
    return own(el);
  }

  /** Whether what leaves a text unproven, or missing, could be settled by the component's caller. */
  fromCaller(text: Text): boolean {
    if (text.outside === true) return true;
    return text.open !== undefined && (this.interpreter.origin(text.open.file, text.open.node, text.open.frame).fromCaller || text.open.passed === true);
  }
}

function firstElement(nodes: readonly RenderNode[]): RenderElement | undefined {
  for (const n of nodes) {
    if (n.kind === "element") return n;
    const inner = n.kind === "alt" ? n.branches.map(firstElement).find((x) => x !== undefined) : n.kind === "opaque" ? undefined : firstElement(n.body);
    if (inner !== undefined) return inner;
  }
  return undefined;
}
