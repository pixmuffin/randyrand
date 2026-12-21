import { expect, test } from "bun:test";
import {
  appendHistory,
  clearHistory,
  groupHistory,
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

test("appendHistory stores raffle mode and receiptHash", () => {
  const storage = memoryStorage();
  appendHistory(storage, {
    id: "1",
    at: "2026-12-21T00:00:00.000Z",
    mode: "raffle",
    result: "ann",
    receiptHash: "a".repeat(64),
  });
  expect(loadHistory(storage)[0]?.receiptHash).toBe("a".repeat(64));
  expect(loadHistory(storage)[0]?.mode).toBe("raffle");
});

test("appendHistory stores raffleSessionId", () => {
  const storage = memoryStorage();
  appendHistory(storage, {
    id: "1",
    at: "2026-12-21T00:00:00.000Z",
    mode: "raffle",
    result: "ann",
    receiptHash: "a".repeat(64),
    raffleSessionId: "session-1",
  });
  expect(loadHistory(storage)[0]?.raffleSessionId).toBe("session-1");
});

test("groupHistory keeps raffle draws from one session together", () => {
  const groups = groupHistory([
    {
      id: "3",
      at: "2026-12-21T00:02:00.000Z",
      mode: "coin",
      result: "heads",
    },
    {
      id: "2",
      at: "2026-12-21T00:01:00.000Z",
      mode: "raffle",
      result: "bob",
      raffleSessionId: "s1",
    },
    {
      id: "1",
      at: "2026-12-21T00:00:00.000Z",
      mode: "raffle",
      result: "ann",
      raffleSessionId: "s1",
    },
  ]);
  expect(groups).toEqual([
    {
      kind: "single",
      entry: {
        id: "3",
        at: "2026-12-21T00:02:00.000Z",
        mode: "coin",
        result: "heads",
      },
    },
    {
      kind: "raffle",
      sessionId: "s1",
      entries: [
        {
          id: "2",
          at: "2026-12-21T00:01:00.000Z",
          mode: "raffle",
          result: "bob",
          raffleSessionId: "s1",
        },
        {
          id: "1",
          at: "2026-12-21T00:00:00.000Z",
          mode: "raffle",
          result: "ann",
          raffleSessionId: "s1",
        },
      ],
    },
  ]);
});

test("groupHistory starts a new group when the session id changes", () => {
  const groups = groupHistory([
    {
      id: "2",
      at: "2026-12-21T00:01:00.000Z",
      mode: "raffle",
      result: "cam",
      raffleSessionId: "s2",
    },
    {
      id: "1",
      at: "2026-12-21T00:00:00.000Z",
      mode: "raffle",
      result: "ann",
      raffleSessionId: "s1",
    },
  ]);
  expect(groups.map((g) => g.kind)).toEqual(["raffle", "raffle"]);
  expect(groups[0]).toMatchObject({ sessionId: "s2" });
  expect(groups[1]).toMatchObject({ sessionId: "s1" });
});

test("groupHistory leaves raffle rows without a session id as singles", () => {
  const groups = groupHistory([
    {
      id: "1",
      at: "2026-12-21T00:00:00.000Z",
      mode: "raffle",
      result: "ann",
    },
  ]);
  expect(groups).toEqual([
    {
      kind: "single",
      entry: {
        id: "1",
        at: "2026-12-21T00:00:00.000Z",
        mode: "raffle",
        result: "ann",
      },
    },
  ]);
});
