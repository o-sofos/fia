/**
 * Which getters of a project do something when they are read. `box.open` looks
 * like a plain read, but a getter may write a signal, and effects then run
 * before the next line. One that only reads (`get full() { return this.first +
 * this.last; }`) changes nothing.
 *
 * Getters are told apart by name only: what a value was typed as doesn't say
 * whether the object has a getter there.
 */

import type { TsNode, TsSyntaxKind } from "./analyzer";
import { MUTATORS, PLAIN_CLASSES, STARTS_EVENTS, type CallNode, type TreeFile } from "./render-tree";

/** The getters that do something. */
export interface ActingGetters {
  readonly names: ReadonlySet<string>;
  /** Those of object literals, which copying the object runs too: `{ ...box }`. */
  readonly copied: ReadonlySet<string>;
  /** Those `Object.defineProperty()` makes, on any object. */
  readonly defined: ReadonlySet<string>;
  /** Whether one has a name that is worked out at run time, or stands for every name: a `Proxy`. */
  readonly unnamed: boolean;
}

interface Getter { readonly name: string | undefined; readonly copied: boolean; readonly defined: boolean; acts: boolean; /** The properties it reads. */ readonly reads: ReadonlySet<string> }
interface Named extends TsNode { readonly name?: TsNode; readonly propertyName?: TsNode; readonly body?: TsNode }
interface Access extends TsNode { readonly argumentExpression: TsNode }
interface Assignment extends TsNode { readonly operatorToken: TsNode }
interface Unary extends TsNode { readonly operator: number }
interface Text extends TsNode { readonly text: string }

/** Methods of the JavaScript library that call a function they are given, or that belongs to what they are given. */
const CALLS_BACK = /^(?:apply|assign|bind|call|every|filter|find\w*|flatMap|forEach|from|fromAsync|groupBy|map|reduce\w*|replace|replaceAll|some|stringify|toSorted)$/;

/** The getters each file declares: a file stays as it is. */
const known = new WeakMap<TreeFile, readonly Getter[]>();

function gettersIn(file: TreeFile, K: TsSyntaxKind): readonly Getter[] {
  const before = known.get(file);
  if (before !== undefined) return before;
  const found: Getter[] = [];
  const textOf = (n: TsNode | undefined): string | undefined => (n?.kind === K.StringLiteral || n?.kind === K.NoSubstitutionTemplateLiteral || n?.kind === K.NumericLiteral ? (n as Text).text : undefined);
  const nameOf = (n: TsNode | undefined): string | undefined => textOf(n) ?? (n === undefined || n.kind === K.ComputedPropertyName ? undefined : n.getText(file.file));
  const isFunction = (n: TsNode): boolean => n.kind === K.ArrowFunction || n.kind === K.FunctionExpression;
  /** Whether a call runs nothing but what is written in it. */
  const isPlain = (call: CallNode): boolean => {
    if (file.helperOf.get(call) === "peek") return true;
    const name = file.libOf.get(call);
    if (name === undefined || STARTS_EVENTS.has(name) || MUTATORS.has(name) || call.expression.getText(file.file).startsWith("Reflect.")) return false;
    return !CALLS_BACK.test(name) || (call.arguments.length > 0 && call.arguments.every((a) => isFunction(a) || a.kind === K.StringLiteral || a.kind === K.NumericLiteral));
  };
  const read = (body: TsNode): { acts: boolean; reads: Set<string> } => {
    const reads = new Set<string>();
    let acts = false;
    const visit = (n: TsNode): void => {
      switch (n.kind) {
        case K.CallExpression: acts ||= !isPlain(n as CallNode); break;
        case K.NewExpression: acts ||= !PLAIN_CLASSES.has((n as CallNode).expression.getText(file.file)); break;
        case K.BinaryExpression: {
          const { kind } = (n as Assignment).operatorToken;
          acts ||= kind === K.EqualsToken || (kind >= K.FirstCompoundAssignment && kind <= K.LastCompoundAssignment);
          break;
        }
        case K.PrefixUnaryExpression:
        case K.PostfixUnaryExpression: acts ||= (n as Unary).operator === K.PlusPlusToken || (n as Unary).operator === K.MinusMinusToken; break;
        case K.DeleteExpression:
        case K.TaggedTemplateExpression:
        case K.SpreadAssignment: acts = true; break;
        case K.PropertyAccessExpression: reads.add((n as Named).name!.getText(file.file)); break;
        case K.ElementAccessExpression: {
          const key = textOf((n as Access).argumentExpression);
          if (key === undefined) acts = true;
          else reads.add(key);
          break;
        }
        case K.BindingElement: if (n.parent?.kind === K.ObjectBindingPattern) {
          const key = nameOf((n as Named).propertyName ?? (n as Named).name);
          if (key === undefined || n.getText(file.file).startsWith("...")) acts = true;
          else reads.add(key);
        }
      }
      if (!acts) n.forEachChild(visit);
    };
    visit(body);
    return { acts, reads };
  };
  const visit = (n: TsNode): void => {
    if (n.kind === K.GetAccessor) {
      const { name, body } = n as Named;
      // (one without a body is only declared: its code is elsewhere)
      found.push({ name: nameOf(name), copied: n.parent?.kind === K.ObjectLiteralExpression, defined: false, ...(body === undefined ? { acts: true, reads: new Set<string>() } : read(body)) });
    }
    const defines = n.kind === K.CallExpression ? /\bdefinePropert(?:y|ies)$/.exec((n as CallNode).expression.getText(file.file))?.[0] : undefined;
    if (defines !== undefined && /\bget\b/.test(n.getText(file.file))) {
      const [, name] = (n as CallNode).arguments;
      found.push({ name: defines === "defineProperty" ? textOf(name) : undefined, copied: false, defined: true, acts: true, reads: new Set() });
    }
    if (n.kind === K.NewExpression && (n as CallNode).expression.getText(file.file) === "Proxy") found.push({ name: undefined, copied: false, defined: true, acts: true, reads: new Set() });
    n.forEachChild(visit);
  };
  // Most files have none
  if (/\bget\s*[\w$"'#[\\]|\bdefinePropert|\bProxy\b/.test(file.source)) file.file.forEachChild(visit);
  known.set(file, found);
  return found;
}

/** The getters in these files that do something, themselves or through another they read. */
export function actingGetters(files: Iterable<TreeFile>, K: TsSyntaxKind): ActingGetters {
  const all = [...files].flatMap((file) => gettersIn(file, K)).map((g) => ({ ...g }));
  const names = new Set<string>();
  let unnamed = false;
  for (let size = -1; size !== names.size + Number(unnamed);) {
    size = names.size + Number(unnamed);
    for (const g of all) {
      g.acts ||= [...g.reads].some((name) => names.has(name));
      if (!g.acts) continue;
      if (g.name === undefined) unnamed = true;
      else names.add(g.name);
    }
  }
  const those = (which: "copied" | "defined"): Set<string> => new Set(all.flatMap((g) => (g.acts && g[which] && g.name !== undefined ? [g.name] : [])));
  return { names, copied: those("copied"), defined: those("defined"), unnamed };
}
