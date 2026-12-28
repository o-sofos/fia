import { $, Each, Show, button, closest, div, h1, li, p, span, ul } from "@fia/core";

export interface Message {
  readonly id: string;
  readonly from: string;
  readonly subject: string;
  readonly body: string;
}

export function App(messages: readonly Message[]): HTMLElement {
  const state = $({ messages: [...messages], open: "" }, "messages", "open");
  const empty = $(() => state.messages.length === 0);
  const body = $(() => {
    const { open } = state;
    return state.messages.find((m) => m.id === open)?.body ?? "Select a message.";
  });

  // One handler for every row: the button that was pressed, or else the row around it, says what to do
  const onclick = (e: { readonly target: EventTarget | null }): void => {
    if (!(e.target instanceof Element)) return;
    const row = closest("li", e.target);
    const id = row.ok ? row.value.dataset["id"] : undefined;
    if (id === undefined) return;
    if (!closest(".archive", e.target).ok) state.open = id;
    else state.messages = state.messages.filter((m) => m.id !== id);
  };

  return div(() => {
    h1("Inbox");
    Show(() => !empty.value, () => {
      ul({ onclick }, () => {
        Each(() => state.messages, (message) => {
          li({ "data-id": message.id, class: $(() => (state.open === message.id ? "open" : "")) }, () => {
            span(message.from);
            // The way in for a keyboard: pressing it clicks the row
            button(message.subject);
            button("Archive", { class: "archive", ariaLabel: `Archive ${message.subject}` });
          });
        });
      });
    });
    Show(empty, () => { p("Nothing here."); });
    p({ ariaLive: "polite" }, () => { span(body); });
  });
}
