import {
  canonicalJson,
  sha256Hex,
  type ReceiptBody,
} from "../../worker/src/canonical";
import { base64UrlDecode } from "../../worker/src/sign";

export type VerifyOk = { ok: true; body: ReceiptBody };
export type VerifyFail = {
  ok: false;
  reason: "not-found" | "hash-mismatch" | "bad-signature" | "bad-hash" | "unavailable";
};

export async function verifyReceipt(opts: {
  hash: string;
  fetchFn: typeof fetch;
}): Promise<VerifyOk | VerifyFail> {
  if (!/^[0-9a-f]{64}$/.test(opts.hash)) {
    return { ok: false, reason: "bad-hash" };
  }
  const fetchFn = opts.fetchFn;
  const unavailable: VerifyFail = { ok: false, reason: "unavailable" };
  let receipt: { body: ReceiptBody; signature: string; keyId: string };
  let keysJson: { keys: { keyId: string; publicKey: string }[] };
  try {
    const receiptRes = await fetchFn(`/api/receipts/${opts.hash}`);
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
  if (recomputed !== opts.hash) return { ok: false, reason: "hash-mismatch" };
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