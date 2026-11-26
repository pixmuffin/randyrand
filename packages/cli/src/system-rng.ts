import { randomBytes } from "node:crypto";
import type { Rng } from "@randyrand/core";

export function createSystemRng(): Rng {
  return {
    getRandomBytes(n: number): Uint8Array {
      try {
        return new Uint8Array(randomBytes(n));
      } catch {
        throw new Error(
          "System RNG unavailable. Cannot generate secure random bytes.",
        );
      }
    },
  };
}
