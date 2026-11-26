import { expect, test } from "bun:test";
import {
  appendHistory,
  clearHistory,
  loadHistory,
  type HistoryEntry,
  type HistoryStorage,
} from "./history";

function memoryStorage(initial: Record<string, string> = {}): HistoryStorage {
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

function entry(partial: Partial<HistoryEntry> & Pick<HistoryEntry, "id" | "result">): HistoryEntry {
  return {
    at: partial.at ?? "2026-11-26T00:00:00.000Z",
    mode: partial.mode ?? "coin",
    id: partial.id,
    result: partial.result,
  };
}

test("loadHistory returns empty array when missing", () => {
  expect(loadHistory(memoryStorage())).toEqual([]);
});

test("appendHistory prepends and persists", () => {
  const storage = memoryStorage();
  appendHistory(storage, entry({ id: "1", result: "heads" }));
  appendHistory(storage, entry({ id: "2", result: "tails" }));
  const loaded = loadHistory(storage);
  expect(loaded.map((e) => e.id)).toEqual(["2", "1"]);
});

test("appendHistory caps at 20", () => {
  const storage = memoryStorage();
  for (let i = 0; i < 25; i++) {
    appendHistory(storage, entry({ id: String(i), result: String(i) }));
  }
  const loaded = loadHistory(storage);
  expect(loaded).toHaveLength(20);
  expect(loaded[0]?.id).toBe("24");
  expect(loaded[19]?.id).toBe("5");
});

test("clearHistory empties storage", () => {
  const storage = memoryStorage();
  appendHistory(storage, entry({ id: "1", result: "x" }));
  clearHistory(storage);
  expect(loadHistory(storage)).toEqual([]);
});

test("loadHistory ignores corrupt JSON", () => {
  const storage = memoryStorage({ "randyrand.history": "{not-json" });
  expect(loadHistory(storage)).toEqual([]);
});
