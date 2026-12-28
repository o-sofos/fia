/**
 * W104: a signal, a computed or a store property read once while rendering,
 * where the page shows what was made from it. The interpreter keeps, with each
 * value, what it was read from ({@link Read}), so a read is found through
 * variables, helper functions, destructuring and conditions; here each place
 * such a value ends up in ({@link Use}) becomes a finding.
 */

import type { TsNode, TsSyntaxKind } from "./analyzer";
import { editAt, writerOf, type CheckFix } from "./fixes";
import type { BindingNode, CallNode, Frame, PatternNode, RenderElement, RenderNode, TreeFile, Use } from "./render-tree";
import { declKey } from "./render-tree";
import type { Finding, Spot } from "./tree-rules";

const textOf = (n: TsNode, file: TreeFile): string => n.getText(file.file);
const isWithin = (n: TsNode, around: TsNode): boolean => {
  for (let p: TsNode | undefined = n; p !== undefined; p = p.parent) if (p === around) return true;
  return false;
};

/** The first element that `nodes` render. */
function firstIn(nodes: readonly RenderNode[]): RenderElement | undefined {
  for (const n of nodes) {
    const found = n.kind === "element" ? n : n.kind === "alt" ? n.branches.map(firstIn).find((el) => el !== undefined) : n.kind === "opaque" ? undefined : firstIn(n.body);
    if (found !== undefined) return found;
  }
  return undefined;
}

/** The read, then each call that led to it, innermost first: the first one in a function is what to change there. */
function placesOf(use: Use): readonly Spot[] {
  return [...readAt(use), use];
}

function readAt(use: Use): readonly Spot[] {
  const places: Spot[] = [use.read];
  for (let f: Frame | undefined = use.read.frame; f !== undefined && f !== use.frame; f = f.parent) places.push({ node: f.call, file: f.file });
  return places;
}

/** Every place in a tree that shows, or depends on, something read once. */
export function stale(nodes: readonly RenderNode[], K: TsSyntaxKind, found: Finding[]): void {
  const add = (el: RenderElement, uses: readonly Use[]): void => {
    const seen = new Set<TsNode>();
    for (const use of uses) {
      const { read } = use;
      if (seen.has(read.node)) continue;
      seen.add(read.node);
      const spots = placesOf(use);
      found.push({
        code: "W104", at: el, with: undefined, fromCaller: true, spots,
        part: `${use.as === "argument" ? "" : "on "}${read.file.file.fileName}:${declKey(read.file.file, read.node)}`,
        related: [
          { spot: { node: read.node, file: read.file }, says: `${nameOf(use, K)} is read here` },
          ...(read.file === use.file && isWithin(read.node, use.node) ? [] : [{ spot: { node: use.node, file: use.file }, says: use.as === "argument" ? "what is made from it is shown here" : "what is made from it decides here" }]),
        ],
        message: (name) => says(use, name(el), K),
        fix: (file, spot) => (use.file === file && isGiven(use, K) ? passed(use, spot, file, K) : []),
      });
    }
  };
  const go = (list: readonly RenderNode[]): void => {
    for (const n of list) {
      if (n.kind === "element") {
        add(n, n.uses);
        go(n.children);
      } else if (n.kind !== "opaque") {
        const bodies = n.kind === "alt" ? n.branches : [n.body];
        const on = n.kind === "detached" ? undefined : n.on;
        const first = on !== undefined && on.length > 0 ? bodies.map(firstIn).find((el) => el !== undefined) : undefined;
        if (first !== undefined && on !== undefined) add(first, on);
        bodies.forEach(go);
      }
    }
  };
  go(nodes);
}

/** Whether it ends up in an argument of a Fia function, which takes a signal or a function there. */
const isGiven = (use: Use, K: TsSyntaxKind): boolean => use.as === "argument" || (use.node.parent?.kind === K.CallExpression && use.file.fia.has(use.node.parent as CallNode));

/** What is read, as it can be written in a computed: `count.value`, and `store.name` for `const { name } = store`. */
function nameOf(use: Use, K: TsSyntaxKind): string {
  const { node, file } = use.read;
  let path = "";
  let n: TsNode | undefined = node;
  for (; n?.kind === K.BindingElement; n = n.parent?.parent) {
    const { name, propertyName, dotDotDotToken } = n as BindingNode;
    if (n.parent?.kind === K.ArrayBindingPattern) path = `[${(n.parent as PatternNode).elements.indexOf(n as BindingNode)}]${path}`;
    else if (dotDotDotToken === undefined) path = `.${textOf(propertyName ?? name!, file)}${path}`;
  }
  const from = n !== node && n?.kind === K.VariableDeclaration ? (n as BindingNode).initializer : undefined;
  return from !== undefined ? `${textOf(from, file)}${path}` : textOf(node, file);
}

function says(use: Use, element: string, K: TsSyntaxKind): string {
  const { read } = use;
  const what = nameOf(use, K);
  const once = `${what} is read once while rendering, so`;
  if (use.as === "condition") return `${once} whether ${element} is there is decided once and never updates. Decide it with Show(() => ..., ...) or Match(), which read ${what} again when it changes.`;
  if (use.as === "list") return `${once} the list that renders ${element} never updates. Render it with Each(() => ..., ...), which reads ${what} again when it changes.`;
  const whole = use.node.kind === K.PropertyAssignment ? (use.node as TsNode & { readonly initializer: TsNode }).initializer : use.node;
  const signal = read.of === "signal" && whole === read.node ? textOf(read.node, read.file).replace(/(?:\.value|\(\))$/, "") : undefined;
  return `${once} ${element} shows its first value and never updates. ${signal !== undefined ? `Pass the signal itself (${signal}), or derive` : "Derive"} the value: $(() => ...${what}...).`;
}

/** `p(count.value)` becomes `p(count)`, and `p(count.value + 1)` becomes `p($(() => count.value + 1))`. `spot`: the read, or the call in the argument that reads it. */
function passed(use: Use, spot: TsNode, file: TreeFile, K: TsSyntaxKind): readonly CheckFix[] {
  // The value of the prop that has it, or the argument
  let whole = use.node;
  while (whole.kind === K.PropertyAssignment || whole.kind === K.ObjectLiteralExpression) {
    const inner: TsNode | undefined = whole.kind === K.PropertyAssignment ? (whole as TsNode & { readonly initializer: TsNode }).initializer : whole.forEachChild((p) => (isWithin(spot, p) ? p : undefined));
    if (inner === undefined) return [];
    whole = inner;
  }
  // Read before it: what is in between has to move too
  if (!isWithin(spot, whole) || !readAt(use).some((r) => r.node === spot)) return [];
  const start = whole.getStart(file.file);
  const { read } = use;
  if (whole === read.node && read.of === "signal") {
    const signal = textOf(whole, file).replace(/(?:\.value|\(\))$/, "");
    return [{ title: `Pass the signal itself: ${signal}`, applicability: "safe", edits: [editAt(file.file, start, whole.end, signal)] }];
  }
  const computed = writerOf(file, K).use("$");
  return computed !== undefined ? [{ title: "Derive it with $(() => ...), so it updates", applicability: "safe", edits: [...computed.edits, editAt(file.file, start, whole.end, `${computed.name}(() => ${textOf(whole, file)})`)] }] : [];
}
