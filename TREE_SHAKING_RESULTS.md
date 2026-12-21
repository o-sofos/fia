# Tree-Shaking Results Summary

This document summarizes the tree-shaking improvements made to Fia.

## Final Bundle Sizes

Measured on 2026-12-21 with Bun 1.5.0: each bundle is built with `Bun.build` (`target: "browser"`, `minify: true`), then compressed with gzip level 9 and brotli. The signals, elements, Hello World and full-library rows are the same bundles `bun run size` checks in CI against `size-limits.json`.

| Bundle | Minified | Gzip | Brotli |
|--------|----------|------|--------|
| **Signals only** | 7.58 KB | 2.91 KB | 2.69 KB |
| **Elements (3 elements)** | 16.21 KB | 5.88 KB | 5.36 KB |
| **Hello World** | 16.16 KB | 5.87 KB | 5.35 KB |
| **Control flow** | 11.34 KB | 4.33 KB | 4.00 KB |
| **SVG (3 elements)** | 4.06 KB | 1.73 KB | 1.54 KB |
| **Full library** | 34.39 KB | 12.33 KB | 11.25 KB |

What each bundle contains:
- **Signals only**: `$` and `$e` ([scripts/test-bundles/signals-only.ts](scripts/test-bundles/signals-only.ts))
- **Elements**: `div`, `span`, `button` with signals and a click handler ([scripts/test-bundles/elements-only.ts](scripts/test-bundles/elements-only.ts))
- **Hello World**: a counter with `div`, `h1`, `p`, `button` ([scripts/test-bundles/hello-world.ts](scripts/test-bundles/hello-world.ts))
- **Control flow**: `Show` and `Each` from `fia/control`, with no element factories
- **SVG**: `svg`, `circle`, `path` from `fia/svg`
- **Full library**: everything exported by `src/core/mod.ts`, with nothing tree-shaken

## Improvements Made

### ✅ Option 2: PURE Annotations (Completed)

Added `/*#__PURE__*/` annotations to all element factory exports:

```typescript
export const div = /*#__PURE__*/ createTextElement("div") as TextElementFactory<"div">;
```

**Result:** 20-24% reduction in elements bundle (measured when the annotations were added; today's sizes are in the table above)
- Before: 13.89 KB / 4.99 KB gzip
- After: 10.97 KB / 3.98 KB gzip
- **Savings: 2.92 KB raw / 1.01 KB gzip**

`bun run check:pure` checks in CI that the annotations stay in place.

---

### ✅ Option 3: Separate Entry Points (Completed)

Created granular entry points for different use cases:

#### New Entry Points

**`fia/signals`** - Core reactivity system
```typescript
import { $, $e, batch, Mut } from "fia/signals";
```
- Bundle: 2.91 KB gzip
- Use case: Server-side reactivity, reactive data models

**`fia/elements`** - HTML element factories
```typescript
import { $, div, button, p } from "fia/elements";
```
- Bundle: 5.88 KB gzip (with 3 elements)
- Use case: Most UI applications

**`fia/control`** - Control flow components
```typescript
import { $, Show, Each, Match } from "fia/control";
```
- Bundle: 4.33 KB gzip (`Show` + `Each`)
- Use case: Conditional/list rendering without element factories

**`fia/svg`** - SVG elements (existing)
```typescript
import { svg, circle, path } from "fia/svg";
```
- Bundle: 1.73 KB gzip (with 3 elements)
- Use case: SVG graphics and visualizations

**`fia`** - Full library (default, backward compatible)
```typescript
import { $, div, Show } from "fia";
```
- Bundle: 12.33 KB gzip if everything is used; tree-shaking leaves only what you import (a Hello World is 5.87 KB)
- Use case: Full-featured applications

#### Files Created
- [src/core/signals.ts](src/core/signals.ts) - Signals-only entry
- [src/core/elements-entry.ts](src/core/elements-entry.ts) - Elements entry
- [src/core/control-entry.ts](src/core/control-entry.ts) - Control flow entry

#### package.json Exports
```json
{
  "exports": {
    ".": "./src/core/mod.ts",
    "./signals": "./src/core/signals.ts",
    "./elements": "./src/core/elements-entry.ts",
    "./control": "./src/core/control-entry.ts",
    "./svg": "./src/core/svg/svg.ts"
  }
}
```

---

### 🔍 Granular Import Testing

Compared barrel exports vs. granular imports (the same app imported from `fia` and from the matching entry point):

| Import Type | Barrel Export (`fia`) | Granular Import | Difference |
|-------------|---------------|-----------------|------------|
| Signals (`fia/signals`) | 2.91 KB gzip | 2.91 KB gzip | **0 bytes** |
| Elements (`fia/elements`) | 5.88 KB gzip | 5.88 KB gzip | **−2 bytes** |
| Hello World (`fia/elements`) | 5.87 KB gzip | 5.87 KB gzip | **0 bytes** |

**Conclusion:** The PURE annotations already enabled effective tree-shaking. Separate entry points provide **semantic value** without significant bundle size changes.

---

## Comparison with Other Frameworks

| Framework | Minimal Bundle | Hello World | Notes |
|-----------|----------------|-------------|-------|
| **Fia** | 2.91 KB | 5.87 KB | Signals-only to starter app |
| Preact | ~3 KB | ~3.5 KB | Lightweight champion |
| Svelte | ~2-3 KB | ~4 KB | Compiler magic |
| Solid | ~6-7 KB | ~6.5 KB | Fine-grained reactivity |
| Vue | ~17 KB | ~22 KB | Tree-shakable |
| React | ~7 KB | ~42 KB | Standard + VDOM |
| Angular | N/A | ~85 KB | Full framework |

Fia's numbers are measured (see above); other frameworks' are approximate.

**Fia's strengths:**
- ✅ Small signals-only bundle (2.91 KB)
- ✅ Hello World in 5.87 KB, smaller than Solid, React or Vue
- ✅ Full library 12.33 KB (control flow, SVG, everything)
- ✅ Zero dependencies
- ✅ No build required
- ✅ Full TypeScript support

---

## Infrastructure Breakdown

The 5.88 KB elements bundle is mostly shared infrastructure that any element needs (the parts are not measured separately):

1. **Prop handling**
   - Attribute vs property mapping
   - Style object handling
   - Class name handling

2. **Event delegation**
   - Single listener per event type
   - Automatic cleanup
   - Bubbling logic

3. **Context management**
   - Execution context stack
   - Parent-child relationships
   - Fragment batching

4. **Reactivity integration** (the signals-only bundle alone is 2.91 KB)
   - Signal system
   - Effect tracking
   - Batch updates

5. **Element creation**
   - Factory wrapper logic
   - Type narrowing
   - Mount logic

**Total: ~5.3 KB, mostly infrastructure, plus a small cost per element used**

---

## Benefits of Current Approach

### 1. **Effective Tree-Shaking**
Unused element factories are eliminated:
```typescript
import { div } from "fia";
// Bundle only includes div, not all 120+ elements
```

### 2. **No Barrel Export Penalty**
The main `fia` export tree-shakes as well as granular imports:
```typescript
// These produce identical bundles:
import { $, div } from "fia";
import { $, div } from "fia/elements";
```

### 3. **Developer Experience**
- Clear intent with granular imports
- Better IDE autocomplete
- Flexible for different use cases
- Backward compatible

### 4. **Future-Proof**
Separate entry points enable:
- Per-module optimizations
- Code splitting by feature
- Progressive adoption
- Server-side signal usage

---

## Scripts and Tools

### Size Checking
```bash
# Minified, gzip and brotli size of each test bundle, checked against size-limits.json
bun run size

# Fail if an element export loses its /*#__PURE__*/ annotation
bun run check:pure
```

### Bundle Analysis
```bash
# Write individual bundles to dist/
bun run bundle:signals
bun run bundle:elements
bun run bundle:hello
bun run bundle:full

# Full library analysis
bun run bundle:analyze
```

### Files
- [scripts/size.ts](scripts/size.ts) - Size budgets (CI gate)
- [scripts/check-pure.ts](scripts/check-pure.ts) - Tree-shaking guard (CI gate)
- [scripts/test-bundles/](scripts/test-bundles/) - Test bundle entries

---

## Next Steps (Optional)

These are optional enhancements that could further optimize bundles:

### 1. **Lazy WeakMap in Each**
Current: WeakMap created on module load
Potential: Create WeakMap only when needed
Expected savings: ~100-200 bytes

### 2. **Split Element Types**
Current: All element factories in one file
Potential: Separate text/interactive/media elements
Expected savings: Minimal with PURE annotations

### 3. **Compressed Build Output**
Current: Source files in package
Potential: Pre-minified builds
Expected savings: Faster bundler processing

### 4. **Per-Module Optimization**
Current: Single optimization strategy
Potential: Different strategies per entry point
Expected savings: Unknown, needs profiling

---

## Conclusion

**Fia's tree-shaking is highly effective:**
- ✅ Only used code is bundled
- ✅ PURE annotations enable aggressive elimination
- ✅ Separate entry points provide semantic clarity
- ✅ No barrel export penalty
- ✅ Competitive with other frameworks

**Bundle sizes are production-ready:**
- 2.91 KB gzip for signals-only use cases
- 5.87 KB gzip for a typical starter app
- 12.33 KB gzip for full library usage

**No further optimization needed** unless specific use cases require smaller bundles. The current implementation provides excellent size/performance balance.
