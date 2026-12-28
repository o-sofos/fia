/**
 * Inspection API: dump the reactive graph and owner tree of a running app as
 * JSON, to see why something re-ran or what is still subscribed. Load it
 * only in development; production code carries none of it.
 *
 * @module
 */

import {
  getOwner,
  inspectRuntime,
  setDevHook,
  type DevHook,
  type DevSource,
  type DevSubscriber,
  type Owner,
} from "../reactivity/reactivity";

/** An effect or computed the inspector saw created. */
export interface InspectedNode {
  /** Id within this inspector, the same in every snapshot. Sources and owners share the id space; an effect's owner entry has its node's id. */
  id: number;
  kind: "effect" | "computed";
  /** Id of the owner it was created under (see `owners`), or `null` if none: an effect with no owner is never disposed. */
  owner: number | null;
  /** `false` once it no longer listens to anything: disposed, or a computed nobody reads. */
  subscribed: boolean;
  /** Ids of what it read on its last run: sources and computeds. */
  deps: number[];
  /** How many times it has run, the first run included. */
  runs: number;
  /** Ids of the dependencies that had changed when it last re-ran: why it ran. Empty for the first run. */
  cause: number[];
  /** Where it was created (empty with `stacks: false`). */
  stack: string;
}

/** Something effects and computeds read: a signal or a store key. Computeds appear in `nodes` instead. */
export interface InspectedSource {
  id: number;
  kind: "source";
  /** Bumped on every write. */
  version: number;
  /** How many effects and computeds currently depend on it. */
  subscribers: number;
}

/** A scope in the owner tree: a `root`/`mount`/`render`, a control-flow branch or list item, or an effect. */
export interface InspectedOwner {
  id: number;
  /** `"effect"` when the owner is an effect; `"scope"` for every other owner. */
  kind: "effect" | "scope";
  /** Owners created under this one. */
  children: InspectedOwner[];
  /** Ids of the effects and computeds created directly under it. */
  nodes: number[];
}

/** One JSON-serializable picture of the reactive runtime. */
export interface InspectorSnapshot {
  /** The scheduler's global state; between operations every count is 0 and every flag false. */
  runtime: ReturnType<typeof inspectRuntime>;
  /** Every effect and computed created since the inspector started, in creation order. */
  nodes: InspectedNode[];
  /** Every source those nodes currently read. */
  sources: InspectedSource[];
  /** The owner tree: the outermost owners of the nodes, each with its subtree. */
  owners: InspectedOwner[];
}

/** A running inspector; see {@link startInspector}. */
export interface Inspector {
  /** The graph and owner tree right now, as plain JSON-safe data. */
  snapshot(): InspectorSnapshot;
  /** Stop recording and release every node it held. Idempotent. */
  stop(): void;
}

/** Options for {@link startInspector}. */
export interface InspectorOptions {
  /** Capture a creation stack for each node. Default `true`. */
  stacks?: boolean;
  /**
   * Also expose the inspector as `globalThis[global]`, so a browser console
   * or an agent driving the page can call `snapshot()` on it.
   */
  global?: string;
}

/** What the inspector records per effect or computed: its node, owner, run count, last cause and creation stack. */
interface NodeRecord {
  kind: "effect" | "computed";
  sub: DevSubscriber;
  owner: Owner | undefined;
  runs: number;
  cause: DevSource[];
  stack: string;
}

const OWN_FRAME = /\/src\/core\/(reactivity\/reactivity|devtools\/devtools)\.ts|node:|bun:|native/;

function creationStack(): string {
  return (new Error().stack ?? "")
    .split("\n")
    .slice(1)
    .filter((line) => !OWN_FRAME.test(line))
    .slice(0, 6)
    .map((l) => l.trim())
    .join("\n");
}

/**
 * Start recording effects and computeds as they're created and run. Call it
 * before mounting the app; `snapshot()` then returns the reactive graph and
 * owner tree as JSON: who reads what, who owns whom, how often each node
 * ran, and which dependency change caused its last run.
 *
 * It holds every node it saw until `stop()`, so use it in development only.
 *
 * @example
 * ```ts
 * import { startInspector } from "@fia/core/devtools";
 * import { mount, button } from "fia";
 *
 * const inspector = startInspector({ global: "__fia" });
 * mount(() => button("Save", () => {}), document.body);
 *
 * // later, e.g. from the browser console or an agent's page.evaluate():
 * const { nodes, owners } = inspector.snapshot();
 * const unowned = nodes.filter((n) => n.subscribed && n.owner === null);
 * console.log(JSON.stringify(owners, null, 2));
 * ```
 *
 * @example
 * ```ts
 * import { startInspector } from "@fia/core/devtools";
 *
 * const inspector = startInspector({ stacks: false }); // no creation stacks: lighter
 * const { nodes } = inspector.snapshot();
 * console.log(`${nodes.length} reactive nodes, ${nodes.filter((n) => n.subscribed).length} still listening`);
 * inspector.stop(); // releases every node it held
 * ```
 *
 * @param options - Stack capture, and a global name to expose it under
 * @returns The inspector: `snapshot()` and `stop()`
 */
export function startInspector(options: InspectorOptions = {}): Inspector {
  const stacks = options.stacks ?? true;
  const records: NodeRecord[] = [];
  const bySub = new Map<DevSubscriber, NodeRecord>();
  /** A computed's output source → its record, so readers' deps resolve to it */
  const byOutput = new Map<DevSource, NodeRecord>();
  let active = true;
  // Ids stay the same across snapshots: nodes get one when created, sources
  // and owners when first seen
  const ids = new WeakMap<object, number>();
  let next = 1;
  const idOf = (o: object): number => {
    let id = ids.get(o);
    if (id === undefined) ids.set(o, (id = next++));
    return id;
  };

  const hook: DevHook = (event, sub, output) => {
    if (event === "run") {
      const r = bySub.get(sub);
      if (r !== undefined) {
        r.runs++;
        const cause: DevSource[] = [];
        for (let i = 0; i < sub.deps.length; i++) {
          if (sub.deps[i]!.version !== sub.depVersions[i]) cause.push(sub.deps[i]!);
        }
        r.cause = cause;
      }
    } else {
      const r: NodeRecord = { kind: event, sub, owner: getOwner(), runs: 0, cause: [], stack: stacks ? creationStack() : "" };
      records.push(r);
      bySub.set(sub, r);
      idOf(sub);
      if (output !== undefined) byOutput.set(output, r);
    }
    prev?.(event, sub, output);
  };
  const prev = setDevHook(hook);

  const inspector: Inspector = {
    snapshot() {
      const sources = new Map<DevSource, InspectedSource>();
      const depId = (d: DevSource): number => {
        const computed = byOutput.get(d);
        if (computed !== undefined) return idOf(computed.sub);
        let s = sources.get(d);
        if (s === undefined) {
          s = { id: idOf(d), kind: "source", version: d.version, subscribers: d.subs.length };
          sources.set(d, s);
        }
        return s.id;
      };

      // Owner tree: walk each node's owner chain up to its outermost owner
      const owners = new Map<Owner, InspectedOwner>();
      const roots: InspectedOwner[] = [];
      const ownerOf = (o: Owner): InspectedOwner => {
        let entry = owners.get(o);
        if (entry !== undefined) return entry;
        const isEffect = bySub.has(o as Owner & DevSubscriber);
        entry = { id: idOf(o), kind: isEffect ? "effect" : "scope", children: [], nodes: [] };
        owners.set(o, entry);
        if (o.parent !== undefined) ownerOf(o.parent).children.push(entry);
        else roots.push(entry);
        return entry;
      };

      const nodes = records.map((r): InspectedNode => {
        const id = idOf(r.sub);
        if (r.owner !== undefined) ownerOf(r.owner).nodes.push(id);
        if (r.kind === "effect") ownerOf(r.sub as DevSubscriber & Owner);
        return {
          id,
          kind: r.kind,
          owner: r.owner !== undefined ? idOf(r.owner) : null,
          subscribed: r.sub.deps.length > 0,
          deps: r.sub.deps.map(depId),
          runs: r.runs,
          cause: r.cause.map(depId),
          stack: r.stack,
        };
      });

      return { runtime: inspectRuntime(), nodes, sources: [...sources.values()], owners: roots };
    },
    stop() {
      if (!active) return;
      active = false;
      // Only unwind if we're still the innermost hook
      const current = setDevHook(prev);
      if (current !== hook) setDevHook(current);
      records.length = 0;
      bySub.clear();
      byOutput.clear();
      if (options.global !== undefined && (globalThis as Record<string, unknown>)[options.global] === inspector) {
        delete (globalThis as Record<string, unknown>)[options.global];
      }
    },
  };

  if (options.global !== undefined) (globalThis as Record<string, unknown>)[options.global] = inspector;
  return inspector;
}
