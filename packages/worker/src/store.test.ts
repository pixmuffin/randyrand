import { expect, test } from "bun:test";
import { createMemoryStore } from "./store";

const row = {
  hash: "a".repeat(64),
  payload: "{}",
  signature: "sig",
  keyId: "v1",
  issuedAt: "2026-12-21T00:00:00.000Z",
  expiresAt: "2027-03-21T00:00:00.000Z",
};

test("memory store put then get", async () => {
  const store = createMemoryStore();
  await store.put(row);
  expect(await store.get(row.hash)).toEqual(row);
});

test("deleteExpired removes only expired rows up to limit", async () => {
  const store = createMemoryStore();
  await store.put({ ...row, hash: "1".repeat(64), expiresAt: "2026-01-01T00:00:00.000Z" });
  await store.put({ ...row, hash: "2".repeat(64), expiresAt: "2026-01-02T00:00:00.000Z" });
  await store.put({ ...row, hash: "3".repeat(64), expiresAt: "2027-01-01T00:00:00.000Z" });
  const deleted = await store.deleteExpired("2026-12-21T00:00:00.000Z", 1);
  expect(deleted).toBe(1);
  expect(await store.get("3".repeat(64))).not.toBeNull();
});