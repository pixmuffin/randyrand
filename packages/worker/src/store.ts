export type StoredReceipt = {
  hash: string;
  payload: string;
  signature: string;
  keyId: string;
  issuedAt: string;
  expiresAt: string;
};

export type ReceiptStore = {
  put(receipt: StoredReceipt): Promise<void>;
  get(hash: string): Promise<StoredReceipt | null>;
  deleteExpired(nowIso: string, limit: number): Promise<number>;
};

export function createMemoryStore(): ReceiptStore {
  const map = new Map<string, StoredReceipt>();
  return {
    async put(receipt) {
      map.set(receipt.hash, receipt);
    },
    async get(hash) {
      return map.get(hash) ?? null;
    },
    async deleteExpired(nowIso, limit) {
      let deleted = 0;
      for (const [hash, receipt] of map) {
        if (deleted >= limit) break;
        if (receipt.expiresAt < nowIso) {
          map.delete(hash);
          deleted++;
        }
      }
      return deleted;
    },
  };
}