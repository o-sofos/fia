import { $, Each, button, div, li, ol } from "fia";

/** Landing page example: Each (ui/examples.ts shows what the div() holds) */
export default function Lists() {
  return div({ class: "live" }, () => {
    const planets = ["Venus", "Earth", "Mars"];
    const state = $({ planets }, "planets");

    ol(() => {
      Each(() => state.planets, (name) => li(name));
    });

    // Rows move: none is made again
    button("Reverse", () => {
      state.planets = [...state.planets].reverse();
    });
  });
}
