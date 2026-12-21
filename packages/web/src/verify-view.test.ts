import { expect, test } from "bun:test";
import { formatVerifyFailView, formatVerifySuccessView } from "./verify-view";

const body = {
  v: 1 as const,
  keyId: "v1",
  mode: "raffle" as const,
  inputs: { tickets: ["ann", "bob"] },
  result: { item: "ann", index: 0 },
  issuedAt: "2026-12-21T12:00:00.000Z",
  expiresAt: "2027-03-21T12:00:00.000Z",
};

test("success view shows the plain result first", () => {
  const view = formatVerifySuccessView(body, "a".repeat(64));
  expect(view.headline).toBe("This result is valid");
  expect(view.result).toBe("ann");
  expect(view.date.length).toBeGreaterThan(0);
  expect(view.technical.join("\n")).toContain("Raffle");
  expect(view.technical.join("\n")).toContain("ann");
  expect(view.technical.join("\n")).toContain("a".repeat(64));
});

test("fail view uses the public messages", () => {
  expect(formatVerifyFailView("not-found").message).toBe(
    "This check code was not found, or it has expired.",
  );
  expect(formatVerifyFailView("hash-mismatch").message).toBe(
    "This result does not match the check code.",
  );
  expect(formatVerifyFailView("bad-signature").message).toBe(
    "This result could not be confirmed.",
  );
  expect(formatVerifyFailView("bad-hash").message).toBe(
    "Enter the full check code.",
  );
  expect(formatVerifyFailView("unavailable").message).toBe(
    "This result cannot be checked at the moment. Try again later.",
  );
});