/**
 * Soundness gates: every narrowed type must match what the runtime really
 * holds, and a narrowed type must never be rejected where its plain DOM type
 * is accepted. Type claims are checked by `bun run test:types` (the
 * @ts-expect-error lines are the gate); the runtime half checks that each
 * type claim is true in the DOM.
 */
import { expect, test } from "bun:test";
import { div, button, input, canvas, span } from "./elements/elements";
import { mount } from "./mount";
import { $, Mut } from "./reactivity/reactivity";

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2 ? true : false;
const assertType = <T extends true>(_: T) => {};

// =============================================================================
// Signals: declared literal unions and brands survive Mut()
// =============================================================================

type Tool = "pen" | "eraser" | "line";
type UserId = string & { readonly __brand: "UserId" };
type Px = number & { readonly __brand: "Px" };

test("Mut keeps declared literal unions and brands; single literals still widen", () => {
  const tool = $(Mut<Tool>("pen"));
  assertType<Equal<typeof tool.value, Tool>>(true);
  tool.value = "eraser";
  // @ts-expect-error "pencil" is not a Tool
  expect(() => (tool.value = "pencil")).not.toThrow(); // runtime has no schema; the type is the guard

  const level = $(Mut<1 | 2 | 3>(1));
  assertType<Equal<typeof level.value, 1 | 2 | 3>>(true);
  // @ts-expect-error 4 is not a level
  level.value = 4;

  const maybe = $(Mut<Tool | null>(null));
  assertType<Equal<typeof maybe.value, Tool | null>>(true);

  const id = $(Mut("u_1" as UserId));
  assertType<Equal<typeof id.value, UserId>>(true);
  // @ts-expect-error a plain string is not a UserId
  id.value = "u_2";

  const width = $(Mut(10 as Px));
  assertType<Equal<typeof width.value, Px>>(true);

  // Unchanged: a single inferred literal widens so it can be reassigned.
  const name = $(Mut("ada"));
  assertType<Equal<typeof name.value, string>>(true);
  const count = $(Mut(0));
  assertType<Equal<typeof count.value, number>>(true);
  const flag = $(Mut(false));
  assertType<Equal<typeof flag.value, boolean>>(true);

  // Stores keep union-typed fields too.
  const state = $(Mut({ tool: "pen" as Tool, size: 4 }));
  assertType<Equal<typeof state.tool, Tool>>(true);
  // @ts-expect-error "pencil" is not a Tool
  state.tool = "pencil";
  assertType<Equal<typeof state.size, number>>(true);
});

// =============================================================================
// Elements: a SmartElement is always its DOM element
// =============================================================================

test("elements created with props are assignable to their DOM type", () => {
  const styled = div({ id: "main", style: { color: "red", width: 360 } });
  const asDiv: HTMLDivElement = styled;
  const asElement: HTMLElement = styled;
  document.body.appendChild(styled);

  let fromCallback: HTMLCanvasElement | null = null;
  canvas({ width: 900, style: { cursor: "crosshair" } }, (el) => {
    fromCallback = el; // children callbacks get an assignable element too
  });

  const unmount = mount(() => div({ style: { padding: "1rem" } }, () => span("x")), document.body);
  unmount();

  expect(asDiv).toBe(styled);
  expect(asElement).toBe(styled);
  expect(fromCallback).toBeInstanceOf(HTMLCanvasElement);
});

test("narrowed element properties are exactly what the DOM returns", () => {
  // Kept: values the DOM echoes back unchanged.
  const d = div({ id: "main", style: { display: "grid" } });
  assertType<Equal<typeof d.id, "main">>(true);
  const display: "grid" | (string & {}) = d.style.display;
  expect(d.id).toBe("main");
  expect(display).toBe("grid");
  d.style.display = "flex"; // narrowed style stays writable

  const b = button("Save", { type: "submit", disabled: $(() => true) });
  assertType<Equal<typeof b.type, "submit">>(true);
  assertType<Equal<typeof b.disabled, boolean>>(true); // Signal<boolean> unwrapped
  expect(b.type).toBe("submit");

  // Not narrowed: the DOM converts numbers on string properties.
  const i = input({ type: "range", min: 1, max: 60 });
  assertType<Equal<typeof i.min, string>>(true);
  expect(i.min).toBe("1");

  // Not narrowed: numeric style values are serialized with units.
  const w = div({ style: { width: 360 } });
  assertType<Equal<typeof w.style.width, string>>(true);
  expect(w.style.width).toBe("360px");

  // Not narrowed: attribute-only keys are not element properties.
  const c = div({ class: "card" });
  // @ts-expect-error `class` is an attribute, not a property (use className)
  void c.class;
  expect((c as unknown as Record<string, unknown>)["class"]).toBeUndefined();

  // Not narrowed: handlers keep the DOM's handler type (nullable, reassignable).
  const h = button({ onclick: () => {} });
  h.onclick = null;
});
