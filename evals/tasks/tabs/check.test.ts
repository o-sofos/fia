// Hidden acceptance checks for the tabs task (see TASK.md). Tabs that only
// change on click look right and leave a keyboard with one tab out of three.
import { describe, expect, test } from "bun:test";
import { accessibleName } from "@fia/core/a11y";
import { expectAccessible, expectNoLeaks, fire, render, type RenderResult } from "@fia/core/testing";
import { App } from "../App";

const TEXTS = ["A lamp for late nights.", "9 W, 2700 K, 1.2 kg.", "Bright enough, and it stays put."];
const tabs = (view: RenderResult): HTMLElement[] => view.all<HTMLElement>('[role="tab"]');

/** Which tabs say they are selected; the panels, the tab order and the ARIA links must agree. */
function selected(view: RenderResult): number {
  const all = tabs(view);
  const on = all.flatMap((t, i) => (t.getAttribute("aria-selected") === "true" ? [i] : []));
  expect(on).toHaveLength(1);
  const [i] = on;
  expect(all.map((t) => t.tabIndex)).toEqual(all.map((_, j) => (j === i ? 0 : -1)));
  const panels = view.all<HTMLElement>('[role="tabpanel"]').filter((p) => p.closest("[hidden]") === null && p.style.display !== "none");
  expect(panels).toHaveLength(1);
  expect(panels[0]!.textContent?.trim()).toBe(TEXTS[i!]!);
  expect(all[i!]!.getAttribute("aria-controls")).toBe(panels[0]!.id);
  expect(accessibleName(panels[0]!)).toBe(accessibleName(all[i!]!));
  return i!;
}

describe("tabs", () => {
  test("starts on Overview, with the roles and names of the pattern", () => {
    const view = render(() => App());
    expect(view.get("h1, h2").textContent?.trim()).toBe("Desk lamp");
    expect(tabs(view).map((t) => accessibleName(t))).toEqual(["Overview", "Specs", "Reviews"]);
    expect(accessibleName(view.get('[role="tablist"]'))).not.toBe("");
    expect(selected(view)).toBe(0);
    expectAccessible(view);
    view.dispose();
  });

  test("clicking a tab selects it", () => {
    const view = render(() => App());
    for (const i of [2, 1, 0]) {
      fire.click(tabs(view)[i]!);
      expect(selected(view)).toBe(i);
      expectAccessible(view);
    }
    view.dispose();
  });

  test("the arrow keys, Home and End move focus and selection, and the arrows wrap", () => {
    const view = render(() => App());
    tabs(view)[0]!.focus();
    for (const [key, to] of [["ArrowRight", 1], ["ArrowRight", 2], ["ArrowRight", 0], ["ArrowLeft", 2], ["ArrowLeft", 1], ["Home", 0], ["End", 2]] as const) {
      fire.keydown(document.activeElement!, key);
      expect(selected(view)).toBe(to);
      expect(document.activeElement).toBe(tabs(view)[to]!);
    }
    fire.keydown(document.activeElement!, "a");
    expect(selected(view)).toBe(2);
    view.dispose();
  });

  test("unmounting disposes everything", () => {
    expectNoLeaks(() => {
      const view = render(() => App());
      fire.click(tabs(view)[1]!);
      fire.keydown(tabs(view)[1]!, "End");
      view.dispose();
    });
  });
});
