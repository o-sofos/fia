import { a, div, h2, li, p, ul } from "fia";

/** Landing page example: elements, plain loops (ui/examples.ts shows what the div() holds) */
export default function Elements() {
  return div({ class: "live" }, () => {
    const steps = ["Mix", "Rest", "Fry"];

    h2("Pancakes");
    p("Ready in 20 minutes.");
    ul(() => {
      for (const step of steps) li(step);
    });
    a("#/guide/elements", "More about elements");
  });
}
