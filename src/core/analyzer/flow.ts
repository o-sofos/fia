/** Whether running a loop could write any signal at all, for P302. */

import type { TsNode, TsSyntaxKind } from "./analyzer";
import type { CallNode, FnNode, Interpreter, TreeFile, Value } from "./render-tree";
import { alternatives } from "./render-tree";

interface BinaryNode extends TsNode { readonly left: TsNode; readonly operatorToken: TsNode; readonly right: TsNode }
interface UnaryNode extends TsNode { readonly operand: TsNode; readonly operator: number }
interface ExpressionHolder extends TsNode { readonly expression: TsNode }
interface NewNode extends TsNode { readonly expression: TsNode; readonly arguments?: readonly TsNode[] }
interface VariableNode extends TsNode { readonly name?: TsNode; readonly initializer?: TsNode }

const isAssignment = (K: TsSyntaxKind, op: number): boolean => op === K.EqualsToken || (op >= K.FirstCompoundAssignment && op <= K.LastCompoundAssignment);
const isStep = (K: TsSyntaxKind, n: TsNode): n is UnaryNode =>
  (n.kind === K.PrefixUnaryExpression || n.kind === K.PostfixUnaryExpression) && ((n as UnaryNode).operator === K.PlusPlusToken || (n as UnaryNode).operator === K.MinusMinusToken);
const isAccess = (K: TsSyntaxKind, n: TsNode): n is ExpressionHolder => n.kind === K.PropertyAccessExpression || n.kind === K.ElementAccessExpression;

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
