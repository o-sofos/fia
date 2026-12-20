# Type safety

Fia is designed so that the compiler catches UI mistakes: a typo in a prop, a write to state that shouldn't change, a missing case, an event handler that assumes the wrong element. This page tours what's checked.

## Typed elements and props

Each element function knows its tag, so props are checked against that element's attributes and properties:

```ts
input({ type: "email", required: true, maxLength: 120 });
a({ href: "/docs", target: "_blank", rel: "noopener" });

// @ts-expect-error
img({ src: "/a.png", href: "/b" }); // ❌ img has no href
```

The element functions return the specific element type (`HTMLInputElement`, `HTMLAnchorElement`, …), so references need no casts.

## Typed events

Handlers are typed for the element they're on. `e.currentTarget` is that element, and the event is the right subtype:

```ts
input({
  oninput: (e) => console.log(e.currentTarget.value),     // HTMLInputElement
  onkeydown: (e) => console.log(e.key),                    // KeyboardEvent
});
form({ onsubmit: (e) => e.preventDefault() });           // SubmitEvent
```

## CSS values

`style` objects are typed per property, with autocomplete for keywords and checked units:

```ts
div({
  style: {
    display: "grid",
    gridTemplateColumns: "1fr 2fr",
    gap: "1rem",
    justifyContent: "center",
  },
});
```

## ARIA

`aria*` props take the values the ARIA spec allows, and roles are checked against their requirements. A role that needs an accessible name, such as `listbox` or `dialog`, must get one:

```ts
const open = $(Mut(false)); // @hide
button({ textContent: "Menu", ariaExpanded: $(() => (open.value ? "true" : "false")), ariaHasPopup: "menu" });
div({ role: "listbox", ariaLabel: "Fruits" });
```

`img` requires `alt` the same way. The types catch what can be known from one call; the [accessibility audit](accessibility.md) checks the rendered page for the rest, such as contrast, labels and keyboard access.

## Immutability in the types

Read-only state is read-only in the types, not just at runtime: signals without `Mut` have a read-only `.value`, and stores mark every key you didn't opt in as `readonly`, including array methods like `push`.

```ts
const count = $(0);
// @ts-expect-error
count.value = 1; // ❌ read-only

const list = $({ items: [1, 2, 3] as number[] });
// @ts-expect-error
list.items.push(4); // ❌ readonly array
```

## Exhaustive matching

`Match` checks case names against the matched type, requires every member of a finite union, and infers the result type. See [Control flow](control-flow.md#match).

## Literal types are kept

`Mut` keeps literal unions, so a signal of a union stays a union:

```ts
type Theme = "light" | "dark";
const theme = $(Mut<Theme>("light"));

theme.value = "dark";  // ✅
// @ts-expect-error
theme.value = "blue";  // ❌ not a Theme
```

## Recommended compiler settings

Use `"strict": true`: Fia's guarantees about `null`, read-only state and narrowing depend on it. Add the flags Fia itself compiles with, `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes` above all, so reading past the end of an array or setting an optional prop to `undefined` is a compile error rather than a runtime one. Projects from `bun create fia` have them on. See [Installation](../installation.md#typescript-settings) for the full list and what each catches.

Fia's own types are tested under the same flags. A store holding an array is typed as an array, so its reads are `T | undefined` too:

```ts
const tags = $(Mut(["fia", "signals"]));
const first = tags[0]; // string | undefined
p(first ?? "no tags");
```
