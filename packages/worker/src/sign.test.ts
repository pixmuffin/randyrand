import { expect, test } from "bun:test";
import {
  base64UrlDecode,
  base64UrlEncode,
  exportPublicKey,
  importSigningKey,
  importVerifyKey,
  signBody,
  verifyBody,
} from "./sign";

async function pkcs8Secret(): Promise<{ secret: string; publicKey: string }> {
  const pair = await crypto.subtle.generateKey("Ed25519", true, [
    "sign",
    "verify",
  ]);
  const pkcs8 = new Uint8Array(
    await crypto.subtle.exportKey("pkcs8", pair.privateKey),
  );
  const secret = Buffer.from(pkcs8).toString("base64");
  const publicKey = await exportPublicKey(pair.privateKey);
  return { secret, publicKey };
}

test("base64UrlEncode roundtrips arbitrary bytes", () => {
  const samples = [
    new Uint8Array(0),
    new Uint8Array([0, 1, 2, 255]),
    crypto.getRandomValues(new Uint8Array(64)),
  ];
  for (const original of samples) {
    expect(base64UrlDecode(base64UrlEncode(original))).toEqual(original);
  }
});

test("signBody roundtrip verifies", async () => {
  const { secret, publicKey } = await pkcs8Secret();
  const priv = await importSigningKey(secret);
  const pub = await importVerifyKey(publicKey);
  const sig = await signBody(priv, '{"v":1}');
  expect(await verifyBody(pub, '{"v":1}', sig)).toBe(true);
});

test("verifyBody rejects tampered body", async () => {
  const { secret, publicKey } = await pkcs8Secret();
  const priv = await importSigningKey(secret);
  const pub = await importVerifyKey(publicKey);
  const sig = await signBody(priv, '{"v":1}');
  expect(await verifyBody(pub, '{"v":2}', sig)).toBe(false);
});