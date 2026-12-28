/**
 * 01_hero.ts
 *
 * Difficulty: Easy
 * Concept: Layout & Styling (static)
 *
 * This example demonstrates:
 * 1. Creating elements with factory functions (section, h1, p, button)
 * 2. Passing styles and attributes via the props object
 * 3. Nesting elements (children)
 */

import { div, section, h1, p, button } from "../core/elements/elements";
import { mount } from "../core/mod";

export function Hero() {
  section(
    {
      style: {
        padding: "4rem 2rem",
        textAlign: "center",
        fontFamily: "system-ui, sans-serif",
        backgroundColor: "#f9f9f9",
      },
    },
    () => {
      h1("Build Faster with Fia", {
        style: {
          fontSize: "3.5rem",
          marginBottom: "1rem",
          color: "#1a1a1a",
        },
      });

      p("The type-safe framework for modern web apps. No JSX. No VDOM. Just JavaScript.", {
        style: {
          fontSize: "1.25rem",
          color: "#666",
          marginBottom: "2rem",
          maxWidth: "600px",
          margin: "0 auto 2rem auto",
        },
      });

      div(
        {
          style: {
            display: "flex",
            gap: "1rem",
            justifyContent: "center",
          },
        },
        () => {
          button("Get Started", {
            onclick: () => { location.hash = "features"; },
            style: {
              padding: "0.8rem 1.5rem",
              background: "#222",
              color: "#fff",
              border: "none",
              borderRadius: "6px",
              fontWeight: "600",
              cursor: "pointer",
            },
          });

          button("Documentation", {
            onclick: () => { location.assign("https://o-sofos.github.io/fia/"); },
            style: {
              padding: "0.8rem 1.5rem",
              background: "white",
              border: "1px solid #ccc",
              color: "#333",
              borderRadius: "6px",
              fontWeight: "600",
              cursor: "pointer",
            },
          });
        },
      );
    },
  );
}

// Only run if executed directly
if (import.meta.main) mount(() => div(Hero));
