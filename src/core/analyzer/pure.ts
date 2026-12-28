/**
 * W102: a computed that writes a signal or a store. The interpreter notes
 * every write made while a function Fia runs for its value runs
 * ({@link Impure}): in its own body, in the functions it calls, and in the
 * callbacks those call at once. Here each becomes a problem, at the code that
 * makes the computed write.
 */

import type { TsNode, TsSyntaxKind } from "./analyzer";
import { editAt, writerOf, type CheckFix } from "./fixes";
import type { BindingNode, CallNode, Computing, Frame, Impure, Interpreter, TreeFile } from "./render-tree";
import { declKey } from "./render-tree";
import type { PlacedFinding, Spot } from "./tree-rules";

/** The write, then each call that led to it, innermost first, up to the computed. */
function pathOf(write: Impure): readonly Spot[] {
  const path: Spot[] = [{ node: write.node, file: write.file }];
  for (let f = write.frame; f !== undefined && f !== write.in.frame; f = f.parent) path.push({ node: f.call, file: f.file });
  return path;
}

/** The calls that led to the computed, innermost first. */
function framesOf(computing: Computing): readonly Frame[] {
  const frames: Frame[] = [];
  for (let f = computing.frame; f !== undefined; f = f.parent) frames.push(f);
  return frames;
}

/**
 * The code to change. `save` may be right to write what it does: a handler
 * calls it too, so the problem is the computed's call of it. It is the write
 * itself where that is part of the computed, or of a callback written in the
 * call of what makes the computed: `derived(() => { count.value = 1; })`.
 */
function placeOf(write: Impure, interpreter: Interpreter): Spot {
  const { fn } = write.in;
  const around = framesOf(write.in);
  const isPart = ({ node, file }: Spot): boolean =>
    (file === fn.file && interpreter.isWithin(node, fn.node)) || (file === write.in.file && interpreter.isWithin(node, write.in.call)) || around.some((f) => f.file === file && node !== f.call && interpreter.isWithin(node, f.call));
  const path = pathOf(write);
  const at = path.find(isPart) ?? path[0]!;
  // const derived = (get) => $(() => get()): what calls derived() passed the function that writes
  let place = at;
  let callee: TsNode | undefined = at.node === write.node ? undefined : (at.node as CallNode).expression;
  for (const f of around) {
    if (callee === undefined || place.file !== f.fnFile || !interpreter.isWithin(place.node, f.fn) || !f.direct || !interpreter.isParameter(f.fnFile, callee)) continue;
    const decl = interpreter.declarationOf(f.fnFile, callee);
    const i = f.fn.parameters.indexOf(decl as BindingNode);
    place = { node: f.call, file: f.file };
    callee = i === -1 ? undefined : f.call.arguments[i];
  }
  return place;
}

const keyOf = ({ node, file }: Spot): string => `${file.file.fileName}:${declKey(file.file, node)}`;

/** Something found by running what a file has, reported where `placeOf` says. */
function byPlace<T extends Spot>(found: readonly T[], placeOf: (one: T) => Spot): ReadonlyMap<string, { readonly place: Spot; readonly of: readonly T[] }> {
  const places = new Map<string, { readonly place: Spot; readonly of: T[] }>();
  for (const one of found) {
    const place = placeOf(one);
    const known = places.get(keyOf(place));
    if (known === undefined) places.set(keyOf(place), { place, of: [one] });
    else if (!known.of.some((o) => o.node === one.node)) known.of.push(one);
  }
  return places;
}

/**
 * What to report in `file`, and where. `foundIn` gives what running a file
 * finds: a problem in another file is that file's to report, unless only this
 * one shows it (it passes the store that is written), by one of the calls
 * around it.
 */
export function inFile<T extends Spot>(file: TreeFile, foundIn: (file: TreeFile) => readonly T[], placeOf: (one: T) => Spot, around: (one: T) => readonly Frame[]): readonly { readonly node: TsNode; readonly of: readonly T[] }[] {
  const found = new Map<string, { readonly node: TsNode; readonly of: T[] }>();
  for (const { place, of } of byPlace(foundIn(file), placeOf).values()) {
    let { node } = place;
    if (place.file !== file) {
      if (byPlace(foundIn(place.file), placeOf).has(keyOf(place))) continue;
      const here = around(of[0]!).find((f) => f.file === file);
      if (here === undefined) continue;
      node = here.call;
    }
    const key = declKey(file.file, node);
    const known = found.get(key);
    if (known === undefined) found.set(key, { node, of: [...of] });
    else known.of.push(...of.filter((o) => !known.of.some((k) => k.node === o.node)));
  }
  return [...found.values()];
}

/** The problems of `file`; see {@link inFile}. */
export function impurities(file: TreeFile, writesOf: (file: TreeFile) => readonly Impure[], interpreter: Interpreter): PlacedFinding[] {
  return inFile(file, writesOf, (w) => placeOf(w, interpreter), (w) => framesOf(w.in)).map(({ node, of }) => problemAt(node, of, file, interpreter));
}

/** `sort()` and `reverse()` change the list they are called on; these give a new one. */
const COPYING: Readonly<Record<string, string>> = { sort: "toSorted", reverse: "toReversed" };

function problemAt(node: TsNode, writes: readonly Impure[], file: TreeFile, interpreter: Interpreter): PlacedFinding {
  const { K } = interpreter;
  const first = writes[0]!;
  const computing = first.in;
  const nameOf = (w: Impure): string => w.what.getText(w.file.file);
  const written = [...new Set(writes.map(nameOf))].join(" and ");
  const giver = computing.file.fia.get(computing.call) === "signal" ? undefined : `${computing.call.expression.getText(computing.file.file)}()`;
  const isWrite = writes.some((w) => w.node === node);
  const called = isWrite ? "" : `${(node as CallNode).expression.getText(file.file)}()`;
  const what = giver === undefined ? "computed" : `function given to ${giver}`;
  const says = isWrite ? `This ${what} writes ${written}`
    : pathOf(first).some((s) => s.node === node) ? `This ${what} calls ${called}, which writes ${written}`
    : `${called} runs a ${giver === undefined ? "computed" : giver} that writes ${written}`;
  const pure = giver === undefined ? "Computeds must be pure" : "It must be pure, like a computed";

  // store.rows.sort(...), where its result is what is wanted
  const method = isWrite && node === first.node && node.kind === K.CallExpression ? (node as CallNode).expression as TsNode & { readonly name?: TsNode } : undefined;
  const copying = method?.name !== undefined && node.parent?.kind !== K.ExpressionStatement ? COPYING[method.name.getText(file.file)] : undefined;
  const instead = copying !== undefined ? `use ${copying}(), which gives a new list and leaves ${written} as it is` : `derive ${written} with its own $(() => ...), or write it from an effect or an event handler`;
  return {
    code: "W102", node,
    message: `${says}. ${pure}: ${instead}.`,
    related: [
      ...(isWrite ? [] : writes.map((w) => ({ spot: { node: w.node, file: w.file }, says: `${nameOf(w)} is written here` }))),
      // $(compute): the write is in a function that is written somewhere else
      ...(computing.file === file && interpreter.isWithin(node, computing.call) ? [] : [{ spot: { node: computing.call, file: computing.file }, says: giver === undefined ? "this computed runs it" : `${giver} runs it` }]),
    ],
    fixes: copying !== undefined ? [{ title: `Use ${copying}()`, applicability: "safe", edits: [editAt(file.file, method!.name!.getStart(file.file), method!.name!.end, copying)] }] : removal(node, isWrite, file, K),
  };
}

/** The write goes, or the call that leads to it, when it is a statement of its own. */
function removal(node: TsNode, isWrite: boolean, file: TreeFile, K: TsSyntaxKind): readonly CheckFix[] {
  const edits = writerOf(file, K).without(node.kind === K.CallExpression ? node : node.parent ?? node);
  return edits === undefined ? [] : [{ title: isWrite ? "Take the write out" : "Take the call out", applicability: "needs-input", edits }];
}
