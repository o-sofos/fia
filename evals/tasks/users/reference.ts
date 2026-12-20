import { $, Each, Match, Mut, button, div, input, label, li, p, resource, ul } from "@fia/core";

export function App(props: { search: (query: string, signal: AbortSignal) => Promise<string[]> }): HTMLElement {
  const query = $(Mut(""));
  const results = resource(query, (q, signal) => props.search(q, signal));

  return div(() => {
    label({ htmlFor: "user-search", textContent: "Search" });
    input({ id: "user-search", type: "text", oninput: (e) => (query.value = e.currentTarget.value) });

    Match(results, "status", {
      loading: () => p("Loading…"),
      ready: (r) => {
        const names = $(() => r.value.data);
        Match(() => (names.value.length === 0 ? "empty" : "list"), {
          empty: () => p("No results"),
          list: () => ul(() => Each(names, (name) => li(name))),
        });
      },
      error: () => {
        p("Something went wrong");
        button("Retry", () => results.refetch());
      },
    });
  });
}
