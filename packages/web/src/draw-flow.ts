import type { SignedDraw } from "./api";

export type DrawOutcome =
  | { kind: "signed"; draw: SignedDraw }
  | { kind: "unsigned"; result: unknown }
  | { kind: "error"; message: string };

function hasHttpStatus(err: unknown, ...codes: number[]): boolean {
  if (!err || typeof err !== "object" || !("status" in err)) return false;
  const status = (err as { status: unknown }).status;
  return typeof status === "number" && codes.includes(status);
}

/** Only the Worker's 400/413 are definitive; everything else may fall back. */
export function shouldFallback(err: unknown): boolean {
  return !hasHttpStatus(err, 400, 413);
}

function messageOf(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/**
 * Only `post` sits inside the fallback decision. `finish` always runs outside
 * it, so a render/storage error after a signed success can never trigger a
 * second, unsigned draw.
 */
export async function executeDraw(opts: {
  post: () => Promise<SignedDraw>;
  fallback: () => unknown;
  finish: (outcome: DrawOutcome) => void;
}): Promise<DrawOutcome> {
  let outcome: DrawOutcome;
  try {
    outcome = { kind: "signed", draw: await opts.post() };
  } catch (err) {
    if (!shouldFallback(err)) {
      return { kind: "error", message: messageOf(err) };
    }
    try {
      outcome = { kind: "unsigned", result: opts.fallback() };
    } catch (fallbackErr) {
      return { kind: "error", message: messageOf(fallbackErr) };
    }
  }
  try {
    opts.finish(outcome);
  } catch (err) {
    return { kind: "error", message: messageOf(err) };
  }
  return outcome;
}
