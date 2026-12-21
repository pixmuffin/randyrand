# randyrand v2 — Design Spec

**Date:** 2026-12-21  
**Status:** Approved for spec review  
**Product:** Verifiable random draws on Cloudflare Workers (web), with on-device CLI unchanged

## Goal

Ship **randyrand v2**: the web app draws on Cloudflare Workers, and every successful Worker draw gets a receipt that anyone can look up and verify for **90 days**.

- Entropy on the Worker: `crypto.getRandomValues`. Never `Math.random()`.
- Receipt: SHA-256 hash + Ed25519 signature. The hash is a lookup key, not a seed, and cannot be used to predict a draw.
- Anyone with the hash can fetch the stored receipt and verify it was issued by randyrand and not altered.
- New **raffle** mode for prize draws.
- Web UI color and layout meet **WCAG 2.2 AA**.
- **CLI stays v1:** on-device OS CSPRNG, no Worker, no signatures.
- **Cost:** remain on Cloudflare **free** plans only. No paid Workers plan, no product that bills overage. This is non-negotiable.

If the Worker cannot complete a signed draw (network, timeout, 429, 5xx, missing signing key, quota), the web app falls back to on-device `crypto.getRandomValues` and labels the result **Unsigned — not stored, not verifiable**.

## Architecture

Bun workspace monorepo:

| Package | Role |
|---------|------|
| `@randyrand/core` | Unbiased sampling, existing generators, **raffle** pick. No I/O. |
| `@randyrand/web` | Vite SPA. Worker client, raffle session, receipt UI, verify view, WCAG 2.2 AA. |
| `@randyrand/cli` | Unchanged flags + interactive CLI. |
| `@randyrand/worker` | Shared Worker logic (draw, sign, store, lookup, expire). Pages Functions in the web deploy import this package. |

```
Browser
  → POST /api/draw { mode, inputs }
Worker
  → validate
  → crypto.getRandomValues → @randyrand/core
  → canonical receipt body
  → SHA-256 hash + Ed25519 signature
  → D1 insert (expires_at = issued_at + 90 days)
  → { result, receiptHash, signature, issuedAt, expiresAt, keyId }

Anyone
  → GET /api/receipts/:hash
  → recompute hash, verify signature with GET /api/keys
  → inputs + result + timestamps
```

**Deploy shape:** keep the static web app on Cloudflare Pages. Serve `/api/*` with **Pages Functions** on the same project so the browser stays same-origin. Pages Functions count as Workers Free requests. Static asset requests stay free and unlimited.

**RNG contract:** core still depends only on `getRandomBytes(n): Uint8Array`. The Worker injects a `crypto.getRandomValues` adapter. Unbiased integers keep rejection sampling (no modulo bias).

**Trust model**

- Hash = SHA-256 of the canonical UTF-8 JSON body (sorted keys, no signature field).
- Signature = Ed25519 over that same canonical body.
- Public key published at `GET /api/keys` (`keyId` + raw/base64url public key).
- Private key is a Worker secret (`RECEIPT_SIGNING_KEY`). Never shipped to the browser.
- Verification proves: this Worker key signed this body; the body hashes to the given id; the stored copy matches. It does **not** prove the operator never observed entropy before signing.

## API

### `POST /api/draw`

Request JSON:

```json
{ "mode": "number" | "list" | "bool" | "coin" | "dice" | "raffle", "inputs": { } }
```

Inputs by mode:

| Mode | Inputs |
|------|--------|
| `number` | `{ "min": int, "max": int }` inclusive safe integers, `min <= max` |
| `list` | `{ "items": string[] }` 1–200 items after trim; empty strings dropped; each item ≤ 200 characters |
| `bool` | `{}` |
| `coin` | `{}` |
| `dice` | `{ "count": int 1–100, "sides": int >= 2 }` |
| `raffle` | `{ "tickets": string[] }` 1–200 tickets after trim; empty strings dropped; each ticket ≤ 200 characters |

Success `200`:

```json
{
  "result": {},
  "receiptHash": "hex sha-256",
  "signature": "base64url",
  "issuedAt": "ISO-8601",
  "expiresAt": "ISO-8601",
  "keyId": "v1"
}
```

`result` shapes:

- `number` → integer
- `list` → `{ "item": string, "index": number }` (index into the stored `items` array)
- `raffle` → `{ "item": string, "index": number }` (index into the stored `tickets` array)
- `bool` → boolean
- `coin` → `"heads"` \| `"tails"`
- `dice` → `{ "faces": number[], "sum": number }`

CLI list mode stays a bare string. The Worker includes `index` so a receipt with duplicate list/raffle entries still identifies which ticket won. Core adds `drawRaffleTicket`; list draws on the Worker use the same unbiased index pick and return `{ item, index }`.

Validation failure: `400` with `{ "error": string }`. No draw, no store, **no client fallback**.

Worker cannot sign or store: `503` or platform error. Client **does** fall back unsigned.

Request body larger than **32 KB**: `413`.

### `GET /api/receipts/:hash`

- `hash` is 64 lowercase hex chars; otherwise `400`.
- Found and `expires_at > now`: `200` with `{ hash, body, signature, keyId }`.
- Missing or expired: `404` `{ "error": "receipt not found or expired" }`.

### `GET /api/keys`

`200` `{ "keys": [ { "keyId": "v1", "alg": "Ed25519", "publicKey": "base64url" } ] }`.

## Receipt body

Canonical body (keys sorted at every object level):

```json
{
  "expiresAt": "ISO-8601",
  "inputs": {},
  "issuedAt": "ISO-8601",
  "keyId": "v1",
  "mode": "raffle",
  "result": {},
  "v": 1
}
```

- `receiptHash` = hex(SHA-256(canonical body)).
- Store `hash`, `payload` (canonical body), `signature`, `issued_at`, `expires_at`.
- Full inputs are stored so a raffle winner can be checked against the ticket list that was drawn from.
- Retention: **90 days** from `issuedAt`.

## Storage (D1 Free)

Single database, table `receipts`:

| Column | Type | Notes |
|--------|------|--------|
| `hash` | TEXT PRIMARY KEY | 64 hex chars |
| `payload` | TEXT NOT NULL | canonical JSON body |
| `signature` | TEXT NOT NULL | base64url |
| `key_id` | TEXT NOT NULL | `v1` |
| `issued_at` | TEXT NOT NULL | ISO-8601 |
| `expires_at` | TEXT NOT NULL | ISO-8601 |

Index on `expires_at` for cleanup.

**Why D1, not KV:** KV Free allows **1,000 writes/day**. D1 Free allows **100,000 rows written/day**, 500 MB per database, 5 GB account storage. Each draw is one insert (plus index write). That fits a public free tool; KV does not.

**Cleanup:** Pages Functions have no Cron Trigger. Each successful `/api/draw` and each `/api/receipts/:hash` request deletes up to 20 rows with `expires_at < now`. Reads treat expired rows as missing even if the delete batch has not caught up. Rows still leave D1 within 90 days plus a short lag under normal traffic; a quiet site may keep expired rows until the next API request, but those rows are never returned.

No KV, R2, Durable Objects, or Cron Triggers.

## Generators

v1 modes keep the same rules (see `docs/superpowers/specs/2026-11-26-randyrand-design.md`), with web list size capped at 200 items.

**List on the Worker:** same validation as v1, plus max 200 items. Returns `{ item, index }` using unbiased `randomInt` on `[0, items.length - 1]`.

**Raffle (new, web + core):**

- Core: `drawRaffleTicket(rng, tickets: string[]): { item: string, index: number }`
- Empty list → `ValidationError`
- Uniform pick over tickets (duplicate strings are extra tickets)
- Does **not** mutate the input array; the web session removes the drawn index after success

## Web UI

Keep brand **randyrand**, playful tone, light/dark theme, on-device history.

Copy change: the tagline no longer claims “not our servers.” Signed draws are Worker-issued; unsigned fallback is labeled.

### Modes

Existing: Number, List, True/False, Coin, Dice.  
New: **Raffle**.

### Raffle live session

- Textarea to paste one entry per line, plus **Add** for a typed entry.
- Remaining tickets render as a list; each row has **Remove**.
- Add/remove allowed before the first draw and between draws.
- Trim lines; drop empties; reject if more than 200 tickets or any ticket longer than 200 characters.
- **Draw winner** sends the current remaining tickets to `POST /api/draw`.
- On success: show winner, store receipt hash, **remove that one ticket** (the drawn index), leave the rest.
- User may stop after one winner or keep drawing until the list is empty.
- Empty list: Draw disabled, with a visible explanation.
- Session list lives in the browser only. It is not a saved server-side raffle.

### Result + receipt

After a **signed** draw, show:

- Result
- Receipt hash
- **Copy hash**
- **Verify** (opens verify view with the hash)

After an **unsigned fallback** draw, show the result and **Unsigned — not stored, not verifiable**. No hash.

History (localStorage, last 20) stores mode, result text, time, and `receiptHash` when signed. History stays on device; the Worker store is separate and lasts 90 days.

### Verify

- View reachable from the result panel and from `?verify=<hash>`.
- Hash field + Verify button.
- Fetch receipt, fetch public keys, recompute hash, verify Ed25519.
- Success: mode, inputs, result, issued/expiry, “Signature valid”.
- Failure: not found/expired, hash mismatch, or bad signature — distinct messages.
- Verify requires the Worker. There is no unsigned verify path.

## Free-tier and cost guards

Account stays on **Workers Free** + **D1 Free** + **Pages**.

Published free caps this design relies on (hard fail, not a bill, while the account remains on Free):

- Workers: 100,000 requests/day, 10 ms CPU per request
- D1: 100,000 rows written/day, 5 million rows read/day, 500 MB per database

App-level caps:

| Cap | Value |
|-----|--------|
| Request body | 32 KB |
| Raffle tickets | 200 |
| Chars per raffle ticket | 200 |
| List items | 200 |
| Chars per list item | 200 |
| Dice count | 1–100 |

If a free quota is exhausted, Cloudflare fails the operation. The web app treats that as Worker failure and uses unsigned fallback for **draws only**.

Deploy/README: do not upgrade to Workers Paid; do not add KV/R2/Durable Objects.

## Error handling

Validate **before** drawing entropy (core + Worker).

| Case | Behavior |
|------|----------|
| Invalid inputs | Inline error; no fallback draw |
| Worker 400 | Show Worker error; no fallback |
| Worker unreachable / 429 / 5xx / 503 | Unsigned on-device draw + unsigned label |
| Web Crypto missing on fallback | Fatal message; no `Math.random()` |
| Verify 404 / mismatch / bad sig | Clear verify error; do not invent a result |

## WCAG 2.2 AA

Applies to color, layout, and interaction on the web app (light and dark):

- Text contrast ≥ 4.5:1; large text and UI component boundaries ≥ 3:1
- Brand title uses a solid color (no gradient-clipped transparent text)
- Visible keyboard focus on every control
- Skip link to the generator panel
- Mode switcher: keyboard-operable tabs with `aria-selected`
- Every field has a visible `<label>`
- Errors: `role="alert"`; results: polite live region
- Signed vs unsigned is text, not color alone
- `prefers-reduced-motion: reduce`: no coin/dice/bool animation
- Target size ≥ 24×24 CSS px; primary actions ~44px
- Layout works at 320px width without horizontal overflow
- Theme toggle remains reachable and labeled

Token pairs used for text and controls are checked in tests against the contrast ratios above.

## Testing

TDD. Watch each new test fail before production code.

1. **Core:** raffle empty list, uniform index with fake RNG, does not mutate tickets; existing generator tests stay green.
2. **Worker:** canonical JSON stability; hash changes if body changes; sign/verify roundtrip; tampered payload fails; expired receipt is 404; caps return 400; missing key returns 503. Injectable clock, RNG, and store.
3. **Web:** raffle add/remove; draw removes one ticket at the returned index; unsigned fallback label; verify success and failure paths.
4. **A11y:** contrast unit tests on theme tokens; reduced-motion class or media handling.

**Done means verified:** fresh `bun test` and web production build, with output recorded. No completion claim without that evidence.

## Out of scope (v2)

- CLI calling the Worker or printing receipts
- Commit-reveal / two-phase draws
- Saved server-side raffle sessions or accounts
- Weighted tickets beyond duplicate lines
- Public audit log of every draw (lookup is by hash only)
- Paid Cloudflare features
- Native mobile apps

## Success criteria

- Web draws for all six modes are generated on the Worker when it is healthy, signed, and stored for 90 days.
- A third party with only the hash can fetch and verify the receipt; changing any stored field fails verification.
- The hash cannot be used as a seed to predict or regenerate the draw.
- Raffle supports paste, add/remove, one-winner draws, and continued draws until the list is empty; duplicate lines are extra tickets.
- Worker failure yields a clearly labeled unsigned on-device result.
- CLI behavior is unchanged.
- UI meets WCAG 2.2 AA for the criteria listed above.
- Runtime stays within Cloudflare free-tier products and caps; no paid plan required.
