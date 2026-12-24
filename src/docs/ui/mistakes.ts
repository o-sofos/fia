/**
 * The landing page's mistakes. `check:docs` compiles each one like a docs
 * sample: the line under `@ts-expect-error`, or the line marked `❌ W###`,
 * must really fail. The site hides both markers and underlines the line.
 */

export interface Mistake {
  /** What you did, as a list item */
  readonly title: string;
  readonly source: string;
  /** Who reports it */
  readonly by: "TypeScript" | "fia/check";
  /** The first sentence of the real message */
  readonly error: string;
  readonly href: string;
}

export const MISTAKES: readonly [Mistake, ...Mistake[]] = [
  {
    title: "Change read-only state",
    source: `const user = $({ name: "Ada", role: "admin" });

// @ts-expect-error
user.role = "owner";`,
    by: "TypeScript",
    error: "Cannot assign to 'role' because it is a read-only property.",
    href: "#/guide/stores",
  },
  {
    title: "Forget a case",
    source: `const status = $(Mut<"loading" | "ready" | "failed">("loading"));

// @ts-expect-error
Match(() => status.value, {
  loading: () => p("Loading…"),
  ready: () => p("Here you go"),
});`,
    by: "TypeScript",
    error: "Property 'failed' is missing.",
    href: "#/guide/control-flow",
  },
  {
    title: "Ignore a failure",
    source: `function save(draft: string) {
  tryCatch(() => localStorage.setItem("draft", draft)); // ❌ W109
}`,
    by: "fia/check",
    error: "The Result returned by tryCatch(…) is discarded without checking `ok`.",
    href: "#/errors#w109",
  },
  {
    title: "Leave out alt text",
    source: `// @ts-expect-error
img({ src: "team.jpg" });`,
    by: "TypeScript",
    error: "Property 'alt' is missing in type '{ src: string; }'.",
    href: "#/guide/accessibility",
  },
  {
    title: "Put a button in a link",
    source: `a({ href: "#/cart" }, () => {
  span("Your cart");
  button("Remove", () => {}); // ❌ W223
});`,
    by: "fia/check",
    error: "button() is interactive and cannot be nested inside <a>: keyboards and screen readers cannot reach nested controls reliably.",
    href: "#/errors#w223",
  },
  {
    title: "Make an effect trigger itself",
    source: `const total = $(Mut(0));

$e(() => {
  total.value = total.value + 1; // ❌ W106
});`,
    by: "fia/check",
    error: "This effect writes total and reads it in the same run, so it re-runs itself.",
    href: "#/errors#w106",
  },
];
