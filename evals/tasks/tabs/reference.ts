import { $, Mut, button, div, h1, p, query } from "@fia/core";

const TABS = [
  { id: "overview", name: "Overview", text: "A lamp for late nights." },
  { id: "specs", name: "Specs", text: "9 W, 2700 K, 1.2 kg." },
  { id: "reviews", name: "Reviews", text: "Bright enough, and it stays put." },
] as const;

export function App(): HTMLElement {
  const selected = $(Mut(0));

  const onkeydown = (e: KeyboardEvent): void => {
    const last = TABS.length - 1;
    const now = selected.peek();
    const next = e.key === "ArrowRight" ? (now === last ? 0 : now + 1)
      : e.key === "ArrowLeft" ? (now === 0 ? last : now - 1)
      : e.key === "Home" ? 0
      : e.key === "End" ? last
      : undefined;
    if (next === undefined) return;
    e.preventDefault();
    selected.value = next;
    const tab = query(`button#tab-${TABS[next]!.id}`);
    if (tab.ok) tab.value.focus();
  };

  return div(() => {
    h1("Desk lamp");
    div({ role: "tablist", ariaLabel: "About the lamp", onkeydown }, () => {
      TABS.forEach((tab, i) => {
        button(tab.name, {
          id: `tab-${tab.id}`,
          role: "tab",
          ariaSelected: $(() => (selected.value === i ? "true" : "false")),
          ariaControls: `panel-${tab.id}`,
          tabIndex: $(() => (selected.value === i ? 0 : -1)),
        }, () => { selected.value = i; });
      });
    });
    TABS.forEach((tab, i) => {
      div({ id: `panel-${tab.id}`, role: "tabpanel", ariaLabelledBy: `tab-${tab.id}`, tabIndex: 0, hidden: $(() => selected.value !== i) }, () => {
        p(tab.text);
      });
    });
  });
}
