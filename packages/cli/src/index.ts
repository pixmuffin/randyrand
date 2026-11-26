#!/usr/bin/env bun
import {
  ValidationError,
  flipCoin,
  randomBool,
  randomListItem,
  randomNumber,
  rollDice,
} from "@randyrand/core";
import { runInteractive } from "./interactive";
import { parseArgs, type ParsedCommand } from "./parse";
import { createSystemRng } from "./system-rng";

function printResult(value: unknown, json: boolean): void {
  if (json) {
    console.log(JSON.stringify(value));
    return;
  }
  if (typeof value === "object" && value !== null && "faces" in value) {
    const dice = value as { faces: number[]; sum: number };
    console.log(`${dice.faces.join(", ")} (sum ${dice.sum})`);
    return;
  }
  console.log(String(value));
}

function runCommand(cmd: ParsedCommand): void {
  if (cmd.kind === "interactive") {
    throw new Error("interactive command must be resolved first");
  }

  const rng = createSystemRng();

  switch (cmd.kind) {
    case "number":
      printResult(randomNumber(rng, cmd.min, cmd.max), cmd.json);
      break;
    case "list":
      printResult(randomListItem(rng, cmd.items), cmd.json);
      break;
    case "bool":
      printResult(randomBool(rng), cmd.json);
      break;
    case "coin":
      printResult(flipCoin(rng), cmd.json);
      break;
    case "dice":
      printResult(rollDice(rng, cmd.count, cmd.sides), cmd.json);
      break;
  }
}

async function main(): Promise<void> {
  try {
    let cmd = parseArgs(process.argv.slice(2));
    if (cmd.kind === "interactive") {
      cmd = await runInteractive();
    }
    runCommand(cmd);
  } catch (err) {
    const message =
      err instanceof ValidationError || err instanceof Error
        ? err.message
        : String(err);
    console.error(message);
    process.exitCode = 1;
  }
}

await main();
