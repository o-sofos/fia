/**
 * W101: an effect created where nothing owns it. The interpreter keeps
 * whether the code it runs certainly has no owner ({@link Unowned}), and
 * notes every `$e()` it reaches there ({@link Ownerless}). Here each becomes a
 * problem, at the code that would have to change: the `$e()` itself, or the
 * call that leads to it where that is made without an owner.
 */

import type { TsNode } from "./analyzer";
import { INLINE } from "./render-tree";
import type { BinaryNode, BindingNode, CallNode, Frame, Interpreter, Ownerless, TreeFile, Unowned } from "./render-tree";
import { writerOf } from "./fixes";
import { inFile } from "./pure";
import type { PlacedFinding, Spot } from "./tree-rules";

/** The calls from `frame` outwards, innermost first, up to `end`. */
function framesFrom(frame: Frame | undefined, end?: Frame): readonly Frame[] {
  const frames: Frame[] = [];
  for (let f = frame; f !== undefined && f !== end; f = f.parent) frames.push(f);
  return frames;
}

/** The calls that led to code without an owner, innermost first. A handler starts over: those its element was made through come last. */
function framesAround(unowned: Unowned): readonly Frame[] {
  const handler = (u: Unowned): Unowned | undefined => u.outer.find((o) => o.why === "handler") ?? u.outer.map(handler).find((o) => o !== undefined);
  return [...framesFrom(unowned.around), ...framesFrom(handler(unowned)?.around)];
}

/** The expression that gives the function: the value of `onclick: start`. */
function given(at: Spot, interpreter: Interpreter): Spot {
  const { K } = interpreter;
  const p = at.node as BindingNode;
  const node = p.kind === K.PropertyAssignment ? p.initializer ?? p : p.kind === K.ShorthandPropertyAssignment ? p.name ?? p : p;
  return { node, file: at.file };
}

/**
 * The code to change. `start()` may be right to create an effect: a component
 * calls it too, so the problem is the call of it where nothing owns the
 * effect. A function that runs one it is passed is right as well:
 * `later(() => { $e(...); })`, where `later` starts a timer.
 */
function placeOf(effect: Ownerless, interpreter: Interpreter): Spot {
  const { K } = interpreter;
  const unowned = effect.in;
  const path: readonly Spot[] = [effect, ...framesFrom(effect.frame, unowned.base).map((f) => ({ node: f.call, file: f.file }))];
  const within = (a: Spot, b: Spot): boolean => a.file === b.file && interpreter.isWithin(a.node, b.node);
  let region = path[path.length - 1]!;
  let callee: TsNode | undefined = region.node === effect.node ? undefined : (region.node as CallNode).expression;
  if (unowned.at !== undefined && unowned.why !== "await") {
    const at = given(unowned.at, interpreter);
    // setTimeout(start): what start() does is fine where a component calls it
    if (!within(region, at)) [region, callee] = [at, at.node];
  }
  for (const f of framesAround(unowned)) {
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
    if (kind === "element" || kind === "shared" || kind === "control") return true;
  }
  return false;
}

/**
 * Whether something gets the dispose function `$e()` returns, and so may stop
 * the effect: `stop = $e(...)`. One that a function returns is kept when what
 * calls the function keeps it.
 */
function isKept(effect: Ownerless, interpreter: Interpreter): boolean {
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
function isRunner(fn: TsNode, unowned: Unowned): boolean {
  const at = unowned.at?.node;
  return at !== undefined && unowned.why !== "await" && (fn === at || fn.parent === at);
}

/** The problems of `file`; see {@link inFile}. */
export function ownerless(file: TreeFile, effectsOf: (file: TreeFile) => readonly Ownerless[], interpreter: Interpreter): PlacedFinding[] {
  // At the top level root() is as short as keeping it, and says how long the effect lives
  const wrong = (f: TreeFile): readonly Ownerless[] => effectsOf(f).filter((e) => e.in.why === "module" || !isKept(e, interpreter));
  return inFile(file, wrong, (e) => placeOf(e, interpreter), (e) => [...framesFrom(e.frame), ...framesAround(e.in)])
    .filter(({ node, of }) => of[0]!.in.why !== "module" || !isInElement({ node, file }, interpreter))
    .map(({ node, of }) => problemAt(node, of, file, interpreter));
}

function problemAt(node: TsNode, effects: readonly Ownerless[], file: TreeFile, interpreter: Interpreter): PlacedFinding {
  const { K } = interpreter;
  const unowned = effects[0]!.in;
  const direct = effects.some((e) => e.node === node);
  const isCall = node.kind === K.CallExpression;
  const name = isCall ? `${(node as CallNode).expression.getText(file.file)}()` : node.getText(file.file);
  const { where, instead } = placeAndRemedy(unowned, direct ? "Create it" : "Call it", interpreter);
  return {
    code: "W101", node,
    message: `${name} ${direct ? "runs" : "creates an effect"} ${where}, so nothing disposes ${direct ? "it" : "the effect"} for you. ${instead}.`,
    related: [
      ...(direct ? [] : effects.map((e) => ({ spot: { node: e.node, file: e.file }, says: "the effect is created here" }))),
      ...(unowned.at !== undefined && !(unowned.at.file === file && interpreter.isWithin(node, unowned.at.node)) ? [{ spot: unowned.at, says: unowned.why === "await" ? "what follows this has no owner" : "this is what runs it" }] : []),
    ],
    // Anywhere else root() would only silence it: one more effect each time that code runs
    fixes: unowned.why === "module" && isCall ? writerOf(file, K).owned(node as CallNode) : [],
  };
}

function placeAndRemedy(unowned: Unowned, verb: string, interpreter: Interpreter): { readonly where: string; readonly instead: string } {
  const signal = (writer: string): string => `Create the effect while the component renders, reading a signal that the ${writer} writes, or create it in root() and keep the dispose function`;
  const { K } = interpreter;
  // The call the function is given to
  let call = unowned.at?.node.parent;
  while (call !== undefined && call.kind !== K.CallExpression) call = call.parent;
  const callee = call !== undefined && unowned.at !== undefined ? (call as CallNode).expression.getText(unowned.at.file.file) : "";
  switch (unowned.why) {
    case "module": return { where: "at the top level of the module, outside any owner", instead: `${verb} inside a component (under mount() or render()), or in root() and keep the dispose function` };
    case "await": return { where: "after an await, when there is no owner any more", instead: `${verb} before the first await, reading a signal that the code after the await writes` };
    case "computed": return { where: `in ${unowned.at !== undefined && unowned.at.file.fia.get(call as CallNode) === "signal" ? "a computed" : `the function given to ${callee}()`}, which owns nothing`, instead: `${verb} next to it instead, reading what it reads` };
    case "handler": return { where: "in an event handler, outside any owner", instead: signal("handler") };
    case "timer": return { where: `in a ${/\.(?:then|catch|finally)$/.test(callee) ? `.${callee.split(".").pop()}` : callee}() callback, outside any owner`, instead: signal("callback") };
  }
}
