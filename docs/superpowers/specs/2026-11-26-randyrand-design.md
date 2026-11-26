# randyrand — Design Spec

**Date:** 2026-11-26  
**Status:** Draft for implementation planning  
**Product:** True random generator web app + CLI

## Goal

Ship **randyrand**: a playful, utility-grade randomizer that runs randomness **on the user’s device**.

- **Web:** Cloudflare Pages (static). Entropy via Web Crypto `crypto.getRandomValues`.
- **CLI:** Bun. Entropy via Node/Bun `crypto.randomBytes` (OS CSPRNG / system entropy).
- **Shared core:** One tested library owns unbiased sampling and all generator modes so web and CLI never drift.

No Workers, no server-side random API, no `Math.random()` fallback.

## Architecture

Bun workspace monorepo:

| Package | Role |
|---------|------|
| `@randyrand/core` | RNG interface, unbiased integer helper, generators. No UI/CLI I/O. |
| `@randyrand/web` | Vite SPA; browser RNG adapter; playful UI; `dist/` → Cloudflare Pages |
| `@randyrand/cli` | Bun binary; system RNG adapter; flags + interactive prompts |

```
User (web or CLI)
    → mode + options
    → platform adapter: getRandomBytes(n) → Uint8Array
    → @randyrand/core generators
    → typed result
    → render (UI + motion) or print (text / --json)
```

**RNG contract:** core depends only on `getRandomBytes(n: number): Uint8Array` (sync). Web and CLI inject adapters.

**Unbiased integers:** rejection sampling over a uniform byte source. Do **not** use naive `random % range` (modulo bias).

**Deploy:** build `@randyrand/web` and publish static assets to Cloudflare Pages. CLI is distributed/run separately via Bun (not hosted on Pages).

## Generators (v1)

| Mode | Inputs | Output |
|------|--------|--------|
| **Number** | Inclusive integers `min`, `max` within safe integer bounds (`Number.MIN_SAFE_INTEGER` … `Number.MAX_SAFE_INTEGER`); reject non-integers | One integer in `[min, max]` |
| **List** | Non-empty list of strings | One chosen item (uniform) |
| **True/False** | None | `true` or `false` (equal odds) |
| **Coin** | None | `heads` or `tails` |
| **Dice** | `count` 1–100, `sides` ≥ 2 | Per-die faces + sum |

**Dice UI/UX:** presets for sides `{4, 6, 8, 10, 12, 20}` and count shortcuts, plus a **custom** path for arbitrary count/sides within the limits above.

**List input:**

- Web: textarea, one item per line (trim; drop empty lines).
- CLI: repeated `--item` and/or read lines from a file / stdin.

## Web UI

- Brand: **randyrand** as a hero-level signal (not nav-only).
- Tone: **playful** (coin/dice motion) with a calm utility layout — mode switcher, controls, large result, “Generate again”.
- First viewport: brand, short supporting line, mode entry / primary action — avoid dashboard clutter.
- No history, accounts, shareable result links, or analytics requirements in v1.
- Inline validation errors; keep last successful result visible until a new success replaces it.
- If Web Crypto is unavailable: fatal, clear message — never fall back to `Math.random()`.

## CLI

- `randyrand <mode> [flags]` for scripting.
- `randyrand` with no args → interactive mode picker + prompts.
- Human-readable stdout by default; `--json` for machine-readable results.
- Invalid input → message on stderr, non-zero exit.
- If system RNG is unavailable: fatal error, non-zero exit — no weak fallback.

Suggested mode subcommands (names may be adjusted in the implementation plan): `number`, `list`, `bool`, `coin`, `dice`.

## Error handling

Validate **before** drawing entropy:

- Empty list after normalization
- Non-integer or non-finite bounds
- `min > max`
- Dice `count` outside 1–100 or `sides < 2`

Web and CLI share the same validation rules via core. Core **throws typed errors** (e.g. `ValidationError`) on invalid input; web/CLI catch and present them. No parallel validation logic in the UI layer beyond wiring.

## Testing strategy

TDD, centered on `@randyrand/core`:

1. Failing tests for unbiased range helper and each generator (inject deterministic fake bytes).
2. Minimal implementation until green.
3. CLI: parsing + validation coverage.
4. Web: light smoke/component coverage; core is the correctness bar.

**Done means verified:** fresh `bun test` (and web production build) with evidence — no completion claims without running verification.

## Out of scope (v1)

- Cloudflare Workers / server RNG endpoints
- Hardware USB TRNG devices
- Sensor-augmented entropy (camera/mic/motion)
- Result history, accounts, share URLs
- Weighted lists
- Native mobile apps

## Success criteria

- All five modes work identically (same rules) on web and CLI.
- Web is deployable as a static Cloudflare Pages site.
- CLI supports flags and interactive use.
- Core tests prove generators + unbiased sampling; no silent insecure RNG fallback.
- Brand and playful-but-usable UI match the product direction above.
