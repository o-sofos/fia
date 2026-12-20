import { describe, expect, test } from "bun:test";
import { $, $e, batch, Mut, root, selector } from "../reactivity";
import { checkProperty, expectNoLeaks, shrinkArray } from "../../../testing/mod";

describe("selector", () => {
    test("is(key) says whether key is the current value", () => {
        root((dispose) => {
            const selected = $(Mut(2));
            const is = selector(selected);
            expect(is(1)).toBe(false);
            expect(is(2)).toBe(true);
            selected.value = 1;
            expect(is(1)).toBe(true);
            expect(is(2)).toBe(false);
            dispose();
        });
    });

    test("a change re-runs only the readers of the old and the new key", () => {
        root((dispose) => {
            const selected = $(Mut(0));
            const is = selector(selected);
            const runs = [0, 0, 0, 0, 0];
            const seen: boolean[] = [];
            for (let k = 0; k < 5; k++) {
                $e(() => {
                    seen[k] = is(k);
                    runs[k]!++;
                });
            }
            expect(runs).toEqual([1, 1, 1, 1, 1]);

            selected.value = 3;
            expect(runs).toEqual([2, 1, 1, 2, 1]);
            expect(seen).toEqual([false, false, false, true, false]);

            selected.value = 3; // same value: nothing runs
            expect(runs).toEqual([2, 1, 1, 2, 1]);

            selected.value = 9; // a key nobody reads: only 3 leaves
            expect(runs).toEqual([2, 1, 1, 3, 1]);
            expect(seen).toEqual([false, false, false, false, false]);
            dispose();
        });
    });

    test("takes a function, such as a store read", () => {
        root((dispose) => {
            const state = $({ active: "a" as string }, "active");
            const is = selector(() => state.active);
            const classes: string[] = [];
            $e(() => {
                classes.push(is("b") ? "on" : "off");
            });
            state.active = "b";
            state.active = "c";
            expect(classes).toEqual(["off", "on", "off"]);
            dispose();
        });
    });

    test("reads inside a batch see the batch's writes", () => {
        root((dispose) => {
            const selected = $(Mut(0));
            const is = selector(selected);
            let runs = 0;
            $e(() => {
                is(1);
                runs++;
            });
            batch(() => {
                selected.value = 1;
                expect(is(1)).toBe(true);
                expect(is(0)).toBe(false);
                selected.value = 2;
            });
            expect(runs).toBe(1); // 0 → 2 never involved key 1 once the batch settled
            dispose();
        });
    });

    test("a computed reading is(key) updates through equality cut-off", () => {
        root((dispose) => {
            const selected = $(Mut(0));
            const is = selector(selected);
            const label = $(() => (is(4) ? "danger" : ""));
            const labels: string[] = [];
            $e(() => {
                labels.push(label.value);
            });
            selected.value = 4;
            selected.value = 5;
            selected.value = 6;
            expect(labels).toEqual(["", "danger", ""]);
            dispose();
        });
    });

    test("stops with its scope, with readers that leave on their own", () => {
        const selected = $(Mut(0));
        expectNoLeaks(() => {
            const stop = root((dispose) => {
                const is = selector(selected);
                for (let k = 0; k < 10; k++) {
                    const leave = $e(() => {
                        is(k);
                    });
                    if (k % 2 === 0) leave();
                }
                return dispose;
            });
            selected.value = 3;
            stop();
        });
        selected.value = 4; // nothing left to run
    });

    describe("selector (property)", () => {
        type Op =
            | { t: "set"; value: number }
            | { t: "read"; key: number }
            | { t: "leave"; reader: number }
            | { t: "batch"; values: number[] };

        interface Reader {
            key: number;
            runs: number;
            seen: boolean;
            stop: (() => void) | undefined;
        }

        test("selector updates exactly the readers whose answer changed (property)", () => checkProperty("selector updates exactly the readers whose answer changed", {
            runs: 200,
            generate: (r) => {
                const ops: Op[] = [];
                const n = r.range(1, 40);
                let readers = 0;
                for (let i = 0; i < n; i++) {
                    const choice = r.weighted<Op["t"]>([[4, "set"], [3, "read"], [1, "leave"], [1, "batch"]]);
                    if (choice === "set") ops.push({ t: "set", value: r.int(6) });
                    else if (choice === "read") {
                        ops.push({ t: "read", key: r.int(6) });
                        readers++;
                    } else if (choice === "leave" && readers > 0) ops.push({ t: "leave", reader: r.int(readers) });
                    else ops.push({ t: "batch", values: Array.from({ length: r.range(1, 4) }, () => r.int(6)) });
                }
                return ops;
            },
            check: (ops) => {
                root((dispose) => {
                    const selected = $(Mut(0));
                    const is = selector(selected);
                    const readers: Reader[] = [];
                    let model = 0;

                    const expectSettled = (value: number): void => {
                        for (const reader of readers) {
                            if (reader.stop === undefined) continue;
                            expect(reader.seen).toBe(reader.key === value);
                        }
                    };

                    for (const op of ops) {
                        const runsBefore = readers.map((x) => x.runs);
                        const before = model;
                        if (op.t === "set") {
                            selected.value = op.value;
                            model = op.value;
                        } else if (op.t === "batch") {
                            batch(() => {
                                for (const v of op.values) {
                                    selected.value = v;
                                    model = v;
                                    expect(is(v)).toBe(true);
                                }
                            });
                        } else if (op.t === "read") {
                            const reader: Reader = { key: op.key, runs: 0, seen: false, stop: undefined };
                            reader.stop = $e(() => {
                                reader.seen = is(reader.key);
                                reader.runs++;
                            });
                            readers.push(reader);
                        } else {
                            const reader = readers[op.reader];
                            if (reader !== undefined && reader.stop !== undefined) {
                                reader.stop();
                                reader.stop = undefined;
                            }
                        }

                        expectSettled(model);
                        // A reader re-runs once when its answer flipped, never otherwise
                        readers.forEach((reader, i) => {
                            const prevRuns = runsBefore[i];
                            if (prevRuns === undefined) return; // created by this op
                            const flipped = reader.stop !== undefined && (reader.key === before) !== (reader.key === model);
                            expect(reader.runs - prevRuns).toBe(flipped ? 1 : 0);
                        });
                    }
                    dispose();
                });
            },
            shrink: shrinkArray,
        }));
    });
});
