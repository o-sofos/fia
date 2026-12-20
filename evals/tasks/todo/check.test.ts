// Hidden acceptance checks for the todo task (see TASK.md).
import { describe, expect, test } from "bun:test";
import { expectNoLeaks, fire, render, type RenderResult } from "@fia/core/testing";
import { App } from "../App";
import { buttonNamed, field, items } from "./check-helpers";

function add(view: RenderResult, text: string): void {
  const input = field(view.container, "New todo");
  fire.input(input, text);
  fire.submit(input.form ?? view.get("form"));
}

function checkbox(view: RenderResult, text: string): HTMLInputElement {
  return field(view.container, text);
}

const pressed = (view: RenderResult, name: string) => buttonNamed(view.container, name).getAttribute("aria-pressed");

describe("todo", () => {
  test("adds trimmed todos, ignores empty ones and clears the input", () => {
    const view = render(() => App());
    add(view, "  Buy milk  ");
    add(view, "   ");
    add(view, "Walk dog");
    expect(items(view.container).map((t) => t.replace(/\s*Delete$/, ""))).toEqual(["Buy milk", "Walk dog"]);
    expect(field(view.container, "New todo").value).toBe("");
    view.dispose();
  });

  test("counts todos left, with the singular", () => {
    const view = render(() => App());
    expect(view.text()).toContain("0 items left");
    add(view, "a");
    expect(view.text()).toContain("1 item left");
    add(view, "b");
    expect(view.text()).toContain("2 items left");
    fire.click(checkbox(view, "a"));
    expect(view.text()).toContain("1 item left");
    view.dispose();
  });

  test("deletes a todo", () => {
    const view = render(() => App());
    add(view, "a");
    add(view, "b");
    fire.click(buttonNamed(view.all("li")[0]!, "Delete"));
    expect(items(view.container).map((t) => t.replace(/\s*Delete$/, ""))).toEqual(["b"]);
    view.dispose();
  });

  test("filters, with aria-pressed on the selected filter", () => {
    const view = render(() => App());
    add(view, "a");
    add(view, "b");
    fire.click(checkbox(view, "b"));
    expect(pressed(view, "All")).toBe("true");
    expect(pressed(view, "Active")).toBe("false");

    fire.click(buttonNamed(view.container, "Active"));
    expect(view.all("li")).toHaveLength(1);
    expect(view.get("li").textContent).toContain("a");
    expect(pressed(view, "Active")).toBe("true");
    expect(pressed(view, "All")).toBe("false");

    fire.click(buttonNamed(view.container, "Done"));
    expect(view.all("li")).toHaveLength(1);
    expect(view.get("li").textContent).toContain("b");

    fire.click(buttonNamed(view.container, "All"));
    expect(view.all("li")).toHaveLength(2);
    view.dispose();
  });

  test("an item done under a filter leaves that view", () => {
    const view = render(() => App());
    add(view, "a");
    fire.click(buttonNamed(view.container, "Active"));
    fire.click(checkbox(view, "a"));
    expect(view.all("li")).toHaveLength(0);
    view.dispose();
  });

  test("clear done removes done todos and is disabled without any", () => {
    const view = render(() => App());
    add(view, "a");
    add(view, "b");
    expect(buttonNamed(view.container, "Clear done").disabled).toBe(true);
    fire.click(checkbox(view, "a"));
    expect(buttonNamed(view.container, "Clear done").disabled).toBe(false);
    fire.click(buttonNamed(view.container, "Clear done"));
    expect(view.all("li")).toHaveLength(1);
    expect(buttonNamed(view.container, "Clear done").disabled).toBe(true);
    view.dispose();
  });

  test("unmounting disposes everything", () => {
    expectNoLeaks(() => {
      const view = render(() => App());
      add(view, "a");
      fire.click(checkbox(view, "a"));
      fire.click(buttonNamed(view.container, "Done"));
      view.dispose();
    });
  });
});
