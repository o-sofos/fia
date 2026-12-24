/**
 * The changes `fia/check` offers for what it finds, as text edits. A rule
 * says what an element needs ({@link remedies}); {@link editCall} writes it
 * into the call, whichever way the element is called:
 * `img()`, `img({ src })`, `div(() => { ... })`, `button("Save", save)`.
 */

import type { TsNode, TsSourceFile, TsSyntaxKind } from "./check";
import type { RenderElement } from "./render-tree";
import type { Finding } from "./tree-rules";

/** A piece of a source file to replace; `line` and `column` are 1-based, and the end is just past the last character. */
export interface CheckEdit {
  /** 1-based line where the replaced text starts. */
  readonly line: number;
  /** 1-based column where the replaced text starts. */
  readonly column: number;
  /** 1-based line where the replaced text ends; the same place as the start to insert. */
  readonly endLine: number;
  /** 1-based column just past the replaced text. */
  readonly endColumn: number;
  /** What to write there. */
  readonly text: string;
  /** The part of `text` to replace with your own words, e.g. `Describe the image`. */
  readonly placeholder?: string;
}

/** A change that settles a problem. */
export interface CheckFix {
  /** What it does, e.g. `Add type: "button"`. */
  readonly title: string;
  /**
   * `"safe"`: apply it as it is, also many at once. `"needs-input"`: it takes
   * a person's (or an agent's) judgement, such as what an image shows.
   */
  readonly applicability: "safe" | "needs-input";
  /** The edits, all in the problem's file. */
  readonly edits: readonly CheckEdit[];
}

/** A change to one of an element's props. */
type Remedy = { readonly title: string; readonly applicability: CheckFix["applicability"] } & (
  | { readonly add: readonly (readonly [prop: string, value: string])[]; readonly placeholder?: string }
  | { readonly remove: string }
  | { readonly rename: string; readonly to: string }
);

const words = (prop: string, placeholder: string, before: readonly (readonly [string, string])[] = []): Remedy => ({
  title: `Add ${[...before.map(([p, v]) => `${p}: ${v}`), prop].join(" and ")}`, applicability: "needs-input",
  add: [...before, [prop, JSON.stringify(placeholder)]], placeholder,
});
const drop = (attr: string, applicability: CheckFix["applicability"]): Remedy => ({ title: `Remove ${propOf(attr)}`, applicability, remove: attr });

/** A prop's name, from its attribute's: `aria-label` is `ariaLabel`. */
function propOf(attr: string): string {
  return attr.replace(/^aria-(\w)/, (_, c: string) => `aria${c.toUpperCase()}`);
}

/** What the element a finding is about could change. */
function remedies(f: Finding): readonly Remedy[] {
  const { tag } = f.at;
  // Text that is there at times, or a label the source doesn't show, would be hidden by an ariaLabel
  const named = (list: readonly Remedy[]): readonly Remedy[] => (f.unproven === true || f.at.attrs.has("aria-labelledby") ? [] : list);
  switch (f.code) {
    case "W115": return f.attr === "onfocus" || f.attr === "onblur" ? [{ title: `Use ${f.attr === "onfocus" ? "onfocusin" : "onfocusout"}, which bubbles`, applicability: "safe", rename: f.attr, to: f.attr === "onfocus" ? "onfocusin" : "onfocusout" }] : [];
    case "W120": return [{ title: 'Add type: "button"', applicability: "safe", add: [["type", '"button"']] }];
    case "W201":
      if (tag === "svg:svg") return [{ title: "It is decoration: add ariaHidden: true", applicability: "needs-input", add: [["ariaHidden", "true"]] }, words("ariaLabel", "Say what it shows", [["role", '"img"']])];
      return tag === "html:img" ? [words("alt", "Say what the image shows"), { title: 'It is decoration: add alt: ""', applicability: "needs-input", add: [["alt", '""']] }]
        : tag === "html:area" || tag === "html:input" ? [words("alt", "Say what it does")] : [words("ariaLabel", "Say what it shows")];
    case "W203": return named(tag === "html:input" ? [words("value", "Say what it does")] : [words("ariaLabel", "Say what it does")]);
    case "W204": return named([words("ariaLabel", "Say where it goes")]);
    case "W205": return named([words("ariaLabel", "Say what to enter")]);
    case "W206": return [words("title", "Say what it holds")];
    case "W232": return named([words("ariaLabel", "Say what it is")]);
    case "W243": return [words("ariaLabel", "Tell it apart")];
    case "W221": return f.attr === "tabindex" ? [{ title: "Add tabIndex: 0", applicability: "safe", add: [["tabIndex", "0"]] }] : [];
    case "W233": return [drop("aria-label", "safe")];
    case "W237":
    case "W238": return f.attr !== undefined ? [drop(f.attr, f.moot === true ? "safe" : "needs-input")] : [];
    case "W245": return f.attr !== undefined ? [{ title: "Use onclick, which waits for the release", applicability: "safe", rename: f.attr, to: "onclick" }] : [];
    default: return [];
  }
}

/** The fixes for a finding reported at its own element. */
export function fixesFor(f: Finding, K: TsSyntaxKind): readonly CheckFix[] {
  return remedies(f).flatMap((r): CheckFix[] => {
    const edits = editCall(f.at, r, K);
    return edits === undefined ? [] : [{ title: r.title, applicability: r.applicability, edits }];
  });
}

/** An edit of a stretch of a file, by position. */
export function editAt(file: TsSourceFile, start: number, end: number, text: string, placeholder?: string): CheckEdit {
  const from = file.getLineAndCharacterOfPosition(start);
  const to = file.getLineAndCharacterOfPosition(end);
  return { line: from.line + 1, column: from.character + 1, endLine: to.line + 1, endColumn: to.character + 1, text, ...(placeholder !== undefined && { placeholder }) };
}

const plain = (name: string): string => name.replace(/["'-]/g, "").toLowerCase();

/** Write a remedy into an element's call; undefined when the source doesn't spell the props out there. */
function editCall(el: RenderElement, remedy: Remedy, K: TsSyntaxKind): readonly CheckEdit[] | undefined {
  const { file } = el.file;
  const args = el.call.arguments;
  const object = args.find((a) => a.kind === K.ObjectLiteralExpression);
  const properties: TsNode[] = [];
  object?.forEachChild((p) => { properties.push(p); });
  const nameOf = (p: TsNode): TsNode | undefined => (p.kind === K.PropertyAssignment || p.kind === K.ShorthandPropertyAssignment || p.kind === K.MethodDeclaration ? (p as TsNode & { readonly name: TsNode }).name : undefined);
  const find = (attr: string): number => properties.findIndex((p) => { const n = nameOf(p); return n !== undefined && plain(n.getText(file)) === plain(attr); });

  if ("add" in remedy) {
    // One that is there already, or may come with a spread, is wrong in a way more props don't settle
    if (el.open || remedy.add.some(([prop]) => el.attrs.has(plain(prop)) || [...el.attrs.keys()].some((a) => plain(a) === plain(prop)))) return undefined;
    const text = remedy.add.map(([prop, value]) => `${prop}: ${value}`).join(", ");
    const insert = (at: number, before: string, after: string): readonly CheckEdit[] => [editAt(file, at, at, before + text + after, remedy.placeholder)];
    const last = properties[properties.length - 1];
    if (last !== undefined) return insert(last.end, ", ", "");
    if (object !== undefined) return [editAt(file, object.getStart(file), object.end, `{ ${text} }`, remedy.placeholder)];
    const [first] = args;
    if (first === undefined) return insert(el.call.end - 1, "{ ", " }");
    if ((first.kind === K.ArrowFunction || first.kind === K.FunctionExpression) && el.text === undefined) return insert(first.getStart(file), "{ ", " }, ");
    // a(href, text) and img(src, alt): the props come after both
    const before = el.tag === "html:a" || el.tag === "html:img" ? args[1] : first;
    return before !== undefined && el.text !== undefined ? insert(before.end, ", { ", " }") : undefined;
  }

  const attr = "remove" in remedy ? remedy.remove : remedy.rename;
  const at = find(attr);
  const property = properties[at];
  if (property === undefined) return undefined;
  if ("rename" in remedy) {
    const name = nameOf(property)!;
    if (find(remedy.to) !== -1 || el.onclick !== undefined) return undefined;
    const shorthand = property.kind === K.ShorthandPropertyAssignment;
    return [editAt(file, name.getStart(file), name.end, shorthand ? `${remedy.to}: ${name.getText(file)}` : remedy.to)];
  }
  const next = properties[at + 1];
  const previous = properties[at - 1];
  if (next !== undefined) return [editAt(file, property.getStart(file), next.getStart(file), "")];
  if (previous !== undefined) return [editAt(file, previous.end, property.end, "")];
  return [editAt(file, object!.getStart(file), object!.end, "{}")];
}
