import { $, Match, Mut, button, div, fetchJson, p, resource, type FetchError } from "fia";

interface Person {
  readonly name: string;
}

const isPerson = (value: unknown): value is Person =>
  typeof value === "object" && value !== null && "name" in value && typeof value.name === "string";

/**
 * Landing page example: resource and fetchJson (ui/examples.ts shows what the
 * div() holds). It loads src/docs/assets/people, where nobody is number 4.
 */
export default function Loading() {
  return div({ class: "live" }, () => {
    const explain = (error: FetchError) =>
      error.kind === "status" && error.status === 404
        ? "Nobody has this number."
        : "That didn't work.";

    const id = $(Mut(1));
    const url = $(() => `assets/people/${id.value}.json`);
    const person = resource(url, (url, signal) =>
      fetchJson(url, isPerson, { signal }),
    );

    div({ role: "status" }, () => {
      Match(person, "status", {
        loading: () => p("Loading…"),
        ready: (it) => p($(() => it.value.data.name)),
        error: (it) => p($(() => explain(it.value.error))),
      });
    });

    button("Next person", () => (id.value = (id.value % 4) + 1));
  });
}
