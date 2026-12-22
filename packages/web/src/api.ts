export type SignedDraw = {
  kind: "signed";
  result: unknown;
  receiptHash: string;
  signature: string;
  issuedAt: string;
  expiresAt: string;
  keyId: string;
  sessionCheckCode?: string;
};

export type UnsignedDraw = {
  kind: "unsigned";
  result: unknown;
  label: "Unsigned — not stored, not verifiable";
};

export const DRAW_TIMEOUT_MS = 8000;

export async function postDraw(
  fetchFn: typeof fetch,
  mode: string,
  inputs: Record<string, unknown>,
  options: {
    timeoutMs?: number;
    previousSessionCheckCode?: string;
    storeSession?: boolean;
  } = {},
): Promise<SignedDraw> {
  const payloadBody: Record<string, unknown> = { mode, inputs };
  if (options.previousSessionCheckCode) {
    payloadBody.previousSessionCheckCode = options.previousSessionCheckCode;
  }
  if (options.storeSession === false) {
    payloadBody.storeSession = false;
  }
  const res = await fetchFn("/api/draw", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payloadBody),
    signal: AbortSignal.timeout(options.timeoutMs ?? DRAW_TIMEOUT_MS),
  });
  const payload = (await res.json()) as { error?: string } & Record<string, unknown>;
  if (res.status === 400 || res.status === 413) {
    throw Object.assign(new Error(payload.error ?? "invalid request"), {
      status: res.status,
    });
  }
  if (!res.ok) {
    throw new Error(payload.error ?? "draw unavailable");
  }
  return {
    kind: "signed",
    result: payload.result,
    receiptHash: String(payload.receiptHash),
    signature: String(payload.signature),
    issuedAt: String(payload.issuedAt),
    expiresAt: String(payload.expiresAt),
    keyId: String(payload.keyId),
    ...(typeof payload.sessionCheckCode === "string"
      ? { sessionCheckCode: payload.sessionCheckCode }
      : {}),
  };
}
