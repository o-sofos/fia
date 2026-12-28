# Performance

Fia is fast by construction: updates touch only the DOM that depends on what changed, and creating DOM is batched. This page explains the mechanisms, and the few habits that keep an app fast.

## Fine-grained updates

A component function runs once. What re-runs is each **binding**: the small effect that keeps one text node, attribute or property in sync with the signals it reads.

```ts
const count = $(Mut(0));

div(() => {
  p($(() => `Count: ${count.value}`)); // the only thing that updates
  button("Add one", () => count.value++); // created once, never touched again
});
```

There's no tree to diff, so the cost of an update is proportional to what changed, not to the size of the page.

## Batched DOM creation

An element is attached to its parent only after its children callback has run, so a whole subtree is built off the page and inserted in one operation: one layout, not one per element. The children go straight into their element while it's detached, which costs the browser no style or layout work. `fragment(fn)` gives the same single insertion to siblings rendered outside a children callback:

```ts
const rows = Array.from({ length: 1000 }, (_, i) => `Row ${i}`); // @hide
// In a component body, outside any children callback:
fragment(() => {
  rows.forEach((row) => p(row)); // one insertion into the current parent
});
```

## Event delegation

Common bubbling events (`click`, `dblclick`, `input`, `change`, `submit`, `keydown`/`keyup`, mouse and touch events, `focusin`/`focusout`) use **one** listener per event type on the document. Handlers live in a `WeakMap` keyed by element, and Fia walks the event path itself, setting `currentTarget` for each handler.

- A list of 10,000 buttons still has one click listener.
- Handlers are released with their elements; there is nothing to unsubscribe.
- Other events (`focus`, `blur`, `mouseenter`, `scroll`, …) get a native listener on the element.

## Keyed lists

`Each` reuses the DOM nodes of items that stayed, moves the fewest nodes it can, and renders only new items. See [Keys](control-flow.md#keys).

## Habits that keep apps fast

1. **Batch related writes.** Effects run synchronously after each write; `batch` makes them run once.

   ```ts
   const state = $({ name: "", age: 0, active: false }, "name", "age", "active"); // @hide
   batch(() => {
     state.name = "Ada";
     state.age = 36;
     state.active = true;
   });
   ```

2. **Derive with computed signals.** A computed value caches its result, and readers downstream skip work when it didn't change.

   ```ts
   const items = $(Mut([3, 1, 2])); // @hide
   const sorted = $(() => [...items].sort((a, b) => a - b)); // sorts once per change, not per read
   ```

3. **Read with `peek()` what shouldn't trigger.** An effect that only needs a value now and then shouldn't re-run when it changes.

4. **Use plain loops for static structure.** `Each` and `Show` have bookkeeping that a list rendered once doesn't need.

5. **Select with `selector`.** In a long list, `$(() => selected.value === row.id)` in every row re-checks every row on each change; [`selector`](reactivity.md#selection-one-value-many-keys) updates only the two rows that changed.

6. **Keep bindings narrow.** Bind the property that changes (`textContent`, one `style` property) rather than rebuilding an element in an effect.

## Measuring

The repository's benchmark suite compares builds against any git ref (`bun run bench --against <ref>`). See [Contributing](../contributing.md).

The comparison with other frameworks on the home page comes from [js-framework-benchmark](https://github.com/krausest/js-framework-benchmark), run in Chrome. The [benchmark folder](https://github.com/o-sofos/fia/tree/main/bench/frameworks) has every sample, how they were taken, and the command to run it yourself. It measures creating and changing a large table on one computer, so measure your own app before you decide anything on it.
