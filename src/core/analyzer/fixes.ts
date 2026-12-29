/**
 * The changes `fia-analyzer` offers for what it finds, as text edits. A rule
 * says what an element needs ({@link remedies}), or what only it can know
 * about the elements around it ({@link Hint}); {@link Writer} writes it into
 * the source, whichever way the element is called (`img()`, `img({ src })`,
 * `div(() => { ... })`, `button("Save", save)`), and imports what it uses.
 *
 * A fix is offered only where the source shows what to write: `analyzer.test.ts`
 * applies every one and requires that it settles its problem, adds none and
 * compiles.
 */

import type { TsNode, TsSourceFile, TsSyntaxKind } from "./analyzer";
import type { CallNode, RenderElement, TreeFile } from "./render-tree";
import type { Finding } from "./tree-rules";

/** A piece of a source file to replace; `line` and `column` are 1-based, and the end is just past the last character. */
export interface CheckEdit {
  /** 1-based line where the replaced text starts. */
  readonly line: number;
  /** 1-based column where the replaced text starts. */
  readonly column: number;
  /** 1-based line where the replaced text ends; the same place as the start to insert. */
  readonly endLine: number;
  /** 1-based column just past the replaced text. */
  readonly endColumn: number;
  /** What to write there. */
  readonly text: string;
  /** The part of `text` to replace with your own words, e.g. `Describe the image`. */
  readonly placeholder?: string;
}

/** A change that settles a problem. */
export interface CheckFix {
  /** What it does, e.g. `Add type: "button"`. */
  readonly title: string;
  /**
   * `"safe"`: apply it as it is, also many at once. `"needs-input"`: it takes
   * a person's (or an agent's) judgement, such as what an image shows.
   */
  readonly applicability: "safe" | "needs-input";
  /** The edits, all in the problem's file. */
  readonly edits: readonly CheckEdit[];
}

/** A fix that takes knowing what is around an element: the rule that found the problem says which. */
export type Hint =
  /** Put the element in another: `tr()` in `tbody()`. */
  | { readonly kind: "wrap"; readonly in: string }
  /** Use another element: `h4()` where `h3()` belongs. */
  | { readonly kind: "rename"; readonly el: RenderElement; readonly to: string; readonly drop?: string }
  /** Move `el`, which comes later, before this element. */
  | { readonly kind: "lead"; readonly el: RenderElement }
  /** Give an element inside this one a role. */
  | { readonly kind: "role"; readonly el: RenderElement; readonly role: string }
  /** Take the element's statement away. */
  | { readonly kind: "gone"; readonly why: string }
  /** Move focus between the items with a role when these keys are pressed. */
  | { readonly kind: "arrows"; readonly role: string; readonly next: readonly string[]; readonly previous: readonly string[] }
  /** Move the element's statement out of `el`, to just after it; or before `el`, its sibling. */
  | { readonly kind: "after" | "before"; readonly el: RenderElement }
  /** Give a prop another value; `value` is source text. */
  | { readonly kind: "set"; readonly attr: string; readonly value: string; readonly placeholder?: string; readonly title?: string }
  /** Tell a state with a prop the element doesn't have yet; `value` is source text. */
  | { readonly kind: "tell"; readonly attr: string; readonly value: string }
  /** Take a prop away; `why` it does nothing. */
  | { readonly kind: "drop"; readonly attr: string; readonly why?: string }
  /** Give another event the handler of `attr`. */
  | { readonly kind: "also"; readonly attr: string; readonly on: string }
  /** Move the handler of `attr` to another event. */
  | { readonly kind: "event"; readonly attr: string; readonly to: string }
  /** Put the element's text in a `button()`, whose click goes up to the handler. */
  | { readonly kind: "press"; readonly el: RenderElement }
  /** Look for another selector in the call at the finding's spot. */
  | { readonly kind: "selector"; readonly text: string }
  /** Render something first in `el`. */
  | { readonly kind: "child"; readonly el: RenderElement; readonly name: string; readonly args: string; readonly placeholder: string }
  /** Put everything in the element in one more: a body's content in `main()`. */
  | { readonly kind: "around"; readonly name: string }
  /** Move the element's statement into `el`, its sibling: to the start of its content, or the end. */
  | { readonly kind: "into"; readonly el: RenderElement; readonly end: boolean }
  /** Take a property out of the element's `style`. */
  | { readonly kind: "unstyle"; readonly property: string }
  /** Give the text another color. */
  | { readonly kind: "color"; readonly value: string }
  /** Replace a listener's `addEventListener` call with the element's own prop. */
  | { readonly kind: "own"; readonly add: CallNode; readonly type: string };

/** A change to one of an element's props. */
type Remedy = { readonly title: string; readonly applicability: CheckFix["applicability"] } & (
  | { readonly add: readonly (readonly [prop: string, value: string])[]; readonly placeholder?: string }
  | { readonly remove: string }
  | { readonly rename: string; readonly to: string }
);

type Edits = readonly CheckEdit[] | undefined;

/**
 * What fixes write where only the author knows the words. W249 reports what is
 * left of it, so each must be a phrase nobody would write as a real one.
 */
export const FILLER = {
  image: "Say what the image shows", drawing: "Say what it shows", action: "Say what it does", link: "Say where it goes",
  field: "Say what to enter", frame: "Say what it holds", widget: "Say what it is", landmark: "Tell it apart",
  heading: "Say what this part is about", page: "Say what the page is about",
  handler: "/* what it does */",
  /** The reason in an `@fia-allow` comment (W122). */
  allow: "why this is accessible anyway",
} as const;
const FILLERS: ReadonlySet<string> = new Set(Object.values(FILLER));
/** Whether a text is one a fix wrote, still to be replaced. */
export const isFiller = (text: string): boolean => FILLERS.has(text.trim());

const words = (prop: string, placeholder: string, before: readonly (readonly [string, string])[] = []): Remedy => ({
  title: `Add ${[...before.map(([p, v]) => `${p}: ${v}`), prop].join(" and ")}`, applicability: "needs-input",
  add: [...before, [prop, JSON.stringify(placeholder)]], placeholder,
});
const drop = (attr: string, applicability: CheckFix["applicability"]): Remedy => ({ title: `Remove ${propOf(attr)}`, applicability, remove: attr });

/** A prop's name, from its attribute's: `aria-label` is `ariaLabel`. */
function propOf(attr: string): string {
  return attr === "tabindex" ? "tabIndex" : attr === "for" ? "htmlFor" : attr.replace(/^aria-(\w)/, (_, c: string) => `aria${c.toUpperCase()}`);
}

/** The attribute a prop sets. */
const attrOf = (prop: string): string => prop.replace(/^aria([A-Z])/, "aria-$1").toLowerCase();

/** What the element a finding is about could change. */
function remedies(f: Finding): readonly Remedy[] {
  const { tag } = f.at;
  // Text that is there at times, or a label the source doesn't show, would be hidden by an ariaLabel
  const named = (list: readonly Remedy[]): readonly Remedy[] => (f.unproven === true || f.at.attrs.has("aria-labelledby") ? [] : list);
  switch (f.code) {
    case "W112": return [{ title: "Add a click handler", applicability: "needs-input", add: [["onclick", `() => { ${FILLER.handler} }`]], placeholder: FILLER.handler }];
    case "W115": return f.attr === "onfocus" || f.attr === "onblur" ? [{ title: `Use ${f.attr === "onfocus" ? "onfocusin" : "onfocusout"}, which bubbles`, applicability: "safe", rename: f.attr, to: f.attr === "onfocus" ? "onfocusin" : "onfocusout" }] : [];
    case "W120": return [{ title: 'Add type: "button"', applicability: "safe", add: [["type", '"button"']] }];
    case "W201":
      if (tag === "svg:svg") return [{ title: "It is decoration: add ariaHidden: true", applicability: "needs-input", add: [["ariaHidden", "true"]] }, words("ariaLabel", FILLER.drawing, [["role", '"img"']])];
      return tag === "html:img" ? [words("alt", FILLER.image), { title: 'It is decoration: add alt: ""', applicability: "needs-input", add: [["alt", '""']] }]
        : tag === "html:area" || tag === "html:input" ? [words("alt", FILLER.action)] : tag === "html:object" || tag === "html:embed" ? [words("title", FILLER.frame)] : [words("ariaLabel", FILLER.drawing)];
    case "W203": return tag === "html:summary" ? [] : named(tag === "html:input" ? [words("value", FILLER.action)] : [words("ariaLabel", FILLER.action)]);
    case "W204": return named([words("ariaLabel", FILLER.link)]);
    case "W205": return named([words("ariaLabel", FILLER.field)]);
    case "W278": return f.attr !== "aria-label" ? [] : named([words("ariaLabel", f.at.tag === "html:a" ? FILLER.link : FILLER.action)]);
    case "W206": return [words("title", FILLER.frame)];
    case "W213": return tag !== "html:table" ? [] : [{ title: 'It only lays things out: add role: "presentation"', applicability: "needs-input", add: [["role", '"presentation"']] }];
    case "W217": return f.attr !== undefined ? [drop(f.attr, "needs-input")] : [];
    case "W218": return f.attr !== undefined ? [drop(f.attr, "needs-input")] : [{ title: "Take it out of the tab order: add tabIndex: -1", applicability: "needs-input", add: [["tabIndex", "-1"]] }];
    case "W225": return [{ title: "It has no sound that matters: add muted: true", applicability: "needs-input", add: [["muted", "true"]] }];
    case "W232": return named([words("ariaLabel", FILLER.widget)]);
    case "W252": return [words("ariaLabel", FILLER.widget, [["tabIndex", "0"], ...(f.at.attrs.has("role") ? [] : [["role", '"group"'] as const])])];
    case "W236": return [drop("role", "needs-input")];
    case "W239":
    case "W240": return [...f.at.attrs.keys()].some((a) => a.startsWith("aria-")) ? [] : [drop("role", "needs-input")];
    case "W243": return [words("ariaLabel", FILLER.landmark)];
    case "W221": return f.attr === "tabindex" ? [{ title: "Add tabIndex: 0", applicability: "safe", add: [["tabIndex", "0"]] }] : [];
    case "W233": return [drop("aria-label", "safe")];
    case "W237":
    case "W238": return f.attr !== undefined ? [drop(f.attr, f.moot === true ? "safe" : "needs-input")] : [];
    case "W245": return f.attr !== undefined && (f.at.attrs.has("onclick") || f.at.onclick !== undefined) ? [drop(f.attr, "needs-input")] : f.attr !== undefined ? [{ title: "Use onclick, which waits for the release", applicability: "safe", rename: f.attr, to: "onclick" }] : [];
    default: return [];
  }
}

const fix = (title: string, applicability: CheckFix["applicability"], edits: Edits): readonly CheckFix[] => (edits === undefined ? [] : [{ title, applicability, edits }]);

/** The fixes for a finding reported at its own element. */
export function fixesFor(f: Finding, K: TsSyntaxKind): readonly CheckFix[] {
  const { at } = f;
  const w = writerOf(at.file, K);
  const given = (f.hints ?? []).flatMap((h) => hinted(f, h, w));
  const own = remedies(f).flatMap((r) => {
    const written = w.prop(at, r);
    // One that is there and says nothing: ariaLabel: ""
    const [name, value] = "add" in r ? r.add[0]! : [];
    return fix(r.title, r.applicability, written ?? (name !== undefined && value !== undefined && f.unproven !== true && "add" in r && r.add.length === 1 && value !== '""' ? w.set(at, attrOf(name), value, r.placeholder) : undefined));
  });
  switch (f.code) {
    // A label people see beats a name only screen readers hear
    case "W205": return f.unproven === true || w.inCallTo(at.call, "label") ? own : [...labelled(w, at.call), ...own];
    case "W202": return [
      ...fix("Describe the image", "needs-input", w.set(at, "alt", JSON.stringify(FILLER.image), FILLER.image)),
      ...fix('It is decoration: use alt: ""', "needs-input", w.set(at, "alt", '""')),
    ];
    case "W207":
    case "W208": return fix('Use a language tag, such as "en"', "needs-input", w.set(at, "lang", '"en"', "en"));
    case "W251": return fix('Use alt: "", so it is said once', "safe", w.set(at, "alt", '""'));
    case "W203": return at.tag === "html:summary" && f.unproven !== true ? fix("Give it text", "needs-input", w.text(at, FILLER.action)) : own;
    case "W211": return fix("Give it text", "needs-input", w.text(at, FILLER.heading));
    case "W222": return fix("Show focus with an outline", "needs-input", w.outline(at));
    case "W227": return fix("Let people zoom", "safe", w.set(at, "content", '"width=device-width, initial-scale=1"'));
    case "W228": return fix("Remove it", "needs-input", w.without(at.call));
    default: return [...given, ...own];
  }
}

/** The fixes for a finding reported where a component is used: `call` is that call. */
export function fixesAtCall(f: Finding, call: CallNode, file: TreeFile, K: TsSyntaxKind): readonly CheckFix[] {
  const w = writerOf(file, K);
  if (f.code === "W205") return f.unproven !== true && !w.inCallTo(call, "label") ? labelled(w, call) : [];
  // div(Item) renders the component itself: around it is around the div
  if (file.tagOf.has(call)) return [];
  // What goes for the element goes for the component that renders it
  return (f.hints ?? []).flatMap((h) => {
    if (h.kind === "wrap") return fix(`Put it in ${h.in}()`, "needs-input", w.wrap(call, h.in, (name) => [`${name}(() => { `, "; })"]));
    if (h.kind === "into" && h.el.file === file) return fix(`Move it into ${h.el.call.expression.getText(file.file)}()`, "needs-input", w.moveInto(call, h.el, h.end));
    if (h.kind === "after" && h.el.file === file) return fix(`Move it out, next to ${h.el.call.expression.getText(file.file)}()`, "needs-input", w.moveOut(call, h.el));
    return [];
  });
}

const labelled = (w: Writer, call: CallNode): readonly CheckFix[] =>
  fix("Put it in a label()", "needs-input", w.wrap(call, "label", (name) => [`${name}("${FILLER.field}", () => { `, "; })"], FILLER.field));

/** What a hint comes to in the source. */
function hinted(f: Finding, h: Hint, w: Writer): readonly CheckFix[] {
  const { at } = f;
  if ("el" in h && h.el.file !== at.file) return [];
  switch (h.kind) {
    case "wrap": return fix(`Put it in ${h.in}()`, "needs-input", w.wrap(at.call, h.in, (name) => [`${name}(() => { `, "; })"]));
    case "rename": return fix(`Use ${h.to}()${h.el === at ? "" : ` instead of ${h.el.call.expression.getText(at.file.file)}()`}`, "needs-input", w.rename(h.el, h.to, h.drop));
    case "after": return fix(`Move it out, next to ${h.el.call.expression.getText(at.file.file)}()`, "needs-input", w.moveOut(at.call, h.el));
    case "into": return fix(`Move it into ${h.el.call.expression.getText(at.file.file)}()`, "needs-input", w.moveInto(at.call, h.el, h.end));
    case "before": return fix(`Move it before ${h.el.call.expression.getText(at.file.file)}()`, "safe", w.moveBefore(at, h.el));
    case "lead": return fix(`Put ${h.el.call.expression.getText(at.file.file)}() before it`, "needs-input", w.moveBefore(h.el, at));
    case "role": return fix(`Add role: "${h.role}" to ${h.el.call.expression.getText(at.file.file)}()`, "needs-input", w.prop(h.el, { title: "", applicability: "needs-input", add: [["role", `"${h.role}"`]] }));
    case "gone": return fix(`Remove it: ${h.why}`, "needs-input", w.without(at.call));
    case "arrows": return fix("Move focus with the arrow keys", "needs-input", w.arrows(at, h.role, h.next, h.previous));
    case "set": return fix(h.title ?? `Use ${propOf(h.attr)}: ${h.value}`, "needs-input", w.set(at, h.attr, h.value, h.placeholder));
    case "tell": return fix(`Add ${propOf(h.attr)}: ${h.value}`, "needs-input", w.prop(at, { title: "", applicability: "needs-input", add: [[propOf(h.attr), h.value]] }));
    case "drop": return fix(`Remove ${propOf(h.attr)}${h.why !== undefined ? `, ${h.why}` : ""}`, "needs-input", w.prop(at, drop(h.attr, "needs-input")));
    case "also": return fix(`Do the same in ${h.on}`, "needs-input", w.also(at, h.attr, h.on));
    case "event": return fix(`Use ${h.to}, which a keyboard fires too`, "needs-input", w.prop(at, { title: "", applicability: "needs-input", rename: h.attr, to: h.to }));
    case "press": return fix(`Put a button() in ${h.el === at ? "it" : `${h.el.call.expression.getText(at.file.file)}()`}, so a key can do it`, "needs-input", w.press(h.el));
    case "selector": return f.spot === undefined ? [] : fix(`Look for "${h.text}"`, "needs-input", w.argument(f.spot.node as CallNode, JSON.stringify(h.text), h.text));
    case "child": return fix(`Add ${h.name}()`, "needs-input", w.child(h.el, h.name, h.args, h.placeholder));
    case "around": return fix(`Put its content in ${h.name}()`, "needs-input", w.around(at, h.name));
    case "unstyle": return fix(`Remove ${h.property}`, "needs-input", w.unstyle(at, h.property));
    case "color": return fix(`Use ${h.value}, which stands out enough`, "needs-input", w.color(at, h.value));
    case "own": return fix(`Use on${h.type} instead of addEventListener`, "needs-input", w.own(at, h.add, h.type));
  }
}

/** An edit of a stretch of a file, by position. */
export function editAt(file: TsSourceFile, start: number, end: number, text: string, placeholder?: string): CheckEdit {
  const from = file.getLineAndCharacterOfPosition(start);
  const to = file.getLineAndCharacterOfPosition(end);
  return { line: from.line + 1, column: from.character + 1, endLine: to.line + 1, endColumn: to.character + 1, text, ...(placeholder !== undefined && { placeholder }) };
}

const plain = (name: string): string => name.replace(/["'-]/g, "").toLowerCase();

/** A function: its body is a block, or an expression. */
interface FunctionNode extends TsNode { readonly body: TsNode & { readonly statements?: readonly TsNode[] }; readonly parameters: readonly TsNode[] }
interface Named extends TsNode { readonly name: TsNode; readonly initializer?: TsNode }

/** A name a file imports, as it is written there. */
interface Import { readonly node: TsNode; readonly local: string; readonly from: TsNode }

const writers = new WeakMap<TreeFile, Writer>();
/** The writer of a file; what it knows about the file is worked out once. */
export function writerOf(file: TreeFile, K: TsSyntaxKind): Writer {
  let w = writers.get(file);
  if (w === undefined) writers.set(file, w = new Writer(file, K));
  return w;
}

/** Fia's main entry, which has everything: `fia`, `@fia/core`, or a checkout's `mod`. */
const MAIN_ENTRY = /^["'](?:(?:jsr:)?@fia\/core(?:@[^/"']+)?|fia|.*\/core\/mod(?:\.ts)?)["']$/;

/** Writes changes to one file. Each method gives the edits, or undefined where the source isn't in a shape it can change. */
export class Writer {
  private readonly tree: TreeFile;
  private readonly file: TsSourceFile;
  private readonly K: TsSyntaxKind;
  private known: { readonly imports: ReadonlyMap<string, Import>; readonly uses: ReadonlyMap<string, number>; readonly declared: ReadonlySet<string> } | undefined;
  constructor(tree: TreeFile, K: TsSyntaxKind) { this.tree = tree; this.file = tree.file; this.K = K; }

  private text_(n: TsNode): string { return n.getText(this.file); }
  private edit(start: number, end: number, text: string, placeholder?: string): CheckEdit { return editAt(this.file, start, end, text, placeholder); }
  private replace(n: TsNode, text: string, placeholder?: string): CheckEdit { return this.edit(n.getStart(this.file), n.end, text, placeholder); }
  private isFunction(n: TsNode | undefined): n is FunctionNode { return n !== undefined && (n.kind === this.K.ArrowFunction || n.kind === this.K.FunctionExpression); }
  /** The white space a line starts with. */
  private indent(pos: number): string {
    const start = this.tree.source.lastIndexOf("\n", pos - 1) + 1;
    return /^[ \t]*/.exec(this.tree.source.slice(start, pos))![0];
  }

  /** The names in the file: what it imports, how often it uses each, and what it declares. */
  private names(): NonNullable<Writer["known"]> {
    if (this.known !== undefined) return this.known;
    const { K } = this;
    const imports = new Map<string, Import>();
    const uses = new Map<string, number>();
    const declared = new Set<string>();
    const declares = new Set<number>([K.VariableDeclaration, K.Parameter, K.BindingElement, K.FunctionDeclaration, K.FunctionExpression, K.ClassDeclaration, K.ClassExpression]);
    const visit = (n: TsNode): void => {
      if (n.kind === K.Identifier) { const name = this.text_(n); uses.set(name, (uses.get(name) ?? 0) + 1); }
      const { name } = n as Partial<Named>;
      if (declares.has(n.kind) && name?.kind === K.Identifier) declared.add(this.text_(name));
      n.forEachChild(visit);
    };
    this.file.forEachChild((s) => {
      if (s.kind !== K.ImportDeclaration) { visit(s); return; }
      const from = (s as TsNode & { readonly moduleSpecifier: TsNode }).moduleSpecifier;
      const named = (n: TsNode): void => {
        if (n.kind !== K.ImportSpecifier) { if (n !== from) n.forEachChild(named); return; }
        const [, type, name, local] = /^(type\s+)?([\w$]+)(?:\s+as\s+([\w$]+))?$/.exec(this.text_(n)) ?? [];
        if (name === undefined) return;
        declared.add(local ?? name);
        if (type === undefined && !/^import\s+type\b/.test(this.text_(s))) imports.set(name, { node: n, local: local ?? name, from });
      };
      s.forEachChild(named);
    });
    this.known = { imports, uses, declared };
    return this.known;
  }

  /** What to write for a name of Fia's, with the import it needs. `like`: a name from the entry that has it too. */
  use(name: string, like?: string): { readonly name: string; readonly edits: readonly CheckEdit[] } | undefined {
    const { imports, declared } = this.names();
    const there = imports.get(name);
    if (there !== undefined) return { name: there.local, edits: [] };
    if (declared.has(name)) return undefined;
    const all = [...imports.values()];
    const near = all.find((i) => MAIN_ENTRY.test(this.text_(i.from))) ?? (like !== undefined ? all.find((i) => i.local === like) : undefined);
    if (near === undefined) return undefined;
    const last = all.findLast((i) => i.from === near.from)!;
    return { name, edits: [this.edit(last.node.end, last.node.end, `, ${name}`)] };
  }

  /** A name nothing in the file has. */
  fresh(name: string): string {
    const { uses, declared } = this.names();
    let free = name;
    for (let i = 2; uses.has(free) || declared.has(free); i++) free = `${name}${i}`;
    return free;
  }

  /** The statement an expression is, when it is one of a list of statements. */
  private statement(n: TsNode): TsNode | undefined {
    const { K } = this;
    const s = n.parent;
    return s?.kind === K.ExpressionStatement && (s.parent?.kind === K.Block || s.parent?.kind === K.SourceFile) ? s : undefined;
  }
  /** The function an expression is all of: `() => p("Hi")`. */
  private bodyOf(n: TsNode): FunctionNode | undefined { return this.isFunction(n.parent) && n.parent.body === n ? n.parent : undefined; }

  /** Whether a call is in a call to `name`, in the same function or a callback of it. */
  inCallTo(call: TsNode, name: string): boolean {
    const local = this.names().imports.get(name)?.local ?? name;
    for (let n = call.parent; n !== undefined; n = n.parent) if (n.kind === this.K.CallExpression && this.text_((n as CallNode).expression) === local) return true;
    return false;
  }

  /** Put a call in another; `around` gives the text before and after it. */
  wrap(call: CallNode, name: string, around: (name: string) => readonly [string, string], placeholder?: string): Edits {
    if (this.statement(call) === undefined && this.bodyOf(call) === undefined) return undefined;
    const used = this.use(name, this.text_(call.expression));
    if (used === undefined) return undefined;
    const [before, after] = around(used.name);
    const start = call.getStart(this.file);
    return [...used.edits, this.edit(start, start, before, placeholder), this.edit(call.end, call.end, after)];
  }

  /** Call another element, and import it: in place of the one it was, when nothing else uses that. */
  rename(el: RenderElement, to: string, gone?: string): Edits {
    const callee = el.call.expression;
    const { imports, uses } = this.names();
    const old = [...imports].find(([, i]) => i.local === this.text_(callee));
    if (callee.kind !== this.K.Identifier || old === undefined) return undefined;
    const used = this.use(to, old[1].local);
    if (used === undefined) return undefined;
    const removed = gone !== undefined && el.attrs.has(gone) ? this.prop(el, drop(gone, "needs-input")) : [];
    if (removed === undefined) return undefined;
    const edits = [this.replace(callee, used.name), ...removed];
    if (uses.get(old[1].local) !== 1) return [...used.edits, ...edits];
    if (used.edits.length > 0) return [this.replace(old[1].node, to), ...edits];
    return [this.takeOut(old[1].node, [...imports.values()].filter((i) => i.from === old[1].from).map((i) => i.node)), ...edits];
  }

  /** Take one item out of a list with commas. */
  private takeOut(item: TsNode, list: readonly TsNode[]): CheckEdit {
    const at = list.indexOf(item);
    const next = list[at + 1];
    const previous = list[at - 1];
    return next !== undefined ? this.edit(item.getStart(this.file), next.getStart(this.file), "")
      : previous !== undefined ? this.edit(previous.end, item.end, "") : this.replace(item, "");
  }

  /** Remove a call that is a statement, with its line when it has one to itself. */
  without(call: TsNode): Edits {
    const s = this.statement(call);
    return s === undefined ? undefined : [this.cut(s)];
  }
  private cut(s: TsNode): CheckEdit {
    const { source } = this.tree;
    let start = s.getStart(this.file);
    let end = s.end;
    const line = source.lastIndexOf("\n", start - 1);
    const rest = /^[ \t]*(?:\r?\n|$)/.exec(source.slice(end));
    if (line !== -1 && source.slice(line + 1, start).trim() === "" && rest !== null) { start = line + 1; end += rest[0].length; }
    else end += /^ */.exec(source.slice(end))![0].length;
    return this.edit(start, end, "");
  }

  /** The callback with an element's children. */
  private children(el: RenderElement): FunctionNode | undefined {
    const last = el.call.arguments[el.call.arguments.length - 1];
    return el.onclick === undefined && this.isFunction(last) ? last : undefined;
  }

  /** Move an element out of the one around it, to the next line. */
  moveOut(call: CallNode, out: RenderElement): Edits {
    const from = this.statement(call);
    const to = this.statement(out.call);
    const fn = this.children(out);
    if (from === undefined || to === undefined || fn === undefined || from.parent !== fn.body || fn.body.statements?.length === 1) return undefined; // nothing would be left
    // What only exists inside can't go along
    const inside = new Set<string>();
    const collect = (n: TsNode): void => {
      const { name } = n as Partial<Named>;
      if (n !== from && name !== undefined && (n.kind === this.K.VariableDeclaration || n.kind === this.K.Parameter || n.kind === this.K.BindingElement || n.kind === this.K.FunctionDeclaration)) inside.add(this.text_(name));
      if (n !== from) n.forEachChild(collect);
    };
    fn.forEachChild(collect);
    if ([...inside].some((name) => new RegExp(`(?<![\\w$])${name.replace(/\$/g, "\\$&")}(?![\\w$])`).test(this.text_(from)))) return undefined;
    return [this.cut(from), this.edit(to.end, to.end, `\n${this.shifted(from, this.indent(to.getStart(this.file)))}`)];
  }
  /** Move an element into its sibling. */
  moveInto(call: CallNode, sibling: RenderElement, end: boolean): Edits {
    const from = this.statement(call);
    const to = this.statement(sibling.call);
    const fn = this.children(sibling);
    if (from === undefined || to === undefined || fn === undefined || from.parent !== to.parent) return undefined;
    const { K } = this;
    if (fn.body.kind !== K.Block) {
      const own = this.text_(from).replace(/;?$/, ";");
      const inner = `${this.text_(fn.body)};`;
      return [this.replace(fn.body, `{ ${end ? `${inner} ${own}` : `${own} ${inner}`} }`), this.cut(from)];
    }
    const statements = fn.body.statements ?? [];
    const next = end ? statements[statements.length - 1] : statements[0];
    if (next === undefined) return [this.replace(fn.body, `{ ${this.text_(from)} }`), this.cut(from)];
    if (next.kind === K.ReturnStatement) return undefined;
    const start = next.getStart(this.file);
    const indent = this.indent(start);
    const alone = this.tree.source.slice(this.tree.source.lastIndexOf("\n", start - 1) + 1, start).trim() === "";
    if (end) return [this.edit(next.end, next.end, alone ? `\n${this.shifted(from, indent)}` : ` ${this.text_(from)}`), this.cut(from)];
    return [this.edit(start, start, alone ? `${this.shifted(from, indent).trimStart()}\n${indent}` : `${this.text_(from)} `), this.cut(from)];
  }
  /** Move an element before its sibling. */
  moveBefore(el: RenderElement, sibling: RenderElement): Edits {
    const from = this.statement(el.call);
    const to = this.statement(sibling.call);
    if (from === undefined || to === undefined || from.parent !== to.parent) return undefined;
    const start = to.getStart(this.file);
    const indent = this.indent(start);
    const alone = this.tree.source.slice(this.tree.source.lastIndexOf("\n", start - 1) + 1, start).trim() === "";
    return [this.edit(start, start, alone ? `${this.shifted(from, indent).trimStart()}\n${indent}` : `${this.text_(from)} `), this.cut(from)];
  }
  /** A statement's text on lines of its own, with another indent. */
  private shifted(s: TsNode, indent: string): string {
    const own = this.indent(s.getStart(this.file));
    return this.text_(s).split("\n").map((l, i) => indent + (i === 0 ? l : l.startsWith(own) ? l.slice(own.length) : l.trimStart())).join("\n");
  }

  /** Render something first in an element. */
  child(el: RenderElement, name: string, args: string, placeholder: string): Edits {
    const used = this.use(name, this.text_(el.call.expression));
    if (used === undefined || el.text !== undefined || el.onclick !== undefined) return undefined;
    const code = `${used.name}(${args});`;
    const fn = this.children(el);
    if (fn === undefined) {
      const last = el.call.arguments[el.call.arguments.length - 1];
      if (last !== undefined && last.kind !== this.K.ObjectLiteralExpression) return undefined;
      const at = last?.end ?? el.call.end - 1;
      return [...used.edits, this.edit(at, at, `${last === undefined ? "" : ", "}() => { ${code} }`, placeholder)];
    }
    if (fn.body.kind !== this.K.Block) return [...used.edits, this.replace(fn.body, `{ ${code} ${this.text_(fn.body)}; }`, placeholder)];
    const [first] = fn.body.statements ?? [];
    if (first === undefined) return [...used.edits, this.replace(fn.body, `{ ${code} }`, placeholder)];
    const start = first.getStart(this.file);
    const alone = this.tree.source.slice(this.tree.source.lastIndexOf("\n", start - 1) + 1, start).trim() === "";
    return [...used.edits, this.edit(start, start, code + (alone ? `\n${this.indent(start)}` : " "), placeholder)];
  }

  /** Put all of an element's children in one more element. */
  around(el: RenderElement, name: string): Edits {
    const fn = this.children(el);
    const used = this.use(name, this.text_(el.call.expression));
    if (fn === undefined || used === undefined) return undefined;
    if (fn.body.kind !== this.K.Block) return [...used.edits, this.edit(fn.body.getStart(this.file), fn.body.getStart(this.file), `${used.name}(() => `), this.edit(fn.body.end, fn.body.end, ")")];
    const statements = fn.body.statements ?? [];
    const [first] = statements;
    const last = statements[statements.length - 1];
    if (first === undefined) return [...used.edits, this.replace(fn.body, `{ ${used.name}(() => {}); }`)];
    if (last === undefined || statements.some((s) => s.kind === this.K.ReturnStatement)) return undefined;
    const start = first.getStart(this.file);
    return [...used.edits, this.edit(start, start, `${used.name}(() => { `), this.edit(last.end, last.end, " });")];
  }

  /** Put an element's text in a `button()` inside it. */
  press(el: RenderElement): Edits {
    const [only, ...rest] = el.call.arguments;
    const used = this.use("button", this.text_(el.call.expression));
    if (used === undefined || only === undefined || rest.length > 0 || el.text?.node !== only) return undefined;
    return [...used.edits, this.replace(only, `() => { ${used.name}(${this.text_(only)}); }`)];
  }

  /** Give an element text. */
  text(el: RenderElement, words: string): Edits {
    const args = el.call.arguments;
    const text = JSON.stringify(words);
    if (el.text !== undefined) return args.includes(el.text.node) ? [this.replace(el.text.node, text, words)] : undefined;
    const [first] = args;
    if (first === undefined) return [this.edit(el.call.end - 1, el.call.end - 1, text, words)];
    if (el.children.length > 0 || args.length > 2) return undefined;
    // h2({ id }, () => {})
    if (first.kind === this.K.ObjectLiteralExpression && this.isFunction(args[1])) return [this.edit(first.getStart(this.file), args[1].end, `${text}, ${this.text_(first)}`, words)];
    if (args.length > 1) return undefined;
    if (this.isFunction(first)) return [this.replace(first, text, words)];
    return first.kind === this.K.ObjectLiteralExpression && !el.attrs.has("textcontent") ? [this.edit(first.getStart(this.file), first.getStart(this.file), `${text}, `, words)] : undefined;
  }

  /** Replace a call's only argument. */
  argument(call: CallNode, text: string, placeholder?: string): Edits {
    const [only, ...rest] = call.arguments;
    return only === undefined || rest.length > 0 ? undefined : [this.replace(only, text, placeholder)];
  }

  private properties(el: RenderElement): { readonly object: TsNode | undefined; readonly list: readonly TsNode[]; find(attr: string): number } {
    const { K, file } = this;
    const object = el.call.arguments.find((a) => a.kind === K.ObjectLiteralExpression);
    const list: TsNode[] = [];
    object?.forEachChild((p) => { list.push(p); });
    return { object, list, find: (attr) => list.findIndex((p) => { const n = this.nameOf(p); return n !== undefined && plain(n.getText(file)) === plain(attr); }) };
  }
  private nameOf(p: TsNode): TsNode | undefined {
    const { K } = this;
    return p.kind === K.PropertyAssignment || p.kind === K.ShorthandPropertyAssignment || p.kind === K.MethodDeclaration ? (p as Named).name : undefined;
  }

  /** Give a prop, or the argument that stands for it (`img(src, alt)`), another value. */
  set(el: RenderElement, attr: string, value: string, placeholder?: string): Edits {
    const node = el.attrs.get(attr)?.node;
    if (node !== undefined && el.call.arguments.includes(node)) return [this.replace(node, value, placeholder)];
    const { list, find } = this.properties(el);
    const property = list[find(attr)];
    if (property === undefined || property !== node || property.kind !== this.K.PropertyAssignment) return undefined;
    return [this.replace((property as Named).initializer!, value, placeholder)];
  }

  /** Give another event the same handler. */
  also(el: RenderElement, attr: string, on: string): Edits {
    const { list, find } = this.properties(el);
    const property = list[find(attr)] as Named | undefined;
    if (property?.kind !== this.K.PropertyAssignment || el.attrs.has(on)) return undefined;
    const handler = this.text_(property.initializer!);
    return handler.length > 120 || handler.includes("\n") ? undefined : [this.edit(property.end, property.end, `, ${on}: ${handler}`)];
  }

  /** Move focus between an element's items with the arrow keys. */
  arrows(el: RenderElement, role: string, next: readonly string[], previous: readonly string[]): Edits {
    const queryAll = this.use("queryAll", this.text_(el.call.expression));
    if (queryAll === undefined) return undefined;
    const indent = this.indent(el.call.getStart(this.file));
    const is = (keys: readonly string[]): string => keys.map((k) => `e.key === "${k}"`).join(" || ");
    const lines = [
      "(e) => {",
      `  const found = ${queryAll.name}('[role="${role}"]', e.currentTarget);`,
      `  const step = ${is(next)} ? 1 : ${is(previous)} ? -1 : 0;`,
      "  if (step === 0 || !found.ok) return;",
      "  e.preventDefault();",
      "  const items = found.value.filter((item) => item instanceof HTMLElement);",
      "  items.at((items.findIndex((item) => item === document.activeElement) + step) % items.length)?.focus();",
      "}",
    ];
    const props = this.prop(el, { title: "", applicability: "needs-input", add: [["onkeydown", lines.join(`\n${indent}`)]] });
    return props === undefined ? undefined : [...queryAll.edits, ...props];
  }

  /** Replace `el.addEventListener("click", f)` in an element's callback with `onclick: f`. */
  own(el: RenderElement, add: CallNode, type: string): Edits {
    const fn = this.children(el);
    const s = this.statement(add);
    const [, handler, options] = add.arguments;
    const [param] = fn?.parameters ?? [];
    if (fn === undefined || s === undefined || s.parent !== fn.body || handler === undefined || options !== undefined || param === undefined || el.attrs.has(`on${type}`)) return undefined;
    const name = this.text_((param as Named).name);
    if (this.text_(add.expression) !== `${name}.addEventListener`) return undefined;
    const props = this.prop(el, { title: "", applicability: "needs-input", add: [[`on${type}`, this.text_(handler)]] });
    if (props === undefined) return undefined;
    const others = this.text_(fn.body).match(new RegExp(`(?<![\\w$.])${name.replace(/\$/g, "\\$&")}(?![\\w$])`, "g"))?.length ?? 0;
    return [...props, ...(others === 1 && fn.parameters.length === 1 ? [this.edit(param.getStart(this.file), param.end, "")] : []), this.cut(s)];
  }

  /** Give the `:focus` rule that removes the outline one that shows. */
  outline(el: RenderElement): Edits {
    const node = el.text?.node;
    if (node === undefined || !el.call.arguments.includes(node)) return undefined;
    const m = /:focus(?!-within)[^{}]*\{[^{}]*?(?<=[{;\s])(outline(?:-style|-width)?\s*:\s*(?:none|0(?:px)?))(?=\s*(?:;|!|\}))/d.exec(this.text_(node));
    const at = m?.indices?.[1];
    if (at === undefined) return undefined;
    const start = node.getStart(this.file);
    return [this.edit(start + at[0], start + at[1], "outline: 2px solid currentColor")];
  }

  /** Give a color in an element's `style` another value. */
  color(el: RenderElement, value: string): Edits {
    const style = el.attrs.get("style")?.value;
    const property = style?.k === "obj" ? style.props.get("color")?.node as Named | undefined : undefined;
    if (property?.kind !== this.K.PropertyAssignment || property.getStart(this.file) < el.call.getStart(this.file) || property.end > el.call.end) return undefined;
    return [this.replace(property.initializer!, JSON.stringify(value))];
  }

  /** Take a property out of an element's `style`, and the `style` with it when nothing else is in it. */
  unstyle(el: RenderElement, name: string): Edits {
    const { K } = this;
    const style = el.attrs.get("style");
    const property = style?.value.k === "obj" ? style.value.props.get(name)?.node : undefined;
    const object = property?.parent as (TsNode & { readonly properties: readonly TsNode[] }) | undefined;
    if (property?.kind !== K.PropertyAssignment || object?.kind !== K.ObjectLiteralExpression || property.getStart(this.file) < el.call.getStart(this.file) || property.end > el.call.end) return undefined;
    if (object.properties.length === 1) return this.prop(el, { title: "", applicability: "needs-input", remove: "style" });
    const i = object.properties.indexOf(property);
    return [i > 0 ? this.edit(object.properties[i - 1]!.end, property.end, "") : this.edit(property.getStart(this.file), object.properties[1]!.getStart(this.file), "")];
  }

  /** Write a remedy into an element's call; undefined when the source doesn't spell the props out there. */
  prop(el: RenderElement, remedy: Remedy): Edits {
    const { file, K } = this;
    const args = el.call.arguments;
    const { object, list: properties, find } = this.properties(el);

    if ("add" in remedy) {
      // One that is there already, or may come with a spread, is wrong in a way more props don't settle
      if (el.open || remedy.add.some(([prop]) => el.attrs.has(plain(prop)) || [...el.attrs.keys()].some((a) => plain(a) === plain(prop)))) return undefined;
      const text = remedy.add.map(([prop, value]) => `${prop}: ${value}`).join(", ");
      const insert = (at: number, before: string, after: string): readonly CheckEdit[] => [this.edit(at, at, before + text + after, remedy.placeholder)];
      const last = properties[properties.length - 1];
      if (last !== undefined) return insert(last.end, ", ", "");
      if (object !== undefined) return [this.replace(object, `{ ${text} }`, remedy.placeholder)];
      const [first] = args;
      if (first === undefined) return insert(el.call.end - 1, "{ ", " }");
      if ((first.kind === K.ArrowFunction || first.kind === K.FunctionExpression) && el.text === undefined) return insert(first.getStart(file), "{ ", " }, ");
      // a(href, text) and img(src, alt): the props come after both
      const before = el.tag === "html:a" || el.tag === "html:img" ? args[1] : first;
      return before !== undefined && el.text !== undefined ? insert(before.end, ", { ", " }") : undefined;
    }

    const property = properties[find("remove" in remedy ? remedy.remove : remedy.rename)];
    if (property === undefined) return undefined;
    if ("rename" in remedy) {
      const name = this.nameOf(property)!;
      if (find(remedy.to) !== -1 || el.onclick !== undefined) return undefined;
      return [this.replace(name, property.kind === K.ShorthandPropertyAssignment ? `${remedy.to}: ${this.text_(name)}` : remedy.to)];
    }
    return properties.length > 1 ? [this.takeOut(property, properties)] : [this.replace(object!, "{}")];
  }

  // ── Fixes for the rules about when code runs, and about a page's listeners ─

  /** W101: own a top-level effect. */
  owned(call: CallNode): readonly CheckFix[] {
    const used = this.use("root");
    if (used === undefined) return [];
    const start = call.getStart(this.file);
    return fix("Own it with root(), for as long as the page is open", "needs-input", [...used.edits, this.edit(start, start, `${used.name}(() => `), this.edit(call.end, call.end, ")")]);
  }

  /** W103: put a top-level element in a component. */
  component(call: CallNode): readonly CheckFix[] {
    const s = this.statement(call);
    if (s?.parent?.kind !== this.K.SourceFile) return [];
    const name = this.fresh("App");
    const start = s.getStart(this.file);
    return fix(`Put it in a component, to pass to mount()`, "needs-input", [this.edit(start, start, `export function ${name}() {\n  `, name), this.edit(s.end, s.end, "\n}")]);
  }

  /** W106: read what an effect writes without depending on it: a signal, or a key of a store. */
  peeked(what: string, signal: boolean, reads: readonly TsNode[], change: TsNode | undefined): readonly CheckFix[] {
    const { K } = this;
    const untrack = signal ? undefined : this.use("untrack");
    if (!signal && untrack === undefined) return [];
    const once = signal ? `${what}.peek()` : `${untrack!.name}(() => ${what})`;
    const edits = reads.map((r) => this.replace(r, once));
    if (change !== undefined) {
      const whole = change.parent as TsNode & { readonly operatorToken?: TsNode; readonly left?: TsNode; readonly right?: TsNode; readonly operator?: number } | undefined;
      if (whole?.right !== undefined && whole.operatorToken !== undefined) {
        const operator = this.text_(whole.operatorToken).slice(0, -1);
        const right = this.text_(whole.right);
        edits.push(this.edit(whole.operatorToken.getStart(this.file), whole.right.end, `= ${once} ${operator} ${/^[\w$."']+$/.test(right) ? right : `(${right})`}`));
      } else if (whole?.operator !== undefined && this.statement(whole) !== undefined) {
        edits.push(this.replace(whole, `${this.text_(change)} = ${once} ${whole.operator === K.PlusPlusToken ? "+" : "-"} 1`));
      } else return [];
    }
    return edits.length === 0 ? [] : fix(`Read it with ${signal ? once : "untrack()"}, so the effect doesn't depend on it`, "needs-input", [...(untrack?.edits ?? []), ...edits]);
  }

  /** W109: look at a Result. */
  handled(result: TsNode): readonly CheckFix[] {
    const { K } = this;
    let whole = result;
    let awaited = false;
    while (whole.parent?.kind === K.AwaitExpression || whole.parent?.kind === K.VoidExpression || whole.parent?.kind === K.ParenthesizedExpression) {
      whole = whole.parent;
      awaited ||= whole.kind === K.AwaitExpression;
    }
    const s = this.statement(whole);
    if (s === undefined) return [];
    const name = this.fresh("result");
    const start = s.getStart(this.file);
    return fix("Handle its error", "needs-input", [
      this.edit(start, result.getStart(this.file), `const ${name} = ${awaited ? "await " : ""}`),
      this.edit(result.end, s.end, `;\n${this.indent(start)}if (!${name}.ok) console.error(${name}.error);`),
    ]);
  }

  /** W110: return the error. */
  returned(node: TsNode): readonly CheckFix[] {
    const { K } = this;
    const { expression } = node as TsNode & { readonly expression?: TsNode };
    let fn = node.parent;
    while (fn !== undefined && !this.isFunction(fn) && fn.kind !== K.FunctionDeclaration) {
      if (fn.kind === K.MethodDeclaration || fn.kind === K.Constructor || fn.kind === K.GetAccessor || fn.kind === K.SetAccessor || fn.kind === K.TryStatement) return [];
      fn = fn.parent;
    }
    const returns = (fn as (TsNode & { readonly type?: TsNode; readonly asteriskToken?: TsNode }) | undefined);
    if (expression === undefined || returns === undefined || returns.asteriskToken !== undefined || (returns.type !== undefined && !/\bResult\b/.test(this.text_(returns.type)))) return [];
    const used = this.use("err");
    if (used === undefined) return [];
    return fix("Return it with err(...)", "needs-input", [...used.edits, this.edit(node.getStart(this.file), expression.getStart(this.file), `return ${used.name}(`), this.edit(expression.end, expression.end, ")")]);
  }

  /** W111: `tryCatch()` or `tryAsync()` in place of `try`. */
  caught(node: TsNode): readonly CheckFix[] {
    const { K } = this;
    const { tryBlock, catchClause, finallyBlock } = node as TsNode & { readonly tryBlock: TsNode; readonly catchClause?: TsNode & { readonly block: TsNode & { readonly statements?: readonly TsNode[] }; readonly variableDeclaration?: Named }; readonly finallyBlock?: TsNode };
    if (catchClause === undefined || finallyBlock !== undefined || (node.parent?.kind !== K.Block && node.parent?.kind !== K.SourceFile)) return [];
    let waits = false;
    const leaves = (n: TsNode): boolean => {
      if (n.kind === K.ReturnStatement || n.kind === K.BreakStatement || n.kind === K.ContinueStatement) return true;
      if (n.kind === K.AwaitExpression) waits = true;
      return !this.isFunction(n) && n.forEachChild((c) => (leaves(c) ? true : undefined)) === true;
    };
    if (leaves(tryBlock)) return [];
    const used = this.use(waits ? "tryAsync" : "tryCatch");
    if (used === undefined) return [];
    const name = this.fresh("result");
    const { block, variableDeclaration } = catchClause;
    const statements = block.statements ?? [];
    const variable = variableDeclaration !== undefined ? this.text_(variableDeclaration.name) : undefined;
    const start = block.getStart(this.file);
    const inner = variable === undefined || statements.length === 0 ? "" : ` const ${variable} = ${name}.error;`;
    return fix(`Use ${used.name}()`, "needs-input", [
      ...used.edits,
      this.edit(node.getStart(this.file), tryBlock.getStart(this.file), `const ${name} = ${waits ? "await " : ""}${used.name}(${waits ? "async " : ""}() => `),
      this.edit(tryBlock.end, start + 1, `);\n${this.indent(node.getStart(this.file))}if (!${name}.ok) {${inner}${statements.length === 0 ? ` console.error(${name}.error); ` : ""}`),
    ]);
  }

  /** W121: remove a page's listener with the component. */
  removed(call: CallNode, component: TsNode): readonly CheckFix[] {
    const s = this.statement(call);
    const [type, handler, options] = call.arguments;
    let fn = call.parent;
    while (fn !== undefined && !this.isFunction(fn) && fn.kind !== this.K.FunctionDeclaration) fn = fn.parent;
    const used = this.use("onCleanup");
    if (s === undefined || fn !== component || type === undefined || handler === undefined || options !== undefined || used === undefined) return [];
    const indent = this.indent(s.getStart(this.file));
    if (handler.kind === this.K.Identifier) {
      const remove = this.text_(call.expression).replace("addEventListener", "removeEventListener");
      return fix("Remove it with the component", "safe", [...used.edits, this.edit(s.end, s.end, `\n${indent}${used.name}(() => ${remove}(${this.text_(type)}, ${this.text_(handler)}));`)]);
    }
    const name = this.fresh("listening");
    const start = s.getStart(this.file);
    return fix("Remove it with the component", "safe", [
      ...used.edits, this.edit(start, start, `const ${name} = new AbortController();\n${indent}`),
      this.edit(handler.end, handler.end, `, { signal: ${name}.signal }`),
      this.edit(s.end, s.end, `\n${indent}${used.name}(() => ${name}.abort());`),
    ]);
  }

  /** W246: ask for a modifier with a one-character shortcut. */
  chord(handler: TsNode, key: string): readonly CheckFix[] {
    const tests: { readonly node: TsNode; readonly event: string }[] = [];
    const visit = (n: TsNode): void => {
      const m = n.kind === this.K.BinaryExpression ? /^([\w$]+)\.key\s*===?\s*(["'`])(.)\2$/u.exec(this.text_(n)) : null;
      if (m?.[3] === key) tests.push({ node: n, event: m[1]! });
      n.forEachChild(visit);
    };
    visit(handler);
    const [test, ...more] = tests;
    if (test === undefined || more.length > 0) return [];
    const start = test.node.getStart(this.file);
    return fix(`Ask for Ctrl or ⌘ with "${key}"`, "needs-input", [this.edit(start, start, `(${test.event}.ctrlKey || ${test.event}.metaKey) && `)]);
  }

  /** P301: keep the property. */
  kept(node: TsNode, target: TsNode): readonly CheckFix[] {
    return this.statement(node) === undefined ? [] : fix("Set it to undefined", "needs-input", [this.replace(node, `${this.text_(target)} = undefined`)]);
  }

  /** P302: read once before the loop. */
  hoisted(scope: TsNode, reads: readonly TsNode[], read: string, local: string): readonly CheckFix[] {
    const { K } = this;
    const name = this.fresh(local);
    let s = scope;
    while (s.parent !== undefined && s.parent.kind !== K.Block && s.parent.kind !== K.SourceFile) {
      const whole = this.bodyOf(s);
      if (whole !== undefined) {
        const start = s.getStart(this.file);
        return fix("Read it once, before", "safe", [this.edit(start, start, `{ const ${name} = ${read}; return `), ...reads.map((r) => this.replace(r, name)), this.edit(s.end, s.end, "; }")]);
      }
      if (this.isFunction(s.parent) || s.parent.kind === K.LabeledStatement || s.parent.kind === K.IfStatement) return [];
      s = s.parent;
    }
    const start = s.getStart(this.file);
    return fix("Read it once, before", "safe", [this.edit(start, start, `const ${name} = ${read};\n${this.indent(start)}`), ...reads.map((r) => this.replace(r, name))]);
  }
}

// =============================================================================
// Many fixes at once
// =============================================================================

/** A change that imports a name from Fia: the name in an import that is there, or a new import. */
export const IMPORT_EDIT = /^(?:, [\w$]+|import \{[^}]*\} from "[^"]+";\n)$/;

const isBefore = (line: number, column: number, otherLine: number, otherColumn: number): boolean => line < otherLine || (line === otherLine && column < otherColumn);
/** Two changes that can't both be made: they meet, and aren't two imports. */
const clash = (a: CheckEdit, b: CheckEdit): boolean =>
  !isBefore(b.endLine, b.endColumn, a.line, a.column) && !isBefore(a.endLine, a.endColumn, b.line, b.column) && !(IMPORT_EDIT.test(a.text) && IMPORT_EDIT.test(b.text));
const same = (a: CheckEdit, b: CheckEdit): boolean =>
  a.text === b.text && a.line === b.line && a.column === b.column && a.endLine === b.endLine && a.endColumn === b.endColumn;
const declared = (edits: readonly CheckEdit[]): readonly string[] => edits.flatMap((e) => [...e.text.matchAll(/\bconst ([\w$]+)/g)].map((m) => m[1]!));

/**
 * Every fix of one file's problems that needs nobody's judgement, one for each
 * problem, and how many that is. A fix is made whole or not at all: one that
 * meets an earlier fix, or declares the same name, waits for the next check.
 */
export function mergeSafeFixes(problems: readonly { readonly fixes?: readonly CheckFix[] }[]): { readonly edits: readonly CheckEdit[]; readonly count: number } {
  const kept: CheckEdit[] = [];
  const names = new Set<string>();
  let count = 0;
  for (const problem of problems) {
    const safe = problem.fixes?.find((f) => f.applicability === "safe");
    if (safe === undefined) continue;
    // Two fixes may need the same import, or ask for the same prop
    const edits = safe.edits.filter((e) => !kept.some((k) => same(k, e)));
    const declares = declared(edits);
    if (declares.some((n) => names.has(n)) || edits.some((e) => kept.some((k) => clash(k, e)))) continue;
    kept.push(...edits);
    for (const n of declares) names.add(n);
    count++;
  }
  return { edits: kept.sort((a, b) => a.line - b.line || a.column - b.column), count };
}
