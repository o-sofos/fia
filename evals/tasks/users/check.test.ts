// Hidden acceptance checks for the async search task (see TASK.md).
import { describe, expect, test } from "bun:test";
import { expectNoLeaks, fire, render, type RenderResult } from "@fia/core/testing";
import { App } from "../App";
import { buttonNamed, field, items, settle } from "./check-helpers";

interface Call {
  query: string;
  signal: AbortSignal;
  resolve: (names: string[]) => void;
  reject: (error: unknown) => void;
}

function setup(): { view: RenderResult; calls: Call[] } {
  const calls: Call[] = [];
  const search = (query: string, signal: AbortSignal) =>
    new Promise<string[]>((resolve, reject) => calls.push({ query, signal, resolve, reject }));
  const view = render(() => App({ search }));
  return { view, calls };
}

const typeQuery = (view: RenderResult, value: string) => fire.input(field(view.container, "Search"), value);

describe("users", () => {
  test("searches once on mount and shows loading, then the names", async () => {
    const { view, calls } = setup();
    expect(calls.map((c) => c.query)).toEqual([""]);
    expect(view.text()).toContain("Loading");
    calls[0]!.resolve(["Ada", "Grace"]);
    await settle();
    expect(items(view.container)).toEqual(["Ada", "Grace"]);
    expect(view.text()).not.toContain("Loading");
    view.dispose();
  });

  test("an empty result says so", async () => {
    const { view, calls } = setup();
    calls[0]!.resolve([]);
    await settle();
    expect(view.text()).toContain("No results");
    expect(view.all("li")).toHaveLength(0);
    view.dispose();
  });

  test("typing searches right away and aborts the previous call", async () => {
    const { view, calls } = setup();
    typeQuery(view, "a");
    typeQuery(view, "ad");
    expect(calls.map((c) => c.query)).toEqual(["", "a", "ad"]);
    expect(calls[0]!.signal.aborted).toBe(true);
    expect(calls[1]!.signal.aborted).toBe(true);
    expect(calls[2]!.signal.aborted).toBe(false);
    calls[2]!.resolve(["Ada"]);
    await settle();
    expect(items(view.container)).toEqual(["Ada"]);
    view.dispose();
  });

  test("a stale result never shows", async () => {
    const { view, calls } = setup();
    typeQuery(view, "g");
    calls[1]!.resolve(["Grace"]);
    await settle();
    calls[0]!.resolve(["Stale"]);
    await settle();
    expect(items(view.container)).toEqual(["Grace"]);
    view.dispose();
  });

  test("an error offers a retry with the current query", async () => {
    const { view, calls } = setup();
    typeQuery(view, "x");
    calls[1]!.reject(new Error("down"));
    await settle();
    expect(view.text()).toContain("Something went wrong");
    fire.click(buttonNamed(view.container, "Retry"));
    expect(calls.at(-1)!.query).toBe("x");
    expect(view.text()).toContain("Loading");
    calls.at(-1)!.resolve(["Xena"]);
    await settle();
    expect(items(view.container)).toEqual(["Xena"]);
    view.dispose();
  });

  test("unmounting aborts the call in flight and disposes everything", async () => {
    await expectNoLeaks(async () => {
      const { view, calls } = setup();
      typeQuery(view, "a");
      view.dispose();
      expect(calls.at(-1)!.signal.aborted).toBe(true);
      calls.at(-1)!.resolve(["late"]);
      await settle();
    });
  });
});
