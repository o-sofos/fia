/**
 * The order things happen in, for the rules about effects: whether an effect
 * reads a signal before it writes it (W106), and whether running a loop could
 * write any signal at all (P302).
 */

import type { TsNode, TsSyntaxKind } from "./analyzer";
import type { CallNode, FnNode, Interpreter, TreeFile, Value } from "./render-tree";
import { alternatives } from "./render-tree";

interface BinaryNode extends TsNode { readonly left: TsNode; readonly operatorToken: TsNode; readonly right: TsNode }
interface UnaryNode extends TsNode { readonly operand: TsNode; readonly operator: number }
interface ExpressionHolder extends TsNode { readonly expression: TsNode }
interface AccessNode extends TsNode { readonly expression: TsNode; readonly name: TsNode }
interface IfNode extends TsNode { readonly expression: TsNode; readonly thenStatement: TsNode; readonly elseStatement?: TsNode }
interface ConditionalNode extends TsNode { readonly condition: TsNode; readonly whenTrue: TsNode; readonly whenFalse: TsNode }
interface LoopNode extends TsNode { readonly initializer?: TsNode; readonly condition?: TsNode; readonly incrementor?: TsNode; readonly expression?: TsNode; readonly statement: TsNode }
interface TryNode extends TsNode { readonly tryBlock: TsNode; readonly catchClause?: TsNode; readonly finallyBlock?: TsNode }
interface SwitchNode extends TsNode { readonly expression: TsNode; readonly caseBlock: TsNode }
interface JumpNode extends TsNode { readonly label?: TsNode }
interface NewNode extends TsNode { readonly expression: TsNode; readonly arguments?: readonly TsNode[] }
interface VariableNode extends TsNode { readonly name?: TsNode; readonly initializer?: TsNode }

/** A read or write of a signal: `x.value`, `x()` or `x(v)`. */
export interface Access {
  readonly node: TsNode;
  /** The signal expression, e.g. `count` in `count.value`. */
  readonly target: TsNode;
  readonly read: boolean;
  readonly write: boolean;
}

const isAssignment = (K: TsSyntaxKind, op: number): boolean => op === K.EqualsToken || (op >= K.FirstCompoundAssignment && op <= K.LastCompoundAssignment);
const isStep = (K: TsSyntaxKind, n: TsNode): n is UnaryNode =>
  (n.kind === K.PrefixUnaryExpression || n.kind === K.PostfixUnaryExpression) && ((n as UnaryNode).operator === K.PlusPlusToken || (n as UnaryNode).operator === K.MinusMinusToken);
const isAccess = (K: TsSyntaxKind, n: TsNode): n is ExpressionHolder => n.kind === K.PropertyAccessExpression || n.kind === K.ElementAccessExpression;

/** Which signal an expression names. */
export interface SignalName {
  /** The same for two expressions that name the same signal. */
  readonly key: string;
  /** The declarations of the variables in it: with another value in one of them, it is another signal. */
  readonly variables: ReadonlySet<TsNode>;
}

/**
 * Which signal an expression names: its text, with the declaration of every
 * variable in it, so that two variables called `n` are two signals.
 */
export function signalName(interpreter: Interpreter, file: TreeFile, target: TsNode): SignalName {
  const { K } = interpreter;
  const parts = [target.getText(file.file)];
  const variables = new Set<TsNode>();
  const visit = (n: TsNode): void => {
    if (n.kind === K.Identifier) {
      const decl = interpreter.declarationOf(file, n);
      parts.push(decl === undefined ? "-" : String(decl.getStart(file.file)));
      if (decl !== undefined) variables.add(decl);
    } else if (n.kind === K.PropertyAccessExpression) visit((n as AccessNode).expression);
    else n.forEachChild(visit);
  };
  visit(target);
  return { key: parts.join("|"), variables };
}

// =============================================================================
// W106: a write after a read
// =============================================================================

/** What an effect has read by some point of a run; undefined where no run gets to. */
type State = { readonly reads: ReadonlySet<string>; /** Whether a read still subscribes: not after an `await`. */ readonly tracked: boolean } | undefined;

/** Where the jumps out of a loop, a `switch` or a labelled statement land. */
interface Target { readonly kind: "loop" | "switch" | "label"; ends: State; next: State }

/** A `try` that is running: what has been read where it may throw, and where it is left by a jump. */
interface Try { /** How many jump targets are outside it. */ readonly outside: number; thrown: State; left: State }

function join(a: State, b: State): State {
  if (a === undefined || a === b) return b;
  if (b === undefined) return a;
  return { reads: new Set([...a.reads, ...b.reads]), tracked: a.tracked || b.tracked };
}

/** Whether the source shows that a loop's body runs: `for (let i = 0; i < 2; i++)`, `for (const x of [a, b])`. */
function runsAtLeastOnce(K: TsSyntaxKind, n: LoopNode, text: (n: TsNode) => string): boolean {
  if (n.kind === K.ForOfStatement && n.expression !== undefined) {
    const list = bare(K, n.expression);
    let filled = false;
    if (list.kind === K.ArrayLiteralExpression) list.forEachChild((item) => { filled ||= item.kind !== K.SpreadElement; });
    return filled;
  }
  if (n.kind !== K.ForStatement || n.initializer === undefined || n.condition === undefined) return false;
  const start = /^(?:let|var)\s+([\w$]+)\s*=\s*(\d+)$/.exec(text(n.initializer));
  const test = /^([\w$]+)\s*(<=?|>=?|!==?)\s*(\d+)$/.exec(text(n.condition));
  if (start === null || test === null || start[1] !== test[1]) return false;
  const [from, to] = [Number(start[2]), Number(test[3])];
  switch (test[2]) {
    case "<": return from < to;
    case "<=": return from <= to;
    case ">": return from > to;
    case ">=": return from >= to;
    default: return from !== to;
  }
}

/**
 * The writes an effect makes to a signal it has already read in the same run,
 * the first one for each signal. A write before the read, or in a branch the
 * read isn't in, doesn't run the effect again. `declarationOf` gives the
 * declaration a variable's name refers to, and `neverThrows` says which calls
 * can't be why a `catch` runs. `text` gives a node's source.
 */
export function writesAfterRead(K: TsSyntaxKind, fn: FnNode, isFunction: (n: TsNode) => boolean, accessAt: ReadonlyMap<TsNode, Access>, names: ReadonlyMap<Access, SignalName>, declarationOf: (id: TsNode) => TsNode | undefined, neverThrows: (call: TsNode) => boolean, text: (n: TsNode) => string): readonly Access[] {
  const keyOf = (a: Access): string => names.get(a)!.key;
  const through = new Map([...names.values()].map((n) => [n.key, n.variables]));
  const found = new Set<Access>();
  const targets: Target[] = [];
  const tries: Try[] = [];
  const shortCircuit = new Set([K.AmpersandAmpersandToken, K.BarBarToken, K.QuestionQuestionToken, K.AmpersandAmpersandEqualsToken, K.BarBarEqualsToken, K.QuestionQuestionEqualsToken]);

  const read = (s: State, a: Access): State => (s === undefined || !s.tracked ? s : { ...s, reads: new Set([...s.reads, keyOf(a)]) });
  const write = (s: State, a: Access): State => {
    if (s?.reads.has(keyOf(a)) === true) found.add(a);
    return s;
  };
  /** A variable gets another value: what was read through it was another signal. */
  const assign = (s: State, decl: TsNode | undefined): State =>
    s === undefined || decl === undefined ? s : { ...s, reads: new Set([...s.reads].filter((key) => through.get(key)?.has(decl) !== true)) };
  const children = (n: TsNode, s: State): State => {
    let state = s;
    n.forEachChild((c) => { state = run(c, state); });
    return state;
  };
  /** Something that may throw ran: the `try` around it may end here. */
  const raise = (s: State): State => {
    const around = tries.at(-1);
    if (around !== undefined) around.thrown = join(around.thrown, s);
    return s;
  };
  const tried = (body: () => State): { readonly state: State; readonly by: Try } => {
    const by: Try = { outside: targets.length, thrown: undefined, left: undefined };
    tries.push(by);
    const state = body();
    tries.pop();
    return { state, by };
  };
  const within = (target: Target, body: () => State): State => {
    targets.push(target);
    const state = body();
    targets.pop();
    return state;
  };
  const jump = (n: JumpNode, s: State): void => {
    const next = n.kind === K.ContinueStatement;
    // A label says which one; taking it for each of them only adds paths
    const to = n.label !== undefined ? targets : targets.filter((t) => t.kind === "loop" || (!next && t.kind === "switch")).slice(-1);
    for (const t of to) {
      for (const by of tries) if (targets.indexOf(t) < by.outside) by.left = join(by.left, s);
      if (next) t.next = join(t.next, s);
      else t.ends = join(t.ends, s);
    }
  };
  const loop = (n: LoopNode, s: State): State => {
    const target: Target = { kind: "loop", ends: undefined, next: undefined };
    const each = n.kind === K.ForOfStatement || n.kind === K.ForInStatement;
    let state = each && n.expression !== undefined ? run(n.expression, s) : n.initializer !== undefined ? run(n.initializer, s) : s;
    const condition = n.kind === K.ForStatement ? n.condition : each ? undefined : n.expression;
    // What the body does has happened after the loop: nothing goes past it
    const certain = n.kind === K.DoStatement || runsAtLeastOnce(K, n, text);
    // Twice: the second time around, what the first one read has been read
    for (let i = 0; i < 2; i++) {
      if (n.kind !== K.DoStatement) {
        if (condition !== undefined) state = run(condition, state);
        if (i > 0 || !certain) target.ends = join(target.ends, state);
      }
      // for (const row of rows): another row each time
      const before = each && n.initializer !== undefined ? run(n.initializer, state) : state;
      state = within(target, () => run(n.statement, before));
      state = join(state, target.next);
      if (n.kind === K.DoStatement) {
        if (condition !== undefined) state = run(condition, state);
        target.ends = join(target.ends, state);
      } else if (n.incrementor !== undefined) state = run(n.incrementor, state);
      if (!certain) state = join(state, before);
    }
    return target.ends;
  };

  function run(n: TsNode, s: State): State {
    if (s === undefined || isFunction(n)) return s;
    const access = accessAt.get(n);
    switch (n.kind) {
      case K.VariableDeclaration: case K.BindingElement:
        return assign(children(n, s), n);
      case K.IfStatement: {
        const { expression, thenStatement, elseStatement } = n as IfNode;
        const after = run(expression, s);
        return join(run(thenStatement, after), elseStatement !== undefined ? run(elseStatement, after) : after);
      }
      case K.ConditionalExpression: {
        const { condition, whenTrue, whenFalse } = n as ConditionalNode;
        const after = run(condition, s);
        return join(run(whenTrue, after), run(whenFalse, after));
      }
      case K.ForStatement: case K.ForOfStatement: case K.ForInStatement: case K.WhileStatement: case K.DoStatement:
        return loop(n as LoopNode, s);
      case K.SwitchStatement: {
        const { expression, caseBlock } = n as SwitchNode;
        const target: Target = { kind: "switch", ends: undefined, next: undefined };
        const start = run(expression, s);
        const last = within(target, () => {
          let state = start;
          caseBlock.forEachChild((clause) => { state = children(clause, join(start, state)); });
          return state;
        });
        return join(join(start, last), target.ends);
      }
      case K.LabeledStatement: {
        const target: Target = { kind: "label", ends: undefined, next: undefined };
        return join(within(target, () => children(n, s)), target.ends);
      }
      case K.TryStatement: {
        const { tryBlock, catchClause, finallyBlock } = n as TryNode;
        const { state, by } = tried(() => run(tryBlock, s));
        if (finallyBlock === undefined) return join(state, catchClause !== undefined ? run(catchClause, by.thrown) : undefined);
        const caught = catchClause !== undefined ? tried(() => run(catchClause, by.thrown)) : undefined;
        const after = join(state, caught?.state);
        // It also runs on the way out, and then nothing after it does
        run(finallyBlock, join(by.left, caught?.by.left));
        raise(run(finallyBlock, caught !== undefined ? caught.by.thrown : by.thrown));
        return run(finallyBlock, after);
      }
      case K.ReturnStatement: {
        const after = children(n, s);
        for (const by of tries) by.left = join(by.left, after);
        return undefined;
      }
      case K.ThrowStatement:
        raise(children(n, s));
        return undefined;
      case K.BreakStatement: case K.ContinueStatement:
        jump(n as JumpNode, s);
        return undefined;
      case K.AwaitExpression: {
        const after = raise(children(n, s));
        return after && { ...after, tracked: false };
      }
      case K.BinaryExpression: {
        const { left, operatorToken, right } = n as BinaryNode;
        const op = operatorToken.kind;
        const written = isAssignment(K, op) ? accessAt.get(left) : undefined;
        if (written?.write === true) {
          let state = run(written.target, s);
          if (written.read) state = read(state, written);
          return write(shortCircuit.has(op) ? join(state, run(right, state)) : run(right, state), written);
        }
        const after = run(left, s);
        const done = shortCircuit.has(op) ? join(after, run(right, after)) : run(right, after);
        return isAssignment(K, op) && left.kind === K.Identifier ? assign(done, declarationOf(left)) : done;
      }
    }
    if (isStep(K, n)) {
      const stepped = accessAt.get(n.operand);
      if (stepped?.write === true) return write(read(run(stepped.target, s), stepped), stepped);
      if (n.operand.kind === K.Identifier) return assign(s, declarationOf(n.operand));
    }
    const after = children(n, s);
    if (access === undefined) return (n.kind === K.CallExpression && !neverThrows(n)) || n.kind === K.NewExpression || n.kind === K.TaggedTemplateExpression ? raise(after) : after;
    return access.write ? write(after, access) : read(after, access);
  }

  if (fn.body !== undefined) run(fn.body, { reads: new Set(), tracked: true });
  const first = new Map<string, Access>();
  for (const a of [...found].sort((x, y) => x.node.end - y.node.end)) if (!first.has(keyOf(a))) first.set(keyOf(a), a);
  return [...first.values()];
}

// =============================================================================
// P302: whether running something could write a signal
// =============================================================================

/** What the types say about an expression: a signal, something else a write to notifies about (a store), neither, or nothing. */
export type Reactivity = "signal" | "store" | "plain" | "unknown";

/** Methods that change what they are called on: a store, when that is one. */
const MUTATES = new Set(["push", "pop", "shift", "unshift", "splice", "sort", "reverse", "fill", "copyWithin", "set", "add", "delete", "clear", "assign", "defineProperty", "defineProperties", "setPrototypeOf"]);
/** DOM methods that run event handlers before they return. */
const DISPATCHES = new Set(["dispatchEvent", "click", "focus", "blur", "reset", "requestSubmit", "close", "showPopover", "hidePopover", "togglePopover"]);

/** An expression without the parts that only matter to the types. */
function bare(K: TsSyntaxKind, n: TsNode): TsNode {
  let node = n;
  while (node.kind === K.ParenthesizedExpression || node.kind === K.AsExpression || node.kind === K.NonNullExpression || node.kind === K.SatisfiesExpression) node = (node as ExpressionHolder).expression;
  return node;
}

/** The object an access goes through, then the one that comes from, and so on: `a.b` and `a` for `a.b.c`. */
function objectsOf(K: TsSyntaxKind, access: ExpressionHolder): TsNode[] {
  const list: TsNode[] = [];
  for (let n = bare(K, access.expression); ; n = bare(K, n.expression)) {
    list.push(n);
    if (!isAccess(K, n)) return list;
  }
}

/** The method call's object, or undefined for a plain call. */
const receiverOf = (K: TsSyntaxKind, call: CallNode): ExpressionHolder | undefined => {
  const callee = bare(K, call.expression);
  return isAccess(K, callee) ? callee : undefined;
};

/** The expressions {@link mayWriteSignals} needs types for, in code of the file that is checked. */
export function reactivityQuestions(K: TsSyntaxKind, file: TreeFile, scope: TsNode): readonly TsNode[] {
  const asked: TsNode[] = [];
  const visit = (n: TsNode): void => {
    const target = n.kind === K.BinaryExpression && isAssignment(K, (n as BinaryNode).operatorToken.kind) ? (n as BinaryNode).left
      : isStep(K, n) ? n.operand
      : n.kind === K.DeleteExpression ? (n as ExpressionHolder).expression
      : undefined;
    const written = target !== undefined ? bare(K, target) : undefined;
    if (written !== undefined && isAccess(K, written)) asked.push(...objectsOf(K, written));
    if (n.kind === K.CallExpression) {
      const call = n as CallNode;
      const callee = receiverOf(K, call);
      if (file.libOf.has(call)) {
        if (callee !== undefined && MUTATES.has(file.libOf.get(call)!)) asked.push(...objectsOf(K, callee));
      } else if (!file.fia.has(call) && !file.helperOf.has(call)) asked.push(bare(K, call.expression));
    }
    n.forEachChild(visit);
  };
  visit(scope);
  return asked;
}

/**
 * Whether running `scope` could write a signal or a store, as far as the
 * source shows: itself, or in a function it calls. Any write counts, not only
 * one to the signal in question: it runs the effects that read what it wrote,
 * and those may write anything. What the source doesn't show may write.
 *
 * `reactivity` answers {@link reactivityQuestions} for the file `scope` is in.
 */
export function mayWriteSignals(interpreter: Interpreter, file: TreeFile, scope: TsNode, reactivity: (n: TsNode) => Reactivity): boolean {
  const { K } = interpreter;
  const seen = new Set<TsNode>();

  /** What a name stands for, in the file that declares it; undefined for a global. */
  const declared = (f: TreeFile, id: TsNode): { readonly file: TreeFile; readonly node: TsNode | undefined } | undefined => {
    const decl = interpreter.declarationOf(f, id);
    if (decl === undefined) return undefined;
    const ref = f.imports.get(decl);
    if (ref !== undefined) {
      const from = interpreter.files.get(ref.fileName);
      return { file: from ?? f, node: from?.decls.get(ref.key) };
    }
    const imported = decl.kind === K.Identifier || decl.kind === K.ImportSpecifier || decl.kind === K.NamespaceImport || decl.kind === K.ImportClause;
    return { file: f, node: imported ? undefined : decl };
  };
  const rootOf = (n: TsNode): TsNode => {
    let node = bare(K, n);
    while (isAccess(K, node)) node = bare(K, node.expression);
    return node;
  };
  const isGlobal = (f: TreeFile, n: TsNode): boolean => {
    const root = rootOf(n);
    return root.kind === K.Identifier && interpreter.declarationOf(f, root) === undefined;
  };
  const isConst = (f: TreeFile, decl: TsNode): boolean => decl.parent?.kind === K.VariableDeclarationList && /^const\b/.test(decl.parent.getText(f.file));
  /** The type of a declared name, as the interpreter knows it. */
  const typeOf = (f: TreeFile, decl: TsNode): Value | undefined => {
    const name = (decl as VariableNode).name;
    return name !== undefined ? f.types.get(name) : undefined;
  };
  const isFn = (v: Value | undefined): boolean => v !== undefined && alternatives(v).some((a) => a.k === "fn" || (a.k === "?" && a.is === "fn"));
  /** Whether an object was made where it is declared, so it is no store: `const out = []`. */
  const isFresh = (f: TreeFile, n: TsNode): boolean => {
    if (n.kind !== K.Identifier) return false;
    const decl = interpreter.declarationOf(f, n);
    if (decl === undefined || !isConst(f, decl)) return false;
    const init = (decl as VariableNode).initializer;
    if (init === undefined) return false;
    const value = bare(K, init);
    return value.kind === K.ArrayLiteralExpression || value.kind === K.ObjectLiteralExpression || (value.kind === K.NewExpression && isGlobal(f, (value as NewNode).expression));
  };
  /** Whether changing a property of the first of `objects` may notify someone. */
  const changes = (f: TreeFile, objects: readonly TsNode[]): boolean => {
    if (objects.length === 1 && isFresh(f, objects[0]!)) return false;
    return f !== file || objects.some((o) => reactivity(o) !== "plain");
  };
  const runs = (f: TreeFile, fn: TsNode): boolean => {
    if (seen.has(fn)) return false;
    seen.add(fn);
    const { body } = fn as FnNode;
    return body === undefined || walk(f, body, fn);
  };
  /** Whether a function that is passed by name, and may be called at once, may write. */
  const passed = (f: TreeFile, arg: TsNode): boolean => {
    const value = bare(K, arg);
    if (value.kind === K.PropertyAccessExpression || value.kind === K.ElementAccessExpression) return isFn(f.types.get(value));
    if (value.kind !== K.Identifier) return false;
    const to = declared(f, value);
    if (to === undefined) return false;
    if (to.node === undefined) return true;
    if (interpreter.isFunction(to.node)) return runs(to.file, to.node);
    const init = (to.node as VariableNode).initializer;
    if (init !== undefined && isConst(to.file, to.node) && interpreter.isFunction(bare(K, init))) return runs(to.file, bare(K, init));
    return isFn(typeOf(to.file, to.node));
  };
  /** Whether a call without a function to follow is the read of a signal: `count()`. */
  const readsSignal = (f: TreeFile, call: CallNode): boolean => {
    if (call.arguments.length > 0) return false;
    const callee = bare(K, call.expression);
    if (f === file && reactivity(callee) === "signal") return true;
    if (callee.kind !== K.Identifier) return false;
    const to = declared(f, callee);
    return to?.node !== undefined && typeOf(to.file, to.node)?.k === "sig";
  };
  const calls = (f: TreeFile, call: CallNode): boolean => {
    if (call.arguments.some((a) => passed(f, a))) return true;
    if (f.fia.has(call) || f.helperOf.has(call)) return false;
    const lib = f.libOf.get(call);
    if (lib !== undefined) {
      if (DISPATCHES.has(lib)) return true;
      if (!MUTATES.has(lib)) return false;
      const receiver = receiverOf(K, call);
      // Object.assign(target, ...) changes its argument
      if (receiver === undefined || isGlobal(f, receiver)) return true;
      return changes(f, objectsOf(K, receiver));
    }
    if (readsSignal(f, call)) return false;
    const callee = bare(K, call.expression);
    const ref = f.targets.get(call);
    if (ref !== undefined) {
      // A name that can be given another function isn't certain to be this one
      const decl = callee.kind === K.Identifier ? interpreter.declarationOf(f, callee) : undefined;
      if (decl?.kind === K.VariableDeclaration && !isConst(f, decl)) return true;
      const to = interpreter.files.get(ref.fileName);
      let fn = to?.decls.get(ref.key);
      if (fn?.kind === K.VariableDeclaration) fn = (fn as VariableNode).initializer;
      // Nor is a method a subclass may replace
      const inClass = fn?.parent?.kind === K.ClassDeclaration || fn?.parent?.kind === K.ClassExpression;
      return to === undefined || fn === undefined || inClass || !interpreter.isFunction(fn) || runs(to, fn);
    }
    // console.log() where Bun's or Node's types declare it: a global knows no signal it isn't given
    return !isGlobal(f, callee);
  };

  /** `inside`: the function that is followed, whose own variables no one else sees. */
  function walk(f: TreeFile, n: TsNode, inside: TsNode | undefined): boolean {
    const target = n.kind === K.BinaryExpression && isAssignment(K, (n as BinaryNode).operatorToken.kind) ? (n as BinaryNode).left
      : isStep(K, n) ? n.operand
      : n.kind === K.DeleteExpression ? (n as ExpressionHolder).expression
      : undefined;
    if (target !== undefined) {
      const written = bare(K, target);
      if (isAccess(K, written)) {
        if (changes(f, objectsOf(K, written))) return true;
      } else if (inside !== undefined) {
        // A variable of the code around the call may be the one the read goes through
        const decl = written.kind === K.Identifier ? interpreter.declarationOf(f, written) : undefined;
        if (decl === undefined || !interpreter.isWithin(decl, inside)) return true;
      } else if (written.kind !== K.Identifier) return true;
    }
    if (n.kind === K.CallExpression && calls(f, n as CallNode)) return true;
    if (n.kind === K.NewExpression) {
      const { expression, arguments: args } = n as NewNode;
      if (!isGlobal(f, expression) || args?.some((a) => passed(f, a)) === true) return true;
    }
    if (n.kind === K.TaggedTemplateExpression && !isGlobal(f, (n as TsNode & { readonly tag: TsNode }).tag)) return true;
    return n.forEachChild((c) => (walk(f, c, inside) ? true : undefined)) === true;
  }
  return walk(file, scope, undefined);
}
