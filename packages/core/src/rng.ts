import { ValidationError } from "./errors";

export type Rng = {
  getRandomBytes(n: number): Uint8Array;
};

function assertSafeInt(n: number, label: string): void {
  if (!Number.isSafeInteger(n)) {
    throw new ValidationError(`${label} must be a safe integer`);
  }
}

/** Unbiased inclusive integer in [min, max] via rejection sampling. */
export function randomInt(rng: Rng, min: number, max: number): number {
  assertSafeInt(min, "min");
  assertSafeInt(max, "max");
  if (min > max) throw new ValidationError("min must be <= max");
  if (min === max) return min;

  const range = BigInt(max) - BigInt(min) + 1n;
  const bitLength = range.toString(2).length;
  const byteLength = Math.max(1, Math.ceil(bitLength / 8));
  const space = 1n << BigInt(byteLength * 8);
  const maxUnbiased = (space / range) * range;

  while (true) {
    const bytes = rng.getRandomBytes(byteLength);
    let x = 0n;
    for (const b of bytes) x = (x << 8n) | BigInt(b);
    if (x < maxUnbiased) return min + Number(x % range);
  }
}
