import { expect, test } from "bun:test";
import { ValidationError } from "@randyrand/core";
import type { SignedDraw } from "./api";
import { executeDraw, shouldFallback } from "./draw-flow";

const signed: SignedDraw = {
  kind: "signed",
  result: "heads",
  receiptHash: "a".repeat(64),
  signature: "sig",
  issuedAt: "2026-12-21T00:00:00.000Z",
  expiresAt: "2027-03-21T00:00:00.000Z",
  keyId: "v1",
};

const statusErr = (status: number) =>
  Object.assign(new Error("nope"), { status });

test("shouldFallback is false for 400 and 413 only", () => {
  expect(shouldFallback(statusErr(400))).toBe(false);
  expect(shouldFallback(statusErr(413))).toBe(false);
  expect(shouldFallback(statusErr(429))).toBe(true);
  expect(shouldFallback(statusErr(500))).toBe(true);
  expect(shouldFallback(statusErr(503))).toBe(true);
  expect(shouldFallback(new TypeError("Failed to fetch"))).toBe(true);
  expect(shouldFallback(new DOMException("timed out", "TimeoutError"))).toBe(
    true,
  );
  expect(shouldFallback(new Error("draw unavailable"))).toBe(true);
});

for (const status of [400, 413]) {
  test(`executeDraw ${status} shows the error and does not fall back`, async () => {
    let fellBack = false;
    const outcome = await executeDraw({
      post: async () => {
        throw statusErr(status);
      },
      fallback: () => {
        fellBack = true;
        return "tails";
      },
      finish: () => {},
    });
    expect(fellBack).toBe(false);
    expect(outcome).toEqual({ kind: "error", message: "nope" });
  });
}

const fallbackCases: [string, unknown][] = [
  ["network", new TypeError("Failed to fetch")],
  ["timeout", new DOMException("timed out", "TimeoutError")],
  ["429", new Error("rate limited")],
  ["5xx", new Error("bad gateway")],
  ["503", new Error("draw unavailable")],
];
for (const [name, err] of fallbackCases) {
  test(`executeDraw ${name} falls back to an unsigned draw`, async () => {
    let finished: unknown;
    const outcome = await executeDraw({
      post: async () => {
        throw err;
      },
      fallback: () => "tails",
      finish: (o) => {
        finished = o;
      },
    });
    expect(outcome).toEqual({ kind: "unsigned", result: "tails" });
    expect(finished).toEqual({ kind: "unsigned", result: "tails" });
  });
}

test("executeDraw signed success finishes once and never falls back", async () => {
  let fallbacks = 0;
  let finishes = 0;
  const outcome = await executeDraw({
    post: async () => signed,
    fallback: () => {
      fallbacks++;
      return "tails";
    },
    finish: () => {
      finishes++;
    },
  });
  expect(outcome.kind).toBe("signed");
  expect(fallbacks).toBe(0);
  expect(finishes).toBe(1);
});

test("executeDraw: a finish error after signed success does not fall back", async () => {
  let fallbacks = 0;
  const outcome = await executeDraw({
    post: async () => signed,
    fallback: () => {
      fallbacks++;
      return "tails";
    },
    finish: () => {
      throw new Error("localStorage full");
    },
  });
  expect(fallbacks).toBe(0);
  expect(outcome).toEqual({ kind: "error", message: "localStorage full" });
});

test("executeDraw: fallback validation errors are surfaced", async () => {
  const outcome = await executeDraw({
    post: async () => {
      throw new Error("down");
    },
    fallback: () => {
      throw new ValidationError("min must be <= max");
    },
    finish: () => {},
  });
  expect(outcome).toEqual({ kind: "error", message: "min must be <= max" });
});
