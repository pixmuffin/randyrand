import { ValidationError } from "./errors";
import { randomInt, type Rng } from "./rng";

export function randomNumber(rng: Rng, min: number, max: number): number {
  return randomInt(rng, min, max);
}

export function randomListItem(rng: Rng, items: string[]): string {
  if (items.length === 0) {
    throw new ValidationError("list must not be empty");
  }
  return items[randomInt(rng, 0, items.length - 1)]!;
}

export function drawRaffleTicket(
  rng: Rng,
  tickets: string[],
): { item: string; index: number } {
  if (tickets.length === 0) {
    throw new ValidationError("raffle must not be empty");
  }
  const index = randomInt(rng, 0, tickets.length - 1);
  return { item: tickets[index]!, index };
}

export function randomBool(rng: Rng): boolean {
  return randomInt(rng, 0, 1) === 1;
}

export function flipCoin(rng: Rng): "heads" | "tails" {
  return randomInt(rng, 0, 1) === 1 ? "heads" : "tails";
}

export function rollDice(
  rng: Rng,
  count: number,
  sides: number,
): { faces: number[]; sum: number } {
  if (!Number.isSafeInteger(count) || count < 1 || count > 100) {
    throw new ValidationError("dice count must be an integer from 1 to 100");
  }
  if (!Number.isSafeInteger(sides) || sides < 2) {
    throw new ValidationError("dice sides must be an integer >= 2");
  }
  const faces = Array.from({ length: count }, () => randomInt(rng, 1, sides));
  return { faces, sum: faces.reduce((a, b) => a + b, 0) };
}
