import { div, p, span } from "fia";
import { demos } from "../demos";
import { CodeBlock } from "./code";
import { SITE } from "./site";

/** A live demo from src/docs/demos, with its source underneath */
export function Demo(name: string) {
  const component = demos[name];
  const source = SITE.demos[name];
  return div({ class: "demo" }, () => {
    div({ class: "demo-head" }, () => {
      span({ class: "demo-dot" });
      span("Live result");
    });
    div({ class: "demo-preview" }, (el) => {
      if (component) {
        component();
        for (const h of el.querySelectorAll("h1")) {
          h.setAttribute("role", "heading");
          h.setAttribute("aria-level", "2");
        }
      } else {
        p(`Unknown demo "${name}".`);
      }
    });
    if (source) CodeBlock(source, "ts", `demos/${name}.ts`);
  });
}
