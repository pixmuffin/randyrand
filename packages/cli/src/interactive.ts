import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import type { ParsedCommand } from "./parse";

async function ask(rl: ReturnType<typeof createInterface>, q: string): Promise<string> {
  return (await rl.question(q)).trim();
}

async function askInt(
  rl: ReturnType<typeof createInterface>,
  q: string,
): Promise<number> {
  const raw = await ask(rl, q);
  const n = Number(raw);
  if (!Number.isInteger(n)) throw new Error("Expected an integer");
  return n;
}

export async function runInteractive(): Promise<ParsedCommand> {
  const rl = createInterface({ input, output });
  try {
    console.log("Modes: number | list | bool | coin | dice");
    const mode = (await ask(rl, "Mode: ")).toLowerCase();

    switch (mode) {
      case "number": {
        const min = await askInt(rl, "Min: ");
        const max = await askInt(rl, "Max: ");
        return { kind: "number", min, max, json: false };
      }
      case "list": {
        console.log("Enter items one per line; empty line to finish.");
        const items: string[] = [];
        while (true) {
          const line = await ask(rl, "> ");
          if (line === "") break;
          items.push(line);
        }
        return { kind: "list", items, json: false };
      }
      case "bool":
        return { kind: "bool", json: false };
      case "coin":
        return { kind: "coin", json: false };
      case "dice": {
        const count = await askInt(rl, "Count (1-100): ");
        const sides = await askInt(rl, "Sides (>=2): ");
        return { kind: "dice", count, sides, json: false };
      }
      default:
        throw new Error(`Unknown mode: ${mode}`);
    }
  } finally {
    rl.close();
  }
}
