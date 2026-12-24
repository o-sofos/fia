/**
 * The page the docs site runs in, written in Fia. scripts/build-docs.ts
 * renders it once into docs/index.html, so the title, the styles and the
 * theme are there before main.js loads and mounts the site into `#app`.
 */

import { a, body, div, h1, head, html, link, main, meta, noscript, p, script, title } from "fia";

const DESCRIPTION =
  "Fia is a zero-dependency, type-safe reactive UI library: fine-grained signals and typed element functions. No JSX, no virtual DOM, no compiler.";

/** Set the theme before first paint to avoid a flash; ui/theme.ts takes over once the site runs. */
const THEME = `try {
  var t = localStorage.getItem("fia-theme");
  if (t !== "light" && t !== "dark") t = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  document.documentElement.dataset.theme = t;
} catch (e) {}`;

/** The script of the preview server (bun run dev:docs): reload when it has rebuilt. */
const RELOAD = `new WebSocket("ws://" + location.host + "/_reload").onmessage = () => location.reload();`;

/** The page; `preview` adds the reload script. */
export function Page(preview: boolean) {
  return html({ lang: "en" }, () => {
    head(() => {
      meta({ charset: "utf-8" });
      meta({ name: "viewport", content: "width=device-width, initial-scale=1" });
      title("Fia · Reactive UI in plain TypeScript");
      meta({ name: "description", content: DESCRIPTION });
      meta({ name: "color-scheme", content: "light dark" });
      link({ rel: "icon", type: "image/svg+xml", href: "assets/logo.svg" });
      link({ rel: "stylesheet", href: "styles.css" });
      script(THEME);
      script({ type: "module", src: "main.js" });
      if (preview) script(RELOAD);
    });
    body(() => {
      div({ id: "app" });
      noscript(() => {
        main({ style: { padding: "2rem" } }, () => {
          h1("The Fia docs need JavaScript");
          p(() => {
            a("https://github.com/o-sofos/fia/tree/main/src/docs/content", "Read the same pages as Markdown on GitHub", { style: { textDecoration: "underline" } });
          });
        });
      });
    });
  });
}
