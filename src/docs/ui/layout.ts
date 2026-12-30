import { $, $e, Each, Match, Mut, a, article, aside, button, div, footer, header, img, kbd, li, main, nav, onCleanup, p, query, span, ul } from "fia";
import type { WritableSignal } from "fia";
import { SECTIONS } from "../content/pages";
import type { Page } from "../lib/site-model";
import { Icon } from "./icons";
import { MarkdownView } from "./markdown-view";
import { route, scrollToAnchor } from "./router";
import { openSearch } from "./search";
import { API_SLUG, COMPONENTS, REPO, VERSION, apiState, loadApi, pageBySlug } from "./site";
import { theme, toggleTheme } from "./theme";

/** Whether the mobile navigation drawer is open */
export const navOpen = $(Mut(false));

export function Topbar() {
  return header({ class: "topbar" }, () => {
    div({ class: "topbar-inner" }, () => {
      button(
        {
          class: "icon-btn menu-btn",
          ariaLabel: "Toggle navigation",
          ariaExpanded: $(() => (navOpen.value ? "true" : "false")),
          onclick: () => (navOpen.value = !navOpen.value),
        },
        () => {
          Icon("menu");
        },
      );

      a({ class: "brand", href: "#/" }, () => {
        img({ src: "assets/logo.svg", alt: "", width: 26, height: 26 });
        span({ class: "brand-name", textContent: "fia" });
        span({ class: "version", textContent: `v${VERSION}` });
      });

      nav({ class: "topnav", ariaLabel: "Main" }, () => {
        const link = (label: string, href: string, match: (slug: string) => boolean) =>
          a({
            href,
            textContent: label,
            class: $(() => (match(route.value.slug) ? "active" : "")),
          });
        link("Docs", "#/introduction", (s) => s !== "" && !s.startsWith("tutorial") && s !== "api");
        link("Tutorial", "#/tutorial/1-first-app", (s) => s.startsWith("tutorial"));
        link("API", "#/api", (s) => s === "api");
        a({ href: COMPONENTS, textContent: "Components" });
      });

      div({ class: "topbar-actions" }, () => {
        // Named by what it shows ("Search Ctrl K"): an aria-label must contain the visible text (WCAG 2.5.3)
        button({ class: "search-trigger", ariaKeyShortcuts: "Control+K Meta+K", onclick: openSearch }, () => {
          Icon("search", 16);
          span({ class: "search-trigger-label", textContent: "Search" });
          kbd({ class: "search-trigger-kbd", textContent: navigator.platform.startsWith("Mac") ? "⌘K" : "Ctrl K" });
        });
        a({ class: "icon-btn", href: REPO, target: "_blank", rel: "noopener noreferrer", ariaLabel: "Fia on GitHub" }, () => {
          Icon("github");
        });
        button(
          {
            class: "icon-btn",
            ariaLabel: $(() => (theme.value === "dark" ? "Switch to light theme" : "Switch to dark theme")),
            onclick: toggleTheme,
          },
          (el) => {
            // Swap the icon when the theme changes
            $e(() => {
              el.replaceChildren(Icon(theme.value === "dark" ? "sun" : "moon"));
            });
          },
        );
      });
    });
  });
}

export function Sidebar() {
  return nav({ class: "sidebar", ariaLabel: "Documentation" }, () => {
    for (const section of SECTIONS) {
      div({ class: "sidebar-section" }, () => {
        p({ class: "sidebar-title", textContent: section.title });
        ul(() => {
          for (const def of section.pages) {
            const page = pageBySlug.get(def.slug);
            if (!page) continue;
            li(() => {
              a({
                href: `#/${page.slug}`,
                textContent: page.title.replace(/^\d+\.\s*/, ""),
                class: $(() => (route.value.slug === page.slug ? "active" : "")),
                ariaCurrent: $(() => (route.value.slug === page.slug ? "page" : undefined)),
                onclick: () => {
                  navOpen.value = false;
                },
              });
            });
          }
        });
      });
    }
  });
}

/** "On this page" outline with scroll-spy */
function Outline(page: Page) {
  const headings = page.headings.filter((h) => h.level <= 3);
  const first = headings[0];
  if (!first || headings.length < 2) return;
  const current = $(Mut(first.id));

  aside({ class: "outline", ariaLabel: "On this page" }, () => {
    p({ class: "outline-title", textContent: "On this page" });
    ul(() => {
      for (const h of headings) {
        li({ class: h.level === 3 ? "sub" : "" }, () => {
          a({
            href: `#/${page.slug}#${h.id}`,
            textContent: h.text,
            class: $(() => (current.value === h.id ? "active" : "")),
          });
        });
      }
    });
  });

  // The last heading above the top quarter of the viewport is "current"
  const onScroll = () => {
    let id = first.id;
    for (const h of headings) {
      const el = query(`#${CSS.escape(h.id)}`);
      if (el.ok && el.value.getBoundingClientRect().top < window.innerHeight * 0.25) id = h.id;
    }
    current.value = id;
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onCleanup(() => window.removeEventListener("scroll", onScroll));
}

function Pager(page: Page) {
  if (!page.prev && !page.next) return;
  nav({ class: "pager", ariaLabel: "Previous and next page" }, () => {
    if (page.prev) {
      const prev = page.prev;
      a({ class: "pager-link prev", href: `#/${prev.slug}` }, () => {
        span({ class: "pager-label", textContent: "Previous" });
        span({ class: "pager-title", textContent: prev.title });
      });
    } else {
      span();
    }
    if (page.next) {
      const next = page.next;
      a({ class: "pager-link next", href: `#/${next.slug}` }, () => {
        span({ class: "pager-label", textContent: "Next" });
        span({ class: "pager-title", textContent: next.title });
      });
    }
  });
}

function Article(slug: string) {
  const page = pageBySlug.get(slug);
  main({ class: "docs-main" }, () => {
    if (!page) {
      article({ class: "prose" }, () => {
        p({ class: "eyebrow", textContent: "404" });
        MarkdownView(
          [
            { type: "heading", level: 1, text: "Page not found", id: "not-found" },
            { type: "paragraph", text: "That page doesn't exist (any more). Try [the introduction](#/introduction) or search with Ctrl K." },
          ],
          "",
        );
      });
      return;
    }
    if (page.slug !== API_SLUG) {
      PageBody(page);
      return;
    }
    // The API reference arrives separately (api.md): most visits never open it
    void loadApi();
    Match(() => apiState.value, {
      ready: () => PageBody(page),
      failed: () => ApiPending(page, "failed"),
      _: () => ApiPending(page, "loading"),
    });
  });
}

function PageBody(page: Page) {
  article({ class: "prose" }, () => {
    p({ class: "eyebrow", textContent: page.section });
    MarkdownView(page.blocks, page.slug);
    Pager(page);
    footer({ class: "page-meta" }, () => {
      const href = page.file ? `${REPO}/edit/main/${page.file}` : `${REPO}/tree/main/src/core`;
      a({ href, target: "_blank", rel: "noopener noreferrer" }, () => {
        Icon("edit", 14);
        span(page.file ? "Edit this page on GitHub" : "Generated from the JSDoc in src/core");
      });
    });
  });
  Outline(page);
}

/** The API page while api.md is on its way, or after it failed to load */
function ApiPending(page: Page, state: "loading" | "failed") {
  article({ class: "prose" }, () => {
    p({ class: "eyebrow", textContent: page.section });
    MarkdownView([{ type: "heading", level: 1, text: page.title, id: "api-reference" }], page.slug);
    if (state === "loading") {
      p({ role: "status", textContent: "Loading the API reference…" });
      return;
    }
    p({ role: "alert" }, () => {
      span("The API reference didn't load. Check your connection and ");
      button({ class: "link-button", textContent: "try again", onclick: (): void => void loadApi() });
      span(", or read ");
      a({ href: "api.md", textContent: "the reference as Markdown" });
      span(".");
    });
  });
}

/** Sidebar, the current page and its outline */
export function DocsShell() {
  return div({ class: "docs" }, () => {
    div({
      class: "scrim",
      onclick: () => {
        navOpen.value = false;
      },
    });
    Sidebar();
    // Keyed by slug: navigating renders the new page and disposes the old one
    Each(() => [route.value.slug], (slug) => Article(slug));
  });
}

export function SiteFooter() {
  return footer({ class: "site-footer" }, () => {
    div({ class: "site-footer-inner" }, () => {
      span(`Fia v${VERSION} · MIT licensed · This site is built with Fia.`);
      div({ class: "site-footer-links" }, () => {
        // Here too: the top menu is hidden on narrow screens
        a({ href: COMPONENTS, textContent: "Components" });
        a({ href: REPO, target: "_blank", rel: "noopener noreferrer", textContent: "GitHub" });
        a({ href: "https://jsr.io/@fia/core", target: "_blank", rel: "noopener noreferrer", textContent: "JSR" });
        a({ href: "llms.txt", textContent: "llms.txt" });
      });
    });
  });
}

/** Scroll to the route's anchor (or the top) and keep the title and drawer in sync */
export function startPageEffects(navSignal: WritableSignal<boolean> = navOpen) {
  $e(() => {
    const { slug, anchor } = route.value;
    navSignal.value = false;
    const page = pageBySlug.get(slug);
    document.title = slug === "" ? "Fia · Reactive UI in plain TypeScript" : `${page?.title ?? "Not found"} · Fia`;
    requestAnimationFrame(() => scrollToAnchor(anchor));
  });
  // A link into the API reference (#/api#mount) reaches its section once the reference has loaded
  $e(() => {
    if (apiState.value !== "ready") return;
    const { slug, anchor } = route.peek();
    if (slug !== API_SLUG || !anchor) return;
    requestAnimationFrame(() => {
      const target = query(`#${CSS.escape(anchor)}`);
      if (target.ok) target.value.scrollIntoView();
    });
  });
  $e(() => {
    document.body.classList.toggle("nav-open", navSignal.value);
  });
}
