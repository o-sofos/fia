// Hidden acceptance checks for the settings task (see TASK.md). Several
// tempting solutions type-check but fail here: a size shown with a one-time
// read never updates, and saving from an effect outside the component leaks.
import { beforeEach, describe, expect, test } from "bun:test";
import { expectNoLeaks, fire, render, type RenderResult } from "@fia/core/testing";
import { App } from "../App";
import { buttonNamed, field } from "./check-helpers";

const KEY = "reader-settings";
const PREVIEW = "The quick brown fox jumps over the lazy dog.";

function preview(view: RenderResult): HTMLElement {
  const found = [...view.container.querySelectorAll<HTMLElement>("*")].find((e) => (e.textContent ?? "").trim() === PREVIEW && e.children.length === 0);
  if (!found) throw new Error(`no element with the text "${PREVIEW}"`);
  return found;
}
const saved = (): unknown => JSON.parse(localStorage.getItem(KEY) ?? "null");
const dark = (view: RenderResult) => field(view.container, "Dark mode");

beforeEach(() => localStorage.clear());

describe("settings", () => {
  test("starts from the defaults, with a heading", () => {
    const view = render(() => App());
    expect(view.get("h1, h2").textContent?.trim()).toBe("Reader settings");
    expect(view.text()).toContain("Font size: 16px");
    expect(dark(view).checked).toBe(false);
    expect(preview(view).style.fontSize).toBe("16px");
    expect(preview(view).classList.contains("dark")).toBe(false);
    view.dispose();
  });

  test("Larger and Smaller step by 2 within 12 to 24, and the text and preview follow", () => {
    const view = render(() => App());
    const larger = buttonNamed(view.container, "Larger");
    const smaller = buttonNamed(view.container, "Smaller");
    fire.click(larger);
    expect(view.text()).toContain("Font size: 18px");
    expect(preview(view).style.fontSize).toBe("18px");
    for (let i = 0; i < 10; i++) if (!larger.disabled) fire.click(larger);
    expect(view.text()).toContain("Font size: 24px");
    expect(larger.disabled).toBe(true);
    expect(smaller.disabled).toBe(false);
    for (let i = 0; i < 10; i++) if (!smaller.disabled) fire.click(smaller);
    expect(view.text()).toContain("Font size: 12px");
    expect(smaller.disabled).toBe(true);
    expect(preview(view).style.fontSize).toBe("12px");
    view.dispose();
  });

  test("dark mode toggles the preview's class", () => {
    const view = render(() => App());
    fire.click(dark(view));
    expect(preview(view).classList.contains("dark")).toBe(true);
    fire.click(dark(view));
    expect(preview(view).classList.contains("dark")).toBe(false);
    view.dispose();
  });

  test("saves every change, and a new app starts from what was saved", () => {
    const first = render(() => App());
    fire.click(buttonNamed(first.container, "Larger"));
    fire.click(dark(first));
    expect(saved()).toEqual({ fontSize: 18, dark: true });
    first.dispose();

    const second = render(() => App());
    expect(second.text()).toContain("Font size: 18px");
    expect(dark(second).checked).toBe(true);
    expect(preview(second).classList.contains("dark")).toBe(true);
    second.dispose();
  });

  test("ignores saved data that isn't valid", () => {
    for (const bad of ["not json", "{}", '{"fontSize":30,"dark":false}', '{"fontSize":15,"dark":false}', '{"fontSize":"18","dark":true}', "null"]) {
      localStorage.setItem(KEY, bad);
      const view = render(() => App());
      expect(view.text()).toContain("Font size: 16px");
      expect(dark(view).checked).toBe(false);
      view.dispose();
    }
  });

  test("Reset restores and saves the defaults", () => {
    const view = render(() => App());
    fire.click(buttonNamed(view.container, "Larger"));
    fire.click(dark(view));
    fire.click(buttonNamed(view.container, "Reset"));
    expect(view.text()).toContain("Font size: 16px");
    expect(dark(view).checked).toBe(false);
    expect(saved()).toEqual({ fontSize: 16, dark: false });
    view.dispose();
  });

  test("unmounting disposes everything", () => {
    expectNoLeaks(() => {
      const view = render(() => App());
      fire.click(buttonNamed(view.container, "Larger"));
      fire.click(dark(view));
      view.dispose();
    });
  });
});
