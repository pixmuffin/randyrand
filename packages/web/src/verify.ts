import {
  canonicalJson,
  sha256Hex,
  type StoredBody,
} from "../../worker/src/canonical";
import { base64UrlDecode } from "../../worker/src/sign";

export type VerifyOk = { ok: true; body: StoredBody };
export type VerifyFail = {
  ok: false;
  reason: "not-found" | "hash-mismatch" | "bad-signature" | "bad-hash" | "unavailable";
};

async function verifyStored(
  hash: string,
  fetchFn: typeof fetch,
): Promise<VerifyOk | VerifyFail> {
  const unavailable: VerifyFail = { ok: false, reason: "unavailable" };
  let receipt: { body: StoredBody; signature: string; keyId: string };
  let keysJson: { keys: { keyId: string; publicKey: string }[] };
  try {
    const receiptRes = await fetchFn(`/api/receipts/${hash}`);
    if (receiptRes.status === 404) return { ok: false, reason: "not-found" };
    if (!receiptRes.ok) return unavailable;
    receipt = await receiptRes.json();
    const keysRes = await fetchFn("/api/keys");
    if (!keysRes.ok) return unavailable;
    keysJson = await keysRes.json();
  } catch {
    return unavailable;
  }
  if (!receipt?.body || !Array.isArray(keysJson?.keys)) return unavailable;
  const key = keysJson.keys.find((k) => k.keyId === receipt.keyId);
  if (!key) return { ok: false, reason: "bad-signature" };
  const payload = canonicalJson(receipt.body);
  const recomputed = await sha256Hex(payload);
  if (recomputed !== hash) return { ok: false, reason: "hash-mismatch" };
  const publicKey = await crypto.subtle.importKey(
    "raw",
    base64UrlDecode(key.publicKey),
    "Ed25519",
    true,
    ["verify"],
  );
  const ok = await crypto.subtle.verify(
    "Ed25519",
    publicKey,
    base64UrlDecode(receipt.signature),
    new TextEncoder().encode(payload),
  );
  if (!ok) return { ok: false, reason: "bad-signature" };
  return { ok: true, body: receipt.body };
}

export async function verifyReceipt(opts: {
  hash: string;
  fetchFn: typeof fetch;
}): Promise<VerifyOk | VerifyFail> {
  if (!/^[0-9a-f]{64}$/.test(opts.hash)) {
    return { ok: false, reason: "bad-hash" };
  }
  const verified = await verifyStored(opts.hash, opts.fetchFn);
  if (!verified.ok) return verified;
  if (!("kind" in verified.body) || verified.body.kind !== "session") {
    return verified;
  }
  for (const entry of verified.body.order) {
    const draw = await verifyStored(entry.checkCode, opts.fetchFn);
    if (!draw.ok) return draw;
    if (!("kind" in draw.body) || draw.body.kind !== "draw") {
      return { ok: false, reason: "hash-mismatch" };
    }
    if (draw.body.result.item !== entry.name) {
      return { ok: false, reason: "hash-mismatch" };
    }
  }
  return verified;
}
