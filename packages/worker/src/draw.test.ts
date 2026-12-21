import { expect, test } from "bun:test";
import type { Rng } from "@randyrand/core";
import { runDraw } from "./draw";

function zeroRng(): Rng {
  return {
    getRandomBytes(n) {
      return new Uint8Array(n);
    },
  };
}

test("runDraw raffle returns item and index", () => {
  expect(runDraw(zeroRng(), "raffle", { tickets: ["ann", "bob"] })).toEqual({
    item: "ann",
    index: 0,
  });
});

test("runDraw list returns item and index", () => {
  expect(runDraw(zeroRng(), "list", { items: ["ann", "bob"] })).toEqual({
    item: "ann",
    index: 0,
  });
});

test("runDraw coin with zero entropy is tails", () => {
  expect(runDraw(zeroRng(), "coin", {})).toBe("tails");
});