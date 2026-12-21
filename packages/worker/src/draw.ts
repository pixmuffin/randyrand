import {
  ValidationError,
  drawRaffleTicket,
  flipCoin,
  randomBool,
  randomInt,
  randomNumber,
  rollDice,
  type Rng,
} from "@randyrand/core";
import type { DrawMode } from "./canonical";

export function runDraw(
  rng: Rng,
  mode: DrawMode,
  inputs: Record<string, unknown>,
): unknown {
  if (mode === "number") {
    return randomNumber(rng, inputs.min as number, inputs.max as number);
  }
  if (mode === "list") {
    const items = inputs.items as string[];
    if (items.length === 0) throw new ValidationError("list must not be empty");
    const index = randomInt(rng, 0, items.length - 1);
    return { item: items[index]!, index };
  }
  if (mode === "raffle") {
    return drawRaffleTicket(rng, inputs.tickets as string[]);
  }
  if (mode === "bool") return randomBool(rng);
  if (mode === "coin") return flipCoin(rng);
  return rollDice(rng, inputs.count as number, inputs.sides as number);
}