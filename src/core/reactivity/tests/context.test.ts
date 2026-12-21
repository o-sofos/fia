import { describe, expect, test } from "bun:test";
import { $, $e, Mut, createContext, provide, root, useContext, type ContextKey } from "../reactivity";
import { Each, Match, Show } from "../../control/control";
import { div, p, span } from "../../elements/elements";
import { expectNoLeaks, render } from "../../../testing/mod";

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2 ? true : false;
const assertType = <T extends true>(_: T) => {};

type Theme = "light" | "dark";
const ThemeContext = createContext<Theme>("Theme", "light");
const UserContext = createContext<{ name: string }>("User");

describe("context", () => {
    test("provide sets a value for everything inside; useContext reads the nearest", () => {
        const seen: Theme[] = [];
        provide(ThemeContext, "dark", () => {
            seen.push(useContext(ThemeContext));
            provide(ThemeContext, "light", () => seen.push(useContext(ThemeContext)));
            seen.push(useContext(ThemeContext));
        });
        expect(seen).toEqual(["dark", "light", "dark"]);
        const readTheme = useContext(ThemeContext);
        assertType<Equal<typeof readTheme, Theme>>(true);
        const readUser = useContext(UserContext);
        assertType<Equal<typeof readUser, { name: string } | undefined>>(true);
    });

    test("provide returns what fn returns", () => {
        const el = provide(ThemeContext, "dark", () => div(() => p(useContext(ThemeContext))));
        expect(el.textContent).toBe("dark");
    });

    test("a default is used when nothing provides the context", () => {
        expect(useContext(ThemeContext)).toBe("light");
    });

    test("no provider and no default returns undefined without throwing", () => {
        expect(useContext(UserContext)).toBeUndefined();
    });

    test("an undefined value counts as provided", () => {
        const Maybe = createContext<string | undefined>("Maybe", "fallback");
        provide(Maybe, undefined, () => expect(useContext(Maybe)).toBeUndefined());
    });

    test("is visible in effects, including their re-runs", () => {
        const tick = $(Mut(0));
        const seen: string[] = [];
        const view = render(() => {
            provide(UserContext, { name: "Ada" }, () => {
                $e(() => {
                    tick.value;
                    const user = useContext(UserContext);
                    if (user !== undefined) seen.push(user.name);
                });
            });
        });
        tick.value++;
        expect(seen).toEqual(["Ada", "Ada"]);
        view.dispose();
    });

    test("is visible in Show, Match and Each content rendered later", () => {
        const on = $(Mut(false));
        const items = $({ list: [] as string[] }, "list");
        const mode = $(Mut<"a" | "b">("a"));
        const view = render(() => {
            provide(ThemeContext, "dark", () => {
                Show(on, () => span(`show:${useContext(ThemeContext)} `));
                Match(mode, { a: () => span("a "), b: () => span(`match:${useContext(ThemeContext)} `) });
                Each(() => items.list, (x) => span(`${x}:${useContext(ThemeContext)} `));
            });
        });
        on.value = true;
        mode.value = "b";
        items.list = ["x"];
        expect(view.text()).toBe("show:dark match:dark x:dark ");
        view.dispose();
    });

    test("root keeps contexts provided around it", () => {
        provide(ThemeContext, "dark", () => {
            root((dispose) => {
                expect(useContext(ThemeContext)).toBe("dark");
                dispose();
            });
        });
    });

    test("leaves nothing behind when its scope is disposed", () => {
        const tick = $(Mut(0));
        expectNoLeaks(() => {
            const view = render(() => {
                provide(ThemeContext, "dark", () => {
                    $e(() => void tick.value);
                    Show(() => tick.value > 0, () => p(useContext(ThemeContext)));
                });
            });
            tick.value++;
            view.dispose();
        });
    });

    test("contexts are typed", () => {
        const ctx: ContextKey<Theme> = ThemeContext;
        typeOnly(() => {
            // @ts-expect-error "blue" is not a Theme
            provide(ctx, "blue", () => {});
            // @ts-expect-error a default must match the type
            createContext<Theme>("Theme", "blue");
        });
    });
});

function typeOnly(_: () => void) {}
