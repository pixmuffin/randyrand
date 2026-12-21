import type { ReceiptStore, StoredReceipt } from "./store";

type D1Like = {
  prepare(sql: string): {
    bind(...args: unknown[]): {
      run(): Promise<unknown>;
      first<T>(): Promise<T | null>;
    };
  };
};

export function createD1Store(db: D1Like): ReceiptStore {
  return {
    async put(receipt: StoredReceipt) {
      await db
        .prepare(
          "INSERT INTO receipts (hash, payload, signature, key_id, issued_at, expires_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(hash) DO NOTHING",
        )
        .bind(
          receipt.hash,
          receipt.payload,
          receipt.signature,
          receipt.keyId,
          receipt.issuedAt,
          receipt.expiresAt,
        )
        .run();
    },
    async get(hash: string) {
      const row = await db
        .prepare(
          "SELECT hash, payload, signature, key_id, issued_at, expires_at FROM receipts WHERE hash = ?",
        )
        .bind(hash)
        .first<{
          hash: string;
          payload: string;
          signature: string;
          key_id: string;
          issued_at: string;
          expires_at: string;
        }>();
      if (!row) return null;
      return {
        hash: row.hash,
        payload: row.payload,
        signature: row.signature,
        keyId: row.key_id,
        issuedAt: row.issued_at,
        expiresAt: row.expires_at,
      };
    },
    async deleteExpired(nowIso: string, limit: number) {
      await db
        .prepare(
          "DELETE FROM receipts WHERE hash IN (SELECT hash FROM receipts WHERE expires_at < ? LIMIT ?)",
        )
        .bind(nowIso, limit)
        .run();
      return 0;
    },
  };
}