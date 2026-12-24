import { describe, expect, test } from "bun:test";
import { enableDiagnostics, type Diagnostic } from "./dev";
import { $, $e, Mut, root, untrack } from "../reactivity/reactivity";
import { Each, Match, Show } from "../control/control";
import { button, div, form, p, span } from "../elements/elements";
import { mount } from "../mount";
import { render } from "../../testing/mod";

/** Run `fn` with diagnostics on and return the codes reported. */
function diagnose(fn: () => void, options: { untrackedReads?: boolean } = {}): Diagnostic[] {
  const seen: Diagnostic[] = [];
  const off = enableDiagnostics({ ...options, onWarning: (d) => seen.push(d) });
  try {
    fn();
  } finally {
    off();
  }
  return seen;
}

const codes = (ds: Diagnostic[]) => ds.map((d) => d.code);

describe("dev diagnostics", () => {
  test("W101: an effect with no owner", () => {
    const count = $(Mut(0));
    let dispose = () => {};
    const ds = diagnose(() => {
      dispose = $e(() => void count.value);
    });
    dispose();
    expect(codes(ds)).toEqual(["W101"]);
    expect(ds[0]!.message).toContain("[Fia W101]");
    expect(ds[0]!.message).toContain("#/errors#w101");
  });

  test("no W101 for effects under an owner", () => {
    const count = $(Mut(0));
    const ds = diagnose(() => {
      const r = render(() => {
        $e(() => void count.peek());
      });
      r.dispose();
      root((dispose) => {
        $e(() => {});
        dispose();
      });
    });
    expect(ds).toEqual([]);
  });

  test("W102: a write inside a computed", () => {
    const log = $(Mut(0));
    const ds = diagnose(() => {
      const doubled = $(() => {
        log.value = 1;
        return 2;
      });
      void doubled.value;
    });
    expect(codes(ds)).toEqual(["W102"]);
    expect(ds[0]!.message).toContain("Computeds must be pure");
  });

  test("no W102 for writes in effects", () => {
    const a = $(Mut(1));
    const b = $(Mut(0));
    const ds = diagnose(() => {
      root((dispose) => {
        $e(() => {
          b.value = a.value * 2;
        });
        dispose();
      });
    });
    expect(ds).toEqual([]);
  });

  test("W103: an element with no parent context", () => {
    const ds = diagnose(() => {
      span("stray").remove();
    });
    expect(codes(ds)).toEqual(["W103"]);
  });

  test("mount gives the app's root element a parent context", () => {
    const host = document.createElement("main");
    document.body.appendChild(host);
    const ds = diagnose(() => {
      const unmount = mount(() => div(() => p("hi")), host);
      expect(host.textContent).toBe("hi");
      unmount();
    });
    expect(ds).toEqual([]);
  });

  test("W104: a writable signal read once while rendering", () => {
    const count = $(Mut(0));
    const ds = diagnose(() => {
      const r = render(() => {
        p(`Count: ${count.value}`);
      });
      r.dispose();
    });
    expect(codes(ds)).toEqual(["W104"]);
    expect(ds[0]!.subject).toBe(count);
  });

  test("no W104 for bindings, functions, effects, untrack or read-only signals", () => {
    const count = $(Mut(0));
    const items = $(Mut({ list: [1, 2] }));
    const label = $("fixed");
    const ds = diagnose(() => {
      const r = render(() => {
        p(count);
        p($(() => `n=${count.value}`));
        Show(() => count.value > 0, () => p("positive"));
        Match(() => (count.value > 0 ? "pos" : "zero"), { pos: () => p("+"), zero: (z) => p(z.value) });
        Each(() => items.list, (n) => p(String(n)));
        $e(() => void count.value);
        p(untrack(() => String(count.value)));
        p(label.value);
        p(String(count.peek()));
      });
      count.value = 1;
      r.dispose();
    });
    expect(ds).toEqual([]);
  });

  test("untrackedReads: false turns W104 off", () => {
    const count = $(Mut(0));
    const ds = diagnose(
      () => {
        const r = render(() => {
          p(String(count.value));
        });
        r.dispose();
      },
      { untrackedReads: false },
    );
    expect(ds).toEqual([]);
  });

  test("a call site is reported once", () => {
    const ds = diagnose(() => {
      for (let i = 0; i < 3; i++) span("stray").remove();
    });
    expect(codes(ds)).toEqual(["W103"]);
  });

  test("disabling stops reporting, and the default output is console.warn", () => {
    const warned: string[] = [];
    const original = console.warn;
    console.warn = (msg: string) => warned.push(msg);
    try {
      const off = enableDiagnostics();
      span("stray").remove();
      off();
      span("stray again").remove();
    } finally {
      console.warn = original;
    }
    expect(warned).toHaveLength(1);
    expect(warned[0]).toContain("[Fia W103]");
  });

  test("a handler that reads signals doesn't report itself", () => {
    const count = $(Mut(0));
    const seen: string[] = [];
    const off = enableDiagnostics({
      onWarning: (d) => {
        seen.push(d.code);
        span(String(count.value)).remove();
      },
    });
    try {
      span("stray").remove();
    } finally {
      off();
    }
    expect(seen).toEqual(["W103"]);
  });

  test("W106: an effect writes a signal it read", () => {
    const count = $(Mut(0));
    const ds = diagnose(() => {
      root((dispose) => {
        $e(() => {
          if (count.value < 1) count.value = count.value + 1;
        });
        dispose();
      });
    });
    expect(codes(ds)).toEqual(["W106"]);
    expect(ds[0]!.message).toContain("re-runs itself");
  });

  test("no W106 when the effect writes what it didn't read, or peeks", () => {
    const a = $(Mut(0));
    const b = $(Mut(0));
    const ds = diagnose(() => {
      root((dispose) => {
        $e(() => {
          b.value = a.value + 1;
        });
        $e(() => {
          void a.value;
          b.value = b.peek() + 1;
        });
        dispose();
      });
    });
    expect(ds).toEqual([]);
  });

  test("W107: Show, Match and Each over something that never changes", () => {
    const config = { compact: true };
    const ds = diagnose(() => {
      const r = render(() => {
        Show(() => config.compact, () => p("compact"));
        Match(() => (config.compact ? "a" : "b"), { a: () => p("a"), b: () => p("b") });
        Each([1, 2], (n) => p(String(n)));
      });
      r.dispose();
    });
    expect(codes(ds)).toEqual(["W107", "W107", "W107"]);
    expect(ds.map((d) => d.subject)).toEqual(["Show", "Match", "Each"]);
  });

  test("no W107 for signals, functions that read them, or store arrays", () => {
    const on = $(Mut(true));
    const list = $(Mut([1, 2]));
    const state = $({ items: [1] }, "items");
    const ds = diagnose(() => {
      const r = render(() => {
        Show(on, () => p("on"));
        Match(() => (on.value ? "a" : "b"), { a: () => p("a"), b: () => p("b") });
        Each(() => state.items, (n) => p(String(n)));
        Each(list, (n) => p(String(n)));
        Each(() => list, (n) => p(String(n)));
      });
      r.dispose();
    });
    expect(ds).toEqual([]);
  });
});

describe("dev diagnostics: accessibility (W2xx)", () => {
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

  /** Diagnostics about elements inside `root`, so page-level rules on the test document don't interfere. */
  async function a11y(ui: () => void, options: Parameters<typeof enableDiagnostics>[0] = {}) {
    const seen: Diagnostic[] = [];
    const off = enableDiagnostics({ deadButtons: false, ...options, onWarning: (d) => seen.push(d) });
    const view = render(ui);
    try {
      await wait(150);
      return {
        view,
        seen,
        codes: () => seen.filter((d) => view.container.contains(d.subject as Node)).map((d) => d.code),
        off,
      };
    } catch (e) {
      off();
      view.dispose();
      throw e;
    }
  }

  test("reports violations after render, with the element as subject", async () => {
    const { view, seen, codes, off } = await a11y(() => button({}));
    expect(codes()).toEqual(["W203"]);
    const d = seen.find((x) => x.code === "W203")!;
    expect(d.subject).toBe(view.get("button"));
    expect(d.message).toContain("[Fia W203]");
    off();
    view.dispose();
  });

  test("re-audits after DOM changes and reports each element once", async () => {
    const { view, codes, off } = await a11y(() => button({}));
    view.get("button").setAttribute("data-x", "1");
    const extra = document.createElement("img");
    view.container.appendChild(extra);
    await wait(150);
    expect(codes()).toEqual(["W203", "W201"]);
    off();
    view.dispose();
  });

  test("a11y: false turns it off; options pass through to the audit", async () => {
    const quiet = await a11y(() => button({}), { a11y: false });
    expect(quiet.codes()).toEqual([]);
    quiet.off();
    quiet.view.dispose();

    const skip = await a11y(() => button({}), { a11y: { disable: ["button-name"] } });
    expect(skip.codes()).toEqual([]);
    skip.off();
    skip.view.dispose();
  });

  test("turning diagnostics off stops the audit", async () => {
    const seen: Diagnostic[] = [];
    const off = enableDiagnostics({ onWarning: (d) => seen.push(d) });
    off();
    const view = render(() => button({}));
    await wait(150);
    expect(seen).toEqual([]);
    view.dispose();
  });
});

describe("dev diagnostics: dead buttons (W112)", () => {
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

  async function buttons(ui: () => void, options: Parameters<typeof enableDiagnostics>[0] = {}) {
    const seen: Diagnostic[] = [];
    const off = enableDiagnostics({ a11y: false, ...options, onWarning: (d) => seen.push(d) });
    const view = render(ui);
    await wait(150);
    const codes = seen.filter((d) => view.container.contains(d.subject as Node)).map((d) => d.code);
    off();
    view.dispose();
    return { seen, codes };
  }

  test("warns on a button with no handler or wrapping context", async () => {
    const { codes, seen } = await buttons(() => button("Save"));
    expect(codes).toEqual(["W112"]);
    expect(seen[0]?.message).toContain("[Fia W112]");
  });

  test("allows direct handler, form submit/reset, ancestor handler, disabled, and popovertarget", async () => {
    const { codes } = await buttons(() => {
      button("Direct", () => {});
      form(() => {
        button("Submit");
        button("Reset", { type: "reset" });
      });
      form({ id: "ext-form" });
      button("External submit", { form: "ext-form" });
      div({ onclick: () => {} }, () => {
        button("Delegated");
      });
      button("Disabled", { disabled: true });
      button("Open menu", { popoverTarget: "menu" });
    });
    expect(codes).toEqual([]);
  });

  test("still warns on type=button inside a form without a handler", async () => {
    const { codes } = await buttons(() => {
      form(() => {
        button("Cancel", { type: "button" });
      });
    });
    expect(codes).toEqual(["W112"]);
  });

  test("deadButtons: false turns W112 off", async () => {
    const { codes } = await buttons(() => button("Save"), { deadButtons: false });
    expect(codes).toEqual([]);
  });
});
