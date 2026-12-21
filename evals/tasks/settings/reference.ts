import { $, $e, batch, button, div, h1, input, label, p, span, tryCatch } from "@fia/core";

interface Settings {
  fontSize: number;
  dark: boolean;
}

const KEY = "reader-settings";
const DEFAULTS: Settings = { fontSize: 16, dark: false };
const MIN = 12;
const MAX = 24;
const STEP = 2;
const PREVIEW = "The quick brown fox jumps over the lazy dog.";

const isSize = (v: unknown): v is number => typeof v === "number" && v >= MIN && v <= MAX && v % STEP === 0;

/** The saved settings, or the defaults when there are none or they aren't valid. */
function load(): Settings {
  const raw = localStorage.getItem(KEY);
  if (raw === null) return DEFAULTS;
  const parsed = tryCatch(() => JSON.parse(raw) as unknown);
  if (!parsed.ok) return DEFAULTS;
  const data = parsed.value;
  if (typeof data !== "object" || data === null || !("fontSize" in data) || !("dark" in data)) return DEFAULTS;
  const { fontSize, dark } = data;
  return isSize(fontSize) && typeof dark === "boolean" ? { fontSize, dark } : DEFAULTS;
}

export function App(): HTMLElement {
  // A copy: a store writes through to the object it wraps, and load() may return DEFAULTS
  const settings = $({ ...load() }, "fontSize", "dark");
  // Owned by the component: disposed with it
  $e(() => localStorage.setItem(KEY, JSON.stringify({ fontSize: settings.fontSize, dark: settings.dark })));

  return div(() => {
    h1("Reader settings");
    p($(() => `Font size: ${settings.fontSize}px`));
    button("Smaller", { disabled: $(() => settings.fontSize <= MIN) }, () => (settings.fontSize -= STEP));
    button("Larger", { disabled: $(() => settings.fontSize >= MAX) }, () => (settings.fontSize += STEP));
    label(() => {
      input({ type: "checkbox", checked: $(() => settings.dark), onchange: (e) => (settings.dark = e.currentTarget.checked) });
      span(" Dark mode");
    });
    p(PREVIEW, {
      style: { fontSize: $(() => `${settings.fontSize}px`) },
      class: $(() => (settings.dark ? "dark" : "")),
    });
    button("Reset", () =>
      batch(() => {
        settings.fontSize = DEFAULTS.fontSize;
        settings.dark = DEFAULTS.dark;
      }),
    );
  });
}
