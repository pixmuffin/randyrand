function base64DecodeToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

export function base64UrlDecode(text: string): Uint8Array {
  const padded = text.replaceAll("-", "+").replaceAll("_", "/");
  const pad = padded.length % 4 === 0 ? "" : "=".repeat(4 - (padded.length % 4));
  return base64DecodeToBytes(padded + pad);
}

export async function importSigningKey(pkcs8Base64: string): Promise<CryptoKey> {
  const bytes = base64DecodeToBytes(pkcs8Base64);
  return crypto.subtle.importKey("pkcs8", bytes, "Ed25519", true, ["sign"]);
}

export async function exportPublicKey(privateKey: CryptoKey): Promise<string> {
  const jwk = await crypto.subtle.exportKey("jwk", privateKey);
  if (!jwk.x) throw new Error("missing public key");
  return jwk.x;
}

export async function importVerifyKey(rawBase64Url: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    base64UrlDecode(rawBase64Url),
    "Ed25519",
    true,
    ["verify"],
  );
}

export async function signBody(
  privateKey: CryptoKey,
  canonicalBody: string,
): Promise<string> {
  const sig = await crypto.subtle.sign(
    "Ed25519",
    privateKey,
    new TextEncoder().encode(canonicalBody),
  );
  return base64UrlEncode(new Uint8Array(sig));
}

export async function verifyBody(
  publicKey: CryptoKey,
  canonicalBody: string,
  signature: string,
): Promise<boolean> {
  return crypto.subtle.verify(
    "Ed25519",
    publicKey,
    base64UrlDecode(signature),
    new TextEncoder().encode(canonicalBody),
  );
}