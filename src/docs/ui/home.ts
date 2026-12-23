import { $, Mut, a, button, code, div, h1, h2, h3, main, p, section, span } from "fia";
import counter from "../demos/counter";
import { CodeBlock, CopyButton } from "./code";
import { Icon } from "./icons";
import { SiteFooter } from "./layout";
import { SITE, VERSION } from "./site";

const kb = (name: string) => {
  const entry = SITE.sizes.find((s) => s.name === name);
  return entry ? `${(entry.gzip / 1024).toFixed(1)} KB` : "";
};

const INSTALL = [
  { label: "Deno", command: "deno add jsr:@fia/core" },
  { label: "Bun", command: "bunx jsr add @fia/core" },
  { label: "npm", command: "npx jsr add @fia/core" },
  { label: "pnpm", command: "pnpm dlx jsr add @fia/core" },
] as const;

function Install() {
  // The selected entry, not its index: nothing to look up, so nothing to miss
  const current = $(Mut<(typeof INSTALL)[number]["command"]>(INSTALL[0].command));
  return div({ class: "install" }, () => {
    div({ class: "install-tabs", role: "tablist", ariaLabel: "Package manager" }, () => {
      INSTALL.forEach((pm) => {
        button({
          type: "button",
          role: "tab",
          textContent: pm.label,
          ariaSelected: $(() => (current.value === pm.command ? "true" : "false")),
          class: $(() => (current.value === pm.command ? "active" : "")),
          onclick: () => {
            current.value = pm.command;
          },
        });
      });
    });
    div({ class: "install-line" }, () => {
      span({ class: "prompt", textContent: "$" });
      code(current);
      CopyButton(() => current.value);
    });
  });
}

const FEATURES = [
  {
    title: "Fine-grained signals",
    body: "`$()` creates signals, computed values and stores. When state changes, only the text node or attribute that reads it updates.",
  },
  {
    title: "Immutable by default",
    body: "State is read-only until you opt in with `Mut` or by naming mutable keys. Enforced by the types and at runtime.",
  },
  {
    title: "Error-first by default",
    body: "Expected failures return `Result<T, E>` (`ok`, `err`, `tryCatch`, `tryAsync`, `query`). Discarded results (`W109`), `throw` (`W110`) and `try`/`catch` (`W111`) fail the check.",
  },
  {
    title: "A typed DOM",
    body: "Elements, attributes, ARIA, CSS values, `<head>` metadata (`meta`, `link`, `script`, `style`), headings, and events are all strictly typed. In a handler, `e.currentTarget` is the element you're on.",
  },
  {
    title: "Exhaustive matching",
    body: "`Match` renders by union member, `Result` status, string, number or range. Forgetting a case is a compile error.",
  },
  {
    title: "Compile-time & editor checks",
    body: "`fia/check` uses TypeScript 7 in CI and VS Code with zero runtime overhead to catch reactive mistakes (`W101`–`W111`), invalid `<head>`/DOM/SVG nesting (`W113`–`W114`), heading order (`W210`), nested controls (`W223`), and slow spots (`P301`–`P302`) — even across helper functions.",
  },
  {
    title: "Accessible by default",
    body: "Types reject missing `alt`, empty `h1`–`h6`, and invalid ARIA; `fia/check` catches heading order (`W210`) and nested controls (`W223`); dev builds audit every render against WCAG 2.2 AA (`W201`–`W234`).",
  },
  {
    title: "Small and dependency-free",
    body: `About ${kb("full")} gzipped for everything, ${kb("signals-only")} for signals alone. Size budgets are checked in CI.`,
  },
  {
    title: "Just functions",
    body: "No JSX, no virtual DOM, no compiler. Components are functions, conditions are `if`, lists are `for` until they need to react.",
  },
];

const LEARN = [
  { title: "Tutorial", body: "Build a small task app in six steps.", href: "#/tutorial/1-first-app" },
  { title: "Guides", body: "Elements, reactivity, stores, control flow and components.", href: "#/guide/elements" },
  { title: "Best practices", body: "Conventions that keep Fia apps fast, typed and leak-free.", href: "#/best-practices" },
  { title: "API reference", body: "Every export, generated from the source.", href: "#/api" },
];

function inline(text: string, el: HTMLElement) {
  // `code` spans in the feature copy
  text.split(/(`[^`]+`)/).forEach((part) => {
    if (part.startsWith("`")) {
      const c = document.createElement("code");
      c.textContent = part.slice(1, -1);
      el.append(c);
    } else el.append(part);
  });
}

export function Home() {
  return main({ class: "home" }, () => {
    section({ class: "hero" }, () => {
      a({ class: "pill", href: "#/introduction" }, () => {
        span({ class: "pill-tag", textContent: `v${VERSION}` });
        span("Under active development: APIs may change");
      });
      h1("Fast as vanilla. Safe for agents.");
      p({
        class: "lead",
        textContent:
          "Zero VDOM, zero JSX, zero runtime validation cost. Immutable state, explicit Result errors, and compile-time DOM, nesting, and reactive checks so every edit — human or AI — stays reliable.",
      });
      div({ class: "hero-actions" }, () => {
        a({ class: "btn primary", href: "#/tutorial/1-first-app" }, () => {
          span("Start the tutorial");
          Icon("arrowRight", 16);
        });
        a({ class: "btn", href: "#/introduction", textContent: "Read the docs" });
      });
      Install();
    });

    section({ class: "showcase" }, () => {
      div({ class: "showcase-code" }, () => {
        CodeBlock(SITE.demos["counter"] ?? "", "ts", "counter.ts");
      });
      div({ class: "showcase-result" }, () => {
        p({ class: "showcase-label", textContent: "Result" });
        div({ class: "demo-preview" }, () => {
          counter();
        });
        p({
          class: "showcase-note",
          textContent: "Each click updates one text node. Nothing else re-runs: there is no component render.",
        });
      });
    });

    section({ class: "features" }, () => {
      h2({ class: "section-title", textContent: "Why Fia" });
      div({ class: "feature-grid" }, () => {
        for (const f of FEATURES) {
          div({ class: "feature" }, () => {
            h3(f.title);
            p((el) => inline(f.body, el));
          });
        }
      });
    });

    section({ class: "learn" }, () => {
      h2({ class: "section-title", textContent: "Start learning" });
      div({ class: "learn-grid" }, () => {
        for (const l of LEARN) {
          a({ class: "learn-card", href: l.href }, () => {
            h3(() => {
              span(l.title);
              Icon("arrowRight", 16);
            });
            p(l.body);
          });
        }
      });
    });

    SiteFooter();
  });
}
