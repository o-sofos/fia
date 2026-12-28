# Debugging

Two development-only entry points help you see what the reactive runtime is doing. Neither is in the main `fia` import, so production bundles leave them out.

| Import | What it does |
|---|---|
| `fia/dev` | `enableDiagnostics()`: warnings for mistakes that type-check but misbehave, and a live accessibility audit |
| `fia/devtools` | `startInspector()`: the reactive graph and owner tree as JSON |

## Diagnostics

`enableDiagnostics()` warns, once per call site and with a stack, when an effect has no owner (W101), a computed writes state (W102), an element has no parent (W103), a writable signal is read once while rendering (W104), a deprecated call shape is used (W105), an effect writes a signal it read (W106), or `Show`/`Each`/`Match` is given something that never changes (W107). The [errors page](../errors.md#dev-diagnostics) explains each warning and its fix.

It also audits the page for accessibility after every DOM change and warns about each problem once per element (the [W2xx codes](accessibility.md#the-rules)), against WCAG 2.2 AA. Pass `a11y: false` to turn that off, or audit options such as `{ a11y: { level: "AAA" } }`. See [Accessibility](accessibility.md#while-you-develop).

```ts
import { enableDiagnostics } from "fia/dev";

enableDiagnostics();
```

## Inspecting the graph

`startInspector()` records every effect and computed created after it starts. `snapshot()` returns plain data you can log, diff or send to an agent:

- `nodes`: each effect and computed, with its owner, the ids of what it read (`deps`), how many times it ran (`runs`), which dependencies had changed when it last re-ran (`cause`), whether it still listens to anything (`subscribed`), and where it was created (`stack`).
- `sources`: each signal or store key those nodes read, with its version and subscriber count.
- `owners`: the owner tree: `root`/`mount` scopes, control-flow branches and list items, and effects, each with its children and the nodes created directly under it.
- `runtime`: the scheduler state; between operations every count is 0.

Start it before mounting, so it sees the whole app:

```ts
import { mount, div } from "fia";
import { startInspector } from "fia/devtools";

const inspector = startInspector({ global: "__fia" });
const mounted = mount(() => div("App"), "#app");
if (!mounted.ok) console.error(mounted.error.message);

const snap = inspector.snapshot();
// Why did this effect run? The ids in `cause` point into `nodes` or `sources`.
const reruns = snap.nodes.filter((n) => n.runs > 1).map((n) => ({ id: n.id, cause: n.cause, at: n.stack }));
// What will never be disposed? Effects still subscribed with no owner.
const leaks = snap.nodes.filter((n) => n.kind === "effect" && n.subscribed && n.owner === null);
console.log(JSON.stringify({ reruns, leaks }, null, 2));
```

With `global`, the inspector is also on `globalThis`, so the browser console or a coding agent driving the page (for example through `page.evaluate`) can read it: `JSON.stringify(__fia.snapshot())`. The inspector holds every node it saw until `inspector.stop()`, so keep it to development. Pass `stacks: false` to skip stack capture on large apps.

Each snapshot is an `InspectorSnapshot` of `InspectedNode`, `InspectedSource` and `InspectedOwner` records; `InspectorOptions` and `Inspector` type the options and the returned object.

## Leaks in tests

In tests, [`expectNoLeaks`](testing.md#leaks) from `fia/testing` checks that everything a component created is disposed when it unmounts, and reports where each leaked node was created.
