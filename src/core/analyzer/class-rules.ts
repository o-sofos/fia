/**
 * W123: looking for a class in the text of `className`. `"domain".includes("main")`
 * is true, so `el.className.includes("main")` finds more than the class; and
 * text that is in none of the classes an element is given finds nothing.
 *
 * Reported only when every element the call was seen to ask about has classes
 * the source fixes, and no code changes them.
 */

import type { TsNode } from "./analyzer";
import { editAt, type CheckFix } from "./fixes";
import { ANY_TEXT, CLASS_TESTS, alternatives, type Interpreter, type RenderElement, type TreeFile, type Value } from "./render-tree";
import type { Lookups } from "./query-rules";
import { LOOSE, current, meet } from "./selectors";
import type { PlacedFinding, TreeRules } from "./tree-rules";

interface AccessNode extends TsNode { readonly expression: TsNode; readonly name: TsNode; readonly questionDotToken?: TsNode }

/** The class names a `class` may give, as forms (`item-${i}`), or undefined when the source leaves one open. */
function namesIn(value: Value): readonly string[] | undefined {
  const names: string[] = [];
  for (const a of alternatives(current(value))) {
    if (a.k === "str" && a.form !== undefined) {
      const words = a.form.split(/\s+/).filter((n) => n !== "");
      if (words.some((w) => LOOSE.test(w))) return undefined;
      names.push(...words);
    } else if (a.k === "lit") { if (typeof a.v === "string") names.push(...a.v.split(/\s+/).filter((n) => n !== "")); }
    else if (a.k === "obj" && !a.open) names.push(...[...a.props.keys()].flatMap((k) => k.split(/\s+/)));
    else if (a.k === "arr") {
      const inner = namesIn(a.item);
      if (inner === undefined) return undefined;
      names.push(...inner);
    } else if (a.k !== "bool") return undefined; // `shown && "wide"`: a boolean gives no class
  }
  return names;
}

const listed = (names: readonly string[]): string => names.map((n) => `"${n.replace(/[\uE000\uE001]/g, "…")}"`).join(", ");

/** Find the tests of one file. */
export function classTests(file: TreeFile, interpreter: Interpreter, rules: TreeRules, lookups: Lookups): PlacedFinding[] {
  const found: PlacedFinding[] = [];
  const { K } = interpreter;
  const text = (n: TsNode): string => n.getText(file.file);
  const calls = [...file.libOf].filter(([call, name]) => CLASS_TESTS.has(name) && /\.className\??\.\w+$/.test(text(call.expression)));
  if (calls.length === 0) return found;
  rules.trees(file);
  for (const [call, method] of calls) {
    const [arg] = call.arguments;
    if (arg === undefined || call.arguments.length !== 1) continue;
    const plain = arg.kind === K.StringLiteral || arg.kind === K.NoSubstitutionTemplateLiteral ? text(arg).slice(1, -1)
      : arg.kind === K.RegularExpressionLiteral ? /^\/([\w-]+)\/$/.exec(text(arg))?.[1] : undefined;
    if (plain === undefined || !/^[\w-]+$/.test(plain)) continue;
    const on = interpreter.classTests.get(call);
    const elements = on === undefined ? [] : alternatives(on);
    if (elements.length === 0 || !elements.every((e) => e.k === "el")) continue;
    const names = new Set<string>();
    let open = false;
    for (const { el } of elements as readonly { readonly el: RenderElement }[]) {
      const own = el.attrs.get("class");
      const known = own === undefined ? [] : namesIn(own.value);
      if (el.open || el.escaped || known === undefined) open = true;
      else for (const n of known) names.add(n);
    }
    if (open || lookups.setsClassWith(plain)) continue;
    const all = [...names];
    const inside = all.filter((n) => n !== plain && n.includes(plain));
    const possible = all.some((n) => meet(n, ANY_TEXT + plain + ANY_TEXT));
    const callee = call.expression as AccessNode;
    const read = callee.expression as AccessNode;
    const subject = text(read.expression);
    if (!possible) {
      const never = method === "includes" ? "is always false" : method === "indexOf" ? "is always -1" : "is always null";
      found.push({ code: "W123", node: call, message: `${text(call)} ${never}: ${all.length === 0 ? "this element is given no class" : `"${plain}" is in none of the classes this element is given: ${listed(all)}`}. Ask for one it has with ${subject}.classList.contains().` });
    } else if (inside.length > 0 && names.has(plain)) {
      const fixes: CheckFix[] = method === "includes" ? [{ title: `Ask for the class: classList.contains("${plain}")`, applicability: "safe", edits: [editAt(file.file, read.name.getStart(file.file), call.end, `classList.contains("${plain}")`)] }] : [];
      found.push({ code: "W123", node: call, fixes, message: `${text(call)} looks for text, not for a class: it also finds "${plain}" in ${listed(inside)}. Use ${subject}.classList.contains("${plain}").` });
    }
  }
  return found;
}
