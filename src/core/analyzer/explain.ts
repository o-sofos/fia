/**
 * What an editor shows when the pointer rests on an element or a handler:
 * what the element is to a screen reader, and which elements a handler hears,
 * how it is reached from the keyboard, and what keeps an event from it.
 */

import type { TsNode, TsSourceFile, TsSyntaxKind } from "./analyzer";
import { bubbles } from "./event-data";
import { deliver, focusable, layOut, startsOn, stopsOf, type Listener, type Place } from "./event-rules";
import { Handlers, clicksFromKeyboard } from "./keyboard";
import { Names, hidden, rolesOf } from "./names";
import { formatTag } from "./nesting";
import type { CallNode, Interpreter, TreeFile } from "./render-tree";
import type { Finding, TreeRules } from "./tree-rules";

/** What is known about a piece of code, in Markdown. */
export interface Explanation {
  readonly node: TsNode;
  readonly lines: readonly string[];
}

const code = (text: string): string => `\`${text.replaceAll("`", "'")}\``;

/** `a, b and c`, the first few. */
function list(items: readonly string[], most = 5): string {
  const all = [...new Set(items)];
  const shown = all.length > most ? [...all.slice(0, most), "more"] : all;
  return shown.length < 2 ? shown.join("") : `${shown.slice(0, -1).join(", ")} and ${shown[shown.length - 1]}`;
}

/** What to say about the code at a position: an element's name, a handler's, or `addEventListener`. */
export function explainAt(tree: TreeFile, offset: number, rules: TreeRules, interpreter: Interpreter, K: TsSyntaxKind): Explanation | undefined {
  const { file } = tree;
  const over = pointed(file, offset, K);
  if (over === undefined) return undefined;
  let best: { readonly places: readonly Place[]; readonly place: Place; readonly found: readonly Finding[] } | undefined;
  for (const { nodes, found } of rules.trees(tree)) {
    const places = layOut(nodes);
    const place = places.find((p) => (over.kind === "listen" ? p.el.native.some((n) => n.call === over.call) : p.el.call === over.call));
    // On a page there is more to say than in the component by itself
    if (place !== undefined && (best === undefined || (place.onPage && !best.place.onPage))) best = { places, place, found };
  }
  if (best === undefined) return undefined;
  const { places, place, found } = best;
  if (over.kind === "element") return { node: over.node, lines: element(place, new Names(places, interpreter)) };
  const handlers = new Handlers(places, interpreter);
  const around = over.kind === "handler" ? over.around : undefined;
  const at = (l: Listener): boolean => (around === undefined ? l.spot.node === over.call : within(l.spot.node, around, file));
  const listener = handlers.listeners.find((l) => l.place === place && at(l));
  return listener === undefined ? undefined : { node: over.node, lines: handler(listener, handlers, interpreter, found) };
}

const within = (n: TsNode, around: TsNode, file: TsSourceFile): boolean => n.getStart(file) >= around.getStart(file) && n.end <= around.end;

type Pointed =
  | { readonly kind: "element" | "listen"; readonly node: TsNode; readonly call: CallNode }
  /** `around`: the prop or argument that holds the handler. */
  | { readonly kind: "handler"; readonly node: TsNode; readonly call: CallNode; readonly around: TsNode };

/** What the code at a position names. */
function pointed(file: TsSourceFile, offset: number, K: TsSyntaxKind): Pointed | undefined {
  const holds = (n: TsNode): boolean => n.getStart(file) <= offset && offset <= n.end;
  let found: Pointed | undefined;
  const visit = (n: TsNode): void => {
    if (!holds(n)) return;
    if (n.kind === K.CallExpression) {
      const call = n as CallNode;
      const callee = call.expression;
      if (holds(callee)) {
        const name = callee.kind === K.PropertyAccessExpression ? (callee as TsNode & { readonly name: TsNode }).name : callee;
        if (holds(name) && (name.kind === K.Identifier || callee.kind === K.PropertyAccessExpression)) found = { kind: name.getText(file) === "addEventListener" ? "listen" : "element", node: name, call };
      }
      for (const arg of call.arguments) {
        if (!holds(arg)) continue;
        if (arg.kind === K.ObjectLiteralExpression) {
          arg.forEachChild((p) => {
            const { name } = p as TsNode & { readonly name?: TsNode };
            if (name !== undefined && holds(name) && /^["']?on/i.test(name.getText(file))) found = { kind: "handler", node: name, call, around: p };
          });
        } else if (arg.kind === K.Identifier) found = { kind: "handler", node: arg, call, around: arg };
        else if (arg.kind === K.ArrowFunction || arg.kind === K.FunctionExpression) {
          const { body } = arg as TsNode & { readonly body: TsNode };
          if (offset < body.getStart(file)) found = { kind: "handler", node: arg, call, around: arg };
        }
      }
    }
    n.forEachChild(visit);
  };
  file.forEachChild(visit);
  return found;
}

/** `<button> · role button · name "Save", from its text`. */
function element(place: Place, names: Names): string[] {
  const { el } = place;
  const roles = rolesOf(el);
  const { name, from } = names.explain(el);
  const veiled = hidden(el) === true || place.ancestors.some((a) => hidden(a) === true);
  const shown = [...new Set(name.forms?.map((f) => f.replace(/\u0001[^\u0002]*\u0002/g, "…").replace(/\s+/g, " ").trim()))].filter((f) => f !== "");
  const says = from === undefined ? "no accessible name"
    : `name ${shown.length > 0 ? list(shown.map((f) => `"${f}"`), 3).replace(/ and (?=[^ ]*$)/, " or ") : "that varies"}, from ${from}${name.some === undefined ? `, though ${name.open?.says ?? "it may be empty"}` : ""}`;
  const focus = focusable(el);
  if (veiled) return [`${code(formatTag(el.tag))} · hidden from screen readers`, ...(focus === true ? ["Takes focus."] : [])];
  if (roles.length === 1 && (roles[0] === "presentation" || roles[0] === "none")) return [`${code(formatTag(el.tag))} · decoration: screen readers skip it`];
  return [
    `${code(formatTag(el.tag))} · ${roles.length > 0 && roles[0] !== "generic" ? `role ${list(roles.map(code)).replace(" and ", " or ")}` : "no role"} · ${says}`,
    ...(focus === true ? ["Takes focus."] : focus === undefined ? ["May take focus."] : []),
  ];
}

/** `click · heard from <button> and <li> · keyboard: Enter and Space on <button>`. */
function handler(l: Listener, handlers: Handlers, interpreter: Interpreter, found: readonly Finding[]): string[] {
  const stops = stopsOf((m) => m.handlers.flatMap((h) => interpreter.trace(h)));
  const tag = (p: Place): string => code(formatTag(p.el.tag));
  const starts = handlers.reach(l).filter((p) => startsOn(l.type, p.el) !== false);
  const way = l.how === "fia" ? "Fia's one listener on `document` calls it" : `added to ${tag(l.place)} itself`;
  const lines = [`${code(l.type)} · ${way}${l.sure ? "" : " · only attached some of the time"}`];
  const heard: Place[] = [];
  const blocked = new Map<TsNode, { readonly by: Listener; readonly line: number; readonly from: Place[] }>();
  for (const p of starts) {
    const d = deliver(l.type, p, handlers.listeners, stops);
    if (d.heard.has(l)) heard.push(p);
    else if (d.ended !== undefined && d.by !== undefined) {
      const known = blocked.get(d.ended.call);
      if (known !== undefined) known.from.push(p);
      else blocked.set(d.ended.call, { by: d.by, line: d.ended.file.file.getLineAndCharacterOfPosition(d.ended.call.getStart(d.ended.file.file)).line + 1, from: [p] });
    }
  }
  const own = heard.includes(l.place);
  const inner = heard.filter((p) => p !== l.place);
  lines.push(heard.length === 0 ? "Hears nothing: no event gets to it."
    : `Hears it from ${own ? tag(l.place) : ""}${own && inner.length > 0 ? ", and from " : ""}${inner.length > 0 ? `${list(inner.map(tag))} inside` : ""}${l.place.known || !bubbles(l.type) ? "" : ", and from what the source doesn't show"}.`);
  for (const { by, line, from } of blocked.values()) lines.push(`Not from ${list(from.map(tag))}: ${code(by.name)} on ${tag(by.place)} stops it (line ${line}).`);
  if (l.type === "click") {
    const pressed = heard.filter((p) => clicksFromKeyboard(p.el) === true);
    const wrong = found.some((f) => f.code === "W219" && f.spot?.node === l.spot.node);
    lines.push(wrong ? "Keyboard: not everything it does can be done without a mouse (W219)."
      : pressed.length > 0 ? `Keyboard: Enter${pressed.every((p) => p.el.tag === "html:a" || p.el.tag === "html:area") ? "" : " or Space"} on ${list(pressed.map(tag))}.`
      : heard.length > 0 ? "Keyboard: another handler does the same." : "");
  }
  return lines.filter((s) => s !== "");
}
