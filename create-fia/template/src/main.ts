import { body, head, html, main, meta, title } from "@fia/core";
import { App } from "./App";
import "./style.css";

// Dev-only warnings for mistakes the types can't catch, including a live
// accessibility audit (WCAG 2.2 AA). import.meta.hot exists only under
// `bun run dev`, so production builds leave this out entirely.
if (import.meta.hot) {
  void import("@fia/core/dev").then(({ enableDiagnostics }) => enableDiagnostics());
}

// The whole page: there is no index.html. `bun run build` runs this once to
// prerender the HTML, then the browser runs it again to bring it to life.
html({ lang: "en" }, () => {
  head(() => {
    title("{{name}}");
    meta({ name: "description", content: "{{name}}, built with Fia" });
  });
  body(() => {
    main(() => {
      App();
    });
  });
});
