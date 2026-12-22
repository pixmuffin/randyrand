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

test("raffle draw success shows prize and order", () => {
  const view = formatVerifySuccessView(
    {
      v: 2,
      kind: "draw",
      keyId: "v1",
      mode: "raffle",
      inputs: { tickets: ["ann", "bob"], prizes: ["mug"] },
      result: { item: "ann", index: 0, prize: "mug" },
      order: [{ draw: 1, name: "ann", prize: "mug" }],
      issuedAt: "2026-12-21T12:00:00.000Z",
      expiresAt: "2027-03-21T12:00:00.000Z",
    },
    "a".repeat(64),
  );
  expect(view.headline).toBe("This result is valid");
  expect(view.result).toContain("ann");
  expect(view.result).toContain("mug");
  expect(view.order?.join("\n")).toContain("ann");
});

test("session success shows raffle valid and ordered winners", () => {
  const view = formatVerifySuccessView(
    {
      v: 2,
      kind: "session",
      keyId: "v1",
      issuedAt: "2026-12-21T12:00:00.000Z",
      expiresAt: "2027-03-21T12:00:00.000Z",
      order: [
        { draw: 1, name: "ann", checkCode: "b".repeat(64), prize: "mug" },
        { draw: 2, name: "bob", checkCode: "c".repeat(64) },
      ],
    },
    "d".repeat(64),
  );
  expect(view.headline).toBe("This raffle is valid");
  expect(view.order?.join("\n")).toContain("ann");
  expect(view.order?.join("\n")).toContain("bob");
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