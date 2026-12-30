import { $, $e, Mut, button, div, onCleanup, p } from "fia";

/** Landing page example: an effect that cleans up (ui/examples.ts shows what the div() holds) */
export default function Effects() {
  return div({ class: "live" }, () => {
    const seconds = $(Mut(0));
    const running = $(Mut(false));

    $e(() => {
      if (!running.value) return;
      const timer = setInterval(() => seconds.value++, 1000);
      onCleanup(() => clearInterval(timer));
    });

    p($(() => `${seconds.value} s`));
    const label = $(() => (running.value ? "Stop" : "Start"));
    button(label, () => (running.value = !running.value));
  });
}
