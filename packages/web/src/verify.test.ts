import { expect, test } from "bun:test";
import { canonicalJson, sha256Hex } from "../../worker/src/canonical";
import { exportPublicKey, signBody } from "../../worker/src/sign";
import { verifyReceipt } from "./verify";

async function signedFixture() {
  const pair = await crypto.subtle.generateKey("Ed25519", true, [
    "sign",
    "verify",
  ]);
  const body = {
    v: 1 as const,
    keyId: "v1",
    mode: "coin" as const,
    inputs: {},
    result: "heads",
    issuedAt: "2026-12-21T00:00:00.000Z",
    expiresAt: "2027-03-21T00:00:00.000Z",
  };
  const payload = canonicalJson(body);
  const hash = await sha256Hex(payload);
  const signature = await signBody(pair.privateKey, payload);
  const publicKey = await exportPublicKey(pair.privateKey);
  return { body, hash, signature, publicKey };
}

test("verifyReceipt accepts a valid signed receipt", async () => {
  const fx = await signedFixture();
  const fetchFn = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith("/api/keys")) {
      return Response.json({
        keys: [{ keyId: "v1", alg: "Ed25519", publicKey: fx.publicKey }],
      });
    }
    return Response.json({
      hash: fx.hash,
      body: fx.body,
      signature: fx.signature,
      keyId: "v1",
    });
  }) as typeof fetch;
  const result = await verifyReceipt({ hash: fx.hash, fetchFn });
  expect(result.ok).toBe(true);
});

test("verifyReceipt reports hash mismatch when body is tampered", async () => {
  const fx = await signedFixture();
  const fetchFn = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith("/api/keys")) {
      return Response.json({
        keys: [{ keyId: "v1", alg: "Ed25519", publicKey: fx.publicKey }],
      });
    }
    return Response.json({
      hash: fx.hash,
      body: { ...fx.body, result: "tails" },
      signature: fx.signature,
      keyId: "v1",
    });
  }) as typeof fetch;
  const result = await verifyReceipt({ hash: fx.hash, fetchFn });
  expect(result).toEqual({ ok: false, reason: "hash-mismatch" });
});

test("verifyReceipt reports not-found on 404", async () => {
  const fetchFn = (async () =>
    new Response(JSON.stringify({ error: "receipt not found or expired" }), {
      status: 404,
    })) as typeof fetch;
  const result = await verifyReceipt({
    hash: "a".repeat(64),
    fetchFn,
  });
  expect(result).toEqual({ ok: false, reason: "not-found" });
});

test("verifyReceipt reports bad-signature when hash matches but signature is wrong", async () => {
  const fx = await signedFixture();
  const otherPair = await crypto.subtle.generateKey("Ed25519", true, [
    "sign",
    "verify",
  ]);
  const wrongPayload = canonicalJson(fx.body);
  const wrongSig = await signBody(otherPair.privateKey, wrongPayload);
  const fetchFn = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith("/api/keys")) {
      return Response.json({
        keys: [{ keyId: "v1", alg: "Ed25519", publicKey: fx.publicKey }],
      });
    }
    return Response.json({
      hash: fx.hash,
      body: fx.body,
      signature: wrongSig,
      keyId: "v1",
    });
  }) as typeof fetch;
  const result = await verifyReceipt({ hash: fx.hash, fetchFn });
  expect(result).toEqual({ ok: false, reason: "bad-signature" });
});

test("verifyReceipt calls fetchFn without a method receiver", async () => {
  const fx = await signedFixture();
  const fetchFn = function (
    this: unknown,
    input: RequestInfo | URL,
  ): Promise<Response> {
    if (this !== undefined && this !== globalThis) {
      throw new TypeError(
        "Failed to execute 'fetch' on 'Window': Illegal invocation",
      );
    }
    const url = String(input);
    if (url.endsWith("/api/keys")) {
      return Promise.resolve(
        Response.json({
          keys: [{ keyId: "v1", alg: "Ed25519", publicKey: fx.publicKey }],
        }),
      );
    }
    return Promise.resolve(
      Response.json({
        hash: fx.hash,
        body: fx.body,
        signature: fx.signature,
        keyId: "v1",
      }),
    );
  } as typeof fetch;
  const result = await verifyReceipt({ hash: fx.hash, fetchFn });
  expect(result.ok).toBe(true);
});

test("verifyReceipt reports unavailable when receipt lookup is 503", async () => {
  const fetchFn = (async () =>
    new Response(JSON.stringify({ error: "service unavailable" }), {
      status: 503,
    })) as typeof fetch;
  const result = await verifyReceipt({ hash: "a".repeat(64), fetchFn });
  expect(result).toEqual({ ok: false, reason: "unavailable" });
});

test("verifyReceipt reports unavailable when /api/keys fails", async () => {
  const fx = await signedFixture();
  const fetchFn = (async (input: RequestInfo | URL) => {
    if (String(input).endsWith("/api/keys")) {
      return new Response(JSON.stringify({ error: "signing key unavailable" }), {
        status: 503,
      });
    }
    return Response.json({
      hash: fx.hash,
      body: fx.body,
      signature: fx.signature,
      keyId: "v1",
    });
  }) as typeof fetch;
  const result = await verifyReceipt({ hash: fx.hash, fetchFn });
  expect(result).toEqual({ ok: false, reason: "unavailable" });
});

test("verifyReceipt checks every draw listed in a session", async () => {
  const pair = await crypto.subtle.generateKey("Ed25519", true, [
    "sign",
    "verify",
  ]);
  const publicKey = await exportPublicKey(pair.privateKey);
  const drawBody = {
    v: 2 as const,
    kind: "draw" as const,
    keyId: "v1",
    mode: "raffle" as const,
    inputs: { tickets: ["ann"], prizes: ["mug"] },
    result: { item: "ann", index: 0, prize: "mug" },
    order: [{ draw: 1, name: "ann", prize: "mug" }],
    issuedAt: "2026-12-21T00:00:00.000Z",
    expiresAt: "2027-03-21T00:00:00.000Z",
  };
  const drawPayload = canonicalJson(drawBody);
  const drawHash = await sha256Hex(drawPayload);
  const drawSig = await signBody(pair.privateKey, drawPayload);
  const sessionBody = {
    v: 2 as const,
    kind: "session" as const,
    keyId: "v1",
    issuedAt: "2026-12-21T00:00:00.000Z",
    expiresAt: "2027-03-21T00:00:00.000Z",
    order: [
      { draw: 1, name: "ann", checkCode: drawHash, prize: "mug" },
    ],
  };
  const sessionPayload = canonicalJson(sessionBody);
  const sessionHash = await sha256Hex(sessionPayload);
  const sessionSig = await signBody(pair.privateKey, sessionPayload);
  const fetchFn = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith("/api/keys")) {
      return Response.json({
        keys: [{ keyId: "v1", alg: "Ed25519", publicKey }],
      });
    }
    if (url.endsWith(sessionHash)) {
      return Response.json({
        hash: sessionHash,
        body: sessionBody,
        signature: sessionSig,
        keyId: "v1",
      });
    }
    return Response.json({
      hash: drawHash,
      body: drawBody,
      signature: drawSig,
      keyId: "v1",
    });
  }) as typeof fetch;
  const result = await verifyReceipt({ hash: sessionHash, fetchFn });
  expect(result.ok).toBe(true);
});

test("verifyReceipt reports unavailable on malformed JSON", async () => {
  const fetchFn = (async () =>
    new Response("<html>oops</html>", { status: 200 })) as typeof fetch;
  const result = await verifyReceipt({ hash: "a".repeat(64), fetchFn });
  expect(result).toEqual({ ok: false, reason: "unavailable" });
});
