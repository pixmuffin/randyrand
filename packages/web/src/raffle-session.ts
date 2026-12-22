export type RaffleWinner = {
  name: string;
  prize?: string;
  receiptHash?: string;
};

export type RaffleSession = {
  tickets: string[];
  prizes: string[];
  sessionId: string | null;
  winners: RaffleWinner[];
  finished: boolean;
  verified: boolean;
  sessionCheckCode: string | null;
};

const MAX_TICKETS = 200;
const MAX_CHARS = 200;

export function createRaffleSession(): RaffleSession {
  return {
    tickets: [],
    prizes: [],
    sessionId: null,
    winners: [],
    finished: false,
    verified: true,
    sessionCheckCode: null,
  };
}

function closeIfEmpty(session: RaffleSession): RaffleSession {
  if (session.tickets.length > 0) return session;
  if (session.finished) return session;
  return createRaffleSession();
}

function openSession(session: RaffleSession, newId: () => string): RaffleSession {
  if (session.tickets.length === 0) return session.finished ? session : createRaffleSession();
  if (session.sessionId) return { ...session, finished: false };
  return { ...session, sessionId: newId(), winners: [], finished: false };
}

function normalizeEntry(value: string, tooLong: string): string {
  const entry = value.trim();
  if (entry.length > MAX_CHARS) {
    throw new Error(tooLong);
  }
  return entry;
}

function normalizeTicket(value: string): string {
  return normalizeEntry(value, "Each name must be 200 characters or fewer.");
}

function assertCap(tickets: string[]): void {
  if (tickets.length > MAX_TICKETS) {
    throw new Error("You can add up to 200 names.");
  }
}

function parseLines(raw: string, tooLong: string): string[] {
  return raw
    .split("\n")
    .map((line) => normalizeEntry(line, tooLong))
    .filter(Boolean);
}

export function pasteTickets(
  session: RaffleSession,
  raw: string,
  newId: () => string,
): RaffleSession {
  const tickets = parseLines(raw, "Each name must be 200 characters or fewer.");
  if (tickets.length === 0 && session.tickets.length > 0) {
    throw new Error("Paste at least one name to replace the list.");
  }
  assertCap(tickets);
  if (tickets.length === 0) return createRaffleSession();
  return {
    ...createRaffleSession(),
    tickets,
    prizes: session.prizes,
    sessionId: newId(),
  };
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

export function finishDraw(session: RaffleSession, index: number): RaffleSession {
  const tickets = session.tickets.filter((_, i) => i !== index);
  return {
    ...session,
    tickets,
    finished: tickets.length === 0,
  };
}

export function continueRaffle(session: RaffleSession): RaffleSession {
  return { ...session, finished: false };
}

export function startNewRaffle(): RaffleSession {
  return createRaffleSession();
}

export function setRemainingPrizes(
  session: RaffleSession,
  raw: string,
): RaffleSession {
  const prizes = parseLines(raw, "Each prize must be 200 characters or fewer.");
  if (prizes.length > MAX_TICKETS) {
    throw new Error("You can add up to 200 prizes.");
  }
  return { ...session, prizes };
}

export function takePrize(session: RaffleSession): {
  session: RaffleSession;
  prize?: string;
} {
  const [prize, ...rest] = session.prizes;
  return {
    session: { ...session, prizes: rest },
    ...(prize ? { prize } : {}),
  };
}

export function markUnverified(session: RaffleSession): RaffleSession {
  return { ...session, verified: false };
}

export function setSessionCheckCode(
  session: RaffleSession,
  sessionCheckCode: string,
): RaffleSession {
  if (!session.verified) return session;
  return { ...session, sessionCheckCode };
}

export type RaffleReconcile =
  | { ok: true; session: RaffleSession }
  | { ok: false; error: string };

export function reconcileRaffleWinner(
  snapshot: readonly string[],
  live: readonly string[],
  pick: { index: number; item: string },
): RaffleReconcile {
  const unchanged =
    live.length === snapshot.length && live.every((t, i) => t === snapshot[i]);
  if (!unchanged || snapshot[pick.index] !== pick.item) {
    return {
      ok: false,
      error:
        "The names changed while the winner was being drawn, so the winner was not removed.",
    };
  }
  return {
    ok: true,
    session: finishDraw(
      { ...createRaffleSession(), tickets: [...live], sessionId: "reconcile" },
      pick.index,
    ),
  };
}
