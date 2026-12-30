/**
 * run.html: the page inside the frame an edited example runs in
 * (ui/run-frame.ts). scripts/build-docs.ts renders it, as it does ../page.ts.
 */

import { base, body, div, h1, head, html, link, main, meta, script, title } from "fia";

/** The theme is in the address, so the frame has its colors before the first message */
const THEME = `document.documentElement.dataset.theme = location.hash === "#dark" ? "dark" : "light";`;

export function RunPage() {
  return html({ lang: "en" }, () => {
    head(() => {
      meta({ charset: "utf-8" });
      meta({ name: "viewport", content: "width=device-width, initial-scale=1" });
      title("Example · Fia");
      meta({ name: "robots", content: "noindex" });
      meta({ name: "color-scheme", content: "light dark" });
      // Links open next to the page, which holds the edited code
      base({ href: "./", target: "_blank" });
      link({ rel: "stylesheet", href: "styles.css" });
      script(THEME);
    });
    body(() => {
      main({ class: "run" }, () => {
        h1("Example", { class: "unseen" });
        div({ id: "app" });
      });
      // Another origin's script, to a sandboxed frame: without crossOrigin, its errors are all "Script error."
      script({ src: "run.js", crossOrigin: "anonymous" });
    });
  });
}
