import type { DrawMode } from "./fallback-draw";
import { parseDrawRequest } from "../../worker/src/validate";

export function prepareDrawInputs(
  mode: DrawMode,
  inputs: Record<string, unknown>,
): Record<string, unknown> {
  return parseDrawRequest({ mode, inputs }).inputs;
}
