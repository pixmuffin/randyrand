import { expect, test } from "bun:test";
import { postDraw } from "./api";

test("postDraw returns signed payload", async () => {
  const fetchFn = (async () =>
    new Response(
      JSON.stringify({
        result: "heads",
        receiptHash: "a".repeat(64),
        signature: "sig",
        issuedAt: "2026-12-21T00:00:00.000Z",
        expiresAt: "2027-03-21T00:00:00.000Z",
        keyId: "v1",
      }),
      { status: 200 },
    )) as typeof fetch;
  const draw = await postDraw(fetchFn, "coin", {});
  expect(draw.kind).toBe("signed");
  expect(draw.receiptHash).toHaveLength(64);
});

test("postDraw sends raffle session fields and reads sessionCheckCode", async () => {
  let sent: unknown;
  const fetchFn = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    sent = JSON.parse(String(init?.body));
    return new Response(
      JSON.stringify({
        result: { item: "ann", index: 0 },
        receiptHash: "a".repeat(64),
        signature: "sig",
        issuedAt: "2026-12-21T00:00:00.000Z",
        expiresAt: "2027-03-21T00:00:00.000Z",
        keyId: "v1",
        sessionCheckCode: "b".repeat(64),
      }),
      { status: 200 },
    );
  }) as typeof fetch;
  const draw = await postDraw(
    fetchFn,
    "raffle",
    { tickets: ["ann"], prizes: ["mug"] },
    { previousSessionCheckCode: "c".repeat(64), storeSession: true },
  );
  expect(sent).toEqual({
    mode: "raffle",
    inputs: { tickets: ["ann"], prizes: ["mug"] },
    previousSessionCheckCode: "c".repeat(64),
  });
  expect(draw.sessionCheckCode).toBe("b".repeat(64));
});

test("postDraw surfaces 400 without treating it as fallback", async () => {
  const fetchFn = (async () =>
    new Response(JSON.stringify({ error: "unknown mode" }), {
      status: 400,
    })) as typeof fetch;
  try {
    await postDraw(fetchFn, "nope", {});
    throw new Error("expected throw");
  } catch (err) {
    expect((err as { status: number }).status).toBe(400);
  }
});

test("postDraw surfaces 413 without treating it as fallback", async () => {
  const fetchFn = (async () =>
    new Response(JSON.stringify({ error: "request body too large" }), {
      status: 413,
    })) as typeof fetch;
  try {
    await postDraw(fetchFn, "list", {});
    throw new Error("expected throw");
  } catch (err) {
    expect((err as { status: number }).status).toBe(413);
  }
});

test("postDraw passes an abort signal and times out without a 400/413 status", async () => {
  let sawSignal = false;
  const fetchFn = ((_input: RequestInfo | URL, init?: RequestInit) => {
    const signal = init?.signal;
    sawSignal = signal instanceof AbortSignal;
    return new Promise<Response>((_resolve, reject) => {
      signal?.addEventListener("abort", () => reject(signal.reason));
    });
  }) as typeof fetch;
  let caught: unknown;
  try {
    await postDraw(fetchFn, "coin", {}, { timeoutMs: 20 });
  } catch (err) {
    caught = err;
  }
  expect(sawSignal).toBe(true);
  expect(caught).toBeDefined();
  expect((caught as { status?: number }).status).toBeUndefined();
});

test("postDraw 503 has no status so it falls back", async () => {
  const fetchFn = (async () =>
    new Response(JSON.stringify({ error: "draw unavailable" }), {
      status: 503,
    })) as typeof fetch;
  let caught: unknown;
  try {
    await postDraw(fetchFn, "coin", {});
  } catch (err) {
    caught = err;
  }
  expect((caught as { status?: number }).status).toBeUndefined();
});
