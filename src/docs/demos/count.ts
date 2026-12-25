import { $, Mut, button, div, p } from "fia";

/** The landing page's example: its body is the code shown next to it (ui/home.ts) */
export default function Count() {
  return div({ class: "count-live" }, () => {
    const count = $(Mut(0));

    p(count);
    button("Add one", () => count.value++);
  });
}
