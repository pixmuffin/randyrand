export type HistoryMode =
  | "number"
  | "list"
  | "bool"
  | "coin"
  | "dice"
  | "raffle";

export type HistoryEntry = {
  id: string;
  at: string;
  mode: HistoryMode;
  result: string;
  receiptHash?: string;
  raffleSessionId?: string;
};

export type HistoryGroup =
  | { kind: "single"; entry: HistoryEntry }
  | { kind: "raffle"; sessionId: string; entries: HistoryEntry[] };

export type HistoryStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export const HISTORY_KEY = "randyrand.history";
export const HISTORY_LIMIT = 20;

export function loadHistory(storage: HistoryStorage): HistoryEntry[] {
  const raw = storage.getItem(HISTORY_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isHistoryEntry);
  } catch {
    return [];
  }
}

function isHistoryEntry(value: unknown): value is HistoryEntry {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  const receiptOk =
    v.receiptHash === undefined || typeof v.receiptHash === "string";
  const sessionOk =
    v.raffleSessionId === undefined || typeof v.raffleSessionId === "string";
  return (
    typeof v.id === "string" &&
    typeof v.at === "string" &&
    typeof v.result === "string" &&
    receiptOk &&
    sessionOk &&
    (v.mode === "number" ||
      v.mode === "list" ||
      v.mode === "bool" ||
      v.mode === "coin" ||
      v.mode === "dice" ||
      v.mode === "raffle")
  );
}

export function appendHistory(
  storage: HistoryStorage,
  entry: HistoryEntry,
): HistoryEntry[] {
  const next = [entry, ...loadHistory(storage)].slice(0, HISTORY_LIMIT);
  storage.setItem(HISTORY_KEY, JSON.stringify(next));
  return next;
}

export function clearHistory(storage: HistoryStorage): void {
  storage.removeItem(HISTORY_KEY);
}

export function groupHistory(entries: HistoryEntry[]): HistoryGroup[] {
  const used = new Set<string>();
  const groups: HistoryGroup[] = [];
  for (const entry of entries) {
    if (used.has(entry.id)) continue;
    if (entry.mode === "raffle" && entry.raffleSessionId) {
      const sessionEntries = entries.filter(
        (item) =>
          item.mode === "raffle" &&
          item.raffleSessionId === entry.raffleSessionId,
      );
      for (const item of sessionEntries) used.add(item.id);
      groups.push({
        kind: "raffle",
        sessionId: entry.raffleSessionId,
        entries: sessionEntries,
      });
      continue;
    }
    used.add(entry.id);
    groups.push({ kind: "single", entry });
  }
  return groups;
}
