import { expect, test } from "bun:test";
import { createD1Store } from "./d1-store";

function fakeDb() {
  const rows = new Map<string, Record<string, string>>();
  return {
    rows,
    prepare(sql: string) {
      return {
        bind(...args: string[]) {
          return {
            async run() {
              if (sql.startsWith("INSERT")) {
                if (rows.has(args[0]!)) {
                  if (/ON CONFLICT\(hash\) DO NOTHING/i.test(sql)) {
                    return { success: true };
                  }
                  throw new Error("UNIQUE constraint failed: receipts.hash");
                }
                rows.set(args[0]!, {
                  hash: args[0]!,
                  payload: args[1]!,
                  signature: args[2]!,
                  key_id: args[3]!,
                  issued_at: args[4]!,
                  expires_at: args[5]!,
                });
              }
              if (sql.startsWith("DELETE")) {
                const now = args[0]!;
                const limit = Number(args[1]);
                let n = 0;
                for (const [hash, row] of rows) {
                  if (n >= limit) break;
                  if (row.expires_at! < now) {
                    rows.delete(hash);
                    n++;
                  }
                }
              }
              return { success: true };
            },
            async first() {
              if (sql.startsWith("SELECT")) {
                return rows.get(args[0]!) ?? null;
              }
              return null;
            },
          };
        },
      };
    },
  };
}

test("d1 store put and get maps columns", async () => {
  const db = fakeDb();
  const store = createD1Store(db as unknown as D1Database);
  await store.put({
    hash: "a".repeat(64),
    payload: "{}",
    signature: "sig",
    keyId: "v1",
    issuedAt: "2026-12-21T00:00:00.000Z",
    expiresAt: "2027-03-21T00:00:00.000Z",
  });
  const got = await store.get("a".repeat(64));
  expect(got?.signature).toBe("sig");
  expect(got?.keyId).toBe("v1");
});

test("d1 store put of an identical hash does not throw", async () => {
  const db = fakeDb();
  const store = createD1Store(db as unknown as D1Database);
  const receipt = {
    hash: "b".repeat(64),
    payload: "{}",
    signature: "sig",
    keyId: "v1",
    issuedAt: "2026-12-21T00:00:00.000Z",
    expiresAt: "2027-03-21T00:00:00.000Z",
  };
  await store.put(receipt);
  await store.put(receipt);
  expect(db.rows.size).toBe(1);
  expect((await store.get(receipt.hash))?.signature).toBe("sig");
});
