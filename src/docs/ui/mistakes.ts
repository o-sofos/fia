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
  {
    title: "An icon without a name",
    body: "A screen reader says “button”, and not what it does.",
    source: `const close = (): void => {}; // @hide
button({ onclick: close }, () => { // ❌ W203
  span("×", { ariaHidden: true });
});`,
    by: "fia-analyzer",
    error: "button() has no name.",
    fix: "Name it with ariaLabel.",
    fixed: `const close = (): void => {}; // @hide
button({ ariaLabel: "Close", onclick: close }, () => {
  span("×", { ariaHidden: true });
});`,
  },
  {
    title: "Text too pale to read",
    body: "Light grey on white disappears for many people, and for everyone in the sun.",
    source: `p("Sold out", { // ❌ W224
  style: { color: "#aaaaaa", backgroundColor: "#ffffff" },
});`,
    by: "fia-analyzer",
    error: "The contrast is 2.32:1. Text needs at least 4.5:1.",
    fix: "Darken the text.",
    fixed: `p("Sold out", {
  style: { color: "#595959", backgroundColor: "#ffffff" },
});`,
  },
  {
    title: "A video without captions",
    body: "Someone who can't hear it misses what is said.",
    source: `video({ src: "talk.mp4", controls: true }); // ❌ W225`,
    by: "fia-analyzer",
    error: "video() has no captions.",
    fix: "Add a captions track.",
    fixed: `video({ src: "talk.mp4", controls: true }, () => {
  track({ kind: "captions", src: "talk.vtt", srclang: "en", label: "English" });
});`,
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

/** Code that type-checks and still misbehaves */
export const SURPRISES: readonly Mistake[] = [
  {
    title: "A failure nobody handles",
    body: "Saving can fail. Here, the person using the page would never know.",
    source: `declare function save(): Promise<import("fia").Result<void, "offline">>; // @hide
button("Save", () => {
  save(); // ❌ W109
});`,
    by: "fia-analyzer",
    error: "save() can fail, and nothing checks whether it did.",
    fix: "Check the result.",
    fixed: `declare function save(): Promise<import("fia").Result<void, "offline">>; // @hide
button("Save", async () => {
  const saved = await save();
  if (!saved.ok) alert("Not saved. Try again.");
});`,
  },
  {
    title: "An error shown as data",
    body: "When the server fails, fetch() still hands over its answer. Here, the page takes the error message for the user.",
    source: `const user = resource((signal) =>
  fetch("/api/me", { signal }).then((r) => r.json()) // ❌ W126
);`,
    by: "fia-analyzer",
    error: "fetch() gives a 500 as a normal answer, and its json() can be anything.",
    fix: "Use fetchJson, and say what a user looks like.",
    fixed: `declare const isUser: (value: unknown) => value is { name: string }; // @hide
const user = resource((signal) =>
  fetchJson("/api/me", isUser, { signal })
);`,
  },
  {
    title: "A button that also sends the form",
    body: "In HTML, a button in a form submits it unless you say otherwise.",
    source: `const sendOrder = (e: SubmitEvent): void => e.preventDefault(); // @hide
const addItem = (): void => {}; // @hide
form({ onsubmit: sendOrder }, () => {
  button("Add an item", addItem); // ❌ W120
  button("Order", { type: "submit" });
});`,
    by: "fia-analyzer",
    error: "button() runs its click handler and also submits the form.",
    fix: 'Add type: "button".',
    fixed: `const addItem = (): void => {}; // @hide
button("Add an item", { type: "button" }, addItem);`,
  },
  {
    title: "A listener that stays behind",
    body: "The menu goes away, but its listener doesn't. Every new menu adds one more.",
    source: `const onKey = (): void => {}; // @hide
const Menu = () => {
  document.addEventListener("keydown", onKey); // ❌ W121
  nav(() => a("/", "Home"));
};`,
    by: "fia-analyzer",
    error: "This listener stays after the component is removed.",
    fix: "Remove it with the component.",
    fixed: `const onKey = (): void => {}; // @hide
document.addEventListener("keydown", onKey);
onCleanup(() => document.removeEventListener("keydown", onKey));`,
  },
  {
    title: "A list that does extra work",
    body: "The chosen team is looked up again for every person.",
    source: `const people = $([{ name: "Ada", team: 1 }, { name: "Alan", team: 2 }]); // @hide
const team = $(Mut(1)); // @hide
const members = $(() =>
  people.filter((person) => person.team === team.value) // ❌ P302
);`,
    by: "fia-analyzer",
    error: "team.value is read once per person, and never changes in between.",
    fix: "Read it once, before the loop.",
    fixed: `const people = $([{ name: "Ada", team: 1 }, { name: "Alan", team: 2 }]); // @hide
const team = $(Mut(1)); // @hide
const members = $(() => {
  const chosen = team.value;
  return people.filter((person) => person.team === chosen);
});`,
  },
];

/** What the types work out from code without annotations */
export const INFERRED: readonly Mistake[] = [
  {
    title: "An event knows its element",
    body: "The handler is on an input, so e.currentTarget is that input, with a value.",
    source: `input({
  ariaLabel: "Search",
  oninput: (e) => {
    // @ts-expect-error
    console.log(e.currentTarget.valeu);
  },
});`,
    by: "TypeScript",
    error: "valeu does not exist on HTMLInputElement.",
    fix: "Did you mean value?",
    fixed: `input({ // @hide
  ariaLabel: "Search", // @hide
  oninput: (e) => { // @hide
console.log(e.currentTarget.value);
  }, // @hide
}); // @hide`,
  },
  {
    title: "One prop decides the others",
    body: "A number field has a highest value. A checkbox doesn't.",
    source: `input({ type: "number", ariaLabel: "Guests", max: 8 });

// @ts-expect-error
input({ type: "checkbox", ariaLabel: "Pets", max: 8 });`,
    by: "TypeScript",
    error: "A checkbox takes no max.",
    fix: "Remove it.",
    fixed: `input({ type: "checkbox", ariaLabel: "Pets" });`,
  },
  {
    title: "A role decides them too",
    body: "A switch is checked or not. Only a toggle button is pressed.",
    source: `const isOn = $(Mut(false)); // @hide
button("Bold", { ariaPressed: isOn });

// @ts-expect-error
button("Dark", { role: "switch", ariaPressed: isOn });`,
    by: "TypeScript",
    error: "A switch takes no ariaPressed.",
    fix: "Use ariaChecked.",
    fixed: `const isOn = $(Mut(false)); // @hide
button("Dark", { role: "switch", ariaChecked: isOn });`,
  },
  {
    title: "State changes only where you allow it",
    body: "You name what may change, here the score. The rest is read-only.",
    source: `const player = $({ name: "Ada", score: 0 }, "score");

player.score++;
// @ts-expect-error
player.name = "Grace";`,
    by: "TypeScript",
    error: "name is a read-only property.",
    fix: "If it should change, name it too.",
    fixed: `const player = $({ name: "Ada", score: 0 }, "name", "score");`,
  },
  {
    title: "Each case knows its own data",
    body: "A sent order has a day, and a lost one has a reason. Forget a case, and that is an error too.",
    source: `declare const order: Signal<{ status: "sent"; day: string } | { status: "lost"; reason: string }>; // @hide
Match(order, "status", {
  sent: (o) => p(\`Arrives \${o.value.day}\`),
  // @ts-expect-error
  lost: (o) => p(\`Lost: \${o.value.day}\`),
});`,
    by: "TypeScript",
    error: "A lost order has no day.",
    fix: "Show the reason.",
    fixed: `declare const order: Signal<{ status: "sent"; day: string } | { status: "lost"; reason: string }>; // @hide
Match(order, "status", { // @hide
  sent: (o) => p(\`Arrives \${o.value.day}\`), // @hide
lost: (o) => p(\`Lost: \${o.value.reason}\`),
}); // @hide`,
  },
  {
    title: "A request knows how it can fail",
    body: "No connection, an error status, too much time: each failure has its own type, down to the status code.",
    source: `const saved = await fetchOk("/api/save", { method: "POST" });

if (!saved.ok && saved.error.kind === "status") {
  // @ts-expect-error
  if (saved.error.status === 440) alert("Sign in again.");
}`,
    by: "TypeScript",
    error: "440 is not an HTTP status.",
    fix: "Use 401.",
    fixed: `const saved = await fetchOk("/api/save", { method: "POST" }); // @hide
if (!saved.ok && saved.error.kind === "status") { // @hide
if (saved.error.status === 401) alert("Sign in again.");
} // @hide`,
  },
  {
    title: "A list knows its items",
    body: "The types come from the data itself, all the way into the row.",
    source: `const cart = $([{ name: "Tea", price: 4 }]);

ul(() => {
  // @ts-expect-error
  Each(cart, (item) => li(item.nmae));
});`,
    by: "TypeScript",
    error: "nmae does not exist on the item.",
    fix: "Use name.",
    fixed: `const cart = $([{ name: "Tea", price: 4 }]); // @hide
ul(() => { // @hide
Each(cart, (item) => li(item.name));
}); // @hide`,
  },
];

export const MISTAKES: readonly Mistake[] = [NEVER_UPDATES, WRONG_PARENT, ...SURPRISES, ...BARRIERS, ...INFERRED];
