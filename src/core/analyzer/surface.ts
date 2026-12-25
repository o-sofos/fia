/**
 * What other files can see of a file: its text, without the function bodies
 * that can't change anyone's types. A change inside such a body leaves every
 * other file's facts as they were, but for where things are.
 */

import type { TsNode, TsSourceFile, TsSyntaxKind } from "./analyzer";
import { declKey } from "./render-tree";

/** A file as others see it. */
export interface Surface {
  readonly text: string;
  /** The declarations others can refer to, in order, as {@link declKey}s. */
  readonly keys: readonly string[];
}

interface Fn extends TsNode { readonly body?: TsNode; readonly type?: TsNode }

/** Read a file's surface. */
export function surfaceOf(file: TsSourceFile, K: TsSyntaxKind): Surface {
  const keys: string[] = [];
  const parts: string[] = [];
  let from = 0;
  const declares = new Set([K.FunctionDeclaration, K.ArrowFunction, K.FunctionExpression, K.VariableDeclaration, K.ExportAssignment, K.MethodDeclaration]);
  const functions = new Set([K.FunctionDeclaration, K.ArrowFunction, K.FunctionExpression, K.MethodDeclaration]);
  const nested = new Set([...functions, K.Constructor, K.GetAccessor, K.SetAccessor, K.ClassDeclaration, K.ClassExpression]);
  const loops = new Set([K.ForStatement, K.ForInStatement, K.ForOfStatement, K.WhileStatement, K.DoStatement]);

  /**
   * What a body says about the function's type; undefined when it takes the
   * body to know. Without a `return` it is `void`, or `never` for an
   * expression that ends in a call that never returns: so those calls count.
   */
  const says = (fn: Fn, body: TsNode): string | undefined => {
    if (fn.type !== undefined) return "";
    let open = true;
    const calls: string[] = [];
    const visit = (n: TsNode): void => {
      if (!open || nested.has(n.kind)) return;
      if (n.kind === K.ReturnStatement) {
        let value = false;
        n.forEachChild(() => { value = true; });
        if (value) open = false;
      } else if (n.kind === K.ThrowStatement || loops.has(n.kind)) {
        if (fn.kind !== K.FunctionDeclaration) open = false;
      } else if (n.kind === K.ExpressionStatement) {
        const { expression } = n as TsNode & { readonly expression: TsNode };
        if (expression.kind === K.CallExpression) calls.push((expression as TsNode & { readonly expression: TsNode }).expression.getText(file));
      }
      n.forEachChild(visit);
    };
    body.forEachChild(visit);
    if (/\byield\b/.test(body.getText(file))) return undefined;
    return !open ? undefined : fn.kind === K.FunctionDeclaration ? "" : calls.join();
  };

  const visit = (n: TsNode): void => {
    if (declares.has(n.kind)) keys.push(declKey(file, n));
    const { body } = n as Fn;
    const said = functions.has(n.kind) && body?.kind === K.Block ? says(n as Fn, body) : undefined;
    if (body === undefined || said === undefined) {
      n.forEachChild(visit);
      return;
    }
    n.forEachChild((child) => { if (child !== body) visit(child); });
    parts.push(file.text.slice(from, body.getStart(file)), `{${said}}`);
    from = body.end;
  };
  file.forEachChild(visit);
  parts.push(file.text.slice(from));
  return { text: parts.join(""), keys };
}

/** Where each declaration went, when two versions of a file look the same from outside. */
export function movedKeys(before: Surface, after: Surface): ReadonlyMap<string, string> | undefined {
  if (before.text !== after.text || before.keys.length !== after.keys.length) return undefined;
  return new Map(before.keys.map((key, i) => [key, after.keys[i]!]));
}
