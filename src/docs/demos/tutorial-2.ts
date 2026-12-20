import { $, Mut, div, h1, input, p } from "fia";

export default function App() {
  const draft = $(Mut(""));
  const length = $(() => draft.value.trim().length);

  return div({ class: "tasks" }, () => {
    h1("My tasks");

    input({
      type: "text",
      ariaLabel: "New task",
      placeholder: "What needs doing?",
      maxLength: 80,
      value: draft,
      oninput: (e) => (draft.value = e.currentTarget.value),
    });

    p($(() => (length.value === 0 ? "Type a task above." : `Next up: ${draft.value.trim()}`)));
    p({ class: "hint", textContent: $(() => `${length.value} / 80 characters`) });
  });
}
