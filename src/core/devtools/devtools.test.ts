import { describe, expect, test } from "bun:test";
import { startInspector, type InspectedOwner } from "./devtools";
import { $, $e, Mut, root } from "../reactivity/reactivity";
import { Show } from "../control/control";
import { p } from "../elements/elements";
import { render, trackLeaks } from "../../testing/mod";

/** All owners in a tree, depth first. */
function flatten(owners: InspectedOwner[]): InspectedOwner[] {
  return owners.flatMap((o) => [o, ...flatten(o.children)]);
}

describe("startInspector", () => {
  test("records effects and computeds with their deps and runs", () => {
    const count = $(Mut(1));
    const inspector = startInspector();
    try {
      const view = render(() => {
        const double = $(() => count.value * 2);
        $e(() => void double.value);
      });
      let snap = inspector.snapshot();
      const computed = snap.nodes.find((n) => n.kind === "computed")!;
      const effect = snap.nodes.find((n) => n.kind === "effect")!;
      expect(computed.deps).toHaveLength(1);
      expect(effect.deps).toEqual([computed.id]); // reads resolve to the computed
      expect(effect.runs).toBe(1);
      expect(effect.cause).toEqual([]);
      const source = snap.sources.find((s) => s.id === computed.deps[0])!;
      expect(source).toMatchObject({ kind: "source", subscribers: 1 });

      count.value = 2;
      snap = inspector.snapshot();
      const effect2 = snap.nodes.find((n) => n.id === effect.id)!;
      expect(effect2.runs).toBe(2);
      expect(effect2.cause).toEqual([computed.id]); // why it re-ran
      expect(snap.nodes.find((n) => n.id === computed.id)!.cause).toEqual([source.id]);
      expect(snap.sources.find((s) => s.id === source.id)!.version).toBeGreaterThan(source.version);

      view.dispose();
      snap = inspector.snapshot();
      expect(snap.nodes.every((n) => !n.subscribed)).toBe(true);
    } finally {
      inspector.stop();
    }
  });

  test("builds the owner tree, and flags effects with no owner", () => {
    const on = $(Mut(true));
    const inspector = startInspector();
    let stray = () => {};
    try {
      const view = render(() => {
        Show(on, () => {
          p("branch");
          $e(() => void on.value);
        });
      });
      stray = $e(() => void on.value);

      const snap = inspector.snapshot();
      const all = flatten(snap.owners);
      const effects = snap.nodes.filter((n) => n.kind === "effect");
      const unowned = effects.filter((n) => n.owner === null);
      expect(unowned).toHaveLength(1);
      expect(unowned[0]!.stack).toContain("devtools.test.ts");

      // The branch effect sits under the render root, below Show's own nodes
      const branchEffect = effects.find((n) => n.owner !== null && all.find((o) => o.id === n.owner)!.kind === "scope" && n !== unowned[0]);
      expect(branchEffect).toBeDefined();
      const root = snap.owners.find((o) => flatten([o]).some((x) => x.nodes.includes(branchEffect!.id)))!;
      expect(root.kind).toBe("scope");
      expect(JSON.parse(JSON.stringify(snap))).toEqual(snap); // plain JSON
      view.dispose();
    } finally {
      stray();
      inspector.stop();
    }
  });

  test("an effect owns what it creates", () => {
    const inspector = startInspector({ stacks: false });
    try {
      root((dispose) => {
        $e(() => {
          $e(() => {});
        });
        const snap = inspector.snapshot();
        const [outer, inner] = snap.nodes;
        expect(inner!.owner).toBe(outer!.id);
        const outerOwner = flatten(snap.owners).find((o) => o.id === outer!.id)!;
        expect(outerOwner.kind).toBe("effect");
        expect(outerOwner.nodes).toEqual([inner!.id]);
        expect(outer!.stack).toBe("");
        dispose();
      });
    } finally {
      inspector.stop();
    }
  });

  test("ids stay the same across snapshots", () => {
    const count = $(Mut(0));
    const inspector = startInspector();
    try {
      const view = render(() => {
        $e(() => void count.value);
      });
      const a = inspector.snapshot();
      render(() => $e(() => {})).dispose();
      count.value++;
      const b = inspector.snapshot();
      expect(b.nodes[0]!.id).toBe(a.nodes[0]!.id);
      expect(b.sources[0]!.id).toBe(a.sources[0]!.id);
      view.dispose();
    } finally {
      inspector.stop();
    }
  });

  test("global exposes it until stop(), and it nests with trackLeaks", () => {
    const tracker = trackLeaks();
    const inspector = startInspector({ global: "__fiaTest" });
    const g = globalThis as Record<string, unknown>;
    expect(g["__fiaTest"]).toBe(inspector);
    render(() => $e(() => {})).dispose();
    expect(inspector.snapshot().nodes).toHaveLength(1);
    inspector.stop();
    inspector.stop();
    expect(g["__fiaTest"]).toBeUndefined();
    expect(tracker.created).toBe(1); // the outer tracker saw it too
    tracker.expectNone();
  });

  test("runtime reports idle between operations", () => {
    const inspector = startInspector();
    try {
      expect(inspector.snapshot().runtime).toEqual({ batchDepth: 0, flushing: false, queued: 0, tracking: false, owned: false });
    } finally {
      inspector.stop();
    }
  });
});
