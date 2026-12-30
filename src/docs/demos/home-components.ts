import { $, Mut, button, div, p } from "fia";

/** Landing page example: a component is a function (ui/examples.ts shows what the div() holds) */
export default function Components() {
  return div({ class: "live" }, () => {
    function Vote(props: { name: string }) {
      const votes = $(Mut(0));
      const label = $(() => `${props.name}: ${votes.value}`);
      return button(label, () => votes.value++);
    }

    p("Tea or coffee?");
    Vote({ name: "Tea" });
    Vote({ name: "Coffee" });
  });
}
