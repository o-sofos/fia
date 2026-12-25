/**
 * The landing page's mistakes. `check:docs` compiles each one like a docs
 * sample: the line under `@ts-expect-error`, or the line marked `❌ W###`,
 * must really fail. The site hides both markers, and lines ending in
 * `// @hide`, and underlines the line. `fixed` is compiled too, and must pass.
 */

export interface Mistake {
  /** What went wrong, for the person using the page */
  readonly title: string;
  readonly body: string;
  readonly source: string;
  /** Who reports it */
  readonly by: "TypeScript" | "fia-analyzer";
  /** The point of the real message, and the change it asks for */
  readonly error: string;
  readonly fix: string;
  /** The code after that change */
  readonly fixed: string;
}

/** Things some people couldn't use */
export const BARRIERS: readonly Mistake[] = [
  {
    title: "A picture nobody described",
    body: "Someone who can't see it never learns what it shows.",
    source: `// @ts-expect-error
img({ src: "team.jpg" });`,
    by: "TypeScript",
    error: "alt is missing.",
    fix: "Say what the picture shows.",
    fixed: `img({ src: "team.jpg", alt: "The team on a hike" });`,
  },
  {
    title: "A field without a label",
    body: "A screen reader says “edit text”, and not what to type.",
    source: `input({ type: "email" }); // ❌ W205`,
    by: "fia-analyzer",
    error: "input() has no label.",
    fix: "Wrap it in label().",
    fixed: `label(() => {
  span("Email");
  input({ type: "email" });
});`,
  },
  {
    title: "A menu that needs a mouse",
    body: "Someone using a keyboard can't open it.",
    source: `const isOpen = $(Mut(false)); // @hide
const openMenu = (): void => { isOpen.value = true; }; // @hide
div({ onclick: openMenu }, () => { // ❌ W219
  p("Menu");
});`,
    by: "fia-analyzer",
    error: "The onclick on div() works only with a mouse.",
    fix: "Use button().",
    fixed: `const isOpen = $(Mut(false)); // @hide
const openMenu = (): void => { isOpen.value = true; }; // @hide
button("Menu", openMenu);`,
  },
];

/** The landing page's example with one word too many */
export const NEVER_UPDATES: Mistake = {
  title: "A number that never changes",
  body: "The value is read once, so the page keeps showing the first one.",
  source: `const count = $(Mut(0));

p(count.value); // ❌ W104
button("Add one", () => count.value++);`,
  by: "fia-analyzer",
  error: "p() shows its first value and never updates.",
  fix: "Pass the signal itself.",
  fixed: `const count = $(Mut(0)); // @hide
p(count);`,
};

/** An element in the wrong parent, two function calls away from it */
export const WRONG_PARENT: Mistake = {
  title: "It follows every function call",
  body: "In Fia, what you call inside an element goes inside it. fia-analyzer follows those calls in order, however many functions deep, and checks that elements end up under a parent that allows them.",
  source: `const Item = () => div("Milk");
const Items = () => Item();

ul(() => {
  Items(); // ❌ W114
});`,
  by: "fia-analyzer",
  error: "Items() → Item() → div(): <div> cannot be a direct child of <ul>.",
  fix: "Use li().",
  fixed: `const Item = () => li("Milk");
const Items = () => Item(); // @hide
ul(() => { Items(); }); // @hide`,
};

export const MISTAKES: readonly Mistake[] = [...BARRIERS, NEVER_UPDATES, WRONG_PARENT];
