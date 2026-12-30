import { $, Match, Mut, button, div, p } from "fia";

/** Landing page example: Match (ui/examples.ts shows what the div() holds) */
export default function Choices() {
  return div({ class: "live" }, () => {
    const lights = ["red", "amber", "green"] as const;
    const light = $(Mut<(typeof lights)[number]>("red"));

    // Leave a color out and it doesn't compile
    Match(light, {
      red: () => p("Stop"),
      amber: () => p("Slow down"),
      green: () => p("Go"),
    });

    for (const color of lights) {
      button(color, () => (light.value = color));
    }
  });
}
