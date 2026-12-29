/**
 * W106: an effect that writes what it has read in the same run, so that it
 * runs itself again. The effect is followed in the order its code runs, with
 * the functions it calls and the callbacks those call at once, keeping what it
 * has read by each point: signals, and what is in a store.
 *
 * Which signal or store an expression stands for is worked out from the source
 * ({@link Thing}): through `const` names, parameters, and what a function
 * returned. Where two expressions may stand for the same one and the source
 * doesn't say so, they don't.
 */

import type { TsNode, TsSyntaxKind } from "./analyzer";
import type { BindingNode, CallNode, Env, FnNode, Frame, Interpreter, PatternNode, TreeFile, Value } from "./render-tree";
import { INLINE, ITERATING, MUTATORS, UNKNOWN, UNTRACKED, alternatives, declKey, truthy } from "./render-tree";
import type { PlacedFinding, Spot } from "./tree-rules";
import { writerOf } from "./fixes";

interface BinaryNode extends TsNode { readonly left: TsNode; readonly operatorToken: TsNode; readonly right: TsNode }
interface UnaryNode extends TsNode { readonly operand: TsNode; readonly operator: number }
interface ExpressionHolder extends TsNode { readonly expression: TsNode }
interface AccessNode extends TsNode { readonly expression: TsNode; readonly name: TsNode }
interface ElementAccessNode extends TsNode { readonly expression: TsNode; readonly argumentExpression: TsNode }
interface IfNode extends TsNode { readonly expression: TsNode; readonly thenStatement: TsNode; readonly elseStatement?: TsNode }
interface ConditionalNode extends TsNode { readonly condition: TsNode; readonly whenTrue: TsNode; readonly whenFalse: TsNode }
interface LoopNode extends TsNode { readonly initializer?: TsNode; readonly condition?: TsNode; readonly incrementor?: TsNode; readonly expression?: TsNode; readonly statement: TsNode }
interface ListNode extends TsNode { readonly declarations: readonly BindingNode[] }
interface TryNode extends TsNode { readonly tryBlock: TsNode; readonly catchClause?: TsNode; readonly finallyBlock?: TsNode }
interface SwitchNode extends TsNode { readonly expression: TsNode; readonly caseBlock: TsNode }
interface JumpNode extends TsNode { readonly label?: TsNode }
interface ObjectNode extends TsNode { readonly properties: readonly (BindingNode & { readonly expression?: TsNode })[] }
interface ArrayNode extends TsNode { readonly elements: readonly TsNode[] }
interface GeneratorNode extends TsNode { readonly asteriskToken?: TsNode }

/** A function an effect may call, and what the names around it stand for. */
interface Fn { readonly file: TreeFile; readonly node: FnNode; readonly env: Env | undefined; readonly self: Thing | undefined; /** The run that made it, when that was seen. */ readonly out?: Run | undefined }

/** One run of a function. A function that runs in its own callback has several, each with its own names. */
interface Run {
  readonly node: FnNode;
  /** The run of the function it is written in. */
  readonly out: Run | undefined;
  /** How many runs of the same function it is in. */
  readonly nth: number;
  /** What its parameters and the items of its loops stand for. */
  readonly bound: Map<TsNode, Thing>;
}

/** What an expression stands for while an effect runs. */
interface Thing {
  /** The same for two expressions that certainly stand for the same thing. */
  readonly key: string;
  /** The variables and properties it was reached through: with another value in one of them, it is another thing. */
  readonly through: ReadonlySet<string>;
  /** Those that had to keep their value since a name was given to it. */
  readonly since: ReadonlySet<string>;
  /** Whether a variable that gets other values is among them. */
  readonly loose: boolean;
  /** Whether it is something else's name: `const n = count`. */
  readonly alias: boolean;
  readonly value: Value;
  readonly fn?: Fn;
  /** The properties of an object literal. */
  readonly props?: ReadonlyMap<string, Thing>;
}

/** Where something is read or written. */
interface Site extends Spot {
  /** What that is, as written: `count`, `store.name`, `store.rows`. */
  readonly what: TsNode;
  /** How: through a signal, a property of a store, or a store's list as a whole. */
  readonly as: "signal" | "key" | "list";
  /** Whether the same expression does both: `count.value += 1`. */
  readonly both: boolean;
  /** The calls that led to it, innermost first. */
  readonly calls: readonly Spot[];
}

/** A write to something the effect has read. */
interface Rerun {
  /** The same for writes of the same thing: a function that is called twice makes two. */
  readonly key: string;
  readonly write: Site;
  readonly read: Site;
  /** Every read of it that was seen. */
  readonly reads: readonly Site[];
}

interface Known { readonly site: Site; readonly through: ReadonlySet<string> }
/** What an effect has read by some point of a run; undefined where no run gets to. */
type State = {
  readonly reads: ReadonlyMap<string, Known>;
  /** The variables and properties that got another value. */
  readonly changed: ReadonlySet<string>;
  /** Whether a read still subscribes: not after an `await`, or in `untrack()`. */
  readonly tracked: boolean;
} | undefined;

/** Where the jumps out of a loop, a `switch` or a labelled statement land. */
interface Target { readonly kind: "loop" | "switch" | "label"; ends: State; next: State }
/** A `try` that is running: what has been read where it may throw, and where it is left by a jump. */
interface Try { /** How many jump targets are outside it. */ readonly outside: number; thrown: State; left: State }
/** A function that is running. */
interface Running {
  readonly run: Run | undefined;
  readonly env: Env | undefined;
  readonly self: Thing | undefined;
  readonly calls: readonly Spot[];
  /** The same, with the function each runs. */
  readonly frame: Frame | undefined;
  /** How many jump targets and `try`s are outside it. */
  readonly targets: number;
  readonly tries: number;
  returns: State;
}

const NONE: ReadonlySet<string> = new Set();
/** How many calls of one effect are followed. */
const MAX_CALLS = 2_000;
/** How deep a call in a call is followed. */
const MAX_DEPTH = 40;
/** Methods that read a list to its end; those with a callback are in `ITERATING`. */
const WHOLE = new Set(["join", "slice", "concat", "includes", "indexOf", "lastIndexOf", "toSorted", "toReversed", "toSpliced", "with", "flat", "toString"]);
/** Functions of the library that read every property of their argument. */
const READS_ALL = /^(?:JSON\.stringify|Object\.(?:values|entries)|Array\.from)$/;
/** List methods that give one of its items. */
const ITEM_OF = new Set(["find", "findLast", "at", "pop", "shift"]);
/** Of the methods that change a list, those that change its length, */
const RESIZES = new Set(["push", "pop", "shift", "unshift", "splice"]);
/** and those that put something else where an item was. */
const REPLACES = new Set(["shift", "unshift", "splice", "sort", "reverse", "fill", "copyWithin"]);

const union = (a: ReadonlySet<string>, b: ReadonlySet<string>): ReadonlySet<string> => (a.size === 0 ? b : b.size === 0 || a === b ? a : new Set([...a, ...b]));
const meet = (a: ReadonlySet<string>, b: ReadonlySet<string>): boolean => { for (const k of a) if (b.has(k)) return true; return false; };

/** Added to the names of the `nth` run of a function in itself. */
const marked = (nth: number): string => (nth === 0 ? "" : `'${nth}`);

function join(a: State, b: State): State {
  if (a === undefined || a === b) return b;
  if (b === undefined) return a;
  return { reads: a.reads === b.reads ? a.reads : new Map([...b.reads, ...a.reads]), changed: union(a.changed, b.changed), tracked: a.tracked || b.tracked };
}

export class Order {
  private readonly interpreter: Interpreter;
  private readonly K: TsSyntaxKind;
  private readonly shortCircuit: ReadonlySet<number>;
  /** The variables a file gives another value somewhere. */
  private readonly reassigned = new Map<TreeFile, ReadonlySet<TsNode>>();
  private readonly envs = new Map<Env, number>();
  /** The signals of the file that is checked, where the compiler was asked: `x` in `x.value`, `x()`. */
  private readonly isSignal: (access: TsNode) => boolean;

  // While one effect is followed
  private targets: Target[] = [];
  private tries: Try[] = [];
  private here: Running = { run: undefined, env: undefined, self: undefined, calls: [], frame: undefined, targets: 0, tries: 0, returns: undefined };
  /** What the names outside every run stand for. */
  private bound = new Map<TsNode, Thing>();
  /** The runs of each function that haven't ended, outermost first, and the last one that has. */
  private readonly live = new Map<TsNode, Run[]>();
  private readonly ended = new Map<TsNode, Run>();
  private unsure = 0;
  /** The calls that led to the declaration of what a name stands for. */
  private readonly madeIn = new Map<string, readonly Spot[]>();
  private calls = 0;
  private found = new Map<string, { readonly key: string; readonly on: string; readonly write: Site; readonly read: Site }>();
  private seen = new Map<string, Site[]>();

  constructor(interpreter: Interpreter, isSignal: (access: TsNode) => boolean) {
    this.interpreter = interpreter;
    this.isSignal = isSignal;
    const { K } = interpreter;
    this.K = K;
    this.shortCircuit = new Set([K.AmpersandAmpersandToken, K.BarBarToken, K.QuestionQuestionToken, K.AmpersandAmpersandEqualsToken, K.BarBarEqualsToken, K.QuestionQuestionEqualsToken]);
  }

  /** The function an effect is given: written in the call, or by name. */
  effectOf(file: TreeFile, call: CallNode): { readonly file: TreeFile; readonly node: FnNode } | undefined {
    this.start();
    const [arg] = call.arguments;
    return arg === undefined ? undefined : this.functionAt(file, arg);
  }

  /** The writes an effect makes to what it has already read in the same run. */
  reruns(file: TreeFile, call: CallNode): readonly Rerun[] {
    this.start();
    const [arg] = call.arguments;
    const fn = arg !== undefined ? this.functionAt(file, arg) : undefined;
    if (fn === undefined) return [];
    this.enter(fn, [], undefined, { reads: new Map(), changed: NONE, tracked: true });
    return [...this.found.values()].map(({ key, on, write, read }) => ({ key, write, read, reads: this.seen.get(on) ?? [read] }));
  }

  private start(): void {
    this.targets = [];
    this.tries = [];
    this.here = { run: undefined, env: undefined, self: undefined, calls: [], frame: undefined, targets: 0, tries: 0, returns: undefined };
    this.bound = new Map();
    this.live.clear();
    this.ended.clear();
    this.madeIn.clear();
    this.calls = 0;
    this.found = new Map();
    this.seen = new Map();
  }

  // ── What an expression stands for ──────────────────────────────────────────

  /** An expression without the parts that only matter to the types. */
  private bare(n: TsNode): TsNode {
    const { K } = this;
    let node = n;
    while (node.kind === K.ParenthesizedExpression || node.kind === K.AsExpression || node.kind === K.NonNullExpression || node.kind === K.SatisfiesExpression) node = (node as ExpressionHolder).expression;
    return node;
  }
  private isAccess(n: TsNode): n is ExpressionHolder { return n.kind === this.K.PropertyAccessExpression || n.kind === this.K.ElementAccessExpression; }
  private isAssignment(op: number): boolean { const { K } = this; return op === K.EqualsToken || (op >= K.FirstCompoundAssignment && op <= K.LastCompoundAssignment); }
  private isStep(n: TsNode): n is UnaryNode {
    const { K } = this;
    return (n.kind === K.PrefixUnaryExpression || n.kind === K.PostfixUnaryExpression) && ((n as UnaryNode).operator === K.PlusPlusToken || (n as UnaryNode).operator === K.MinusMinusToken);
  }
  private keyOf(file: TreeFile, node: TsNode): string { return `${file.file.fileName}:${declKey(file.file, node)}`; }

  /**
   * The run a name belongs to, or a function or an object that is written in
   * one: undefined outside every run, "unsure" when several go on and the
   * source doesn't say which.
   */
  private runOf(node: TsNode): Run | "unsure" | undefined {
    let owner = node.parent;
    while (owner !== undefined && !this.interpreter.isFunction(owner)) owner = owner.parent;
    if (owner === undefined) return undefined;
    for (let r = this.here.run; r !== undefined; r = r.out) if (r.node === owner) return r;
    const live = this.live.get(owner);
    if (live === undefined || live.length === 0) return this.ended.get(owner);
    return live.length === 1 ? live[0] : "unsure";
  }
  /** What tells the names of a run from those of the runs it is in. */
  private mark(run: Run | "unsure" | undefined): string {
    return run === undefined || run === "unsure" ? "" : marked(run.nth);
  }
  /** The key of a name, or of a function or an object that is written, in the run it belongs to. */
  private ownKey(file: TreeFile, node: TsNode): string { return this.keyOf(file, node) + this.mark(this.runOf(node)); }
  private boundOf(node: TsNode): Map<TsNode, Thing> {
    const run = this.runOf(node);
    return run === undefined || run === "unsure" ? this.bound : run.bound;
  }

  /** Whether some code gives a variable another value. */
  private isReassigned(file: TreeFile, decl: TsNode): boolean {
    let all = this.reassigned.get(file);
    if (all === undefined) {
      const { K } = this;
      const found = new Set<TsNode>();
      const target = (n: TsNode): void => {
        const t = this.bare(n);
        if (t.kind === K.Identifier) {
          const to = this.interpreter.declarationOf(file, t);
          if (to !== undefined) found.add(to);
        } else if (!this.isAccess(t)) t.forEachChild(target);
      };
      const visit = (n: TsNode): void => {
        if (n.kind === K.BinaryExpression && this.isAssignment((n as BinaryNode).operatorToken.kind)) target((n as BinaryNode).left);
        else if (this.isStep(n)) target(n.operand);
        else if ((n.kind === K.ForOfStatement || n.kind === K.ForInStatement) && (n as LoopNode).initializer?.kind !== K.VariableDeclarationList) target((n as LoopNode).initializer!);
        n.forEachChild(visit);
      };
      file.file.forEachChild(visit);
      this.reassigned.set(file, (all = found));
    }
    return all.has(decl);
  }

  private thing(key: string, value: Value, more: Partial<Thing> = {}): Thing {
    return { key, through: NONE, since: NONE, loose: false, alias: false, value, ...more };
  }

  /** What `n` stands for, when reading it again gives the same thing unless a variable or property in it changed. */
  private at(file: TreeFile, n: TsNode): Thing | undefined {
    const { K } = this;
    const node = this.bare(n);
    if (this.interpreter.isFunction(node)) {
      const fn: Fn = { file, node, env: this.here.env, self: this.here.self, out: this.here.run };
      return this.thing(this.ownKey(file, node), { k: "fn", fn: { file, node, env: this.here.env } }, { fn });
    }
    switch (node.kind) {
      case K.Identifier: {
        const decl = this.interpreter.declarationOf(file, node);
        return decl === undefined ? this.thing(`~${node.getText(file.file)}`, UNKNOWN) : this.named(file, decl);
      }
      case K.ThisKeyword: return this.here.self ?? this.thing("this", UNKNOWN);
      case K.StringLiteral: case K.NoSubstitutionTemplateLiteral: case K.NumericLiteral:
      case K.TrueKeyword: case K.FalseKeyword: case K.NullKeyword:
        return this.thing(`=${node.getText(file.file)}`, this.interpreter.valueAt(file, node));
      case K.PropertyAccessExpression: {
        const object = this.at(file, (node as AccessNode).expression);
        return object && this.member(object, (node as AccessNode).name.getText(file.file), file, node);
      }
      case K.ElementAccessExpression: {
        const { expression, argumentExpression } = node as ElementAccessNode;
        const object = this.at(file, expression);
        const index = object && this.at(file, argumentExpression);
        return index && this.member(object, this.indexOf(file, argumentExpression, index), file, node, index);
      }
      case K.ObjectLiteralExpression: {
        const props = new Map<string, Thing>();
        for (const p of (node as ObjectNode).properties) {
          const name = p.name?.getText(file.file).replace(/^(["'])(.*)\1$/, "$2");
          const to = p.kind === K.PropertyAssignment ? p.initializer : p.kind === K.ShorthandPropertyAssignment ? p.name : p;
          const held = name !== undefined && to !== undefined ? this.at(file, to) : undefined;
          if (held !== undefined && !held.loose) props.set(name!, this.aliased(held));
          else if (name === undefined) props.clear(); // what a spread has comes after these
        }
        return this.thing(this.ownKey(file, node), UNKNOWN, { props });
      }
      case K.BinaryExpression: {
        const { left, operatorToken, right } = node as BinaryNode;
        if (this.isAssignment(operatorToken.kind)) return undefined;
        return this.madeOf(operatorToken.getText(file.file), [this.at(file, left), this.at(file, right)]);
      }
      case K.PrefixUnaryExpression:
        return this.isStep(node) ? undefined : this.madeOf(String((node as UnaryNode).operator), [this.at(file, (node as UnaryNode).operand)]);
      default: return undefined;
    }
  }

  private madeOf(how: string, parts: readonly (Thing | undefined)[]): Thing | undefined {
    let through = NONE;
    let since = NONE;
    for (const p of parts) {
      if (p === undefined) return undefined;
      through = union(union(through, p.through), new Set([p.key]));
      since = union(since, p.since);
    }
    return this.thing(`(${parts.map((p) => p!.key).join(` ${how} `)})`, UNKNOWN, { through, since, loose: parts.some((p) => p!.loose) });
  }

  /** The property an index names: `0` and `name` as themselves, anything else in brackets. */
  private indexOf(file: TreeFile, node: TsNode, index: Thing): string {
    const n = this.bare(node);
    const { K } = this;
    return n.kind === K.StringLiteral || n.kind === K.NoSubstitutionTemplateLiteral ? n.getText(file.file).slice(1, -1) : n.kind === K.NumericLiteral ? n.getText(file.file) : `[${index.key}]`;
  }

  /** `object.name`. */
  private member(object: Thing, name: string, file: TreeFile, node: TsNode, index?: Thing): Thing {
    const held = object.props?.get(name);
    if (held !== undefined) return held;
    const fixed = !name.startsWith("[");
    const value = this.interpreter.part(object.value, fixed ? name : undefined, file, node);
    const isItem = !fixed || /^\d+$/.test(name);
    const reached = {
      through: new Set([...object.through, object.key, ...(isItem ? [`${object.key}.[]`] : []), ...(index !== undefined ? [...index.through, index.key] : [])]),
      since: index === undefined ? object.since : union(object.since, index.since),
      loose: object.loose || index?.loose === true,
    };
    const fn = value.k === "fn" ? { fn: { ...value.fn, self: object } } : {};
    // { count }.count is that signal, but what a signal or a store holds may be replaced
    const kept = value.id !== undefined && object.value.k !== "sig" && object.value.store === undefined;
    return kept ? this.thing(`#${value.id}${/'\d+$/.exec(object.key)?.[0] ?? ""}`, value) : this.thing(`${object.key}.${name}`, value, { ...reached, ...fn });
  }

  /** `t`, by another name: it stays the same thing when what it was reached through changes. */
  private aliased(t: Thing): Thing {
    return { ...t, since: union(t.since, t.through), alias: true };
  }

  /** What a variable, a parameter or a function stands for. */
  private named(file: TreeFile, decl: TsNode): Thing {
    const { interpreter } = this;
    const run = this.runOf(decl);
    const bound = run === "unsure" ? undefined : (run?.bound ?? this.bound).get(decl);
    if (bound !== undefined) return bound;
    const { env, self } = this.here;
    const holder = env?.holder(decl);
    if (holder !== undefined) {
      // A name around a function that another one returned: another call has another
      let n = this.envs.get(holder);
      if (n === undefined) this.envs.set(holder, (n = this.envs.size));
      const value = holder.get(decl)!;
      const fn = value.k === "fn" ? { fn: { ...value.fn, self: undefined } } : {};
      if (value.id !== undefined) return this.thing(`#${value.id}`, value, fn);
      const key = `${this.keyOf(file, decl)}@${n}`;
      if (!holder.many) return this.thing(key, value, fn);
      // cells[0].read() and cells[1].write(1): each cell has its own
      const by = this.here.calls[0];
      return self === undefined ? this.thing(`${key}@${by === undefined ? "" : this.keyOf(by.file, by.node)}`, value, fn)
        : this.thing(`${key}@${self.key}`, value, { through: new Set([...self.through, self.key]), since: self.since, loose: self.loose, ...fn });
    }
    const imported = file.imports.get(decl);
    if (imported !== undefined) {
      const from = interpreter.files.get(imported.fileName);
      const to = from?.decls.get(imported.key);
      if (from !== undefined && to !== undefined) return this.apart(() => this.named(from, to));
    }
    if (run === "unsure") return this.thing(`~?${this.unsure++}`, UNKNOWN, { loose: true });
    // What it was given is worked out where it is declared, whoever asks
    const { here } = this;
    this.here = { ...here, run };
    const result = this.declared(file, decl, run);
    this.here = here;
    return result;
  }

  /** The same from its declaration, in the run that belongs to. */
  private declared(file: TreeFile, decl: TsNode, run: Run | undefined): Thing {
    const { K, interpreter } = this;
    const { env, self } = this.here;
    const names = run?.bound ?? this.bound;
    const mark = this.mark(run);
    const own = this.keyOf(file, decl) + mark;
    if (interpreter.isFunction(decl)) return this.thing(own, { k: "fn", fn: { file, node: decl, env } }, { fn: { file, node: decl, env, self, out: run } });
    const loose = this.isReassigned(file, decl);
    if (!loose) {
      const { initializer, name } = decl as BindingNode;
      if (decl.kind === K.VariableDeclaration && initializer !== undefined) {
        const init = this.bare(initializer);
        const same = init.kind === K.Identifier || this.isAccess(init) || interpreter.isFunction(init) || init.kind === K.ObjectLiteralExpression;
        // const n = count; const add = () => ...; const ctx = { count }
        names.set(decl, this.thing(own, UNKNOWN));
        const to = same ? this.at(file, init) : undefined;
        names.delete(decl);
        if (to !== undefined && !to.loose) return init.kind === K.ObjectLiteralExpression ? { ...to, key: own, value: interpreter.known(file, decl) } : this.aliased(to);
        // const row = store.rows.find(...)
        if (init.kind === K.CallExpression && ITEM_OF.has(file.libOf.get(init as CallNode) ?? "") && name !== undefined) {
          const callee = this.bare((init as CallNode).expression);
          const list = callee.kind === K.PropertyAccessExpression ? this.at(file, (callee as AccessNode).expression) : undefined;
          if (list?.value.store !== undefined) return this.thing(own, interpreter.part(list.value, undefined, file, name));
        }
      } else if (decl.kind === K.BindingElement) {
        const taken = this.taken(file, decl as BindingNode);
        if (taken !== undefined && !taken.loose) return this.aliased(taken);
      }
    }
    const value = interpreter.known(file, decl);
    const key = !loose && value.id !== undefined ? `#${value.id}${mark}` : own;
    return this.thing(key, value, { loose, ...(!loose && value.k === "fn" && { fn: { ...value.fn, self: undefined } }) });
  }

  /** Look something up in another file, where the names here mean nothing. */
  private apart<T>(body: () => T): T {
    const { here } = this;
    this.here = { ...here, run: undefined, env: undefined, self: undefined };
    const result = body();
    this.here = here;
    return result;
  }

  /** What a name in a pattern is taken from: `store.name` for `name` in `const { name } = store`. */
  private taken(file: TreeFile, el: BindingNode): Thing | undefined {
    const { K } = this;
    const pattern = el.parent;
    const from = pattern?.parent as BindingNode | undefined;
    if (pattern?.kind !== K.ObjectBindingPattern || from === undefined || el.initializer !== undefined || el.dotDotDotToken !== undefined) return undefined;
    const name = this.nameOf(file, el);
    const { initializer } = from;
    const object = this.boundOf(from).get(from) ?? (from.kind === K.BindingElement ? this.taken(file, from) : from.kind === K.VariableDeclaration && initializer !== undefined ? this.at(file, initializer) : undefined);
    return object === undefined || name === undefined ? undefined : this.member(object, name, file, el.name!);
  }

  /** The property a name in a pattern takes. */
  private nameOf(file: TreeFile, el: BindingNode): string | undefined {
    const from = el.propertyName ?? el.name;
    return from === undefined || from.kind === this.K.ComputedPropertyName ? undefined : from.getText(file.file).replace(/^(["'])(.*)\1$/, "$2");
  }

  /**
   * A signal that is looked up again each time: `rows.find(...)!.done`. By its
   * text, with the declarations of the variables in it. Not when a function of
   * the project is called for it, which may make a new one.
   */
  private lookedUp(file: TreeFile, target: TsNode): Thing | undefined {
    const { K } = this;
    const parts = [target.getText(file.file)];
    const through = new Set<string>();
    let fixed = true;
    const visit = (n: TsNode): void => {
      if (n.kind === K.CallExpression && !file.libOf.has(n as CallNode) && file.helperOf.get(n as CallNode) === undefined) fixed = false;
      if (n.kind === K.NewExpression || this.isStep(n)) fixed = false;
      if (n.kind === K.Identifier) {
        const decl = this.interpreter.declarationOf(file, n);
        if (decl !== undefined && this.runOf(decl) === "unsure") fixed = false;
        parts.push(decl === undefined ? "-" : this.ownKey(file, decl));
        if (decl !== undefined) through.add(this.ownKey(file, decl));
      } else if (n.kind === K.PropertyAccessExpression) {
        const part = this.at(file, n);
        if (part !== undefined) through.add(part.key);
        visit((n as AccessNode).expression);
      } else n.forEachChild(visit);
    };
    visit(target);
    return fixed ? this.thing(parts.join("|"), UNKNOWN, { through, loose: true }) : undefined;
  }

  private functionAt(file: TreeFile, node: TsNode): Fn | undefined {
    return this.at(file, node)?.fn;
  }

  /** The function a call runs, when that is certain. */
  private callee(file: TreeFile, call: CallNode): Fn | undefined {
    const fn = this.functionAt(file, call.expression);
    if (fn !== undefined) return fn;
    const ref = file.targets.get(call);
    const to = ref !== undefined ? this.interpreter.files.get(ref.fileName) : undefined;
    const node = ref !== undefined ? to?.decls.get(ref.key) : undefined;
    if (to === undefined || node === undefined || !this.interpreter.isFunction(node)) return undefined;
    const { K } = this;
    // A variable may hold another function by now, a class may be extended, and one made by a function belongs to a call of it
    const callee = this.bare(call.expression);
    const decl = callee.kind === K.Identifier ? this.interpreter.declarationOf(file, callee) : undefined;
    if (decl !== undefined && (this.isReassigned(file, decl) || this.interpreter.isParameter(file, callee))) return undefined;
    for (let n = node.parent; n !== undefined; n = n.parent) if (this.interpreter.isFunction(n) || n.kind === K.ClassDeclaration || n.kind === K.ClassExpression) return undefined;
    return { file: to, node, env: undefined, self: undefined };
  }

  // ── Reads and writes ───────────────────────────────────────────────────────

  /** Whether `t` holds a signal that can be written. */
  private holdsSignal(t: Thing | undefined): boolean {
    return t !== undefined && alternatives(t.value).every((v) => v.k === "sig" && v.writable);
  }
  /** Whether `key` of `t` can change and tell who reads it. Any key, when it isn't known. */
  private isLive(t: Thing, key: string | undefined): boolean {
    const there = alternatives(t.value).filter((v) => !(v.k === "lit" && (v.v === undefined || v.v === null)));
    return key !== "$raw" && there.length > 0 && there.every(({ store }) => store !== undefined && (store.all || store.item === true || (key === undefined ? store.keys.size > 0 : store.keys.has(key))));
  }

  private read(s: State, key: string, of: Thing, site: Site): State {
    if (s === undefined || !s.tracked || meet(of.since, s.changed)) return s;
    const seen = this.seen.get(key);
    if (seen === undefined) this.seen.set(key, [site]);
    else if (!seen.some((x) => x.node === site.node)) seen.push(site);
    return s.reads.has(key) ? s : { ...s, reads: new Map(s.reads).set(key, { site, through: new Set([...of.through, of.key]) }) };
  }

  /** Note a write to `key`, which is part of `of`, and changes the reads `hits` says. */
  private write(s: State, key: string, of: Thing, hits: (read: string) => boolean, site: Site): void {
    if (s === undefined || meet(of.since, s.changed)) return;
    for (const [on, { site: read }] of s.reads) {
      if (!hits(on)) continue;
      const path = (calls: readonly Spot[]): string => calls.map((c) => this.keyOf(c.file, c.node)).join();
      const id = `${this.keyOf(site.file, site.node)} ${path(site.calls)}`;
      const made = [of.key, ...of.through].map((k) => this.madeIn.get(k)).find((calls) => calls !== undefined);
      if (!this.found.has(id)) this.found.set(id, { key: `${key} ${path(made ?? [])}`, on, write: site, read });
      return;
    }
  }

  /** Something gets another value: what was read through it was read from another thing. */
  private change(s: State, ...keys: readonly string[]): State {
    if (s === undefined) return s;
    return { ...s, reads: new Map([...s.reads].filter(([, { through }]) => !keys.some((k) => through.has(k)))), changed: union(s.changed, new Set(keys)) };
  }

  private site(file: TreeFile, node: TsNode, what: TsNode, as: Site["as"], both = false): Site {
    return { file, node, what, as, both, calls: this.here.calls };
  }

  /** An access to a property: what it is of, and which. */
  private access(file: TreeFile, n: ExpressionHolder): { readonly of: Thing | undefined; readonly name: string; readonly fixed: string | undefined; readonly signal: boolean } {
    const isIndex = n.kind === this.K.ElementAccessExpression;
    let of = this.at(file, n.expression);
    const at = isIndex ? this.at(file, (n as ElementAccessNode).argumentExpression) : undefined;
    const name = !isIndex ? (n as AccessNode).name.getText(file.file) : at !== undefined ? this.indexOf(file, (n as ElementAccessNode).argumentExpression, at) : "[?]";
    const signal = name === "value" && (this.isSignal(n) || this.holdsSignal(of));
    if (signal) of ??= this.lookedUp(file, n.expression);
    return { of, name, fixed: name.startsWith("[") ? undefined : name, signal };
  }

  /** Read a property, after what it is a property of. */
  private get(file: TreeFile, n: ExpressionHolder, s: State, both = false): State {
    if (s === undefined) return s;
    const { of, name, fixed, signal } = this.access(file, n);
    if (of === undefined || name === "[?]") return s;
    if (signal) return this.read(s, `${of.key}.value`, of, this.site(file, n, n.expression, "signal", both));
    return this.isLive(of, fixed) ? this.read(s, `${of.key}.${name}`, this.throughIndex(file, of, n), this.site(file, n, n, "key", both)) : s;
  }

  /** `of`, reached through the variables in an index too: with another `i`, `rows[i]` is another item. */
  private throughIndex(file: TreeFile, of: Thing, n: TsNode): Thing {
    const index = n.kind === this.K.ElementAccessExpression ? this.at(file, (n as ElementAccessNode).argumentExpression) : undefined;
    return index === undefined || index.key.startsWith("=") ? of : { ...of, through: new Set([...of.through, ...index.through, index.key]), since: union(of.since, index.since) };
  }

  /** Write a property, after everything else in the assignment ran. */
  private set(file: TreeFile, n: ExpressionHolder, s: State, both = false): State {
    if (s === undefined) return s;
    const { of, name, fixed, signal } = this.access(file, n);
    if (of === undefined || name === "[?]") return s;
    const key = `${of.key}.${name}`;
    if (signal) this.write(s, key, of, (r) => r === key, this.site(file, n, n.expression, "signal", both));
    else if (this.isLive(of, fixed)) {
      const isItem = fixed === undefined || /^\d+$/.test(fixed);
      // rows[rows.length] = row
      const grows = name === `[${of.key}.length]`;
      this.write(s, key, this.throughIndex(file, of, n), (r) => r === key || r === `${of.key}.*` || (grows && r === `${of.key}.length`), this.site(file, n, n, "key", both));
      return this.change(s, key, ...(isItem ? [`${of.key}.[]`] : []));
    }
    return this.change(s, key);
  }

  /** Read everything in a list or an object: a loop, a spread, `map()`. */
  private readAll(file: TreeFile, node: TsNode, s: State): State {
    const of = s === undefined ? undefined : this.at(file, node);
    if (of === undefined || !this.isLive(of, undefined)) return s;
    const site = this.site(file, node, node, "list");
    return this.read(this.read(s, `${of.key}.length`, of, site), `${of.key}.*`, of, site);
  }

  /** `store.rows.push(row)`. */
  private mutate(file: TreeFile, call: CallNode, list: TsNode, method: string, s: State): State {
    const of = s === undefined ? undefined : this.at(file, list);
    if (of === undefined || !this.isLive(of, undefined) || (call.arguments.length === 0 && /^(?:push|unshift|splice|fill)$/.test(method))) return s;
    const start = `${of.key}.`;
    const isItem = (r: string): boolean => r === `${start}*` || (r.startsWith(start) && /^(?:\d+|\[.*\])$/.test(r.slice(start.length)));
    const hits = (r: string): boolean => (RESIZES.has(method) && r === `${start}length`) || (method === "pop" && r === `${start}*`) || (REPLACES.has(method) && isItem(r));
    this.write(s, `${start}[]`, of, hits, this.site(file, call, list, "list"));
    return this.change(s, `${start}[]`);
  }

  /** The names in a pattern get their values from `from`. */
  private take(file: TreeFile, name: TsNode | undefined, from: Thing | undefined, s: State): State {
    const { K } = this;
    if (name === undefined || (name.kind !== K.ObjectBindingPattern && name.kind !== K.ArrayBindingPattern)) return s;
    let state = s;
    (name as PatternNode).elements.forEach((el, i) => {
      if (el.name === undefined) return;
      const key = name.kind === K.ArrayBindingPattern ? String(i) : this.nameOf(file, el);
      if (from !== undefined && el.dotDotDotToken !== undefined) {
        if (this.isLive(from, undefined)) state = this.read(state, `${from.key}.*`, from, this.site(file, el, el, "list"));
      } else if (from !== undefined && key !== undefined) {
        const signal = key === "value" && this.holdsSignal(from);
        if (signal || this.isLive(from, key)) state = this.read(state, `${from.key}.${key}`, from, this.site(file, el, el.name, signal ? "signal" : "key"));
      }
      if (el.initializer !== undefined) state = join(state, this.run(file, el.initializer, state));
      state = this.take(file, el.name, from !== undefined && key !== undefined ? this.member(from, key, file, el.name) : undefined, state);
    });
    return state;
  }

  /** The names a declaration makes: they are new each time it runs. */
  private declare(file: TreeFile, d: BindingNode, s: State): State {
    const { K } = this;
    if (s === undefined || d.name === undefined) return s;
    if (d.name.kind === K.ObjectBindingPattern || d.name.kind === K.ArrayBindingPattern) return (d.name as PatternNode).elements.reduce<State>((state, el) => this.declare(file, el, state), s);
    const own = this.ownKey(file, d);
    const to = this.named(file, d);
    const keys = to.alias || to.key === own ? [own] : [own, to.key];
    if (!to.alias) this.madeIn.set(to.key, this.here.calls);
    // (what is declared again hasn't changed since: it is another one)
    const after = this.change(s, ...keys);
    return after && { ...after, changed: s.changed };
  }

  /** Something is assigned: a variable, a property, or a pattern of them. */
  private assign(file: TreeFile, target: TsNode, s: State): State {
    const { K } = this;
    const n = this.bare(target);
    if (n.kind === K.Identifier) {
      const decl = this.interpreter.declarationOf(file, n);
      return decl === undefined ? s : this.change(s, this.ownKey(file, decl));
    }
    if (this.isAccess(n)) return this.set(file, n, this.inside(file, n, s));
    if (n.kind === K.ArrayLiteralExpression) return (n as ArrayNode).elements.reduce<State>((state, e) => this.assign(file, e, state), s);
    if (n.kind === K.SpreadElement) return this.assign(file, (n as ExpressionHolder).expression, s);
    if (n.kind === K.ObjectLiteralExpression) {
      return (n as ObjectNode).properties.reduce<State>((state, p) => {
        const to = p.kind === K.PropertyAssignment ? p.initializer : p.kind === K.SpreadAssignment ? p.expression : p.name;
        return to === undefined ? state : this.assign(file, to, state);
      }, s);
    }
    // [a = 1] = pair
    if (n.kind === K.BinaryExpression) return this.assign(file, (n as BinaryNode).left, join(s, this.run(file, (n as BinaryNode).right, s)));
    return s;
  }

  /** Run what an access is made of, not the access itself. */
  private inside(file: TreeFile, n: ExpressionHolder, s: State): State {
    const after = this.run(file, n.expression, s);
    return n.kind === this.K.ElementAccessExpression ? this.run(file, (n as ElementAccessNode).argumentExpression, after) : after;
  }

  // ── The order code runs in ─────────────────────────────────────────────────

  /** Whether a condition always holds, or never: `stop` in a function called with `true` for it. */
  private holds(file: TreeFile, n: TsNode): boolean | undefined {
    const { K } = this;
    const node = this.bare(n);
    if (node.kind === K.PrefixUnaryExpression && (node as UnaryNode).operator === K.ExclamationToken) {
      const not = this.holds(file, (node as UnaryNode).operand);
      return not === undefined ? undefined : !not;
    }
    if (node.kind === K.BinaryExpression) {
      const { left, operatorToken, right } = node as BinaryNode;
      const ends = operatorToken.kind === K.BarBarToken;
      if (!ends && operatorToken.kind !== K.AmpersandAmpersandToken) return undefined;
      const [a, b] = [this.holds(file, left), this.holds(file, right)];
      return a === ends || b === ends ? ends : a === undefined || b === undefined ? undefined : !ends;
    }
    if (node.kind !== K.Identifier && node.kind !== K.TrueKeyword && node.kind !== K.FalseKeyword) return undefined;
    const it = this.at(file, node);
    return it === undefined || it.loose ? undefined : truthy(it.value);
  }

  /** What one or the other side of a condition leads to: only one, when the source says which. */
  private branch(file: TreeFile, condition: TsNode, s: State, yes: (from: State) => State, no: (from: State) => State): State {
    const after = this.run(file, condition, s);
    const holds = this.holds(file, condition);
    return holds === undefined ? join(yes(after), no(after)) : holds ? yes(after) : no(after);
  }

  private children(file: TreeFile, n: TsNode, s: State): State {
    let state = s;
    n.forEachChild((c) => { state = this.run(file, c, state); });
    return state;
  }

  /** Something that may throw ran: the `try` around it may end here. */
  private raise(s: State): State {
    const around = this.tries.at(-1);
    if (around !== undefined) around.thrown = join(around.thrown, s);
    return s;
  }

  private tried(body: () => State): { readonly state: State; readonly by: Try } {
    const by: Try = { outside: this.targets.length, thrown: undefined, left: undefined };
    this.tries.push(by);
    const state = body();
    this.tries.pop();
    return { state, by };
  }

  private within(target: Target, body: () => State): State {
    this.targets.push(target);
    const state = body();
    this.targets.pop();
    return state;
  }

  private jump(n: JumpNode, s: State): void {
    const next = n.kind === this.K.ContinueStatement;
    const own = this.targets.slice(this.here.targets);
    // A label says which one; taking it for each of them only adds paths
    const to = n.label !== undefined ? own : own.filter((t) => t.kind === "loop" || (!next && t.kind === "switch")).slice(-1);
    for (const t of to) {
      for (const by of this.tries.slice(this.here.tries)) if (this.targets.indexOf(t) < by.outside) by.left = join(by.left, s);
      if (next) t.next = join(t.next, s);
      else t.ends = join(t.ends, s);
    }
  }

  private loop(file: TreeFile, n: LoopNode, s: State): State {
    const { K } = this;
    const target: Target = { kind: "loop", ends: undefined, next: undefined };
    const each = n.kind === K.ForOfStatement || n.kind === K.ForInStatement;
    let state = each && n.expression !== undefined ? this.run(file, n.expression, s) : n.initializer !== undefined ? this.run(file, n.initializer, s) : s;
    const [item] = each && n.initializer?.kind === K.VariableDeclarationList ? (n.initializer as ListNode).declarations : [];
    if (n.kind === K.ForOfStatement && n.expression !== undefined) {
      state = this.readAll(file, n.expression, state);
      const list = this.at(file, n.expression);
      if (item?.name !== undefined && list !== undefined) this.boundOf(item).set(item, this.thing(this.ownKey(file, item), this.itemOf(list, file, item)));
    }
    const condition = n.kind === K.ForStatement ? n.condition : each ? undefined : n.expression;
    // while (true): only a break ends it
    const endless = condition !== undefined ? this.holds(file, condition) === true : n.kind === K.ForStatement;
    const once = this.interpreter.runsOnce(file, n);
    // Twice: the second time around, what the first one read has been read
    for (let i = 0; i < 2; i++) {
      if (n.kind !== K.DoStatement) {
        if (condition !== undefined) state = this.run(file, condition, state);
        if (!endless && !(once && i === 0)) target.ends = join(target.ends, state);
      }
      // for (const row of rows): another row each time
      let before = state;
      if (each && n.initializer !== undefined) {
        before = item === undefined ? this.assign(file, n.initializer, state) : this.take(file, item.name, this.boundOf(item).get(item), this.declare(file, item, this.change(state, this.ownKey(file, item))));
        if (before !== undefined && state !== undefined) before = { ...before, changed: item === undefined ? before.changed : state.changed };
      }
      state = this.within(target, () => this.run(file, n.statement, before));
      state = join(state, target.next);
      if (n.kind === K.DoStatement) {
        if (condition !== undefined) state = this.run(file, condition, state);
        if (!endless) target.ends = join(target.ends, state);
      } else if (n.incrementor !== undefined) state = this.run(file, n.incrementor, state);
      if (!(once && i === 0)) state = join(state, before);
    }
    if (item !== undefined) this.boundOf(item).delete(item);
    return target.ends;
  }

  /** An item of `list`, as `d` has it: what its type says, in the store the list is in. */
  private itemOf(list: Thing, file: TreeFile, d: BindingNode): Value {
    const typed = d.name?.kind === this.K.Identifier ? this.interpreter.known(file, d) : UNKNOWN;
    const item = this.interpreter.part(list.value, undefined, file, d.name ?? d);
    return item.k === "?" && item.store === undefined ? typed : item;
  }

  private run(file: TreeFile, n: TsNode, s: State): State {
    const { K } = this;
    if (s === undefined || this.interpreter.isFunction(n)) return s;
    switch (n.kind) {
      case K.VariableDeclaration: {
        const d = n as BindingNode;
        const after = this.declare(file, d, d.initializer !== undefined ? this.run(file, d.initializer, s) : s);
        return d.initializer === undefined || d.name?.kind === K.Identifier ? after : this.take(file, d.name, this.at(file, d.initializer), after);
      }
      case K.IfStatement: {
        const { expression, thenStatement, elseStatement } = n as IfNode;
        return this.branch(file, expression, s, (from) => this.run(file, thenStatement, from), (from) => (elseStatement !== undefined ? this.run(file, elseStatement, from) : from));
      }
      case K.ConditionalExpression: {
        const { condition, whenTrue, whenFalse } = n as ConditionalNode;
        return this.branch(file, condition, s, (from) => this.run(file, whenTrue, from), (from) => this.run(file, whenFalse, from));
      }
      case K.ForStatement: case K.ForOfStatement: case K.ForInStatement: case K.WhileStatement: case K.DoStatement:
        return this.loop(file, n as LoopNode, s);
      case K.SwitchStatement: {
        const { expression, caseBlock } = n as SwitchNode;
        const target: Target = { kind: "switch", ends: undefined, next: undefined };
        const start = this.run(file, expression, s);
        // With a default, one of its clauses always runs
        let always = false;
        const last = this.within(target, () => {
          let state: State;
          caseBlock.forEachChild((clause) => {
            always ||= clause.kind === K.DefaultClause;
            state = this.children(file, clause, join(start, state));
          });
          return state;
        });
        return join(always ? last : join(start, last), target.ends);
      }
      case K.LabeledStatement: {
        const target: Target = { kind: "label", ends: undefined, next: undefined };
        return join(this.within(target, () => this.children(file, n, s)), target.ends);
      }
      case K.TryStatement: {
        const { tryBlock, catchClause, finallyBlock } = n as TryNode;
        const { state, by } = this.tried(() => this.run(file, tryBlock, s));
        if (finallyBlock === undefined) return join(state, catchClause !== undefined ? this.run(file, catchClause, by.thrown) : undefined);
        const caught = catchClause !== undefined ? this.tried(() => this.run(file, catchClause, by.thrown)) : undefined;
        const after = join(state, caught?.state);
        // It also runs on the way out, and then nothing after it does
        this.run(file, finallyBlock, join(by.left, caught?.by.left));
        this.raise(this.run(file, finallyBlock, caught !== undefined ? caught.by.thrown : by.thrown));
        return this.run(file, finallyBlock, after);
      }
      case K.ReturnStatement: {
        const after = this.children(file, n, s);
        for (const by of this.tries.slice(this.here.tries)) by.left = join(by.left, after);
        this.here.returns = join(this.here.returns, after);
        return undefined;
      }
      case K.ThrowStatement:
        this.raise(this.children(file, n, s));
        return undefined;
      case K.BreakStatement: case K.ContinueStatement:
        this.jump(n as JumpNode, s);
        return undefined;
      case K.AwaitExpression: {
        const after = this.raise(this.children(file, n, s));
        return after && { ...after, tracked: false };
      }
      case K.BinaryExpression: return this.binary(file, n as BinaryNode, s);
      case K.DeleteExpression: {
        const of = this.bare((n as ExpressionHolder).expression);
        return this.isAccess(of) ? this.set(file, of, this.inside(file, of, s)) : s;
      }
      case K.SpreadElement: case K.SpreadAssignment: {
        const { expression } = n as ExpressionHolder;
        return this.readAll(file, expression, this.run(file, expression, s));
      }
      case K.PropertyAccessExpression: case K.ElementAccessExpression:
        return this.get(file, n as ExpressionHolder, this.inside(file, n as ExpressionHolder, s));
      case K.CallExpression: return this.call(file, n as CallNode, s);
      case K.NewExpression: case K.TaggedTemplateExpression: return this.raise(this.children(file, n, s));
    }
    if (this.isStep(n)) {
      const target = this.bare(n.operand);
      if (this.isAccess(target)) return this.set(file, target, this.get(file, target, this.inside(file, target, s), true), true);
      return this.assign(file, target, s);
    }
    return this.children(file, n, s);
  }

  private binary(file: TreeFile, n: BinaryNode, s: State): State {
    const { K } = this;
    const op = n.operatorToken.kind;
    const may = this.shortCircuit.has(op);
    if (!this.isAssignment(op)) {
      const right = (from: State): State => this.run(file, n.right, from);
      if (op === K.AmpersandAmpersandToken) return this.branch(file, n.left, s, right, (from) => from);
      if (op === K.BarBarToken) return this.branch(file, n.left, s, (from) => from, right);
      const after = this.run(file, n.left, s);
      return may ? join(after, right(after)) : right(after);
    }
    const left = this.bare(n.left);
    if (!this.isAccess(left)) {
      const after = this.run(file, n.right, s);
      return this.assign(file, left, may ? join(s, after) : after);
    }
    const both = op !== this.K.EqualsToken;
    let state = this.inside(file, left, s);
    if (both) state = this.get(file, left, state, true);
    const after = this.run(file, n.right, state);
    if (!may) return this.set(file, left, after, both);
    return join(state, this.set(file, left, after, both));
  }

  // ── Calls ──────────────────────────────────────────────────────────────────

  private call(file: TreeFile, call: CallNode, s: State): State {
    const { K } = this;
    const args = (from: State): State => call.arguments.reduce<State>((state, a) => this.run(file, a, state), from);
    const kind = file.fia.get(call);
    const helper = file.helperOf.get(call);
    const callee = this.bare(call.expression);

    if (kind !== undefined) {
      const after = args(s);
      if (kind === "signal") return after;
      if (kind === "effect") {
        const fn = call.arguments[0] !== undefined ? this.functionAt(file, call.arguments[0]) : undefined;
        // What it reads runs it again, not the effect around it
        return fn === undefined ? after : this.enter(fn, [], { node: call, file }, after, false);
      }
      const last = call.arguments.at(-1);
      const before = call.arguments.length === 2 ? this.bare(call.arguments[0]!).kind === K.ObjectLiteralExpression : call.arguments.length === 1;
      const content = kind !== "control" && kind !== "mount" && before && last !== undefined && this.interpreter.isFunction(this.bare(last)) ? this.functionAt(file, last) : undefined;
      return this.raise(content === undefined ? after : this.enter(content, [], { node: call, file }, after));
    }
    if (helper === "Mut" || helper === "Shallow") return args(s);
    if (helper !== undefined && INLINE.has(helper)) {
      const after = args(s);
      const given = call.arguments.map((a) => this.functionAt(file, a)).find((f) => f !== undefined);
      if (given === undefined) return this.raise(after);
      const body = (): State => this.enter(given, [], { node: call, file }, after, UNTRACKED.has(helper) ? false : undefined);
      if (helper !== "tryCatch") return body();
      const { state, by } = this.tried(body);
      return join(state, by.thrown);
    }

    // count() and count(1)
    const of = this.at(file, callee);
    if (this.isSignal(call) || helper === "WritableSignal" || (this.holdsSignal(of) && call.arguments.length < 2)) {
      const signal = of ?? this.lookedUp(file, callee);
      const after = args(this.run(file, callee, s));
      if (signal === undefined || after === undefined) return after;
      const key = `${signal.key}.value`;
      if (call.arguments.length === 0) return this.read(after, key, signal, this.site(file, call, callee, "signal"));
      this.write(after, key, signal, (r) => r === key, this.site(file, call, callee, "signal"));
      return this.change(after, key);
    }

    const lib = file.libOf.get(call);
    if (lib !== undefined) {
      const list = this.isAccess(callee) ? this.at(file, callee.expression) : undefined;
      const after = this.library(file, call, lib, callee, s);
      // A list in a store has these, and they don't throw
      const works = (MUTATORS.has(lib) || WHOLE.has(lib) || ITERATING.has(lib) || lib === "at") && list !== undefined && this.isLive(list, undefined);
      return works ? after : this.raise(after);
    }
    const ready = args(this.run(file, callee, s));
    const fn = helper === undefined ? this.callee(file, call) : undefined;
    if (fn === undefined) return this.raise(ready);
    let spread = false;
    const given = call.arguments.map((a) => { spread ||= a.kind === K.SpreadElement; return spread ? undefined : this.at(file, a); });
    return this.enter(fn, given, { node: call, file }, ready, undefined, call.arguments.length);
  }

  /** A function of the JavaScript or DOM library. */
  private library(file: TreeFile, call: CallNode, name: string, callee: TsNode, s: State): State {
    const object = this.isAccess(callee) ? callee.expression : undefined;
    let state = object !== undefined ? this.inside(file, callee as ExpressionHolder, s) : s;
    state = call.arguments.reduce<State>((before, a) => this.run(file, a, before), state);
    if (object === undefined) return state;
    const whole = READS_ALL.test(callee.getText(file.file)) ? call.arguments[0] : undefined;
    if (whole !== undefined) state = this.readAll(file, whole, state);
    if (MUTATORS.has(name)) return this.mutate(file, call, object, name, state);
    if (WHOLE.has(name)) return this.readAll(file, object, state);
    if (name === "at") {
      const of = this.at(file, object);
      return of !== undefined && this.isLive(of, undefined) ? this.read(state, `${of.key}.length`, of, this.site(file, object, object, "list")) : state;
    }
    if (!ITERATING.has(name)) return state;
    const listed = name === "from" ? call.arguments[0] : object;
    if (listed === undefined) return state;
    state = this.readAll(file, listed, state);
    const fn = call.arguments.map((a) => this.functionAt(file, a)).find((f) => f !== undefined);
    if (fn === undefined) return state;
    const list = this.at(file, listed);
    const at = name.startsWith("reduce") ? 1 : 0;
    const param = fn.node.parameters[at];
    const items: (Thing | undefined)[] = [];
    if (param !== undefined && list !== undefined) items[at] = this.thing(this.keyOf(fn.file, param) + marked(this.live.get(fn.node)?.length ?? 0), this.itemOf(list, fn.file, param));
    for (let i = 0; i < 2; i++) {
      const after = this.enter(fn, items, { node: call, file }, state, undefined, 3);
      state = i === 0 && this.interpreter.hasItems(listed) ? after : join(state, after);
    }
    return state;
  }

  /**
   * Run a function with `args`, of which there are `count`. `tracked`: whether
   * what it reads still subscribes the effect; as before when undefined.
   */
  private enter(fn: Fn, args: readonly (Thing | undefined)[], call: Spot | undefined, s: State, tracked?: boolean, count = args.length): State {
    const { K } = this;
    const { file, node } = fn;
    const { body } = node;
    if (s === undefined || body === undefined || (node as GeneratorNode).asteriskToken !== undefined) return s;
    const { here } = this;
    if ((call !== undefined && this.interpreter.isRecursion(node, call.node, here.frame)) || this.calls >= MAX_CALLS || here.calls.length >= MAX_DEPTH) return this.raise(s);
    this.calls++;
    const frame: Frame | undefined = call === undefined ? here.frame : { call: call.node as CallNode, file: call.file, fn: node, fnFile: file, name: "", direct: true, parent: here.frame };
    let live = this.live.get(node);
    if (live === undefined) this.live.set(node, (live = []));
    const out = fn.out ?? this.runOf(node);
    const run: Run = { node, out: out === "unsure" ? undefined : out, nth: live.length, bound: new Map() };
    live.push(run);
    let state: State = tracked === false ? { ...s, tracked: false } : s;
    // What it is given is worked out where it is called, and its defaults in it
    const by: Try = { outside: this.targets.length, thrown: undefined, left: undefined };
    this.tries.push(by);
    this.here = { run, env: fn.env, self: fn.self, calls: call === undefined ? here.calls : [call, ...here.calls], frame, targets: this.targets.length, tries: this.tries.length, returns: undefined };
    node.parameters.forEach((p, i) => {
      let given = args[i];
      const own = this.keyOf(file, p) + this.mark(run);
      const isName = p.name?.kind === K.Identifier;
      const byDefault = p.initializer !== undefined && i >= count ? p.initializer : undefined;
      if (byDefault !== undefined) state = this.run(file, byDefault, state);
      if (byDefault !== undefined) given = this.at(file, byDefault);
      const renewed = this.change(state, own);
      state = renewed && { ...renewed, changed: state?.changed ?? NONE };
      const loose = isName && this.isReassigned(file, p);
      const known = given !== undefined && given.value.k !== "?" ? given.value : isName ? this.typed(file, p, given?.value) : given?.value ?? UNKNOWN;
      const same = given === undefined || given.loose || loose || p.dotDotDotToken !== undefined ? undefined : given.key === own ? given : this.aliased({ ...given, value: known });
      run.bound.set(p, same ?? this.thing(own, known, { loose }));
      if (!isName) state = this.take(file, p.name, run.bound.get(p), this.declare(file, p, state));
    });
    const last = body.kind === K.Block ? this.children(file, body, state) : this.run(file, body, state);
    const after = join(last, this.here.returns);
    this.here = here;
    this.tries.pop();
    live.pop();
    this.ended.set(node, run);
    // Whoever called it, or catches what it throws, still subscribes if they did
    const back = (from: State): State => from && { ...from, tracked: s.tracked };
    this.raise(back(by.thrown));
    return back(after);
  }

  /** What a parameter's type says about what it is given, when that says less. */
  private typed(file: TreeFile, p: BindingNode, given: Value | undefined): Value {
    return given?.store !== undefined ? given : this.interpreter.known(file, p);
  }
}

// =============================================================================
// The problems
// =============================================================================

/** Where the effect does it: in its own code, or in a call it makes. */
function placeIn(site: Site, fn: { readonly file: TreeFile; readonly node: TsNode }, interpreter: Interpreter): TsNode | undefined {
  return [site, ...site.calls].find((s) => s.file === fn.file && interpreter.isWithin(s.node, fn.node))?.node;
}

/** W106 for one effect: the first write to each thing it has read. */
export function rerunsOf(order: Order, interpreter: Interpreter, file: TreeFile, call: CallNode): PlacedFinding[] {
  const fn = order.effectOf(file, call);
  if (fn === undefined) return [];
  // $e(sync): in sync, when that is in this file
  const within = fn.file === file ? fn : { file, node: call.arguments[0]! };
  const text = ({ what, file: from }: Site): string => what.getText(from.file);
  const first = new Map<string, PlacedFinding>();
  const all = order.reruns(file, call).map((r) => ({ ...r, node: placeIn(r.write, within, interpreter) ?? within.node }));
  for (const { key, node, write, read, reads } of all.sort((a, b) => a.node.end - b.node.end)) {
    if (first.has(key)) continue;
    const direct = node === write.node;
    const readAt = placeIn(read, within, interpreter) ?? within.node;
    // const { name } = store: the name isn't what is read
    const isWhole = (r: Site): boolean => r.as !== "list" && r.node.kind !== interpreter.K.BindingElement;
    const ownRead = readAt === read.node;
    // What the effect calls it, rather than the function it is passed to
    const name = text(!direct && ownRead && write.as !== "list" && isWhole(read) ? read : write);
    const signal = write.as === "signal";
    const method = write.as === "list" ? `${((write.node as CallNode).expression as TsNode & { readonly name?: TsNode }).name?.getText(write.file.file) ?? ""}()` : "";
    const called = direct ? "" : fn.file !== file ? `runs ${node.getText(file.file)}` : `calls ${(node as CallNode).expression.getText(file.file)}()`;
    const writes = method !== "" ? `changes it with ${method}` : "writes it";
    const says = direct ? `This effect ${method !== "" ? `changes ${name} with ${method}` : `writes ${name}`} after reading it in the same run`
      : readAt === node ? `This effect ${called}, which reads ${name} and then ${writes}`
      : `This effect reads ${name} and then ${called}, which ${writes} in the same run`;
    const readText = isWhole(read) ? text(read) : name;
    const instead = signal ? `${readText}.peek()` : `untrack(() => ${readText})`;
    // The fix is in the effect's own reads, when those are all of them and all say the same
    const same = reads.every((r) => isWhole(r) && r.file === file && placeIn(r, within, interpreter) === r.node && text(r) === readText);
    const both = reads.filter((r) => r.both);
    const fixable = same && (both.length === 0 || (both.length === 1 && direct && both[0]!.node === write.node));
    first.set(key, {
      code: "W106", node,
      message: `${says}, so it re-runs itself. Derive the value with $(() => ...) instead, or read it with ${instead} if the effect shouldn't depend on it.`,
      related: [
        ...(ownRead && direct ? [] : [{ spot: read, says: `${text(read)} is read here` }]),
        ...(direct ? [] : [{ spot: write, says: `${text(write)} is written here` }]),
      ],
      fixes: fixable ? writerOf(file, interpreter.K).peeked(readText, signal, reads.filter((r) => !r.both).map((r) => r.node), both[0]?.node) : [],
    });
  }
  return [...first.values()];
}
