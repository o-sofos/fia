import { $, Match, Mut, button, div, p, resource } from "fia";

const PEOPLE = ["Ada Lovelace", "Grace Hopper", "Alan Turing"];

/** Stands in for a request, so the example works offline */
async function loadUser(id: number): Promise<string> {
  await new Promise((done) => setTimeout(done, 600));
  return PEOPLE[id % PEOPLE.length] ?? "";
}

/** Landing page example: resource (ui/examples.ts shows what the div() holds) */
export default function Loading() {
  return div({ class: "live" }, () => {
    const id = $(Mut(0));
    const user = resource(id, loadUser);

    div({ role: "status" }, () => {
      Match(user, "status", {
        loading: () => p("Loading…"),
        ready: (u) => p($(() => u.value.data)),
        error: () => p("That didn't work."),
      });
    });

    button("Next person", () => id.value++);
  });
}
