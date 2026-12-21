import {
  drawRaffleTicket,
  flipCoin,
  randomBool,
  randomInt,
  randomNumber,
  rollDice,
  type Rng,
} from "@randyrand/core";
import { parseDrawRequest } from "../../worker/src/validate";

export type DrawMode = "number" | "list" | "bool" | "coin" | "dice" | "raffle";

export function unsignedLabel(): "Unsigned — not stored, not verifiable" {
  return "Unsigned — not stored, not verifiable";
}

export function fallbackDraw(
  rng: Rng,
  mode: DrawMode,
  inputs: Record<string, unknown>,
): unknown {
  if (mode === "number") {
    return randomNumber(rng, inputs.min as number, inputs.max as number);
  }
  if (mode === "list") {
    const parsed = parseDrawRequest({ mode, inputs });
    const items = parsed.inputs.items as string[];
    const index = randomInt(rng, 0, items.length - 1);
    return { item: items[index]!, index };
  }
  if (mode === "raffle") {
    const parsed = parseDrawRequest({ mode, inputs });
    return drawRaffleTicket(rng, parsed.inputs.tickets as string[]);
  }
  if (mode === "bool") return randomBool(rng);
  if (mode === "coin") return flipCoin(rng);
  return rollDice(rng, inputs.count as number, inputs.sides as number);
}