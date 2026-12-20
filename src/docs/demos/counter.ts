import { $, Mut, button, div, p } from "fia";

export default function Counter() {
  const count = $(Mut(0));
  const doubled = $(() => count.value * 2);

  return div({ class: "row" }, () => {
    button("−", () => count.value--);
    p($(() => `${count.value} × 2 = ${doubled.value}`));
    button("+", () => count.value++);
  });
}
