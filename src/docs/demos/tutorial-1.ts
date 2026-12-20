import { div, h1, li, p, ul } from "fia";

export default function App() {
  return div({ class: "tasks" }, () => {
    h1("My tasks");
    p("Nothing is reactive yet: these are plain elements.");

    ul(() => {
      for (const title of ["Read the tutorial", "Build something small"]) {
        li(title);
      }
    });
  });
}
