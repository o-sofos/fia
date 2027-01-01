/**
 * The rules about where elements may appear, checked on the render tree:
 * W113 (head-only elements), W114 and W223 (nesting), W210 and W235 (headings).
 *
 * A finding is about two elements, one of them possibly missing: a `div` and
 * the `p` around it. Each file reports the findings of its own functions, and
 * a finding is reported once: in the function that contains both elements, or
 * else at the call that brings them together.
 */

import { mountOn, unmounted, type MountedPage, type PageFile } from "./page-file";
import type { CheckProblem, TsNode } from "./analyzer";
import {
  ALL_TRAITS,
  DIRECT_CHILD_ALLOWLIST,
  DL_DIV_ALLOWED,
  HEAD_NOSCRIPT_ALLOWED,
  REQUIRED_DIRECT_PARENT,
  forbiddenRulesFor,
  formatTag,
  traitsOfTag,
  type CallAttrHints,
  type QualTag,
} from "./nesting";
import { accessibility } from "./a11y";
import { fixesAtCall, fixesFor, writerOf, type CheckFix, type Hint } from "./fixes";
import type { FileStyles } from "./cascade";
import { LoadedTogether } from "./loads";
import { events, layOut, leaks, listenersOf } from "./event-rules";
import { singleKeys } from "./keyboard";
import { fixed } from "./names";
import { impurities } from "./pure";
import { strays } from "./strays";
import { stale } from "./stale";
import { alternatives, declKey, truthy, type CallNode, type Closure, type FnNode, type Frame, type Impure, type Interpreter, type Mode, type PageListener, type RenderDetached, type RenderElement, type Stray, type RenderNode, type TreeFile, type Value } from "./render-tree";

/** A place in a file. */
export interface Spot {
  readonly node: TsNode;
  readonly file: TreeFile;
  /** It is something a handler does, so it is the place to change even in another function of the file. */
  readonly inHandler?: boolean;
}

/** Something wrong in a render tree. */
export interface Finding {
  readonly code: CheckProblem["code"];
  /** The element the message is about. */
  readonly at: RenderElement;
  /** The element that makes it wrong; undefined when the place itself does. */
  readonly with: RenderElement | undefined;
  /** The code to change, when it is narrower than the element: a handler, a selector. */
  readonly spot?: Spot | undefined;
  /** The same, when it depends on the function it is reported in: the first of these that is in it. */
  readonly spots?: readonly Spot[];
  /** Which one it is, when an element can have several. */
  readonly part?: string;
  /** Its fixes, given the file and the code it is reported at. */
  readonly fix?: (file: TreeFile, spot: TsNode) => readonly CheckFix[];
  /** Whether the source leaves it open, rather than proving it wrong. */
  readonly unproven?: boolean;
  /** Whether what calls the component could still settle it. */
  readonly fromCaller?: boolean;
  /** The attribute it is about, for a fix. */
  readonly attr?: string;
  /** Whether removing `attr` changes nothing for anyone. */
  readonly moot?: boolean;
  /** Changes that settle it, that take knowing what is around the element; the best one first. */
  readonly hints?: readonly Hint[];
  /** Other code it is about, and what that does: `this may be undefined`. */
  readonly related?: readonly { readonly spot: Spot; readonly says: string }[];
  /** The message, given how to name an element: `Row() → tr()`. */
  readonly message: (name: (el: RenderElement) => string) => string;
  /** The CSS rule it is about: other elements with the same mistake aren't reported in the same file. */
  readonly once?: string;
}

/** A finding, placed in the file that is checked. */
export interface PlacedFinding {
  readonly code: CheckProblem["code"];
  readonly node: TsNode;
  readonly message: string;
  readonly fixes?: readonly CheckFix[];
  readonly related?: readonly { readonly spot: Spot; readonly says: string }[];
}

// =============================================================================
// Where a finding is reported
// =============================================================================

const elementKey = (el: RenderElement | undefined): string => (el === undefined ? "-" : `${el.file.file.fileName}:${declKey(el.file.file, el.call)}`);
const findingKey = (f: Finding): string => `${f.code}|${elementKey(f.at)}|${elementKey(f.with)}|${f.part ?? ""}`;

const frames = (el: RenderElement): Frame[] => {
  const list: Frame[] = [];
  for (let f = el.frame; f !== undefined; f = f.parent) list.push(f);
  return list.reverse();
};

function countCalls(nodes: readonly RenderNode[], times = new Map<string, number>()): Map<string, number> {
  for (const n of nodes) {
    if (n.kind === "alt") for (const b of n.branches) countCalls(b, times);
    else if (n.kind === "element") {
      const key = elementKey(n);
      times.set(key, (times.get(key) ?? 0) + 1);
      countCalls(n.children, times);
    } else if (n.kind !== "opaque") countCalls(n.body, times);
  }
  return times;
}

const KEY = /^key/;
/** The rules a key handler on `document` or `window` can settle. */
const BY_KEY: ReadonlySet<string> = new Set(["W219", "W221", "W244", "W247", "W248", "W256", "W259", "W262", "W265"]);

/** Whether there may be something among these that the source doesn't show. */
const hasOpen = (nodes: readonly RenderNode[]): boolean => nodes.some((n) => (n.kind === "opaque" ? n.why !== "recursion" : n.kind === "alt" ? n.branches.some(hasOpen) : hasOpen(n.kind === "element" ? n.children : n.body)));

/** One function run by itself, or a file's top-level statements. */
interface Root {
  readonly file: TreeFile;
  /** Undefined for the top-level statements. */
  readonly fn: FnNode | undefined;
  readonly mode: Mode;
  readonly nodes: readonly RenderNode[];
  /** The same without the HTML file it mounts the app into. */
  readonly rendered: readonly RenderNode[];
  readonly found: readonly Finding[];
  /** The findings by {@link findingKey}: one for each time it renders the element. */
  readonly keys: ReadonlyMap<string, readonly Finding[]>;
  /** How many times it renders each element call. */
  readonly times: ReadonlyMap<string, number>;
  /** Every function it runs. */
  readonly runs: ReadonlySet<TsNode>;
  /** The HTML file it mounts the app into. */
  readonly on: MountedPage | undefined;
  /** What it adds to `document` and `window`. */
  readonly page: readonly PageListener[];
  /** What computeds write while it runs. */
  readonly impure: readonly Impure[];
  /** The computeds it runs. */
  readonly computed: ReadonlySet<CallNode>;
  /** What it creates without an owner or a parent. */
  readonly strays: readonly Stray[];
}

/** What {@link TreeRules} reports. */
export interface TreeRulesOptions {
  /** Report accessibility the source leaves open too, not only what it proves wrong. */
  readonly strict: boolean;
  /** The HTML files the project's apps are mounted into. */
  readonly pages?: readonly PageFile[];
  /** Also ask about what only a person can judge (`review.ts`). */
  readonly review?: boolean;
}

/** Runs the rules on every function of a project, and places what they find. */
export class TreeRules {
  private readonly interpreter: Interpreter;
  private readonly options: TreeRulesOptions;
  private readonly roots = new Map<TreeFile, ReadonlyMap<FnNode | undefined, Root>>();
  private callers: Map<TsNode, Set<Root>> | undefined;
  /** The roots that listen to keys on the page, and whether they may render something the source doesn't show. */
  private hosts: readonly { readonly root: Root; readonly keys: readonly PageListener[]; readonly open: boolean }[] | undefined;
  private loaded: LoadedTogether | undefined;
  /** What is still wrong in a root with the key handlers other roots may add to its page. */
  private readonly withOthers = new Map<Root, ReadonlySet<string> | undefined>();
  private lang: { readonly of: string | undefined } | undefined;

  constructor(interpreter: Interpreter, options: TreeRulesOptions = { strict: true }) {
    this.interpreter = interpreter;
    this.options = options;
  }

  /** Whether it also reports what the source leaves open. */
  get strict(): boolean { return this.options.strict; }

  /** Whether it also asks about what only a person can judge. */
  get review(): boolean { return this.options.review === true; }

  /**
   * The language of the project's pages, for a component whose page isn't in
   * sight: the `lang` of every `html()` and HTML file, when they agree.
   */
  private language(): string | undefined {
    if (this.lang !== undefined) return this.lang.of;
    const { interpreter } = this;
    const found = new Set<string | undefined>();
    const visit = (nodes: readonly RenderNode[]): void => walk(nodes, undefined, (el) => {
      if (el.tag === "html:html") found.add(fixed(el, "lang"));
      return null;
    }, null);
    for (const page of this.options.pages ?? []) visit(unmounted(page, interpreter.K));
    for (const file of interpreter.files.values()) if (/\bhtml\(/.test(file.source)) visit(interpreter.renderModule(file));
    this.lang = { of: found.size === 1 ? [...found][0] : undefined };
    return this.lang.of;
  }

  /** Whether a function is declared or assigned to a name, so other code can call it. */
  private isNamed(fn: FnNode): boolean {
    return fn.name !== undefined || !this.interpreter.isArgument(fn);
  }

  private enclosingFunction(n: TsNode): FnNode | undefined {
    for (let p = n.parent; p !== undefined; p = p.parent) if (this.interpreter.isFunction(p)) return p;
    return undefined;
  }

  /** `others`: listeners on the page that other code adds. */
  private run(file: TreeFile, fn: FnNode | undefined, mode: Mode = "render", others: readonly PageListener[] = []): Root {
    const { interpreter } = this;
    const before = new Set(interpreter.executed);
    interpreter.executed.clear();
    interpreter.impure.length = 0;
    interpreter.computed.clear();
    interpreter.strays.length = 0;
    interpreter.heard.length = 0;
    interpreter.presence.keeping = interpreter.noting && others.length === 0;
    const rendered = fn === undefined ? interpreter.renderModule(file) : interpreter.renderFunction(file, fn, mode);
    interpreter.presence.keeping = false;
    const html = fn === undefined ? this.options.pages?.find((p) => p.entries.has(file.file.fileName)) : undefined;
    const on = html !== undefined ? mountOn(html, rendered, interpreter.K) : undefined;
    const nodes = on?.nodes ?? rendered;
    const runs = new Set(interpreter.executed);
    const page = [...interpreter.pageListeners];
    interpreter.pageListeners.push(...others);
    const impure = [...interpreter.impure];
    const computed = new Set(interpreter.computed);
    for (const f of before) interpreter.executed.add(f);
    const found = findings(nodes, fn === undefined, interpreter, interpreter.styles.get(file.file.fileName), this.review ? { lang: this.language() } : undefined).filter((f) => this.options.strict || f.unproven !== true);
    // Only what is found counts when it is run again with what others add
    if (others.length === 0) this.runHandlers(rendered);
    const strays = [...interpreter.strays];
    return { file, fn, mode, nodes, rendered, found, keys: Map.groupBy(found, findingKey), times: countCalls(nodes), runs, on, page, impure, computed, strays };
  }

  /** Run the event handlers of what was just rendered, for the effects and elements they create. */
  private runHandlers(nodes: readonly RenderNode[]): void {
    const { interpreter } = this;
    const ran: { readonly handler: Closure; readonly at: TsNode }[] = [];
    const run = (handler: Closure, at: Spot, frame: Frame | undefined): void => {
      if (ran.some((r) => r.at === at.node && r.handler.node === handler.node && r.handler.env === handler.env)) return;
      ran.push({ handler, at: at.node });
      interpreter.runHandler(handler, at, frame);
    };
    for (const l of listenersOf(layOut(nodes))) for (const h of l.handlers) run(h, l.spot, l.place.el.frame);
    // A handler may add listeners: those are run too, not what they add in turn
    for (let round = 0; round < 2; round++) for (const { handler, at, frame } of interpreter.heard.splice(0)) run(handler, at, frame);
    interpreter.heard.length = 0;
  }

  /** The functions of a file that are checked by themselves, and its top-level statements. */
  private rootsOf(file: TreeFile): ReadonlyMap<FnNode | undefined, Root> {
    const known = this.roots.get(file);
    if (known !== undefined) return known;
    const { interpreter } = this;
    const roots = new Map<FnNode | undefined, Root>();
    this.roots.set(file, roots);
    if (this.review) this.language();
    interpreter.visited.clear();
    interpreter.executed.clear();
    roots.set(undefined, this.run(file, undefined));
    const inline = new Set(interpreter.executed); // a callback written in a top-level call belongs to that call
    for (const n of file.decls.values()) {
      if (interpreter.isFunction(n) && this.enclosingFunction(n) === undefined && (this.isNamed(n) || !inline.has(n))) roots.set(n, this.run(file, n));
    }
    // Callbacks nothing here runs (event handlers, effects) may still create elements
    const creating = [...[...file.fia].flatMap(([call, kind]): TsNode[] => (kind === "effect" || kind === "signal" || kind === "mount" ? [] : [call])), ...file.made];
    for (const call of creating) {
      if (interpreter.visited.has(call)) continue;
      let start: FnNode | undefined;
      for (let fn = this.enclosingFunction(call); fn !== undefined; fn = this.enclosingFunction(fn)) if (!interpreter.executed.has(fn)) start = fn;
      // What an event handler reads is right for the moment it runs
      if (start === undefined) continue;
      // Run by itself, it doesn't know the elements around it
      interpreter.noting = false;
      roots.set(start, this.run(file, start, this.isHandler(file, start) ? "quiet" : "render"));
      interpreter.noting = true;
    }
    return roots;
  }

  /** Whether a function is written as an event handler: `onclick: () => ...`, `button("Save", () => ...)`. */
  private isHandler(file: TreeFile, fn: FnNode): boolean {
    const p = fn.parent;
    const name = (p as (TsNode & { readonly name?: TsNode }) | undefined)?.name?.getText(file.file) ?? "";
    return /^on[a-z]/.test(name) || (this.interpreter.isArgument(fn) && file.fia.get(p as CallNode) === "element");
  }

  /**
   * The key handlers on `document` and `window` that other code may add to the
   * page a root is on. What renders both is a caller, whose own tree says. That
   * leaves one that is there as long as its file is loaded, and one next to
   * something the source doesn't show, like a router's page, which may be this.
   */
  private othersFor(root: Root): readonly PageListener[] {
    const files = [...this.interpreter.files.values()];
    const loaded = (this.loaded ??= new LoadedTogether(this.interpreter.files, this.options.pages?.map((p) => p.entries)));
    if (this.hosts === undefined) {
      // Only what can run one of these calls: the rest of the project needn't be run for it
      const adding = files.filter((f) => f.globalListeners.some((g) => g.does === "add" && (g.type === undefined || KEY.test(g.type))));
      this.hosts = files.filter((f) => adding.some((a) => loaded.names(f, a))).flatMap((file) => [...this.rootsOf(file).values()]).flatMap((r) => {
        const keys = r.page.filter((l) => KEY.test(l.type));
        return keys.length > 0 ? [{ root: r, keys, open: hasOpen(r.nodes) }] : [];
      });
    }
    return this.hosts.flatMap(({ root: host, keys, open }) => {
      if (host === root || (host.fn !== undefined && root.runs.has(host.fn)) || (root.fn !== undefined && host.runs.has(root.fn))) return [];
      if (open && loaded.loads(host.file, root.file)) return keys;
      return host.fn === undefined && loaded.together(host.file, root.file) ? keys.filter((l) => l.within.length === 0) : [];
    });
  }

  /** Whether a finding is still one with the key handlers other code may add to the page. */
  private stands(root: Root, key: string): boolean {
    if (!BY_KEY.has(key.slice(0, key.indexOf("|")))) return true;
    if (!this.withOthers.has(root)) {
      const others = this.othersFor(root);
      this.withOthers.set(root, others.length > 0 ? new Set(this.run(root.file, root.fn, root.mode, others).keys.keys()) : undefined);
    }
    return this.withOthers.get(root)?.has(key) !== false;
  }

  private readonly wrongs = new Map<TreeFile, { readonly writes: readonly Impure[]; readonly strays: readonly Stray[] }>();
  /**
   * What computeds write when what a file has runs, and those in code nothing
   * runs (an event handler, a class); and what either creates without an owner
   * or a parent.
   */
  private wrongsOf(file: TreeFile): { readonly writes: readonly Impure[]; readonly strays: readonly Stray[] } {
    const known = this.wrongs.get(file);
    if (known !== undefined) return known;
    const { interpreter } = this;
    const roots = [...this.rootsOf(file).values()];
    const writes = roots.flatMap((r) => r.impure);
    interpreter.impure.length = 0;
    interpreter.strays.length = 0;
    for (const [call, kind] of file.fia) if (kind === "signal" && !roots.some((r) => r.computed.has(call))) interpreter.runComputed(file, call);
    writes.push(...interpreter.impure);
    const wrongs = { writes, strays: [...roots.flatMap((r) => r.strays), ...interpreter.strays] };
    this.wrongs.set(file, wrongs);
    return wrongs;
  }

  /** The other roots that run `fn`. */
  private callersOf(root: Root): readonly Root[] {
    if (root.fn === undefined) return [];
    if (this.callers === undefined) {
      this.callers = new Map();
      for (const file of this.interpreter.files.values()) {
        // (what a package's own components call is right, or its own check says so)
        if (file.packaged !== undefined) continue;
        for (const r of this.rootsOf(file).values()) {
          for (const fn of r.runs) {
            const list = this.callers.get(fn) ?? new Set<Root>();
            this.callers.set(fn, list.add(r));
          }
        }
      }
    }
    return [...(this.callers.get(root.fn) ?? [])].filter((r) => r !== root);
  }

  /**
   * Whether a finding is the root's own to report. One its callers could
   * settle isn't when some caller does; then each of the others reports it
   * where it calls the component.
   */
  private reports(root: Root, key: string, seen: ReadonlySet<Root> = new Set()): boolean {
    const found = root.keys.get(key);
    if (found === undefined || !this.stands(root, key)) return false;
    if (found.some((f) => f.fromCaller !== true) || seen.has(root)) return true;
    // What a package leaves to its callers is theirs: nobody here can change the package
    if (root.file.packaged !== undefined) return false;
    const callers = this.callersOf(root);
    if (callers.length === 0) return true;
    const next = new Set([...seen, root]);
    // An effect runs the component again, untrack() reads once on purpose: wrong when some use does neither
    if (found[0]!.code === "W104") return callers.some((c) => !next.has(c) && this.reports(c, key, next));
    // A caller settles it when even one of its uses is right
    const element = elementKey(found[0]!.at);
    return callers.every((c) => (c.keys.get(key)?.length ?? 0) >= (c.times.get(element) ?? 0) && this.reports(c, key, next));
  }

  private rootOf(file: TreeFile, fn: FnNode): Root | undefined { return this.rootsOf(file).get(fn); }

  /** What each function of a file renders, and its top level, with what is wrong there. */
  trees(file: TreeFile): readonly { readonly nodes: readonly RenderNode[]; readonly found: readonly Finding[]; readonly runs: ReadonlySet<TsNode> }[] {
    return [...this.rootsOf(file).values()];
  }

  /**
   * What is wrong in the elements of an HTML file, with the app in it. When
   * nothing says where the app goes, only what is wrong whatever it renders.
   */
  checkPage(page: PageFile): PlacedFinding[] {
    const { interpreter } = this;
    const hosts = [...page.entries].flatMap((name) => {
      const file = interpreter.files.get(name);
      const root = file !== undefined ? this.rootsOf(file).get(undefined) : undefined;
      return root?.on?.page === page ? [root] : [];
    });
    const here = (f: Finding): boolean => f.at.file === page.tree && /^W2|^W11[34]$/.test(f.code);
    const placed = new Map<string, PlacedFinding>();
    const add = (f: Finding, mounts: readonly RenderDetached[]): void => {
      const place = `${f.code}:${f.at.call.getStart()}`;
      if (placed.has(place)) return;
      placed.set(place, {
        code: f.code, node: f.at.call, fixes: [], message: f.message(leaf),
        related: [
          ...(f.with !== undefined && f.with !== f.at ? [{ spot: { node: f.with.call.expression, file: f.with.file }, says: `${formatTag(f.with.tag)} is rendered here` }] : []),
          ...(f.related ?? []),
          // What is missing from the page may belong in the app
          ...(f.with === undefined && (f.code === "W231" || f.code === "W234") ? mounts.map((m) => ({ spot: { node: m.call, file: m.file }, says: "The app is mounted here" })) : []),
        ],
      });
    };
    const [first, ...others] = hosts;
    if (first === undefined) {
      for (const f of findings(unmounted(page, interpreter.K), true, interpreter, undefined, this.review ? { lang: this.language() } : undefined)) if (here(f) && f.unproven !== true) add(f, []);
    } else {
      // Two scripts of a page each show a part of it: only what both leave wrong is
      const same = (f: Finding): string => `${f.code}:${f.at.call.getStart()}`;
      for (const f of first.found) if (here(f) && others.every((o) => o.found.some((g) => here(g) && same(g) === same(f)))) add(f, first.on!.mounts);
    }
    return [...placed.values()];
  }

  /** What a file's top-level statements render, and every function they run. */
  moduleOf(file: TreeFile): { readonly nodes: readonly RenderNode[]; readonly runs: ReadonlySet<TsNode> } {
    const { rendered, runs } = this.rootsOf(file).get(undefined)!;
    return { nodes: rendered, runs };
  }

  check(file: TreeFile): PlacedFinding[] {
    const interpreter = this.interpreter;
    const placed: PlacedFinding[] = [];
    const done = new Map<string, { readonly spot: Spot; readonly says: string }[]>();
    const roots = this.rootsOf(file);

    const ownerOf = (n: TsNode): FnNode | undefined => {
      for (let p: TsNode | undefined = n; p !== undefined; p = p.parent) if (interpreter.isFunction(p) && roots.has(p)) return p;
      return undefined;
    };
    for (const [fn, root] of roots) {
      const inRoot = (f: TreeFile, n: TsNode): boolean => f.file.fileName === file.file.fileName && ownerOf(n) === fn;
      for (const finding of root.found) {
        const { at } = finding;
        const key = findingKey(finding);
        if (finding.fromCaller === true ? !this.reports(root, key) : !this.stands(root, key)) continue;
        // Both elements' calls are the same up to where their paths split: the
        // call after that brings them together, so that is the place to change
        const path = frames(at);
        const otherPath = finding.with !== undefined ? frames(finding.with) : [];
        let split = 0;
        while (split < path.length && path[split] === otherPath[split]) split++;
        const here = path.map((f) => inRoot(f.file, f.call));
        let from = here.indexOf(true, split);
        const direct = from === -1 && inRoot(at.file, at.call);
        if (!direct && from === -1) from = here.lastIndexOf(true);
        if (!direct && from === -1) continue;
        // Reported by the function both elements are in, when it is checked by itself
        const inside = finding.with !== undefined ? path.slice(0, split) : path;
        if (inside.some((f) => {
          const inner = this.enclosingFunction(f.fn) === undefined && f.fn !== fn ? this.rootOf(f.fnFile, f.fn) : undefined;
          return inner !== undefined && this.reports(inner, key);
        })) continue;
        const spot = finding.spots !== undefined ? finding.spots.find((s) => inRoot(s.file, s.node))?.node : finding.spot !== undefined && (finding.spot.inHandler === true ? finding.spot.file.file.fileName === file.file.fileName : inRoot(finding.spot.file, finding.spot.node)) ? finding.spot.node : undefined;
        const node = spot ?? (direct ? at.call : path[from]!.call);
        const group = finding.code === "W223" ? "W114" : finding.code;
        const place = `${group}:${declKey(file.file, node)}`;
        const told = done.get(place);
        if (told !== undefined) {
          // Status() may read two signals: one problem there, about both
          if (finding.spots !== undefined) for (const r of finding.related ?? []) if (r.spot.node !== node && !told.some((t) => t.spot.node === r.spot.node)) told.push(r);
          continue;
        }
        // A mistake in a CSS rule is one mistake, however many elements have it
        const shared = finding.once !== undefined ? `${finding.code}: ${finding.once}` : place;
        if (shared !== place && done.has(shared)) continue;
        const related = [
          ...(direct || node === at.call ? [] : [{ spot: { node: at.call.expression, file: at.file }, says: `${formatTag(at.tag)} is rendered here` }]),
          ...(finding.with !== undefined && finding.with !== at && finding.with.call !== node ? [{ spot: { node: finding.with.call.expression, file: finding.with.file }, says: `${formatTag(finding.with.tag)} is rendered here` }] : []),
          ...(finding.related ?? []).filter((r) => r.spot.node !== node),
        ];
        done.set(place, related).set(shared, related);
        placed.push({
          code: finding.code, node, related,
          // Reported where a component is used, its element is someone else's to change
          fixes: at.made !== undefined || finding.with?.made !== undefined ? [] : finding.fix !== undefined ? finding.fix(file, node) : direct ? fixesFor(finding, interpreter.K) : spot === undefined ? fixesAtCall(finding, path[from]!.call, file, interpreter.K) : [],
          message: finding.message((el) => {
            // Named from the place reported, or from the first call in this function that leads to it
            const list = frames(el);
            const start = el === at ? (direct || node === at.call ? -1 : from) : list.findIndex((f) => inRoot(f.file, f.call));
            const names = start === -1 || (el !== at && inRoot(el.file, el.call)) ? [] : list.slice(start).map((f) => f.name);
            return [...names.map((n) => `${n}()`), leaf(el)].join(" → ");
          }),
        });
      }
    }
    const rendering = (list: readonly RenderNode[]): boolean => list.some((n) => n.kind === "element" || (n.kind === "alt" ? n.branches.some(rendering) : n.kind !== "opaque" && rendering(n.body)));
    const outermost = (n: TsNode): FnNode | undefined => {
      let found: FnNode | undefined;
      for (let p: TsNode | undefined = n; p !== undefined; p = p.parent) if (interpreter.isFunction(p) && roots.has(p)) found = p;
      return found;
    };
    for (const leak of leaks(file, outermost, (fn) => rendering(roots.get(fn as FnNode)?.nodes ?? []))) placed.push({ code: "W121", node: leak.node, message: leak.message, fixes: writerOf(file, interpreter.K).removed(leak.node, leak.component) });
    placed.push(...impurities(file, (f) => this.wrongsOf(f).writes, interpreter), ...strays(file, (f) => this.wrongsOf(f).strays, interpreter));
    for (const key of singleKeys(file, interpreter)) placed.push({ code: "W246", node: key.node, message: key.message, fixes: key.handler.file === file ? writerOf(file, interpreter.K).chord(key.handler.node, key.key) : [] });
    return placed;
  }
}

const leaf = (el: RenderElement): string => el.made === "text" ? "The text" : el.made !== undefined ? formatTag(el.tag) : `${el.call.expression.getText(el.file.file).split(".").pop() ?? el.tag}()`;

// =============================================================================
// Reading an element
// =============================================================================

/** An attribute's value when the source fixes it. */
export function constant(el: RenderElement, attr: string): string | number | boolean | null | undefined {
  const v = el.attrs.get(attr)?.value;
  return v?.k === "lit" ? v.v : undefined;
}

const mayBe = (v: Value | undefined, value: string): boolean => v !== undefined && alternatives(v).some((a) => a.k === "lit" && a.v === value);

function hintsOf(el: RenderElement): CallAttrHints {
  const controls = el.attrs.get("controls")?.value;
  return {
    isHiddenInput: el.tag === "html:input" && mayBe(el.attrs.get("type")?.value, "hidden"),
    hasControls: controls !== undefined && truthy(controls) === true,
    hasItemProp: el.attrs.has("itemprop"),
    isLinkWithoutHref: el.tag === "html:a" && !el.attrs.has("href"),
  };
}

/** A heading's level: `h2()`, or `role: "heading"` with `ariaLevel`; undefined when it isn't one. */
function headingLevel(el: RenderElement): number | undefined {
  const role = el.attrs.get("role")?.value;
  if (role !== undefined) {
    if (role.k !== "lit" || role.v !== "heading") return undefined;
    const level = el.attrs.get("aria-level")?.value;
    if (level !== undefined) return level.k === "lit" && Number(level.v) >= 1 ? Number(level.v) : undefined;
    if (el.open) return undefined;
  }
  const m = /^html:h([1-6])$/.exec(el.tag);
  return m !== null ? Number(m[1]) : role !== undefined ? 2 : undefined;
}

// =============================================================================
// The rules
// =============================================================================

/** Every finding in a tree, in document order. `atTop`: it is what a module's top level renders. */
export function findings(nodes: readonly RenderNode[], atTop: boolean, interpreter: Interpreter, styles?: FileStyles, asks?: { readonly lang: string | undefined }): Finding[] {
  const found: Finding[] = [];
  headScopes(nodes, atTop, found);
  nesting(nodes, found);
  // At the top level each statement is on its own: an element there has no page around it (W103)
  if (atTop) for (const n of nodes) headings([n], found);
  else headings(nodes, found);
  let places = layOut(nodes);
  // What handlers do to an element later is part of what is known about it
  const handlers = listenersOf(places).flatMap((l) => l.handlers);
  if (handlers.length > 0) {
    for (const h of new Set(handlers)) interpreter.trace(h);
    places = layOut(nodes);
  }
  events(places, interpreter, found);
  accessibility(places, interpreter, found, styles, asks);
  stale(nodes, interpreter.K, found);
  return found;
}

/** Call `visit` for each node and go into it with the context `visit` returns, or not at all when it returns undefined. */
function walk<C>(nodes: readonly RenderNode[], context: C, visit: (el: RenderElement, context: C) => C | undefined, detached: C): void {
  for (const n of nodes) {
    if (n.kind === "element") {
      const inner = visit(n, context);
      if (inner !== undefined) walk(n.children, inner, visit, detached);
    } else if (n.kind === "alt") for (const b of n.branches) walk(b, context, visit, detached);
    else if (n.kind === "opt" || n.kind === "repeat") walk(n.body, context, visit, detached);
    else if (n.kind === "detached") walk(n.body, n.onPage === true ? context : detached, visit, detached);
  }
}

/** W113: `title()`, `base()`, `meta()` and `link()` belong in `head()`; `head()` and `body()` don't nest. */
function headScopes(nodes: readonly RenderNode[], atTop: boolean, found: Finding[]): void {
  const HEAD_ONLY = new Set(["html:title", "html:base", "html:meta", "html:link"]);
  type Place = { readonly in: "head" | "body"; readonly el: RenderElement | undefined } | { readonly in: "none"; readonly el: undefined };
  const loose: RenderElement[] = [];
  let body: RenderElement | undefined;
  walk<Place>(nodes, { in: "none", el: undefined }, (el, place) => {
    const add = (message: Finding["message"], hints: readonly Hint[] = []): void => { found.push({ code: "W113", at: el, with: place.el, message, hints }); };
    if (HEAD_ONLY.has(el.tag)) {
      // Microdata `<meta itemprop>` and `<link itemprop>` are valid in the body
      if ((el.tag === "html:meta" || el.tag === "html:link") && el.attrs.has("itemprop")) return undefined;
      if (place.in === "body" || (place.in === "none" && atTop)) add((name) => `${name(el)} renders ${formatTag(el.tag)}, which is only valid inside head(). Move ${name(el).split(" → ")[0]} into head(() => ...).`, place.el === undefined && el.tag === "html:title" ? [{ kind: "wrap", in: "head" }] : [{ kind: "gone", why: "it belongs in head()" }]);
      else if (place.in === "none") loose.push(el);
      return undefined;
    }
    if (el.tag === "html:head") {
      if (place.in === "body") add(() => "head() cannot be called inside body() or a body element. Call head() at the top level or directly inside html(() => ...).", [{ kind: "gone", why: "a page has one, at the top" }]);
      return { in: "head", el };
    }
    if (el.tag === "html:body") {
      if (place.in === "head") add(() => "body() cannot be called inside head(). Call body() at the top level or directly inside html(() => ...).", [{ kind: "gone", why: "a page has one, at the top" }]);
      return { in: "body", el };
    }
    if (el.tag === "html:html") {
      if (place.in !== "none") add(() => "html() cannot be called inside head() or body(). Call html() at the top level of the page.", [{ kind: "gone", why: "a page has one, at the top" }]);
      return { in: "none", el: undefined };
    }
    if (el.tag === "html:noscript" || el.tag === "html:style" || el.tag === "html:script" || el.tag === "html:template") return place;
    if (place.in === "head") return place; // W114's to report
    if (place.in === "none") body ??= el;
    return { in: "body", el };
  }, { in: "body", el: undefined });
  // A function that renders both can't be called anywhere
  if (body !== undefined && !atTop) {
    const other = body;
    for (const el of loose) found.push({ code: "W113", at: el, with: other, hints: [{ kind: "gone", why: "it belongs in head()" }], message: (name) => `This function calls both ${name(el)} (head-only) and body content (${name(other)}). Move ${name(el).split(" → ")[0]} into head(() => ...).` });
  }
}

/** Whether an element may be right inside another, as far as those two go. */
const fits = (child: QualTag, parent: QualTag): boolean =>
  DIRECT_CHILD_ALLOWLIST[parent]?.allowed.has(child) !== false && REQUIRED_DIRECT_PARENT[child]?.parents.includes(parent) !== false;
/** Whether what is around a place allows a plain element of this tag there. */
const allowedUnder = (tag: QualTag, chain: readonly RenderElement[]): boolean => {
  const traits = traitsOfTag(tag, { isHiddenInput: false, hasControls: false, hasItemProp: false, isLinkWithoutHref: false });
  return !chain.some((a) => forbiddenRulesFor(a.tag).some((r) => (traits & r.trait) !== 0));
};
const nameOf = (tag: QualTag): string => tag.slice(tag.indexOf(":") + 1);

/** W114's fixes for an element right inside the wrong one: another element between them, or in place of a plain one. */
function between(el: RenderElement, chain: readonly RenderElement[]): readonly Hint[] {
  const [parent] = chain;
  if (parent === undefined || !el.tag.startsWith("html:") || !parent.tag.startsWith("html:")) return [];
  const hints: Hint[] = [];
  const siblings = parent.children.filter((n) => n.kind === "element");
  for (const tag of ["html:ul", "html:dl", "html:li", "html:tbody", "html:tr", "html:td", "html:dd", "html:colgroup"] as const) {
    if (!allowedUnder(tag, chain)) continue;
    // div(() => { li(); li(); }) is a ul() with another name
    if (parent.tag === "html:div" && !parent.attrs.has("role") && chain[1]?.tag !== "html:dl" && (chain[1] === undefined || fits(tag, chain[1].tag)) && siblings.length === parent.children.length && siblings.every((s) => fits(s.tag, tag) && DIRECT_CHILD_ALLOWLIST[tag]?.allowed.has(s.tag) === true)) hints.push({ kind: "rename", el: parent, to: nameOf(tag) });
    if (fits(el.tag, tag) && DIRECT_CHILD_ALLOWLIST[parent.tag]?.allowed.has(el.tag) !== true && (DIRECT_CHILD_ALLOWLIST[tag]?.allowed.has(el.tag) === true || tag === "html:li" || tag === "html:td" || tag === "html:dd") && fits(tag, parent.tag)) hints.push({ kind: "wrap", in: nameOf(tag) });
  }
  return hints;
}

/** W114's and W223's fixes for an element somewhere inside one that can't have it. */
function apart(el: RenderElement, chain: readonly RenderElement[], ancestor: RenderElement): readonly Hint[] {
  const hints: Hint[] = [];
  // Only text and the like may be in p(): a div() holds anything
  if (ancestor.tag === "html:p" && allowedUnder("html:div", chain.slice(chain.indexOf(ancestor) + 1)) && !el.tag.startsWith("svg:")) hints.push({ kind: "rename", el: ancestor, to: "div" });
  if ((el.tag === "html:div" || el.tag === "html:p") && ancestor.tag !== "html:p" && el.children.every((n) => n.kind === "element" && allowedUnder(n.tag, chain)) && allowedUnder("html:span", chain)) hints.push({ kind: "rename", el, to: "span" });
  if (chain[0] === ancestor) hints.push({ kind: "after", el: ancestor });
  return hints;
}

/** W114 and W223: what may be inside what. */
function nesting(nodes: readonly RenderNode[], found: Finding[]): void {
  type Chain = readonly RenderElement[]; // nearest first
  const HEAD_NESTED = new Set(["html:head>html:body", "html:body>html:head", "html:head>html:html", "html:body>html:html"]);

  const directChild = (el: RenderElement, chain: Chain): boolean => {
    const child = el.tag;
    const parentEl = chain[0];
    const parent = parentEl?.tag;
    const has = (tag: QualTag): RenderElement | undefined => chain.find((a) => a.tag === tag);
    const add = (other: RenderElement | undefined, message: Finding["message"]): true => { found.push({ code: "W114", at: el, with: other, message, hints: between(el, chain) }); return true; };
    if (parentEl === undefined || parent === undefined || el.made === "text") return false;
    // W113's to report
    if (HEAD_NESTED.has(`${parent}>${child}`)) return true;
    if ((child === "html:title" || child === "html:base" || ((child === "html:meta" || child === "html:link") && !el.attrs.has("itemprop"))) && has("html:head") === undefined) return true;

    const svg = has("svg:svg");
    if (child.startsWith("svg:") && child !== "svg:svg") {
      if (svg === undefined && parent !== "svg:foreignObject" && !parent.startsWith("svg:")) return add(parentEl, (name) => `${name(el)} is an SVG element and must be rendered inside svg(() => ...), not ${formatTag(parent)}.`);
    } else if (child.startsWith("html:") && svg !== undefined) {
      return add(svg, (name) => `${name(el)} is an HTML element inside <svg>: the HTML parser breaks out of SVG. Wrap it in svgForeignObject(() => ...).`);
    }

    const head = has("html:head");
    if (parent === "html:noscript" && head !== undefined && !HEAD_NOSCRIPT_ALLOWED.has(child)) {
      return add(parentEl, (name) => `${name(el)} cannot appear inside <head><noscript>. Only link(), style(), and meta() are valid there.`);
    }
    const inDlDiv = parent === "html:div" && chain[1]?.tag === "html:dl";
    if (inDlDiv && !DL_DIV_ALLOWED.has(child)) {
      return add(parentEl, (name) => `${name(el)} cannot be a direct child of <div> inside <dl>. Only dt(), dd(), script(), and template() belong there.`);
    }
    const allow = DIRECT_CHILD_ALLOWLIST[parent];
    if (allow !== undefined && !allow.allowed.has(child)) return add(parentEl, (name) => `${name(el).includes(" → ") ? `${name(el)}: ` : ""}${allow.message(parent, child)}`);
    const required = REQUIRED_DIRECT_PARENT[child];
    if (required !== undefined && !required.parents.includes(parent) && !((child === "html:dt" || child === "html:dd") && inDlDiv)) {
      return add(parentEl, (name) => `${name(el)} must be rendered inside ${required.hint}, not ${formatTag(parent)}.`);
    }
    if (child === "html:area" && has("html:map") === undefined) return add(parentEl, (name) => `${name(el)} must appear inside a <map> element.`);
    return false;
  };

  const ancestors = (el: RenderElement, chain: Chain): void => {
    const traits = traitsOfTag(el.tag, hintsOf(el));
    for (const ancestor of chain) {
      if (ancestor.tag === "html:summary") continue; // may hold a heading
      for (const rule of forbiddenRulesFor(ancestor.tag)) {
        if (!ALL_TRAITS.some((bit) => (traits & rule.trait & bit) !== 0)) continue;
        found.push({ code: rule.code, at: el, with: ancestor, hints: apart(el, chain, ancestor), message: (name) => rule.message(ancestor.tag, name(el)) });
        return;
      }
    }
  };

  walk<Chain>(nodes, [], (el, chain) => {
    if (!directChild(el, chain)) ancestors(el, chain);
    order(el, found);
    if (el.tag === "html:template") return [];
    if (el.tag === "svg:foreignObject") return [el];
    return [el, ...chain];
  }, []);
}

/** W114: how many of a child there may be, and where among its siblings. */
function order(parent: RenderElement, found: Finding[]): void {
  const items = parent.children.filter((n) => n.kind === "element");
  const add = (at: RenderElement, other: RenderElement, message: string, hints: readonly Hint[] = []): void => { found.push({ code: "W114", at, with: other, message: () => message, hints }); };
  const only = (matches: (tag: QualTag) => boolean, what: string): RenderElement | undefined => {
    const same = items.filter((it) => matches(it.tag));
    for (const extra of same.slice(1)) add(extra, same[0]!, `${formatTag(parent.tag)} may contain only one ${what}.`);
    return same[0];
  };
  const is = (tag: QualTag) => (t: QualTag): boolean => t === tag;
  const first = (it: RenderElement | undefined, name: string): void => {
    if (it !== undefined && items[0] !== it) add(it, items[0]!, `${name}() must be the first child of ${formatTag(parent.tag)}.`, [{ kind: "before", el: items[0]! }]);
  };
  switch (parent.tag) {
    case "html:details": first(only(is("html:summary"), "summary()"), "summary"); break;
    case "html:fieldset": first(only(is("html:legend"), "legend()"), "legend"); break;
    case "html:figure": {
      const caption = only(is("html:figcaption"), "figcaption()");
      if (caption !== undefined && items[0] !== caption && items[items.length - 1] !== caption && !parent.children.slice(parent.children.indexOf(caption) + 1).every((n) => n.kind !== "element")) {
        add(caption, items[0]!, "figcaption() must be the first or last child of <figure>.");
      }
      break;
    }
    case "html:picture": {
      const img = only(is("html:img"), "img()");
      if (img !== undefined) for (const it of items.slice(items.indexOf(img))) if (it.tag === "html:source") add(it, img, "source() after img() inside <picture> is ignored by browsers. Put source() before img().", [{ kind: "before", el: img }]);
      break;
    }
    case "html:table":
      first(only(is("html:caption"), "caption()"), "caption");
      only(is("html:thead"), "thead()");
      only(is("html:tfoot"), "tfoot()");
      break;
    case "html:hgroup": only((t) => /^html:h[1-6]$/.test(t), "heading (h1–h6)"); break;
    case "html:head":
      only(is("html:title"), "title()");
      only(is("html:base"), "base()");
      break;
  }
}

/** Give a heading another level. */
const atLevel = (el: RenderElement, level: number): Hint => (/^html:h[1-6]$/.test(el.tag) ? { kind: "rename", el, to: `h${level}` } : { kind: "set", attr: "aria-level", value: String(level) });

/** W210 and W235: heading levels go down one at a time, from a single `h1`. */
function headings(nodes: readonly RenderNode[], found: Finding[]): void {
  type Item =
    | { readonly kind: "heading"; readonly level: number; readonly el: RenderElement }
    | { readonly kind: "alt"; readonly branches: readonly (readonly Item[])[]; readonly caught: boolean }
    | { readonly kind: "opt" | "scope"; readonly body: readonly Item[] };
  const flow = (list: readonly RenderNode[]): Item[] => list.flatMap((n): Item[] => {
    switch (n.kind) {
      case "alt": return [{ kind: "alt", branches: n.branches.map(flow), caught: n.caught === true }];
      case "opt":
      case "repeat": return [{ kind: "opt", body: flow(n.body) }];
      case "detached": return n.onPage === true ? flow(n.body) : [{ kind: "scope", body: flow(n.body) }];
      case "opaque": return [];
      case "element": {
        const level = headingLevel(n);
        if (level !== undefined) return [{ kind: "heading", level, el: n }];
        if (n.tag === "html:head" || n.tag === "html:template" || n.tag === "html:noscript" || n.tag.startsWith("svg:")) return [];
        return n.tag === "html:dialog" ? [{ kind: "scope", body: flow(n.children) }] : flow(n.children);
      }
    }
  });
  /** The branches that are there when nothing fails. */
  const expected = <T,>(it: { readonly caught: boolean }, branches: readonly T[]): readonly T[] => (it.caught ? branches.slice(0, 1) : branches);
  /** An `h1` that `items` always render. */
  const always = (items: readonly Item[]): RenderElement | undefined => {
    for (const it of items) {
      if (it.kind === "heading" && it.level === 1) return it.el;
      if (it.kind === "alt" && it.branches.length > 0) {
        const each = expected(it, it.branches).map(always);
        if (each.every((el) => el !== undefined)) return each[0];
      }
    }
    return undefined;
  };
  interface State { previous: { readonly level: number; readonly el: RenderElement } | undefined; h1: RenderElement | undefined }
  const run = (items: readonly Item[], state: State, later: RenderElement | undefined): State => {
    items.forEach((it, i) => {
      const next = it.kind === "scope" ? undefined : always(items.slice(i + 1)) ?? later;
      if (it.kind === "heading") {
        const { level, el } = it;
        const { previous, h1 } = state;
        if (level === 1 && h1 !== undefined) {
          found.push({ code: "W235", at: el, with: h1, hints: [atLevel(el, 2)], message: (name) => `${name(el)} creates a second level-1 heading (<h1>) after ${name(h1)}. Use a single h1() for the page's main heading and h2()–h6() for subsections.` });
        } else if (previous === undefined && level > 1 && h1 === undefined && next !== undefined) {
          found.push({ code: "W210", at: el, with: next, hints: [{ kind: "lead", el: next }], message: (name) => `${name(el)} appears before h1(). Put h1() first and go down one heading level at a time.` });
        } else if (previous !== undefined && level > previous.level + 1) {
          found.push({ code: "W210", at: el, with: previous.el, hints: [atLevel(el, previous.level + 1)], message: (name) => `${name(el)} follows h${previous.level}() without h${previous.level + 1}(). Go one heading level at a time and use CSS to change how it looks.` });
        }
        state.previous = { level, el };
        if (level === 1) state.h1 ??= el;
      } else if (it.kind === "alt") {
        const ends = expected(it, it.branches.map((b) => run(b, { ...state }, next)));
        if (ends.every((s) => s.h1 !== undefined)) state.h1 ??= ends[0]?.h1;
        const levels = ends.map((s) => s.previous);
        if (levels.length > 0 && levels.every((p) => p !== undefined)) state.previous = levels.reduce((a, b) => (b.level < a.level ? b : a));
      } else if (it.kind === "opt") run(it.body, { ...state }, next);
      else run(it.body, { previous: undefined, h1: undefined }, undefined);
    });
    return state;
  };
  run(flow(nodes), { previous: undefined, h1: undefined }, undefined);
}
