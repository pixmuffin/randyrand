# randyrand v2 UI, copy, and visual design Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the public web UI easier for a general audience: GOV.UK plain English, raffle sessions, check codes, a friendlier check flow, and Anthony Hobday visual rules, while keeping signed draws, 90-day checks, and the unsigned fallback.

**Architecture:** Keep the Vite SPA, Pages Functions, D1 receipts, and crypto unchanged. Add small helpers for public copy, check-code display, history grouping, raffle session identity, verify presentation, and error mapping. `main.ts` renders those helpers. `styles.css` and `contrast.ts` apply the visual rules and WCAG 2.2 AA tokens.

**Tech Stack:** Bun workspaces, TypeScript, Vite, vanilla DOM, `bun test`, existing Worker/D1 APIs.

## Global Constraints

- Public copy follows GOV.UK plain English. Google developer style is secondary. GOV.UK wins on conflict.
- Page UI follows Anthony Hobday’s [saferules](https://anthonyhobday.com/sideprojects/saferules/) and [visual design quick start](https://anthonyhobday.com/sideprojects/quickstart/visualdesign).
- Sentence case. Short sentences. No jargon in the main UI.
- Call the public lookup value a **check code**, not a hash or receipt.
- Do not mention Cloudflare, Workers, signatures, or hexadecimal in the main UI.
- Unsigned fallback copy stays exactly: `Unsigned — not stored, not verifiable`
- Colour and layout still meet WCAG 2.2 AA. Body text 4.5:1. Field borders and focus 3:1.
- CLI stays v1 and developer-facing. README stays developer-facing.
- Do not change receipt cryptography, storage, free-tier constraints, or Worker JSON.
- Entropy stays `crypto.getRandomValues`. Never `Math.random()`.
- TDD: failing test before production code; verify red then green.
- Do not commit unless the user explicitly asks. Plan commit steps are optional until then.
- Package manager: Bun. Tests: `bun test` from repo root.
- Spec: `docs/superpowers/specs/2026-12-21-randyrand-v2-ui-copy-design.md`

## File Structure

```
packages/web/src/copy.ts                 # public strings, mode labels, result text
packages/web/src/copy.test.ts
packages/web/src/check-code.ts           # truncate check codes for display
packages/web/src/check-code.test.ts
packages/web/src/history-view.ts         # recent-results view model
packages/web/src/history-view.test.ts
packages/web/src/public-errors.ts        # map technical errors to public messages
packages/web/src/public-errors.test.ts
packages/web/src/verify-view.ts          # plain success/fail view plus technical details
packages/web/src/verify-view.test.ts
packages/web/src/history.ts              # add optional raffleSessionId; groupHistory()
packages/web/src/history.test.ts
packages/web/src/raffle-session.ts       # sessionId, winners, open/close rules
packages/web/src/raffle-session.test.ts
packages/web/src/ids.ts                  # reuse newHistoryId for session ids
packages/web/src/contrast.ts             # tokens after the visual restyle
packages/web/src/contrast.test.ts
packages/web/src/main.ts                 # wire chrome, results, history, verify, toast
packages/web/src/styles.css              # Hobday layout, type, colour, depth
packages/web/index.html                  # public chrome and check-a-result markup
packages/web/src/chrome.test.ts          # static public copy in index.html
```

Do not modify `packages/core`, `packages/worker`, Pages Functions, `schema.sql`, or CLI files.

---

### Task 1: Public copy and result text

**Files:**
- Create: `packages/web/src/copy.ts`
- Create: `packages/web/src/copy.test.ts`
- Test: `packages/web/src/copy.test.ts`

**Interfaces:**
- Consumes: none
- Produces:
  - `COPY` object of exact public strings
  - `modeLabel(mode: HistoryMode): string`
  - `formatDrawResult(mode: HistoryMode, result: unknown): string`
  - `formatRaffleResult(winner: string): string`

- [ ] **Step 1: Write the failing test**

```ts
import { expect, test } from "bun:test";
import {
  COPY,
  formatDrawResult,
  formatRaffleResult,
  modeLabel,
} from "./copy";

test("chrome and trust copy match the spec", () => {
  expect(COPY.skip).toBe("Skip to the draw");
  expect(COPY.eyebrow).toBe("Results you can check");
  expect(COPY.tagline).toBe("Get a random result. You can check it for 90 days.");
  expect(COPY.emptyResult).toBe("Choose a mode, then get a result");
  expect(COPY.getResult).toBe("Get a result");
  expect(COPY.drawWinner).toBe("Draw winner");
  expect(COPY.busy).toBe("Getting a result…");
  expect(COPY.trustSummary).toBe("Why you can trust these results");
  expect(COPY.trustPoints).toEqual([
    "Each result is picked at random.",
    "A saved result comes with a check code.",
    "Anyone with that code can check the result for 90 days.",
    "If a result cannot be saved, it is marked unsigned. You cannot check that result later.",
    "Recent results stay on this device.",
  ]);
  expect(COPY.checkCodeCopied).toBe("Check code copied");
  expect(COPY.checkCodeHelper).toBe(
    "Use this code to check the result. Anyone with the code can view it for 90 days.",
  );
});

test("mode labels and result text are public English", () => {
  expect(modeLabel("number")).toBe("Number");
  expect(modeLabel("list")).toBe("List");
  expect(modeLabel("bool")).toBe("True / False");
  expect(modeLabel("coin")).toBe("Coin");
  expect(modeLabel("dice")).toBe("Dice");
  expect(modeLabel("raffle")).toBe("Raffle");
  expect(formatDrawResult("bool", true)).toBe("True");
  expect(formatDrawResult("bool", false)).toBe("False");
  expect(formatDrawResult("coin", "heads")).toBe("heads");
  expect(formatDrawResult("dice", { faces: [2, 5], sum: 7 })).toBe("2 + 5 = 7");
  expect(formatDrawResult("list", { item: "tacos", index: 1 })).toBe("tacos");
  expect(formatRaffleResult("ann")).toBe("The winner is ann");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test packages/web/src/copy.test.ts`

Expected: FAIL with `Cannot find module './copy'`

- [ ] **Step 3: Write minimal implementation**

```ts
import type { HistoryMode } from "./history";

export const COPY = {
  skip: "Skip to the draw",
  eyebrow: "Results you can check",
  tagline: "Get a random result. You can check it for 90 days.",
  emptyResult: "Choose a mode, then get a result",
  getResult: "Get a result",
  drawWinner: "Draw winner",
  busy: "Getting a result…",
  trustSummary: "Why you can trust these results",
  trustPoints: [
    "Each result is picked at random.",
    "A saved result comes with a check code.",
    "Anyone with that code can check the result for 90 days.",
    "If a result cannot be saved, it is marked unsigned. You cannot check that result later.",
    "Recent results stay on this device.",
  ],
  copyCheckCode: "Copy check code",
  checkThisResult: "Check this result",
  checkCodeCopied: "Check code copied",
  checkCodeHelper:
    "Use this code to check the result. Anyone with the code can view it for 90 days.",
  privacyNote:
    "Names and list items are stored for 90 days. Anyone with the check code can view them.",
  noOptions: "No options. Get a result.",
  lowestNumber: "Lowest number",
  highestNumber: "Highest number",
  listItems: "List items, one per line",
  diceCount: "Number of dice",
  diceSides: "Sides on each die",
  dicePresets: "Common dice",
  pasteNames: "Paste names, one per line",
  replaceNames: "Replace names",
  addName: "Add a name",
  namesLeft: "Names left",
  addNameHint: "Add at least one name.",
  raffleWinners: "Winners in this raffle",
  recentHeading: "Recent results",
  recentNote: "These results stay on this device. The last 20 are kept.",
  clearRecent: "Clear recent results",
  recentEmpty: "No results yet.",
  checkHeading: "Check a result",
  checkCodeLabel: "Check code",
  checkCodePlaceholder: "Paste the check code",
  technicalDetails: "Technical details",
  verifyValid: "This result is valid",
} as const;

const MODE_LABELS: Record<HistoryMode, string> = {
  number: "Number",
  list: "List",
  bool: "True / False",
  coin: "Coin",
  dice: "Dice",
  raffle: "Raffle",
};

export function modeLabel(mode: HistoryMode): string {
  return MODE_LABELS[mode];
}

export function formatDrawResult(mode: HistoryMode, result: unknown): string {
  if (mode === "bool") return result ? "True" : "False";
  if (mode === "number" || mode === "coin") return String(result);
  if (mode === "list" || mode === "raffle") {
    return (result as { item: string }).item;
  }
  const dice = result as { faces: number[]; sum: number };
  return dice.faces.length === 1
    ? String(dice.faces[0])
    : `${dice.faces.join(" + ")} = ${dice.sum}`;
}

export function formatRaffleResult(winner: string): string {
  return `The winner is ${winner}`;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test packages/web/src/copy.test.ts`

Expected: PASS

- [ ] **Step 5: Commit**

Skip unless the user asks.

```bash
git add packages/web/src/copy.ts packages/web/src/copy.test.ts
git commit -m "feat: add public UI copy helpers"
```

---

### Task 2: Check-code display helpers

**Files:**
- Create: `packages/web/src/check-code.ts`
- Create: `packages/web/src/check-code.test.ts`
- Test: `packages/web/src/check-code.test.ts`

**Interfaces:**
- Consumes: none
- Produces: `truncateCheckCode(code: string): string`

- [ ] **Step 1: Write the failing test**

```ts
import { expect, test } from "bun:test";
import { truncateCheckCode } from "./check-code";

test("truncateCheckCode shows the first 8 and last 4 characters", () => {
  expect(truncateCheckCode("a1b2c3d4ffffffffffffffffffffffffffffffffffff9f0e")).toBe(
    "a1b2c3d4…9f0e",
  );
});

test("truncateCheckCode returns short values unchanged", () => {
  expect(truncateCheckCode("abc")).toBe("abc");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test packages/web/src/check-code.test.ts`

Expected: FAIL with `Cannot find module './check-code'`

- [ ] **Step 3: Write minimal implementation**

```ts
export function truncateCheckCode(code: string): string {
  if (code.length <= 12) return code;
  return `${code.slice(0, 8)}…${code.slice(-4)}`;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test packages/web/src/check-code.test.ts`

Expected: PASS

- [ ] **Step 5: Commit**

Skip unless the user asks.

```bash
git add packages/web/src/check-code.ts packages/web/src/check-code.test.ts
git commit -m "feat: truncate public check codes"
```

---

### Task 3: History session id and grouping

**Files:**
- Modify: `packages/web/src/history.ts`
- Modify: `packages/web/src/history.test.ts`
- Test: `packages/web/src/history.test.ts`

**Interfaces:**
- Consumes: `HistoryEntry`, `loadHistory`
- Produces:
  - `HistoryEntry.raffleSessionId?: string`
  - `type HistoryGroup = { kind: "single"; entry: HistoryEntry } | { kind: "raffle"; sessionId: string; entries: HistoryEntry[] }`
  - `groupHistory(entries: HistoryEntry[]): HistoryGroup[]`
  - `isHistoryEntry` accepts optional `raffleSessionId`

- [ ] **Step 1: Write the failing test**

Add to `packages/web/src/history.test.ts`:

```ts
import { groupHistory } from "./history";

test("appendHistory stores raffleSessionId", () => {
  const storage = memoryStorage();
  appendHistory(storage, {
    id: "1",
    at: "2026-12-21T00:00:00.000Z",
    mode: "raffle",
    result: "ann",
    receiptHash: "a".repeat(64),
    raffleSessionId: "session-1",
  });
  expect(loadHistory(storage)[0]?.raffleSessionId).toBe("session-1");
});

test("groupHistory keeps raffle draws from one session together", () => {
  const groups = groupHistory([
    {
      id: "3",
      at: "2026-12-21T00:02:00.000Z",
      mode: "coin",
      result: "heads",
    },
    {
      id: "2",
      at: "2026-12-21T00:01:00.000Z",
      mode: "raffle",
      result: "bob",
      raffleSessionId: "s1",
    },
    {
      id: "1",
      at: "2026-12-21T00:00:00.000Z",
      mode: "raffle",
      result: "ann",
      raffleSessionId: "s1",
    },
  ]);
  expect(groups).toEqual([
    {
      kind: "single",
      entry: {
        id: "3",
        at: "2026-12-21T00:02:00.000Z",
        mode: "coin",
        result: "heads",
      },
    },
    {
      kind: "raffle",
      sessionId: "s1",
      entries: [
        {
          id: "2",
          at: "2026-12-21T00:01:00.000Z",
          mode: "raffle",
          result: "bob",
          raffleSessionId: "s1",
        },
        {
          id: "1",
          at: "2026-12-21T00:00:00.000Z",
          mode: "raffle",
          result: "ann",
          raffleSessionId: "s1",
        },
      ],
    },
  ]);
});

test("groupHistory starts a new group when the session id changes", () => {
  const groups = groupHistory([
    {
      id: "2",
      at: "2026-12-21T00:01:00.000Z",
      mode: "raffle",
      result: "cam",
      raffleSessionId: "s2",
    },
    {
      id: "1",
      at: "2026-12-21T00:00:00.000Z",
      mode: "raffle",
      result: "ann",
      raffleSessionId: "s1",
    },
  ]);
  expect(groups.map((g) => g.kind)).toEqual(["raffle", "raffle"]);
  expect(groups[0]).toMatchObject({ sessionId: "s2" });
  expect(groups[1]).toMatchObject({ sessionId: "s1" });
});

test("groupHistory leaves raffle rows without a session id as singles", () => {
  const groups = groupHistory([
    {
      id: "1",
      at: "2026-12-21T00:00:00.000Z",
      mode: "raffle",
      result: "ann",
    },
  ]);
  expect(groups).toEqual([
    {
      kind: "single",
      entry: {
        id: "1",
        at: "2026-12-21T00:00:00.000Z",
        mode: "raffle",
        result: "ann",
      },
    },
  ]);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test packages/web/src/history.test.ts`

Expected: FAIL because `groupHistory` is not exported, or `raffleSessionId` is dropped

- [ ] **Step 3: Write minimal implementation**

Update `HistoryEntry`:

```ts
export type HistoryEntry = {
  id: string;
  at: string;
  mode: HistoryMode;
  result: string;
  receiptHash?: string;
  raffleSessionId?: string;
};
```

Update `isHistoryEntry`:

```ts
  const sessionOk =
    v.raffleSessionId === undefined || typeof v.raffleSessionId === "string";
  return (
    typeof v.id === "string" &&
    typeof v.at === "string" &&
    typeof v.result === "string" &&
    receiptOk &&
    sessionOk &&
    (v.mode === "number" ||
      v.mode === "list" ||
      v.mode === "bool" ||
      v.mode === "coin" ||
      v.mode === "dice" ||
      v.mode === "raffle")
  );
```

Add grouping:

```ts
export type HistoryGroup =
  | { kind: "single"; entry: HistoryEntry }
  | { kind: "raffle"; sessionId: string; entries: HistoryEntry[] };

export function groupHistory(entries: HistoryEntry[]): HistoryGroup[] {
  const used = new Set<string>();
  const groups: HistoryGroup[] = [];
  for (const entry of entries) {
    if (used.has(entry.id)) continue;
    if (entry.mode === "raffle" && entry.raffleSessionId) {
      const sessionEntries = entries.filter(
        (item) =>
          item.mode === "raffle" &&
          item.raffleSessionId === entry.raffleSessionId,
      );
      for (const item of sessionEntries) used.add(item.id);
      groups.push({
        kind: "raffle",
        sessionId: entry.raffleSessionId,
        entries: sessionEntries,
      });
      continue;
    }
    used.add(entry.id);
    groups.push({ kind: "single", entry });
  }
  return groups;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test packages/web/src/history.test.ts`

Expected: PASS

- [ ] **Step 5: Commit**

Skip unless the user asks.

```bash
git add packages/web/src/history.ts packages/web/src/history.test.ts
git commit -m "feat: group raffle history by session"
```

---

### Task 4: Raffle session identity and winners

**Files:**
- Modify: `packages/web/src/raffle-session.ts`
- Modify: `packages/web/src/raffle-session.test.ts`
- Test: `packages/web/src/raffle-session.test.ts`

**Interfaces:**
- Consumes: `newHistoryId` from `./ids` only at the UI layer. Session helpers accept an injected `newId: () => string`.
- Produces:
  - `RaffleSession = { tickets: string[]; sessionId: string | null; winners: RaffleWinner[] }`
  - `RaffleWinner = { name: string; receiptHash?: string }`
  - `createRaffleSession(): RaffleSession`
  - existing ticket helpers keep working and also start/close sessions
  - `recordRaffleWinner(session, winner): RaffleSession`
  - public error strings from ticket helpers, already in spec English

- [ ] **Step 1: Write the failing test**

Replace the existing raffle tests that expect the old English, then add:

```ts
test("createRaffleSession starts closed with no winners", () => {
  expect(createRaffleSession()).toEqual({
    tickets: [],
    sessionId: null,
    winners: [],
  });
});

test("pasteTickets opens a session when names first appear", () => {
  const session = pasteTickets(createRaffleSession(), "ann\nbob", () => "s1");
  expect(session.sessionId).toBe("s1");
  expect(session.tickets).toEqual(["ann", "bob"]);
  expect(session.winners).toEqual([]);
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
  session = recordRaffleWinner(session, { name: "ann", receiptHash: "a".repeat(64) });
  session = removeTicket(session, 0);
  expect(session).toEqual({ tickets: [], sessionId: null, winners: [] });
});

test("recordRaffleWinner appends to the open session", () => {
  let session = pasteTickets(createRaffleSession(), "ann\nbob", () => "s1");
  session = recordRaffleWinner(session, { name: "bob" });
  session = recordRaffleWinner(session, { name: "ann" });
  expect(session.winners.map((w) => w.name)).toEqual(["bob", "ann"]);
});

test("pasteTickets public errors use names, not tickets", () => {
  expect(() =>
    pasteTickets({ tickets: ["ann"], sessionId: "s1", winners: [] }, "  \n", () => "s2"),
  ).toThrow("Paste at least one name to replace the list.");
});
```

Update earlier tests so `createRaffleSession()` and returned sessions include `sessionId` and `winners`. Pass `() => "s1"` into `pasteTickets` / `addTicket` where a session may start.

Keep `reconcileRaffleWinner` behaviour. It still receives ticket arrays, then the UI copies the live session after a successful reconcile.

Change `reconcileRaffleWinner` error to:

`The names changed while the winner was being drawn, so the winner was not removed.`

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test packages/web/src/raffle-session.test.ts`

Expected: FAIL on missing `sessionId` / new helpers / old English strings

- [ ] **Step 3: Write minimal implementation**

```ts
export type RaffleWinner = { name: string; receiptHash?: string };

export type RaffleSession = {
  tickets: string[];
  sessionId: string | null;
  winners: RaffleWinner[];
};

const MAX_TICKETS = 200;
const MAX_CHARS = 200;

export function createRaffleSession(): RaffleSession {
  return { tickets: [], sessionId: null, winners: [] };
}

function closeIfEmpty(session: RaffleSession): RaffleSession {
  if (session.tickets.length > 0) return session;
  return createRaffleSession();
}

function openSession(session: RaffleSession, newId: () => string): RaffleSession {
  if (session.tickets.length === 0) return createRaffleSession();
  if (session.sessionId) return session;
  return { ...session, sessionId: newId(), winners: [] };
}

function normalizeTicket(value: string): string {
  const ticket = value.trim();
  if (ticket.length > MAX_CHARS) {
    throw new Error("Each name must be 200 characters or fewer.");
  }
  return ticket;
}

function assertCap(tickets: string[]): void {
  if (tickets.length > MAX_TICKETS) {
    throw new Error("You can add up to 200 names.");
  }
}

export function pasteTickets(
  session: RaffleSession,
  raw: string,
  newId: () => string,
): RaffleSession {
  const tickets = raw
    .split("\n")
    .map((line) => normalizeTicket(line))
    .filter(Boolean);
  if (tickets.length === 0 && session.tickets.length > 0) {
    throw new Error("Paste at least one name to replace the list.");
  }
  assertCap(tickets);
  if (tickets.length === 0) return createRaffleSession();
  return { tickets, sessionId: newId(), winners: [] };
}

export function addTicket(
  session: RaffleSession,
  value: string,
  newId: () => string,
): RaffleSession {
  const ticket = normalizeTicket(value);
  if (!ticket) return session;
  const tickets = [...session.tickets, ticket];
  assertCap(tickets);
  return openSession({ ...session, tickets }, newId);
}

export function removeTicket(session: RaffleSession, index: number): RaffleSession {
  return closeIfEmpty({
    ...session,
    tickets: session.tickets.filter((_, i) => i !== index),
  });
}

export function applyWinner(session: RaffleSession, index: number): RaffleSession {
  return removeTicket(session, index);
}

export function recordRaffleWinner(
  session: RaffleSession,
  winner: RaffleWinner,
): RaffleSession {
  if (!session.sessionId) return session;
  return { ...session, winners: [...session.winners, winner] };
}
```

Update `reconcileRaffleWinner` so a successful result returns:

```ts
return {
  ok: true,
  session: removeTicket(
    { tickets: [...live], sessionId: null, winners: [] },
    pick.index,
  ),
};
```

The UI must merge the remaining tickets back onto the live session id and winners. Do that in Task 8, not here.

Also update the error:

```ts
error: "The names changed while the winner was being drawn, so the winner was not removed.",
```

Keep `reconcileRaffleWinner` taking `readonly string[]` lists so existing call sites stay simple. Task 8 will restore `sessionId` and `winners` after a successful reconcile.

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test packages/web/src/raffle-session.test.ts`

Expected: PASS

- [ ] **Step 5: Commit**

Skip unless the user asks.

```bash
git add packages/web/src/raffle-session.ts packages/web/src/raffle-session.test.ts
git commit -m "feat: track raffle session ids and winners"
```

---

### Task 5: Verify view model

**Files:**
- Create: `packages/web/src/verify-view.ts`
- Create: `packages/web/src/verify-view.test.ts`
- Test: `packages/web/src/verify-view.test.ts`

**Interfaces:**
- Consumes: `ReceiptBody`, `VerifyFail["reason"]`, `formatDrawResult`, `COPY`
- Produces:
  - `VERIFY_FAIL_MESSAGES`
  - `formatVerifySuccessView(body: ReceiptBody, checkCode: string)`
  - `formatVerifyFailView(reason: VerifyFail["reason"])`

- [ ] **Step 1: Write the failing test**

```ts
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test packages/web/src/verify-view.test.ts`

Expected: FAIL with `Cannot find module './verify-view'`

- [ ] **Step 3: Write minimal implementation**

```ts
import type { ReceiptBody } from "../../worker/src/canonical";
import { COPY, formatDrawResult, modeLabel } from "./copy";
import type { VerifyFail } from "./verify";

export const VERIFY_FAIL_MESSAGES: Record<VerifyFail["reason"], string> = {
  "not-found": "This check code was not found, or it has expired.",
  "hash-mismatch": "This result does not match the check code.",
  "bad-signature": "This result could not be confirmed.",
  "bad-hash": "Enter the full check code.",
  unavailable: "This result cannot be checked at the moment. Try again later.",
};

export function formatVerifySuccessView(body: ReceiptBody, checkCode: string) {
  return {
    headline: COPY.verifyValid,
    result: formatDrawResult(body.mode, body.result),
    date: new Date(body.issuedAt).toLocaleString(),
    technical: [
      `Mode: ${modeLabel(body.mode)}`,
      `Inputs: ${JSON.stringify(body.inputs)}`,
      `Result: ${JSON.stringify(body.result)}`,
      `Check code: ${checkCode}`,
      `Issued: ${body.issuedAt}`,
      `Expires: ${body.expiresAt}`,
      "Check outcome: valid",
    ],
  };
}

export function formatVerifyFailView(reason: VerifyFail["reason"]) {
  return {
    message: VERIFY_FAIL_MESSAGES[reason],
    technical: [`Check outcome: ${reason}`],
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test packages/web/src/verify-view.test.ts`

Expected: PASS

- [ ] **Step 5: Commit**

Skip unless the user asks.

```bash
git add packages/web/src/verify-view.ts packages/web/src/verify-view.test.ts
git commit -m "feat: present check results in plain English"
```

---

### Task 6: Public error mapping

**Files:**
- Create: `packages/web/src/public-errors.ts`
- Create: `packages/web/src/public-errors.test.ts`
- Test: `packages/web/src/public-errors.test.ts`

**Interfaces:**
- Consumes: technical messages currently thrown by raffle helpers, Worker validation, and `@randyrand/core`
- Produces: `toPublicError(message: string): string`

- [ ] **Step 1: Write the failing test**

```ts
import { expect, test } from "bun:test";
import { toPublicError } from "./public-errors";

test("toPublicError maps known technical messages", () => {
  expect(toPublicError("each ticket must be at most 200 characters")).toBe(
    "Each name must be 200 characters or fewer.",
  );
  expect(toPublicError("raffle cannot exceed 200 tickets")).toBe(
    "You can add up to 200 names.",
  );
  expect(toPublicError("raffle must not be empty")).toBe("Add at least one name.");
  expect(toPublicError("list must not be empty")).toBe(
    "Add at least one list item.",
  );
  expect(toPublicError("items must contain 1 to 200 entries")).toBe(
    "You can add up to 200 list items.",
  );
  expect(toPublicError("each entry must be at most 200 characters")).toBe(
    "Each list item must be 200 characters or fewer.",
  );
  expect(toPublicError("min must be <= max")).toBe(
    "The lowest number must be less than or equal to the highest number.",
  );
  expect(toPublicError("min and max must be numbers")).toBe(
    "Enter whole numbers for the lowest and highest numbers.",
  );
  expect(toPublicError("dice count must be an integer from 1 to 100")).toBe(
    "Enter a whole number of dice from 1 to 100.",
  );
  expect(toPublicError("dice sides must be an integer >= 2")).toBe(
    "Enter 2 or more sides on each die.",
  );
  expect(
    toPublicError(
      "Web Crypto is unavailable in this browser. randyrand cannot fall back to insecure randomness.",
    ),
  ).toBe("This browser cannot create a secure random result.");
});

test("toPublicError keeps already-public messages", () => {
  expect(toPublicError("Paste at least one name to replace the list.")).toBe(
    "Paste at least one name to replace the list.",
  );
});

test("toPublicError hides unknown technical messages", () => {
  expect(toPublicError("unknown mode")).toBe(
    "Could not get a result. Check the form and try again.",
  );
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test packages/web/src/public-errors.test.ts`

Expected: FAIL with `Cannot find module './public-errors'`

- [ ] **Step 3: Write minimal implementation**

```ts
const PUBLIC = new Set([
  "Each name must be 200 characters or fewer.",
  "You can add up to 200 names.",
  "Add at least one name.",
  "Paste at least one name to replace the list.",
  "The names changed while the winner was being drawn, so the winner was not removed.",
  "Each list item must be 200 characters or fewer.",
  "You can add up to 200 list items.",
  "Add at least one list item.",
  "The lowest number must be less than or equal to the highest number.",
  "Enter whole numbers for the lowest and highest numbers.",
  "Enter a whole number of dice from 1 to 100.",
  "Enter 2 or more sides on each die.",
  "This browser cannot create a secure random result.",
  "Could not get a result. Check the form and try again.",
]);

const MAP: Record<string, string> = {
  "each ticket must be at most 200 characters":
    "Each name must be 200 characters or fewer.",
  "raffle cannot exceed 200 tickets": "You can add up to 200 names.",
  "raffle must not be empty": "Add at least one name.",
  "list must not be empty": "Add at least one list item.",
  "items must contain 1 to 200 entries": "You can add up to 200 list items.",
  "tickets must contain 1 to 200 entries": "You can add up to 200 names.",
  "each entry must be at most 200 characters":
    "Each list item must be 200 characters or fewer.",
  "min must be <= max":
    "The lowest number must be less than or equal to the highest number.",
  "min and max must be numbers":
    "Enter whole numbers for the lowest and highest numbers.",
  "min must be a safe integer":
    "Enter whole numbers for the lowest and highest numbers.",
  "max must be a safe integer":
    "Enter whole numbers for the lowest and highest numbers.",
  "count and sides must be numbers": "Enter a whole number of dice from 1 to 100.",
  "dice count must be an integer from 1 to 100":
    "Enter a whole number of dice from 1 to 100.",
  "dice sides must be an integer >= 2": "Enter 2 or more sides on each die.",
  "Web Crypto is unavailable in this browser. randyrand cannot fall back to insecure randomness.":
    "This browser cannot create a secure random result.",
  "Web Crypto is unavailable. randyrand will not use insecure Math.random().":
    "This browser cannot create a secure random result.",
};

export function toPublicError(message: string): string {
  if (PUBLIC.has(message)) return message;
  return MAP[message] ?? "Could not get a result. Check the form and try again.";
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test packages/web/src/public-errors.test.ts`

Expected: PASS

- [ ] **Step 5: Commit**

Skip unless the user asks.

```bash
git add packages/web/src/public-errors.ts packages/web/src/public-errors.test.ts
git commit -m "feat: map draw errors to public copy"
```

---

### Task 7: Page chrome and control copy

**Files:**
- Modify: `packages/web/index.html`
- Modify: `packages/web/src/main.ts`
- Test: existing unit tests plus a later browser check. Add no DOM test harness.

**Interfaces:**
- Consumes: `COPY`, `toPublicError`, `modeLabel`
- Produces: updated static chrome and control labels. Result, history, and verify behaviour stay until later tasks if needed, but chrome strings must change in this task.

- [ ] **Step 1: Write a failing string check**

Create `packages/web/src/chrome.test.ts`:

```ts
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { COPY } from "./copy";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("index.html uses the public chrome copy", () => {
  expect(html).toContain(COPY.skip);
  expect(html).toContain(COPY.eyebrow);
  expect(html).toContain(COPY.tagline);
  expect(html).toContain(COPY.trustSummary);
  expect(html).toContain(COPY.emptyResult);
  expect(html).toContain(COPY.getResult);
  expect(html).toContain(COPY.checkHeading);
  expect(html).toContain(COPY.checkCodeLabel);
  expect(html).toContain(COPY.recentHeading);
  expect(html).not.toContain("Cloudflare");
  expect(html).not.toContain("Receipt hash");
  expect(html).not.toContain("Verify receipt");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test packages/web/src/chrome.test.ts`

Expected: FAIL because current HTML still has `Skip to generator`, Cloudflare tagline, and `Verify receipt`

- [ ] **Step 3: Update HTML and control rendering**

In `packages/web/index.html`:

- meta description = `Get a random result. You can check it for 90 days.`
- skip link = `Skip to the draw`, href stays `#panel`
- eyebrow = `Results you can check`
- tagline = `Get a random result. You can check it for 90 days.`
- after tagline, add:

```html
<details class="trust">
  <summary>Why you can trust these results</summary>
  <ul>
    <li>Each result is picked at random.</li>
    <li>A saved result comes with a check code.</li>
    <li>Anyone with that code can check the result for 90 days.</li>
    <li>If a result cannot be saved, it is marked unsigned. You cannot check that result later.</li>
    <li>Recent results stay on this device.</li>
  </ul>
</details>
```

- empty result = `Choose a mode, then get a result`
- primary button = `Get a result`
- check section heading = `Check a result`
- field label = `Check code`
- placeholder = `Paste the check code`
- check button = `Check this result`
- history heading = `Recent results`
- history note = `These results stay on this device. The last 20 are kept.`
- clear button = `Clear recent results`

In `main.ts` `renderControls()` and `updateGenerateLabel()`:

- Lowest number / Highest number
- List items, one per line
- `No options. Get a result.`
- Number of dice / Sides on each die / Common dice
- Paste names, one per line / Replace names / Add a name / Names left / Add at least one name.
- privacy note from `COPY.privacyNote`
- generate label `Get a result` except raffle `Draw winner`
- busy text `Getting a result…`
- fatal banner uses `toPublicError(...)`

Keep raffle lock, snapshot, and fallback behaviour unchanged.

`pasteTickets` and `addTicket` now need `newHistoryId`. Pass `newHistoryId` at those call sites so the file still compiles. Full raffle winner UI can wait until Task 8.

- [ ] **Step 4: Run tests**

Run: `bun test packages/web/src/chrome.test.ts packages/web/src/copy.test.ts packages/web/src/raffle-session.test.ts`

Expected: PASS

Then run: `bun test`

Expected: PASS. If `main.ts` compile/runtime tests are absent, also run `bun run build:web` and expect success.

- [ ] **Step 5: Commit**

Skip unless the user asks.

```bash
git add packages/web/index.html packages/web/src/main.ts packages/web/src/chrome.test.ts
git commit -m "feat: switch page chrome to public copy"
```

---

### Task 8: Result panel, raffle winners, and check-code group

**Files:**
- Modify: `packages/web/index.html`
- Modify: `packages/web/src/main.ts`
- Modify: `packages/web/src/chrome.test.ts`

**Interfaces:**
- Consumes: `formatDrawResult`, `formatRaffleResult`, `COPY`, `truncateCheckCode`, `recordRaffleWinner`, `toPublicError`
- Produces: result panel shows raffle winner copy, session winners, grouped check code actions, and the copy toast

- [ ] **Step 1: Extend the chrome test**

```ts
test("result panel markup groups the check code", () => {
  expect(html).toContain('id="check-code-group"');
  expect(html).toContain("Copy check code");
  expect(html).toContain("Check this result");
  expect(html).toContain(COPY.checkCodeHelper);
  expect(html).toContain('id="copy-toast"');
  expect(html).toContain('id="raffle-winners"');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test packages/web/src/chrome.test.ts`

Expected: FAIL on missing check-code group and raffle winners markup

- [ ] **Step 3: Update markup and `main.ts`**

Replace the receipt row with:

```html
<div id="raffle-winners" class="raffle-winners hidden">
  <h2>Winners in this raffle</h2>
  <ol id="raffle-winners-list"></ol>
</div>
<div id="check-code-group" class="check-code-group hidden">
  <p class="check-code-label">Check code</p>
  <p id="receipt" class="receipt" aria-label="Check code"></p>
  <p class="field-note">Use this code to check the result. Anyone with the code can view it for 90 days.</p>
  <div class="receipt-actions">
    <button type="button" id="copy-hash" class="text-btn">Copy check code</button>
    <button type="button" id="verify-open" class="text-btn">Check this result</button>
  </div>
</div>
<p id="unsigned" class="unsigned hidden" role="status"></p>
<p id="copy-toast" class="copy-toast hidden" role="status">Check code copied</p>
```

In `main.ts`:

- `formatResult` uses `formatDrawResult`. For raffle display, `resultEl` shows `formatRaffleResult(name)` while history still stores the winning name.
- After a raffle draw, call `recordRaffleWinner` with the winning name and optional check code, then render `#raffle-winners-list`.
- After a successful `reconcileRaffleWinner`, copy remaining tickets onto the live session and keep `sessionId` and `winners`. If the list is now empty, `removeTicket` / empty tickets close the session.
- Show `#raffle-winners` only while a session is open and `winners.length > 0`.
- Signed draws show `#check-code-group` with the full code in `#receipt`.
- Copy writes the full code and shows `#copy-toast` for about 2 seconds.
- Unsigned draws hide the check-code group and show `Unsigned — not stored, not verifiable`.
- `recordSuccess` stores `raffleSessionId` on raffle draws when a session is open.
- Bool visual uses `True` / `False`.
- `showError` uses `toPublicError`.
- Leaving raffle mode does not reset `raffleSession`.

- [ ] **Step 4: Run tests**

Run: `bun test && bun run build:web`

Expected: PASS and a successful web build

- [ ] **Step 5: Commit**

Skip unless the user asks.

```bash
git add packages/web/index.html packages/web/src/main.ts packages/web/src/chrome.test.ts
git commit -m "feat: group check codes and raffle session winners"
```

---

### Task 9: Recent results UI

**Files:**
- Create: `packages/web/src/history-view.ts`
- Create: `packages/web/src/history-view.test.ts`
- Modify: `packages/web/src/main.ts`
- Test: `packages/web/src/history-view.test.ts`

**Interfaces:**
- Consumes: `groupHistory`, `truncateCheckCode`, `modeLabel`, `COPY.checkCodeCopied`
- Produces: `historyView(entries: HistoryEntry[])` and recent-results DOM that uses it

- [ ] **Step 1: Write the failing test**

```ts
import { expect, test } from "bun:test";
import { historyView } from "./history-view";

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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test packages/web/src/history-view.test.ts`

Expected: FAIL with missing module

- [ ] **Step 3: Implement `history-view.ts` and render it from `main.ts`**

```ts
import { truncateCheckCode } from "./check-code";
import { modeLabel } from "./copy";
import { groupHistory, type HistoryEntry } from "./history";

export function historyView(entries: HistoryEntry[]) {
  return groupHistory(entries).map((group) => {
    if (group.kind === "single") {
      return {
        kind: "single" as const,
        modeLabel: modeLabel(group.entry.mode),
        result: group.entry.result,
        at: group.entry.at,
        checkCode: group.entry.receiptHash ?? null,
        truncatedCheckCode: group.entry.receiptHash
          ? truncateCheckCode(group.entry.receiptHash)
          : null,
      };
    }
    return {
      kind: "raffle" as const,
      modeLabel: "Raffle",
      sessionId: group.sessionId,
      entries: group.entries.map((entry) => ({
        result: entry.result,
        at: entry.at,
        checkCode: entry.receiptHash ?? null,
        truncatedCheckCode: entry.receiptHash
          ? truncateCheckCode(entry.receiptHash)
          : null,
      })),
    };
  });
}
```

`renderHistory()` builds DOM from this view. Each truncated code is a button. Click copies the full code and shows `Check code copied`. Unsigned rows have no code button.

- [ ] **Step 4: Run tests**

Run: `bun test packages/web/src/history-view.test.ts packages/web/src/history.test.ts && bun run build:web`

Expected: PASS

- [ ] **Step 5: Commit**

Skip unless the user asks.

```bash
git add packages/web/src/history-view.ts packages/web/src/history-view.test.ts packages/web/src/main.ts
git commit -m "feat: show grouped recent results with check codes"
```

---

### Task 10: Check a result UI

**Files:**
- Modify: `packages/web/index.html`
- Modify: `packages/web/src/main.ts`
- Modify: `packages/web/src/chrome.test.ts`

**Interfaces:**
- Consumes: `formatVerifySuccessView`, `formatVerifyFailView`, `verifyReceipt`
- Produces: plain success/fail first; `Technical details` collapsed by default

- [ ] **Step 1: Extend the chrome test**

```ts
test("check a result keeps technical details collapsed", () => {
  expect(html).toContain("<details");
  expect(html).toContain("Technical details");
  expect(html).toContain('id="verify-technical"');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test packages/web/src/chrome.test.ts`

Expected: FAIL until the details markup exists

- [ ] **Step 3: Update verify markup and `runVerify`**

```html
<div id="verify-out" class="verify-out" role="status"></div>
<details id="verify-technical-wrap" class="verify-technical hidden">
  <summary>Technical details</summary>
  <pre id="verify-technical"></pre>
</details>
```

`runVerify()`:

- On success, render headline, result, and date in `#verify-out`. Put technical lines in `#verify-technical`. Show the details element closed.
- On fail, render the public message first. Put the technical reason in the same closed details section.
- Keep `?verify=<code>` behaviour.
- Keep the free-function `fetch` call inside `verifyReceipt`. Do not call `opts.fetchFn(...)`.

- [ ] **Step 4: Run tests**

Run: `bun test && bun run build:web`

Expected: PASS

- [ ] **Step 5: Commit**

Skip unless the user asks.

```bash
git add packages/web/index.html packages/web/src/main.ts packages/web/src/chrome.test.ts
git commit -m "feat: show plain check results with collapsed details"
```

---

### Task 11: Visual design and contrast tokens

**Files:**
- Modify: `packages/web/src/styles.css`
- Modify: `packages/web/src/contrast.ts`
- Modify: `packages/web/src/contrast.test.ts`
- Test: `packages/web/src/contrast.test.ts`

**Interfaces:**
- Consumes: current green palette, WCAG floors
- Produces: Hobday-aligned tokens and layout. Contrast tests still pass.

- [ ] **Step 1: Write the failing contrast tests for the new border token**

Add to `contrast.ts` / tests after choosing tokens. First add the test that current faint `--line` would fail if reused as the container border:

```ts
test("container borders meet 3:1 against surface and page", () => {
  expect(contrastRatio(LIGHT.border, LIGHT.surface)).toBeGreaterThanOrEqual(3);
  expect(contrastRatio(LIGHT.border, LIGHT.paper)).toBeGreaterThanOrEqual(3);
  expect(contrastRatio(DARK.border, DARK.surface)).toBeGreaterThanOrEqual(3);
  expect(contrastRatio(DARK.border, DARK.paper)).toBeGreaterThanOrEqual(3);
});
```

Also assert body tokens are not pure black or white:

```ts
test("neutrals are near-black or near-white", () => {
  expect(LIGHT.ink).not.toBe("#000000");
  expect(LIGHT.paper).not.toBe("#ffffff");
  expect(DARK.ink).not.toBe("#ffffff");
  expect(DARK.paper).not.toBe("#000000");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test packages/web/src/contrast.test.ts`

Expected: FAIL because `border` is missing from `ThemeTokens`

- [ ] **Step 3: Update tokens and CSS**

Add `border` to `ThemeTokens`. Start with:

- Light: paper `#f3faf6`, surface `#f7fcf9`, ink `#0b1f1c`, muted `#2a4741`, field `#6b8780`, border `#5d7a73`
- Dark: paper `#10211c`, surface `#17342c`, ink `#e7f7f0`, muted `#c5e6d8`, field `#6f958a`, border `#7ea196`

If a contrast assertion fails, darken or lighten only that token until the floor is met. Keep the green tint.

Rewrite `styles.css` to:

- `font-size: 16px; line-height: 1.5` on `body`
- simpler page background: one colour or a very light vertical wash, no stacked radial blobs
- `.shell { width: min(40rem, calc(100% - 2rem)); }` and 16px side margins
- left-align tagline, trust text, labels, and history; brand may stay centred
- remove uppercase tracked eyebrow
- 8px scale for gap, padding, and radii: 8 / 16 / 24 / 32 / 48
- panel radius 24px, padding 24px; inner blocks radius 8px
- no `box-shadow` in dark mode; remove panel and CTA shadows in both themes so depth is border plus surface colour only
- labels and helper text at least 16px
- buttons: min-height 48px; padding `12px 24px`
- `.cta` full width
- small screens: one column, full-width primary and check actions
- field borders use `--field-border`; container borders use `--border`
- closer surfaces stay lighter than the page: light surface on paper, dark surface lighter than paper
- keep `:focus-visible`, skip link, 44px+ targets, and `prefers-reduced-motion`
- keep two typefaces: Bricolage Grotesque and IBM Plex Sans
- coin, dice, and bool visuals may stay, but drop heavy shadows in dark mode
- do not stack a panel border against another hard rule; use spacing instead of a second divider
- keep history time and truncated check code in one column under each result

Update `LIGHT` / `DARK` in `contrast.ts` to the same hex values used in CSS.

- [ ] **Step 4: Run tests**

Run: `bun test packages/web/src/contrast.test.ts && bun run build:web`

Expected: PASS

- [ ] **Step 5: Commit**

Skip unless the user asks.

```bash
git add packages/web/src/styles.css packages/web/src/contrast.ts packages/web/src/contrast.test.ts
git commit -m "feat: restyle the page with safer visual rules"
```

---

### Task 12: Browser verification

**Files:**
- Modify only if QA finds a defect in the files above
- Test: browser on the local Pages server

**Interfaces:**
- Consumes: the running app
- Produces: evidence that the spec flows work at desktop and 320px, in light and dark mode

- [ ] **Step 1: Start or reuse the local Pages server**

If nothing is serving the built app with D1, run from the repo root:

```bash
bun run build:web
bunx wrangler pages dev
```

Open the printed local URL.

- [ ] **Step 2: Exercise the public flows**

1. Confirm tagline, trust disclosure, and that Cloudflare / hash / receipt / verify jargon is gone from the main UI.
2. Number draw: result, grouped check code, copy toast `Check code copied`, `Check this result`.
3. Check a result: `This result is valid`, result, date, then open `Technical details`.
4. Raffle: paste names, draw twice. Result says `The winner is`. Session winners list grows. Recent results show one raffle group.
5. Replace the raffle list and draw again. A new history group appears.
6. Leave Raffle and come back. The same session remains.
7. Empty the list. The session winners list clears.
8. History truncated check code copies the full code.
9. Toggle dark mode. No drop shadows. Text remains readable.
10. Repeat layout at 320px: one column, full-width primary action, check code wraps.

- [ ] **Step 3: Run the full suite**

Run: `bun test && bun run build:web`

Expected: all tests pass and the web build succeeds.

- [ ] **Step 4: Fix any QA defect with a failing test first**

If a helper or copy bug appears, add or extend a unit test, watch it fail, then fix. If the bug is visual only, fix CSS and re-check contrast tests and the browser.

- [ ] **Step 5: Commit**

Skip unless the user asks.

---

## Self-review

Spec coverage:

- Wording, chrome, trust explainer, mode labels, privacy note: Tasks 1 and 7
- Result panel, raffle winner copy, check-code group, toast: Tasks 1, 2, and 8
- Raffle session open/close and `raffleSessionId`: Tasks 3, 4, and 8
- Recent results grouping and truncated codes: Tasks 3 and 9
- Check a result plain view and collapsed technical details: Tasks 5 and 10
- Public errors: Tasks 4 and 6
- Hobday visual rules and WCAG: Task 11
- Browser light/dark/320px: Task 12
- Unsigned fallback string unchanged: Task 8 keeps `unsignedLabel()`
- CLI/README unchanged: no tasks touch them

No TBD placeholders. Helper names used later match Tasks 1–6.
