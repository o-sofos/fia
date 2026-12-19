import {
  section,
  div,
  h2,
  h3,
  h4,
  p,
  pre,
  ul,
  li,
  span,
  getCurrentContext,
  a,
  img,
  button,
  $,
  Mut,
  table,
  thead,
  tbody,
  tr,
  th,
  td,
} from "fia";
import { SyntaxHighlight } from "./SyntaxHighlight";
import { TabbedExample } from "./TabbedExample";
import { t as i18n } from "../store/i18n";

// Helper to append text nodes
const text = (content: string) => {
  getCurrentContext().appendChild(document.createTextNode(content));
};

// --- Styled Components ---

const CodeBlock = (content: string) =>
  div(
    {
      class: "code-block animate-fade-up",
      style: {
        background: "var(--bg-code)",
        borderRadius: "0.75rem",
        padding: "1.5rem",
        margin: "1.5rem 0",
        border: "1px solid var(--fia-slate)",
        boxShadow: "0 10px 30px rgba(0,0,0,0.3)",
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: "0.9rem",
        lineHeight: "1.6",
        overflow: "hidden",
      },
    },
    () => {
      // Window Controls + Copy Button
      div(
        {
          style: {
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "1rem",
          },
        },
        () => {
          // Controls
          div(
            { style: { display: "flex", gap: "0.5rem", opacity: "0.6" } },
            () => {
              div({
                style: {
                  width: "10px",
                  height: "10px",
                  borderRadius: "50%",
                  background: "#ff5f56",
                },
              });
              div({
                style: {
                  width: "10px",
                  height: "10px",
                  borderRadius: "50%",
                  background: "#ffbd2e",
                },
              });
              div({
                style: {
                  width: "10px",
                  height: "10px",
                  borderRadius: "50%",
                  background: "#27c93f",
                },
              });
            },
          );

          // Copy Button
          const copied = $(Mut(false));
          button({
            textContent: $(() =>
              copied.value ? i18n.value.docs.copied : i18n.value.docs.copyCode,
            ),
            style: {
              background: "transparent",
              border: "1px solid var(--fia-slate)",
              color: $(() =>
                copied.value ? "var(--fia-primary)" : "var(--text-secondary)",
              ),
              borderRadius: "4px",
              padding: "2px 8px",
              fontSize: "0.75rem",
              cursor: "pointer",
              transition: "all 0.2s",
              opacity: "0.8",
            },
            onclick: () => {
              navigator.clipboard.writeText(content);
              copied.value = true;
              setTimeout(() => (copied.value = false), 2000);
            },
          });
        },
      );

      // Code Content
      pre({ style: { margin: "0", overflowX: "auto" } }, () => {
        SyntaxHighlight(content);
      });
    },
  );

// Toast notification for copy feedback
const showToast = (message: string) => {
  const toast = document.createElement("div");
  toast.textContent = message;
  Object.assign(toast.style, {
    position: "fixed",
    bottom: "2rem",
    left: "50%",
    transform: "translateX(-50%) translateY(20px)",
    background: "var(--fia-primary)",
    color: "var(--fia-dark)",
    padding: "0.75rem 1.5rem",
    borderRadius: "8px",
    fontWeight: "600",
    fontSize: "0.875rem",
    zIndex: "9999",
    opacity: "0",
    transition: "opacity 0.3s, transform 0.3s",
    pointerEvents: "none",
    boxShadow: "0 4px 20px rgba(var(--fia-brand-rgb), 0.3)",
  });
  document.body.appendChild(toast);
  requestAnimationFrame(() => {
    toast.style.opacity = "1";
    toast.style.transform = "translateX(-50%) translateY(0)";
  });
  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateX(-50%) translateY(20px)";
    setTimeout(() => toast.remove(), 300);
  }, 2000);
};

// Anchor link icon for headers — updates URL hash and copies link to clipboard
const AnchorLink = (id: string) => {
  a({
    href: `#${id}`,
    ariaLabel: "Link to this section",
    style: {
      opacity: "0",
      marginLeft: "0.5rem",
      color: "var(--text-tertiary)",
      textDecoration: "none",
      fontSize: "0.75em",
      transition: "opacity 0.2s, color 0.2s",
      cursor: "pointer",
      flexShrink: "0",
    },
    className: "anchor-link",
    textContent: "🔗",
    onclick: (e) => {
      e.preventDefault();
      history.replaceState(null, "", `#${id}`);
      const url = window.location.href;
      navigator.clipboard.writeText(url).then(() => {
        showToast("✓ Link copied to clipboard");
      });
      const target = document.getElementById(id);
      if (target) {
        const offset = 100;
        const targetPosition =
          target.getBoundingClientRect().top + window.scrollY - offset;
        window.scrollTo({ top: targetPosition, behavior: "smooth" });
      }
    },
  });
};

const Section = (
  title: string | (() => string),
  id: string,
  children: () => void,
) => {
  section(
    {
      id,
      class: "animate-fade-up heading-group",
      style: { marginBottom: "var(--spacing-xl)", scrollMarginTop: "120px" },
    },
    () => {
      div(
        {
          style: {
            display: "flex",
            alignItems: "center",
            gap: "0.75rem",
            marginBottom: "1.5rem",
          },
        },
        () => {
          // Simple geometric icon
          div({
            style: {
              width: "4px",
              height: "32px",
              background: "var(--fia-primary)",
              borderRadius: "2px",
            },
          });
          h2({
            style: {
              fontSize: "2rem",
              color: "var(--fia-white)",
              letterSpacing: "-0.5px",
            },
            textContent: typeof title === "function" ? $(title) : title,
          });
          AnchorLink(id);
        },
      );
      children();
    },
  );
};

const SubSection = (
  title: string,
  idOrChildren: string | (() => void),
  children?: () => void,
) => {
  const id =
    typeof idOrChildren === "string"
      ? idOrChildren
      : title.toLowerCase().replace(/\s+/g, "-");
  const childrenFn =
    typeof idOrChildren === "function" ? idOrChildren : children!;

  div(
    {
      class: "heading-group",
      style: {
        marginBottom: "3rem",
        paddingBottom: "2rem",
        borderBottom: "1px solid var(--border-subtle)",
      },
    },
    () => {
      div(
        {
          style: {
            display: "flex",
            alignItems: "center",
            marginBottom: "1.5rem",
          },
        },
        () => {
          h3({
            id,
            style: {
              color: "var(--fia-primary)",
              fontSize: "1.5rem",
              scrollMarginTop: "120px",
            },
            textContent: title,
          });
          AnchorLink(id);
        },
      );
      childrenFn();
    },
  );
};

const SubSubSection = (
  title: string,
  idOrChildren: string | (() => void),
  children?: () => void,
) => {
  const id =
    typeof idOrChildren === "string"
      ? idOrChildren
      : title.toLowerCase().replace(/\s+/g, "-");
  const childrenFn =
    typeof idOrChildren === "function" ? idOrChildren : children!;

  div({ class: "heading-group", style: { marginBottom: "1.5rem" } }, () => {
    div(
      {
        style: {
          display: "flex",
          alignItems: "center",
          marginBottom: "0.75rem",
        },
      },
      () => {
        h4({
          id,
          style: {
            fontSize: "1.2rem",
            color: "var(--fia-white)",
            fontWeight: "600",
            scrollMarginTop: "120px",
          },
          textContent: title,
        });
        AnchorLink(id);
      },
    );
    childrenFn();
  });
};

const Paragraph = (content: string) =>
  p(
    {
      style: {
        marginBottom: "1rem",
        lineHeight: "1.8",
        color: "var(--text-secondary)",
        fontSize: "1.05rem",
      },
    },
    () => text(content),
  );

const List = (items: string[]) =>
  ul(
    {
      style: {
        marginLeft: "1.5rem",
        marginBottom: "1.5rem",
        color: "var(--text-secondary)",
        lineHeight: "1.8",
      },
    },
    () => {
      items.forEach((item) => li(item));
    },
  );

const Note = (c: string, type: "info" | "warning" = "info") =>
  div(
    {
      style: {
        background:
          type === "warning"
            ? "rgba(255, 189, 46, 0.1)"
            : "rgba(var(--fia-brand-rgb), 0.05)",
        borderLeft: `4px solid ${type === "warning" ? "#ffbd2e" : "var(--fia-primary)"}`,
        padding: "1rem",
        borderRadius: "0 0.5rem 0.5rem 0",
        marginBottom: "1.5rem",
        color: type === "warning" ? "#ffbd2e" : "var(--fia-primary)",
      },
    },
    () => text(c),
  );

// --- Navigation Data ---

const sections = [
  { id: "intro", title: "Introduction" },
  { id: "why-fia", title: "Why Fia?" },
  { id: "bundle-sizes", title: "Bundle Sizes" },
  { id: "getting-started", title: "Getting Started" },
  { id: "element-api", title: "Element API" },
  { id: "element-factory-types", title: "Element Factory Types" },
  { id: "reactivity", title: "Reactivity" },
  { id: "immutability", title: "Immutability" },
  {
    id: "control-flow",
    title: "Control Flow",
    children: [
      { id: "control-flow-show", title: "Show" },
      { id: "control-flow-each", title: "Each" },
      {
        id: "control-flow-match",
        title: "Match",
        children: [
          { id: "match-unions", title: "Unions" },
          { id: "match-strings", title: "Strings" },
          { id: "match-booleans", title: "Booleans" },
          { id: "match-numbers", title: "Numbers" },
          { id: "match-discriminated", title: "Discriminated Unions" },
          { id: "match-case-value", title: "The Case's Value" },
        ],
      },
    ],
  },
  { id: "components", title: "Components" },

  { id: "performance", title: "Performance" },
  { id: "examples", title: "Examples" },
];

const TableOfContents = () => {
  const activeSection = $(Mut("intro"));

  // Track scroll position to highlight active section
  // Flatten all IDs from sections, children, and grandchildren
  const allIds: string[] = [];
  for (const s of sections) {
    allIds.push(s.id);
    if ((s as any).children) {
      for (const c of (s as any).children as any[]) {
        allIds.push(c.id);
        if (c.children) {
          for (const gc of c.children as any[]) {
            allIds.push(gc.id);
          }
        }
      }
    }
  }

  const handleScroll = () => {
    const scrollPosition = window.scrollY + 150;
    let bestId = allIds[0];

    for (const id of allIds) {
      const el = document.getElementById(id);
      if (el) {
        const top = el.getBoundingClientRect().top + window.scrollY;
        if (top <= scrollPosition) {
          bestId = id;
        }
      }
    }

    activeSection.value = bestId;
  };

  // Setup scroll listener on mount
  if (typeof window !== "undefined") {
    // Initialize on next tick to ensure DOM is ready
    setTimeout(() => {
      window.addEventListener("scroll", handleScroll);
      handleScroll(); // Set initial active section
    }, 0);
  }

  return div(
    {
      class: "toc-container",
      style: {
        position: "sticky",
        top: "120px",
        height: "fit-content",
        maxHeight: "calc(100vh - 140px)",
        overflowY: "auto",
        paddingRight: "1rem",
        width: "220px",
        flexShrink: "0",
      },
    },
    () => {
      div(
        {
          style: {
            borderLeft: "2px solid var(--fia-slate)",
            paddingLeft: "1rem",
          },
        },
        () => {
          h3({
            style: {
              fontSize: "0.875rem",
              color: "var(--text-secondary)",
              marginBottom: "1rem",
              textTransform: "uppercase",
              letterSpacing: "0.05em",
              fontWeight: "600",
            },
          });

          ul(
            { style: { listStyle: "none", padding: "0", margin: "0" } },
            () => {
              // Helper: collect all descendant IDs for a section
              const getDescendantIds = (s: any): string[] => {
                const ids: string[] = [];
                if (s.children) {
                  for (const c of s.children) {
                    ids.push(c.id);
                    ids.push(...getDescendantIds(c));
                  }
                }
                return ids;
              };

              sections.forEach((section) => {
                const descendantIds = getDescendantIds(section);
                const isSectionActive = () =>
                  activeSection.value === section.id ||
                  descendantIds.includes(activeSection.value);

                li({ style: { marginBottom: "0.5rem" } }, () => {
                  a({
                    href: `#${section.id}`,
                    style: {
                      color: $(() =>
                        isSectionActive()
                          ? "var(--fia-primary)"
                          : "var(--text-secondary)",
                      ),
                      textDecoration: "none",
                      fontSize: "0.875rem",
                      display: "block",
                      padding: "0.25rem 0",
                      transition: "color 0.2s",
                      fontWeight: $(() => (isSectionActive() ? "600" : "400")),
                      borderLeft: $(() =>
                        isSectionActive()
                          ? "2px solid var(--fia-primary)"
                          : "2px solid transparent",
                      ),
                      paddingLeft: "0.5rem",
                      marginLeft: "-0.5rem",
                    },
                    textContent: section.title,
                    onclick: (e) => {
                      e.preventDefault();
                      const target = document.getElementById(section.id);
                      if (target) {
                        const offset = 100;
                        const targetPosition =
                          target.getBoundingClientRect().top +
                          window.scrollY -
                          offset;
                        window.scrollTo({
                          top: targetPosition,
                          behavior: "smooth",
                        });
                        activeSection.value = section.id;
                      }
                    },
                  });

                  // Render nested children if present
                  if ((section as any).children) {
                    ul(
                      {
                        style: {
                          listStyle: "none",
                          padding: "0",
                          marginTop: "0.5rem",
                        },
                      },
                      () => {
                        ((section as any).children as any[]).forEach(
                          (child: any) => {
                            li({ style: { marginBottom: "0.25rem" } }, () => {
                              a({
                                href: `#${child.id}`,
                                style: {
                                  color: $(() =>
                                    activeSection.value === child.id
                                      ? "var(--fia-primary)"
                                      : "var(--text-tertiary)",
                                  ),
                                  textDecoration: "none",
                                  fontSize: "0.8rem",
                                  display: "block",
                                  padding: "0.25rem 0 0.25rem 1.5rem",
                                  transition: "color 0.2s",
                                  fontWeight: $(() =>
                                    activeSection.value === child.id
                                      ? "600"
                                      : "400",
                                  ),
                                },
                                textContent: child.title,
                                onclick: (e) => {
                                  e.preventDefault();
                                  const target = document.getElementById(
                                    child.id,
                                  );
                                  if (target) {
                                    const offset = 100;
                                    const targetPosition =
                                      target.getBoundingClientRect().top +
                                      window.scrollY -
                                      offset;
                                    window.scrollTo({
                                      top: targetPosition,
                                      behavior: "smooth",
                                    });
                                  }
                                  activeSection.value = child.id;
                                },
                              });

                              // Render 2nd level nested children if present (for Match subsections)
                              if ((child as any).children) {
                                ul(
                                  {
                                    style: {
                                      listStyle: "none",
                                      padding: "0",
                                      marginTop: "0.25rem",
                                    },
                                  },
                                  () => {
                                    ((child as any).children as any[]).forEach(
                                      (grandchild: any) => {
                                        li(
                                          {
                                            style: { marginBottom: "0.25rem" },
                                          },
                                          () => {
                                            a({
                                              href: `#${grandchild.id}`,
                                              style: {
                                                color: $(() =>
                                                  activeSection.value ===
                                                    grandchild.id
                                                    ? "var(--fia-primary)"
                                                    : "var(--text-tertiary)",
                                                ),
                                                textDecoration: "none",
                                                fontSize: "0.75rem",
                                                display: "block",
                                                padding:
                                                  "0.25rem 0 0.25rem 3rem",
                                                transition: "color 0.2s",
                                                fontWeight: $(() =>
                                                  activeSection.value ===
                                                    grandchild.id
                                                    ? "600"
                                                    : "400",
                                                ),
                                              },
                                              textContent: grandchild.title,
                                              onclick: (e) => {
                                                e.preventDefault();
                                                const target =
                                                  document.getElementById(
                                                    grandchild.id,
                                                  );
                                                if (target) {
                                                  const offset = 100;
                                                  const targetPosition =
                                                    target.getBoundingClientRect()
                                                      .top +
                                                    window.scrollY -
                                                    offset;
                                                  window.scrollTo({
                                                    top: targetPosition,
                                                    behavior: "smooth",
                                                  });
                                                }
                                                activeSection.value =
                                                  grandchild.id;
                                              },
                                            });
                                          },
                                        );
                                      },
                                    );
                                  },
                                );
                              }
                            });
                          },
                        );
                      },
                    );
                  }
                });
              });
            },
          );
        },
      );
    },
  );
};

// --- Main Component ---

export const Docs = () =>
  div(
    {
      id: "docs",
      class: "container",
      style: {
        display: "flex",
        gap: "3rem",
        maxWidth: "1400px",
        margin: "0 auto",
        paddingBottom: "var(--spacing-xl)",
        paddingLeft: "2rem",
        paddingRight: "2rem",
      },
    },
    () => {
      // Table of Contents - Sticky Sidebar
      TableOfContents();

      // Main Content
      div(
        {
          style: {
            flex: "1",
            minWidth: "0", // Prevent flex item from overflowing
            maxWidth: "800px",
          },
        },
        () => {
          // Overview Badges
          div(
            {
              style: {
                display: "flex",
                gap: "0.5rem",
                marginBottom: "2rem",
                marginTop: "1rem",
              },
            },
            () => {
              a({ href: "https://jsr.io/@fia/core", target: "_blank" }, () => {
                img({
                  src: "https://jsr.io/badges/@fia/core",
                  alt: "jsr-badge",
                });
              });
              a({ href: "https://jsr.io/@fia/core", target: "_blank" }, () => {
                img({
                  src: "https://jsr.io/badges/@fia/core/score",
                  alt: "score-badge",
                });
              });
            },
          );

          Section(
            () => i18n.value.docs.introduction,
            "intro",
            () => {
              Paragraph(
                "Fia is a lightweight, framework-agnostic library designed for high-performance UI development. By leveraging fine-grained signals, Fia bypasses the overhead of a Virtual DOM to update the DOM directly and precisely.",
              );
            },
          );

          Section(
            () => i18n.value.docs.whyFia,
            "why-fia",
            () => {
              Paragraph(
                "While modern web development is often bogged down by complex reconciliation processes, Fia focuses on surgical precision.",
              );
              ul(
                {
                  style: {
                    marginLeft: "1.5rem",
                    marginBottom: "1.5rem",
                    color: "var(--text-secondary)",
                  },
                },
                () => {
                  li({ style: { marginBottom: "0.5rem" } }, () => {
                    span({
                      style: { color: "var(--fia-white)", fontWeight: "600" },
                      textContent: "True Fine-Grained Reactivity: ",
                    });
                    text(
                      "Only the parts of the DOM that actually change are updated. No component re-renders, no VDOM diffing—just targeted updates.",
                    );
                  });
                  li({ style: { marginBottom: "0.5rem" } }, () => {
                    span({
                      style: { color: "var(--fia-white)", fontWeight: "600" },
                      textContent: "End-to-End Type Safety: ",
                    });
                    text(
                      "Built from the ground up with TypeScript, Fia ensures your signals and effects are predictable and catch errors at compile time, not runtime.",
                    );
                  });
                  li({ style: { marginBottom: "0.5rem" } }, () => {
                    span({
                      style: { color: "var(--fia-white)", fontWeight: "600" },
                      textContent: "Zero-Abstraction Feel: ",
                    });
                    text(
                      "Fia stays out of your way. It provides the reactive primitives you need to build powerful interfaces without forcing a heavy framework architecture on you.",
                    );
                  });
                  li({ style: { marginBottom: "0.5rem" } }, () => {
                    span({
                      style: { color: "var(--fia-white)", fontWeight: "600" },
                      textContent: "Minimal Footprint: ",
                    });
                    text(
                      "Designed for developers who value bundle size and execution speed, Fia provides a lean reactive core that scales from small widgets to full-scale applications.",
                    );
                  });
                },
              );
            },
          );

          Section(
            () => i18n.value.docs.bundleSizes.title,
            "bundle-sizes",
            () => {
              Paragraph(
                "Fia is designed to be lightweight with excellent tree-shaking support. Import only what you need:",
              );

              // Bundle Sizes Table
              div(
                {
                  style: {
                    marginTop: "2rem",
                    marginBottom: "2rem",
                    overflowX: "auto",
                  },
                },
                () => {
                  table(
                    {
                      style: {
                        width: "100%",
                        borderCollapse: "collapse",
                        // background: "var(--fia-accent)",
                        borderRadius: "0.75rem",
                        overflow: "hidden",
                      },
                    },
                    () => {
                      thead(() => {
                        tr(
                          {
                            style: {
                              background: "rgba(0, 237, 100, 0.1)",
                              // borderBottom: "2px solid var(--fia-primary)",
                            },
                          },
                          () => {
                            th({
                              style: {
                                padding: "1rem",
                                textAlign: "left",
                                color: "var(--fia-white)",
                                fontWeight: "600",
                              },
                              textContent: "Entry Point",
                            });
                            th({
                              style: {
                                padding: "1rem",
                                textAlign: "center",
                                color: "var(--fia-white)",
                                fontWeight: "600",
                              },
                              textContent: "Gzip",
                            });
                            th({
                              style: {
                                padding: "1rem",
                                textAlign: "center",
                                color: "var(--fia-white)",
                                fontWeight: "600",
                              },
                              textContent: "Brotli",
                            });
                            th({
                              style: {
                                padding: "1rem",
                                textAlign: "left",
                                color: "var(--fia-white)",
                                fontWeight: "600",
                              },
                              textContent: "Use Case",
                            });
                          },
                        );
                      });
                      tbody(() => {
                        // Signals
                        tr(
                          {
                            style: {
                              borderBottom: "1px solid var(--fia-slate)",
                            },
                          },
                          () => {
                            td(
                              {
                                style: {
                                  padding: "1rem",
                                  fontFamily: "'JetBrains Mono', monospace",
                                  color: "var(--fia-primary)",
                                },
                              },
                              () => {
                                span({ textContent: "fia/signals" });
                              },
                            );
                            td({
                              style: {
                                padding: "1rem",
                                textAlign: "center",
                                color: "var(--fia-white)",
                                fontWeight: "600",
                              },
                              textContent: "1.46 KB",
                            });
                            td({
                              style: {
                                padding: "1rem",
                                textAlign: "center",
                                color: "var(--text-secondary)",
                              },
                              textContent: "1.28 KB",
                            });
                            td({
                              style: {
                                padding: "1rem",
                                color: "var(--text-secondary)",
                              },
                              textContent: "Reactive state without DOM",
                            });
                          },
                        );

                        // Control
                        tr(
                          {
                            style: {
                              borderBottom: "1px solid var(--fia-slate)",
                            },
                          },
                          () => {
                            td(
                              {
                                style: {
                                  padding: "1rem",
                                  fontFamily: "'JetBrains Mono', monospace",
                                  color: "var(--fia-primary)",
                                },
                              },
                              () => {
                                span({ textContent: "fia/control" });
                              },
                            );
                            td({
                              style: {
                                padding: "1rem",
                                textAlign: "center",
                                color: "var(--fia-white)",
                                fontWeight: "600",
                              },
                              textContent: "2.16 KB",
                            });
                            td({
                              style: {
                                padding: "1rem",
                                textAlign: "center",
                                color: "var(--text-secondary)",
                              },
                              textContent: "1.90 KB",
                            });
                            td({
                              style: {
                                padding: "1rem",
                                color: "var(--text-secondary)",
                              },
                              textContent: "Control flow (Show, Each)",
                            });
                          },
                        );

                        // Elements
                        tr(
                          {
                            style: {
                              borderBottom: "1px solid var(--fia-slate)",
                            },
                          },
                          () => {
                            td(
                              {
                                style: {
                                  padding: "1rem",
                                  fontFamily: "'JetBrains Mono', monospace",
                                  color: "var(--fia-primary)",
                                },
                              },
                              () => {
                                span({ textContent: "fia/elements" });
                              },
                            );
                            td({
                              style: {
                                padding: "1rem",
                                textAlign: "center",
                                color: "var(--fia-white)",
                                fontWeight: "600",
                              },
                              textContent: "4.05 KB",
                            });
                            td({
                              style: {
                                padding: "1rem",
                                textAlign: "center",
                                color: "var(--text-secondary)",
                              },
                              textContent: "3.58 KB",
                            });
                            td({
                              style: {
                                padding: "1rem",
                                color: "var(--text-secondary)",
                              },
                              textContent: "UI with 3 elements",
                            });
                          },
                        );

                        // SVG
                        tr(
                          {
                            style: {
                              borderBottom: "1px solid var(--fia-slate)",
                            },
                          },
                          () => {
                            td(
                              {
                                style: {
                                  padding: "1rem",
                                  fontFamily: "'JetBrains Mono', monospace",
                                  color: "var(--fia-primary)",
                                },
                              },
                              () => {
                                span({ textContent: "fia/svg" });
                              },
                            );
                            td({
                              style: {
                                padding: "1rem",
                                textAlign: "center",
                                color: "var(--fia-white)",
                                fontWeight: "600",
                              },
                              textContent: "~4 KB",
                            });
                            td({
                              style: {
                                padding: "1rem",
                                textAlign: "center",
                                color: "var(--text-secondary)",
                              },
                              textContent: "~3.5 KB",
                            });
                            td({
                              style: {
                                padding: "1rem",
                                color: "var(--text-secondary)",
                              },
                              textContent: "SVG graphics",
                            });
                          },
                        );

                        // Full
                        tr(() => {
                          td(
                            {
                              style: {
                                padding: "1rem",
                                fontFamily: "'JetBrains Mono', monospace",
                                color: "var(--fia-primary)",
                              },
                            },
                            () => {
                              span({ textContent: "fia" });
                              span({
                                style: {
                                  marginLeft: "0.5rem",
                                  color: "var(--text-secondary)",
                                  fontSize: "0.875rem",
                                },
                                textContent: "(full)",
                              });
                            },
                          );
                          td({
                            style: {
                              padding: "1rem",
                              textAlign: "center",
                              color: "var(--fia-white)",
                              fontWeight: "600",
                            },
                            textContent: "8.21 KB",
                          });
                          td({
                            style: {
                              padding: "1rem",
                              textAlign: "center",
                              color: "var(--text-secondary)",
                            },
                            textContent: "7.25 KB",
                          });
                          td({
                            style: {
                              padding: "1rem",
                              color: "var(--text-secondary)",
                            },
                            textContent: "Complete library",
                          });
                        });
                      });
                    },
                  );
                },
              );

              // Framework Comparison
              SubSection("Framework Comparison", () => {
                Paragraph(
                  "How Fia compares to other popular frameworks (minified + gzipped):",
                );

                div(
                  {
                    style: {
                      marginTop: "1.5rem",
                      marginBottom: "2rem",
                      overflowX: "auto",
                    },
                  },
                  () => {
                    table(
                      {
                        style: {
                          width: "100%",
                          borderCollapse: "collapse",
                          // background: "var(--fia-accent)",
                          borderRadius: "0.75rem",
                          overflow: "hidden",
                        },
                      },
                      () => {
                        thead(() => {
                          tr(
                            {
                              style: {
                                background: "rgba(0, 237, 100, 0.1)",
                                // borderBottom: "2px solid var(--fia-primary)",
                              },
                            },
                            () => {
                              th({
                                style: {
                                  padding: "1rem",
                                  textAlign: "left",
                                  color: "var(--fia-white)",
                                  fontWeight: "600",
                                },
                                textContent: $(
                                  () =>
                                    i18n.value.docs.bundleSizes.tableHeaders
                                      .framework,
                                ),
                              });
                              th({
                                style: {
                                  padding: "1rem",
                                  textAlign: "center",
                                  color: "var(--fia-white)",
                                  fontWeight: "600",
                                },
                                textContent: $(
                                  () =>
                                    i18n.value.docs.bundleSizes.tableHeaders
                                      .minimal,
                                ),
                              });
                              th({
                                style: {
                                  padding: "1rem",
                                  textAlign: "center",
                                  color: "var(--fia-white)",
                                  fontWeight: "600",
                                },
                                textContent: $(
                                  () =>
                                    i18n.value.docs.bundleSizes.tableHeaders
                                      .full,
                                ),
                              });
                              th({
                                style: {
                                  padding: "1rem",
                                  textAlign: "left",
                                  color: "var(--fia-white)",
                                  fontWeight: "600",
                                },
                                textContent: $(
                                  () =>
                                    i18n.value.docs.bundleSizes.tableHeaders
                                      .notes,
                                ),
                              });
                            },
                          );
                        });
                        tbody(() => {
                          const frameworks = [
                            {
                              name: "Fia",
                              minimal: "1.46 KB",
                              full: "~3.9 KB",
                              notes: "Zero dependencies",
                              highlight: true,
                            },
                            {
                              name: "Preact",
                              minimal: "~3 KB",
                              full: "~3.5 KB",
                              notes: "Lightweight champion",
                              highlight: false,
                            },
                            {
                              name: "Svelte",
                              minimal: "~2-3 KB",
                              full: "~4 KB",
                              notes: "Compiler magic",
                              highlight: false,
                            },
                            {
                              name: "Solid",
                              minimal: "~6-7 KB",
                              full: "~6.5 KB",
                              notes: "Fine-grained reactivity",
                              highlight: false,
                            },
                            {
                              name: "Vue",
                              minimal: "~17 KB",
                              full: "~22 KB",
                              notes: "Tree-shakable",
                              highlight: false,
                            },
                            {
                              name: "React",
                              minimal: "~7 KB",
                              full: "~42 KB",
                              notes: "Standard + VDOM",
                              highlight: false,
                            },
                            {
                              name: "Angular",
                              minimal: "N/A",
                              full: "~85 KB",
                              notes: "Full framework",
                              highlight: false,
                            },
                          ];

                          frameworks.forEach((fw, idx) => {
                            tr(
                              {
                                style: {
                                  borderBottom:
                                    idx < frameworks.length - 1
                                      ? "1px solid var(--fia-slate)"
                                      : "none",
                                  // background: fw.highlight
                                  //   ? "rgba(0, 237, 100, 0.05)"
                                  //   : "transparent",
                                },
                              },
                              () => {
                                td({
                                  style: {
                                    padding: "1rem",
                                    color: fw.highlight
                                      ? "var(--fia-primary)"
                                      : "var(--fia-white)",
                                    fontWeight: fw.highlight ? "700" : "600",
                                  },
                                  textContent: fw.name,
                                });
                                td({
                                  style: {
                                    padding: "1rem",
                                    textAlign: "center",
                                    color: "var(--fia-white)",
                                    fontWeight: fw.highlight ? "600" : "normal",
                                  },
                                  textContent: fw.minimal,
                                });
                                td({
                                  style: {
                                    padding: "1rem",
                                    textAlign: "center",
                                    color: "var(--fia-white)",
                                    fontWeight: fw.highlight ? "600" : "normal",
                                  },
                                  textContent: fw.full,
                                });
                                td({
                                  style: {
                                    padding: "1rem",
                                    color: "var(--text-secondary)",
                                    fontSize: "0.875rem",
                                  },
                                  textContent: fw.notes,
                                });
                              },
                            );
                          });
                        });
                      },
                    );
                  },
                );

                Note(
                  "All sizes are minified + gzipped. Fia's tree-shaking ensures you only bundle what you use.",
                  "info",
                );
              });
            },
          );

          Section(
            () => i18n.value.docs.gettingStarted,
            "getting-started",
            () => {
              SubSection("Prerequisites", () => {
                Paragraph(
                  "Fia is compatible with any modern JavaScript runtime.",
                );
                List([
                  "Node.js (v18.0.0+)",
                  "Bun (v1.0.0+)",
                  "Deno (v1.30.0+)",
                ]);
              });

              SubSection("Installation", () => {
                Paragraph(
                  "Fia is published on JSR. Install it using your preferred package manager:",
                );

                div({ style: { marginBottom: "1rem" } }, () => {
                  h4({
                    style: {
                      color: "var(--fia-white)",
                      marginBottom: "0.5rem",
                    },
                    textContent: "Deno",
                  });
                  CodeBlock("deno add jsr:@fia/core");
                });

                div({ style: { marginBottom: "1rem" } }, () => {
                  h4({
                    style: {
                      color: "var(--fia-white)",
                      marginBottom: "0.5rem",
                    },
                    textContent: "Bun",
                  });
                  Paragraph(
                    '1. Create .npmrc file: echo "@jsr:registry=https://npm.jsr.io" > .npmrc',
                  );
                  Paragraph("2. Install (aliased as 'fia'):");
                  CodeBlock("bun add fia@npm:@jsr/fia__core");
                });

                div({ style: { marginBottom: "1rem" } }, () => {
                  h4({
                    style: {
                      color: "var(--fia-white)",
                      marginBottom: "0.5rem",
                    },
                    textContent: "Node.js (npm/yarn/pnpm)",
                  });
                  CodeBlock("npx jsr add @fia/core");
                });

                Note(
                  "The 'bun' command above automatically aliases the package to 'fia'. For Node.js/Deno, mapping to 'fia' in package.json/deno.json is recommended for cleaner imports.",
                  "info",
                );
              });

              SubSection("Updating", () => {
                Paragraph(
                  "To update to the latest version, run the installation command again (or use your package manager's update command).",
                );
                CodeBlock(
                  `# Deno\ndeno add jsr:@fia/core\n\n# Bun\nbun add fia@npm:@jsr/fia__core\n\n# Node.js\nnpx jsr add @fia/core`,
                );
              });

              SubSection("Quick Start", () => {
                Paragraph("Create your first reactive app in seconds.");
                CodeBlock(`import { $, div, h1, button, p } from "fia";

// Reactive store for state
const state = $(Mut({ count: 0 }));

div({ class: "app" }, () => {
  h1("Counter App");
  p($(() => \`Count: \${state.count}\`));
  button("+", () => state.count++);
  button("-", () => state.count--);
});`);
              });

              SubSection("Mounting", () => {
                Paragraph(
                  "For Single Page Apps (SPAs), use the mount helper to attach to a root element.",
                );
                CodeBlock(`import { mount, div } from "fia";

const App = () => div(() => {
  // Your app structure
});

mount(App, "#app"); // Clears #app and mounts App`);
              });
            },
          );

          Section(
            () => i18n.value.docs.elementApi,
            "element-api",
            () => {
              Paragraph(
                "Fia elements have a simple, consistent API. Functions match HTML tag names.",
              );
              CodeBlock(`el()                      // Empty element
el({ props })             // Props only
el(() => { ... })         // Children only
el({ props }, () => { })  // Props + children`);

              //             SubSubSection("Text Content", () => {
              //               Paragraph(
              //                 "Use the native textContent prop for static or reactive text.",
              //               );
              //               CodeBlock(`// Static text
              // h1("Hello World");

              // // Reactive text
              // const name = $("Evan");
              // p(name);

              // // Computed text
              // p(() => \`Hello, \${name.value}!\`);`);
              //             });

              SubSubSection("Event Handlers", () => {
                Paragraph(
                  "Event handlers are delegated automatically for performance.",
                );
                CodeBlock(`button("Click me", () => console.log("clicked!"));

input({
  type: "text",
  oninput: (e) => console.log(e.currentTarget.value),
});`);
              });

              SubSubSection("Nesting Elements", () => {
                Paragraph("Use a callback function to nest elements.");
                CodeBlock(`div({ class: "card" }, () => {
  h1("Title");
  p("Description");
});`);
              });

              SubSubSection("Void Elements", () => {
                Paragraph("Elements like input, img, br only accept props.");
                CodeBlock(`input({ type: "email", placeholder: "you@example.com" });
img("/photo.jpg", "Photo");
br();`);
              });

              SubSubSection("onMount Callback", () => {
                Paragraph(
                  "Access layout properties after the element is in the DOM.",
                );
                CodeBlock(`div((el, onMount) => {
  el.style.height = "100vh";
  onMount(() => {
    console.log(el.offsetHeight);
  });
});`);
              });
            },
          );

          Section(
            () => i18n.value.docs.elementFactoryTypes,
            "element-factory-types",
            () => {
              Paragraph(
                "Fia provides different element factory types optimized for specific use cases. Each factory type has its own set of overloads tailored to common usage patterns.",
              );

              SubSection("Standard Elements", () => {
                Paragraph(
                  "Used for semantic structure elements. Click each tab to see the different patterns for creating an article:",
                );

                TabbedExample([
                  {
                    label: "Empty",
                    code: `// Empty element
article();`,
                  },
                  {
                    label: "Props Only",
                    code: `// Props only
article({ 
  id: "post-1", 
  class: "article",
  role: "article"
});`,
                  },
                  {
                    label: "Children",
                    code: `// Children callback only
article(() => {
  h2("Article Title");
  p("Article content goes here...");
});`,
                  },
                  {
                    label: "Props + Children",
                    code: `// Props + children (most common) 
article({ class: "post" }, () => {
  h2("Article Title");
  p("Article body...");
  footer("Published: 2024");
});`,
                  },
                ]);

                Note(
                  "Elements: article, section, nav, form, ul, ol, table, canvas, video, and more.",
                );
              });

              SubSection("Text Elements", () => {
                Paragraph(
                  "Optimized for elements that commonly hold text content. Click each tab to see different ways to create the same heading:",
                );

                TabbedExample([
                  {
                    label: "Empty",
                    code: `// Empty element
h1();`,
                  },
                  {
                    label: "Props Only",
                    code: `// Props only
h1({ 
  class: "title", 
  style: { color: "blue", fontSize: "32px" } 
});`,
                  },
                  {
                    label: "Children",
                    code: `// Children callback
h1(() => {
  span("Welcome ");
  strong("User");
});`,
                  },
                  {
                    label: "Props + Children",
                    code: `// Props + children
h1({ class: "hero" }, () => {
  span("Welcome ", { class: "greeting" });
  strong("User");
});`,
                  },
                  {
                    label: "Text Content",
                    code: `// Text content shorthand 
h1("Welcome User");

// Also works with signals:
const user = $(Mut("User"));
h1($(() => \`Welcome \${user.value}\`));`,
                  },
                  {
                    label: "Text + Props",
                    code: `// Text + props 
h1("Welcome User", { 
  class: "hero", 
  id: "main-heading" 
});`,
                  },
                  {
                    label: "Text + Children",
                    code: `// Text + children
h1("Welcome", () => {
  strong(" User");
});`,
                  },
                  {
                    label: "All Three",
                    code: `// Text + props + children 
h1("Welcome", { class: "hero" }, () => {
  strong(" User");
});`,
                  },
                  {
                    label: "onMount",
                    code: `// With onMount callback
h1((el, onMount) => {
  el.textContent = "Welcome User";
  onMount(() => {
    console.log("Height:", el.offsetHeight);
  });
});

// Or with props:
h1({ class: "hero" }, (el, onMount) => {
  el.textContent = "Welcome User";
  onMount(() => el.scrollIntoView());
});`,
                  },
                ]);

                Note(
                  "Elements: h1-h6, p, div, span, label, li, td, th, strong, em, code, and more.",
                );
              });

              SubSection("Interactive Elements", () => {
                Paragraph(
                  "Special factories for interactive elements with convenient text + click handler shorthand:",
                );

                TabbedExample([
                  {
                    label: "Text + Click ",
                    code: `// Text + click handler shorthand
// The MOST convenient pattern!
button("Delete", () => {
  confirmDelete();
});

button("Save", () => save());

// Equivalent to:
button({
  textContent: "Delete",
  onclick: () => confirmDelete()
});`,
                  },
                  {
                    label: "Text + Props",
                    code: `// Text + props
button("Submit", { 
  class: "btn-primary",
  type: "submit",
  disabled: false
});

// With reactive props
button("Submit", {
  class: "btn-primary",
  disabled: $(() => !isValid.value)
});`,
                  },
                  {
                    label: "Text + Children",
                    code: `// Text + children callback
button("Delete", () => {
  span({ class: "icon" }, () => text("🗑️"));
});

button("Menu", () => {
  span(menuIcon);
  span("Options");
});`,
                  },
                  {
                    label: "Text + Props + Children",
                    code: `// Text + props + children
button("Delete", { class: "btn-danger" }, () => {
  span({ class: "icon" }, () => text("🗑️"));
  span("Delete Item");
});`,
                  },
                  {
                    label: "Props Only",
                    code: `// Props only (standard element pattern)
button({
  textContent: "Click",
  class: "btn",
  onclick: () => handleClick()
});`,
                  },
                  {
                    label: "Props + Children",
                    code: `// Props + children (standard element pattern)
button({ class: "btn-danger" }, () => {
  span({ class: "icon" }, () => text("🗑️"));
  span("Delete");
});

// Note: onclick goes in props, not as 3rd arg!
button({ class: "btn", onclick: () => save() }, () => {
  span("Save");
});`,
                  },
                ]);

                Note("Elements: button, summary, option, optgroup.");
              });

              SubSection("Void Elements", () => {
                Paragraph("Self-closing elements that cannot have children.");
                CodeBlock(`// Props only (or empty)
input();
input({ type: "email", placeholder: "you@example.com" });
br();
hr({ style: { margin: "2rem 0" } });
img({ src: "/photo.jpg", alt: "Description" });`);
                Note(
                  "Elements: input, br, hr, img, area, base, col, link, meta, and more.",
                );
              });

              SubSection("Type Safety Benefits", () => {
                Paragraph(
                  "All factories provide full TypeScript support with autocomplete, event type inference, and ARIA attribute validation.",
                );
                CodeBlock(`// TypeScript knows this is an HTMLInputElement
input({
  type: "email",
  oninput: (e) => {
    // e.currentTarget is HTMLInputElement
    console.log(e.currentTarget.value); // ✅ Type-safe
  }
});

// ARIA attributes with autocomplete
button({
  textContent: "Menu",
  ariaExpanded: $(false),      // "true" | "false" | "undefined"
  ariaHasPopup: "menu",         // Autocomplete shows valid values!
  onclick: () => console.log("Toggle menu")
});`);
              });
            },
          );

          Section(
            () => i18n.value.docs.reactivity,
            "reactivity",
            () => {
              SubSection("Signals", () => {
                Paragraph("Signals are the primitive units of reactivity.");
                CodeBlock(`const count = $(Mut(0));
console.log(count.value); // 0
count.value++;`);
              });
              SubSection("Reactive Stores", () => {
                Paragraph(
                  "Fia stores are immutable by default for predictability.",
                );
                CodeBlock(`// Immutable Store
const config = $({ theme: "dark" });
// config.theme = "light"; // Error!

// Mutable Store (Opt-in)
const state = $(Mut({ count: 0 }));
state.count++; // Works!`);
                Note(
                  "Destructuring breaks reactivity. Always access properties directly: state.count",
                  "warning",
                );
                Note(
                  "Immutable stores are physically frozen with Object.freeze(). Any attempt to mutate them via $raw or other means will fail.",
                  "info",
                );
              });
              SubSection("Computed Values", () => {
                Paragraph(
                  "Computed signals automatically track dependencies and update when they change.",
                );
                CodeBlock(`const count = $(0);
const doubled = $(() => count.value * 2);`);
              });
              SubSection("Effects", () => {
                Paragraph(
                  "Use $e() to run side effects when dependencies change.",
                );
                CodeBlock(`$e(() => {
  console.log("Count changed to:", count.value);
});`);
              });
            },
          );

          Section(
            () => i18n.value.docs.immutability,
            "immutability",
            () => {
              Paragraph(
                "Fia embraces an Immutable-by-Default philosophy for state management. This differs from many other signals-based frameworks but aligns with functional programming principles.",
              );
              SubSection("Data Types & Behavior", () => {
                SubSubSection("1. Primitives (String, Number, Boolean)", () => {
                  Paragraph(
                    "Primitives are immutable by default. To make them mutable, use Mut.",
                  );
                  CodeBlock(`// ❌ Error: Read-only
const count = $(0);
// count.value = 1;

// ✅ Valid: Replace value (if using a distinct signal)
const name = $("Evan");
// name.value can't be set, but you can create a new signal

// ✅ Valid: Mutable Primitive
const score = $(Mut(0));
score.value = 10;`);
                });

                SubSubSection("2. Objects", () => {
                  Paragraph(
                    "Objects are shallowly immutable by default. You cannot add, remove, or change properties.",
                  );
                  CodeBlock(`const user = $({ name: "Evan", age: 30 });

// ❌ Error: Read-only property
// user.age = 31;

// ✅ Valid: Replace entire object
// This triggers updates for all changed properties
const userSignal = $(Mut({ name: "Evan" })); // If the signal itself is mutable
// OR with stores, you often replace nested objects in a parent store.`);

                  Paragraph("Mutable Objects:");
                  CodeBlock(
                    "// Option A: Specific keys\n" +
                    'const state = $({ count: 0 }, "count");\n' +
                    "state.count++;\n\n" +
                    "// Option B: Full object mutability\n" +
                    'const config = $(Mut({ theme: "dark", debug: false }));\n' +
                    'config.theme = "light";\n' +
                    "config.debug = true;\n\n" +
                    "// Option C: Selective Nested Mutability\n" +
                    "const user = $({\n" +
                    '  name: "Evan",\n' +
                    "  settings: {\n" +
                    "    notifications: Mut(true), // Mutable Primitive: can be replaced\n" +
                    '    theme: "dark"             // Read-only\n' +
                    "  }\n" +
                    "});\n" +
                    "user.settings.notifications = false; // Works!\n\n" +
                    "// Note: Mut({}) on an object makes its *properties* mutable,\n" +
                    "// unless the parent key is also mutable.",
                  );
                });

                SubSubSection("Secure Immutability by Design", () => {
                  Paragraph(
                    "Fia's reactive stores are designed to prevent accidental leaks of reactivity. When you spread a store, you get a plain object snapshot, not a reactive clone.",
                  );
                  CodeBlock(
                    'const original = $({ name: "Evan", details: { age: 30 } });\n' +
                    "const snapshot = { ...original };\n\n" +
                    "// To create a truly independent reactive copy:\n" +
                    "const clone = $({ ...original }); // New store with copied values",
                  );
                  Note(
                    "This behavior ensures you never accidentally pass reactivity where a plain value was expected, maintaining explicit data flow.",
                    "info",
                  );
                });

                SubSubSection("3. Arrays", () => {
                  Paragraph(
                    "Arrays are immutable by default. Methods that mutate (push, pop, splice, sort) are typed to not exist or error.",
                  );
                  CodeBlock(
                    "const list = $({ items: [1, 2, 3] });\n" +
                    "// ❌ Error: Property 'push' does not exist on type 'readonly number[]'\n" +
                    "// list.items.push(4);\n\n" +
                    "// ✅ Valid: Replace array\n" +
                    "// list.items = [...list.items, 4]; // Only works if 'items' key is mutable",
                  );

                  Paragraph("Mutable Arrays:");
                  CodeBlock(
                    "const todos = $(Mut({ list: [] as string[] }));\n\n" +
                    "// ✅ Valid: Mutation methods work\n" +
                    'todos.list.push("Buy milk");\n' +
                    "todos.list.splice(0, 1);",
                  );
                });

                SubSubSection("4. Nested Objects (Deep Reactivity)", () => {
                  Paragraph(
                    "Deeply nested objects inherit the mutability context of their parent property assignment, but by default, Fia encourages replacing nested objects.",
                  );
                  CodeBlock(
                    "const app = $(Mut({\n" +
                    "  settings: {\n" +
                    "    notifications: { email: true }\n" +
                    "  }\n" +
                    "}));\n\n" +
                    "// ✅ Valid: Traverse and mutate (because app was wrapped in Mut)\n" +
                    "app.settings.notifications.email = false;\n\n" +
                    "// ℹ️ Pattern: Immutable Tree with Mutable Root\n" +
                    "// If 'settings' wasn't mutable, you'd do:\n" +
                    "// app.settings = { ...app.settings, notifications: { ... } };",
                  );
                });
              });
            },
          );

          Section(
            () => i18n.value.docs.controlFlow,
            "control-flow",
            () => {
              SubSection("Show", "control-flow-show", () => {
                Paragraph(
                  "Conditionally render content that updates when the condition changes.",
                );
                CodeBlock(`Show(() => isVisible.value, () => div("Hello!"));`);
              });
              SubSection("Each", "control-flow-each", () => {
                Paragraph(
                  "High-performance keyed list rendering with efficient reconciliation. Each automatically assigns stable keys to items - no key function needed! Minimizes DOM operations by reusing existing nodes instead of recreating them.",
                );

                SubSubSection("Automatic Key Assignment", () => {
                  Paragraph(
                    "Each automatically assigns stable keys to both primitives and objects:",
                  );
                  CodeBlock(`// Primitives: automatically keyed by value
const items = $({ list: ["Apple", "Banana", "Cherry"] });
Each(() => items.list, (item, index) => {
  li({ textContent: \`\${index + 1}. \${item}\` });
});

// Objects: automatically get stable internal IDs (via WeakMap)
const todos = $({ items: [
  { id: 1, text: "Learn Fia", completed: false },
  { id: 2, text: "Build app", completed: false }
] });

Each(() => todos.items, (todo) => {
  li(() => {
    input({
      type: "checkbox",
      checked: todo.completed,
      onchange: (e) => {
        todo.completed = e.currentTarget.checked;
      }
    });
    span({ textContent: todo.text });
  });
});
// ✅ No key function needed - automatic stable IDs!
// ✅ State, focus, scroll position preserved`);
                });

                SubSubSection("Custom Key Function (Optional)", () => {
                  Paragraph(
                    "For explicit control (e.g., database IDs), provide a custom key function:",
                  );
                  CodeBlock(`// Optional: use database ID as key
Each(
  () => todos.items,
  (todo) => {
    li(() => {
      input({
        type: "checkbox",
        checked: todo.completed,
        onchange: (e) => {
          todo.completed = e.currentTarget.checked;
        }
      });
      span({ textContent: todo.text });
    });
  },
  (todo) => todo.id  // Optional: custom key function
);`);

                  Note(
                    "How automatic keying works: Objects/arrays get stable internal IDs via WeakMap (no memory leaks). Primitives are keyed by type:value. Custom keyFn takes precedence when provided.",
                    "info",
                  );
                });

                SubSubSection("When to Use Custom Keys", () => {
                  Paragraph(
                    "Automatic keying works great in most cases, but provide a custom keyFn when:",
                  );

                  CodeBlock(`// ✅ Automatic keying works:
// - Object arrays (each gets unique ID)
// - Unique primitives: [1, 2, 3] or ["a", "b", "c"]
// - Arrays of arrays (each array reference gets unique ID)

// ⚠️ Provide custom keyFn for:
// - Duplicate primitives
const tags = ["react", "vue", "react"];  // Both "react" share key "string:react"
Each(tags, span, (tag, idx) => \`\${tag}-\${idx}\`);

// - Same object reference multiple times
const item = { x: 1 };
const items = [item, item];  // Both share same key!

// - Explicit control (database IDs, debugging)
Each(users, (user) => div(user.name), (user) => user.id);`);

                  Note(
                    "Warning: If duplicate keys are detected, Each will log: '[Each] Duplicate key: \"...\". Keys must be unique.' Check the console and provide a custom keyFn if needed.",
                    "warning",
                  );
                });

                SubSubSection("Performance Characteristics", () => {
                  Paragraph(
                    "Each uses keyed reconciliation (automatic or custom) to achieve O(1) performance for common operations:",
                  );

                  Note(
                    "Add 1 item to 1000: O(1) - creates 1 node (~0.5ms)",
                    "info",
                  );
                  Note(
                    "Remove 1 item from 1000: O(1) - removes 1 node (~0.3ms)",
                    "info",
                  );
                  Note(
                    "Move/reorder items: O(1) - moves nodes (~0.2ms)",
                    "info",
                  );
                  Note(
                    "Preserves: input focus, scroll position, component state",
                    "info",
                  );

                  CodeBlock(`// Performance comparison
const items = Array(1000).fill(0).map((_, i) => ({ id: i, value: i }));

// Old approach (no keying):
// - Adding 1 item: Recreates all 1001 nodes (~150ms) - 300x slower!
// - Input focus is lost ❌

// Fia Each (automatic keying):
// - Adding 1 item: Creates 1 node (~0.5ms)
// - Input focus is preserved ✅
// - State and scroll position preserved ✅`);
                });

                SubSubSection("Custom Key Function Best Practices", () => {
                  Paragraph(
                    "While automatic keying works great, you may want custom keys for specific use cases:",
                  );

                  CodeBlock(`// ✅ Good: Database ID (explicit control)
(item) => item.id

// ✅ Good: UUID (distributed systems)
(item) => item.uuid

// ✅ Good: Composite key (multi-field uniqueness)
(item) => \`\${item.category}-\${item.slug}\`

// ❌ Bad: Index (automatic keying is better)
(item, index) => index

// ❌ Bad: Random number (never reuses nodes)
(item) => Math.random()

// ❌ Bad: Non-unique field (causes collisions)
(item) => item.category`);

                  Note(
                    "When to use custom keys: Database objects with existing IDs, cross-system synchronization, debugging (readable keys in DevTools). When automatic keying is fine: Most common cases, primitive arrays, local component state.",
                    "info",
                  );
                });

                SubSubSection("Real-World Example", () => {
                  Paragraph(
                    "Complete todo list with add, remove, and toggle functionality:",
                  );
                  CodeBlock(`const state = $({
  todos: [],
  nextId: 0
}, "todos", "nextId");

div(() => {
  // Add todo form
  input({
    type: "text",
    placeholder: "New todo",
    onkeydown: (e) => {
      if (e.key === "Enter") {
        const input = e.currentTarget;
        state.todos = [
          ...state.todos,
          { id: state.nextId++, text: input.value, completed: false }
        ];
        input.value = "";
      }
    }
  });

  // Todo list with keyed Each
  ul(() => {
    Each(
      () => state.todos,
      (todo) => {
        li(() => {
          input({
            type: "checkbox",
            checked: todo.completed,
            onchange: (e) => {
              todo.completed = e.currentTarget.checked;
            }
          });
          span({ textContent: todo.text });
          button("×", () => {
            state.todos = state.todos.filter(t => t.id !== todo.id);
          });
        });
      },
      (todo) => todo.id  // Preserves checkbox state when reordering
    );
  });
});`);
                });

                SubSubSection("Performance Tips", () => {
                  List([
                    "Automatic keying works for most use cases (objects get stable IDs, primitives keyed by value)",
                    "Use custom key function for explicit control (database IDs, cross-system sync)",
                    "Custom keys are optional but useful for debugging (readable keys in DevTools)",
                    "Batch multiple updates with batch() for better performance",
                    "Same O(1) performance whether using automatic or custom keys",
                  ]);
                });
              });
              SubSection("Match", "control-flow-match", () => {
                Paragraph(
                  "Reactive pattern matching: renders the case that matches the current value, and returns a signal of that case's result. Match accepts a signal or a getter function, and is type-checked like a switch over a union:",
                );
                List([
                  "Case names must be values of the matched type. A misspelled case is a compile error.",
                  "A finite union (\"a\" | \"b\", boolean, 0 | 1 | 2, T | null) must handle every value, unless _ handles the rest. Leaving a case out is a compile error that names the missing case.",
                  "Open types (string, number) always need _, since their values can't all be listed.",
                  "The result type is inferred as the union of what the cases return.",
                ]);

                SubSubSection("Unions", "match-unions", () => {
                  CodeBlock(`type Status = "idle" | "loading" | "error";
const status = $(Mut<Status>("idle"));

Match(status, {
  idle: () => p("Ready"),
  loading: () => p("Loading..."),
  error: () => p("Something went wrong"),
});

// Compile errors:
Match(status, { idle: () => p("Ready"), loading: () => p("…") });     // Property 'error' is missing
Match(status, { idle: () => 1, loadng: () => 2, error: () => 3 });    // Match has no case "loadng"`);
                });

                SubSubSection("Strings", "match-strings", () => {
                  Paragraph("A plain string is open, so _ is required:");
                  CodeBlock(`const route = $(Mut("#home"));

Match(route, {
  "#home": () => Home(),
  "#docs": () => Docs(),
  _: () => NotFound(),
});`);
                });

                SubSubSection("Booleans", "match-booleans", () => {
                  Paragraph('Boolean values are matched by their string names ("true" / "false"):');
                  CodeBlock(`const isActive = $(Mut(true));

Match(isActive, {
  true: () => "✅ Active",
  false: () => "❌ Inactive",
});`);
                });

                SubSubSection("Numbers", "match-numbers", () => {
                  Paragraph(
                    "Numbers support exact matching and range-based comparisons using operators and interval notation. Exact values are tried first, then patterns in the order they are written. Negative and decimal bounds work (\"<-5\", \"[-1.5..1.5]\"), and a malformed pattern is a compile error.",
                  );
                  CodeBlock(`const age = $(Mut(25));

// Comparison operators (first matching pattern wins)
Match(age, {
  "<18": () => "Minor",
  ">=65": () => "Senior",
  ">=18": () => "Adult",
  _: () => "Invalid"
});

// Range notation (N..M is inclusive)
Match(age, {
  "0..17": () => "Child",       // 0 <= age <= 17
  "18..64": () => "Adult",      // 18 <= age <= 64
  "65..120": () => "Senior",    // 65 <= age <= 120
  _: () => "Unknown"
});

// Interval notation: [] = inclusive, () = exclusive
Match(age, {
  "(0..13)": () => "Child",     // 0 < age < 13
  "[13..18)": () => "Teen",     // 13 <= age < 18
  "[18..65)": () => "Adult",    // 18 <= age < 65
  "[65..120]": () => "Senior",  // 65 <= age <= 120
  _: () => "Unknown"
});`);
                });

                SubSubSection("Discriminated Unions", "match-discriminated", () => {
                  Paragraph(
                    "Pass the name of the tag field to match a union of objects. Each case receives a signal of its own member, so its fields are typed without casts. To change the tag, replace the whole value; don't assign the tag in place on a mutable store object, because a case's signal holds that object and would show the new tag before the case is replaced.",
                  );
                  CodeBlock(`type Load =
  | { status: "loading" }
  | { status: "ready"; items: string[] }
  | { status: "error"; message: string };

Match(() => load.value, "status", {
  loading: () => p("Loading..."),
  ready: (s) => ul(() => s.value.items.forEach((item) => li(item))),
  error: (s) => p(s.value.message),
});`);
                });

                SubSubSection("The Case's Value", "match-case-value", () => {
                  Paragraph(
                    "Every case receives a signal of the matched value, narrowed to that case (_ receives the full type). A case is re-rendered only when the matched case changes, so read the signal inside a binding to follow changes within the same case:",
                  );
                  CodeBlock(`Match(age, {
  "[18..65)": (a) => p($(() => \`Adult, \${a.value}\`)), // updates as age changes within 18..64
  _: (a) => p(a),
});`);
                });
              });
            },
          );

          Section(
            () => i18n.value.docs.components,
            "components",
            () => {
              Paragraph(
                "In Fia, components are just functions. There is no special class or type.",
              );
              SubSection("Basic Component", () => {
                CodeBlock(`function Button(props: { text: string }) {
  return button({
    textContent: props.text,
    class: "btn-primary"
  });
}`);
              });
              SubSection("Children & Layouts", () => {
                Paragraph(
                  "To create wrapper components, pass a callback function as a child prop.",
                );
                CodeBlock(`function Card(props, children) {
  return div({ class: "card" }, () => {
    children();
  });
}`);
              });
            },
          );

          Section(
            () => i18n.value.docs.performance,
            "performance",
            () => {
              Paragraph(
                "Fia achieves exceptional performance through three core optimizations: event delegation, automatic batching, and fine-grained reactivity.",
              );

              SubSection("Event Delegation", () => {
                Paragraph(
                  "Traditional frameworks attach individual event listeners to each element. Fia uses a single delegated listener per event type.",
                );

                CodeBlock(`// Traditional approach (100 listeners!)
for (let i = 0; i < 100; i++) {
  button.addEventListener('click', handler);
}

// Fia's approach (1 listener!)
document.body
  └── 1 click handler (delegated)
      └── WeakMap<Element, Handler>`);

                SubSubSection("How it works", () => {
                  List([
                    "One global listener per event type (click, input, etc.)",
                    "Handlers stored in WeakMap<Element, Handler>",
                    "Automatic cleanup when elements are removed",
                    "Dynamic elements work without rebinding",
                  ]);
                });

                SubSubSection("Benefits", () => {
                  List([
                    "Memory efficient: 100 buttons = 1 listener (not 100)",
                    "Faster event dispatch: Single lookup",
                    "No memory leaks from forgotten listeners",
                    "Works with dynamically created elements",
                  ]);
                });

                CodeBlock(`// Create 1,000 buttons - still only 1 click listener!
ul(() => {
  for (let i = 0; i < 1000; i++) {
    li(() => {
      button(\`Button \${i}\`, () => console.log(\`Clicked \${i}\`));
    });
  }
});`);
              });

              SubSection("Automatic Fragment Batching", () => {
                Paragraph(
                  "Each DOM insertion triggers browser reflow. Fia batches all children into a single insertion using DocumentFragment.",
                );

                CodeBlock(`// Traditional approach (3 reflows!)
container.appendChild(h1);  // Reflow #1
container.appendChild(p1);  // Reflow #2
container.appendChild(p2);  // Reflow #3

// Fia's approach (1 reflow!)
div(() => {
  h1("Title");    // → Fragment
  p("Para 1");     // → Fragment
  p("Para 2");     // → Fragment
});
// Single appendChild(fragment)`);

                SubSubSection("How it works", () => {
                  List([
                    "Children callback creates a DocumentFragment",
                    "All child elements append to fragment (in-memory)",
                    "Complete fragment inserted in one operation",
                    "Browser performs one reflow instead of multiple",
                  ]);
                });

                SubSubSection("Benefits", () => {
                  List([
                    "Single reflow: N insertions = 1 reflow (not N)",
                    "Faster rendering with 10+ children",
                    "Automatic - no manual optimization needed",
                    "Composable with nested structures",
                  ]);
                });

                CodeBlock(`// Fia automatically batches 100 elements
div(() => {
  h1("Title");
  ul(() => {
    for (let i = 0; i < 100; i++) {
      li(\`Item \${i}\`);
    }
  });
  p("Footer");
});
// Result: 2 reflows total
// Traditional: 102 reflows`);
              });

              SubSection("Fine-Grained Reactivity", () => {
                Paragraph(
                  "Virtual DOM frameworks re-render entire component trees. Fia updates only the changed elements.",
                );

                CodeBlock(`const count = $(Mut(0));

// Only the <p> text updates when count changes
div(() => {
  p(() => \`Count: \${count.value}\`); // ← Updates
  button("+", () => count.value++); // ← Never re-renders
});`);
              });

              SubSection("Best Practices", () => {
                SubSubSection("1. Batch Multiple Updates", () => {
                  CodeBlock(`import { batch } from "fia";

batch(() => {
  state.name = "Alice";
  state.age = 30;
  state.active = true;
}); // Triggers one effect run`);
                });

                SubSubSection("2. Use peek() for Non-Reactive Reads", () => {
                  CodeBlock(`const count = $(Mut(0));
const threshold = $(10);

$e(() => {
  // Only subscribes to count, not threshold
  if (count.value > threshold.peek()) {
    console.log("Threshold exceeded!");
  }
});`);
                });

                SubSubSection("3. Memoize Expensive Computations", () => {
                  CodeBlock(`// Bad: Re-computes on every access
const doubled = count.value * 2;

// Good: Computed once, cached until count changes
const doubled = $(() => count.value * 2);`);
                });
              });
            },
          );

          Section(
            () => i18n.value.docs.examples.title,
            "examples",
            () => {
              SubSection("🟢 Beginner", () => {
                SubSubSection("1. Hello World", () => {
                  Paragraph("The simplest possible Fia code.");
                  CodeBlock(`h1("Hello, World!");`);
                });

                SubSubSection("2. Counter", () => {
                  Paragraph("Signals hold reactive state.");
                  CodeBlock(`const count = $(Mut(0));
button("+", () => count.value++);
p(count);`);
                });

                SubSubSection("3. Toggle", () => {
                  Paragraph(
                    "Computed signals derive values from other signals.",
                  );
                  CodeBlock(`const visible = $(Mut(true));
button("Toggle", () => visible.value = !visible.value);
Show(visible, () => p("Now you see me!"));`);
                });

                SubSubSection("4. Input Binding", () => {
                  Paragraph("Two-way binding is manual but explicit.");
                  CodeBlock(`const name = $(Mut(""));
input({ type: "text", oninput: (e) => name.value = e.currentTarget.value });
p($(() => \`Hello, \${name.value || "stranger"}!\`));`);
                });

                SubSubSection("5. List Rendering (Static)", () => {
                  Paragraph("For simple static lists, forEach works fine.");
                  CodeBlock(`const items = ["Apple", "Banana", "Cherry"];
ul(() => Each(items, li));`);
                });
              });

              SubSection("🟡 Intermediate", () => {
                SubSubSection("6. Reactive Store Counter", () => {
                  Paragraph("Objects passed to $() become reactive stores.");
                  CodeBlock(`const state = $(Mut({ count: 0 }));

div(() => {
  h1($(() => \`Count: \${state.count}\`));
  button("+", () => state.count++);
  button("-", () => state.count--);
});`);
                });

                SubSubSection("7. Conditional Classes", () => {
                  Paragraph("Computed signals work in class props too.");
                  CodeBlock(`const active = $(Mut(false));
button($(() => active.value ? "Deactivate" : "Activate"), () => active.value = !active.value);`);
                });

                SubSubSection("8. Form Handling", () => {
                  Paragraph("Reactive stores are perfect for forms.");
                  CodeBlock(`const formData = $(Mut({ email: "", password: "" }));

form({ onsubmit: (e) => { e.preventDefault(); console.log(formData); } }, () => {
  input({ type: "email", oninput: (e) => formData.email = e.currentTarget.value });
  input({ type: "password", oninput: (e) => formData.password = e.currentTarget.value });
  button("Submit", { type: "submit" });
});`);
                });

                SubSubSection("9. Computed Values", () => {
                  Paragraph("Track dependencies automatically.");
                  CodeBlock(`const state = $(Mut({ price: 100, quantity: 2 }));
const total = $(() => state.price * state.quantity);

div(() => {
  p($(() => \`Price: $\${state.price}\`));
  p($(() => \`Qty: \${state.quantity}\`));
  p($(() => \`Total: $\${total.value}\`));
  button("Add", () => state.quantity++);
});`);
                });

                SubSubSection("10. Dynamic Styling", () => {
                  Paragraph("Reactive styles allow theming.");
                  CodeBlock(`const theme = $(Mut("light"));

div({
  style: {
    background: $(() => theme.value === "dark" ? "#222" : "#fff"),
    color: $(() => theme.value === "dark" ? "#fff" : "#222"),
    padding: "2rem",
  }
}, () => {
  button("Toggle Theme", () => {
    theme.value = theme.value === "dark" ? "light" : "dark";
  });
});`);
                });
              });

              SubSection("🔴 Advanced", () => {
                SubSubSection(
                  "11. Control Flow Combo (Each + Show + Match)",
                  () => {
                    Paragraph(
                      "A complete task manager combining all control flow components:",
                    );
                    CodeBlock(`// Task manager example combining Each, Show, and Match
type Task = { id: number; text: string; completed: boolean };
type Filter = "all" | "active" | "completed";

const tasks = $(Mut<Task[]>([
  { id: 1, text: "Learn Fia", completed: true },
  { id: 2, text: "Build an app", completed: false },
  { id: 3, text: "Deploy to production", completed: false }
]));

const currentFilter = $(Mut<Filter>("all"));
const showCompleted = $(Mut(true));

// Computed: filtered tasks based on current filter and showCompleted toggle
const filteredTasks = $(() => {
  const filter = currentFilter.value;
  let result: typeof tasks = tasks;
  
  // Filter by completion status based on filter
  if (filter === "active") result = tasks.filter((t: Task) => !t.completed) as typeof tasks;
  else if (filter === "completed") result = tasks.filter((t: Task) => t.completed) as typeof tasks;
  
  // Additionally hide completed if showCompleted is false and filter is "all"
  if (filter === "all" && !showCompleted.value) {
    result = tasks.filter((t: Task) => !t.completed) as typeof tasks;
  }
  
  return result;
});

div({ style: { padding: "20px", maxWidth: "600px", margin: "0 auto" } }, () => {
  h2("Task Manager - Control Flow Demo");
  
  // Each: render filter buttons
  div({ style: { marginBottom: "20px", display: "flex", gap: "10px" } }, () => {
    const filters: Filter[] = ["all", "active", "completed"];
    Each(filters, (filter) => {
      button({
        textContent: filter.charAt(0).toUpperCase() + filter.slice(1),
        style: {
          padding: "8px 16px",
          background: $(() => currentFilter.value === filter ? "#4CAF50" : "#ddd"),
          color: $(() => currentFilter.value === filter ? "white" : "black"),
          border: "none",
          borderRadius: "4px",
          cursor: "pointer"
        },
        onclick: () => currentFilter.value = filter
      });
    });
  });
  
  // Toggle to show/hide completed tasks
  div({ style: { marginBottom: "20px" } }, () => {
    button({
      textContent: $(() => showCompleted.value ? "Hide Completed" : "Show Completed"),
      onclick: () => showCompleted.value = !showCompleted.value
    });
    
    // Show: conditionally display completed stats
    Show(showCompleted, () => {
      const completedCount = $(() => tasks.filter((t: Task) => t.completed).length);
      p({
        style: { marginTop: "10px", padding: "10px", background: "#e3f2fd", borderRadius: "4px" },
        textContent: $(() => \`Completed: \${completedCount.value} / \${tasks.length}\`)
      });
    });
  });
  
  // Match: display different messages based on filter
  div({ style: { marginBottom: "20px", padding: "10px", background: "#fff3cd", borderRadius: "4px" } }, () => {
    p({
      style: { margin: "0", fontWeight: "bold" },
      textContent: Match(currentFilter, {
        "all": () => "📋 Showing all tasks",
        "active": () => "⚡ Showing active tasks",
        "completed": () => "✅ Showing completed tasks",
        _: () => "Unknown filter"
      })
    });
  });
  
  // Each: render the filtered task list
  ul({ style: { listStyle: "none", padding: "0" } }, () => {
    // Show: display message when no tasks match filter
    Show(() => filteredTasks.value.length === 0, () => {
      li({
        style: { padding: "20px", textAlign: "center", color: "#999" },
        textContent: Match(currentFilter, {
          "all": () => "No tasks yet!",
          "active": () => "No active tasks!",
          "completed": () => "No completed tasks!",
          _: () => "No tasks"
        })
      });
    });
    
    Each(filteredTasks, (task: Task) => {
      const taskCompleted = $(Mut(task.completed));
      li({
        style: {
          padding: "12px",
          marginBottom: "8px",
          background: $(() => taskCompleted.value ? "#f1f8f4" : "#fff"),
          border: "1px solid #ddd",
          borderRadius: "4px",
          display: "flex",
          alignItems: "center",
          gap: "12px"
        }
      }, () => {
        // Checkbox
        button({
          textContent: $(() => taskCompleted.value ? "✓" : "○"),
          style: {
            width: "24px",
            height: "24px",
            border: "2px solid #4CAF50",
            borderRadius: "50%",
            background: $(() => taskCompleted.value ? "#4CAF50" : "white"),
            color: "white",
            cursor: "pointer",
            fontSize: "14px"
          },
          onclick: () => {
            taskCompleted.value = !taskCompleted.value;
            task.completed = taskCompleted.value;
          }
        });
        
        // Task text
        p({
          style: {
            margin: "0",
            flex: "1",
            textDecoration: $(() => taskCompleted.value ? "line-through" : "none"),
            color: $(() => taskCompleted.value ? "#999" : "#333")
          },
          textContent: task.text
        });
      });
    });
  });
  
  // Add new task button
  button({
    textContent: "Add Random Task",
    style: {
      marginTop: "20px",
      padding: "10px 20px",
      background: "#2196F3",
      color: "white",
      border: "none",
      borderRadius: "4px",
      cursor: "pointer"
    },
    onclick: () => {
      const newTask: Task = {
        id: Date.now(),
        text: \`Task \${tasks.length + 1}\`,
        completed: false
      };
      tasks.push(newTask);
    }
  });
});`);
                  },
                );

                SubSubSection("12. Todo App", () => {
                  Paragraph("A complete todo app using Each.");
                  CodeBlock(`const todos = $(Mut({ items: [] as string[], input: "" }));

div(() => {
  input({
    type: "text",
    value: $(() => todos.input),
    oninput: (e) => todos.input = e.currentTarget.value,
  });
  button("Add", () => {
      if (todos.input.trim()) {
        todos.items.push(todos.input);
        todos.input = "";
      }
    });
  ul(() => {
    Each(() => todos.items, (item, i) => {
      li(() => {
        span(item);
        button("×", () => todos.items.splice(i, 1));
      });
    });
  });
});`);
                });

                SubSubSection("12. Tabs Component", () => {
                  Paragraph("Track active index and conditionally render.");
                  CodeBlock(`const tabs = ["Home", "About", "Contact"];
const active = $(Mut(0));

div(() => {
  div({ class: "tabs" }, () => {
    tabs.forEach((tab, i) => {
      button(
        tab,
        { class: $(() => active.value === i ? "active" : "") },
        () => active.value = i
      );
    });
  });
  div({ class: "content" }, () => {
    // Match returns a signal, so we can use it directly in textContent!
    p(Match(() => active.value, {
        0: () => "Welcome to the Home page!",
        1: () => "About Fia Framework...",
        2: () => "Contact us at hello@fia.dev",
      })
    );
  });
});`);
                });

                SubSubSection("13. Async Data Fetching", () => {
                  Paragraph("Use Match for loading states.");
                  CodeBlock(`const state = $(Mut({
  status: "loading" as "loading" | "success" | "error",
  users: [] as string[]
}));

fetch("/api/users")
  .then(r => r.json())
  .then(users => {
    state.users = users;
    state.status = "success";
  })
  .catch(() => state.status = "error");

div(() => {
  Match(() => state.status, {
    loading: () => p("Loading..."),
    error: () => p("Failed to load users"),
    success: () => ul(() => Each(() => state.users, u => li(u))),
  });
});`);
                });

                SubSubSection("14. Modal Dialog", () => {
                  Paragraph("Modal patterns with explicit types.");
                  CodeBlock(`const modal = $(Mut({ open: false, title: "" }));

function openModal(title: string) {
  modal.title = title;
  modal.open = true;
}

button("Open Modal", () => openModal("Hello!"));

div({
  class: "modal-backdrop",
  style: { display: $(() => modal.open ? "flex" : "none") },
  onclick: () => modal.open = false,
}, () => {
  div({
    class: "modal",
    onclick: (e) => e.stopPropagation(),
  }, () => {
    h2($(() => modal.title));
    button("Close", () => modal.open = false);
  });
});`);
                });
              });
            },
          );
        },
      ); // Close main content div
    },
  ); // Close docs container
