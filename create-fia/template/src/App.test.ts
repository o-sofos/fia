import { describe, expect, test } from "bun:test";
import { expectAccessible, expectNoLeaks, fire, render } from "@fia/core/testing";
import { App } from "./App";

describe("App", () => {
  test("starts empty", () => {
    const view = render(() => App());
    expect(view.text()).toContain("Nothing to do.");
    view.dispose();
  });

  test("is accessible (WCAG 2.2 AA), empty and with todos", () => {
    const view = render(() => App());
    expectAccessible(view);
    fire.input(view.get("input[type=text]"), "Write tests");
    fire.submit(view.get("form"));
    expectAccessible(view);
    view.dispose();
  });

  test("adds, completes and removes todos without leaking", () => {
    expectNoLeaks(() => {
      const view = render(() => App());
      fire.input(view.get("input[type=text]"), "Write tests");
      fire.submit(view.get("form"));
      expect(view.all("li")).toHaveLength(1);
      expect(view.text()).toContain("1 left");

      fire.click(view.get("input[type=checkbox]"));
      expect(view.get("li").className).toBe("done");
      expect(view.text()).toContain("0 left");

      fire.click(view.get("li button"));
      expect(view.text()).toContain("Nothing to do.");
      view.dispose();
    });
  });
});
