export type ParsedCommand =
  | { kind: "interactive" }
  | { kind: "number"; min: number; max: number; json: boolean }
  | { kind: "list"; items: string[]; json: boolean }
  | { kind: "bool"; json: boolean }
  | { kind: "coin"; json: boolean }
  | { kind: "dice"; count: number; sides: number; json: boolean };

function takeValue(args: string[], i: number, flag: string): [string, number] {
  const next = args[i + 1];
  if (next === undefined || next.startsWith("-")) {
    throw new Error(`Missing value for ${flag}`);
  }
  return [next, i + 1];
}

function parseIntFlag(raw: string, flag: string): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || !Number.isInteger(n)) {
    throw new Error(`${flag} must be an integer`);
  }
  return n;
}

export function parseArgs(argv: string[]): ParsedCommand {
  if (argv.length === 0) return { kind: "interactive" };

  const mode = argv[0]!;
  const rest = argv.slice(1);
  let json = false;
  let min: number | undefined;
  let max: number | undefined;
  let count = 1;
  let sides = 6;
  const items: string[] = [];

  for (let i = 0; i < rest.length; i++) {
    const a = rest[i]!;
    if (a === "--json") {
      json = true;
      continue;
    }
    if (a === "--min") {
      const [v, ni] = takeValue(rest, i, "--min");
      min = parseIntFlag(v, "--min");
      i = ni;
      continue;
    }
    if (a === "--max") {
      const [v, ni] = takeValue(rest, i, "--max");
      max = parseIntFlag(v, "--max");
      i = ni;
      continue;
    }
    if (a === "-n" || a === "--count") {
      const [v, ni] = takeValue(rest, i, a);
      count = parseIntFlag(v, a);
      i = ni;
      continue;
    }
    if (a === "-s" || a === "--sides") {
      const [v, ni] = takeValue(rest, i, a);
      sides = parseIntFlag(v, a);
      i = ni;
      continue;
    }
    if (a === "--item") {
      const [v, ni] = takeValue(rest, i, "--item");
      items.push(v);
      i = ni;
      continue;
    }
    throw new Error(`Unknown flag: ${a}`);
  }

  switch (mode) {
    case "number":
      if (min === undefined || max === undefined) {
        throw new Error("number requires --min and --max");
      }
      return { kind: "number", min, max, json };
    case "list":
      return { kind: "list", items, json };
    case "bool":
      return { kind: "bool", json };
    case "coin":
      return { kind: "coin", json };
    case "dice":
      return { kind: "dice", count, sides, json };
    default:
      throw new Error(`Unknown mode: ${mode}`);
  }
}
