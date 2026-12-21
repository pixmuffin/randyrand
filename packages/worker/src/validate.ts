import { ValidationError } from "@randyrand/core";
import type { DrawMode } from "./canonical";

export const MAX_BODY_BYTES = 32 * 1024;
const MAX_ITEMS = 200;
const MAX_ITEM_CHARS = 200;
const MODES: DrawMode[] = ["number", "list", "bool", "coin", "dice", "raffle"];

export function parseDrawRequest(raw: unknown): {
  mode: DrawMode;
  inputs: Record<string, unknown>;
} {
  if (!raw || typeof raw !== "object") {
    throw new ValidationError("body must be an object");
  }
  const body = raw as { mode?: unknown; inputs?: unknown };
  if (typeof body.mode !== "string" || !MODES.includes(body.mode as DrawMode)) {
    throw new ValidationError("unknown mode");
  }
  const mode = body.mode as DrawMode;
  const inputs =
    body.inputs && typeof body.inputs === "object"
      ? (body.inputs as Record<string, unknown>)
      : {};

  if (mode === "bool" || mode === "coin") return { mode, inputs: {} };

  if (mode === "number") {
    const min = inputs.min;
    const max = inputs.max;
    if (typeof min !== "number" || typeof max !== "number") {
      throw new ValidationError("min and max must be numbers");
    }
    return { mode, inputs: { min, max } };
  }

  if (mode === "dice") {
    const count = inputs.count;
    const sides = inputs.sides;
    if (typeof count !== "number" || typeof sides !== "number") {
      throw new ValidationError("count and sides must be numbers");
    }
    return { mode, inputs: { count, sides } };
  }

  const key = mode === "list" ? "items" : "tickets";
  const rawList = inputs[key];
  if (!Array.isArray(rawList)) {
    throw new ValidationError(`${key} must be an array`);
  }
  const normalized = rawList
    .map((item) => {
      if (typeof item !== "string") {
        throw new ValidationError(`${key} must be strings`);
      }
      return item.trim();
    })
    .filter(Boolean);
  if (normalized.length < 1) {
    throw new ValidationError(
      mode === "list" ? "list must not be empty" : "raffle must not be empty",
    );
  }
  if (normalized.length > MAX_ITEMS) {
    throw new ValidationError(`${key} cannot exceed 200 entries`);
  }
  if (normalized.some((item) => item.length > MAX_ITEM_CHARS)) {
    throw new ValidationError(`each entry must be at most 200 characters`);
  }
  return { mode, inputs: { [key]: normalized } };
}