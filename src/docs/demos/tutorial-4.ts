import { $, Each, Match, Mut, Show, batch, button, div, form, h1, input, li, p, span, ul } from "fia";

interface Task {
  id: number;
  title: string;
  done: boolean;
}
type Filter = "all" | "active" | "done";

export default function App() {
  const state = $(
    {
      draft: "",
      nextId: 3,
      tasks: [
        { id: 1, title: "Read the tutorial", done: true },
        { id: 2, title: "Build something small", done: false },
      ] as Task[],
    },
    "draft",
    "nextId",
    "tasks",
  );
  const filter = $(Mut<Filter>("all"));

  const visible = $(() => {
    const f = filter.value;
    return state.tasks.filter((t) => f === "all" || t.done === (f === "done"));
  });

  const add = () => {
    const title = state.draft.trim();
    if (!title) return;
    batch(() => {
      state.tasks = [...state.tasks, { id: state.nextId, title, done: false }];
      state.nextId++;
      state.draft = "";
    });
  };
  const toggle = (id: number) => {
    state.tasks = state.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
  };
  const remove = (id: number) => {
    state.tasks = state.tasks.filter((t) => t.id !== id);
  };

  return div({ class: "tasks" }, () => {
    h1("My tasks");

    form({ onsubmit: (e) => (e.preventDefault(), add()) }, () => {
      input({
        type: "text",
        ariaLabel: "New task",
        placeholder: "What needs doing?",
        value: $(() => state.draft),
        oninput: (e) => (state.draft = e.currentTarget.value),
      });
      button({ type: "submit", textContent: "Add" });
    });

    div({ class: "filters" }, () => {
      for (const f of ["all", "active", "done"] as const) {
        button({
          textContent: f,
          class: $(() => (filter.value === f ? "active" : "")),
          onclick: () => (filter.value = f),
        });
      }
    });

    ul(() => {
      Each(visible, (task) => {
        li({ class: task.done ? "done" : "" }, () => {
          input({ type: "checkbox", ariaLabel: `Done: ${task.title}`, checked: task.done, onchange: () => toggle(task.id) });
          span(task.title);
          button({ textContent: "×", ariaLabel: `Delete ${task.title}`, onclick: () => remove(task.id) });
        });
      });
    });

    Show(() => visible.value.length === 0, () => {
      p(
        Match(filter, {
          all: () => "No tasks yet.",
          active: () => "Nothing left to do.",
          done: () => "Nothing finished yet.",
        }),
      );
    });
  });
}
