import { expect, test } from "bun:test";
import { handleRequest } from "./handler";
import { createMemoryStore } from "./store";
import { exportPublicKey, importSigningKey } from "./sign";
import type { Rng } from "@randyrand/core";

async function testEnv() {
  const pair = await crypto.subtle.generateKey("Ed25519", true, [
    "sign",
    "verify",
  ]);
  const pkcs8 = Buffer.from(
    await crypto.subtle.exportKey("pkcs8", pair.privateKey),
  ).toString("base64");
  const publicKey = await exportPublicKey(pair.privateKey);
  const rng: Rng = { getRandomBytes: (n) => new Uint8Array(n) };
  return {
    publicKey,
    env: {
      RECEIPT_SIGNING_KEY: pkcs8,
      store: createMemoryStore(),
      now: () => new Date("2026-12-21T00:00:00.000Z"),
      rng,
    },
  };
}

test("POST /api/draw stores a verifiable receipt", async () => {
  const { env } = await testEnv();
  const res = await handleRequest(
    new Request("https://randyrand.test/api/draw", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: "coin", inputs: {} }),
    }),
    env,
  );
  expect(res.status).toBe(200);
  const json = (await res.json()) as {
    result: string;
    receiptHash: string;
    expiresAt: string;
  };
  expect(json.result).toBe("tails");
  expect(json.receiptHash).toMatch(/^[0-9a-f]{64}$/);
  expect(json.expiresAt).toBe("2027-03-21T00:00:00.000Z");

  const got = await handleRequest(
    new Request(`https://randyrand.test/api/receipts/${json.receiptHash}`),
    env,
  );
  expect(got.status).toBe(200);
});

test("POST /api/draw without signing key is 503", async () => {
  const store = createMemoryStore();
  const res = await handleRequest(
    new Request("https://randyrand.test/api/draw", {
      method: "POST",
      body: JSON.stringify({ mode: "coin", inputs: {} }),
    }),
    { store },
  );
  expect(res.status).toBe(503);
});

test("POST /api/draw invalid mode is 400 and does not fallback", async () => {
  const { env } = await testEnv();
  const res = await handleRequest(
    new Request("https://randyrand.test/api/draw", {
      method: "POST",
      body: JSON.stringify({ mode: "nope", inputs: {} }),
    }),
    env,
  );
  expect(res.status).toBe(400);
});

test("GET expired receipt is 404", async () => {
  const { env } = await testEnv();
  await env.store.put({
    hash: "ab".repeat(32),
    payload: "{}",
    signature: "x",
    keyId: "v1",
    issuedAt: "2026-01-01T00:00:00.000Z",
    expiresAt: "2026-01-02T00:00:00.000Z",
  });
  const res = await handleRequest(
    new Request(`https://randyrand.test/api/receipts/${"ab".repeat(32)}`),
    env,
  );
  expect(res.status).toBe(404);
});

test("GET /api/keys returns v1 Ed25519 public key", async () => {
  const { env, publicKey } = await testEnv();
  const res = await handleRequest(
    new Request("https://randyrand.test/api/keys"),
    env,
  );
  expect(res.status).toBe(200);
  const json = (await res.json()) as {
    keys: { keyId: string; alg: string; publicKey: string }[];
  };
  expect(json.keys[0]).toEqual({
    keyId: "v1",
    alg: "Ed25519",
    publicKey,
  });
});

test("POST /api/draw over 32 KB is 413", async () => {
  const { env } = await testEnv();
  const res = await handleRequest(
    new Request("https://randyrand.test/api/draw", {
      method: "POST",
      body: JSON.stringify({
        mode: "list",
        inputs: { items: ["x".repeat(40 * 1024)] },
      }),
    }),
    env,
  );
  expect(res.status).toBe(413);
});

test("POST /api/draw with invalid UTF-8 body is 400", async () => {
  const { env } = await testEnv();
  const res = await handleRequest(
    new Request("https://randyrand.test/api/draw", {
      method: "POST",
      body: new Uint8Array([
        ...new TextEncoder().encode('{"mode":"list","inputs":{"items":["'),
        0xff,
        0xfe,
        ...new TextEncoder().encode('"]}}'),
      ]),
    }),
    env,
  );
  expect(res.status).toBe(400);
});

test("GET /api/receipts/:hash with an invalid hash is 400", async () => {
  const { env } = await testEnv();
  const res = await handleRequest(
    new Request("https://randyrand.test/api/receipts/not-a-hash"),
    env,
  );
  expect(res.status).toBe(400);
});

test("GET /api/keys without a signing key is 503", async () => {
  const res = await handleRequest(
    new Request("https://randyrand.test/api/keys"),
    { store: createMemoryStore() },
  );
  expect(res.status).toBe(503);
});

test("two identical draws in the same millisecond both succeed", async () => {
  const { env } = await testEnv();
  const make = () =>
    handleRequest(
      new Request("https://randyrand.test/api/draw", {
        method: "POST",
        body: JSON.stringify({ mode: "coin", inputs: {} }),
      }),
      env,
    );
  const first = await make();
  const second = await make();
  expect(first.status).toBe(200);
  expect(second.status).toBe(200);
});

test("receipt lookup store failure is 503 service unavailable, not draw unavailable", async () => {
  const { env } = await testEnv();
  const broken = {
    ...env,
    store: {
      ...env.store,
      async get(): Promise<never> {
        throw new Error("D1 down");
      },
    },
  };
  const res = await handleRequest(
    new Request(`https://randyrand.test/api/receipts/${"ab".repeat(32)}`),
    broken,
  );
  expect(res.status).toBe(503);
  expect(((await res.json()) as { error: string }).error).toBe(
    "service unavailable",
  );
});

test("draw store failure is 503 draw unavailable", async () => {
  const { env } = await testEnv();
  const broken = {
    ...env,
    store: {
      ...env.store,
      async put(): Promise<never> {
        throw new Error("D1 down");
      },
    },
  };
  const res = await handleRequest(
    new Request("https://randyrand.test/api/draw", {
      method: "POST",
      body: JSON.stringify({ mode: "coin", inputs: {} }),
    }),
    broken,
  );
  expect(res.status).toBe(503);
  expect(((await res.json()) as { error: string }).error).toBe(
    "draw unavailable",
  );
});
