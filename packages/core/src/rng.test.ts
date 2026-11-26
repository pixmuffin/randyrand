import { expect, test } from "bun:test";
import { ValidationError } from "./errors";
import { randomInt, type Rng } from "./rng";

function bytesRng(bytes: number[]): Rng {
  let i = 0;
  return {
    getRandomBytes(n) {
      const out = new Uint8Array(n);
      for (let j = 0; j < n; j++) out[j] = bytes[i++] ?? 0;
      return out;
    },
  };
}

test("randomInt rejects min > max", () => {
  expect(() => randomInt(bytesRng([]), 5, 4)).toThrow(ValidationError);
});

test("randomInt rejects non-integers", () => {
  expect(() => randomInt(bytesRng([]), 1.5, 3)).toThrow(ValidationError);
});

test("randomInt returns only value when min === max", () => {
  expect(randomInt(bytesRng([]), 7, 7)).toBe(7);
});

test("randomInt uses unbiased mapping from bytes", () => {
  const rng = bytesRng([0, 0, 0, 0, 0, 0, 0, 0]);
  expect(randomInt(rng, 10, 11)).toBe(10);
});
