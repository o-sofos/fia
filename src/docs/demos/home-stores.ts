import { $, button, div, p } from "fia";

/** Landing page example: an object whose named keys may change (ui/examples.ts shows what the div() holds) */
export default function Stores() {
  return div({ class: "live" }, () => {
    // Only cups may change: tea.price = 1 doesn't compile
    const tea = $({ price: 3, cups: 1 }, "cups");

    p($(() => `${tea.cups} × tea`));
    p($(() => `Total: €${tea.cups * tea.price}`));

    button("Add a cup", () => tea.cups++);
    button("Start over", () => (tea.cups = 1));
  });
}
