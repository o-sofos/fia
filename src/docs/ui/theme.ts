import { $, $e, Mut } from "fia";

type Theme = "light" | "dark";
const KEY = "fia-theme";

const initial = (): Theme => {
  const saved = localStorage.getItem(KEY);
  if (saved === "light" || saved === "dark") return saved;
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
};

export const theme = $(Mut<Theme>(initial()));

export function startTheme() {
  $e(() => {
    document.documentElement.dataset.theme = theme.value;
  });
}

export function toggleTheme() {
  theme.value = theme.value === "dark" ? "light" : "dark";
  localStorage.setItem(KEY, theme.value);
}
