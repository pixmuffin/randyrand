import { ValidationError } from "@randyrand/core";
import type { DrawMode } from "./canonical";

export const MAX_BODY_BYTES = 32 * 1024;
const MAX_ITEMS = 200;
const MAX_ITEM_CHARS = 200;
const MODES: DrawMode[] = ["number", "list", "bool", "coin", "dice", "raffle"];
const HASH_RE = /^[0-9a-f]{64}$/;

function parseStringList(
  rawList: unknown,
  key: string,
  opts: { allowEmpty: boolean; emptyError?: string },
): string[] {
  if (rawList === undefined && opts.allowEmpty) return [];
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
  if (!opts.allowEmpty && normalized.length < 1) {
    throw new ValidationError(opts.emptyError ?? `${key} must not be empty`);
  }
  if (normalized.length > MAX_ITEMS) {
    throw new ValidationError(`${key} cannot exceed 200 entries`);
  }
  if (normalized.some((item) => item.length > MAX_ITEM_CHARS)) {
    throw new ValidationError(`each entry must be at most 200 characters`);
  }
  return normalized;
}

export function parseDrawRequest(raw: unknown): {
  mode: DrawMode;
  inputs: Record<string, unknown>;
  previousSessionCheckCode?: string;
  storeSession?: boolean;
} {
  if (!raw || typeof raw !== "object") {
    throw new ValidationError("body must be an object");
  }
  const body = raw as {
    mode?: unknown;
    inputs?: unknown;
    previousSessionCheckCode?: unknown;
    storeSession?: unknown;
  };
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

  if (mode === "list") {
    const items = parseStringList(inputs.items, "items", {
      allowEmpty: false,
      emptyError: "list must not be empty",
    });
    return { mode, inputs: { items } };
  }

  const tickets = parseStringList(inputs.tickets, "tickets", {
    allowEmpty: false,
    emptyError: "raffle must not be empty",
  });
  const prizes = parseStringList(inputs.prizes, "prizes", { allowEmpty: true });
  let previousSessionCheckCode: string | undefined;
  if (body.previousSessionCheckCode !== undefined) {
    if (
      typeof body.previousSessionCheckCode !== "string" ||
      !HASH_RE.test(body.previousSessionCheckCode)
    ) {
      throw new ValidationError("previous session check code is invalid");
    }
    previousSessionCheckCode = body.previousSessionCheckCode;
  }
  if (
    body.storeSession !== undefined &&
    typeof body.storeSession !== "boolean"
  ) {
    throw new ValidationError("storeSession must be a boolean");
  }
  return {
    mode,
    inputs: { tickets, prizes },
    ...(previousSessionCheckCode ? { previousSessionCheckCode } : {}),
    ...(body.storeSession === false ? { storeSession: false } : {}),
  };
}