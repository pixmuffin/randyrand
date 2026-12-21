import { ValidationError, type Rng } from "@randyrand/core";
import { canonicalJson, sha256Hex, type ReceiptBody } from "./canonical";
import { runDraw } from "./draw";
import {
  exportPublicKey,
  importSigningKey,
  signBody,
} from "./sign";
import type { ReceiptStore } from "./store";
import { MAX_BODY_BYTES, parseDrawRequest } from "./validate";

export type WorkerEnv = {
  RECEIPT_SIGNING_KEY?: string;
  store: ReceiptStore;
  now?: () => Date;
  rng?: Rng;
};

const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;
const HASH_RE = /^[0-9a-f]{64}$/;

const workerRng: Rng = {
  getRandomBytes(n) {
    const out = new Uint8Array(n);
    crypto.getRandomValues(out);
    return out;
  },
};

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

export async function handleRequest(
  request: Request,
  env: WorkerEnv,
): Promise<Response> {
  const url = new URL(request.url);
  const now = env.now?.() ?? new Date();
  const nowIso = now.toISOString();

  const isDraw = request.method === "POST" && url.pathname === "/api/draw";
  try {
    if (isDraw) {
      return await handleDraw(request, env, now);
    }
    if (request.method === "GET" && url.pathname === "/api/keys") {
      return await handleKeys(env);
    }
    const receiptMatch = url.pathname.match(/^\/api\/receipts\/([^/]+)$/);
    if (request.method === "GET" && receiptMatch) {
      return await handleReceipt(receiptMatch[1]!, env, nowIso);
    }
    return json(404, { error: "not found" });
  } catch (err) {
    if (err instanceof ValidationError) {
      return json(400, { error: err.message });
    }
    return json(503, {
      error: isDraw ? "draw unavailable" : "service unavailable",
    });
  }
}

async function handleDraw(
  request: Request,
  env: WorkerEnv,
  now: Date,
): Promise<Response> {
  if (!env.RECEIPT_SIGNING_KEY) {
    return json(503, { error: "signing key unavailable" });
  }
  const buf = await request.arrayBuffer();
  if (buf.byteLength > MAX_BODY_BYTES) {
    return json(413, { error: "request body too large" });
  }
  let raw: unknown;
  try {
    raw = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(buf));
  } catch {
    throw new ValidationError("body must be JSON");
  }
  const { mode, inputs } = parseDrawRequest(raw);
  const privateKey = await importSigningKey(env.RECEIPT_SIGNING_KEY);
  const result = runDraw(env.rng ?? workerRng, mode, inputs);
  const issuedAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + NINETY_DAYS_MS).toISOString();
  const body: ReceiptBody = {
    v: 1,
    keyId: "v1",
    mode,
    inputs,
    result,
    issuedAt,
    expiresAt,
  };
  const payload = canonicalJson(body);
  const receiptHash = await sha256Hex(payload);
  const signature = await signBody(privateKey, payload);
  await env.store.put({
    hash: receiptHash,
    payload,
    signature,
    keyId: "v1",
    issuedAt,
    expiresAt,
  });
  await env.store.deleteExpired(issuedAt, 20);
  return json(200, {
    result,
    receiptHash,
    signature,
    issuedAt,
    expiresAt,
    keyId: "v1",
  });
}

async function handleKeys(env: WorkerEnv): Promise<Response> {
  if (!env.RECEIPT_SIGNING_KEY) {
    return json(503, { error: "signing key unavailable" });
  }
  const privateKey = await importSigningKey(env.RECEIPT_SIGNING_KEY);
  const publicKey = await exportPublicKey(privateKey);
  return json(200, {
    keys: [{ keyId: "v1", alg: "Ed25519", publicKey }],
  });
}

async function handleReceipt(
  hash: string,
  env: WorkerEnv,
  nowIso: string,
): Promise<Response> {
  if (!HASH_RE.test(hash)) {
    return json(400, { error: "invalid receipt hash" });
  }
  await env.store.deleteExpired(nowIso, 20);
  const row = await env.store.get(hash);
  if (!row || row.expiresAt <= nowIso) {
    return json(404, { error: "receipt not found or expired" });
  }
  return json(200, {
    hash: row.hash,
    body: JSON.parse(row.payload),
    signature: row.signature,
    keyId: row.keyId,
  });
}