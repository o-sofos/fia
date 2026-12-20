import { $, Each, Show, button, div, form, h1, input, label, li, p, span, ul } from "@fia/core";

interface Todo {
  id: number;
  text: string;
  done: boolean;
}

/** A todo list: a store for the state, Each for the list, Show for the empty state. */
export function App(): HTMLElement {
  // Immutable by default: list the keys that change
  const state = $({ todos: [] as Todo[], draft: "" }, "todos", "draft");
  const remaining = $(() => state.todos.filter((t) => !t.done).length);
  let nextId = 1;

  const add = (): void => {
    const text = state.draft.trim();
    if (!text) return;
    state.todos = [...state.todos, { id: nextId++, text, done: false }];
    state.draft = "";
  };

  const toggle = (id: number): void => {
    state.todos = state.todos.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
  };

  const remove = (id: number): void => {
    state.todos = state.todos.filter((t) => t.id !== id);
  };

  return div(() => {
    h1("Todos");

    form(
      {
        onsubmit: (e) => {
          e.preventDefault();
          add();
        },
      },
      () => {
        label({ htmlFor: "new-todo", textContent: "New todo" });
        input({
          id: "new-todo",
          type: "text",
          placeholder: "What needs doing?",
          value: $(() => state.draft),
          oninput: (e) => (state.draft = e.currentTarget.value),
        });
        button({ type: "submit", textContent: "Add" });
      },
    );

    Show(() => state.todos.length > 0, {
      then: () => {
        ul(() => {
          Each(
            () => state.todos,
            (todo) =>
              li({ class: { done: todo.done } }, () => {
                label(() => {
                  input({ type: "checkbox", checked: todo.done, onchange: () => toggle(todo.id) });
                  span(` ${todo.text} `);
                });
                // Every row has a Remove button: name each one after its todo
                button("Remove", { ariaLabel: `Remove ${todo.text}` }, () => remove(todo.id));
              }),
            (todo) => todo.id,
          );
        });
        // role="status" announces the count to screen readers when it changes
        p($(() => `${remaining.value} left`), { role: "status" });
      },
      else: () => p("Nothing to do."),
    });
  });
}
