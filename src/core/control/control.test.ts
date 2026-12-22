import { describe, expect, test } from "bun:test";
import { Each, Match, Show, type MatchCases } from "./control";
import { $, $e, batch, Mut, Shallow, setDevHook, type DevSubscriber, type Signal } from "../reactivity/reactivity";
import { div, li, p, span, ul } from "../elements/elements";
import { expectNoLeaks, render } from "../../testing/mod";

describe("Show", () => {
    test("swaps branches on condition change", () => {
        const on = $(Mut(true));
        Show(() => on.value, { then: () => p("yes"), else: () => p("no") });

        expect(document.body.textContent).toBe("yes");
        on.value = false;
        expect(document.body.textContent).toBe("no");
    });

    test("disposes bindings of a removed branch", () => {
        const on = $(Mut(true));
        const count = $(Mut(0));
        let branchRuns = 0;

        Show(
            () => on.value,
            () => {
                $e(() => {
                    count.value;
                    branchRuns++;
                });
            },
        );

        on.value = false;
        const before = branchRuns;
        count.value++;
        expect(branchRuns).toBe(before);
    });

    test("keeps the branch DOM while the condition stays truthy", () => {
        const n = $(Mut(1));
        let renders = 0;
        Show(
            () => n.value > 0,
            () => {
                renders++;
                p("positive");
            },
        );

        const node = document.querySelector("p");
        n.value = 2;
        n.value = 3;
        expect(renders).toBe(1);
        expect(document.querySelector("p")).toBe(node);
    });

    test("reads inside a branch don't re-render it", () => {
        const name = $(Mut("a"));
        let renders = 0;
        Show(
            () => true,
            () => {
                renders++;
                p(`hello ${name.value}`);
            },
        );

        name.value = "b";
        expect(renders).toBe(1);
    });

    test("passes the branch a signal of the shown value", () => {
        type User = { name: string };
        const state = $({ user: null as User | null }, "user");
        let renders = 0;
        Show(() => state.user, (u) => {
            renders++;
            p($(() => `Hello, ${u.value.name}`));
        });

        expect(document.body.textContent).toBe("");
        state.user = { name: "Ada" };
        expect(document.body.textContent).toBe("Hello, Ada");
        // Another truthy value: no re-render, the binding follows
        state.user = { name: "Grace" };
        expect(document.body.textContent).toBe("Hello, Grace");
        expect(renders).toBe(1);
        state.user = null;
        expect(document.body.textContent).toBe("");
    });

    test("narrows with a type predicate", () => {
        type Shape = { kind: "circle"; r: number } | { kind: "square"; side: number };
        const state = $({ shape: { kind: "circle", r: 2 } as Shape }, "shape");
        const isCircle = (s: Shape): s is Extract<Shape, { kind: "circle" }> => s.kind === "circle";
        Show(() => state.shape, isCircle, {
            then: (c) => p($(() => `r=${c.value.r}`)),
            else: () => p("not a circle"),
        });

        expect(document.body.textContent).toBe("r=2");
        state.shape = { kind: "circle", r: 3 };
        expect(document.body.textContent).toBe("r=3");
        state.shape = { kind: "square", side: 1 };
        expect(document.body.textContent).toBe("not a circle");
    });

    test("a removed branch's signal keeps its last value and tracks nothing", () => {
        const n = $(Mut<number | null>(1));
        let kept: Signal<number> | undefined;
        Show(n, (v) => {
            kept = v;
        });
        n.value = 2;
        expect(kept!.value).toBe(2);
        n.value = null;
        expect(kept!.value).toBe(2);
        n.value = 5; // a new branch renders; the old signal stays retired
        expect(kept!.value).toBe(5); // `kept` is now the new branch's signal
    });

    test("leaves nothing subscribed after disposal", () => {
        const state = $({ user: { name: "Ada" } as { name: string } | null }, "user");
        expectNoLeaks(() => {
            const view = render(() => {
                Show(() => state.user, (u) => p($(() => u.value.name)));
            });
            state.user = null;
            state.user = { name: "Grace" };
            view.dispose();
        });
    });
});

describe("Each", () => {
    test("follows in-place writes to an array store: index, push, delete, truncate", () => {
        const list = $(Mut(["a", "b", "c"]));
        ul(() => Each(() => list, (item) => li(item ?? "_")));
        const text = () => document.body.textContent;

        list[1] = "B";
        expect(text()).toBe("aBc");
        list.push("d");
        expect(text()).toBe("aBcd");
        delete list[0];
        expect(text()).toBe("_Bcd");
        list.length = 2;
        expect(text()).toBe("_B");
    });

    test("subscribes to an array store once, not once per item", () => {
        const items = $(Mut({ rows: Array.from({ length: 50 }, (_, id) => ({ id })) }));
        const effects: DevSubscriber[] = [];
        const prev = setDevHook((event, node) => {
            if (event === "effect") effects.push(node);
        });
        try {
            Each(() => items.rows, (row) => span(String(row.id)), (row) => row.id);
        } finally {
            setDevHook(prev);
        }
        // The list effect: `items.rows` and the array's change node, not an index or id per row
        expect(effects).toHaveLength(1);
        expect(effects[0]!.deps).toHaveLength(2);
        expect(document.body.textContent).toHaveLength(50 + 40); // "0".."49"
    });

    test("reads inside an item render don't re-run the list", () => {
        const items = $(Mut({ list: [1, 2] }));
        const tick = $(Mut(0));
        let keyCalls = 0;

        Each(
            () => items.list,
            (item) => {
                p(`${item}-${tick.value}`);
            },
            (item) => {
                keyCalls++;
                return item;
            },
        );

        expect(keyCalls).toBe(2);
        tick.value++;
        expect(keyCalls).toBe(2);
    });

    test("disposes bindings of removed items only", () => {
        const items = $(Mut({ list: [{ id: 1 }, { id: 2 }, { id: 3 }] }));
        const tick = $(Mut(0));
        const runsById = new Map<number, number>();

        ul(() => {
            Each(
                () => items.list,
                (item) => {
                    li($(() => `${item.id}:${tick.value}`));
                    $e(() => {
                        tick.value;
                        runsById.set(item.id, (runsById.get(item.id) ?? 0) + 1);
                    });
                },
                (item) => item.id,
            );
        });

        items.list = items.list.filter((i) => i.id !== 2);
        tick.value++;

        expect(runsById.get(1)).toBe(2);
        expect(runsById.get(2)).toBe(1);
        expect(runsById.get(3)).toBe(2);
        expect(document.body.textContent).toBe("1:13:1");
    });

    test("kept items keep their bindings across list updates", () => {
        const items = $(Mut({ list: ["a", "b"] }));
        const suffix = $(Mut("!"));

        ul(() => {
            Each(
                () => items.list,
                (item) => {
                    li($(() => item + suffix.value));
                },
            );
        });

        items.list = [...items.list, "c"];
        suffix.value = "?";
        expect(document.body.textContent).toBe("a?b?c?");
    });

    test("disposing the owning scope disposes all items", () => {
        const items = $(Mut({ list: [1, 2] }));
        const tick = $(Mut(0));
        let runs = 0;

        const dispose = $e(() => {
            ul(() => {
                Each(
                    () => items.list,
                    () => {
                        $e(() => {
                            tick.value;
                            runs++;
                        });
                    },
                );
            });
        });

        expect(runs).toBe(2);
        dispose();
        tick.value++;
        expect(runs).toBe(2);
    });
});

describe("Match", () => {
    /**
     * Holds a discriminated union reactively. A store would merge the members'
     * types (ReactiveStore doesn't split unions yet), so the value is kept
     * outside and a version signal is bumped on every write.
     */
    function unionState<T>(initial: T): { state: T } {
        let current = initial;
        const version = $(Mut(0));
        return {
            get state() {
                void version.value;
                return current;
            },
            set state(next: T) {
                current = next;
                version.value++;
            },
        };
    }

    test("disposes bindings of the previous arm", () => {
        const status = $(Mut<"a" | "b">("a"));
        const count = $(Mut(0));
        let armRuns = 0;

        Match(() => status.value, {
            a: () => {
                $e(() => {
                    count.value;
                    armRuns++;
                });
            },
            b: () => span("b"),
        });

        status.value = "b";
        const before = armRuns;
        count.value++;
        expect(armRuns).toBe(before);
    });

    test("only re-renders when the matched arm changes", () => {
        const age = $(Mut(20));
        let adultRenders = 0;

        const label = Match(() => age.value, {
            "<18": () => "minor",
            "[18..65)": () => {
                adultRenders++;
                return "adult";
            },
            _: () => "senior",
        });

        age.value = 30;
        age.value = 40;
        expect(adultRenders).toBe(1);
        expect(label.value).toBe("adult");

        age.value = 70;
        expect(label.value).toBe("senior");
    });

    test("reads inside an arm don't re-render it", () => {
        const status = $(Mut("a"));
        const name = $(Mut("x"));
        let renders = 0;

        Match(() => status.value, {
            a: () => {
                renders++;
                span(name.value);
            },
            _: () => {},
        });

        name.value = "y";
        expect(renders).toBe(1);
    });

    test("result is the selected case's return value", () => {
        const status = $(Mut<"idle" | "busy" | "done">("idle"));
        const label = Match(() => status.value, {
            idle: () => "ready",
            busy: () => 1,
            done: () => true,
        });
        expect(label.value).toBe("ready");
        status.value = "busy";
        expect(label.value).toBe(1);
        status.value = "done";
        expect(label.value).toBe(true);
    });

    test("an element or object result comes back as the case returned it", () => {
        const on = $(Mut(true));
        const config = { theme: "dark" };
        let made: HTMLSpanElement | undefined;
        const { dispose } = render(() => {
            const result = Match(on, {
                true: () => (made = span("on")),
                false: () => config,
            });
            // Not wrapped in a store proxy: DOM methods work on it
            expect(result.value).toBe(made!);
            expect((result.value as HTMLSpanElement).getAttribute("id")).toBeNull();
            on.value = false;
            expect(result.value).toBe(config);
        });
        dispose();
    });

    test("a case's signal follows the value while the case stays selected", () => {
        const age = $(Mut(20));
        let renders = 0;
        Match(age, {
            "[18..65)": (a) => {
                renders++;
                span($(() => `adult ${a.value}`));
            },
            _: (a) => span($(() => `other ${a.value}`)),
        });

        expect(document.body.textContent).toBe("adult 20");
        age.value = 30;
        expect(document.body.textContent).toBe("adult 30");
        expect(renders).toBe(1);
        age.value = 70;
        expect(document.body.textContent).toBe("other 70");
    });

    test("matches a discriminated union by its tag", () => {
        type Load =
            | { status: "loading" }
            | { status: "ready"; items: string[] }
            | { status: "error"; message: string };
        const load = unionState<Load>({ status: "loading" });
        let readyRenders = 0;

        Match(() => load.state, "status", {
            loading: () => span("loading"),
            ready: (s) => {
                readyRenders++;
                span($(() => s.value.items.join(",")));
            },
            error: (s) => span($(() => `error: ${s.value.message}`)),
        });

        expect(document.body.textContent).toBe("loading");
        load.state = { status: "ready", items: ["a"] };
        expect(document.body.textContent).toBe("a");
        // Same case, new value: updates through the signal, no re-render
        load.state = { status: "ready", items: ["a", "b"] };
        expect(document.body.textContent).toBe("a,b");
        expect(readyRenders).toBe(1);
        load.state = { status: "error", message: "boom" };
        expect(document.body.textContent).toBe("error: boom");
    });

    test("a case's signal never holds another case's value", () => {
        type Ready = { status: "ready"; items: string[] };
        type Load = Ready | { status: "error"; message: string };
        const load = unionState<Load>({ status: "ready", items: ["a"] });
        let kept: Signal<Ready> | undefined;

        Match(() => load.state, "status", {
            ready: (s) => {
                kept = s;
            },
            error: () => {},
        });

        load.state = { status: "ready", items: ["b"] };
        load.state = { status: "error", message: "x" };
        // Read after its case was replaced: still the last "ready" value
        expect(kept!.value).toEqual({ status: "ready", items: ["b"] });
    });

    test("names of Object.prototype members fall through to _", () => {
        const key = $(Mut("constructor"));
        const label = Match(key, { a: () => "a", _: () => "default" });
        expect(label.value).toBe("default");
        key.value = "toString";
        expect(label.value).toBe("default");
        key.value = "__proto__";
        expect(label.value).toBe("default");
    });

    test("number patterns accept negatives, decimals and exact values", () => {
        const n = $(Mut(-10));
        const label = Match(n, {
            "10": () => "ten",
            "<-5": () => "very negative",
            "[-1.5..1.5]": () => "near zero",
            ">=100": () => "large",
            _: () => "other",
        });
        expect(label.value).toBe("very negative");
        n.value = 1.5;
        expect(label.value).toBe("near zero");
        n.value = 10;
        expect(label.value).toBe("ten");
        n.value = 100;
        expect(label.value).toBe("large");
        n.value = 50;
        expect(label.value).toBe("other");
    });

    test("a value with no case and no _ throws a descriptive error", () => {
        const status = $(Mut<string>("unexpected"));
        const cases = { a: () => "a" } as unknown as MatchCases<string, null, { _: string }>;
        expect(() => Match(status, cases)).toThrow(/\[Fia E004\] Match has no case for "unexpected" and no "_" default/);
    });

    test("switching cases leaves no subscribed effects or computeds behind", () => {
        type Load = { status: "ready"; items: string[] } | { status: "error"; message: string };
        const load = unionState<Load>({ status: "ready", items: ["a"] });

        expectNoLeaks(() => {
            const view = render(() =>
                Match(() => load.state, "status", {
                    ready: (s) => span($(() => s.value.items.join(","))),
                    error: (s) => span($(() => s.value.message)),
                }),
            );
            load.state = { status: "error", message: "x" };
            load.state = { status: "ready", items: ["b"] };
            expect(view.text()).toBe("b");
            view.dispose();
        });
    });

    test("a case signal kept and read after its case is gone doesn't resubscribe", () => {
        const x = $(Mut<"a" | "b">("a"));
        let kept: Signal<"a"> | undefined;

        expectNoLeaks(() => {
            const view = render(() => Match(x, { a: (s) => { kept = s; }, b: () => {} }));
            const stop = $e(() => {
                void kept!.value;
            });
            x.value = "b";
            stop();
            view.dispose();
            // A read after disposal must not attach anything to x again
            expect(kept!.peek()).toBe("a");
        });
    });

    test("a retired case signal stays at its last value when its case comes back", () => {
        const x = $(Mut(1));
        let first: Signal<number> | undefined;
        Match(x, { "<10": (s) => { first ??= s; }, _: () => {} });

        x.value = 50; // first's case is replaced
        x.value = 2; // the same case is selected again, rendered by a new arm
        x.value = 3;
        expect(first!.value).toBe(1);
    });

    test("an unmatched value during an update throws and clears the old case", () => {
        const x = $(Mut<string>("a"));
        const cases = { a: () => span("A"), b: () => span("B") } as unknown as MatchCases<string, null, { _: void }>;
        const view = render(() => Match(x, cases));
        expect(view.text()).toBe("A");

        expect(() => (x.value = "zzz")).toThrow(/\[Fia E004\] Match has no case for "zzz"/);
        // The old case's bindings are disposed, so its DOM must not stay behind
        expect(view.text()).toBe("");

        x.value = "b";
        expect(view.text()).toBe("B");
        view.dispose();
    });
});

describe("Nested blocks at the top level of a branch or item", () => {
    test("removing an item removes content its nested Show inserted later", () => {
        const on = $(Mut(false));
        const items = $(Mut(["a", "b"]));
        const root = div(() =>
            Each(() => [...items], (x) => {
                Show(() => on.value, () => span(x.toUpperCase()));
                span(x);
            }),
        );
        on.value = true;
        items.splice(0, 1);
        expect(root.textContent).toBe("Bb");
    });

    test("moving an item moves its nested Show content", () => {
        const on = $(Mut(false));
        const items = $(Mut(["a", "b"]));
        const root = div(() =>
            Each(() => [...items], (x) => {
                Show(() => on.value, () => span(x.toUpperCase()));
                span(x);
            }),
        );
        on.value = true;
        items.reverse();
        expect(root.textContent).toBe("BbAa");
    });

    test("hiding an outer Show removes a nested Show's content", () => {
        const outer = $(Mut(true));
        const inner = $(Mut(false));
        const root = div(() =>
            Show(() => outer.value, () => {
                Show(() => inner.value, () => span("inner"));
                span("x");
            }),
        );
        inner.value = true;
        outer.value = false;
        expect(root.textContent).toBe("");
    });

    test("switching a Match arm removes a nested Show's content", () => {
        const k = $(Mut("a"));
        const on = $(Mut(false));
        const root = div(() =>
            Match(() => k.value, {
                a: () => Show(() => on.value, () => span("A!")),
                b: () => span("B"),
                _: () => {},
            }),
        );
        on.value = true;
        k.value = "b";
        expect(root.textContent).toBe("B");
    });

    test("nested Each items move with their parent item", () => {
        const items = $(Mut([1, 2]));
        const sub = $(Mut([10]));
        const root = div(() =>
            Each(() => [...items], (x) => {
                Each(() => [...sub], (y) => span(`${x}.${y}`));
            }),
        );
        sub.push(20);
        items.reverse();
        expect(root.textContent).toBe("2.102.201.101.20");
    });

    test("swapping two rows moves only those rows", () => {
        const items = $(Mut(Array.from({ length: 100 }, (_, i) => ({ id: i }))));
        const root = div(() => Each(() => items as unknown as { id: number }[], (it) => span(String(it.id))));
        let moves = 0;
        const insertBefore = root.insertBefore.bind(root);
        root.insertBefore = ((node: Node, ref: Node | null) => {
            moves++;
            return insertBefore(node, ref);
        }) as typeof root.insertBefore;

        batch(() => {
            const a = items[1]!;
            items[1] = items[98]!;
            items[98] = a;
        });
        expect(root.textContent?.startsWith("0982")).toBe(true);
        expect(moves).toBeLessThanOrEqual(2);
    });

    test("swapping two rows with nested Show content preserves and moves both spans", () => {
        const rows = $(Shallow([{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }]));
        const marks = $(Mut(false));
        const root = div(() =>
            Each(rows, (r) => {
                span(String(r.id));
                Show(() => marks.value, () => span(`:${r.id}`));
            }, (r) => r.id),
        );
        marks.value = true;
        expect(root.textContent).toBe("1:12:23:34:4");
        // Adjacent head/tail swap
        rows.value = [rows.value[0]!, rows.value[2]!, rows.value[1]!, rows.value[3]!];
        expect(root.textContent).toBe("1:13:32:24:4");
        // Non-adjacent head/tail swap
        rows.value = [rows.value[3]!, rows.value[1]!, rows.value[2]!, rows.value[0]!];
        expect(root.textContent).toBe("4:43:32:21:1");
    });

    test("warns W001 for duplicate keys across prefix, append slice, and middle window", () => {
        const rows = $(Shallow([{ id: 1, t: "a" }]));
        const warned: string[] = [];
        const origWarn = console.warn;
        console.warn = (msg: unknown) => warned.push(String(msg));
        try {
            const root = div(() => Each(rows, (r) => span(r.t), (r) => r.id));
            // Duplicate against prefix in pure-append fast path
            rows.value = [{ id: 1, t: "a" }, { id: 1, t: "dup" }];
            expect(root.textContent).toBe("adup");
            expect(warned.some((m) => m.includes("W001"))).toBe(true);
            // Duplicate within initial-like fresh mount
            warned.length = 0;
            rows.value = [];
            rows.value = [{ id: 2, t: "x" }, { id: 2, t: "y" }];
            expect(root.textContent).toBe("xy");
            expect(warned.some((m) => m.includes("W001"))).toBe(true);
        } finally {
            console.warn = origWarn;
        }
    });

    test("works directly with a Shallow array signal without wrapping items", () => {
        const raw0 = { id: 1, label: "one" };
        const raw1 = { id: 2, label: "two" };
        const rows = $(Shallow([raw0, raw1]));
        const seen: object[] = [];
        const root = div(() =>
            Each(rows, (r) => {
                seen.push(r);
                span(r.label);
            }, (r) => r.id),
        );
        expect(seen[0]).toBe(raw0);
        expect(seen[1]).toBe(raw1);
        expect(root.textContent).toBe("onetwo");
        rows.value = [raw1, raw0];
        expect(root.textContent).toBe("twoone");
        rows.value = [raw1];
        expect(root.textContent).toBe("two");
        rows.value = [];
        expect(root.textContent).toBe("");
    });
});
