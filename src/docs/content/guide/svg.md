# SVG

SVG elements live in their own entry point, `fia/svg`, because several SVG tag names (`a`, `title`, …) clash with HTML ones. They're created in the SVG namespace and take typed SVG attributes. Most are exported under their tag names; five carry an `svg` prefix even here: `svgTitle`, `svgMask`, `svgFilter`, `svgSwitch` and `svgSet`.

```ts
import { svg, circle, path } from "fia/svg";

svg({ width: 120, height: 120, viewBox: "0 0 120 120", role: "img", ariaLabel: "Done" }, () => {
  circle({ cx: 60, cy: 60, r: 50, fill: "none", stroke: "currentColor", strokeWidth: 4 });
  path({ d: "M40 60 L55 75 L82 45", fill: "none", stroke: "currentColor", strokeWidth: 6 });
});
```

## From the main entry point

`fia` re-exports the most common SVG elements with an `svg` prefix, so they can sit next to HTML elements in one import:

```ts
import { div, svg, svgCircle } from "fia";

div({ class: "badge" }, () => {
  svg({ width: 16, height: 16, viewBox: "0 0 16 16", ariaHidden: true }, () => {
    svgCircle({ cx: 8, cy: 8, r: 6, fill: "currentColor" });
  });
});
```

## Reactive attributes

Like HTML props, any SVG attribute can be a signal:

```ts
import { $, Mut } from "fia";
import { svg, rect } from "fia/svg";

const value = $(Mut(40));

svg({ width: 200, height: 20, viewBox: "0 0 200 20", role: "img", ariaLabel: $(() => `${value.value}%`) }, () => {
  rect({ x: 0, y: 0, width: 200, height: 20, fill: "#eee" });
  rect({ x: 0, y: 0, width: $(() => value.value * 2), height: 20, fill: "teal" });
});
```

The `id` and `class` you give an SVG element are part of its type, as on [HTML elements](type-safety.md#dom), and so is a `viewBox` written in the source: `viewBox: "0 0 24"` doesn't compile.

## Say what a drawing shows {#accessibility}

A screen reader can't tell an icon from a chart, so every `svg()` says which it is. Give one that shows something `role: "img"` and an `ariaLabel`, and one that only decorates `ariaHidden: true`. Inside a button or link, neither is needed: the control's own name is what's read. [`fia-analyzer`](type-safety.md#names) reports a drawing that says nothing ([W201](../errors.md#w201)).

SVG elements take `role` and every ARIA prop, spelled as on HTML elements (`ariaLabel` or `"aria-label"`).

## Names

Attributes accept both their SVG spelling and camel case: `stroke-width` and `strokeWidth` are the same prop. Text-bearing elements (`text`, `tspan`, `textPath`, `svgTitle`) take their text as an argument. Unlike HTML text elements, props come **first** when you pass both: `text({ x: 10, y: 20 }, "Label")`.

The [API reference](../../../../docs/api.md#svg-elements) lists every SVG element.
