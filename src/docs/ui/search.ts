import { $, Each, Mut, Show, a, dialog, div, input, kbd, p, query, span } from "fia";
import { search } from "../lib/search";
import { Icon } from "./icons";
import { apiState, loadApi, searchIndex } from "./site";

let dialogEl: HTMLDialogElement | undefined;

export function openSearch() {
  if (!dialogEl || dialogEl.open) return;
  // Search covers the API reference too: fetch it now, results update when it lands
  void loadApi();
  dialogEl.showModal();
  const field = query("input", dialogEl);
  if (field.ok) field.value.select();
}

/** Ctrl/⌘+K opens search from anywhere */
export function startSearchShortcuts() {
  document.addEventListener("keydown", (e) => {
    if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      openSearch();
    }
  });
}

export function SearchDialog() {
  const query = $(Mut(""));
  const active = $(Mut(0));
  const results = $(() => {
    // The index grows when the API reference arrives
    void apiState.value;
    return search(searchIndex, query.value);
  });

  const go = (href: string) => {
    dialogEl?.close();
    location.hash = href;
  };

  const el = dialog({ class: "search", ariaLabel: "Search the docs" }, () => {
    div({ class: "search-box" }, () => {
      Icon("search");
      input({
        type: "text",
        // Focus stays here; the arrow keys move through the results
        role: "combobox",
        ariaExpanded: $(() => (results.value.length > 0 ? "true" : "false")),
        ariaControls: "search-results",
        ariaActiveDescendant: $(() => (results.value.length > 0 ? `search-hit-${active.value}` : undefined)),
        ariaAutoComplete: "list",
        placeholder: "Search the docs",
        ariaLabel: "Search the docs",
        autocomplete: "off",
        spellcheck: false,
        value: query,
        oninput: (e) => {
          query.value = e.currentTarget.value;
          active.value = 0;
        },
        onkeydown: (e) => {
          const count = results.value.length;
          if (e.key === "ArrowDown" && count) {
            e.preventDefault();
            active.value = (active.value + 1) % count;
          } else if (e.key === "ArrowUp" && count) {
            e.preventDefault();
            active.value = (active.value - 1 + count) % count;
          } else if (e.key === "Enter") {
            const hit = results.value[active.value];
            if (!hit) return;
            e.preventDefault();
            go(hit.doc.href);
          }
        },
      });
      kbd("Esc");
    });

    div({ class: "search-results", id: "search-results", role: "listbox", ariaLabel: "Search results" }, () => {
      // Every query yields new hit objects, so each render's index is current
      Each(results, (hit, i) => {
        a(
          {
            role: "option",
            id: `search-hit-${i}`,
            tabIndex: -1,
            ariaSelected: $(() => (active.value === i ? "true" : "false")),
            href: hit.doc.href,
            class: $(() => (active.value === i ? "hit active" : "hit")),
            onclick: () => dialogEl?.close(),
            onmouseenter: () => (active.value = i),
          },
          () => {
            span({ class: "hit-page", textContent: hit.doc.kind === "api" ? "API" : hit.doc.pageTitle });
            span({ class: "hit-title", textContent: hit.doc.heading });
            if (hit.snippet) {
              const [before, match, after] = hit.snippet;
              span({ class: "hit-snippet" }, (s) => {
                const m = document.createElement("mark");
                m.textContent = match;
                s.append(before, m, after);
              });
            }
          },
        );
      });
    });

    Show(() => query.value.trim() !== "" && results.value.length === 0, () => {
      p({ class: "search-empty", textContent: $(() => `No results for “${query.value.trim()}”.`) });
    });
    Show(() => query.value.trim() === "", () => {
      p({ class: "search-empty", textContent: "Search guides, the tutorial and the API reference." });
    });

    div({ class: "search-foot" }, () => {
      span(() => {
        kbd("↑");
        kbd("↓");
        span(" to move");
      });
      span(() => {
        kbd("↵");
        span(" to open");
      });
    });
  });

  // Close when the backdrop (the dialog element itself) is clicked
  el.addEventListener("click", (e) => {
    if (e.target === el) el.close();
  });
  dialogEl = el;
  return el;
}
