/**
 * W101 and W103: an effect created where nothing owns it, and an element
 * created where it has no parent. The interpreter keeps what the code it runs
 * certainly doesn't have ({@link Missing}), and notes every `$e()`, element and
 * control flow that needed it ({@link Stray}). Here each becomes a problem, at
 * the code that would have to change: the call itself, or the call that leads
 * to it where that is made without an owner or a parent.
 */

import type { TsNode } from "./analyzer";
import { INLINE } from "./render-tree";
import type { BinaryNode, BindingNode, CallNode, Frame, Interpreter, Missing, Stray, TreeFile } from "./render-tree";
import { writerOf } from "./fixes";
import { formatTag } from "./nesting";
import { inFile } from "./pure";
import type { PlacedFinding, Spot } from "./tree-rules";

/** The calls from `frame` outwards, innermost first, up to `end`. */
function framesFrom(frame: Frame | undefined, end?: Frame): readonly Frame[] {
  const frames: Frame[] = [];
  for (let f = frame; f !== undefined && f !== end; f = f.parent) frames.push(f);
  return frames;
}

/** The calls that led to code that misses something, innermost first. A handler starts over: those its element was made through come last. */
function framesAround(missing: Missing): readonly Frame[] {
  const handler = (u: Missing): Missing | undefined => u.outer.find((o) => o.why === "handler") ?? u.outer.map(handler).find((o) => o !== undefined);
  return [...framesFrom(missing.around), ...framesFrom(handler(missing)?.around)];
}

/** The expression that gives the function: the value of `onclick: start`. */
function given(at: Spot, interpreter: Interpreter): Spot {
  const { K } = interpreter;
  const p = at.node as BindingNode;
  const node = p.kind === K.PropertyAssignment ? p.initializer ?? p : p.kind === K.ShorthandPropertyAssignment ? p.name ?? p : p;
  return { node, file: at.file };
}

/** The creation, then each call that led to it since something was missing, innermost first. */
function pathOf(stray: Stray): readonly Spot[] {
  return [stray, ...framesFrom(stray.frame, stray.in.base).map((f) => ({ node: f.call, file: f.file }))];
}

/**
 * The code to change. `start()` may be right to create an effect: a component
 * calls it too, so the problem is the call of it where nothing owns the
 * effect. A function that runs one it is passed is right as well:
 * `later(() => { $e(...); })`, where `later` starts a timer.
 */
function placeOf(stray: Stray, interpreter: Interpreter): Spot {
  const { K } = interpreter;
  const missing = stray.in;
  const path = pathOf(stray);
  const within = (a: Spot, b: Spot): boolean => a.file === b.file && interpreter.isWithin(a.node, b.node);
  let region = path[path.length - 1]!;
  let callee: TsNode | undefined = region.node === stray.node ? undefined : (region.node as CallNode).expression;
  if (missing.at !== undefined && missing.why !== "await") {
    const at = given(missing.at, interpreter);
    // setTimeout(start): what start() does is fine where a component calls it
    if (!within(region, at)) [region, callee] = [at, at.node];
  }
  for (const f of framesAround(missing)) {
    if (callee === undefined || region.file !== f.fnFile || !interpreter.isWithin(region.node, f.fn) || !f.direct || !interpreter.isParameter(f.fnFile, callee)) continue;
    const i = f.fn.parameters.indexOf(interpreter.declarationOf(f.fnFile, callee) as BindingNode);
    region = { node: f.call, file: f.file };
    callee = i === -1 ? undefined : f.call.arguments[i];
  }
  const found = path.find((p) => within(p, region));
  if (found !== undefined) return found;
  // later(start): the argument that is the function
  return callee !== undefined && callee.kind === K.Identifier ? { node: callee, file: region.file } : region;
}

/** Whether a place is part of an element at the top level of a module, which is W103's to report: a component is right for both. */
function isInElement(place: Spot, interpreter: Interpreter): boolean {
  for (let n = place.node.parent; n !== undefined; n = n.parent) {
    if (n.kind !== interpreter.K.CallExpression) continue;
    const kind = place.file.fia.get(n as CallNode);
    if ((place.file.factoryOf.get(n as CallNode) ?? (n as CallNode).expression.getText(place.file.file).split(".").pop()) === "Portal") continue;
    if (kind === "element" || kind === "shared" || kind === "control") return true;
  }
  return false;
}

/**
 * Whether something gets the dispose function `$e()` returns, and so may stop
 * the effect: `stop = $e(...)`. One that a function returns is kept when what
 * calls the function keeps it.
 */
function isKept(effect: Stray, interpreter: Interpreter): boolean {
  const { K } = interpreter;
  const frames = framesFrom(effect.frame);
  let { file } = effect;
  let at = 0;
  let n: TsNode = effect.node;
  for (let p = n.parent; p !== undefined; p = n.parent) {
    if (p.kind === K.ExpressionStatement || p.kind === K.VoidExpression) return false;
    const body = interpreter.isFunction(p) && p.body === n;
    if (p.kind === K.ReturnStatement || body) {
      let fn: TsNode | undefined = p;
      while (fn !== undefined && !interpreter.isFunction(fn)) fn = fn.parent;
      if (fn === undefined) return true;
      const caller = frames.slice(at).find((f) => f.fn === fn);
      if (caller?.direct === true) {
        at = frames.indexOf(caller) + 1;
        file = caller.file;
        n = caller.call;
        continue;
      }
      // A function written where it is given: what runs it may hand on what it returns
      const by = fn.parent;
      if (by?.kind === K.CallExpression && !(by as CallNode).arguments.includes(fn)) return true;
      if (by?.kind !== K.CallExpression) return !isRunner(fn, effect.in);
      const helper = file.helperOf.get(by as CallNode);
      const lib = file.libOf.get(by as CallNode);
      if ((helper !== undefined && INLINE.has(helper)) || lib === "then" || lib === "catch" || lib === "finally") n = by;
      else return lib !== "forEach" && !isRunner(fn, effect.in);
    } else if (p.kind === K.ParenthesizedExpression || p.kind === K.AwaitExpression || p.kind === K.ConditionalExpression || p.kind === K.NonNullExpression ||
      (p.kind === K.BinaryExpression && /^(?:&&|\|\||\?\?|,)$/.test((p as BinaryNode).operatorToken.getText(file.file)))) n = p;
    else return true;
  }
  return true;
}

/** Whether `fn` is what a timer, an event or a computed runs: what it returns is lost, or read as something else. */
function isRunner(fn: TsNode, missing: Missing): boolean {
  const at = missing.at?.node;
  return at !== undefined && missing.why !== "await" && (fn === at || fn.parent === at);
}

/** `html()`, `head()` and `body()` render into the page's own elements; those only `head()` can hold are W113's to report. */
const PLACES_ITSELF: ReadonlySet<string> = new Set(["html:html", "html:head", "html:body", "html:title", "html:base", "html:meta", "html:link"]);

/** The problems of `file`; see {@link inFile}. */
export function strays(file: TreeFile, straysOf: (file: TreeFile) => readonly Stray[], interpreter: Interpreter): PlacedFinding[] {
  const wrong = (what: Missing["what"], isWrong: (s: Stray) => boolean): ReturnType<typeof inFile<Stray>> =>
    inFile(file, (f) => straysOf(f).filter((s) => s.in.what === what && isWrong(s)), (s) => placeOf(s, interpreter), (s) => [...framesFrom(s.frame), ...framesAround(s.in)]);
  // Code that has a reference to an element may place it
  const loose = wrong("parent", ({ el }) => el === undefined || !(el.escaped || interpreter.placed.has(el) || interpreter.returned.has(el) || PLACES_ITSELF.has(el.tag)))
    // (p() itself at the top level: the check reports it there, whatever is done with it)
    .filter(({ node, of }) => !(of[0]!.in.why === "module" && of.some((s) => s.node === node) && !isInFunction(node, interpreter)));
  // At the top level root() is as short as keeping the dispose function, and says how long the effect lives
  const unowned = wrong("owner", (s) => s.in.why === "module" || !isKept(s, interpreter))
    .filter(({ node, of }) => of[0]!.in.why !== "module" || !isInElement({ node, file }, interpreter))
    // One mistake: rendering it where the element belongs gives the effect an owner too
    .filter(({ node }) => !loose.some((l) => l.node === node));
  return [...unowned.map(({ node, of }) => unownedAt(node, of, file, interpreter)), ...loose.map(({ node, of }) => looseAt(node, of, file, interpreter))];
}

function isInFunction(node: TsNode, interpreter: Interpreter): boolean {
  for (let n = node.parent; n !== undefined; n = n.parent) if (interpreter.isFunction(n)) return true;
  return false;
}

/** The call a function is given to, as written: `setTimeout`, `load().then`. */
function calleeAt({ at }: Missing, interpreter: Interpreter): { readonly spot: Spot; readonly text: string } | undefined {
  let call = at?.node.parent;
  while (call !== undefined && call.kind !== interpreter.K.CallExpression) call = call.parent;
  if (at === undefined || call === undefined) return undefined;
  const { expression } = call as CallNode;
  return { spot: { node: expression, file: at.file }, text: expression.getText(at.file.file) };
}

/** `setTimeout()` or `.then()`. */
function runnerOf(missing: Missing, interpreter: Interpreter): string {
  const callee = calleeAt(missing, interpreter)?.text ?? "";
  return `${/\.(?:then|catch|finally)$/.test(callee) ? `.${callee.split(".").pop()}` : callee.split(".").pop() ?? callee}()`;
}

/** Where something is missing because of code that isn't around the place reported. */
function causeOf(missing: Missing, node: TsNode, file: TreeFile, interpreter: Interpreter, after: string): PlacedFinding["related"] & {} {
  const { at, why } = missing;
  return at === undefined || (at.file === file && interpreter.isWithin(node, at.node)) ? [] : [{ spot: at, says: why === "await" ? after : "this is what runs it" }];
}

/** W101. */
function unownedAt(node: TsNode, effects: readonly Stray[], file: TreeFile, interpreter: Interpreter): PlacedFinding {
  const { K } = interpreter;
  const missing = effects[0]!.in;
  const direct = effects.some((e) => e.node === node);
  const isCall = node.kind === K.CallExpression;
  const name = isCall ? `${(node as CallNode).expression.getText(file.file)}()` : node.getText(file.file);
  const { where, instead } = ownerAt(missing, direct ? "Create it" : "Call it", interpreter);
  return {
    code: "W101", node,
    message: `${name} ${direct ? "runs" : "creates an effect"} ${where}, so nothing disposes ${direct ? "it" : "the effect"} for you. ${instead}.`,
    related: [
      ...(direct ? [] : effects.map((e) => ({ spot: { node: e.node, file: e.file }, says: "the effect is created here" }))),
      ...causeOf(missing, node, file, interpreter, "what follows this has no owner"),
    ],
    // Anywhere else root() would only silence it: one more effect each time that code runs
    fixes: missing.why === "module" && isCall ? writerOf(file, K).owned(node as CallNode) : [],
  };
}

function ownerAt(missing: Missing, verb: string, interpreter: Interpreter): { readonly where: string; readonly instead: string } {
  const signal = (writer: string): string => `Create the effect while the component renders, reading a signal that the ${writer} writes, or create it in root() and keep the dispose function`;
  switch (missing.why) {
    case "module": return { where: "at the top level of the module, outside any owner", instead: `${verb} inside a component (under mount() or render()), or in root() and keep the dispose function` };
    case "await": return { where: "after an await, when there is no owner any more", instead: `${verb} before the first await, reading a signal that the code after the await writes` };
    case "computed": {
      const { at } = missing;
      const isComputed = at !== undefined && at.file.fia.get(at.node.parent as CallNode) === "signal";
      return { where: `in ${isComputed ? "a computed" : `the function given to ${runnerOf(missing, interpreter)}`}, which owns nothing`, instead: `${verb} next to it instead, reading what it reads` };
    }
    case "handler": return { where: "in an event handler, outside any owner", instead: signal("handler") };
    case "timer": case "mount": return { where: `in a ${runnerOf(missing, interpreter)} callback, outside any owner`, instead: signal("callback") };
  }
}

/** W103. */
function looseAt(node: TsNode, created: readonly Stray[], file: TreeFile, interpreter: Interpreter): PlacedFinding {
  const { K } = interpreter;
  const first = created.find((s) => s.node === node) ?? created[0]!;
  const missing = first.in;
  const nameOf = (s: Stray): string => s.node.expression.getText(s.file.file).split(".").pop() ?? "";
  // renderRow() → li(): from the place reported to the element
  const frames = framesFrom(first.frame, missing.base);
  const at = frames.findIndex((f) => f.call === node);
  const names = first.node === node ? [] : frames.slice(0, at === -1 ? frames.length : at + 1).map((f) => f.name).reverse();
  // button("Save", renderRow): the handler is the function itself, not a call of it
  const given = node.getText(file.file);
  if (node.kind === K.Identifier && names[0] !== given) names.unshift(given);
  const name = [...names, nameOf(first)].map((n) => `${n}()`).join(" → ");
  const runner = missing.why === "timer" ? calleeAt(missing, interpreter)?.spot : undefined;
  const { where, instead } = parentAt(missing, interpreter);
  return {
    code: "W103", node,
    message: `${name} is created ${where}, so it has no parent and is appended to document.body. ${instead}.`,
    related: [
      ...(first.node === node ? [] : [{ spot: { node: first.node.expression, file: first.file }, says: `${first.el !== undefined ? formatTag(first.el.tag) : `${nameOf(first)}()`} is rendered here` }]),
      ...(runner !== undefined ? [{ spot: runner, says: "this runs its callback after rendering has ended" }] : causeOf(missing, node, file, interpreter, "what follows this runs after rendering has ended")),
    ],
    fixes: missing.why === "module" && node.kind === K.CallExpression ? writerOf(file, K).component(node as CallNode) : [],
  };
}

function parentAt(missing: Missing, interpreter: Interpreter): { readonly where: string; readonly instead: string } {
  const signal = (writer: string): string => `Write a signal ${writer} instead, and render this from it with Show() or Each(), inside the element it belongs to`;
  switch (missing.why) {
    case "module": return { where: "at the top level of the module", instead: "Create it inside a component passed to mount(), or inside a parent element's children callback" };
    case "await": return { where: "after an await, when rendering has ended", instead: signal("after the await") };
    case "handler": return { where: "in an event handler, which runs after rendering has ended", instead: signal("in the handler") };
    case "mount": return { where: "in an onMount() callback, which runs after rendering has ended", instead: "Create it in the children callback itself, or write a signal in the callback and render this from it with Show()" };
    case "timer": case "computed": return { where: `in a ${runnerOf(missing, interpreter)} callback, which runs after rendering has ended`, instead: signal("in the callback") };
  }
}
