/**
 * Which classes an element has at a `classList` call, for an editor to
 * suggest: `add()` gets those it doesn't have, `remove()` and `contains()`
 * those it does. No type can follow that, since it depends on what ran before:
 * the interpreter runs the component and notes each `classList` call
 * ({@link ClassStep}).
 *
 * Code that runs later (a handler, a timer) starts from how the element is
 * after rendering, and what other such code changes may have happened or not.
 */

import type { TsNode, TsSourceFile, TsSyntaxKind } from "./analyzer";
import { layOut, listenersOf } from "./event-rules";
import { ANY_NUMBER, ANY_TEXT, CLASS_CHANGES, alternatives, classTexts, classWords, type CallNode, type ClassStep, type Interpreter, type TreeFile, type Value } from "./render-tree";
import type { TreeRules } from "./tree-rules";

/** Whether an element has a class: every time the code gets there, some of the time, or never. */
export type HasClass = "yes" | "maybe" | "no";

interface Asked {
  readonly call: CallNode;
  readonly method: string;
  /** The text the class is written in, without its quotes. */
  readonly from: number;
  readonly to: number;
  /** Which argument it is, and the classes written in the others. */
  readonly index: number;
  readonly others: readonly string[];
}

/** What to suggest at a position: the names, and the text they replace. */
export interface SuggestedClasses { readonly from: number; readonly to: number; readonly names: ReadonlyMap<string, HasClass> }

/** The classes to suggest at an offset in a file, in the string given to a `classList` method. */
export function suggestClasses(tree: TreeFile, offset: number, rules: TreeRules, interpreter: Interpreter, K: TsSyntaxKind): SuggestedClasses | undefined {
  const asked = askedAt(tree.file, offset, K);
  if (asked === undefined) return undefined;
  const steps: ClassStep[] = (interpreter.classSteps = []);
  for (const { nodes } of rules.trees(tree)) {
    for (const l of listenersOf(layOut(nodes))) for (const h of l.handlers) {
      const start = steps.length;
      interpreter.trace(h);
      // `e.currentTarget` is the element the handler is on
      for (let i = start; i < steps.length; i++) if (steps[i]!.el === undefined) steps[i] = { ...steps[i]!, el: l.place.el };
    }
  }
  interpreter.classSteps = undefined;
  const all = steps.filter((s) => s.call === asked.call && s.el !== undefined && !bySignal(s.el.attrs.get("class")?.value)).map((own) => statesAt(own, steps, K));
  if (all.length === 0) return undefined;
  const names = new Map<string, HasClass>();
  for (const name of new Set(all.flatMap((s) => [...s.keys()]))) {
    const each = new Set(all.map((s) => s.get(name) ?? "no"));
    names.set(name, each.size === 1 ? [...each][0]! : "maybe");
  }
  // To add: what it may not have. To find or remove: what it may have
  const adds = asked.method === "add" || (asked.method === "replace" && asked.index === 1);
  const fits = (has: HasClass): boolean => (asked.method === "toggle" ? true : has !== (adds ? "yes" : "no"));
  return {
    from: asked.from, to: asked.to,
    names: new Map([...names].filter(([name, has]) => fits(has) && !asked.others.includes(name) && !name.includes(ANY_TEXT) && !name.includes(ANY_NUMBER)).sort(([a], [b]) => (a < b ? -1 : 1))),
  };
}

/** The `classList` call whose string an offset is in. */
function askedAt(file: TsSourceFile, offset: number, K: TsSyntaxKind): Asked | undefined {
  let found: Asked | undefined;
  const isText = (n: TsNode): boolean => n.kind === K.StringLiteral || n.kind === K.NoSubstitutionTemplateLiteral;
  const visit = (n: TsNode): void => {
    if (offset < n.getStart(file) || offset > n.end) return;
    if (n.kind === K.CallExpression) {
      const call = n as CallNode;
      const method = /\.classList\s*\??\.\s*(\w+)$/.exec(call.expression.getText(file))?.[1];
      const index = call.arguments.findIndex((a) => isText(a) && a.getStart(file) < offset && offset < a.end);
      if (method !== undefined && (CLASS_CHANGES.has(method) || method === "contains") && index !== -1) {
        const text = call.arguments[index]!;
        found = { call, method, index, from: text.getStart(file) + 1, to: text.end - 1, others: call.arguments.flatMap((a, i) => (i !== index && isText(a) ? [a.getText(file).slice(1, -1)] : [])) };
      }
    }
    n.forEachChild(visit);
  };
  file.forEachChild(visit);
  return found;
}

/** Whether a signal decides the classes, or some: then the types know them, and suggest them. */
function bySignal(v: Value | undefined): boolean {
  return v !== undefined && alternatives(v).some((a) => a.k === "sig" || a.k === "fn" || (a.k === "arr" && bySignal(a.item)) || (a.k === "obj" && [...a.props.values()].some((p) => bySignal(p.value))));
}

/** Every class a value names, also one that is off: `{ card: true, open: false }`. */
function namedIn(v: Value | undefined): string[] {
  if (v === undefined) return [];
  return alternatives(v).flatMap((a) => (a.k === "lit" ? (typeof a.v === "string" ? classWords(a.v) : [])
    : a.k === "str" ? classWords(a.form ?? "") : a.k === "arr" ? namedIn(a.item) : a.k === "obj" ? [...a.props.keys()].flatMap(classWords) : []));
}

/** Which classes the element of a step has when it runs. */
function statesAt(own: ClassStep, steps: readonly ClassStep[], K: TsSyntaxKind): Map<string, HasClass> {
  const on = steps.filter((s) => s.el === own.el && s.call !== own.call);
  const states = new Map<string, HasClass>();
  const may = (name: string): void => { states.set(name, "maybe"); };
  // Code that runs later finds the element as rendering left it
  const texts = classTexts(own.late ? own.el?.attrs.get("class")?.value : own.before);
  const all = [...namedIn(own.before), ...on.flatMap((s) => [...namedIn(s.before), ...namedIn(s.to), ...s.names.filter((n) => n !== undefined)])].filter((n) => n !== "");
  if (texts === undefined) for (const name of all) may(name);
  else {
    const has = texts.map(classWords);
    for (const name of [...all, ...has.flat()]) states.set(name, has.every((h) => h.includes(name)) ? "yes" : has.some((h) => h.includes(name)) ? "maybe" : "no");
  }
  if (!own.late) return states;
  const before = steps.slice(0, steps.indexOf(own));
  const here = functionOf(own.call, K);
  const same = (s: ClassStep): boolean => before.includes(s) && functionOf(s.call, K) === here;
  // Another handler or timer may have run by then, or this one before
  for (const s of on) if (s.late) for (const [name, has] of changedBy(s, states)) if (has !== states.get(name)) may(name);
  // What this run did before
  for (const s of on) if (s.late && same(s)) {
    const sure = holds(s.call, own.call, K);
    for (const [name, has] of changedBy(s, states)) if (sure) states.set(name, has); else if (has !== states.get(name)) may(name);
  }
  return states;
}

/** What a step makes of the classes it names. */
function changedBy(s: ClassStep, states: ReadonlyMap<string, HasClass>): [string, HasClass][] {
  const names = s.names.filter((n): n is string => n !== undefined && n !== "");
  const [one, other] = names;
  const was = (name: string): HasClass => states.get(name) ?? "no";
  switch (s.method) {
    case "set": {
      const has = classTexts(s.to)?.map(classWords);
      return [...states.keys()].map((n) => [n, has === undefined ? "maybe" : has.every((h) => h.includes(n)) ? "yes" : has.some((h) => h.includes(n)) ? "maybe" : "no"]);
    }
    case "add": return names.map((n) => [n, "yes"]);
    case "remove": return names.map((n) => [n, "no"]);
    case "replace": return one === undefined || other === undefined || was(one) === "no" ? [] : [[one, "no"], [other, was(one) === "yes" || was(other) === "yes" ? "yes" : "maybe"]];
    case "toggle": return one === undefined ? [] : [[one, s.force === undefined ? "maybe" : s.force === "flip" ? (was(one) === "yes" ? "no" : was(one) === "no" ? "yes" : "maybe") : s.force ? "yes" : "no"]];
    default: return [];
  }
}

const parents = function* (n: TsNode): Generator<TsNode> { for (let at = n.parent; at !== undefined; at = at.parent) yield at; };
const isFunction = (n: TsNode, K: TsSyntaxKind): boolean => n.kind === K.ArrowFunction || n.kind === K.FunctionExpression || n.kind === K.FunctionDeclaration || n.kind === K.MethodDeclaration;
const functionOf = (n: TsNode, K: TsSyntaxKind): TsNode | undefined => [...parents(n)].find((p) => isFunction(p, K));

/** Whether code that gets to `then` has always run `first`, written before it in the same function: the block it is a statement of holds both. */
function holds(first: TsNode, then: TsNode, K: TsSyntaxKind): boolean {
  let at: TsNode = first;
  for (const p of parents(first)) {
    if (p.kind === K.Block || p.kind === K.SourceFile || isFunction(p, K)) return at.kind === K.ExpressionStatement && [...parents(then)].includes(p);
    at = p;
  }
  return false;
}
