import { $, batch, button, div, form, h1, input, p } from "fia";

interface Task {
  id: number;
  title: string;
  done: boolean;
}

export default function App() {
  // Only these three keys can be assigned; anything else is read-only
  const state = $({ draft: "", nextId: 1, tasks: [] as Task[] }, "draft", "nextId", "tasks");

  const add = () => {
    const title = state.draft.trim();
    if (!title) return;
    batch(() => {
      state.tasks = [...state.tasks, { id: state.nextId, title, done: false }];
      state.nextId++;
      state.draft = "";
    });
  };

  return div({ class: "tasks" }, () => {
    h1("My tasks");

    form(
      {
        onsubmit: (e) => {
          e.preventDefault();
          add();
        },
      },
      () => {
        input({
          type: "text",
          ariaLabel: "New task",
          placeholder: "What needs doing?",
          value: $(() => state.draft),
          oninput: (e) => (state.draft = e.currentTarget.value),
        });
        button({ type: "submit", textContent: "Add", disabled: $(() => !state.draft.trim()) });
      },
    );

    p($(() => `${state.tasks.length} ${state.tasks.length === 1 ? "task" : "tasks"}`));
  });
}
