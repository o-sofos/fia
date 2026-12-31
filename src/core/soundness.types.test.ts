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
import { $, Mut, Shallow, type Signal, type WritableSignal } from "./reactivity/reactivity";
import { err, ok, type Result } from "./result/result";
import type { IsWritableSignal, ReadonlySignals } from "./reactivity/reactivity-types";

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
// Signals: a read-only one can't be passed where it would be written
// =============================================================================

test("a WritableSignal takes only signals that can be written", () => {
  const add = (signal: WritableSignal<number>) => { signal.value = signal.peek() + 1; };
  const set = <T>(signal: WritableSignal<T>, _value: T) => signal;
  const count = $(Mut(1));

  // @ts-expect-error $(1) is read-only
  expect(() => add($(1))).toThrow("[Fia E001]");
  const double = $(() => count.value * 2);
  // @ts-expect-error a computed is read-only too: it has no setter
  const writesComputed = () => add(double);
  expect(writesComputed).toThrow();
  const readOnly: Signal<number> = count;
  // @ts-expect-error a writable signal handed out as a Signal stays read-only
  const taken: WritableSignal<number> = readOnly;
  // @ts-expect-error in a generic component too
  set(readOnly, 1);
  // @ts-expect-error and in props
  const props: { value: WritableSignal<number> } = { value: double };
  expect([taken.peek(), props.value.peek()]).toEqual([1, 2]);

  add(count);
  set(count, 1);
  set($(Mut<Tool>("pen")), "line");
  expect(count.value).toBe(2);

  // @ts-expect-error one of the two is read-only
  const either: WritableSignal<number> = count.peek() > 0 ? $(1) : $(Mut(1));
  expect(either.peek()).toBe(1);
  const held = $({ double, count });
  // @ts-expect-error a store keeps what kind of signal it holds
  const fromStore: WritableSignal<number> = held.double;
  add(held.count);
  expect([fromStore.peek(), count.peek()]).toEqual([6, 3]);
  count.value = 2;

  // Every way to make a writable signal gives one
  const list: WritableSignal<number[]> = $(Shallow([1]));
  const result: WritableSignal<Result<number, string>> = $(Mut<Result<number, string>>(ok(1)));
  const maybe: WritableSignal<string | null> = $(Mut<string | null>(null));
  list.value = [2];
  result.value = err("no");
  maybe.value = "yes";
  expect([list.value.length, result.value.ok, maybe.value]).toEqual([1, false, "yes"]);

  // Reading takes both
  const read = (signal: Signal<number>) => signal.value;
  expect([read(count), read(double), read($(1))]).toEqual([2, 4, 1]);
});

test("type helpers tell writable and read-only signals apart", () => {
  assertType<Equal<IsWritableSignal<WritableSignal<number>>, true>>(true);
  assertType<Equal<IsWritableSignal<WritableSignal<Tool>>, true>>(true);
  assertType<Equal<IsWritableSignal<Signal<number>>, false>>(true);
  assertType<Equal<IsWritableSignal<number>, false>>(true);
  assertType<Equal<
    ReadonlySignals<{ size: WritableSignal<number>; name: Signal<string>; id: string }>,
    { readonly size: Signal<number>; readonly name: Signal<string>; readonly id: string }
  >>(true);
  assertType<Equal<
    ReadonlySignals<{ size?: WritableSignal<number>; name: WritableSignal<string> | null }>,
    { readonly size?: Signal<number>; readonly name: Signal<string> | null }
  >>(true);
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
  assertType<Equal<typeof b.type, "submit" | "reset" | "button">>(true); // code may write another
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

// =============================================================================
// Stores: arrays under read-only keys are frozen, so the types say readonly
// =============================================================================

test("arrays under read-only store keys are readonly, elements included", () => {
  type Task = { id: number; done: boolean };
  const state = $({ items: [] as number[], tasks: [{ id: 1, done: false }] as Task[] });

  // @ts-expect-error a read-only key's array has no push
  expect(() => state.items.push(1)).toThrow("[Fia E002]");
  // @ts-expect-error its elements are read-only stores
  expect(() => (state.tasks[0]!.done = true)).toThrow("[Fia E002]");
  // @ts-expect-error no index writes
  expect(() => (state.items[0] = 1)).toThrow();

  // Reading is unchanged
  const ids: number[] = state.tasks.map((t) => t.id);
  expect(ids).toEqual([1]);
  assertType<Equal<typeof state.items, readonly number[]>>(true);

  // Opted-in keys and Mut() stores stay writable, the same as at runtime
  const open = $({ items: [] as number[] }, "items");
  open.items.push(1);
  open.items = [2];
  const all = $(Mut({ tasks: [{ id: 1, done: false }] as Task[] }));
  all.tasks[0]!.done = true;
  all.tasks.push({ id: 2, done: false });
  expect(all.tasks.map((t) => t.done)).toEqual([true, false]);
});

test("a signal holding an element, date or map reads as that instance", () => {
  const el = $(() => span("hi"));
  assertType<Equal<typeof el.value, HTMLSpanElement>>(true);
  const when = $(() => new Date(0));
  assertType<Equal<typeof when.value, Date>>(true);
  const index = $(() => new Map<string, number>());
  assertType<Equal<typeof index.value, Map<string, number>>>(true);
  // Plain objects still read with their literals and without readonly
  const point = $(() => ({ x: 1 as const }));
  assertType<Equal<typeof point.value, { x: 1 }>>(true);

  expect(el.value.getAttribute("id")).toBeNull();
  expect(index.value.size).toBe(0);
});

// =============================================================================
// Array stores are arrays: readonly by default, writable with Mut(), under the
// strictest compiler flags (noUncheckedIndexedAccess, exactOptionalPropertyTypes)
// =============================================================================

test("array stores are typed as arrays and reject exactly the writes the runtime rejects", () => {
  const list = $(Mut([1, 2]));
  const asArray: readonly number[] = list; // passes anywhere an array is expected
  list[0] = 3;
  // Under noUncheckedIndexedAccess, a read may be out of range
  const sixth = list[5];
  assertType<Equal<typeof sixth, number | undefined>>(true);
  expect(sixth).toBeUndefined();
  expect(asArray[0]).toBe(3);

  const frozen = $([1, 2]);
  const explicit = $<string[]>(["a"]);
  const readonlyArray: readonly number[] = frozen;
  expect(readonlyArray.length).toBe(2);
  // @ts-expect-error - immutable array stores are readonly in the types
  expect(() => (frozen[0] = 3)).toThrow(TypeError);
  // @ts-expect-error - also with an explicit type argument (MutableKeys once made indexes writable)
  expect(() => (explicit[0] = "b")).toThrow(TypeError);
});

test("Shallow holds objects, arrays, and BuiltinInstances without deep Proxy wrapping", () => {
  type Row = { id: number; name: string };
  const raw = [{ id: 1, name: "Ada" }];
  const rows = $(Shallow<Row[]>(raw));
  assertType<Equal<typeof rows.value, Row[]>>(true);
  expect(rows.value).toBe(raw);
  expect(rows.value[0]).toBe(raw[0]);

  const map = $(Shallow(new Map<string, number>([["a", 1]])));
  assertType<Equal<typeof map.value, Map<string, number>>>(true);
  expect(map.value.get("a")).toBe(1);

  const el = $(Shallow(span("ok")));
  assertType<Equal<typeof el.value, HTMLSpanElement>>(true);
  expect(el.value.textContent).toBe("ok");
});
