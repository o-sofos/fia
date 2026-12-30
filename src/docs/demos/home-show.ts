import { $, Mut, Show, button, div, p } from "fia";

/** Landing page example: Show (ui/examples.ts shows what the div() holds) */
export default function Conditions() {
  return div({ class: "live" }, () => {
    const open = $(Mut(false));

    p("What does a signal update?");
    button("Answer", {
      ariaExpanded: open,
      onclick: () => (open.value = !open.value),
    });

    Show(open, () => {
      p("Only the text that reads it.");
    });
  });
}
