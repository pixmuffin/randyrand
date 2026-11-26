import type { Rng } from "@randyrand/core";

export function isBrowserRngAvailable(): boolean {
  return typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function";
}

export function createBrowserRng(): Rng {
  if (!isBrowserRngAvailable()) {
    throw new Error(
      "Web Crypto is unavailable in this browser. randyrand cannot fall back to insecure randomness.",
    );
  }
  return {
    getRandomBytes(n: number): Uint8Array {
      const out = new Uint8Array(n);
      crypto.getRandomValues(out);
      return out;
    },
  };
}
