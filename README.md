# randyrand

True random picks **on your device** — web + CLI, shared core.

- **Web:** Cloudflare Pages (static). Uses Web Crypto `crypto.getRandomValues`.
- **CLI:** Bun. Uses the OS CSPRNG via `crypto.randomBytes`.
- **Never** falls back to `Math.random()`.

## Packages

| Package | Role |
|---------|------|
| `@randyrand/core` | Unbiased sampling + generators |
| `@randyrand/cli` | Flags + interactive CLI |
| `@randyrand/web` | Playful Vite SPA |

## Setup

```bash
bun install
```

## Test

```bash
bun test
```

## CLI

```bash
bun run cli coin
bun run cli number --min 1 --max 100
bun run cli list --item pizza --item tacos --item ramen
bun run cli bool --json
bun run cli dice -n 2 -s 20
bun run cli          # interactive
```

## Web (local)

```bash
bun run --filter @randyrand/web dev
bun run build:web
```

## Cloudflare Pages

- **Build command:** `bun install && bun run build:web`
- **Output directory:** `packages/web/dist`
- Framework preset: none / static

No Workers required — randomness stays in the browser.
