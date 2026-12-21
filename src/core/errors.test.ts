import { describe, expect, test, spyOn } from "bun:test";
import { $, Mut } from "./reactivity/reactivity";
import { Each, Match } from "./control/control";
import { mount } from "./mount";
import { li, ul } from "./elements/elements";

/** `[Fia CODE] <message> See <errors page>#code` */
const coded = (code: string) =>
  new RegExp(`^\\[Fia ${code}\\] .+ See https://o-sofos\\.github\\.io/fia/#/errors#${code.toLowerCase()}$`);

const thrown = (fn: () => unknown): string => {
  try {
    fn();
  } catch (e) {
    return (e as Error).message;
  }
  throw new Error("expected a throw");
};

describe("every error has a code, a fix and a link", () => {
  test("E001 writing a read-only signal", () => {
    const n = $(0) as unknown as { value: number };
    expect(thrown(() => (n.value = 1))).toMatch(coded("E001"));
  });

  test("E002 writing a read-only store key", () => {
    const s = $({ a: 1 }) as unknown as { a: number };
    const message = thrown(() => (s.a = 2));
    expect(message).toMatch(coded("E002"));
    expect(message).toContain(`$(obj, "a")`);
  });

  test("E003 deleting a read-only store key", () => {
    const s = $({ a: 1 }) as unknown as { a?: number };
    expect(thrown(() => delete s.a)).toMatch(coded("E003"));
  });

  test("E004 a Match value with no case", () => {
    const v = $(Mut("x"));
    expect(thrown(() => Match(v, { y: () => {} } as never))).toMatch(coded("E004"));
  });

  test("E101 and E102 mount targets", () => {
    const missing = mount(() => ul(), "#missing");
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.error.message).toMatch(coded("E101"));
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg") as unknown as HTMLElement;
    expect(thrown(() => mount(() => ul(), svg))).toMatch(coded("E102"));
  });

  test("W001 duplicate Each keys", () => {
    const warn = spyOn(console, "warn").mockImplementation(() => {});
    try {
      ul(() => Each(["a", "a"], (x) => li(x)));
      expect(warn).toHaveBeenCalledTimes(1);
      expect(String(warn.mock.calls[0]![0])).toMatch(coded("W001"));
    } finally {
      warn.mockRestore();
    }
  });
});
