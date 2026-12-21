import { $, $e, Each, Match, Mut, Show, batch, button, div, form, h1, input, li, onCleanup, p, section, span, tryCatch, ul, unwrapOr } from "fia";
import type { Signal, WritableSignal } from "fia";

interface Task {
  id: number;
  title: string;
  done: boolean;
}
type Filter = "all" | "active" | "done";

const STORAGE_KEY = "fia-tutorial-tasks";

function load(): Task[] {
  return unwrapOr(
    tryCatch(() => {
      const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
      return Array.isArray(saved) ? (saved as Task[]) : [];
    }),
    [],
  );
}

function Card(title: string, children: () => void) {
  return section({ class: "card" }, () => {
    h1(title);
    children();
  });
}

function TaskInput(props: { onAdd: (title: string) => void }) {
  const draft = $(Mut(""));
  return form(
    {
      onsubmit: (e) => {
        e.preventDefault();
        const title = draft.value.trim();
        if (title) props.onAdd(title);
        draft.value = "";
      },
    },
    () => {
      input({
        type: "text",
        ariaLabel: "New task",
        placeholder: "What needs doing?",
        value: draft,
        oninput: (e) => (draft.value = e.currentTarget.value),
      });
      button({ type: "submit", textContent: "Add" });
    },
  );
}

function FilterBar(props: { filter: WritableSignal<Filter> }) {
  return div({ class: "filters" }, () => {
    for (const f of ["all", "active", "done"] as const) {
      button({
        textContent: f,
        class: $(() => (props.filter.value === f ? "active" : "")),
        onclick: () => (props.filter.value = f),
      });
    }
  });
}

function TaskItem(props: { task: Task; onToggle: () => void; onRemove: () => void }) {
  const { task } = props;
  return li({ class: task.done ? "done" : "" }, () => {
    input({ type: "checkbox", ariaLabel: `Done: ${task.title}`, checked: task.done, onchange: props.onToggle });
    span(task.title);
    button({ textContent: "×", ariaLabel: `Delete ${task.title}`, onclick: props.onRemove });
  });
}

function EmptyState(props: { filter: Signal<Filter> }) {
  return p(
    Match(props.filter, {
      all: () => "No tasks yet.",
      active: () => "Nothing left to do.",
      done: () => "Nothing finished yet.",
    }),
  );
}

export default function App() {
  const initial = load();
  const state = $(
    { nextId: Math.max(0, ...initial.map((t) => t.id)) + 1, tasks: initial },
    "nextId",
    "tasks",
  );
  const filter = $(Mut<Filter>("all"));
  const saved = $(Mut(false));

  const visible = $(() => {
    const f = filter.value;
    return state.tasks.filter((t) => f === "all" || t.done === (f === "done"));
  });
  const remaining = $(() => state.tasks.filter((t) => !t.done).length);

  // Save whenever the tasks change, and flash "Saved" for a moment
  $e(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.tasks));
    saved.value = true;
    const timer = setTimeout(() => (saved.value = false), 1200);
    onCleanup(() => clearTimeout(timer));
  });

  const add = (title: string) =>
    batch(() => {
      state.tasks = [...state.tasks, { id: state.nextId, title, done: false }];
      state.nextId++;
    });
  const toggle = (id: number) =>
    (state.tasks = state.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  const remove = (id: number) => (state.tasks = state.tasks.filter((t) => t.id !== id));
  const clearDone = () => (state.tasks = state.tasks.filter((t) => !t.done));

  return Card("My tasks", () => {
    TaskInput({ onAdd: add });
    FilterBar({ filter });
    ul(() => {
      Each(visible, (task) => {
        TaskItem({ task, onToggle: () => toggle(task.id), onRemove: () => remove(task.id) });
      });
    });
    Show(() => visible.value.length === 0, () => {
      EmptyState({ filter });
    });
    div({ class: "row hint" }, () => {
      span($(() => `${remaining.value} left`));
      span({ textContent: "Saved", style: { visibility: $(() => (saved.value ? "visible" : "hidden")) } });
      button({ textContent: "Clear done", onclick: clearDone });
    });
  });
}
