import { describe, expect, test } from "bun:test";
import { Catch, Each, Portal, Show } from "./control";
import { $, $e, Mut, createContext, provide, useContext } from "../reactivity/reactivity";
import { button, div, p, span } from "../elements/elements";
import { expectNoLeaks, render } from "../../testing/mod";

describe("Catch", () => {
  test("renders the content when nothing throws", () => {
    const view = render(() => Catch(() => p("fine"), () => p("fallback")));
    expect(view.text()).toBe("fine");
    view.dispose();
  });

  test("an error while rendering shows the fallback, with the error", () => {
    const view = render(() =>
      Catch(
        () => {
          p("partial");
          throw new Error("boom");
        },
        (error) => p(`caught: ${(error as Error).message}`),
      ),
    );
    expect(view.text()).toBe("caught: boom");
    view.dispose();
  });

  test("an effect that throws on a later update switches to the fallback", () => {
    const n = $(Mut(1));
    const view = render(() =>
      Catch(
        () => {
          $e(() => {
            if (n.value > 2) throw new Error(`too big: ${n.value}`);
          });
          p($(() => `n=${n.value}`));
        },
        (error) => p(String((error as Error).message)),
      ),
    );
    n.value = 2;
    expect(view.text()).toBe("n=2");
    n.value = 3; // the write doesn't throw: the boundary takes the error
    expect(view.text()).toBe("too big: 3");
    view.dispose();
  });

  test("a binding whose computed throws is caught", () => {
    const items = $({ list: ["a"] as string[] }, "list");
    const view = render(() =>
      Catch(
        () => p($(() => items.list[0]!.toUpperCase())),
        () => p("empty"),
      ),
    );
    expect(view.text()).toBe("A");
    items.list = [];
    expect(view.text()).toBe("empty");
    view.dispose();
  });

  test("errors inside nested control flow reach the boundary", () => {
    const on = $(Mut(false));
    const view = render(() =>
      Catch(
        () =>
          Show(on, () => {
            throw new Error("branch failed");
          }),
        (error) => p((error as Error).message),
      ),
    );
    on.value = true;
    expect(view.text()).toBe("branch failed");
    view.dispose();
  });

  test("reset renders the content again", () => {
    const broken = $(Mut(true));
    let reset: (() => void) | undefined;
    const view = render(() =>
      Catch(
        () => {
          if (broken.peek()) throw new Error("not yet");
          p("recovered");
        },
        (_error, r) => {
          reset = r;
          p("failed");
        },
      ),
    );
    expect(view.text()).toBe("failed");
    broken.value = false;
    reset!();
    expect(view.text()).toBe("recovered");
    view.dispose();
  });

  test("the nearest boundary wins; an error in a fallback goes to the next one up", () => {
    const view = render(() =>
      Catch(
        () =>
          Catch(
            () => {
              throw new Error("inner");
            },
            () => {
              throw new Error("fallback failed too");
            },
          ),
        (error) => p(`outer: ${(error as Error).message}`),
      ),
    );
    expect(view.text()).toBe("outer: fallback failed too");
    view.dispose();
  });

  test("without a boundary, errors propagate as before", () => {
    const n = $(Mut(0));
    const view = render(() => {
      $e(() => {
        if (n.value === 1) throw new Error("unhandled");
      });
    });
    expect(() => (n.value = 1)).toThrow("unhandled");
    view.dispose();
  });

  test("disposes the failed content and leaks nothing", () => {
    const n = $(Mut(0));
    expectNoLeaks(() => {
      const view = render(() =>
        Catch(
          () => {
            $e(() => {
              if (n.value === 1) throw new Error("x");
            });
            Each(() => [n.value], (v) => span(String(v)));
          },
          (_e, reset) => button("retry", reset),
        ),
      );
      n.value = 1;
      expect(view.text()).toBe("retry");
      view.dispose();
    });
  });
});

describe("Portal", () => {
  test("renders into the target, and is removed with its owner", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const on = $(Mut(true));
    const view = render(() =>
      div({ id: "app" }, () => {
        Show(on, () => Portal(host, () => p("in the portal")));
      }),
    );
    expect(host.textContent).toBe("in the portal");
    expect(view.text()).toBe("");
    on.value = false;
    expect(host.childNodes.length).toBe(0);
    view.dispose();
  });

  test("sees the caller's context, and nested blocks render inside it", () => {
    const Theme = createContext<string>("Theme");
    const host = document.createElement("div");
    document.body.appendChild(host);
    const items = $({ list: [] as string[] }, "list");
    const view = render(() =>
      provide(Theme, "dark", () =>
        Portal(host, () => {
          p(useContext(Theme) ?? "none");
          Each(() => items.list, (x) => span(x));
        }),
      ),
    );
    items.list = ["a", "b"];
    expect(host.textContent).toBe("darkab");
    view.dispose();
    expect(host.childNodes.length).toBe(0);
  });

  test("accepts a selector; a missing target returns an E103 Result", () => {
    const host = document.createElement("section");
    host.id = "portal-host";
    document.body.appendChild(host);
    const view = render(() => {
      const mounted = Portal("#portal-host", () => p("x"));
      expect(mounted.ok).toBe(true);
    });
    expect(host.textContent).toBe("x");
    view.dispose();
    const missing = Portal("#nowhere", () => {});
    expect(missing.ok).toBe(false);
    if (!missing.ok) {
      expect(missing.error.code).toBe("E103");
      expect(missing.error.message).toMatch(/^\[Fia E103\] Portal found no element for "#nowhere"/);
    }
  });
});
