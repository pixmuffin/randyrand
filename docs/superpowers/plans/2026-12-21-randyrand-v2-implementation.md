# randyrand v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship randyrand v2: web draws on Cloudflare Pages Functions, each signed draw is stored 90 days in D1 with a SHA-256 hash + Ed25519 signature, plus raffle mode and WCAG 2.2 AA UI. CLI stays on-device.

**Architecture:** `@randyrand/core` gains `drawRaffleTicket`. `@randyrand/worker` owns validation, CSPRNG draws, canonical receipts, signing, and a `ReceiptStore`. Pages Functions at `packages/web/functions` call that package with a D1 store. The Vite SPA posts `/api/draw`, shows the hash, verifies via `/api/receipts/:hash`, and falls back to unsigned on-device RNG only when the Worker cannot complete a signed draw.

**Tech Stack:** Bun workspaces, TypeScript, Vite, vanilla DOM, Cloudflare Pages Functions, D1, Web Crypto (Ed25519 + SHA-256 + `getRandomValues`), `bun test`.

## Global Constraints

- Entropy on the Worker: `crypto.getRandomValues`. Never `Math.random()`.
- Receipt: SHA-256 hash + Ed25519 signature. Hash is a lookup key, not a seed.
- Retention: 90 days from `issuedAt`.
- CLI stays v1: on-device OS CSPRNG, no Worker, no signatures.
- Cost: Cloudflare free plans only. No Workers Paid, KV, R2, Durable Objects, or Cron Triggers.
- Fallback copy exactly: `Unsigned — not stored, not verifiable`
- Caps: body 32 KB; raffle/list 1–200 items; each item/ticket ≤ 200 chars; dice count 1–100, sides ≥ 2.
- Worker 400 → show error, no fallback. Worker unreachable / 429 / 5xx / 503 → unsigned fallback.
- TDD: failing test before production code; verify red then green.
- Do not commit unless the user explicitly asks. Plan commit steps are optional until then.
- Package manager: Bun workspaces. Tests: `bun test` from repo root.

## File Structure

```
packages/core/src/generators.ts          # add drawRaffleTicket; keep randomListItem
packages/core/src/generators.test.ts
packages/core/src/index.ts
packages/worker/
  package.json
  tsconfig.json
  src/index.ts
  src/canonical.ts                       # canonicalJson, sha256Hex
  src/canonical.test.ts
  src/sign.ts                            # importKeys, signBody, verifyBody
  src/sign.test.ts
  src/validate.ts                        # parseDrawRequest
  src/validate.test.ts
  src/draw.ts                            # runDraw(rng, mode, inputs)
  src/draw.test.ts
  src/store.ts                           # ReceiptStore, MemoryReceiptStore
  src/store.test.ts
  src/handler.ts                         # handleRequest(req, env)
  src/handler.test.ts
  src/d1-store.ts                        # D1 ReceiptStore
packages/web/functions/api/draw.ts
packages/web/functions/api/keys.ts
packages/web/functions/api/receipts/[hash].ts
packages/web/schema.sql
packages/web/src/raffle-session.ts
packages/web/src/raffle-session.test.ts
packages/web/src/api.ts                  # postDraw, getReceipt, getKeys
packages/web/src/api.test.ts
packages/web/src/fallback-draw.ts
packages/web/src/fallback-draw.test.ts
packages/web/src/verify.ts
packages/web/src/verify.test.ts
packages/web/src/contrast.ts
packages/web/src/contrast.test.ts
packages/web/src/history.ts              # raffle + optional receiptHash
packages/web/src/history.test.ts
packages/web/src/main.ts
packages/web/src/styles.css
packages/web/index.html
wrangler.toml
README.md
```

---

### Task 1: Core raffle pick

**Files:**
- Modify: `packages/core/src/generators.ts`
- Modify: `packages/core/src/generators.test.ts`
- Modify: `packages/core/src/index.ts`
- Test: `packages/core/src/generators.test.ts`

**Interfaces:**
- Consumes: `Rng`, `randomInt`, `ValidationError`
- Produces: `drawRaffleTicket(rng: Rng, tickets: string[]): { item: string; index: number }`

- [ ] **Step 1: Write the failing tests**

Append to `packages/core/src/generators.test.ts`:

```typescript
import { drawRaffleTicket } from "./generators";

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
```

Keep the existing `seqRng` helper. Zero bytes yield index 0 with `randomInt`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `bun test packages/core/src/generators.test.ts`  
Expected: FAIL with `drawRaffleTicket` not exported / not defined.

- [ ] **Step 3: Write minimal implementation**

Add to `packages/core/src/generators.ts`:

```typescript
export function drawRaffleTicket(
  rng: Rng,
  tickets: string[],
): { item: string; index: number } {
  if (tickets.length === 0) {
    throw new ValidationError("raffle must not be empty");
  }
  const index = randomInt(rng, 0, tickets.length - 1);
  return { item: tickets[index]!, index };
}
```

Export it from `packages/core/src/index.ts`:

```typescript
export {
  drawRaffleTicket,
  flipCoin,
  randomBool,
  randomListItem,
  randomNumber,
  rollDice,
} from "./generators";
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `bun test packages/core/src/generators.test.ts`  
Expected: PASS. Also run `bun test packages/core` and confirm existing tests still pass.

- [ ] **Step 5: Commit (only if the user asked)**

```bash
git add packages/core/src/generators.ts packages/core/src/generators.test.ts packages/core/src/index.ts
git commit -m "feat(core): add raffle ticket draw"
```

---

### Task 2: Canonical JSON and receipt hash

**Files:**
- Create: `packages/worker/package.json`
- Create: `packages/worker/tsconfig.json`
- Create: `packages/worker/src/canonical.ts`
- Create: `packages/worker/src/canonical.test.ts`
- Modify: `package.json` workspaces already include `packages/*`

**Interfaces:**
- Produces:
  - `canonicalJson(value: unknown): string`
  - `sha256Hex(text: string): Promise<string>`
  - `ReceiptBody` type:

```typescript
export type DrawMode = "number" | "list" | "bool" | "coin" | "dice" | "raffle";

export type ReceiptBody = {
  v: 1;
  keyId: string;
  mode: DrawMode;
  inputs: Record<string, unknown>;
  result: unknown;
  issuedAt: string;
  expiresAt: string;
};
```

- [ ] **Step 1: Scaffold the worker package**

`packages/worker/package.json`:

```json
{
  "name": "@randyrand/worker",
  "version": "0.2.0",
  "private": true,
  "type": "module",
  "main": "src/index.ts",
  "exports": { ".": "./src/index.ts" },
  "dependencies": {
    "@randyrand/core": "workspace:*"
  }
}
```

`packages/worker/tsconfig.json`:

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "lib": ["ES2022", "DOM"]
  },
  "include": ["src/**/*"]
}
```

Run: `bun install`

- [ ] **Step 2: Write the failing tests**

`packages/worker/src/canonical.test.ts`:

```typescript
import { expect, test } from "bun:test";
import { canonicalJson, sha256Hex } from "./canonical";

test("canonicalJson sorts object keys at every level", () => {
  expect(canonicalJson({ b: 1, a: { d: 2, c: 3 } })).toBe(
    '{"a":{"c":3,"d":2},"b":1}',
  );
});

test("canonicalJson keeps array order", () => {
  expect(canonicalJson({ items: ["b", "a"] })).toBe('{"items":["b","a"]}');
});

test("sha256Hex is stable and changes when body changes", async () => {
  const a = await sha256Hex('{"v":1}');
  const b = await sha256Hex('{"v":1}');
  const c = await sha256Hex('{"v":2}');
  expect(a).toBe(b);
  expect(a).toMatch(/^[0-9a-f]{64}$/);
  expect(a).not.toBe(c);
});
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `bun test packages/worker/src/canonical.test.ts`  
Expected: FAIL, cannot find `./canonical`.

- [ ] **Step 4: Write minimal implementation**

`packages/worker/src/canonical.ts`:

```typescript
export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortValue(value));
}

function sortValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortValue);
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(obj).sort()) {
      out[key] = sortValue(obj[key]);
    }
    return out;
  }
  return value;
}

export async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `bun test packages/worker/src/canonical.test.ts`  
Expected: PASS

---

### Task 3: Ed25519 sign and verify

**Files:**
- Create: `packages/worker/src/sign.ts`
- Create: `packages/worker/src/sign.test.ts`

**Interfaces:**
- Consumes: canonical body string
- Produces:
  - `importSigningKey(pkcs8Base64: string): Promise<CryptoKey>`
  - `importVerifyKey(rawBase64Url: string): Promise<CryptoKey>`
  - `exportPublicKey(privateKey: CryptoKey): Promise<string>` — raw public key, base64url
  - `signBody(privateKey: CryptoKey, canonicalBody: string): Promise<string>` — base64url
  - `verifyBody(publicKey: CryptoKey, canonicalBody: string, signature: string): Promise<boolean>`
  - `base64UrlEncode(bytes: Uint8Array): string`
  - `base64UrlDecode(text: string): Uint8Array`

Secret format: `RECEIPT_SIGNING_KEY` is PKCS8 private key, standard base64 (not url). Public key published as raw 32-byte Ed25519 key, base64url.

- [ ] **Step 1: Write the failing tests**

`packages/worker/src/sign.test.ts`:

```typescript
import { expect, test } from "bun:test";
import {
  exportPublicKey,
  importSigningKey,
  importVerifyKey,
  signBody,
  verifyBody,
} from "./sign";

async function pkcs8Secret(): Promise<{ secret: string; publicKey: string }> {
  const pair = await crypto.subtle.generateKey("Ed25519", true, [
    "sign",
    "verify",
  ]);
  const pkcs8 = new Uint8Array(
    await crypto.subtle.exportKey("pkcs8", pair.privateKey),
  );
  const secret = Buffer.from(pkcs8).toString("base64");
  const publicKey = await exportPublicKey(pair.privateKey);
  return { secret, publicKey };
}

test("signBody roundtrip verifies", async () => {
  const { secret, publicKey } = await pkcs8Secret();
  const priv = await importSigningKey(secret);
  const pub = await importVerifyKey(publicKey);
  const sig = await signBody(priv, '{"v":1}');
  expect(await verifyBody(pub, '{"v":1}', sig)).toBe(true);
});

test("verifyBody rejects tampered body", async () => {
  const { secret, publicKey } = await pkcs8Secret();
  const priv = await importSigningKey(secret);
  const pub = await importVerifyKey(publicKey);
  const sig = await signBody(priv, '{"v":1}');
  expect(await verifyBody(pub, '{"v":2}', sig)).toBe(false);
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `bun test packages/worker/src/sign.test.ts`  
Expected: FAIL, cannot find `./sign`.

- [ ] **Step 3: Write minimal implementation**

`packages/worker/src/sign.ts`:

```typescript
export function base64UrlEncode(bytes: Uint8Array): string {
  return Buffer.from(bytes)
    .toString("base64")
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

export function base64UrlDecode(text: string): Uint8Array {
  const padded = text.replaceAll("-", "+").replaceAll("_", "/");
  const pad = padded.length % 4 === 0 ? "" : "=".repeat(4 - (padded.length % 4));
  return new Uint8Array(Buffer.from(padded + pad, "base64"));
}

export async function importSigningKey(pkcs8Base64: string): Promise<CryptoKey> {
  const bytes = new Uint8Array(Buffer.from(pkcs8Base64, "base64"));
  return crypto.subtle.importKey("pkcs8", bytes, "Ed25519", true, ["sign"]);
}

export async function exportPublicKey(privateKey: CryptoKey): Promise<string> {
  const jwk = await crypto.subtle.exportKey("jwk", privateKey);
  if (!jwk.x) throw new Error("missing public key");
  return jwk.x;
}

export async function importVerifyKey(rawBase64Url: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    base64UrlDecode(rawBase64Url),
    "Ed25519",
    true,
    ["verify"],
  );
}

export async function signBody(
  privateKey: CryptoKey,
  canonicalBody: string,
): Promise<string> {
  const sig = await crypto.subtle.sign(
    "Ed25519",
    privateKey,
    new TextEncoder().encode(canonicalBody),
  );
  return base64UrlEncode(new Uint8Array(sig));
}

export async function verifyBody(
  publicKey: CryptoKey,
  canonicalBody: string,
  signature: string,
): Promise<boolean> {
  return crypto.subtle.verify(
    "Ed25519",
    publicKey,
    base64UrlDecode(signature),
    new TextEncoder().encode(canonicalBody),
  );
}
```

If `jwk.x` is already base64url (Web Crypto JWK), `exportPublicKey` returns `jwk.x` as-is. `importVerifyKey` must accept that same string. If a runtime exports raw differently, keep encode/decode consistent so the roundtrip test passes.

- [ ] **Step 4: Run tests to verify they pass**

Run: `bun test packages/worker/src/sign.test.ts`  
Expected: PASS

---

### Task 4: Draw request validation and result generation

**Files:**
- Create: `packages/worker/src/validate.ts`
- Create: `packages/worker/src/validate.test.ts`
- Create: `packages/worker/src/draw.ts`
- Create: `packages/worker/src/draw.test.ts`

**Interfaces:**
- Consumes: core generators, `drawRaffleTicket`, `randomInt`, `randomListItem`
- Produces:
  - `MAX_BODY_BYTES = 32 * 1024`
  - `parseDrawRequest(raw: unknown): { mode: DrawMode; inputs: Record<string, unknown> }` throws `ValidationError`
  - `runDraw(rng: Rng, mode: DrawMode, inputs: Record<string, unknown>): unknown`

Normalized inputs stored on the receipt:

- number: `{ min, max }`
- list: `{ items: string[] }` trimmed, empties dropped
- bool/coin: `{}`
- dice: `{ count, sides }`
- raffle: `{ tickets: string[] }` trimmed, empties dropped

- [ ] **Step 1: Write failing validation tests**

`packages/worker/src/validate.test.ts`:

```typescript
import { expect, test } from "bun:test";
import { ValidationError } from "@randyrand/core";
import { parseDrawRequest } from "./validate";

test("parseDrawRequest trims list items and drops empties", () => {
  const parsed = parseDrawRequest({
    mode: "list",
    inputs: { items: ["  a ", "", "b"] },
  });
  expect(parsed).toEqual({ mode: "list", inputs: { items: ["a", "b"] } });
});

test("parseDrawRequest rejects 201 raffle tickets", () => {
  const tickets = Array.from({ length: 201 }, (_, i) => `t${i}`);
  expect(() =>
    parseDrawRequest({ mode: "raffle", inputs: { tickets } }),
  ).toThrow(ValidationError);
});

test("parseDrawRequest rejects ticket longer than 200 chars", () => {
  expect(() =>
    parseDrawRequest({
      mode: "raffle",
      inputs: { tickets: ["x".repeat(201)] },
    }),
  ).toThrow(ValidationError);
});

test("parseDrawRequest rejects unknown mode", () => {
  expect(() => parseDrawRequest({ mode: "roulette", inputs: {} })).toThrow(
    ValidationError,
  );
});
```

- [ ] **Step 2: Run validation tests to verify they fail**

Run: `bun test packages/worker/src/validate.test.ts`  
Expected: FAIL, cannot find `./validate`.

- [ ] **Step 3: Implement validate.ts**

`packages/worker/src/validate.ts`:

```typescript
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
  if (normalized.length < 1 || normalized.length > MAX_ITEMS) {
    throw new ValidationError(`${key} must contain 1 to 200 entries`);
  }
  if (normalized.some((item) => item.length > MAX_ITEM_CHARS)) {
    throw new ValidationError(`each entry must be at most 200 characters`);
  }
  return { mode, inputs: { [key]: normalized } };
}
```

- [ ] **Step 4: Run validation tests to verify they pass**

Run: `bun test packages/worker/src/validate.test.ts`  
Expected: PASS

- [ ] **Step 5: Write failing draw tests**

`packages/worker/src/draw.test.ts`:

```typescript
import { expect, test } from "bun:test";
import type { Rng } from "@randyrand/core";
import { runDraw } from "./draw";

function zeroRng(): Rng {
  return {
    getRandomBytes(n) {
      return new Uint8Array(n);
    },
  };
}

test("runDraw raffle returns item and index", () => {
  expect(runDraw(zeroRng(), "raffle", { tickets: ["ann", "bob"] })).toEqual({
    item: "ann",
    index: 0,
  });
});

test("runDraw list returns item and index", () => {
  expect(runDraw(zeroRng(), "list", { items: ["ann", "bob"] })).toEqual({
    item: "ann",
    index: 0,
  });
});

test("runDraw coin with zero entropy is tails", () => {
  expect(runDraw(zeroRng(), "coin", {})).toBe("tails");
});
```

- [ ] **Step 6: Run draw tests to verify they fail**

Run: `bun test packages/worker/src/draw.test.ts`  
Expected: FAIL, cannot find `./draw`.

- [ ] **Step 7: Implement draw.ts**

`packages/worker/src/draw.ts`:

```typescript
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
```

- [ ] **Step 8: Run draw tests to verify they pass**

Run: `bun test packages/worker/src/draw.test.ts packages/worker/src/validate.test.ts`  
Expected: PASS

---

### Task 5: Receipt store, memory adapter, expiry

**Files:**
- Create: `packages/worker/src/store.ts`
- Create: `packages/worker/src/store.test.ts`

**Interfaces:**
- Produces:

```typescript
export type StoredReceipt = {
  hash: string;
  payload: string;
  signature: string;
  keyId: string;
  issuedAt: string;
  expiresAt: string;
};

export type ReceiptStore = {
  put(receipt: StoredReceipt): Promise<void>;
  get(hash: string): Promise<StoredReceipt | null>;
  deleteExpired(nowIso: string, limit: number): Promise<number>;
};

export function createMemoryStore(): ReceiptStore;
```

- [ ] **Step 1: Write the failing tests**

`packages/worker/src/store.test.ts`:

```typescript
import { expect, test } from "bun:test";
import { createMemoryStore } from "./store";

const row = {
  hash: "a".repeat(64),
  payload: "{}",
  signature: "sig",
  keyId: "v1",
  issuedAt: "2026-12-21T00:00:00.000Z",
  expiresAt: "2027-03-21T00:00:00.000Z",
};

test("memory store put then get", async () => {
  const store = createMemoryStore();
  await store.put(row);
  expect(await store.get(row.hash)).toEqual(row);
});

test("deleteExpired removes only expired rows up to limit", async () => {
  const store = createMemoryStore();
  await store.put({ ...row, hash: "1".repeat(64), expiresAt: "2026-01-01T00:00:00.000Z" });
  await store.put({ ...row, hash: "2".repeat(64), expiresAt: "2026-01-02T00:00:00.000Z" });
  await store.put({ ...row, hash: "3".repeat(64), expiresAt: "2027-01-01T00:00:00.000Z" });
  const deleted = await store.deleteExpired("2026-12-21T00:00:00.000Z", 1);
  expect(deleted).toBe(1);
  expect(await store.get("3".repeat(64))).not.toBeNull();
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `bun test packages/worker/src/store.test.ts`  
Expected: FAIL, cannot find `./store`.

- [ ] **Step 3: Implement memory store**

`packages/worker/src/store.ts`:

```typescript
export type StoredReceipt = {
  hash: string;
  payload: string;
  signature: string;
  keyId: string;
  issuedAt: string;
  expiresAt: string;
};

export type ReceiptStore = {
  put(receipt: StoredReceipt): Promise<void>;
  get(hash: string): Promise<StoredReceipt | null>;
  deleteExpired(nowIso: string, limit: number): Promise<number>;
};

export function createMemoryStore(): ReceiptStore {
  const map = new Map<string, StoredReceipt>();
  return {
    async put(receipt) {
      map.set(receipt.hash, receipt);
    },
    async get(hash) {
      return map.get(hash) ?? null;
    },
    async deleteExpired(nowIso, limit) {
      let deleted = 0;
      for (const [hash, receipt] of map) {
        if (deleted >= limit) break;
        if (receipt.expiresAt < nowIso) {
          map.delete(hash);
          deleted++;
        }
      }
      return deleted;
    },
  };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `bun test packages/worker/src/store.test.ts`  
Expected: PASS

---

### Task 6: HTTP handler for draw, keys, and receipts

**Files:**
- Create: `packages/worker/src/handler.ts`
- Create: `packages/worker/src/handler.test.ts`
- Create: `packages/worker/src/index.ts`

**Interfaces:**
- Consumes: canonical, sign, validate, draw, store
- Produces:

```typescript
export type WorkerEnv = {
  RECEIPT_SIGNING_KEY?: string;
  store: ReceiptStore;
  now?: () => Date;
  rng?: Rng;
};

export async function handleRequest(
  request: Request,
  env: WorkerEnv,
): Promise<Response>;
```

Retention: `expiresAt = issuedAt + 90 days` (exactly `90 * 24 * 60 * 60 * 1000` ms).

Routes:
- `POST /api/draw`
- `GET /api/keys`
- `GET /api/receipts/:hash`

On each successful draw and each receipt GET, call `store.deleteExpired(nowIso, 20)`.

Missing `RECEIPT_SIGNING_KEY`: `POST /api/draw` and `GET /api/keys` return 503 `{ "error": "signing key unavailable" }`.

GET receipt with expired `expiresAt`: 404 `{ "error": "receipt not found or expired" }` even if the row still exists.

Hash path must match `/^[0-9a-f]{64}$/` or 400.

Body larger than 32 KB: 413 `{ "error": "request body too large" }`.

ValidationError: 400 `{ "error": message }`.

- [ ] **Step 1: Write the failing handler tests**

`packages/worker/src/handler.test.ts`:

```typescript
import { expect, test } from "bun:test";
import { handleRequest } from "./handler";
import { createMemoryStore } from "./store";
import { exportPublicKey, importSigningKey } from "./sign";
import type { Rng } from "@randyrand/core";

async function testEnv() {
  const pair = await crypto.subtle.generateKey("Ed25519", true, [
    "sign",
    "verify",
  ]);
  const pkcs8 = Buffer.from(
    await crypto.subtle.exportKey("pkcs8", pair.privateKey),
  ).toString("base64");
  const publicKey = await exportPublicKey(pair.privateKey);
  const rng: Rng = { getRandomBytes: (n) => new Uint8Array(n) };
  return {
    publicKey,
    env: {
      RECEIPT_SIGNING_KEY: pkcs8,
      store: createMemoryStore(),
      now: () => new Date("2026-12-21T00:00:00.000Z"),
      rng,
    },
  };
}

test("POST /api/draw stores a verifiable receipt", async () => {
  const { env } = await testEnv();
  const res = await handleRequest(
    new Request("https://randyrand.test/api/draw", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: "coin", inputs: {} }),
    }),
    env,
  );
  expect(res.status).toBe(200);
  const json = (await res.json()) as {
    result: string;
    receiptHash: string;
    expiresAt: string;
  };
  expect(json.result).toBe("tails");
  expect(json.receiptHash).toMatch(/^[0-9a-f]{64}$/);
  expect(json.expiresAt).toBe("2027-03-21T00:00:00.000Z");

  const got = await handleRequest(
    new Request(`https://randyrand.test/api/receipts/${json.receiptHash}`),
    env,
  );
  expect(got.status).toBe(200);
});

test("POST /api/draw without signing key is 503", async () => {
  const store = createMemoryStore();
  const res = await handleRequest(
    new Request("https://randyrand.test/api/draw", {
      method: "POST",
      body: JSON.stringify({ mode: "coin", inputs: {} }),
    }),
    { store },
  );
  expect(res.status).toBe(503);
});

test("POST /api/draw invalid mode is 400 and does not fallback", async () => {
  const { env } = await testEnv();
  const res = await handleRequest(
    new Request("https://randyrand.test/api/draw", {
      method: "POST",
      body: JSON.stringify({ mode: "nope", inputs: {} }),
    }),
    env,
  );
  expect(res.status).toBe(400);
});

test("GET expired receipt is 404", async () => {
  const { env } = await testEnv();
  await env.store.put({
    hash: "ab".repeat(32),
    payload: "{}",
    signature: "x",
    keyId: "v1",
    issuedAt: "2026-01-01T00:00:00.000Z",
    expiresAt: "2026-01-02T00:00:00.000Z",
  });
  const res = await handleRequest(
    new Request(`https://randyrand.test/api/receipts/${"ab".repeat(32)}`),
    env,
  );
  expect(res.status).toBe(404);
});

test("GET /api/keys returns v1 Ed25519 public key", async () => {
  const { env, publicKey } = await testEnv();
  const res = await handleRequest(
    new Request("https://randyrand.test/api/keys"),
    env,
  );
  expect(res.status).toBe(200);
  const json = (await res.json()) as {
    keys: { keyId: string; alg: string; publicKey: string }[];
  };
  expect(json.keys[0]).toEqual({
    keyId: "v1",
    alg: "Ed25519",
    publicKey,
  });
});
```

Confirm `2026-12-21T00:00:00.000Z` plus 90 days is `2027-03-21T00:00:00.000Z` (2026 not a leap year issue for this span: Dec 21 + 90 days = March 21). If the assertion fails because of date math, compute expected with the same helper the implementation uses; do not weaken the 90-day rule.

- [ ] **Step 2: Run handler tests to verify they fail**

Run: `bun test packages/worker/src/handler.test.ts`  
Expected: FAIL, cannot find `./handler`.

- [ ] **Step 3: Implement handler.ts and index.ts**

`packages/worker/src/handler.ts`:

```typescript
import { ValidationError, type Rng } from "@randyrand/core";
import { canonicalJson, sha256Hex, type ReceiptBody } from "./canonical";
import { runDraw } from "./draw";
import {
  exportPublicKey,
  importSigningKey,
  signBody,
} from "./sign";
import type { ReceiptStore } from "./store";
import { MAX_BODY_BYTES, parseDrawRequest } from "./validate";

export type WorkerEnv = {
  RECEIPT_SIGNING_KEY?: string;
  store: ReceiptStore;
  now?: () => Date;
  rng?: Rng;
};

const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;
const HASH_RE = /^[0-9a-f]{64}$/;

const workerRng: Rng = {
  getRandomBytes(n) {
    const out = new Uint8Array(n);
    crypto.getRandomValues(out);
    return out;
  },
};

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

export async function handleRequest(
  request: Request,
  env: WorkerEnv,
): Promise<Response> {
  const url = new URL(request.url);
  const now = env.now?.() ?? new Date();
  const nowIso = now.toISOString();

  try {
    if (request.method === "POST" && url.pathname === "/api/draw") {
      return await handleDraw(request, env, now);
    }
    if (request.method === "GET" && url.pathname === "/api/keys") {
      return await handleKeys(env);
    }
    const receiptMatch = url.pathname.match(/^\/api\/receipts\/([^/]+)$/);
    if (request.method === "GET" && receiptMatch) {
      return await handleReceipt(receiptMatch[1]!, env, nowIso);
    }
    return json(404, { error: "not found" });
  } catch (err) {
    if (err instanceof ValidationError) {
      return json(400, { error: err.message });
    }
    return json(503, { error: "draw unavailable" });
  }
}

async function handleDraw(
  request: Request,
  env: WorkerEnv,
  now: Date,
): Promise<Response> {
  if (!env.RECEIPT_SIGNING_KEY) {
    return json(503, { error: "signing key unavailable" });
  }
  const buf = await request.arrayBuffer();
  if (buf.byteLength > MAX_BODY_BYTES) {
    return json(413, { error: "request body too large" });
  }
  let raw: unknown;
  try {
    raw = JSON.parse(new TextDecoder().decode(buf));
  } catch {
    throw new ValidationError("body must be JSON");
  }
  const { mode, inputs } = parseDrawRequest(raw);
  const privateKey = await importSigningKey(env.RECEIPT_SIGNING_KEY);
  const result = runDraw(env.rng ?? workerRng, mode, inputs);
  const issuedAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + NINETY_DAYS_MS).toISOString();
  const body: ReceiptBody = {
    v: 1,
    keyId: "v1",
    mode,
    inputs,
    result,
    issuedAt,
    expiresAt,
  };
  const payload = canonicalJson(body);
  const receiptHash = await sha256Hex(payload);
  const signature = await signBody(privateKey, payload);
  await env.store.put({
    hash: receiptHash,
    payload,
    signature,
    keyId: "v1",
    issuedAt,
    expiresAt,
  });
  await env.store.deleteExpired(issuedAt, 20);
  return json(200, {
    result,
    receiptHash,
    signature,
    issuedAt,
    expiresAt,
    keyId: "v1",
  });
}

async function handleKeys(env: WorkerEnv): Promise<Response> {
  if (!env.RECEIPT_SIGNING_KEY) {
    return json(503, { error: "signing key unavailable" });
  }
  const privateKey = await importSigningKey(env.RECEIPT_SIGNING_KEY);
  const publicKey = await exportPublicKey(privateKey);
  return json(200, {
    keys: [{ keyId: "v1", alg: "Ed25519", publicKey }],
  });
}

async function handleReceipt(
  hash: string,
  env: WorkerEnv,
  nowIso: string,
): Promise<Response> {
  if (!HASH_RE.test(hash)) {
    return json(400, { error: "invalid receipt hash" });
  }
  await env.store.deleteExpired(nowIso, 20);
  const row = await env.store.get(hash);
  if (!row || row.expiresAt <= nowIso) {
    return json(404, { error: "receipt not found or expired" });
  }
  return json(200, {
    hash: row.hash,
    body: JSON.parse(row.payload),
    signature: row.signature,
    keyId: row.keyId,
  });
}
```

Do not add unused helpers.

`packages/worker/src/index.ts`:

```typescript
export { handleRequest, type WorkerEnv } from "./handler";
export { createMemoryStore, type ReceiptStore, type StoredReceipt } from "./store";
export { canonicalJson, sha256Hex, type ReceiptBody, type DrawMode } from "./canonical";
```

- [ ] **Step 4: Run handler tests to verify they pass**

Run: `bun test packages/worker`  
Expected: PASS

---

### Task 7: D1 store, Pages Functions, Wrangler bindings

**Files:**
- Create: `packages/web/schema.sql`
- Create: `packages/worker/src/d1-store.ts`
- Create: `packages/web/functions/api/draw.ts`
- Create: `packages/web/functions/api/keys.ts`
- Create: `packages/web/functions/api/receipts/[hash].ts`
- Modify: `wrangler.toml`
- Modify: `packages/web/package.json` (depend on `@randyrand/worker`)
- Modify: `package.json` deploy script if needed

**Interfaces:**
- Consumes: `ReceiptStore`, `handleRequest`
- Produces: `createD1Store(db: D1Database): ReceiptStore`

- [ ] **Step 1: Write schema**

`packages/web/schema.sql`:

```sql
CREATE TABLE IF NOT EXISTS receipts (
  hash TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  signature TEXT NOT NULL,
  key_id TEXT NOT NULL,
  issued_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS receipts_expires_at ON receipts (expires_at);
```

- [ ] **Step 2: Write a failing D1 store test using a tiny fake**

`packages/worker/src/d1-store.test.ts`:

```typescript
import { expect, test } from "bun:test";
import { createD1Store } from "./d1-store";

function fakeDb() {
  const rows = new Map<string, Record<string, string>>();
  return {
    rows,
    prepare(sql: string) {
      return {
        bind(...args: string[]) {
          return {
            async run() {
              if (sql.startsWith("INSERT")) {
                rows.set(args[0]!, {
                  hash: args[0]!,
                  payload: args[1]!,
                  signature: args[2]!,
                  key_id: args[3]!,
                  issued_at: args[4]!,
                  expires_at: args[5]!,
                });
              }
              if (sql.startsWith("DELETE")) {
                const now = args[0]!;
                const limit = Number(args[1]);
                let n = 0;
                for (const [hash, row] of rows) {
                  if (n >= limit) break;
                  if (row.expires_at! < now) {
                    rows.delete(hash);
                    n++;
                  }
                }
              }
              return { success: true };
            },
            async first() {
              if (sql.startsWith("SELECT")) {
                return rows.get(args[0]!) ?? null;
              }
              return null;
            },
          };
        },
      };
    },
  };
}

test("d1 store put and get maps columns", async () => {
  const db = fakeDb();
  const store = createD1Store(db as unknown as D1Database);
  await store.put({
    hash: "a".repeat(64),
    payload: "{}",
    signature: "sig",
    keyId: "v1",
    issuedAt: "2026-12-21T00:00:00.000Z",
    expiresAt: "2027-03-21T00:00:00.000Z",
  });
  const got = await store.get("a".repeat(64));
  expect(got?.signature).toBe("sig");
  expect(got?.keyId).toBe("v1");
});
```

If the fake's SQL matching is too brittle, implement `createD1Store` with explicit statements and match those exact SQL strings in the fake:

- `INSERT INTO receipts (hash, payload, signature, key_id, issued_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)`
- `SELECT hash, payload, signature, key_id, issued_at, expires_at FROM receipts WHERE hash = ?`
- `DELETE FROM receipts WHERE hash IN (SELECT hash FROM receipts WHERE expires_at < ? LIMIT ?)`

- [ ] **Step 3: Run test to verify it fails**

Run: `bun test packages/worker/src/d1-store.test.ts`  
Expected: FAIL, cannot find `./d1-store`.

- [ ] **Step 4: Implement D1 store and Pages Functions**

`packages/worker/src/d1-store.ts`:

```typescript
import type { ReceiptStore, StoredReceipt } from "./store";

type D1Like = {
  prepare(sql: string): {
    bind(...args: unknown[]): {
      run(): Promise<unknown>;
      first<T>(): Promise<T | null>;
    };
  };
};

export function createD1Store(db: D1Like): ReceiptStore {
  return {
    async put(receipt: StoredReceipt) {
      await db
        .prepare(
          "INSERT INTO receipts (hash, payload, signature, key_id, issued_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)",
        )
        .bind(
          receipt.hash,
          receipt.payload,
          receipt.signature,
          receipt.keyId,
          receipt.issuedAt,
          receipt.expiresAt,
        )
        .run();
    },
    async get(hash: string) {
      const row = await db
        .prepare(
          "SELECT hash, payload, signature, key_id, issued_at, expires_at FROM receipts WHERE hash = ?",
        )
        .bind(hash)
        .first<{
          hash: string;
          payload: string;
          signature: string;
          key_id: string;
          issued_at: string;
          expires_at: string;
        }>();
      if (!row) return null;
      return {
        hash: row.hash,
        payload: row.payload,
        signature: row.signature,
        keyId: row.key_id,
        issuedAt: row.issued_at,
        expiresAt: row.expires_at,
      };
    },
    async deleteExpired(nowIso: string, limit: number) {
      await db
        .prepare(
          "DELETE FROM receipts WHERE hash IN (SELECT hash FROM receipts WHERE expires_at < ? LIMIT ?)",
        )
        .bind(nowIso, limit)
        .run();
      return 0;
    },
  };
}
```

Pages Functions all share this adapter:

`packages/web/functions/api/draw.ts`:

```typescript
import { handleRequest } from "@randyrand/worker";
import { createD1Store } from "@randyrand/worker/src/d1-store";

type Env = {
  DB: D1Database;
  RECEIPT_SIGNING_KEY?: string;
};

export const onRequest: PagesFunction<Env> = async (context) => {
  return handleRequest(context.request, {
    RECEIPT_SIGNING_KEY: context.env.RECEIPT_SIGNING_KEY,
    store: createD1Store(context.env.DB),
  });
};
```

Copy the same `onRequest` into `keys.ts` and `receipts/[hash].ts`. `handleRequest` already routes by pathname.

Add worker export for d1-store or import via relative path from functions: prefer adding `"./d1-store": "./src/d1-store.ts"` to worker `package.json` exports.

`wrangler.toml`:

```toml
name = "randyrand"
compatibility_date = "2024-11-01"
pages_build_output_dir = "packages/web/dist"

[[d1_databases]]
binding = "DB"
database_name = "randyrand-receipts"
database_id = "local-randyrand-receipts"
```

`database_id = "local-randyrand-receipts"` is only for local `wrangler pages dev`. After creating the free remote database, replace it with the id Wrangler returns. Do not invent a remote id. Create the free D1 database only when deploying:

```bash
bunx wrangler d1 create randyrand-receipts
```

Then put the returned id in `wrangler.toml`. Apply schema locally:

```bash
bunx wrangler d1 execute randyrand-receipts --local --file=packages/web/schema.sql
```

Signing key (local `.dev.vars`, gitignored):

```
RECEIPT_SIGNING_KEY=<pkcs8 base64>
```

Generate:

```bash
bun -e 'const p=await crypto.subtle.generateKey("Ed25519",true,["sign","verify"]); console.log(Buffer.from(await crypto.subtle.exportKey("pkcs8", p.privateKey)).toString("base64"))'
```

Add `.dev.vars` to `.gitignore`.

`packages/web/package.json` dependencies add `"@randyrand/worker": "workspace:*"`.

- [ ] **Step 5: Run tests**

Run: `bun test packages/worker`  
Expected: PASS

- [ ] **Step 6: Typecheck functions compile via bun**

Run: `bun test packages/worker/src/handler.test.ts`  
Expected: PASS (Functions themselves are thin wrappers).

---

### Task 8: Raffle session module

**Files:**
- Create: `packages/web/src/raffle-session.ts`
- Create: `packages/web/src/raffle-session.test.ts`

**Interfaces:**
- Produces:

```typescript
export type RaffleSession = { tickets: string[] };

export function createRaffleSession(): RaffleSession;
export function pasteTickets(session: RaffleSession, raw: string): RaffleSession;
export function addTicket(session: RaffleSession, value: string): RaffleSession;
export function removeTicket(session: RaffleSession, index: number): RaffleSession;
export function applyWinner(session: RaffleSession, index: number): RaffleSession;
```

Rules: trim, drop empty on paste/add; max 200 tickets; each ≤ 200 chars; throw `Error` with a clear message on cap violations. `applyWinner` removes exactly that index.

- [ ] **Step 1: Write the failing tests**

`packages/web/src/raffle-session.test.ts`:

```typescript
import { expect, test } from "bun:test";
import {
  addTicket,
  applyWinner,
  createRaffleSession,
  pasteTickets,
  removeTicket,
} from "./raffle-session";

test("pasteTickets splits lines and drops empties", () => {
  const session = pasteTickets(createRaffleSession(), "ann\n\n bob \n");
  expect(session.tickets).toEqual(["ann", "bob"]);
});

test("addTicket and removeTicket edit the live list", () => {
  let session = pasteTickets(createRaffleSession(), "ann\nbob");
  session = addTicket(session, "cam");
  session = removeTicket(session, 1);
  expect(session.tickets).toEqual(["ann", "cam"]);
});

test("applyWinner removes only the drawn index", () => {
  const session = applyWinner(
    { tickets: ["ann", "bob", "ann"] },
    2,
  );
  expect(session.tickets).toEqual(["ann", "bob"]);
});

test("addTicket rejects a 201st ticket", () => {
  const tickets = Array.from({ length: 200 }, (_, i) => `t${i}`);
  expect(() => addTicket({ tickets }, "extra")).toThrow();
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `bun test packages/web/src/raffle-session.test.ts`  
Expected: FAIL, cannot find `./raffle-session`.

- [ ] **Step 3: Implement raffle-session.ts**

```typescript
export type RaffleSession = { tickets: string[] };

const MAX_TICKETS = 200;
const MAX_CHARS = 200;

export function createRaffleSession(): RaffleSession {
  return { tickets: [] };
}

function normalizeTicket(value: string): string {
  const ticket = value.trim();
  if (ticket.length > MAX_CHARS) {
    throw new Error("each ticket must be at most 200 characters");
  }
  return ticket;
}

function assertCap(tickets: string[]): void {
  if (tickets.length > MAX_TICKETS) {
    throw new Error("raffle cannot exceed 200 tickets");
  }
}

export function pasteTickets(session: RaffleSession, raw: string): RaffleSession {
  const tickets = raw
    .split("\n")
    .map((line) => normalizeTicket(line))
    .filter(Boolean);
  assertCap(tickets);
  return { tickets };
}

export function addTicket(session: RaffleSession, value: string): RaffleSession {
  const ticket = normalizeTicket(value);
  if (!ticket) return session;
  const tickets = [...session.tickets, ticket];
  assertCap(tickets);
  return { tickets };
}

export function removeTicket(session: RaffleSession, index: number): RaffleSession {
  return { tickets: session.tickets.filter((_, i) => i !== index) };
}

export function applyWinner(session: RaffleSession, index: number): RaffleSession {
  return removeTicket(session, index);
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `bun test packages/web/src/raffle-session.test.ts`  
Expected: PASS

---

### Task 9: Draw client and unsigned fallback

**Files:**
- Create: `packages/web/src/api.ts`
- Create: `packages/web/src/api.test.ts`
- Create: `packages/web/src/fallback-draw.ts`
- Create: `packages/web/src/fallback-draw.test.ts`

**Interfaces:**
- Produces:

```typescript
export type SignedDraw = {
  kind: "signed";
  result: unknown;
  receiptHash: string;
  signature: string;
  issuedAt: string;
  expiresAt: string;
  keyId: string;
};

export type UnsignedDraw = {
  kind: "unsigned";
  result: unknown;
  label: "Unsigned — not stored, not verifiable";
};

export async function postDraw(
  fetchFn: typeof fetch,
  mode: string,
  inputs: Record<string, unknown>,
): Promise<SignedDraw>;

export function unsignedLabel(): "Unsigned — not stored, not verifiable";

export function fallbackDraw(
  rng: Rng,
  mode: DrawMode,
  inputs: Record<string, unknown>,
): unknown;
```

`postDraw` throws `{ status, error }` on 400. Throws a generic error on network / 429 / 5xx / 503 so the UI can fall back.

- [ ] **Step 1: Write failing api + fallback tests**

`packages/web/src/api.test.ts`:

```typescript
import { expect, test } from "bun:test";
import { postDraw } from "./api";

test("postDraw returns signed payload", async () => {
  const fetchFn = (async () =>
    new Response(
      JSON.stringify({
        result: "heads",
        receiptHash: "a".repeat(64),
        signature: "sig",
        issuedAt: "2026-12-21T00:00:00.000Z",
        expiresAt: "2027-03-21T00:00:00.000Z",
        keyId: "v1",
      }),
      { status: 200 },
    )) as typeof fetch;
  const draw = await postDraw(fetchFn, "coin", {});
  expect(draw.kind).toBe("signed");
  expect(draw.receiptHash).toHaveLength(64);
});

test("postDraw surfaces 400 without treating it as fallback", async () => {
  const fetchFn = (async () =>
    new Response(JSON.stringify({ error: "unknown mode" }), {
      status: 400,
    })) as typeof fetch;
  try {
    await postDraw(fetchFn, "nope", {});
    throw new Error("expected throw");
  } catch (err) {
    expect((err as { status: number }).status).toBe(400);
  }
});
```

`packages/web/src/fallback-draw.test.ts`:

```typescript
import { expect, test } from "bun:test";
import type { Rng } from "@randyrand/core";
import { fallbackDraw, unsignedLabel } from "./fallback-draw";

const zero: Rng = { getRandomBytes: (n) => new Uint8Array(n) };

test("unsignedLabel is the spec copy", () => {
  expect(unsignedLabel()).toBe("Unsigned — not stored, not verifiable");
});

test("fallbackDraw coin uses injected rng", () => {
  expect(fallbackDraw(zero, "coin", {})).toBe("tails");
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `bun test packages/web/src/api.test.ts packages/web/src/fallback-draw.test.ts`  
Expected: FAIL, modules missing.

- [ ] **Step 3: Implement api.ts and fallback-draw.ts**

`packages/web/src/api.ts`:

```typescript
export type SignedDraw = {
  kind: "signed";
  result: unknown;
  receiptHash: string;
  signature: string;
  issuedAt: string;
  expiresAt: string;
  keyId: string;
};

export async function postDraw(
  fetchFn: typeof fetch,
  mode: string,
  inputs: Record<string, unknown>,
): Promise<SignedDraw> {
  const res = await fetchFn("/api/draw", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ mode, inputs }),
  });
  const payload = (await res.json()) as { error?: string } & Record<string, unknown>;
  if (res.status === 400 || res.status === 413) {
    throw Object.assign(new Error(payload.error ?? "invalid request"), {
      status: res.status,
    });
  }
  if (!res.ok) {
    throw new Error(payload.error ?? "draw unavailable");
  }
  return {
    kind: "signed",
    result: payload.result,
    receiptHash: String(payload.receiptHash),
    signature: String(payload.signature),
    issuedAt: String(payload.issuedAt),
    expiresAt: String(payload.expiresAt),
    keyId: String(payload.keyId),
  };
}
```

`packages/web/src/fallback-draw.ts`:

```typescript
import {
  drawRaffleTicket,
  flipCoin,
  randomBool,
  randomInt,
  randomNumber,
  rollDice,
  type Rng,
} from "@randyrand/core";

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
    const items = inputs.items as string[];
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
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `bun test packages/web/src/api.test.ts packages/web/src/fallback-draw.test.ts`  
Expected: PASS

---

### Task 10: Client-side receipt verification

**Files:**
- Create: `packages/web/src/verify.ts`
- Create: `packages/web/src/verify.test.ts`

**Interfaces:**
- Consumes: `canonicalJson` / `sha256Hex` — duplicate the two functions in `packages/web/src/canonical.ts` **or** import from `@randyrand/worker`. Prefer importing from `@randyrand/worker` if the web test runner can load it; otherwise copy `canonicalJson` + `sha256Hex` into `packages/web/src/canonical.ts` and test them once in worker (already done). Do not import server sign secrets.
- Produces:

```typescript
export type VerifyOk = {
  ok: true;
  body: ReceiptBody;
};

export type VerifyFail = {
  ok: false;
  reason: "not-found" | "hash-mismatch" | "bad-signature" | "bad-hash";
};

export async function verifyReceipt(opts: {
  hash: string;
  fetchFn: typeof fetch;
}): Promise<VerifyOk | VerifyFail>;
```

Flow: reject hash not `/^[0-9a-f]{64}$/` → `bad-hash`. GET `/api/receipts/${hash}` 404 → `not-found`. GET `/api/keys`, canonicalize `body`, hash, compare to requested hash. Import Ed25519 public key, verify signature. Distinct reasons for mismatch vs bad signature.

- [ ] **Step 1: Write failing tests**

`packages/web/src/verify.test.ts`:

```typescript
import { expect, test } from "bun:test";
import { canonicalJson, sha256Hex } from "../../worker/src/canonical";
import {
  exportPublicKey,
  signBody,
} from "../../worker/src/sign";
import { verifyReceipt } from "./verify";

async function signedFixture() {
  const pair = await crypto.subtle.generateKey("Ed25519", true, [
    "sign",
    "verify",
  ]);
  const body = {
    v: 1 as const,
    keyId: "v1",
    mode: "coin" as const,
    inputs: {},
    result: "heads",
    issuedAt: "2026-12-21T00:00:00.000Z",
    expiresAt: "2027-03-21T00:00:00.000Z",
  };
  const payload = canonicalJson(body);
  const hash = await sha256Hex(payload);
  const signature = await signBody(pair.privateKey, payload);
  const publicKey = await exportPublicKey(pair.privateKey);
  return { body, hash, signature, publicKey };
}

test("verifyReceipt accepts a valid signed receipt", async () => {
  const fx = await signedFixture();
  const fetchFn = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith("/api/keys")) {
      return Response.json({
        keys: [{ keyId: "v1", alg: "Ed25519", publicKey: fx.publicKey }],
      });
    }
    return Response.json({
      hash: fx.hash,
      body: fx.body,
      signature: fx.signature,
      keyId: "v1",
    });
  }) as typeof fetch;
  const result = await verifyReceipt({ hash: fx.hash, fetchFn });
  expect(result.ok).toBe(true);
});

test("verifyReceipt reports hash mismatch when body is tampered", async () => {
  const fx = await signedFixture();
  const fetchFn = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith("/api/keys")) {
      return Response.json({
        keys: [{ keyId: "v1", alg: "Ed25519", publicKey: fx.publicKey }],
      });
    }
    return Response.json({
      hash: fx.hash,
      body: { ...fx.body, result: "tails" },
      signature: fx.signature,
      keyId: "v1",
    });
  }) as typeof fetch;
  const result = await verifyReceipt({ hash: fx.hash, fetchFn });
  expect(result).toEqual({ ok: false, reason: "hash-mismatch" });
});

test("verifyReceipt reports not-found on 404", async () => {
  const fetchFn = (async () =>
    new Response(JSON.stringify({ error: "receipt not found or expired" }), {
      status: 404,
    })) as typeof fetch;
  const result = await verifyReceipt({
    hash: "a".repeat(64),
    fetchFn,
  });
  expect(result).toEqual({ ok: false, reason: "not-found" });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `bun test packages/web/src/verify.test.ts`  
Expected: FAIL

- [ ] **Step 3: Implement verify.ts**

```typescript
import { canonicalJson, sha256Hex, type ReceiptBody } from "../../worker/src/canonical";
import { base64UrlDecode } from "../../worker/src/sign";

export type VerifyOk = { ok: true; body: ReceiptBody };
export type VerifyFail = {
  ok: false;
  reason: "not-found" | "hash-mismatch" | "bad-signature" | "bad-hash";
};

export async function verifyReceipt(opts: {
  hash: string;
  fetchFn: typeof fetch;
}): Promise<VerifyOk | VerifyFail> {
  if (!/^[0-9a-f]{64}$/.test(opts.hash)) {
    return { ok: false, reason: "bad-hash" };
  }
  const receiptRes = await opts.fetchFn(`/api/receipts/${opts.hash}`);
  if (receiptRes.status === 404) return { ok: false, reason: "not-found" };
  if (!receiptRes.ok) return { ok: false, reason: "not-found" };
  const receipt = (await receiptRes.json()) as {
    body: ReceiptBody;
    signature: string;
    keyId: string;
  };
  const keysRes = await opts.fetchFn("/api/keys");
  const keysJson = (await keysRes.json()) as {
    keys: { keyId: string; publicKey: string }[];
  };
  const key = keysJson.keys.find((k) => k.keyId === receipt.keyId);
  if (!key) return { ok: false, reason: "bad-signature" };
  const payload = canonicalJson(receipt.body);
  const recomputed = await sha256Hex(payload);
  if (recomputed !== opts.hash) return { ok: false, reason: "hash-mismatch" };
  const publicKey = await crypto.subtle.importKey(
    "raw",
    base64UrlDecode(key.publicKey),
    "Ed25519",
    true,
    ["verify"],
  );
  const ok = await crypto.subtle.verify(
    "Ed25519",
    publicKey,
    base64UrlDecode(receipt.signature),
    new TextEncoder().encode(payload),
  );
  if (!ok) return { ok: false, reason: "bad-signature" };
  return { ok: true, body: receipt.body };
}
```

If `exportPublicKey` returns JWK `x` (already base64url) rather than raw-decoded bytes, keep `importKey("raw", base64UrlDecode(...))` aligned with Task 3. Add a fourth test that keeps the original hash in the URL but serves a body whose recomputed hash matches while the signature is wrong, expecting `bad-signature`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `bun test packages/web/src/verify.test.ts`  
Expected: PASS

---

### Task 11: History supports raffle and receipt hashes

**Files:**
- Modify: `packages/web/src/history.ts`
- Modify: `packages/web/src/history.test.ts`

**Interfaces:**
- Produces: `HistoryMode` includes `"raffle"`. `HistoryEntry` adds `receiptHash?: string`.

- [ ] **Step 1: Write the failing test**

```typescript
test("appendHistory stores raffle mode and receiptHash", () => {
  const storage = memoryStorage();
  appendHistory(storage, {
    id: "1",
    at: "2026-12-21T00:00:00.000Z",
    mode: "raffle",
    result: "ann",
    receiptHash: "a".repeat(64),
  });
  expect(loadHistory(storage)[0]?.receiptHash).toBe("a".repeat(64));
  expect(loadHistory(storage)[0]?.mode).toBe("raffle");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test packages/web/src/history.test.ts`  
Expected: FAIL because raffle entries are filtered out.

- [ ] **Step 3: Update history types and guard**

In `packages/web/src/history.ts`:

```typescript
export type HistoryMode =
  | "number"
  | "list"
  | "bool"
  | "coin"
  | "dice"
  | "raffle";

export type HistoryEntry = {
  id: string;
  at: string;
  mode: HistoryMode;
  result: string;
  receiptHash?: string;
};
```

Update `isHistoryEntry` so `mode` may be `"raffle"`, and `receiptHash` is either missing or a string.

- [ ] **Step 4: Run tests to verify they pass**

Run: `bun test packages/web/src/history.test.ts`  
Expected: PASS

---

### Task 12: WCAG contrast tokens

**Files:**
- Create: `packages/web/src/contrast.ts`
- Create: `packages/web/src/contrast.test.ts`
- Modify: `packages/web/src/styles.css`
- Modify: `packages/web/src/theme.ts` only if token names change

**Interfaces:**
- Produces: `contrastRatio(hexA: string, hexB: string): number` using WCAG relative luminance.

Required pairs (light and dark), minimum 4.5 for body text and 3.0 for large text / UI:

- `--ink` on `--paper`
- `--ink` on `--surface`
- `--muted` on `--surface` (compute muted as opaque hex, do not use transparent muted)
- `--error` on `--surface`
- CTA text `#0b1f1c` on citrus `#d6ff3f`
- focus ring color vs adjacent background ≥ 3.0

- [ ] **Step 1: Write failing contrast tests**

```typescript
import { expect, test } from "bun:test";
import { contrastRatio, DARK, LIGHT } from "./contrast";

test("light body text meets 4.5:1", () => {
  expect(contrastRatio(LIGHT.ink, LIGHT.paper)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(LIGHT.ink, LIGHT.surface)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(LIGHT.muted, LIGHT.surface)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(LIGHT.error, LIGHT.surface)).toBeGreaterThanOrEqual(4.5);
});

test("dark body text meets 4.5:1", () => {
  expect(contrastRatio(DARK.ink, DARK.paper)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(DARK.ink, DARK.surface)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(DARK.muted, DARK.surface)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(DARK.error, DARK.surface)).toBeGreaterThanOrEqual(4.5);
});

test("CTA and focus meet contrast floors", () => {
  expect(contrastRatio("#0b1f1c", "#d6ff3f")).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(LIGHT.focus, LIGHT.surface)).toBeGreaterThanOrEqual(3);
  expect(contrastRatio(DARK.focus, DARK.surface)).toBeGreaterThanOrEqual(3);
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `bun test packages/web/src/contrast.test.ts`  
Expected: FAIL

- [ ] **Step 3: Implement contrast.ts and CSS**

```typescript
export type ThemeTokens = {
  ink: string;
  paper: string;
  surface: string;
  muted: string;
  error: string;
  focus: string;
};

export const LIGHT: ThemeTokens = {
  ink: "#0b1f1c",
  paper: "#f4fbf7",
  surface: "#f7fcf9",
  muted: "#2a4741",
  error: "#8f1d10",
  focus: "#0b1f1c",
};

export const DARK: ThemeTokens = {
  ink: "#e7f7f0",
  paper: "#0f1f1b",
  surface: "#16332c",
  muted: "#c5e6d8",
  error: "#ffb4a4",
  focus: "#d6ff3f",
};

function channel(hex: string, start: number): number {
  const value = parseInt(hex.slice(start, start + 2), 16) / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const h = hex.replace("#", "");
  const r = channel(h, 0);
  const g = channel(h, 2);
  const b = channel(h, 4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = luminance(hexA);
  const l2 = luminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}
```

If a pair fails, darken/lighten that hex until the test passes, then copy the same hex into `styles.css` custom properties. Also apply:

```css
.brand {
  color: var(--ink);
  background: none;
  -webkit-background-clip: unset;
  background-clip: unset;
}

:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 2px;
}

.skip {
  position: absolute;
  left: 0.75rem;
  top: -3rem;
  background: var(--surface);
  color: var(--ink);
  padding: 0.6rem 0.9rem;
  z-index: 30;
}

.skip:focus {
  top: 0.75rem;
}

.chip {
  min-height: 44px;
  min-width: 44px;
}

@media (prefers-reduced-motion: reduce) {
  .hero,
  .modes,
  .panel,
  .history-panel,
  .coin.is-flip,
  .die.is-roll,
  .bool-pill.is-pop {
    animation: none !important;
  }
}
```

- [ ] **Step 4: Run contrast tests to verify they pass**

Run: `bun test packages/web/src/contrast.test.ts`  
Expected: PASS

---

### Task 13: Wire the web UI

**Files:**
- Modify: `packages/web/index.html`
- Modify: `packages/web/src/main.ts`
- Modify: `packages/web/src/styles.css`

**Interfaces:**
- Consumes: raffle session, postDraw, fallbackDraw, verifyReceipt, history, theme

HTML changes:
- Skip link `<a class="skip" href="#panel">Skip to generator</a>`
- Tagline: `Signed random draws from Cloudflare Workers. Verify any receipt for 90 days.`
- Eyebrow: `verifiable draws`
- Add Raffle tab `data-mode="raffle"`
- Result panel extras: `#receipt`, `#copy-hash`, `#verify-open`, `#unsigned`
- Verify section `#verify-panel` with labeled hash input, Verify button, `#verify-out`
- `id="panel"` on the generator section
- Keep `role="alert"` on errors; result stays in `aria-live="polite"`

`main.ts` behavior:
- Generate calls `postDraw`. On 400, show error, no fallback.
- On network/429/5xx/503, `fallbackDraw` + show unsigned label.
- Signed success: show result, hash, copy, verify. History includes `receiptHash`.
- Raffle: render paste area, add field, remaining list with Remove, Draw winner. On success, `applyWinner(index)`. Empty list disables Draw and shows `Add at least one ticket.`
- Unsigned raffle fallback still removes the drawn index so the live session can continue, but labels unsigned.
- `?verify=<hash>` opens verify and runs it.
- `prefers-reduced-motion` already handled in CSS.
- History id uses `crypto.getRandomValues`, not `Math.random()`.

- [ ] **Step 1: Write a failing test for history id helper if extracted; otherwise rely on Task 8–12 tests plus manual UI.** Extract `packages/web/src/ids.ts`:

```typescript
export function newHistoryId(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return `${Date.now()}-${[...bytes].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
}
```

Test that it matches `/^\d+-[0-9a-f]{16}$/`.

- [ ] **Step 2: Run test red, implement ids.ts, run green.**

- [ ] **Step 3: Update index.html and main.ts as specified.** Keep mode tab keyboard support already present; add raffle.

- [ ] **Step 4: Build**

Run: `bun test && bun run build:web`  
Expected: all tests PASS, Vite build succeeds.

- [ ] **Step 5: Browser check** (when a local Pages dev server can run):

```bash
bun run build:web
bunx wrangler pages dev packages/web/dist --d1 DB --local
```

Exercise: signed coin draw, copy hash, verify, raffle paste/add/remove/draw twice, stop network and confirm unsigned label. Check keyboard focus and 320px width.

If D1 is not created yet, still finish unit tests and the Vite build; note the unverified live Worker path.

---

### Task 14: README and free-tier deploy notes

**Files:**
- Modify: `README.md`
- Modify: `package.json` scripts if needed

README must state:
- Web draws on Pages Functions; CLI stays on-device.
- Receipts stored 90 days in D1 Free.
- Verify with the hash.
- Stay on Workers Free; do not enable paid plans, KV, R2, or Durable Objects.
- How to create D1, apply schema, set `RECEIPT_SIGNING_KEY` with `wrangler pages secret put`.
- Local: `bunx wrangler pages dev`.

- [ ] **Step 1: Update README with those facts, no paid-plan instructions.**

- [ ] **Step 2: Run full verification**

Run: `bun test && bun run build:web`  
Expected: PASS and build success. Record the output. Do not claim done without this run.

---

## Spec coverage check

| Spec requirement | Task |
|------------------|------|
| Worker CSPRNG draws | 4, 6, 7 |
| Hash + Ed25519, hash not a seed | 2, 3, 6, 10 |
| 90-day D1 retention + opportunistic delete | 5, 6, 7 |
| Public verify by hash | 6, 10, 13 |
| Full inputs stored | 6 |
| Raffle live session, duplicates, add/remove | 1, 8, 13 |
| Unsigned fallback copy | 9, 13 |
| Free-tier only | 7, 14 |
| WCAG 2.2 AA | 12, 13 |
| CLI unchanged | no CLI files touched |
| Caps / 400 vs fallback | 4, 6, 9 |

## Execution notes

- TDD order is mandatory.
- User must opt in before any `git commit`.
- Creating the remote D1 database and putting secrets needs the user's Cloudflare account; do not upgrade the plan.
