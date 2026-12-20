// Hidden acceptance checks for the signup task (see TASK.md).
import { describe, expect, test } from "bun:test";
import { expectNoLeaks, fire, render, type RenderResult } from "@fia/core/testing";
import { App } from "../App";
import { buttonNamed, field } from "./check-helpers";

type Data = { email: string; password: string };

function setup(): { view: RenderResult; submitted: Data[] } {
  const submitted: Data[] = [];
  const view = render(() => App({ onSubmit: (d) => submitted.push(d) }));
  return { view, submitted };
}

const type = (view: RenderResult, label: string, value: string) => fire.input(field(view.container, label), value);

function fillValid(view: RenderResult): void {
  type(view, "Email", "ada@example.com");
  type(view, "Password", "lovelace1");
  type(view, "Confirm password", "lovelace1");
}

describe("signup", () => {
  test("labelled inputs with the right types", () => {
    const { view } = setup();
    expect(field(view.container, "Email").type).toBe("email");
    expect(field(view.container, "Password").type).toBe("password");
    expect(field(view.container, "Confirm password").type).toBe("password");
    view.dispose();
  });

  test("no errors before typing, and the button starts disabled", () => {
    const { view } = setup();
    const text = view.text();
    expect(text).not.toContain("Enter a valid email");
    expect(text).not.toContain("At least 8 characters");
    expect(text).not.toContain("Passwords don't match");
    expect(buttonNamed(view.container, "Sign up").disabled).toBe(true);
    view.dispose();
  });

  test("a field's error shows after typing in it and clears when valid", () => {
    const { view } = setup();
    type(view, "Email", "ada");
    expect(view.text()).toContain("Enter a valid email");
    expect(view.text()).not.toContain("At least 8 characters"); // password untouched
    type(view, "Email", "ada@example.com");
    expect(view.text()).not.toContain("Enter a valid email");

    type(view, "Password", "short");
    expect(view.text()).toContain("At least 8 characters");
    type(view, "Password", "long enough");
    expect(view.text()).not.toContain("At least 8 characters");
    view.dispose();
  });

  test("confirm follows the password as it changes", () => {
    const { view } = setup();
    type(view, "Password", "lovelace1");
    type(view, "Confirm password", "lovelace1");
    expect(view.text()).not.toContain("Passwords don't match");
    type(view, "Password", "lovelace2");
    expect(view.text()).toContain("Passwords don't match");
    view.dispose();
  });

  test("the button enables only when every field is valid", () => {
    const { view } = setup();
    type(view, "Email", "ada@example.com");
    type(view, "Password", "lovelace1");
    expect(buttonNamed(view.container, "Sign up").disabled).toBe(true);
    type(view, "Confirm password", "lovelace1");
    expect(buttonNamed(view.container, "Sign up").disabled).toBe(false);
    view.dispose();
  });

  test("submitting calls onSubmit once and shows the welcome", () => {
    const { view, submitted } = setup();
    fillValid(view);
    fire.submit(view.get("form"));
    expect(submitted).toEqual([{ email: "ada@example.com", password: "lovelace1" }]);
    expect(view.text()).toContain("Welcome, ada@example.com!");
    expect(view.query("form")).toBeNull();
    view.dispose();
  });

  test("submitting an invalid form does nothing", () => {
    const { view, submitted } = setup();
    type(view, "Email", "nope");
    fire.submit(view.get("form"));
    expect(submitted).toEqual([]);
    expect(view.query("form")).not.toBeNull();
    view.dispose();
  });

  test("unmounting disposes everything", () => {
    expectNoLeaks(() => {
      const { view } = setup();
      fillValid(view);
      fire.submit(view.get("form"));
      view.dispose();
    });
  });
});
