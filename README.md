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

## Start (one line)

```bash
bun install && bun start
```

Then open the URL Vite prints (usually http://localhost:5173).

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

## Web build

```bash
bun run build:web
```

## Deploy to Cloudflare Pages

Live: [https://randyrand.pages.dev](https://randyrand.pages.dev)

```bash
bun run deploy
```

(First time only, if needed: `bunx wrangler login`)

No Workers required — randomness stays in the browser.
