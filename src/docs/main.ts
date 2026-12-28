/**
 * The Fia docs site, written in Fia. Built by scripts/build-docs.ts into
 * docs/ (GitHub Pages). Content lives in content/*.md; see content/pages.ts.
 */

import { Show, div, mount } from "fia";
import { Home } from "./ui/home";
import { DocsShell, SiteFooter, Topbar, startPageEffects } from "./ui/layout";
import { route, startRouter } from "./ui/router";
import { SearchDialog, startSearchShortcuts } from "./ui/search";
import { startTheme } from "./ui/theme";

startRouter();

const App = () => {
  startTheme();
  startPageEffects();
  return div({ class: "app" }, () => {
    Topbar();
    Show(() => route.value.slug === "", {
      then: () => Home(),
      else: () => {
        DocsShell();
        SiteFooter();
      },
    });
    SearchDialog();
  });
};

const mounted = mount(App, "#app");
if (!mounted.ok) console.error(mounted.error.message);
startSearchShortcuts();
