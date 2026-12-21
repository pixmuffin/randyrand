import { expect, test } from "bun:test";
import { ValidationError } from "./errors";
import {
  drawRaffleTicket,
  flipCoin,
  randomBool,
  randomListItem,
  randomNumber,
  rollDice,
} from "./generators";
import type { Rng } from "./rng";

function seqRng(bytes: number[]): Rng {
  let i = 0;
  return {
    getRandomBytes(n) {
      const out = new Uint8Array(n);
      for (let j = 0; j < n; j++) out[j] = bytes[i++] ?? 0;
      return out;
    },
  };
}

test("randomNumber returns value in degenerate range", () => {
  expect(randomNumber(seqRng([0, 0, 0, 0, 0, 0, 0, 0]), 1, 1)).toBe(1);
});

test("randomListItem rejects empty", () => {
  expect(() => randomListItem(seqRng([]), [])).toThrow(ValidationError);
});

test("randomListItem picks by index", () => {
  expect(randomListItem(seqRng([0, 0, 0, 0, 0, 0, 0, 0]), ["a", "b"])).toBe(
    "a",
  );
});

test("randomBool maps zero entropy to false", () => {
  expect(randomBool(seqRng([0, 0, 0, 0, 0, 0, 0, 0]))).toBe(false);
});

test("flipCoin maps zero entropy to tails", () => {
  expect(flipCoin(seqRng([0, 0, 0, 0, 0, 0, 0, 0]))).toBe("tails");
});

test("rollDice validates count and sides", () => {
  expect(() => rollDice(seqRng([]), 0, 6)).toThrow(ValidationError);
  expect(() => rollDice(seqRng([]), 1, 1)).toThrow(ValidationError);
});

test("rollDice returns faces and sum", () => {
  const r = rollDice(seqRng(new Array(64).fill(0)), 2, 6);
  expect(r.faces).toEqual([1, 1]);
  expect(r.sum).toBe(2);
});

test("drawRaffleTicket rejects empty", () => {
  expect(() => drawRaffleTicket(seqRng([]), [])).toThrow(ValidationError);
});

test("drawRaffleTicket picks by index and does not mutate", () => {
  const tickets = ["a", "b", "a"];
  const copy = [...tickets];
  const picked = drawRaffleTicket(seqRng([0, 0, 0, 0, 0, 0, 0, 0]), tickets);
  expect(picked).toEqual({ item: "a", index: 0 });
  expect(tickets).toEqual(copy);
});

test("drawRaffleTicket can pick a later duplicate ticket", () => {
  const tickets = ["a", "b", "a"];
  const picked = drawRaffleTicket(
    seqRng([2, 0, 0, 0, 0, 0, 0, 0]),
    tickets,
  );
  expect(picked.index).toBeGreaterThanOrEqual(0);
  expect(picked.index).toBeLessThan(3);
  expect(picked.item).toBe(tickets[picked.index]);
});
