import { $, Each, button, div, form, h1, input, label, li, p, span, ul } from "@fia/core";

interface Todo {
  id: number;
  text: string;
  done: boolean;
}

type Filter = "All" | "Active" | "Done";

export function App(): HTMLElement {
  const state = $({ todos: [] as Todo[], draft: "", filter: "All" as Filter }, "todos", "draft", "filter");
  const left = $(() => state.todos.filter((t) => !t.done).length);
  const visible = $(() => {
    const filter = state.filter;
    return state.todos.filter((t) => filter === "All" || (filter === "Done") === t.done);
  });
  let nextId = 1;

  const setDone = (id: number, done: boolean): void => {
    state.todos = state.todos.map((t) => (t.id === id ? { ...t, done } : t));
  };

  return div(() => {
    h1("Todos");
    form(
      {
        onsubmit: (e) => {
          e.preventDefault();
          const text = state.draft.trim();
          if (!text) return;
          state.todos = [...state.todos, { id: nextId++, text, done: false }];
          state.draft = "";
        },
      },
      () => {
        label({ htmlFor: "new-todo", textContent: "New todo" });
        input({
          id: "new-todo",
          type: "text",
          value: $(() => state.draft),
          oninput: (e) => (state.draft = e.currentTarget.value),
        });
        button({ type: "submit", textContent: "Add" });
      },
    );

    div(() => {
      for (const f of ["All", "Active", "Done"] as const) {
        button(f, { ariaPressed: $(() => (state.filter === f ? "true" : "false")) }, () => (state.filter = f));
      }
    });

    ul(() => {
      Each(
        visible,
        (todo) =>
          li(() => {
            label(() => {
              input({ type: "checkbox", checked: todo.done, onchange: (e) => setDone(todo.id, e.currentTarget.checked) });
              span(` ${todo.text} `);
            });
            button("Delete", () => (state.todos = state.todos.filter((t) => t.id !== todo.id)));
          }),
        (todo) => todo.id,
      );
    });

    p($(() => `${left.value} ${left.value === 1 ? "item" : "items"} left`));
    button("Clear done", { disabled: $(() => state.todos.every((t) => !t.done)) }, () => {
      state.todos = state.todos.filter((t) => !t.done);
    });
  });
}
