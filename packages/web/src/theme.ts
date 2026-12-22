export type Theme = "light" | "dark" | "festive";

export type ThemeStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export const THEME_KEY = "randyrand.theme";

export function getStoredTheme(storage: ThemeStorage): Theme | null {
  const raw = storage.getItem(THEME_KEY);
  if (raw === "light" || raw === "dark" || raw === "festive") return raw;
  return null;
}

export function setStoredTheme(storage: ThemeStorage, theme: Theme): void {
  storage.setItem(THEME_KEY, theme);
}

export function resolveTheme(
  storage: ThemeStorage,
  system: Theme,
): Theme {
  return getStoredTheme(storage) ?? system;
}

export function systemTheme(): "light" | "dark" {
  if (
    typeof matchMedia === "function" &&
    matchMedia("(prefers-color-scheme: dark)").matches
  ) {
    return "dark";
  }
  return "light";
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
}

export function nextTheme(current: Theme): Theme {
  if (current === "light") return "dark";
  if (current === "dark") return "festive";
  return "light";
}

export function toggleTheme(storage: ThemeStorage, current: Theme): Theme {
  const next = nextTheme(current);
  setStoredTheme(storage, next);
  return next;
}
