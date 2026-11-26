export type HistoryMode = "number" | "list" | "bool" | "coin" | "dice";

export type HistoryEntry = {
  id: string;
  at: string;
  mode: HistoryMode;
  result: string;
};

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
  return (
    typeof v.id === "string" &&
    typeof v.at === "string" &&
    typeof v.result === "string" &&
    (v.mode === "number" ||
      v.mode === "list" ||
      v.mode === "bool" ||
      v.mode === "coin" ||
      v.mode === "dice")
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
