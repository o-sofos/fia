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
import type { ClassSite, Lookups } from "./query-rules";
import { ANY_NUMBER, ANY_TEXT, CLASS_CHANGES, alternatives, classTexts, classWords, type CallNode, type ClassStep, type Interpreter, type RenderElement, type TreeFile, type Value } from "./render-tree";
import { matches, meet, parseSelector } from "./selectors";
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
  const steps = classStepsOf(tree, rules, interpreter);
  const all = steps.filter((s) => s.call === asked.call && s.el !== undefined && !bySignal(s.el.attrs.get("class")?.value)).map((own) => statesAt(own, steps, interpreter));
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

/** The files whose handlers were run for their steps. */
const followed = new WeakMap<Interpreter, Set<TreeFile>>();

/** Every change and test of an element's classes the interpreter has seen, with those a file's components and their handlers make. */
function classStepsOf(tree: TreeFile, rules: TreeRules, interpreter: Interpreter): readonly ClassStep[] {
  const steps = interpreter.classSteps;
  const done = followed.get(interpreter) ?? new Set();
  followed.set(interpreter, done);
  if (done.has(tree)) return steps;
  done.add(tree);
  for (const { nodes } of rules.trees(tree)) {
    for (const l of listenersOf(layOut(nodes))) for (const h of l.handlers) {
      const start = steps.length;
      interpreter.trace(h);
      // `e.currentTarget` is the element the handler is on
      for (let i = start; i < steps.length; i++) if (steps[i]!.current) steps[i] = { ...steps[i]!, el: l.place.el, before: interpreter.classAfterRendering(l.place.el), current: false };
    }
  }
  return steps;
}

/** What a `contains()` always finds, and every class the element may have there. */
export interface ClassAnswer { readonly there: boolean; readonly has: readonly string[] }

/**
 * What `call` always finds when it asks for a class with `contains()`:
 *
 * - never there: the element doesn't have it then, and nothing in the project
 *   may have given it the class before;
 * - always there: it has it then, and nothing may have taken it away.
 *
 * Undefined when that differs, or when the source doesn't say.
 *
 * While a component renders, nothing else runs: only what this run did before
 * counts. A handler, a timer or an effect may come after any code of the
 * project, so there every place that gives (or takes) a class of this name has
 * to be known to do that to other elements.
 */
export function answerOf(call: CallNode, name: string, file: TreeFile, rules: TreeRules, interpreter: Interpreter, lookups: Lookups): ClassAnswer | undefined {
  const steps = classStepsOf(file, rules, interpreter);
  const own = steps.filter((s) => s.call === call && !s.current);
  if (own.length === 0) return undefined;
  const fits = (form: string): boolean => classWords(form).some((word) => meet(word, name));
  const mayGive = (s: ClassStep): boolean => {
    if (s.method === "set") return classTexts(s.to)?.some(fits) ?? true;
    if (s.method === "remove" || s.method === "contains") return false;
    return (s.method === "replace" ? s.names.slice(1) : s.names).some((n) => n === undefined || fits(n));
  };
  const mayTake = (s: ClassStep): boolean => {
    if (s.method === "set") return classTexts(s.to)?.some((text) => !classWords(text).includes(name)) ?? true;
    if (s.method === "add" || s.method === "contains" || (s.method === "toggle" && s.force === true)) return false;
    return (s.method === "replace" ? s.names.slice(0, 1) : s.names).some((n) => n === undefined || n === name);
  };
  const enclosing = (n: TsNode): TsNode | undefined => { for (let p = n.parent; p !== undefined; p = p.parent) if (interpreter.isFunction(p)) return p; return undefined; };
  const here = enclosing(call);
  const isSettled = (s: ClassStep): boolean => s.settled && !isStirred(s, steps);
  const ran = own.every(isSettled) ? rules.trees(file).filter((r) => here === undefined || r.runs.has(here)).map((r) => r.runs) : [];
  const has = new Set<string>();
  const found = new Set(own.map((s) => (s.el === undefined ? undefined : statesAt(s, steps, interpreter).get(name) ?? "no")));
  const there = found.has("yes");
  if (found.size > 1 || found.has(undefined) || found.has("maybe")) return undefined;
  const mayChange = there ? mayTake : mayGive;
  for (const s of own) {
    const { el } = s;
    if (el === undefined || el.open || (isSettled(s) ? s.escaped : el.escaped) || bySignal(el.attrs.get("class")?.value)) return undefined;
    if (there) continue;
    const texts = [...(s.late ? [] : [classTexts(s.before)]), ...(isSettled(s) ? [] : [classTexts(interpreter.classAfterRendering(el))])];
    if (texts.some((t) => t === undefined || t.some((text) => text.includes(ANY_TEXT) || fits(text)))) return undefined;
    // (an unknown name some other code adds may be this one)
    if (!isSettled(s) && steps.some((o) => isOn(o, el) && o.call !== call && (o.method === "set" ? classTexts(o.to) === undefined : o.method !== "remove" && o.names.includes(undefined)))) return undefined;
    for (const [other, is] of statesAt(s, steps, interpreter)) if (is !== "no") has.add(other);
  }

  // The code that gives a class like it, or takes it away: is it known to do that to these elements, which was counted, or to others?
  const settled = own.every(isSettled);
  for (const site of there ? lookups.takesClass(name) : lookups.givesClass(name)) {
    const fn = enclosing(site.node);
    if (settled && fn !== undefined && !ran.some((runs) => runs.has(fn))) continue;
    if (settled && own.every((s) => isAfter(site, fn, s, file))) continue;
    if (!settled) classStepsOf(site.file, rules, interpreter);
    const all = steps.filter((s) => s.call === site.node && s.method !== "stir" && !s.current);
    const seen = settled ? all.filter((s) => own.some((o) => o.run === s.run && steps.indexOf(s) < steps.indexOf(o))) : all;
    // It runs, and not before
    if (seen.length === 0 && all.length > 0) continue;
    const elsewhere = (s: ClassStep): boolean => s.el !== undefined || !mayChange(s) || (s.selector !== undefined && own.every((o) => !mayFind(s.selector!, o.el!)));
    if (seen.length === 0 || !seen.every(elsewhere)) return undefined;
    // The same element, as another component that uses this one has it
    if (!settled && seen.some((s) => s.el !== undefined && mayChange(s) && own.some((o) => o.el !== s.el && o.el!.call === s.el!.call))) return undefined;
  }
  return { there, has: [...has].sort() };
}

/** Whether code runs after a step each time: it is written after it, in a function (or a module) that also makes the element, a new one each time. */
function isAfter(site: ClassSite, fn: TsNode | undefined, own: ClassStep, file: TreeFile): boolean {
  if (site.file !== file || own.el!.file !== file || site.node.getStart(file.file) < own.call.end) return false;
  return fn === undefined || (own.call.getStart(file.file) >= fn.getStart(file.file) && own.call.end <= fn.end && own.el!.call.getStart(file.file) >= fn.getStart(file.file) && own.el!.call.end <= fn.end);
}

/** Whether a lookup may find an element: by its tag and id, which don't change. */
function mayFind(text: string, el: RenderElement): boolean {
  const selector = parseSelector(text);
  const id = el.attrs.get("id");
  return selector === undefined || matches({ tag: el.tag, attrs: new Map(id !== undefined ? [["id", id]] : []), open: true, escaped: true }, [], selector, false) !== false;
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
export function bySignal(v: Value | undefined): boolean {
  return v !== undefined && alternatives(v).some((a) => a.k === "sig" || a.k === "fn" || (a.k === "arr" && bySignal(a.item)) || (a.k === "obj" && [...a.props.values()].some((p) => bySignal(p.value))));
}

/** Every class a value names, also one that is off: `{ card: true, open: false }`. */
function namedIn(v: Value | undefined): string[] {
  if (v === undefined) return [];
  return alternatives(v).flatMap((a) => (a.k === "lit" ? (typeof a.v === "string" ? classWords(a.v) : [])
    : a.k === "str" ? classWords(a.form ?? "") : a.k === "arr" ? namedIn(a.item) : a.k === "obj" ? [...a.props.keys()].flatMap(classWords) : []));
}

/** Whether a step changes this element, or may: one looked for with a selector it matches. */
const isOn = (s: ClassStep, el: RenderElement): boolean => s.el === el || (s.el === undefined && s.selector !== undefined && mayFind(s.selector, el));

/** Which classes the element of a step has when it runs. */
function statesAt(own: ClassStep, steps: readonly ClassStep[], interpreter: Interpreter): Map<string, HasClass> {
  const { K } = interpreter;
  const el = own.el!;
  const earlier = steps.slice(0, steps.indexOf(own));
  const on = steps.filter((s) => isOn(s, el) && s.call !== own.call);
  const states = new Map<string, HasClass>();
  const may = (name: string): void => { states.set(name, "maybe"); };
  // (code that runs later finds the element as rendering left it)
  const texts = classTexts(own.late ? interpreter.classAfterRendering(el) : own.before);
  const all = [...namedIn(own.before), ...on.flatMap((s) => [...namedIn(s.before), ...namedIn(s.to), ...s.names.filter((n) => n !== undefined)])].filter((n) => n !== "");
  if (texts === undefined) for (const name of all) may(name);
  else {
    const has = texts.map(classWords);
    for (const name of [...all, ...has.flat()]) states.set(name, has.every((h) => h.includes(name)) ? "yes" : has.some((h) => h.includes(name)) ? "maybe" : "no");
  }
  const stirred = isStirred(own, steps);
  /** Go through what this run did to it before. */
  const follow = (): void => {
    const here = functionOf(own.call, K);
    for (const s of earlier) if (isOn(s, el) && s.call !== own.call && s.run === own.run) {
      const sure = s.el === el && functionOf(s.call, K) === here && holds(s.call, own.call, K);
      for (const [name, has] of changedBy(s, states)) if (sure) states.set(name, has); else if (has !== states.get(name)) may(name);
    }
  };
  if (own.settled && !stirred) {
    // The classes it began with come from data: what was done to it since still holds
    if (texts === undefined) follow();
    // (what it did to an element it looked for may be to this one)
    for (const s of earlier) if (s.run === own.run && s.el === undefined && isOn(s, el)) for (const [name, has] of changedBy(s, states)) if (has !== states.get(name)) may(name);
    return states;
  }
  // What isn't in this run may have happened or not, in any order: until nothing more can change. So may
  // rendering that isn't settled: what a `Show` holds runs again when it is shown, after all the rest
  for (let size = -1, seen = 0; size !== seen;) {
    size = seen;
    for (const s of on) if (stirred || s.late || !s.settled || !own.late) for (const [name, has] of changedBy(s, states)) if (has !== states.get(name)) may(name);
    seen = [...states.values()].filter((has) => has === "maybe").length;
  }
  if (own.late && !stirred) follow();
  return states;
}

/**
 * Whether other code may have run between the lines that led to a step: then
 * their order says nothing. For code that runs later that is so too when
 * rendering changed the element's classes after it, since the later code starts
 * from what rendering left.
 */
function isStirred(own: ClassStep, steps: readonly ClassStep[]): boolean {
  const at = steps.indexOf(own);
  const wasThere = (o: ClassStep, stir: ClassStep): boolean => o.born === undefined || o.born <= stir.clock;
  return steps.some((s, i) => s.method === "stir" && (s.run === own.run && s.late === own.late
    ? (i < at || own.repeats) && wasThere(own, s)
    : own.late && !s.late && own.el !== undefined && steps.some((o, j) => j > i && o.run === s.run && !o.late && isOn(o, own.el!) && wasThere(o, s))));
}

/** What a step makes of the classes it names. */
function changedBy(s: ClassStep, states: ReadonlyMap<string, HasClass>): [string, HasClass][] {
  const names = s.names.filter((n): n is string => n !== undefined && n !== "");
  const [one, other] = names;
  // One whose name isn't known may be any it has
  if (s.names.includes(undefined) && (s.method === "remove" || s.method === "toggle" || s.method === "replace")) return [...states].flatMap(([n, has]): [string, HasClass][] => (has === "yes" || names.includes(n) ? [[n, "maybe"]] : []));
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

/**
 * Whether code that gets to `then` has always just run `first`, written before
 * it in the same function: the block it is a statement of holds both, with no
 * loop around `then` in it, and nothing waits in between.
 */
function holds(first: TsNode, then: TsNode, K: TsSyntaxKind): boolean {
  const waits = (n: TsNode): boolean => n.kind === K.AwaitExpression || n.forEachChild((child) => (waits(child) ? true : undefined)) === true;
  const fn = functionOf(then, K);
  if (fn !== undefined && waits(fn)) return false;
  let at: TsNode = first;
  for (const p of parents(first)) {
    if (p.kind === K.Block || p.kind === K.SourceFile || isFunction(p, K)) {
      const around = [...parents(then)];
      return at.kind === K.ExpressionStatement && around.includes(p) && !around.slice(0, around.indexOf(p)).some((n) => n.kind === K.ForStatement || n.kind === K.ForOfStatement || n.kind === K.ForInStatement || n.kind === K.WhileStatement || n.kind === K.DoStatement);
    }
    at = p;
  }
  return false;
}
