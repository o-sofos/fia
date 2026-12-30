# Fia

> [!CAUTION]
> **🚧 Under active development.** The API may change between minor versions. Not recommended for production use yet.

[![jsr:@fia/core](https://jsr.io/badges/@fia/core)](https://jsr.io/@fia/core)
[![jsr:@fia/core_score](https://jsr.io/badges/@fia/core/score)](https://jsr.io/@fia/core)

**Reactive UI in plain TypeScript.** Fia is a small library of fine-grained signals and typed element functions: no JSX, no virtual DOM, no compiler and no dependencies.

**📖 Documentation: [o-sofos.github.io/fia](https://o-sofos.github.io/fia/)** · [Tutorial](https://o-sofos.github.io/fia/#/tutorial/1-first-app) · [Guides](https://o-sofos.github.io/fia/#/guide/elements) · [Best practices](https://o-sofos.github.io/fia/#/best-practices) · [API reference](https://o-sofos.github.io/fia/#/api)

```typescript
import { $, Mut, button, div, mount, p } from "@fia/core";

function Counter() {
  const count = $(Mut(0));
  return div(() => {
    p($(() => `Clicked ${count.value} times`));
    button("Click me", () => count.value++);
  });
}

const mounted = mount(Counter, "#app");
if (!mounted.ok) console.error(mounted.error.message);
```

`Counter` runs once. A click updates the one text node that reads `count`; nothing else re-renders.

## Highlights

- **Plain functions.** Elements, components, conditions and loops are ordinary TypeScript.
- **Fine-grained reactivity.** `$()` creates signals, computed values and stores; bindings update only what changed.
- **Immutable by default.** State is read-only until you opt in with `Mut()` or by naming mutable keys, in the types and at runtime.
- **Error-first by default.** Expected failures return `Result<T, E>` (`ok`, `err`, `tryCatch`, `tryAsync`, `fetchJson`, `query`) instead of throwing; `fia-analyzer` and the VS Code extension catch discarded results (`W109`), `throw` (`W110`) and `try`/`catch` (`W111`) at compile time.
- **A typed DOM.** Props, attributes, ARIA, CSS values, narrowed `<head>` elements (`title`, `base`, `link`, `meta`, `style`, `script`), non-empty headings (`h1`–`h6`), `textarea`, `colgroup({ span })`, and events are typed per element.
- **Zero-overhead compile-time validation.** `fia-analyzer` and the VS Code extension catch reactive bugs (`W101`–`W111`), invalid `<head>`/`body()`/`html()` placement (`W113`), HTML5/SVG parent–child nesting (`W114`), heading order (`W210`), nested interactive controls (`W223`), and slow patterns (`P301`–`P302`) — even across helper functions — with **0 bytes** of runtime overhead.
- **Exhaustive `Match`.** Forgetting a case of a union is a compile error.
- **Accessible by default.** Types reject images without `alt`, empty headings, and invalid ARIA; dev builds audit every render against WCAG 2.2 AA (the `W2xx` codes); `expectAccessible()` makes it a test. See [Accessibility](https://o-sofos.github.io/fia/#/guide/accessibility).
- **Small.** Zero dependencies, about 14.5 KB gzipped in full and 2.95 KB for signals alone.

## Install

```bash
deno add jsr:@fia/core      # Deno
bunx jsr add @fia/core      # Bun
npx jsr add @fia/core       # npm (or pnpm dlx / yarn dlx)
```

See [Installation](https://o-sofos.github.io/fia/#/installation) for importing as `fia`, a two-file starter project and the entry points.

## 📦 Bundle Sizes

Fia is designed to be lightweight with excellent tree-shaking support. Import only what you need:

<div align="center">

| Entry Point | Bundle Size (gzip) | Bundle Size (brotli) | Use Case |
|-------------|:------------------:|:--------------------:|----------|
| `fia/signals` | **2.95 KB** | **2.72 KB** | Reactive state without DOM |
| `fia/result` | **0.4 KB** | **0.35 KB** | Error-first `Result`, `tryCatch`, `tryAsync` |
| `fia/elements` | **6.09 KB** | **5.54 KB** | UI with elements, `mount`, `query` |
| `fia` (full) | **14.53 KB** | **13.27 KB** | Complete library |

</div>

### Framework Comparison

How Fia compares to other popular frameworks:

<div align="center">

| Framework | Minimal | Hello World | Notes |
|-----------|:-------:|:-----------:|-------|
| **Fia** | **2.95 KB** | **6.08 KB** | Zero dependencies |
| Preact | ~3 KB | ~3.5 KB | Lightweight champion |
| Svelte | ~2-3 KB | ~4 KB | Compiler magic |
| Solid | ~6-7 KB | ~6.5 KB | Fine-grained reactivity |
| Vue | ~17 KB | ~22 KB | Tree-shakable |
| React | ~7 KB | ~42 KB | Standard + VDOM |
| Angular | N/A | ~85 KB | Full framework |

</div>

> 💡 **All sizes are minified + gzipped.** Fia's tree-shaking ensures you only bundle what you use.
> Fia's numbers are measured with Bun 1.5.0 (`bun run size` checks the full, signals-only, elements and hello-world bundles in CI); other frameworks' are approximate.


## Documentation

The docs live at **[o-sofos.github.io/fia](https://o-sofos.github.io/fia/)**, with search, a six-step tutorial and live examples. Their Markdown sources are in [`src/docs/content`](src/docs/content), so they also read well on GitHub.

- [Introduction](https://o-sofos.github.io/fia/#/introduction): what Fia is and how it works
- [Tutorial](https://o-sofos.github.io/fia/#/tutorial/1-first-app): build a task list in six steps
- Guides: [Elements](https://o-sofos.github.io/fia/#/guide/elements) · [Reactivity](https://o-sofos.github.io/fia/#/guide/reactivity) · [Stores and immutability](https://o-sofos.github.io/fia/#/guide/stores) · [Control flow](https://o-sofos.github.io/fia/#/guide/control-flow) · [Components](https://o-sofos.github.io/fia/#/guide/components) · [Performance](https://o-sofos.github.io/fia/#/guide/performance) · [Type safety](https://o-sofos.github.io/fia/#/guide/type-safety) · [SVG](https://o-sofos.github.io/fia/#/guide/svg)
- Migrating from [React](https://o-sofos.github.io/fia/#/migrate/from-react) · [Vue](https://o-sofos.github.io/fia/#/migrate/from-vue) · [Solid](https://o-sofos.github.io/fia/#/migrate/from-solid)
- [Best practices](https://o-sofos.github.io/fia/#/best-practices) and [Examples](https://o-sofos.github.io/fia/#/examples)
- [API reference](https://o-sofos.github.io/fia/#/api), generated from the source

Using a coding agent? Point it at [`llms.txt`](https://o-sofos.github.io/fia/llms.txt) or [`llms-full.txt`](https://o-sofos.github.io/fia/llms-full.txt), and add the rules from [Coding agents](https://o-sofos.github.io/fia/#/agents) to your `AGENTS.md`.

## Contributing

See [AGENTS.md](AGENTS.md) for the architecture, commands and the checks every change must pass, and the [contributing page](https://o-sofos.github.io/fia/#/contributing) for working on the docs. A change that users can observe updates the docs in the same commit; `bun run check:docs` enforces it in CI.

## License

MIT
