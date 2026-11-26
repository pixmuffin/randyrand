# randyrand Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Bun monorepo with `@randyrand/core` (unbiased TRNG helpers + five generators), `@randyrand/cli` (flags + interactive), and `@randyrand/web` (playful Vite SPA for Cloudflare Pages).

**Architecture:** Shared core exposes `Rng` (`getRandomBytes`) and generators that throw `ValidationError`. Web injects `crypto.getRandomValues`; CLI injects `crypto.randomBytes`. No `Math.random()` fallback. Static Pages deploy only.

**Tech Stack:** Bun 1.4+, TypeScript, Vite, vanilla DOM (no React) for a small playful UI, Bun test runner.

## Global Constraints

- No Workers / server RNG; no `Math.random()` fallback
- Number bounds: safe integers; inclusive `min`/`max`
- Dice: count 1–100, sides ≥ 2; presets 4/6/8/10/12/20 + custom
- Core throws `ValidationError`; adapters must fail fatally if RNG missing
- Brand name: **randyrand**; UI tone playful + utility
- TDD: failing test before production code; verify red then green
- Package manager: Bun workspaces

## File Structure

```
package.json                 # workspaces root
tsconfig.base.json
packages/core/
  package.json
  tsconfig.json
  src/index.ts
  src/errors.ts
  src/rng.ts                 # Rng type + randomInt
  src/generators.ts          # number, list, bool, coin, dice
  src/rng.test.ts
  src/generators.test.ts
packages/cli/
  package.json
  tsconfig.json
  src/index.ts               # entry
  src/system-rng.ts
  src/parse.ts
  src/interactive.ts
  src/parse.test.ts
packages/web/
  package.json
  tsconfig.json
  index.html
  vite.config.ts
  src/main.ts
  src/browser-rng.ts
  src/styles.css
  public/_headers            # optional Cloudflare
README.md
```

---

### Task 1: Monorepo scaffold + core ValidationError + Rng.randomInt

**Files:**
- Create: `package.json`, `tsconfig.base.json`, `packages/core/package.json`, `packages/core/tsconfig.json`, `packages/core/src/errors.ts`, `packages/core/src/rng.ts`, `packages/core/src/index.ts`, `packages/core/src/rng.test.ts`

**Interfaces:**
- Produces: `ValidationError`, `Rng`, `randomInt(rng, minInclusive, maxInclusive): number`

- [ ] **Step 1: Scaffold workspace root and core package.json**

Root `package.json`:
```json
{
  "name": "randyrand",
  "private": true,
  "workspaces": ["packages/*"],
  "scripts": {
    "test": "bun test",
    "build:web": "bun run --filter @randyrand/web build",
    "cli": "bun run packages/cli/src/index.ts"
  }
}
```

`packages/core/package.json`:
```json
{
  "name": "@randyrand/core",
  "version": "0.1.0",
  "type": "module",
  "main": "src/index.ts",
  "exports": { ".": "./src/index.ts" }
}
```

`tsconfig.base.json`:
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "skipLibCheck": true,
    "noEmit": true,
    "types": ["bun-types"]
  }
}
```

- [ ] **Step 2: Write failing tests for ValidationError + randomInt**

`packages/core/src/rng.test.ts`:
```ts
import { describe, expect, test } from "bun:test";
import { randomInt, type Rng } from "./rng";
import { ValidationError } from "./errors";

function bytesRng(bytes: number[]): Rng {
  let i = 0;
  return {
    getRandomBytes(n) {
      const out = new Uint8Array(n);
      for (let j = 0; j < n; j++) out[j] = bytes[i++] ?? 0;
      return out;
    },
  };
}

test("randomInt rejects min > max", () => {
  expect(() => randomInt(bytesRng([]), 5, 4)).toThrow(ValidationError);
});

test("randomInt rejects non-integers", () => {
  expect(() => randomInt(bytesRng([]), 1.5, 3)).toThrow(ValidationError);
});

test("randomInt returns only value when min === max", () => {
  expect(randomInt(bytesRng([]), 7, 7)).toBe(7);
});

test("randomInt uses unbiased mapping from bytes", () => {
  // range size 2; first two bytes form uint32-ish path — implementation uses
  // enough bytes; feed zeros → should pick min
  const rng = bytesRng([0, 0, 0, 0, 0, 0, 0, 0]);
  expect(randomInt(rng, 10, 11)).toBe(10);
});
```

- [ ] **Step 3: Run tests — expect FAIL (modules missing)**

Run: `bun test packages/core/src/rng.test.ts`  
Expected: fail (cannot find module / not exported)

- [ ] **Step 4: Implement errors + randomInt**

`errors.ts`:
```ts
export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}
```

`rng.ts`:
```ts
import { ValidationError } from "./errors";

export type Rng = { getRandomBytes(n: number): Uint8Array };

function assertSafeInt(n: number, label: string): void {
  if (!Number.isSafeInteger(n)) {
    throw new ValidationError(`${label} must be a safe integer`);
  }
}

/** Unbiased inclusive integer in [min, max] via rejection sampling. */
export function randomInt(rng: Rng, min: number, max: number): number {
  assertSafeInt(min, "min");
  assertSafeInt(max, "max");
  if (min > max) throw new ValidationError("min must be <= max");
  if (min === max) return min;

  const range = BigInt(max) - BigInt(min) + 1n;
  const bytesNeeded = Math.ceil(range.toString(2).length / 8) || 1;
  // Use fixed 8-byte path for simplicity when range fits uint64; else multi-byte
  const bitLength = range.toString(2).length;
  const byteLength = Math.max(1, Math.ceil(bitLength / 8));
  const maxUnbiased = (1n << BigInt(byteLength * 8)) / range * range;

  while (true) {
    const bytes = rng.getRandomBytes(byteLength);
    let x = 0n;
    for (const b of bytes) x = (x << 8n) | BigInt(b);
    if (x < maxUnbiased) return min + Number(x % range);
  }
}
```

Export from `index.ts`.

- [ ] **Step 5: Run tests — expect PASS**

Run: `bun test packages/core/src/rng.test.ts`  
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add package.json tsconfig.base.json packages/core
git commit -m "feat(core): add ValidationError and unbiased randomInt"
```

---

### Task 2: Core generators (number, list, bool, coin, dice)

**Files:**
- Create: `packages/core/src/generators.ts`, `packages/core/src/generators.test.ts`
- Modify: `packages/core/src/index.ts`

**Interfaces:**
- Consumes: `Rng`, `randomInt`, `ValidationError`
- Produces:
  - `randomNumber(rng, min, max): number`
  - `randomListItem(rng, items: string[]): string`
  - `randomBool(rng): boolean`
  - `flipCoin(rng): "heads" | "tails"`
  - `rollDice(rng, count, sides): { faces: number[]; sum: number }`

- [ ] **Step 1: Write failing generator tests**

```ts
import { describe, expect, test } from "bun:test";
import {
  flipCoin,
  randomBool,
  randomListItem,
  randomNumber,
  rollDice,
} from "./generators";
import { ValidationError } from "./errors";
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

test("randomNumber delegates range", () => {
  expect(randomNumber(seqRng([0,0,0,0,0,0,0,0]), 1, 1)).toBe(1);
});

test("randomListItem rejects empty", () => {
  expect(() => randomListItem(seqRng([]), [])).toThrow(ValidationError);
});

test("randomListItem picks by index", () => {
  expect(randomListItem(seqRng([0,0,0,0,0,0,0,0]), ["a", "b"])).toBe("a");
});

test("randomBool and flipCoin", () => {
  const rng = seqRng([0,0,0,0,0,0,0,0]);
  expect(randomBool(rng)).toBe(false);
  expect(flipCoin(seqRng([0,0,0,0,0,0,0,0]))).toBe("tails");
});

test("rollDice validates and returns faces+sum", () => {
  expect(() => rollDice(seqRng([]), 0, 6)).toThrow(ValidationError);
  expect(() => rollDice(seqRng([]), 1, 1)).toThrow(ValidationError);
  const r = rollDice(seqRng(new Array(64).fill(0)), 2, 6);
  expect(r.faces).toEqual([1, 1]);
  expect(r.sum).toBe(2);
});
```

- [ ] **Step 2: Run — expect FAIL**

Run: `bun test packages/core/src/generators.test.ts`

- [ ] **Step 3: Implement generators**

```ts
import { ValidationError } from "./errors";
import { randomInt, type Rng } from "./rng";

export function randomNumber(rng: Rng, min: number, max: number): number {
  return randomInt(rng, min, max);
}

export function randomListItem(rng: Rng, items: string[]): string {
  if (items.length === 0) throw new ValidationError("list must not be empty");
  return items[randomInt(rng, 0, items.length - 1)]!;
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
```

- [ ] **Step 4: Run — expect PASS; export from index**

- [ ] **Step 5: Commit**

```bash
git commit -am "feat(core): add number, list, bool, coin, dice generators"
```

---

### Task 3: CLI — system RNG, parse, run modes

**Files:**
- Create: `packages/cli/package.json`, `packages/cli/tsconfig.json`, `packages/cli/src/system-rng.ts`, `packages/cli/src/parse.ts`, `packages/cli/src/parse.test.ts`, `packages/cli/src/interactive.ts`, `packages/cli/src/index.ts`

**Interfaces:**
- Consumes: core generators + `ValidationError`
- Produces: CLI that exits 0 on success, 1 on validation/usage errors

- [ ] **Step 1: Write parse tests for flags**

Cover: `number --min 1 --max 10`, `dice -n 2 -s 6`, `list --item a --item b`, `--json`, missing mode → interactive sentinel, invalid flags.

- [ ] **Step 2: Run — FAIL**

- [ ] **Step 3: Implement parse + systemRng + index**

`system-rng.ts`: use `import { randomBytes } from "node:crypto"`; if call fails, throw Error("System RNG unavailable").

`parse.ts`: return discriminated union of commands.

`index.ts`: if no args → interactive; else parse → call generator → print text or JSON.

- [ ] **Step 4: Tests PASS; manual smoke:**

```bash
bun run packages/cli/src/index.ts coin
bun run packages/cli/src/index.ts number --min 1 --max 6
bun run packages/cli/src/index.ts dice -n 2 -s 6 --json
```

- [ ] **Step 5: Commit**

```bash
git commit -am "feat(cli): add randyrand CLI with flags and interactive mode"
```

---

### Task 4: Web SPA — browser RNG + playful UI

**Files:**
- Create: `packages/web/package.json`, `packages/web/tsconfig.json`, `packages/web/vite.config.ts`, `packages/web/index.html`, `packages/web/src/main.ts`, `packages/web/src/browser-rng.ts`, `packages/web/src/styles.css`, `packages/web/public/_headers`

**Interfaces:**
- Consumes: `@randyrand/core` generators
- Produces: static `dist/` for Cloudflare Pages

- [ ] **Step 1: Scaffold Vite + dependency on core**

- [ ] **Step 2: Implement browserRng** — `crypto.getRandomValues`; if `crypto?.getRandomValues` missing, show fatal banner (no Math.random).

- [ ] **Step 3: Build UI** — hero brand **randyrand**, mode tabs (Number / List / Bool / Coin / Dice), controls, large result, Generate button, coin/dice CSS animations, inline errors, preserve last good result.

- [ ] **Step 4: Verify build**

Run: `bun run --filter @randyrand/web build`  
Expected: `packages/web/dist` with index.html + assets

- [ ] **Step 5: Commit**

```bash
git commit -am "feat(web): add playful randyrand SPA for Cloudflare Pages"
```

---

### Task 5: README + root polish + full verification

**Files:**
- Create: `README.md`
- Modify: root `package.json` scripts if needed

- [ ] **Step 1: Write README** — install, `bun test`, CLI usage, `bun run build:web`, Cloudflare Pages note (publish `packages/web/dist`, build cmd `bun install && bun run build:web`, output dir `packages/web/dist`).

- [ ] **Step 2: Full verification**

```bash
bun test
bun run build:web
bun run packages/cli/src/index.ts coin --json
```

Expected: all tests pass; build exit 0; CLI JSON output.

- [ ] **Step 3: Commit**

```bash
git commit -am "docs: add README with Pages deploy and CLI usage"
```

---

## Spec coverage checklist

| Spec item | Task |
|-----------|------|
| Web Crypto adapter | 4 |
| System RNG CLI | 3 |
| Shared core + unbiased ints | 1–2 |
| Five generators | 2 |
| Dice presets + custom | 4 (UI) + 2 (limits) |
| Flags + interactive CLI | 3 |
| Static Pages only | 4–5 |
| ValidationError | 1–2 |
| No Math.random fallback | 3–4 |
| TDD / bun test | 1–5 |
| Brand + playful UI | 4 |
