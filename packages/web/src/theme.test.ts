import { expect, test } from "bun:test";
import {
  getStoredTheme,
  resolveTheme,
  setStoredTheme,
  type ThemeStorage,
} from "./theme";

function memoryStorage(initial: Record<string, string> = {}): ThemeStorage {
  const map = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key, value) {
      map.set(key, value);
    },
    removeItem(key) {
      map.delete(key);
    },
  };
}

test("resolveTheme uses system when no override", () => {
  expect(resolveTheme(memoryStorage(), "dark")).toBe("dark");
  expect(resolveTheme(memoryStorage(), "light")).toBe("light");
});

test("resolveTheme honors stored override", () => {
  const storage = memoryStorage({ "randyrand.theme": "dark" });
  expect(resolveTheme(storage, "light")).toBe("dark");
});

test("setStoredTheme and getStoredTheme round-trip", () => {
  const storage = memoryStorage();
  setStoredTheme(storage, "light");
  expect(getStoredTheme(storage)).toBe("light");
  setStoredTheme(storage, "dark");
  expect(getStoredTheme(storage)).toBe("dark");
});
