import { expect, test } from "bun:test";
import { historyCopyLabel, historyView } from "./history-view";

test("historyView truncates signed check codes and omits unsigned ones", () => {
  const view = historyView([
    {
      id: "2",
      at: "2026-12-21T00:01:00.000Z",
      mode: "coin",
      result: "tails",
    },
    {
      id: "1",
      at: "2026-12-21T00:00:00.000Z",
      mode: "coin",
      result: "heads",
      receiptHash: "a1b2c3d4ffffffffffffffffffffffffffffffffffff9f0e",
    },
  ]);
  expect(view[0]).toMatchObject({
    kind: "single",
    modeLabel: "Coin",
    result: "tails",
    checkCode: null,
    truncatedCheckCode: null,
  });
  expect(view[1]).toMatchObject({
    kind: "single",
    modeLabel: "Coin",
    result: "heads",
    truncatedCheckCode: "a1b2c3d4…9f0e",
    checkCode: "a1b2c3d4ffffffffffffffffffffffffffffffffffff9f0e",
  });
});

test("historyView keeps one raffle session together", () => {
  const view = historyView([
    {
      id: "2",
      at: "2026-12-21T00:01:00.000Z",
      mode: "raffle",
      result: "bob",
      raffleSessionId: "s1",
      receiptHash: "b".repeat(64),
    },
    {
      id: "1",
      at: "2026-12-21T00:00:00.000Z",
      mode: "raffle",
      result: "ann",
      raffleSessionId: "s1",
    },
  ]);
  expect(view).toHaveLength(1);
  expect(view[0]).toMatchObject({ kind: "raffle", modeLabel: "Raffle", sessionId: "s1" });
  expect(view[0]).toMatchObject({
    entries: [
      { result: "bob", truncatedCheckCode: "bbbbbbbb…bbbb" },
      { result: "ann", checkCode: null },
    ],
  });
});

test("history copy label includes the visible truncated code", () => {
  expect(historyCopyLabel("a1b2c3d4…9f0e")).toBe(
    "Copy check code a1b2c3d4…9f0e",
  );
});