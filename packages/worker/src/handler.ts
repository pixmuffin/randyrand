import { ValidationError, type Rng } from "@randyrand/core";
import {
  canonicalJson,
  sha256Hex,
  type RaffleDrawReceipt,
  type RaffleOrderEntry,
  type ReceiptBody,
  type SessionReceipt,
  type StoredBody,
} from "./canonical";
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
  const parsed = parseDrawRequest(raw);
  const { mode, inputs } = parsed;
  const privateKey = await importSigningKey(env.RECEIPT_SIGNING_KEY);
  const issuedAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + NINETY_DAYS_MS).toISOString();

  if (mode === "raffle") {
    return await handleRaffleDraw({
      env,
      privateKey,
      inputs,
      previousSessionCheckCode: parsed.previousSessionCheckCode,
      storeSession: parsed.storeSession !== false,
      issuedAt,
      expiresAt,
      nowIso: issuedAt,
    });
  }

  const result = runDraw(env.rng ?? workerRng, mode, inputs);
  const body: ReceiptBody = {
    v: 1,
    keyId: "v1",
    mode,
    inputs,
    result,
    issuedAt,
    expiresAt,
  };
  const stored = await storeSignedBody(env, privateKey, body, issuedAt, expiresAt);
  await env.store.deleteExpired(issuedAt, 20);
  return json(200, {
    result,
    receiptHash: stored.hash,
    signature: stored.signature,
    issuedAt,
    expiresAt,
    keyId: "v1",
  });
}

async function storeSignedBody(
  env: WorkerEnv,
  privateKey: CryptoKey,
  body: StoredBody,
  issuedAt: string,
  expiresAt: string,
): Promise<{ hash: string; signature: string }> {
  const payload = canonicalJson(body);
  const hash = await sha256Hex(payload);
  const signature = await signBody(privateKey, payload);
  await env.store.put({
    hash,
    payload,
    signature,
    keyId: "v1",
    issuedAt,
    expiresAt,
  });
  return { hash, signature };
}

async function handleRaffleDraw(opts: {
  env: WorkerEnv;
  privateKey: CryptoKey;
  inputs: Record<string, unknown>;
  previousSessionCheckCode?: string;
  storeSession: boolean;
  issuedAt: string;
  expiresAt: string;
  nowIso: string;
}): Promise<Response> {
  const tickets = opts.inputs.tickets as string[];
  const prizes = (opts.inputs.prizes as string[]) ?? [];
  const pick = runDraw(opts.env.rng ?? workerRng, "raffle", opts.inputs) as {
    item: string;
    index: number;
  };
  const prize = prizes[0];
  const result = prize
    ? { item: pick.item, index: pick.index, prize }
    : { item: pick.item, index: pick.index };

  let previousOrder: Array<RaffleOrderEntry & { checkCode: string }> = [];
  if (opts.previousSessionCheckCode) {
    const row = await opts.env.store.get(opts.previousSessionCheckCode);
    if (!row || row.expiresAt <= opts.nowIso) {
      throw new ValidationError("raffle session cannot be continued");
    }
    const previous = JSON.parse(row.payload) as StoredBody;
    if (!("kind" in previous) || previous.kind !== "session") {
      throw new ValidationError("raffle session cannot be continued");
    }
    previousOrder = previous.order;
  }

  const drawNumber = previousOrder.length + 1;
  const currentEntry: RaffleOrderEntry = {
    draw: drawNumber,
    name: pick.item,
    ...(prize ? { prize } : {}),
  };
  const drawBody: RaffleDrawReceipt = {
    v: 2,
    kind: "draw",
    keyId: "v1",
    mode: "raffle",
    inputs: { tickets, prizes },
    result,
    order: [...previousOrder, currentEntry],
    issuedAt: opts.issuedAt,
    expiresAt: opts.expiresAt,
  };
  const storedDraw = await storeSignedBody(
    opts.env,
    opts.privateKey,
    drawBody,
    opts.issuedAt,
    opts.expiresAt,
  );
  if (!opts.storeSession) {
    await opts.env.store.deleteExpired(opts.issuedAt, 20);
    return json(200, {
      result,
      receiptHash: storedDraw.hash,
      signature: storedDraw.signature,
      issuedAt: opts.issuedAt,
      expiresAt: opts.expiresAt,
      keyId: "v1",
    });
  }
  const sessionBody: SessionReceipt = {
    v: 2,
    kind: "session",
    keyId: "v1",
    issuedAt: opts.issuedAt,
    expiresAt: opts.expiresAt,
    order: [
      ...previousOrder,
      {
        draw: drawNumber,
        name: pick.item,
        checkCode: storedDraw.hash,
        ...(prize ? { prize } : {}),
      },
    ],
  };
  const storedSession = await storeSignedBody(
    opts.env,
    opts.privateKey,
    sessionBody,
    opts.issuedAt,
    opts.expiresAt,
  );
  await opts.env.store.deleteExpired(opts.issuedAt, 20);
  return json(200, {
    result,
    receiptHash: storedDraw.hash,
    signature: storedDraw.signature,
    issuedAt: opts.issuedAt,
    expiresAt: opts.expiresAt,
    keyId: "v1",
    sessionCheckCode: storedSession.hash,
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