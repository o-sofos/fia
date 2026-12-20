/**
 * Show narrows (ROADMAP item 2): the `then` branch receives a signal of the
 * value without its falsy members, or narrowed by a type predicate. Type
 * claims are checked by `bun run test:types`; the runtime half is in
 * control.test.ts.
 */
import { expect, test } from "bun:test";
import { Show } from "./control";
import { $, Mut, type Signal } from "../reactivity/reactivity";
import { p } from "../elements/elements";

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2 ? true : false;
const assertType = <T extends true>(_: T) => {};

type User = { name: string; role: "admin" | "member" };
type Admin = User & { role: "admin" };

test("the branch sees the value without null, undefined or false", () => {
  const user = $((): User | null => null);
  Show(user, (u) => {
    assertType<Equal<typeof u, Signal<User>>>(true);
    p(u.value.name); // no `!`, no cast
  });

  const maybe = (): string | undefined => undefined;
  Show(maybe, (s) => assertType<Equal<typeof s, Signal<string>>>(true));

  const flag = $(Mut(false));
  Show(flag, (v) => assertType<Equal<typeof v, Signal<true>>>(true));

  const count = $(Mut<0 | 1 | 2>(0));
  Show(count, (n) => assertType<Equal<typeof n, Signal<1 | 2>>>(true));
  expect(document.body.textContent).toBe("");
});

test("a type predicate narrows to what it guards", () => {
  const isAdmin = (u: User | null): u is Admin => u?.role === "admin";
  const state = $({ user: { name: "Ada", role: "admin" } as User | null }, "user");
  Show(() => state.user, isAdmin, (admin) => {
    assertType<Equal<typeof admin, Signal<Admin>>>(true);
  });
  // @ts-expect-error a predicate must accept the value's type
  Show(() => state.user, (n: number): n is 1 => n === 1, () => {});
});

test("branches that ignore the value still type-check", () => {
  const on = $(Mut(true));
  Show(on, () => p("on"));
  Show(() => on.value, { then: () => p("on"), else: () => p("off") });
  Show(() => on.value, {
    then: (v) => assertType<Equal<typeof v, Signal<true>>>(true),
    // @ts-expect-error else receives nothing: there is no value to narrow
    else: (v: Signal<boolean>) => v,
  });
  expect(document.body.textContent).toBe("onon");
});
