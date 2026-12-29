/**
 * Mistakes to plant in a working app, one at a time, to measure what is
 * caught before the app runs (see measure.ts).
 *
 * Each kind is a mechanical change made at every place in the source where it
 * applies. The kinds are slips people and agents make in any UI code, chosen
 * without looking at what `fia-analyzer` reports: several, such as a wrong
 * comparison, are ones no compile-time check can know about. A kind stays in
 * the list whatever its result is, or the numbers would mean nothing.
 */

import { SyntaxKind, type Expression, type Node, type SourceFile } from "typescript/unstable/ast";
import {
  isArrayLiteralExpression, isArrowFunction, isBinaryExpression, isCallExpression, isExpressionStatement, isIdentifier, isIfStatement,
  isImportDeclaration, isInterfaceDeclaration, isNumericLiteral, isObjectLiteralExpression, isPrefixUnaryExpression,
  isPropertyAccessExpression, isPropertyAssignment, isReturnStatement, isShorthandPropertyAssignment, isSpreadElement, isStringLiteral,
  isTypeAliasDeclaration, isVariableDeclaration,
} from "typescript/unstable/ast/is";

/** Every kind of mistake, in the order the results show them, with what it does to the code. */
export const KINDS = {
  "line-left-out": "A line is left out",
  "prop-left-out": "A prop or option is left out",
  "argument-left-out": "The last argument is left out",
  "typo": "A string has a typo",
  "wrong-element": "A `div` stands where another element belongs",
  "read-once": "A value is read once instead of bound: `x` for `$(() => x)`",
  "value-for-signal": "A signal's value is passed instead of the signal: `x.value` for `x`",
  "read-untracked": "A signal is read without tracking: `peek()` for `value`",
  "left-immutable": "State that changes isn't declared mutable",
  "changed-in-place": "A changed copy isn't assigned: `x.filter(…)` for `x = x.filter(…)`",
  "called-early": "A function is called where it should be passed: `f()` for `() => f()`",
  "too-late": "An element or effect is created in a timer",
  "assigned": "`=` stands where `===` belongs",
  "wrong-logic": "A comparison, condition, number or boolean is wrong",
} as const;

export type Kind = keyof typeof KINDS;

/** One mistake planted in a source file. */
export interface Mistake {
  readonly kind: Kind;
  /** 1-based line of the change. */
  readonly line: number;
  /** The code before and after, on one line and shortened. */
  readonly was: string;
  readonly now: string;
  /** The whole file with the mistake in it. */
  readonly source: string;
}

/** Operators that are easily mistaken for each other. */
const SWAPS: Readonly<Record<string, string>> = {
  "===": "!==", "!==": "===", "<=": "<", ">=": ">", "<": "<=", ">": ">=", "&&": "||", "||": "&&", "+": "-", "-": "+",
};

const short = (code: string): string => {
  const line = code.replace(/\s+/g, " ").trim();
  return line.length > 80 ? `${line.slice(0, 77)}...` : line;
};

/** The string with two neighbouring letters swapped, in the middle; the last one doubled when all are equal. */
function misspelt(text: string): string {
  const middle = Math.floor(text.length / 2);
  for (const i of [...text].map((_, i) => (middle + i) % text.length)) {
    const [a, b] = [text[i], text[i + 1]];
    if (a !== undefined && b !== undefined && a !== b) return text.slice(0, i) + b + a + text.slice(i + 2);
  }
  return text + text.slice(-1);
}

/** Every mistake of every kind that fits `file`, in the order of KINDS, without two that give the same code. */
export function plant(file: SourceFile, isElement: (name: string) => boolean): Mistake[] {
  const text = file.text;
  const found: Mistake[] = [];
  const add = (kind: Kind, node: Node, now: string, source?: string): void => {
    const start = node.getStart(file);
    found.push({
      kind,
      line: file.getLineAndCharacterOfPosition(start).line + 1,
      was: short(text.slice(start, node.end)),
      now: short(now),
      source: source ?? text.slice(0, start) + now + text.slice(node.end),
    });
  };
  const code = (node: Node): string => text.slice(node.getStart(file), node.end);

  /** Names declared as `const x = $(…)`: signals and computeds, but not stores, which have no `value`. */
  const signals = new Set<string>();
  const isDollar = (node: Node | undefined): boolean => node !== undefined && isCallExpression(node) && isIdentifier(node.expression) && node.expression.text === "$";
  const collect = (node: Node): void => {
    if (isVariableDeclaration(node) && isIdentifier(node.name) && node.initializer !== undefined && isCallExpression(node.initializer)
      && isDollar(node.initializer) && !(node.initializer.arguments[0] !== undefined && isObjectLiteralExpression(node.initializer.arguments[0]))) signals.add(node.name.text);
    node.forEachChild(collect);
  };
  collect(file);

  /** `node`, removed with the comma after it, or before it when it is the last one. */
  const without = (node: Node): string => {
    const after = /^\s*,/.exec(text.slice(node.end));
    if (after) return text.slice(0, node.getStart(file)) + text.slice(node.end + after[0].length);
    return text.slice(0, node.getStart(file)).replace(/,\s*$/, "") + text.slice(node.end);
  };
  /** An arrow function with no parameters whose body is one expression: `() => x` gives `x`. */
  const thunk = (node: Node | undefined): Expression | undefined =>
    node !== undefined && isArrowFunction(node) && node.parameters.length === 0 && node.body.kind !== SyntaxKind.Block ? (node.body as Expression) : undefined;
  /** Where a value is handed to a call: as an argument, or as a prop of an object that is one. */
  const handedOver = (node: Node): boolean => {
    const { parent } = node;
    if (isCallExpression(parent)) return parent.arguments.some((a) => a === node) && !isDollar(parent);
    return isPropertyAssignment(parent) && parent.initializer === node && isObjectLiteralExpression(parent.parent) && isCallExpression(parent.parent.parent) && !isDollar(parent.parent.parent);
  };

  const visit = (node: Node): void => {
    // Types and imports are the compiler's own ground: a mistake there can't reach the page
    if (isImportDeclaration(node) || isInterfaceDeclaration(node) || isTypeAliasDeclaration(node)) return;

    if ((isExpressionStatement(node) || isIfStatement(node)) && node.parent !== file) add("line-left-out", node, "");

    if (isCallExpression(node)) {
      const args = node.arguments;
      const last = args[args.length - 1];
      if (args.length > 1 && last !== undefined && !isDollar(node)) add("argument-left-out", last, "", without(last));
      for (const arg of args) {
        if (!isObjectLiteralExpression(arg)) continue;
        for (const prop of arg.properties) add("prop-left-out", prop, "", without(prop));
      }
      const callee = node.expression;
      if (isIdentifier(callee) && isElement(callee.text) && callee.text !== "div") {
        const start = callee.getStart(file);
        const changed = `${text.slice(0, start)}div${text.slice(callee.end)}`;
        // The import, when the file doesn't have it yet
        add("wrong-element", callee, "div", /import \{[^}]*\bdiv\b[^}]*\} from "@fia\/core"/.test(text) ? changed : changed.replace(/import \{/, "import { div,"));
      }
      if (isDollar(node)) {
        const body = thunk(args[0]);
        if (body !== undefined && handedOver(node)) add("read-once", node, code(body));
        if (args[0] !== undefined && isObjectLiteralExpression(args[0])) {
          for (const key of args.slice(1)) add("left-immutable", key, "", without(key));
        }
      }
      if (isIdentifier(callee) && callee.text === "Mut" && args[0] !== undefined) add("left-immutable", node, code(args[0]));
    }

    if (isStringLiteral(node) && node.text.trim() !== "" && node.parent.kind !== SyntaxKind.LiteralType) add("typo", node, JSON.stringify(misspelt(node.text)));

    if (isIdentifier(node) && signals.has(node.text) && handedOver(node)) add("value-for-signal", node, `${node.text}.value`);
    if (isShorthandPropertyAssignment(node) && isIdentifier(node.name) && signals.has(node.name.text)) add("value-for-signal", node, `${node.name.text}: ${node.name.text}.value`);

    if (isPropertyAccessExpression(node) && node.name.text === "value" && isIdentifier(node.expression) && signals.has(node.expression.text)
      && !(isBinaryExpression(node.parent) && node.parent.left === node && node.parent.operatorToken.kind === SyntaxKind.EqualsToken)) {
      add("read-untracked", node, `${node.expression.text}.peek()`);
    }

    if (isBinaryExpression(node)) {
      const { left, right, operatorToken } = node;
      const operator = code(operatorToken);
      if (operator === "=") {
        const target = code(left);
        if (isCallExpression(right) && code(right).startsWith(`${target}.`)) add("changed-in-place", node, code(right));
        const [first, second] = isArrayLiteralExpression(right) ? right.elements : [];
        if (first !== undefined && second !== undefined && isSpreadElement(first) && code(first.expression) === target) add("changed-in-place", node, `${target}.push(${code(second)})`);
      }
      const swapped = SWAPS[operator];
      if (swapped !== undefined) add("wrong-logic", operatorToken, swapped);
      if (operator === "===") add("assigned", node, `${code(left)} = ${code(right)}`);
    }
    if (isPrefixUnaryExpression(node) && node.operator === SyntaxKind.ExclamationToken) add("wrong-logic", node, code(node.operand));
    if (isNumericLiteral(node)) add("wrong-logic", node, String(Number(node.text) + 1));
    if (node.kind === SyntaxKind.TrueKeyword) add("wrong-logic", node, "false");
    if (node.kind === SyntaxKind.FalseKeyword) add("wrong-logic", node, "true");

    const called = thunk(node);
    if (called !== undefined && handedOver(node)) add("called-early", node, code(called));

    if (isExpressionStatement(node) && node.parent !== file && isCallExpression(node.expression) && isIdentifier(node.expression.expression)) {
      const name = node.expression.expression.text;
      if (isElement(name) || name === "$e") add("too-late", node, `setTimeout(() => { ${code(node)} }, 0);`);
    }

    // `return` before an element is the component's result: only what is inside it can go wrong
    if (isReturnStatement(node) && node.expression !== undefined) visit(node.expression);
    else node.forEachChild(visit);
  };
  visit(file);

  const order = Object.keys(KINDS);
  const seen = new Set([text]);
  return found
    .toSorted((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))
    .filter(({ source }) => !seen.has(source) && seen.add(source));
}
