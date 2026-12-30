import { $, Mut, button, div, p } from "fia";

/** The landing page's example: its body is the code shown next to it (ui/examples.ts) */
export default function Count() {
  return div({ class: "live count" }, () => {
    const count = $(Mut(0));

    p(count);
    button("Add one", () => count.value++);
  });
}
