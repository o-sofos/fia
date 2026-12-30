import { $, Mut, div, input, p } from "fia";

/** Landing page example: a value worked out from another (ui/examples.ts shows what the div() holds) */
export default function Computed() {
  return div({ class: "live" }, () => {
    const text = $(Mut("Hello"));
    const left = $(() => 40 - text.value.length);

    input({
      type: "text",
      ariaLabel: "Message",
      maxLength: 40,
      value: text,
      oninput: (e) => (text.value = e.currentTarget.value),
    });
    p($(() => `${left.value} characters left`));
  });
}
