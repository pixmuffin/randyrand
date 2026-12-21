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
    session: removeTicket(
      { tickets: [...live], sessionId: null, winners: [] },
      pick.index,
    ),
  };
}