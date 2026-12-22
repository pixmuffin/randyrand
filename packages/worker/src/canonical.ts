export type DrawMode = "number" | "list" | "bool" | "coin" | "dice" | "raffle";

export type ReceiptBody = {
  v: 1;
  keyId: string;
  mode: DrawMode;
  inputs: Record<string, unknown>;
  result: unknown;
  issuedAt: string;
  expiresAt: string;
};

export type RaffleOrderEntry = {
  draw: number;
  name: string;
  checkCode?: string;
  prize?: string;
};

export type RaffleDrawReceipt = {
  v: 2;
  kind: "draw";
  keyId: string;
  mode: "raffle";
  inputs: { tickets: string[]; prizes: string[] };
  result: { item: string; index: number; prize?: string };
  order: RaffleOrderEntry[];
  issuedAt: string;
  expiresAt: string;
};

export type SessionReceipt = {
  v: 2;
  kind: "session";
  keyId: string;
  issuedAt: string;
  expiresAt: string;
  order: Array<RaffleOrderEntry & { checkCode: string }>;
};

export type StoredBody = ReceiptBody | RaffleDrawReceipt | SessionReceipt;

export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortValue(value));
}

function sortValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortValue);
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(obj).sort()) {
      out[key] = sortValue(obj[key]);
    }
    return out;
  }
  return value;
}

export async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
