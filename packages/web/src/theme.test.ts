import { expect, test } from "bun:test";
import {
  getStoredTheme,
  nextTheme,
  resolveTheme,
  setStoredTheme,
  toggleTheme,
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

test("stored festive theme is kept", () => {
  const storage = memoryStorage({ "randyrand.theme": "festive" });
  expect(getStoredTheme(storage)).toBe("festive");
  expect(resolveTheme(storage, "light")).toBe("festive");
});

test("unknown stored theme is ignored", () => {
  expect(getStoredTheme(memoryStorage({ "randyrand.theme": "neon" }))).toBeNull();
});

test("theme cycle is light, dark, festive, light", () => {
  expect(nextTheme("light")).toBe("dark");
  expect(nextTheme("dark")).toBe("festive");
  expect(nextTheme("festive")).toBe("light");
});

test("toggleTheme saves and returns the next theme", () => {
  const storage = memoryStorage();
  expect(toggleTheme(storage, "light")).toBe("dark");
  expect(getStoredTheme(storage)).toBe("dark");
  expect(toggleTheme(storage, "dark")).toBe("festive");
  expect(getStoredTheme(storage)).toBe("festive");
  expect(toggleTheme(storage, "festive")).toBe("light");
  expect(getStoredTheme(storage)).toBe("light");
});
