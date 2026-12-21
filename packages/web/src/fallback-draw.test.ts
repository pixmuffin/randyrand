import { expect, test } from "bun:test";
import type { Rng } from "@randyrand/core";
import { fallbackDraw, unsignedLabel } from "./fallback-draw";

const zero: Rng = { getRandomBytes: (n) => new Uint8Array(n) };

test("unsignedLabel is the spec copy", () => {
  expect(unsignedLabel()).toBe("Unsigned — not stored, not verifiable");
});

test("fallbackDraw coin uses injected rng", () => {
  expect(fallbackDraw(zero, "coin", {})).toBe("tails");
});

test("fallbackDraw rejects an empty list with the list error", () => {
  expect(() => fallbackDraw(zero, "list", { items: [] })).toThrow(
    "list must not be empty",
  );
});

test("fallbackDraw rejects a list item longer than 200 characters", () => {
  expect(() =>
    fallbackDraw(zero, "list", { items: ["x".repeat(201)] }),
  ).toThrow("each entry must be at most 200 characters");
});

test("fallbackDraw rejects more than 200 list items", () => {
  const items = Array.from({ length: 201 }, (_, i) => `i${i}`);
  expect(() => fallbackDraw(zero, "list", { items })).toThrow(
    "items cannot exceed 200 entries",
  );
});