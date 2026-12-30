/**
 * W123: looking for a class in the text of `className`. `"domain".includes("main")`
 * is true, so `el.className.includes("main")` finds more than the class; and
 * text that is in none of the classes an element is given finds nothing. Nor
 * does `el.classList.contains("mian")`, when the element can't have that class
 * by then: `neverHas()` in `class-names-at.ts` follows what ran before it.
 *
 * Reported only when that is so for every element the call was seen to ask
 * about. Text looked for in `className` is compared with every class the
 * project may give, whenever.
 */

import type { TsNode } from "./analyzer";
import { editAt, type CheckFix } from "./fixes";
import { ANY_TEXT, CLASS_TESTS, alternatives, type Interpreter, type RenderElement, type TreeFile, type Value } from "./render-tree";
import { bySignal, neverHas } from "./class-names-at";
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
  const calls = [...file.libOf].filter(([call, name]) => CLASS_TESTS.has(name) && (name === "contains" ? /\.classList\??\.contains$/ : /\.className\??\.\w+$/).test(text(call.expression)));
  if (calls.length === 0) return found;
  rules.trees(file);
  for (const [call, method] of calls) {
    const [arg] = call.arguments;
    if (arg === undefined || call.arguments.length !== 1) continue;
    const plain = arg.kind === K.StringLiteral || arg.kind === K.NoSubstitutionTemplateLiteral ? text(arg).slice(1, -1)
      : arg.kind === K.RegularExpressionLiteral ? /^\/([\w-]+)\/$/.exec(text(arg))?.[1] : undefined;
    // A whole class can be any text without spaces ("md:flex"); an escape in it isn't read
    if (plain === undefined || !(method === "contains" ? /^[^\s\\]*$/ : /^[\w-]+$/).test(plain)) continue;
    if (method === "contains" && plain === "") {
      found.push({ code: "W123", node: call, message: `${text(call)} is always false: no class has an empty name. Ask for one the element has, or remove the test.` });
      continue;
    }
    const on = interpreter.classTests.get(call);
    const elements = on === undefined ? [] : alternatives(on);
    if (elements.length === 0 || !elements.every((e) => e.k === "el")) continue;
    const subject = text(((call.expression as AccessNode).expression as AccessNode).expression);
    if (method === "contains") {
      const never = neverHas(call, plain, file, rules, interpreter, lookups);
      if (never !== undefined) {
        const why = never.has.length === 0 ? `${subject} has no class here` : `${subject} only has ${listed(never.has)} here`;
        found.push({ code: "W123", node: call, message: `${text(call)} is always false: ${why}, and nothing that runs before gives it "${plain}". Ask for one it has, add this one first, or remove the test.` });
        continue;
      }
      // Classes a signal gives, which that doesn't follow
      if (!elements.every((e) => e.k === "el" && bySignal(e.el.attrs.get("class")?.value))) continue;
    }
    const names = new Set<string>();
    let open = false;
    for (const { el } of elements as readonly { readonly el: RenderElement }[]) {
      const own = el.attrs.get("class");
      const known = own === undefined ? [] : namesIn(own.value);
      if (el.open || el.escaped || known === undefined) open = true;
      else for (const n of known) names.add(n);
    }
    const whole = method === "contains";
    if (open || lookups.setsClassWith(plain, whole)) continue;
    const all = [...names];
    const inside = all.filter((n) => n !== plain && n.includes(plain));
    const possible = all.some((n) => meet(n, whole ? plain : ANY_TEXT + plain + ANY_TEXT));
    const read = (call.expression as AccessNode).expression as AccessNode;
    if (!possible) {
      const never = method === "includes" || whole ? "is always false" : method === "indexOf" ? "is always -1" : "is always null";
      const why = all.length === 0 ? "this element is given no class" : whole ? `this element is only given ${listed(all)}, and no code adds "${plain}"` : `"${plain}" is in none of the classes this element is given: ${listed(all)}`;
      found.push({ code: "W123", node: call, message: `${text(call)} ${never}: ${why}. ${whole ? "Ask for one it has, or add this one." : `Ask for one it has with ${subject}.classList.contains().`}` });
    } else if (!whole && inside.length > 0 && names.has(plain)) {
      const fixes: CheckFix[] = method === "includes" ? [{ title: `Ask for the class: classList.contains("${plain}")`, applicability: "safe", edits: [editAt(file.file, read.name.getStart(file.file), call.end, `classList.contains("${plain}")`)] }] : [];
      found.push({ code: "W123", node: call, fixes, message: `${text(call)} looks for text, not for a class: it also finds "${plain}" in ${listed(inside)}. Use ${subject}.classList.contains("${plain}").` });
    }
  }
  return found;
}
