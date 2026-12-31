/**
 * A package's component summary, `fia-analyzer.components.json`: what
 * {@link Interpreter} needs to run the package's components in an app that has
 * only its declaration files.
 *
 * It isn't a description of what the components render, which would have to
 * leave something out. It is their code, as the syntax tree the compiler read,
 * with the facts about it that {@link readTreeFile} asked for and without
 * types and comments. The interpreter runs it as it runs the app's own files,
 * so a call to a package's component is checked like any other.
 */

import type { TsNode, TsSourceFile, TsSyntaxKind } from "./analyzer";
import { err, ok, type Result } from "../result/result";
import type { QualTag } from "./nesting";
import { UNKNOWN, declKey, type CallNode, type DeclRef, type FiaCall, type ForeignRef, type GlobalListener, type TreeFile, type Value } from "./render-tree";

/** The summary's file name, in the package's root folder. */
export const COMPONENTS_FILE = "fia-analyzer.components.json";

/** Changes when an analyzer that reads the old one would misread the new one. */
const FORMAT = 1;

// =============================================================================
// The file
// =============================================================================

/** A node: its kind, where it starts after the node around it does, its length, which properties it has, and those: nodes, lists of nodes, a text, or a kind. */
type NodeData = readonly [kind: number, start: number, length: number, shape?: number, ...parts: PartData[]];
interface NodeList extends ReadonlyArray<NodeData> {}
type PartData = NodeData | NodeList | string | number;
/** A declaration: which file, and which of its nodes. */
type RefData = readonly [file: number, node: number];

interface FileData {
  /** Its path in the package. */
  readonly name: string;
  readonly text: string;
  readonly nodes: NodeData;
  /** The nodes with each answer, for the calls to Fia's functions and the libraries'. */
  readonly calls: Readonly<Record<"fia" | "tags" | "factories" | "helpers" | "libs", Readonly<Record<string, readonly number[]>>>>;
  readonly types: readonly (readonly [Value, readonly number[]])[];
  /** Calls to, and imports of, functions in the package, and in other packages. */
  readonly targets: readonly (readonly [node: number, to: RefData])[];
  readonly imports: readonly (readonly [node: number, to: RefData])[];
  readonly foreign: readonly (readonly [node: number, to: ForeignRef])[];
  readonly external: readonly number[];
  /** Where it reads a getter that is declared outside the package. Missing in older summaries. */
  readonly getters?: readonly number[];
  readonly decls: readonly number[];
  readonly listeners: readonly (Omit<GlobalListener, "call"> & { readonly call: number })[];
  readonly passed: readonly QualTag[];
  readonly setsTitle: boolean;
  /** Where it makes elements without Fia, and the CSS files it imports. */
  readonly made: readonly number[];
  readonly css: readonly string[];
  readonly loads: { readonly files: readonly number[]; readonly computed: boolean };
}

interface SummaryData {
  readonly format: number;
  /** The versions the package's manifests gave when this was written. */
  readonly versions: readonly string[];
  /** The syntax kinds and the shapes nodes refer to: TypeScript numbers its kinds anew in each version. */
  readonly kinds: readonly string[];
  readonly shapes: readonly string[];
  readonly files: readonly FileData[];
  /** What each entry point exports, by the name it has there. */
  readonly exports: Readonly<Record<string, Readonly<Record<string, RefData | ForeignRef>>>>;
}

// =============================================================================
// Syntax trees
// =============================================================================

/**
 * Every property of a node that the analyzer reads and that holds nodes. One
 * that is missing here would be missing on a package's nodes, and nowhere
 * else: `summary.test.ts` reads the analyzer's own source to find those.
 */
export const NODE_PROPERTIES = [
  "argumentExpression", "arguments", "asteriskToken", "block", "body", "caseBlock", "catchClause", "clauses", "condition",
  "declarationList", "declarations", "dotDotDotToken", "elements", "elseStatement", "exportClause", "expression", "finallyBlock", "head",
  "importClause", "incrementor", "initializer", "label", "left", "literal", "moduleSpecifier", "name", "namedBindings", "operand",
  "operatorToken", "parameters", "properties", "propertyName", "questionDotToken", "right", "statement", "statements", "tag", "template",
  "templateSpans", "thenStatement", "tryBlock", "variableDeclaration", "whenFalse", "whenTrue",
] as const;
/** Those that hold types, which say nothing at run time. */
const TYPE_PROPERTIES = ["type", "typeParameters", "typeArguments"] as const;

const isNode = (value: unknown): value is TsNode => typeof value === "object" && value !== null && "forEachChild" in value;
const read = (node: TsNode, name: string): unknown => (name in node ? (node as TsNode & { readonly [name: string]: unknown })[name] : undefined);
const nodesIn = (value: unknown): readonly TsNode[] => (isNode(value) ? [value] : Array.isArray(value) ? value.filter(isNode) : []);

/** A text without its comments, and with one space where there were several. */
class Squeezed {
  readonly text: string;
  /** Where each character went, or the one after it that was kept. */
  private readonly to: Int32Array;
  private readonly kept: Uint8Array;

  /** `leaves`: the parts to keep as they are, in order. `dropped`: those to leave out. */
  constructor(source: string, leaves: readonly (readonly [number, number])[], dropped: readonly (readonly [number, number])[]) {
    this.kept = new Uint8Array(source.length);
    this.to = new Int32Array(source.length + 1);
    // What is between two leaves is punctuation, keywords, space and comments
    const between = (start: number, end: number): void => {
      for (const m of source.slice(start, end).matchAll(/\/\*[\s\S]*?\*\/|\/\/[^\n\r\u2028\u2029]*|\s+|[^\s/]+|\//g)) {
        const at = start + m.index;
        if (m[0].startsWith("/*") || m[0].startsWith("//")) continue;
        this.kept.fill(1, at, /^\s/.test(m[0]) ? at + 1 : at + m[0].length);
      }
    };
    let at = 0;
    for (const [start, end] of [...leaves, ...dropped].sort((a, b) => a[0] - b[0] || a[1] - b[1])) {
      if (start > at) between(at, start);
      at = Math.max(at, end);
    }
    between(at, source.length);
    for (const [start, end] of leaves) this.kept.fill(1, start, end);
    for (const [start, end] of dropped) this.kept.fill(0, start, end);
    let text = "";
    let run = 0;
    let length = 0;
    for (let i = 0; i <= source.length; i++) {
      this.to[i] = length;
      if (this.kept[i] === 1) length++;
      else {
        text += source.slice(run, i);
        run = i + 1;
      }
    }
    this.text = text;
  }

  start(at: number): number { return this.to[at]!; }
  end(at: number): number { return at === 0 ? 0 : this.to[at - 1]! + this.kept[at - 1]!; }
}

/** The lists of names that nodes refer to by number. */
class Names {
  readonly list: string[] = [];
  private readonly at = new Map<string, number>();
  of(name: string): number {
    let i = this.at.get(name);
    if (i === undefined) {
      i = this.list.push(name) - 1;
      this.at.set(name, i);
    }
    return i;
  }
}

/** The name of each kind; not `FirstAssignment` and the like, which stand for another kind in each version. */
function kindNames(K: TsSyntaxKind): ReadonlyMap<number, string> {
  const names = new Map<number, string>();
  for (const [name, kind] of Object.entries(K)) if (typeof kind === "number" && !/^(?:First|Last)[A-Z]/.test(name) && !names.has(kind)) names.set(kind, name);
  return names;
}

/** A file's tree as data, with the number each node got. */
function writeTree(file: TsSourceFile, K: TsSyntaxKind, named: ReadonlyMap<number, string>, kinds: Names, shapes: Names): { readonly nodes: NodeData; readonly text: string; readonly ids: ReadonlyMap<TsNode, number> } {
  const typesOnly = (n: TsNode): boolean => n.kind === K.InterfaceDeclaration || n.kind === K.TypeAliasDeclaration;
  const childrenOf = (node: TsNode): readonly TsNode[] => {
    const types = new Set(TYPE_PROPERTIES.flatMap((p) => nodesIn(read(node, p))));
    const children: TsNode[] = [];
    node.forEachChild((n) => { if (!types.has(n) && !typesOnly(n)) children.push(n); });
    return children;
  };
  const leaves: [number, number][] = [];
  const dropped: [number, number][] = [];
  const measure = (node: TsNode): void => {
    const children = childrenOf(node);
    const keeps = new Set(children);
    let isLeaf = node !== file;
    node.forEachChild((n) => {
      isLeaf = false;
      if (!keeps.has(n)) dropped.push([n.getStart(file), n.end]);
    });
    if (isLeaf) leaves.push([node.getStart(file), node.end]);
    children.forEach(measure);
  };
  measure(file);
  const squeezed = new Squeezed(file.text, leaves, dropped);

  const ids = new Map<TsNode, number>();
  const kindOf = (kind: number): number => kinds.of(named.get(kind) ?? "Unknown");
  const write = (node: TsNode, from: number): NodeData => {
    ids.set(node, ids.size);
    const start = node === file ? 0 : squeezed.start(node.getStart(file));
    const length = (node === file ? squeezed.text.length : squeezed.end(node.end)) - start;
    const children = childrenOf(node);
    const names: string[] = [];
    const parts: PartData[] = [];
    // A list with nothing in it is still there
    const lists = new Map<string, NodeData[]>();
    const place = new Map<TsNode, string>();
    for (const name of NODE_PROPERTIES) {
      const value = read(node, name);
      if (Array.isArray(value)) lists.set(name, []);
      for (const n of nodesIn(value)) place.set(n, name);
    }
    // In the order they are in, so that visiting a node's children visits them as the compiler does
    for (const child of children) {
      const name = place.get(child) ?? "";
      const list = lists.get(name);
      const data = write(child, start);
      if (list !== undefined) {
        if (list.length === 0) { names.push(`${name}[]`); parts.push(list); }
        list.push(data);
      } else { names.push(name); parts.push(data); }
    }
    for (const [name, list] of lists) if (list.length === 0) { names.push(`${name}[]`); parts.push(list); }
    const text = node === file || node.kind === K.Identifier ? undefined : read(node, "text");
    if (typeof text === "string") { names.push("text"); parts.push(text); }
    const operator = read(node, "operator");
    if (typeof operator === "number") { names.push("operator"); parts.push(kindOf(operator)); }
    const at = [kindOf(node.kind), start - from, length] as const;
    return names.length === 0 ? at : [...at, shapes.of(names.join(" ")), ...parts];
  };
  return { nodes: write(file, 0), text: squeezed.text, ids };
}

/** A node read back from a summary. */
class PackagedNode implements TsNode {
  readonly kind: number;
  readonly parent: TsNode | undefined;
  readonly end: number;
  private readonly start: number;
  private readonly root: { readonly text: string };
  private readonly children: TsNode[] = [];

  constructor(kind: number, parent: TsNode | undefined, start: number, end: number, root: { readonly text: string } | undefined) {
    this.kind = kind;
    this.parent = parent;
    this.start = start;
    this.end = end;
    this.root = root ?? this as TsNode as TsSourceFile;
  }
  forEachChild<T>(visit: (node: TsNode) => T): T | undefined {
    for (const child of this.children) {
      const found = visit(child);
      if (found !== undefined) return found;
    }
    return undefined;
  }
  getStart(): number { return this.start; }
  getText(): string { return this.root.text.slice(this.start, this.end); }
  /** Give it a property, and what is in it as children. */
  has(name: string, value: TsNode | readonly TsNode[] | string | number): void {
    if (typeof value === "object") this.children.push(...nodesIn(value));
    if (name !== "") Object.defineProperty(this, name, { value, enumerable: true });
  }
}

/** The file a package's nodes are in. Its places are in the squeezed text: nothing reports them. */
class PackagedFile extends PackagedNode implements TsSourceFile {
  readonly fileName: string;
  readonly text: string;
  readonly isDeclarationFile = false;
  constructor(fileName: string, text: string, kind: number) {
    super(kind, undefined, 0, text.length, undefined);
    this.fileName = fileName;
    this.text = text;
  }
  getLineAndCharacterOfPosition(position: number): { readonly line: number; readonly character: number } { return { line: 0, character: position }; }
}

// =============================================================================
// Writing one
// =============================================================================

/** What to write in a summary. */
export interface SummarySource {
  readonly K: TsSyntaxKind;
  /** The folder the package's paths are relative to. */
  readonly root: string;
  readonly versions: readonly string[];
  /** The files of the project it is made from. */
  readonly files: ReadonlyMap<string, TreeFile>;
  readonly exports: ReadonlyMap<string, ReadonlyMap<string, DeclRef | ForeignRef>>;
}

export const isForeign = (ref: DeclRef | ForeignRef): ref is ForeignRef => "module" in ref;

/** Write a summary of what a package's entry points export, and everything that uses. */
export function writeSummary({ K, root, versions, files, exports }: SummarySource): string {
  const order = new Map<string, number>();
  const used: TreeFile[] = [];
  const include = (fileName: string): number | undefined => {
    const known = order.get(fileName);
    const file = files.get(fileName);
    if (known !== undefined || file === undefined) return known;
    order.set(fileName, used.length);
    return used.push(file) - 1;
  };
  for (const names of exports.values()) for (const ref of names.values()) if (!isForeign(ref)) include(ref.fileName);
  for (const file of used) {
    // (what a file only imports runs too, and may listen to the page)
    for (const name of [...[...file.targets.values(), ...file.imports.values()].map((ref) => ref.fileName), ...file.loads.files]) include(name);
  }

  const kinds = new Names();
  const shapes = new Names();
  const named = kindNames(K);
  const trees = used.map((file) => writeTree(file.file, K, named, kinds, shapes));
  const refOf = ({ fileName, key }: DeclRef): RefData | undefined => {
    const at = order.get(fileName);
    const decl = files.get(fileName)?.decls.get(key);
    const node = at === undefined || decl === undefined ? undefined : trees[at]!.ids.get(decl);
    return node === undefined ? undefined : [at!, node];
  };

  const data = used.map((file, i): FileData => {
    const { ids, text, nodes } = trees[i]!;
    const each = <V, T>(map: Iterable<readonly [TsNode, V]>, as: (value: V) => T | undefined): [number, T][] => [...map].flatMap(([node, value]): [number, T][] => {
      const id = ids.get(node);
      const to = id === undefined ? undefined : as(value);
      return to === undefined ? [] : [[id!, to]];
    });
    const same = <T>(value: T): T => value;
    const grouped = (map: ReadonlyMap<CallNode, string>): Record<string, number[]> => {
      const groups: Record<string, number[]> = {};
      for (const [id, name] of each(map, same)) (groups[name] ??= []).push(id);
      return groups;
    };
    const types = new Map<string, [Value, number[]]>();
    for (const [id, value] of each(file.types, (v) => (v.k === "?" && v.is === undefined ? undefined : v))) {
      const key = JSON.stringify(value);
      const known = types.get(key);
      if (known === undefined) types.set(key, [value, [id]]);
      else known[1].push(id);
    }
    return {
      name: nameIn(root, file.file.fileName), text, nodes,
      calls: { fia: grouped(file.fia), tags: grouped(file.tagOf), factories: grouped(file.factoryOf), helpers: grouped(file.helperOf), libs: grouped(file.libOf) },
      types: [...types.values()],
      targets: each(file.targets, refOf), imports: each(file.imports, refOf), foreign: each(file.foreign, ({ module, exported, name }): ForeignRef => ({ module, exported, name })),
      external: [...file.external].flatMap((n) => ids.get(n) ?? []),
      getters: [...file.getters].flatMap(([n, path]) => (order.has(path) ? [] : ids.get(n) ?? [])),
      decls: [...file.decls.values()].flatMap((n) => ids.get(n) ?? []),
      listeners: file.globalListeners.flatMap(({ call, ...listener }) => { const id = ids.get(call); return id === undefined ? [] : [{ ...listener, call: id }]; }),
      passed: [...file.passed], setsTitle: file.setsTitle,
      made: file.made.flatMap((n) => ids.get(n) ?? []), css: file.css.map(({ specifier }) => specifier),
      loads: { files: file.loads.files.flatMap((name) => order.get(name) ?? []), computed: file.loads.computed },
    };
  });
  const summary: SummaryData = {
    format: FORMAT, versions, kinds: kinds.list, shapes: shapes.list, files: data,
    exports: Object.fromEntries([...exports].map(([entry, names]) => [entry, Object.fromEntries([...names].flatMap(([name, ref]) => {
      const to = isForeign(ref) ? { module: ref.module, exported: ref.exported, name: ref.name } : refOf(ref);
      return to === undefined ? [] : [[name, to]];
    }))])),
  };
  return `${JSON.stringify(summary)}\n`;
}

/** A file's path in the package: one outside it only by its name, as the rest says where someone keeps their files. */
function nameIn(root: string, fileName: string): string {
  return fileName.startsWith(`${root}/`) ? fileName.slice(root.length + 1) : fileName.slice(fileName.lastIndexOf("/") + 1);
}

// =============================================================================
// Reading one
// =============================================================================

/** A package whose summary was read. */
export interface PackageSummary {
  readonly versions: readonly string[];
  readonly files: readonly TreeFile[];
  readonly exports: ReadonlyMap<string, ReadonlyMap<string, DeclRef | ForeignRef>>;
}

const isObject = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === "object" && value !== null && !Array.isArray(value);
/** Whether it has the parts of a summary. What they hold is this module's own writing. */
const isSummary = (value: unknown): value is SummaryData => isObject(value) && Array.isArray(value["versions"]) && Array.isArray(value["kinds"]) && Array.isArray(value["shapes"]) && Array.isArray(value["files"]) && isObject(value["exports"]);

/** Read a summary, or say why it can't be used. `root`: the package's folder. */
export function readSummary(text: string, root: string, K: TsSyntaxKind): Result<PackageSummary, string> {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return err("isn't JSON");
  }
  if (isObject(json) && typeof json["format"] === "number" && json["format"] !== FORMAT) return err(json["format"] > FORMAT ? "needs a newer @fia/core" : "was written by an older @fia/core");
  if (!isSummary(json)) return err("isn't a component summary");
  try {
    return ok(revive(json, root, K));
  } catch {
    return err("is damaged");
  }
}

function revive(summary: SummaryData, root: string, K: TsSyntaxKind): PackageSummary {
  const numbers = new Map(Object.entries(K));
  // (a kind this TypeScript doesn't have is one nothing here looks for)
  const kinds = summary.kinds.map((name) => numbers.get(name) ?? -1);
  const shapes = summary.shapes.map((shape) => shape.split(" ").map((name) => name.replace("[]", "")));
  const trees = summary.files.map((data) => {
    const file = new PackagedFile(`${root}/${data.name}`, data.text, K.SourceFile);
    const nodes: TsNode[] = [];
    const fill = (node: PackagedNode, start: number, [, , , shape, ...parts]: NodeData): void => {
      nodes.push(node);
      const make = (child: NodeData): TsNode => {
        const at = start + child[1];
        const made = new PackagedNode(kinds[child[0]]!, node, at, at + child[2], file);
        fill(made, at, child);
        return made;
      };
      const isOne = (part: NodeData | NodeList): part is NodeData => typeof part[0] === "number";
      parts.forEach((part, i) => {
        const name = shapes[shape!]![i]!;
        node.has(name, typeof part === "string" ? part : typeof part === "number" ? kinds[part]! : isOne(part) ? make(part) : part.map(make));
      });
    };
    fill(file, 0, data.nodes);
    return { file, nodes };
  });
  const refOf = ([file, node]: RefData): DeclRef => {
    const tree = trees[file]!;
    return { fileName: tree.file.fileName, key: declKey(tree.file, tree.nodes[node]!) };
  };
  const files = summary.files.map((data, i): TreeFile => {
    const { file, nodes } = trees[i]!;
    const at = (id: number): TsNode => nodes[id]!;
    const callAt = (id: number): CallNode => at(id) as CallNode;
    const each = <T extends string>(groups: Readonly<Record<string, readonly number[]>>): Map<CallNode, T> => new Map(Object.entries(groups).flatMap(([name, ids]) => ids.map((id): [CallNode, T] => [callAt(id), name as T])));
    return {
      file, source: data.text, packaged: root,
      fia: each<FiaCall>(data.calls.fia), tagOf: each<QualTag>(data.calls.tags), factoryOf: each(data.calls.factories), helperOf: each(data.calls.helpers), libOf: each(data.calls.libs),
      targets: new Map(data.targets.map(([id, to]) => [callAt(id), refOf(to)])),
      imports: new Map(data.imports.map(([id, to]) => [at(id), refOf(to)])),
      foreign: new Map(data.foreign.map(([id, to]) => [at(id), to])),
      types: new Map(data.types.flatMap(([value, ids]) => { const v = valueFrom(value); return ids.map((id): [TsNode, Value] => [at(id), v]); })),
      external: new Set(data.external.map(at)),
      getters: new Map((data.getters ?? []).map((id) => [at(id), ""])),
      decls: new Map(data.decls.map((id) => [declKey(file, at(id)), at(id)])),
      globalListeners: data.listeners.map((l) => ({ ...l, type: l.type, call: callAt(l.call) })),
      passed: new Set(data.passed), setsTitle: data.setsTitle,
      made: data.made.map(at), css: data.css.map((specifier) => ({ specifier })),
      loads: { files: data.loads.files.map((f) => trees[f]!.file.fileName), unresolved: [], computed: data.loads.computed },
    };
  });
  const exports = new Map(Object.entries(summary.exports).map(([entry, names]) => [entry, new Map(Object.entries(names).map(([name, ref]): [string, DeclRef | ForeignRef] => [name, "module" in ref ? ref : refOf(ref)]))]));
  return { versions: summary.versions, files, exports };
}

/** A value of a type, as JSON has it: it leaves out `undefined`. */
function valueFrom(v: Value): Value {
  switch (v.k) {
    case "lit": return "v" in v ? v : { k: "lit", v: undefined };
    case "one": return { k: "one", of: v.of.map(valueFrom) };
    case "arr": return { ...v, item: valueFrom(v.item) };
    case "sig": return { ...v, of: valueFrom(v.of) };
    case "?": return v.is === undefined ? UNKNOWN : v;
    default: return v;
  }
}
