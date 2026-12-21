import { $, $e, Mut, tryCatch, unwrapOr } from "fia";

type Theme = "light" | "dark";
const KEY = "fia-theme";

/** localStorage throws when the browser blocks storage; the theme then just isn't remembered */
const stored = (): string | null => unwrapOr(tryCatch(() => localStorage.getItem(KEY)), null);

const initial = (): Theme => {
  const saved = stored();
  if (saved === "light" || saved === "dark") return saved;
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
};

export const theme = $(Mut<Theme>(initial()));

export function startTheme() {
  $e(() => {
    document.documentElement.dataset["theme"] = theme.value;
  });
}

export function toggleTheme() {
  theme.value = theme.value === "dark" ? "light" : "dark";
  const saved = tryCatch(() => localStorage.setItem(KEY, theme.value));
  if (!saved.ok) {
    // Storage blocked: the choice lasts for this page only
  }
}
