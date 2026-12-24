// Hidden acceptance checks for the inbox task (see TASK.md). The tempting
// solution opens a row from its own click and nothing else, so a keyboard
// can't; or it opens the row that is being archived.
import { describe, expect, test } from "bun:test";
import { expectAccessible, expectNoLeaks, fire, render, type RenderResult } from "@fia/core/testing";
import { App, type Message } from "../App";
import { buttonNamed, items } from "./check-helpers";

const MESSAGES: readonly Message[] = [
  { id: "a", from: "Ada", subject: "Lunch on Friday?", body: "The usual place at noon." },
  { id: "b", from: "Grace", subject: "Build is green", body: "It was the cache." },
  { id: "c", from: "Alan", subject: "Notes", body: "See attached." },
];
const NONE = "Select a message.";
const row = (view: RenderResult, i: number): HTMLElement => view.all<HTMLElement>("li")[i]!;
const open = (view: RenderResult): number[] => view.all("li").flatMap((li, i) => (li.classList.contains("open") ? [i] : []));

describe("inbox", () => {
  test("lists the messages in order, with none open", () => {
    const view = render(() => App(MESSAGES));
    expect(view.get("h1, h2").textContent?.trim()).toBe("Inbox");
    const rows = items(view.container);
    expect(rows).toHaveLength(3);
    MESSAGES.forEach((m, i) => { expect(rows[i]).toContain(m.from); expect(rows[i]).toContain(m.subject); });
    expect(view.text()).toContain(NONE);
    expect(open(view)).toEqual([]);
    expectAccessible(view);
    view.dispose();
  });

  test("clicking a row, or anything in it, opens its message", () => {
    const view = render(() => App(MESSAGES));
    fire.click(row(view, 1));
    expect(view.text()).toContain("It was the cache.");
    expect(view.text()).not.toContain(NONE);
    expect(open(view)).toEqual([1]);
    const from = [...row(view, 0).querySelectorAll("*")].find((e) => e.children.length === 0 && (e.textContent ?? "").includes("Ada")) ?? row(view, 0);
    fire.click(from);
    expect(view.text()).toContain("The usual place at noon.");
    expect(view.text()).not.toContain("It was the cache.");
    expect(open(view)).toEqual([0]);
    view.dispose();
  });

  test("a control in each row opens it, so a keyboard can too", () => {
    const view = render(() => App(MESSAGES));
    for (const i of [2, 0]) {
      const archive = buttonNamed(row(view, i), `Archive ${MESSAGES[i]!.subject}`);
      const control = [...row(view, i).querySelectorAll<HTMLElement>("button, a[href]")].find((b) => b !== archive && b.tabIndex >= 0);
      expect(control).toBeDefined();
      fire.click(control!); // what Enter does
      expect(open(view)).toEqual([i]);
      expect(view.text()).toContain(MESSAGES[i]!.body);
    }
    view.dispose();
  });

  test("Archive removes its row and doesn't open it", () => {
    const view = render(() => App(MESSAGES));
    fire.click(row(view, 0));
    fire.click(buttonNamed(view.container, "Archive Build is green"));
    expect(view.all("li")).toHaveLength(2);
    expect(view.text()).not.toContain("Build is green");
    expect(open(view)).toEqual([0]);
    expect(view.text()).toContain("The usual place at noon.");
    fire.click(buttonNamed(view.container, "Archive Lunch on Friday?"));
    expect(open(view)).toEqual([]);
    expect(view.text()).toContain(NONE);
    fire.click(row(view, 0));
    expect(view.text()).toContain("See attached.");
    expectAccessible(view);
    view.dispose();
  });

  test("with nothing left it says so, and the list is gone", () => {
    const view = render(() => App(MESSAGES));
    for (const m of MESSAGES) fire.click(buttonNamed(view.container, `Archive ${m.subject}`));
    expect(view.text()).toContain("Nothing here.");
    expect(view.query("ul")).toBeNull();
    view.dispose();
    const empty = render(() => App([]));
    expect(empty.text()).toContain("Nothing here.");
    empty.dispose();
  });

  test("the messages passed in aren't changed", () => {
    const given = MESSAGES.map((m) => ({ ...m }));
    const view = render(() => App(given));
    fire.click(buttonNamed(view.container, "Archive Notes"));
    expect(given).toEqual([...MESSAGES]);
    view.dispose();
  });

  test("unmounting disposes everything", () => {
    expectNoLeaks(() => {
      const view = render(() => App(MESSAGES));
      fire.click(row(view, 1));
      fire.click(buttonNamed(view.container, "Archive Notes"));
      view.dispose();
    });
  });
});
