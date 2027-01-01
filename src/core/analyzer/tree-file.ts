/**
 * Reads what {@link Interpreter} needs to know about a source file from the
 * TypeScript compiler: which calls are Fia's, where names are declared, and
 * what the types say about values. Requests are batched, one of each kind per
 * file, and answers about a type are kept for the whole project.
 */

import type { TsChecker, TsNode, TsProject, TsSourceFile, TsSymbol, TsSyntaxKind, TsType } from "./analyzer";
import type { QualTag } from "./nesting";
import { installedName } from "./packages";
import { UNKNOWN, declKey, lit, oneOf, type CallNode, type DeclRef, type FiaCall, type ForeignRef, type GlobalListener, type Loads, type PatternNode, type TreeFile, type Value } from "./render-tree";

/**
 * Fia's files that declare the types check() looks for, wherever the package
 * is installed: the TypeScript source (a checkout, or JSR for Deno), or the
 * declaration files JSR's npm layer ships (`_dist/src/core/...d.ts`).
 */
export const FIA_FILE = /(?:^|\/)core\/(reactivity\/reactivity|control\/control|result\/(?:result|fetch)|svg\/svg|mount|query|elements\/\w+)(?:\.d)?\.ts$/i;
/** Fia's modules with functions that run a callback, or send a request. */
const FIA_HELPER_FILE = /(?:^|\/)core\/(?:reactivity\/reactivity|context\/context|result\/(?:result|fetch)|query)(?:\.d)?\.ts$/i;
/** Where Fia gives an element's own methods the types of its props: `classList.add()`, `getAttribute()`. */
const TYPED_DOM_FILE = /(?:^|\/)core\/elements\/(?:class-names|element-attributes)(?:\.d)?\.ts$/;
const LIB_FILE = /(?:^|\/)lib\.[\w.]+\.d\.ts$/;
/** Where Bun's and Node's types declare the global timers, which then hide the DOM library's (not `node:timers/promises`). */
const TIMER_FILE = /(?:^|\/)(?:bun-types\/globals|@types\/node\/(?:web-globals\/)?(?:timers|globals))\.d\.ts$/;
/** Where Bun's and Node's types declare the global `fetch()`. */
const FETCH_FILE = /(?:^|\/)(?:bun-types\/globals|undici-types\/fetch|@types\/node\/(?:web-globals\/fetch|globals))\.d\.ts$/;
/** Types of a runtime outside the browser, whose functions put nothing on a page. */
const RUNTIME_FILE = /\/(?:bun-types|undici-types|@types\/(?:node|bun))\//;
const TIMERS = new Set(["setTimeout", "setInterval", "queueMicrotask"]);
const CONTROL = new Set(["Show", "Each", "Match", "Catch", "Portal"]);
const MOUNT = new Set(["mount", "hydrate"]);
const HEAD_ONLY_FACTORIES = new Set(["TitleElementFactory", "BaseElementFactory", "LinkElementFactory", "MetaElementFactory"]);
const SHARED_FACTORIES = new Set(["StyleElementFactory", "ScriptElementFactory", "TemplateElementFactory"]);

/** Files check() reads: not dependencies, declaration files or Fia itself. */
export function defaultInclude(fileName: string): boolean {
  return !fileName.includes("/node_modules/") && !FIA_FILE.test(fileName) && !fileName.endsWith(".d.ts");
}

/**
 * Which Fia function a callee is, from the symbol of its type: a function's
 * own symbol (`$e`, `Show`), or the interface an element factory is
 * declared with (`TextElementFactory<"p">`). Types survive imports, renames
 * and globals, so this finds `p` however it got into scope.
 */
function classify(symbol: TsSymbol): FiaCall | undefined {
  const file = FIA_FILE.exec(symbol.declarations[0]?.path ?? "")?.[1];
  if (file === undefined) return undefined;
  if (file === "reactivity/reactivity") return symbol.name === "$e" ? "effect" : symbol.name === "$" ? "signal" : undefined;
  if (file === "control/control") return CONTROL.has(symbol.name) ? "control" : undefined;
  if (file === "mount") return MOUNT.has(symbol.name) ? "mount" : undefined;
  if (symbol.name === "DocumentElementFactory" || symbol.name === "HtmlElementFactory") return "document";
  if (HEAD_ONLY_FACTORIES.has(symbol.name)) return "headOnly";
  if (SHARED_FACTORIES.has(symbol.name)) return "shared";
  return symbol.name.endsWith("ElementFactory") ? "element" : undefined;
}

/** What a callee's type says, once per type. */
interface Callee {
  readonly kind: FiaCall | undefined;
  readonly factory: string | undefined;
  readonly tag: QualTag | undefined;
  readonly helper: string | undefined;
  readonly lib: string | undefined;
  readonly target: DeclRef | undefined;
  /** Whether it is declared outside the project, or has no type. */
  readonly external: boolean;
  /** What it creates when it may be one of several element functions. */
  readonly tags?: readonly QualTag[];
}

/** What has an `append()` that isn't about elements. */
const FIELDS: ReadonlySet<string> = new Set(["FormData", "Headers", "URLSearchParams"]);
const NOTHING: Callee = { kind: undefined, factory: undefined, tag: undefined, helper: undefined, lib: undefined, target: undefined, external: false };
const EXTERNAL: Callee = { ...NOTHING, external: true };

/** Answers about types, shared by every file of a project. */
export class TypeFacts {
  private readonly checker: TsChecker;
  private readonly project: TsProject;
  private readonly K: TsSyntaxKind;
  private readonly symbols = new Map<number, Promise<TsSymbol | undefined>>();
  private readonly values = new Map<number, Promise<Value>>();
  private readonly callees = new Map<number, Promise<Callee>>();

  /** Where Fia's own source is. */
  private readonly fiaRoots: readonly string[];

  constructor(project: TsProject, K: TsSyntaxKind, fiaRoots: readonly string[] = []) {
    this.fiaRoots = fiaRoots;
    this.project = project;
    this.checker = project.checker;
    this.K = K;
  }

  /** Whether a file is Fia's own, installed or linked. */
  private isFia(path: string): boolean { return this.fiaRoots.some((root) => path.startsWith(root)); }

  symbolOf(type: TsType): Promise<TsSymbol | undefined> {
    let known = this.symbols.get(type.id);
    if (known === undefined) this.symbols.set(type.id, (known = type.getSymbol()));
    return known;
  }

  calleeOf(type: TsType | undefined): Promise<Callee> {
    if (type === undefined) return Promise.resolve(NOTHING);
    let known = this.callees.get(type.id);
    if (known === undefined) this.callees.set(type.id, (known = this.readCallee(type)));
    return known;
  }

  private async readCallee(type: TsType): Promise<Callee> {
    if (type.isUnionType()) {
      // e.dataTransfer?.getData: the method, or undefined
      const members = (await type.getTypes()).filter((m) => !(m.isIntrinsicType() && (m.intrinsicName === "undefined" || m.intrinsicName === "null")));
      if (members.length === 1) return this.calleeOf(members[0]);
      const each = await Promise.all(members.map((m) => this.calleeOf(m)));
      return { ...NOTHING, external: each.some((c) => c.external), tags: each.flatMap((c) => (c.tag !== undefined ? [c.tag] : c.tags ?? [])) };
    }
    if (type.isIntersectionType()) {
      // window.addEventListener: Window's and globalThis's, one function
      const [first, ...rest] = await Promise.all((await type.getTypes()).map((m) => this.calleeOf(m)));
      return first?.lib !== undefined && rest.every((c) => c.lib === first.lib) ? first : NOTHING;
    }
    if (type.isIntrinsicType()) return type.intrinsicName === "any" || type.intrinsicName === "error" ? EXTERNAL : NOTHING;
    const symbol = await this.symbolOf(type);
    const decl = symbol?.declarations[0];
    if (symbol === undefined || decl === undefined) return NOTHING;
    const kind = classify(symbol);
    if (kind === "control") return { ...NOTHING, kind, factory: symbol.name };
    if (kind === "element" || kind === "headOnly" || kind === "shared" || kind === "document") {
      return { ...NOTHING, kind, factory: symbol.name, tag: await this.readTag(type, symbol) };
    }
    if (kind !== undefined) return { ...NOTHING, kind };
    if (LIB_FILE.test(decl.path) || TYPED_DOM_FILE.test(decl.path) || (TIMERS.has(symbol.name) && TIMER_FILE.test(decl.path)) || (symbol.name === "fetch" && FETCH_FILE.test(decl.path))) {
      // form.append("name", value) puts no element anywhere, as box.append(el) does: it is more like set()
      const isField = symbol.name === "append" && FIELDS.has((await symbol.getParent())?.name ?? "");
      return { ...NOTHING, lib: isField ? "set" : symbol.name };
    }
    if (FIA_HELPER_FILE.test(decl.path)) return { ...NOTHING, helper: symbol.name };
    // Fia linked as source is like an installed one: what the analyzer knows about it is above, and running its code takes minutes
    if (this.isFia(decl.path)) return NOTHING;
    if (!defaultInclude(decl.path)) return RUNTIME_FILE.test(decl.path) ? NOTHING : EXTERNAL;
    return { ...NOTHING, target: await this.refOf(symbol) };
  }

  /** The tag a factory creates: `TextElementFactory<"p">`'s argument, or the one its name says. */
  private async readTag(type: TsType, symbol: TsSymbol): Promise<QualTag | undefined> {
    const svg = /\/svg\/svg(?:\.d)?\.ts$/i.test(symbol.declarations[0]?.path ?? "");
    if (type.isTypeReference()) {
      const [arg] = await this.checker.getTypeArguments(type);
      if (arg?.isStringLiteralType() === true) return `${svg ? "svg" : "html"}:${arg.value}`;
    }
    const name = symbol.name.replace(/ElementFactory$/, "").toLowerCase();
    return name === "anchor" ? "html:a" : name === "" ? undefined : `html:${name}`;
  }

  /** The function or variable in the project a symbol stands for. */
  async refOf(symbol: TsSymbol): Promise<DeclRef | undefined> {
    const K = this.K;
    const decl = symbol.declarations[0];
    if (decl === undefined || !defaultInclude(decl.path) || this.isFia(decl.path)) return undefined;
    const wanted = new Set([K.FunctionDeclaration, K.ArrowFunction, K.FunctionExpression, K.VariableDeclaration, K.ExportAssignment, K.MethodDeclaration]);
    if (!wanted.has(decl.kind)) return undefined;
    const node = await decl.resolve();
    const file = node !== undefined ? await this.project.program.getSourceFile(decl.path) : undefined;
    if (node === undefined || file === undefined || file.isDeclarationFile) return undefined;
    return { fileName: file.fileName, key: declKey(file, node) };
  }

  /** The function or variable of a package a symbol stands for. */
  foreignOf(symbol: TsSymbol): { readonly name: string; readonly path: string } | undefined {
    const K = this.K;
    const decl = symbol.declarations[0];
    if (decl === undefined || (decl.kind !== K.FunctionDeclaration && decl.kind !== K.VariableDeclaration && decl.kind !== K.ExportAssignment)) return undefined;
    const { path } = decl;
    return defaultInclude(path) || FIA_FILE.test(path) || this.isFia(path) || LIB_FILE.test(path) || RUNTIME_FILE.test(path) ? undefined : { name: symbol.name, path };
  }

  /** The file that declares a property as a getter. Those of the browser, the runtime and Fia run none of the app's code. */
  getterOf(property: TsSymbol | undefined): string | undefined {
    const path = property?.declarations.find((d) => d.kind === this.K.GetAccessor)?.path;
    return path === undefined || LIB_FILE.test(path) || RUNTIME_FILE.test(path) || FIA_FILE.test(path) || this.isFia(path) ? undefined : path;
  }

  /** Whether a type is a class or an interface that no file of the project declares. */
  async isDeclaredElsewhere(type: TsType): Promise<boolean> {
    const path = (await this.symbolOf(type))?.declarations[0]?.path;
    return path !== undefined && !defaultInclude(path) && !LIB_FILE.test(path) && !RUNTIME_FILE.test(path) && !FIA_FILE.test(path) && !this.isFia(path);
  }

  valueOf(type: TsType | undefined): Promise<Value> {
    if (type === undefined) return Promise.resolve(UNKNOWN);
    let known = this.values.get(type.id);
    if (known === undefined) {
      this.values.set(type.id, Promise.resolve(UNKNOWN)); // a type that contains itself
      known = this.readValue(type);
      this.values.set(type.id, known);
    }
    return known;
  }

  private async readValue(type: TsType): Promise<Value> {
    if (type.isUnionType()) {
      const members = await type.getTypes();
      if (members.length > 40) return UNKNOWN;
      const values: Value[] = [];
      for (const m of members) values.push(await this.valueOf(m));
      const isBoolean = (v: Value): boolean => v.k === "lit" && typeof v.v === "boolean";
      return values.filter(isBoolean).length > 1 ? oneOf([...values.filter((v) => !isBoolean(v)), { k: "bool" }]) : oneOf(values);
    }
    if (type.isStringLiteralType() || type.isNumberLiteralType() || type.isBooleanLiteralType()) return lit(type.value);
    if (type.isIntrinsicType()) {
      switch (type.intrinsicName) {
        case "string": return { k: "str" };
        case "number": return { k: "num" };
        case "boolean": return { k: "bool" };
        case "null": return lit(null);
        case "undefined":
        case "void": return lit(undefined);
        default: return UNKNOWN;
      }
    }
    if (type.isTemplateLiteralType() || type.isStringMappingType()) return { k: "str" };
    if (type.isIntersectionType()) return { k: "?", is: "obj" };
    if (!type.isObjectType()) return UNKNOWN;
    const symbol = await this.symbolOf(type);
    const path = symbol?.declarations[0]?.path ?? "";
    if ((symbol?.name === "Signal" || symbol?.name === "WritableSignal") && FIA_FILE.test(path)) {
      const [of] = type.isTypeReference() ? await this.checker.getTypeArguments(type) : [];
      return { k: "sig", of: await this.valueOf(of), writable: symbol.name === "WritableSignal" };
    }
    if ((symbol?.name === "Array" || symbol?.name === "ReadonlyArray") && LIB_FILE.test(path)) {
      const [of] = await this.checker.getTypeArguments(type);
      return { k: "arr", item: await this.valueOf(of) };
    }
    const callable = (await this.checker.getSignaturesOfType(type, 0)).length > 0;
    return { k: "?", is: callable ? "fn" : "obj" };
  }
}

/** A file's facts, with the other project files it refers to. */
export interface ReadFile {
  readonly tree: TreeFile;
  readonly calls: readonly CallNode[];
  readonly refFiles: ReadonlySet<string>;
  /** The files it imports, types included. */
  readonly dependsOn: readonly string[];
}

/** What comes before the name of a module: `from`, `import`, `import(`, `require(`. */
const SPECIFIER = /(?:\bfrom|\bimport|\b(?:import|require)\s*\()\s*(?:\/\*[^*]*\*\/\s*)*$/;

/** The names of the modules a file imports. */
function specifiersIn(file: TsSourceFile, K: TsSyntaxKind): TsNode[] {
  const found: TsNode[] = [];
  const visit = (n: TsNode): void => {
    if (n.kind === K.StringLiteral || n.kind === K.NoSubstitutionTemplateLiteral) {
      const start = n.getStart(file);
      if (SPECIFIER.test(file.text.slice(Math.max(0, start - 100), start))) found.push(n);
    } else n.forEachChild(visit);
  };
  file.forEachChild(visit);
  return found;
}

const filesOf = (modules: readonly (TsSymbol | undefined)[]): string[] => [...new Set(modules.flatMap((s) => s?.declarations.map((d) => d.path) ?? []))];

/** What a file's imports load, by its text and the modules they name. */
function loadsOf(calls: readonly CallNode[], file: TsSourceFile, specifiers: readonly TsNode[], modules: readonly (TsSymbol | undefined)[]): Loads {
  const named = new Set(specifiers);
  // import(`./pages/${name}.ts`), import.meta.glob("./pages/*.ts"): which files that loads isn't known
  const computed = calls.some((c) => {
    const callee = c.expression.getText(file);
    return ((callee === "import" || callee === "require") && !named.has(c.arguments[0]!)) || callee.startsWith("import.meta.glob");
  });
  // A file without imports and exports of its own is no module, so its name stands for no symbol
  const unresolved = specifiers.filter((_, i) => modules[i] === undefined).map((n) => n.getText(file).slice(1, -1)).filter((name) => name.startsWith("."));
  return { files: filesOf(modules), unresolved, computed };
}

/** The files a file imports, types included. */
export async function importsOf(file: TsSourceFile, project: TsProject, K: TsSyntaxKind): Promise<readonly string[]> {
  const specifiers = specifiersIn(file, K);
  return specifiers.length === 0 ? [] : filesOf(await project.checker.getSymbolAtLocation(specifiers));
}

interface Named extends TsNode { readonly name?: TsNode }
interface ElementAccess extends TsNode { readonly argumentExpression: TsNode }

/** What a symbol stands for, wherever it was imported or passed on from. */
export async function targetOf(symbol: TsSymbol, project: TsProject, K: TsSyntaxKind): Promise<TsSymbol> {
  const kind = symbol.declarations[0]?.kind;
  return kind === K.ImportSpecifier || kind === K.ImportClause || kind === K.ExportSpecifier || kind === K.NamespaceImport ? project.checker.getAliasedSymbol(symbol) : symbol;
}

/** A reference to what a package exports, from the import that names it. */
export function foreignRef({ name, path }: { readonly name: string; readonly path: string }, module: string, exported: string): ForeignRef {
  const installed = installedName(path);
  // import { Button } from "./ui", which passes on what the package has: only the package is known
  const passedOn = module.startsWith(".") || module.startsWith("/");
  return passedOn ? { module: installed ?? "", exported: "", name, path } : { module, exported, name, path };
}

/** Read a file's facts. */
export async function readTreeFile(file: TsSourceFile, project: TsProject, K: TsSyntaxKind, facts: TypeFacts): Promise<ReadFile> {
  const checker = project.checker;
  const calls: CallNode[] = [];
  const typed: TsNode[] = [];
  /** What `new` and a tagged template call. */
  const others: { readonly node: TsNode; readonly callee: TsNode }[] = [];
  /** Where a property is read, by the node that names it, and the `{ a, b }` that take some out of an object. */
  const reads: { readonly node: TsNode; readonly name: TsNode }[] = [];
  const patterns: PatternNode[] = [];
  /** Names used as a value and not called. */
  const uncalled = new Set<string>();
  const importNames: TsNode[] = [];
  const decls = new Map<string, TsNode>();
  const add = (n: TsNode): void => { decls.set(declKey(file, n), n); };

  /** Whether `n` is the signal in `props.count.value`: W102 and W106 ask whether it is one, whatever `props` is. */
  const isSignalRead = (n: TsNode): boolean => n.parent?.kind === K.PropertyAccessExpression && (n.parent as Named).name?.getText(file) === "value";
  let setsTitle = false;
  const made: TsNode[] = [];
  const css: { specifier: string }[] = [];
  const visit = (n: TsNode): void => {
    switch (n.kind) {
      case K.BinaryExpression: {
        const { left, operatorToken } = n as TsNode & { readonly left: TsNode; readonly operatorToken: TsNode };
        if (operatorToken.kind === K.EqualsToken && left.kind === K.PropertyAccessExpression && /\.(?:inner|outer)HTML$/.test(left.getText(file))) made.push(left);
        if (operatorToken.kind === K.EqualsToken && left.kind === K.PropertyAccessExpression && /^(?:window\.)?document\.title$/.test(left.getText(file))) setsTitle = true;
        break;
      }
      case K.CallExpression:
        calls.push(n as CallNode);
        if (/\.(?:createElement(?:NS)?|insertAdjacentHTML|setHTML(?:Unsafe)?)$/.test((n as CallNode).expression.getText(file))) made.push(n);
        break;
      case K.Identifier: {
        const p = n.parent;
        const called = p?.kind === K.CallExpression && (p as CallNode).expression === n;
        // (`el.p`, `import { p }` and `export { p }` don't use the variable p; `{ p }` does)
        const named = p?.kind === K.PropertyAccessExpression ? (p as Named).name === n : p?.kind === K.ImportSpecifier || p?.kind === K.ExportSpecifier || p?.kind === K.ImportClause;
        if (!called && !named) uncalled.add(n.getText(file));
        break;
      }
      case K.TaggedTemplateExpression:
        others.push({ node: n, callee: (n as TsNode & { readonly tag: TsNode }).tag });
        break;
      case K.FunctionDeclaration:
      case K.ArrowFunction:
      case K.FunctionExpression:
      case K.MethodDeclaration:
      case K.ExportAssignment:
        add(n);
        break;
      case K.VariableDeclaration:
      case K.Parameter:
      case K.BindingElement: {
        if (n.kind === K.VariableDeclaration) add(n);
        const name = (n as Named).name;
        if (name?.kind === K.Identifier) typed.push(name);
        break;
      }
      case K.ObjectBindingPattern:
        patterns.push(n as PatternNode);
        break;
      case K.ImportSpecifier:
      case K.ImportClause:
      case K.NamespaceImport: {
        const name = (n as Named).name;
        if (name !== undefined) importNames.push(name);
        break;
      }
      case K.PropertyAccessExpression:
      case K.ElementAccessExpression:
      case K.NewExpression: {
        if (n.kind === K.NewExpression) others.push({ node: n, callee: (n as CallNode).expression });
        const p = n.parent;
        if (n.kind === K.PropertyAccessExpression && !(p?.kind === K.CallExpression && (p as CallNode).expression === n)) reads.push({ node: n, name: (n as Named).name! });
        if (n.kind === K.ElementAccessExpression && (n as ElementAccess).argumentExpression.kind === K.StringLiteral) reads.push({ node: n, name: (n as ElementAccess).argumentExpression });
        const inner = p !== undefined && (p.kind === K.PropertyAccessExpression || p.kind === K.ElementAccessExpression || p.kind === K.CallExpression) && (p as CallNode).expression === n;
        if (!inner || isSignalRead(n)) typed.push(n);
        break;
      }
      case K.StringLiteral: {
        // import "./style.css", or link({ rel: "stylesheet", href: "style.css" })
        const start = n.getStart(file);
        const before = file.text.slice(Math.max(0, start - 100), start);
        const specifier = file.text.slice(start + 1, n.end - 1);
        if (/\.css(?:\?.*)?$/.test(specifier) ? /(?:\bimport|\bhref\s*:)\s*$/.test(before) : /\bhref\s*:\s*$/.test(before) && /\brel\s*:\s*["']stylesheet["']/.test(n.parent?.parent?.getText(file) ?? "")) css.push({ specifier });
        break;
      }
      // A type's own nodes hold no values
      case K.InterfaceDeclaration:
      case K.TypeAliasDeclaration:
        return;
    }
    n.forEachChild(visit);
  };
  file.forEachChild(visit);
  const specifiers = specifiersIn(file, K);

  const fia = new Map<CallNode, FiaCall>();
  const tagOf = new Map<CallNode, QualTag>();
  const factoryOf = new Map<CallNode, string>();
  const helperOf = new Map<CallNode, string>();
  const libOf = new Map<CallNode, string>();
  const targets = new Map<CallNode, DeclRef>();
  const imports = new Map<TsNode, DeclRef>();
  const types = new Map<TsNode, Value>();
  const refFiles = new Set<string>();
  const refer = (ref: DeclRef): DeclRef => {
    if (ref.fileName !== file.fileName) refFiles.add(ref.fileName);
    return ref;
  };

  // Every request about this file at once: the server answers in order
  const passedNames = importNames.filter((n) => uncalled.has(n.getText(file)));
  const [calleeTypes, importSymbols, nodeTypes, moduleSymbols, otherTypes, passedTypes, readSymbols, patternTypes] = await Promise.all([
    calls.length > 0 ? checker.getTypeAtLocation(calls.map((c) => c.expression)) : [],
    importNames.length > 0 ? checker.getSymbolAtLocation(importNames) : [],
    typed.length > 0 ? checker.getTypeAtLocation(typed) : [],
    specifiers.length > 0 ? checker.getSymbolAtLocation(specifiers) : [],
    others.length > 0 ? checker.getTypeAtLocation(others.map((o) => o.callee)) : [],
    passedNames.length > 0 ? checker.getTypeAtLocation(passedNames) : [],
    reads.length > 0 ? checker.getSymbolAtLocation(reads.map((r) => r.name)) : [],
    patterns.length > 0 ? checker.getTypeAtLocation(patterns) : [],
  ]);

  const callees = await Promise.all(calls.map((_, i) => facts.calleeOf(calleeTypes[i])));
  const external = new Set<TsNode>();
  const passedCallees = await Promise.all(passedNames.map((_, i) => facts.calleeOf(passedTypes[i])));
  const passed = new Set<QualTag>([...callees.flatMap((c) => c.tags ?? []), ...passedCallees.flatMap((c) => (c.tag !== undefined ? [c.tag] : []))]);
  const otherCallees = await Promise.all(others.map((_, i) => facts.calleeOf(otherTypes[i])));
  others.forEach(({ node }, i) => { if (otherCallees[i]!.external) external.add(node); });
  calls.forEach((call, i) => {
    const c = callees[i]!;
    // (a module import() loads is in the project, or read by its calls)
    if (c.external && call.expression.getText(file) !== "import") external.add(call);
    if (c.kind !== undefined) fia.set(call, c.kind);
    if (c.factory !== undefined) factoryOf.set(call, c.factory);
    if (c.tag !== undefined) tagOf.set(call, c.tag);
    if (c.helper !== undefined) helperOf.set(call, c.helper);
    if (c.lib !== undefined) libOf.set(call, c.lib);
    if (c.target !== undefined) targets.set(call, refer(c.target));
  });

  const getters = new Map<TsNode, string>();
  reads.forEach(({ node }, i) => {
    const path = facts.getterOf(readSymbols[i]);
    if (path !== undefined) getters.set(node, path);
  });
  await Promise.all(patterns.map(async (pattern, i) => {
    const type = patternTypes[i];
    // What the project declares itself is found by name
    if (type === undefined || !(await facts.isDeclaredElsewhere(type))) return;
    await Promise.all(pattern.elements.map(async (el) => {
      const name = el.propertyName ?? el.name;
      const path = name?.kind === K.Identifier && el.dotDotDotToken === undefined ? facts.getterOf(await checker.getPropertyOfType(type, name.getText(file))) : undefined;
      if (path !== undefined) getters.set(el, path);
    }));
  }));

  const globalListeners: GlobalListener[] = [];
  for (const call of calls) {
    const m = /^(?:window\.|globalThis\.)?(document|window|globalThis|addEventListener|removeEventListener)\b(?:\.(?:body|documentElement))?(?:\.(add|remove)EventListener)?$/.exec(call.expression.getText(file));
    if (m === null || !/EventListener$/.test(libOf.get(call) ?? "")) continue;
    const [type, , options] = call.arguments;
    globalListeners.push({
      does: /remove/.test(m[0]) ? "remove" : "add",
      on: m[1] === "document" ? "document" : "window",
      type: type?.kind === K.StringLiteral ? type.getText(file).slice(1, -1) : undefined,
      call,
      ends: options !== undefined && options.kind !== K.TrueKeyword && options.kind !== K.FalseKeyword && !(options.kind === K.ObjectLiteralExpression && !/\b(?:once|signal)\b|\.\.\./.test(options.getText(file))),
    });
  }

  const foreign = new Map<TsNode, ForeignRef>();
  /** The module an imported name comes from. */
  const moduleOf = (name: TsNode): string => {
    let n: TsNode | undefined = name;
    while (n !== undefined && n.kind !== K.ImportDeclaration) n = n.parent;
    return n === undefined ? "" : (n as TsNode & { readonly moduleSpecifier: TsNode }).moduleSpecifier.getText(file).slice(1, -1);
  };
  await Promise.all(importNames.map(async (name, i) => {
    const symbol = importSymbols[i];
    if (symbol === undefined) return;
    const target = await checker.getAliasedSymbol(symbol);
    const ref = await facts.refOf(target);
    if (ref !== undefined) imports.set(name, refer(ref));
    const from = ref === undefined ? facts.foreignOf(target) : undefined;
    if (from === undefined) return;
    const { propertyName } = name.parent as TsNode & { readonly propertyName?: TsNode };
    foreign.set(name, foreignRef(from, moduleOf(name), name.parent?.kind === K.ImportClause ? "default" : (propertyName ?? name).getText(file)));
  }));
  // ui.Button(), where ui is a whole package
  const namespaces = new Map(importNames.filter((n) => n.parent?.kind === K.NamespaceImport).map((n) => [n.getText(file), moduleOf(n)]));
  const members = calls.flatMap((call) => {
    const module = external.has(call) && call.expression.kind === K.PropertyAccessExpression ? namespaces.get(/^[\w$]+/.exec(call.expression.getText(file))?.[0] ?? "") : undefined;
    const { name } = call.expression as Named;
    return module === undefined || name === undefined ? [] : [{ call, module, name }];
  });
  const memberSymbols = members.length > 0 ? await checker.getSymbolAtLocation(members.map((m) => m.name)) : [];
  await Promise.all(members.map(async ({ call, module, name }, i) => {
    const symbol = memberSymbols[i];
    const from = symbol === undefined ? undefined : facts.foreignOf(await targetOf(symbol, project, K));
    if (from !== undefined) foreign.set(call, foreignRef(from, module, name.getText(file)));
  }));

  const plainCalls = calls.filter((c) => { const kind = fia.get(c); return kind === undefined || kind === "signal"; });
  await Promise.all([
    ...typed.map(async (n, i) => { types.set(n, await facts.valueOf(nodeTypes[i])); }),
    // Elements and control flow have their own values, and are the slowest calls to type
    (plainCalls.length > 0 ? checker.getTypeAtLocation(plainCalls) : Promise.resolve([])).then((of) => Promise.all(plainCalls.map(async (c, i) => { types.set(c, await facts.valueOf(of[i])); }))),
  ]);

  return { tree: { file, source: file.text, fia, tagOf, factoryOf, helperOf, libOf, targets, imports, types, globalListeners, foreign, external, getters, passed, setsTitle, made, css, decls, loads: loadsOf(calls, file, specifiers, moduleSymbols) }, calls, refFiles, dependsOn: filesOf(moduleSymbols) };
}
