import { expect, test } from "bun:test";
import {
  addTicket,
  applyWinner,
  createRaffleSession,
  pasteTickets,
  reconcileRaffleWinner,
  recordRaffleWinner,
  removeTicket,
} from "./raffle-session";

const newId = () => "s1";

test("createRaffleSession starts closed with no winners", () => {
  expect(createRaffleSession()).toEqual({
    tickets: [],
    sessionId: null,
    winners: [],
  });
});

test("pasteTickets splits lines and drops empties", () => {
  const session = pasteTickets(createRaffleSession(), "ann\n\n bob \n", newId);
  expect(session.tickets).toEqual(["ann", "bob"]);
});

test("pasteTickets opens a session when names first appear", () => {
  const session = pasteTickets(createRaffleSession(), "ann\nbob", () => "s1");
  expect(session.sessionId).toBe("s1");
  expect(session.tickets).toEqual(["ann", "bob"]);
  expect(session.winners).toEqual([]);
});

test("addTicket and removeTicket edit the live list", () => {
  let session = pasteTickets(createRaffleSession(), "ann\nbob", newId);
  session = addTicket(session, "cam", newId);
  session = removeTicket(session, 1);
  expect(session.tickets).toEqual(["ann", "cam"]);
});

test("addTicket keeps the open session", () => {
  let session = pasteTickets(createRaffleSession(), "ann", () => "s1");
  session = addTicket(session, "bob", () => "s2");
  expect(session.sessionId).toBe("s1");
  expect(session.tickets).toEqual(["ann", "bob"]);
});

test("replacing the list starts a new session and clears winners", () => {
  let session = pasteTickets(createRaffleSession(), "ann\nbob", () => "s1");
  session = recordRaffleWinner(session, { name: "ann" });
  session = pasteTickets(session, "cam", () => "s2");
  expect(session).toEqual({
    tickets: ["cam"],
    sessionId: "s2",
    winners: [],
  });
});

test("removing the last name closes the session", () => {
  let session = pasteTickets(createRaffleSession(), "ann", () => "s1");
  session = recordRaffleWinner(session, {
    name: "ann",
    receiptHash: "a".repeat(64),
  });
  session = removeTicket(session, 0);
  expect(session).toEqual({ tickets: [], sessionId: null, winners: [] });
});

test("recordRaffleWinner appends to the open session", () => {
  let session = pasteTickets(createRaffleSession(), "ann\nbob", () => "s1");
  session = recordRaffleWinner(session, { name: "bob" });
  session = recordRaffleWinner(session, { name: "ann" });
  expect(session.winners.map((w) => w.name)).toEqual(["bob", "ann"]);
});

test("applyWinner removes only the drawn index", () => {
  const session = applyWinner(
    { tickets: ["ann", "bob", "ann"], sessionId: "s1", winners: [] },
    2,
  );
  expect(session.tickets).toEqual(["ann", "bob"]);
});

test("addTicket rejects a 201st ticket", () => {
  const tickets = Array.from({ length: 200 }, (_, i) => `t${i}`);
  expect(() =>
    addTicket({ tickets, sessionId: "s1", winners: [] }, "extra", newId),
  ).toThrow();
});

test("pasteTickets rejects an empty paste over a non-empty list", () => {
  expect(() =>
    pasteTickets(
      { tickets: ["ann", "bob"], sessionId: "s1", winners: [] },
      "  \n\n",
      newId,
    ),
  ).toThrow("Paste at least one name to replace the list.");
});

test("pasteTickets public errors use names, not tickets", () => {
  expect(() =>
    pasteTickets(
      { tickets: ["ann"], sessionId: "s1", winners: [] },
      "  \n",
      () => "s2",
    ),
  ).toThrow("Paste at least one name to replace the list.");
});

test("reconcileRaffleWinner removes the winner when the list still matches", () => {
  const out = reconcileRaffleWinner(
    ["ann", "bob", "cam"],
    ["ann", "bob", "cam"],
    { index: 1, item: "bob" },
  );
  expect(out).toEqual({
    ok: true,
    session: { tickets: ["ann", "cam"], sessionId: null, winners: [] },
  });
});

test("reconcileRaffleWinner refuses when the live list changed", () => {
  const out = reconcileRaffleWinner(
    ["ann", "bob", "cam"],
    ["ann", "cam"],
    { index: 1, item: "bob" },
  );
  expect(out.ok).toBe(false);
  if (!out.ok) {
    expect(out.error).toBe(
      "The names changed while the winner was being drawn, so the winner was not removed.",
    );
  }
});

test("reconcileRaffleWinner refuses when the snapshot item does not match the result", () => {
  const out = reconcileRaffleWinner(
    ["ann", "bob", "cam"],
    ["ann", "bob", "cam"],
    { index: 0, item: "bob" },
  );
  expect(out.ok).toBe(false);
});

test("reconcileRaffleWinner refuses an out-of-range index", () => {
  const out = reconcileRaffleWinner(["ann"], ["ann"], { index: 3, item: "x" });
  expect(out.ok).toBe(false);
});