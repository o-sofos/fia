/**
 * 04_contact.ts
 *
 * Difficulty: Advanced
 * Concept: Reactivity & Forms
 *
 * Concepts:
 * 1. Signals: Creating reactive state `const email = $("")`
 * 2. Two-way Binding: Updating state from input events
 * 3. Conditional Rendering: Showing Success message vs Form
 * 4. Events: Handling `onsubmit`
 */

import { $, div, form, input, button, label, p, h2, textarea, mount, Mut, Show, query } from "../core/mod";

export function Contact() {
  const email = $(Mut(""));
  const message = $(Mut(""));
  const sent = $(Mut(false));

  div({
    style: {
      padding: "4rem 2rem",
      textAlign: "center",
      background: "#f9f9f9",
      minHeight: "400px",
      display: "flex",
      alignItems: "center",
      justifyContent: "center"
    }
  }, () => {
    // Show swaps the form for the message, and back, when sent changes
    Show(sent, {
      then: () => {
        div({
          style: {
            color: "#1a7f42",
            fontSize: "1.2rem",
            padding: "2rem",
            background: "#fff",
            borderRadius: "8px",
            boxShadow: "0 4px 6px rgba(0,0,0,0.1)"
          }
        }, () => {
          const heading = h2("Message Sent! 🚀", { tabIndex: -1, style: { margin: "0 0 1rem 0" } });
          queueMicrotask(() => heading.focus()); // the form had focus, and is gone
          p("Thanks so much. We'll be in touch soon.");
          button("Send another", {
            style: {
              marginTop: "1rem",
              padding: "0.5rem 1rem",
              border: "1px solid #767676",
              background: "white",
              borderRadius: "4px",
              cursor: "pointer"
            }
          }, () => {
            sent.value = false;
            const field = query("input#contact-email"); // this button is gone: go on where the form starts
            if (field.ok) field.value.focus();
          });
        });
      },
      else: () => {
        form({
          style: {
            width: "100%",
            maxWidth: "400px",
            display: "flex",
            flexDirection: "column",
            gap: "1rem",
            textAlign: "left"
          },
          onsubmit: (e) => {
            e.preventDefault();
            console.log("Sending:", email.value, message.value);
            sent.value = true;
            email.value = "";
            message.value = "";
          }
        }, () => {
          h2("Contact Us", { style: { textAlign: "center", marginBottom: "1rem" } });

          div({ style: { display: "flex", flexDirection: "column", gap: "0.5rem" } }, () => {
            label("Email", { htmlFor: "contact-email", style: { margin: "0", fontSize: "0.9rem", fontWeight: "bold" } });
            input({
              id: "contact-email",
              type: "email",
              autocomplete: "email",
              placeholder: "hello@example.com",
              value: email, // bound: clears when the form resets email
              oninput: (e) => email.value = (e.currentTarget as HTMLInputElement).value, // Update signal
              style: { padding: "0.8rem", borderRadius: "4px", border: "1px solid #767676", fontSize: "1rem" }
            });
          });

          div({ style: { display: "flex", flexDirection: "column", gap: "0.5rem" } }, () => {
            label("Message", { htmlFor: "contact-message", style: { margin: "0", fontSize: "0.9rem", fontWeight: "bold" } });
            textarea({
              id: "contact-message",
              placeholder: "How can we help?",
              value: message,
              oninput: (e) => message.value = (e.currentTarget as HTMLTextAreaElement).value,
              style: { padding: "0.8rem", borderRadius: "4px", border: "1px solid #767676", minHeight: "100px", fontFamily: "inherit", fontSize: "1rem" }
            });
          });

          button("Send Message", {
            type: "submit",
            style: {
              padding: "1rem",
              background: "#222",
              color: "#fff",
              border: "none",
              borderRadius: "4px",
              cursor: "pointer",
              fontWeight: "bold",
              fontSize: "1rem",
              marginTop: "1rem"
            }
          });

          // Reactive preview
          p($((): string => email.value ? `Replying to: ${email.value}` : ""), {
            style: { fontSize: "0.8rem", color: "#666", textAlign: "center", minHeight: "1.2em" }
          });
        });
      },
    });
  });
}

if (import.meta.main) mount(() => div(Contact));
