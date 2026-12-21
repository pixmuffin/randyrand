# randyrand

True random picks — **web** draws via Cloudflare Pages Functions (Worker CSPRNG); **CLI** stays on your device. Shared `@randyrand/core` logic in both paths.

- **Web:** The SPA calls `/api/draw` on Pages Functions. Each signed draw returns a receipt hash you can verify at `/api/receipts/:hash`. Receipts are stored in **D1 Free** for **90 days**, then deleted opportunistically. If the Worker cannot complete a signed draw, the UI falls back to on-device Web Crypto `crypto.getRandomValues` (clearly labeled unsigned).
- **CLI:** Bun on your machine. Uses the OS CSPRNG via `crypto.randomBytes` — no network, no receipts.
- **Never** falls back to `Math.random()`.

## Packages

| Package | Role |
|---------|------|
| `@randyrand/core` | Unbiased sampling + generators |
| `@randyrand/cli` | Flags + interactive CLI |
| `@randyrand/web` | Vite SPA + Pages Functions |
| `@randyrand/worker` | Draw handler, signing, D1 store |

## Start (one line)

```bash
bun install && bun start
```

`bun start` runs the Vite dev server only (unsigned local UI). For signed draws and D1 locally, use [Local Pages dev](#local-pages-dev-with-d1) below.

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

Output: `packages/web/dist`.

## Deploy to Cloudflare Pages (Workers Free only)

Live: [https://randyrand.pages.dev](https://randyrand.pages.dev)

Stay on the **Workers Free** plan. Do **not** enable paid plans, KV, R2, or Durable Objects — D1 Free and Pages Functions are enough.

### Repo layout

A **repo-root `functions` symlink** must point at `packages/web/functions` so Wrangler discovers Pages Functions when run from the repository root:

```bash
ln -sf packages/web/functions functions
```

The symlink is not tracked in git; you must create it locally before root-level Wrangler commands (if missing, run the `ln` command above).

`bun run deploy` runs `scripts/check-deploy.ts` first and **fails fast** if `functions/api/draw.ts` cannot be resolved (missing or broken symlink) or if `wrangler.toml` still has the placeholder `database_id = "local-randyrand-receipts"`.

### Privacy

List items and raffle tickets are **uploaded to the Worker on every signed draw, stored for 90 days, and retrievable by anyone who has the receipt hash**. Do not put anything in a List or Raffle that you would not want shared that way. The "Recent" history stays on your device only (`localStorage`), and an unsigned fallback draw is never uploaded.

### First-time Cloudflare setup

1. Log in (once): `bunx wrangler login`

2. Create the **free** D1 database:

   ```bash
   bunx wrangler d1 create randyrand-receipts
   ```

   Copy the `database_id` from the command output into `wrangler.toml`, replacing `local-randyrand-receipts` (that placeholder id is **only** for local dev).

3. Apply the schema:

   ```bash
   # Local D1 (for wrangler pages dev --local)
   bunx wrangler d1 execute randyrand-receipts --local --file=packages/web/schema.sql

   # Remote D1 (production)
   bunx wrangler d1 execute randyrand-receipts --remote --file=packages/web/schema.sql
   ```

4. **Signing key** — PKCS#8 Ed25519 private key, standard base64 (not base64url).

   Generate one:

   ```bash
   bun -e 'const p=await crypto.subtle.generateKey("Ed25519",true,["sign","verify"]); console.log(Buffer.from(await crypto.subtle.exportKey("pkcs8", p.privateKey)).toString("base64"))'
   ```

   - **Local:** add to `.dev.vars` at the repo root (gitignored):

     ```
     RECEIPT_SIGNING_KEY=<pkcs8 base64>
     ```

   - **Production:**

     ```bash
     bunx wrangler pages secret put RECEIPT_SIGNING_KEY --project-name=randyrand
     ```

     Paste the same key value when prompted.

Without `RECEIPT_SIGNING_KEY`, signed draw and public-key endpoints return 503; the web app can still use unsigned on-device draws.

### Deploy

```bash
bun run deploy
```

This builds the SPA and runs `wrangler pages deploy` with `packages/web/dist`.

### Local Pages dev (with D1)

From the repo root (with `functions` symlink and `wrangler.toml` in place):

```bash
bun run build:web
bunx wrangler pages dev
```

Use `.dev.vars` for `RECEIPT_SIGNING_KEY` and `--local` D1 bindings as configured in `wrangler.toml`. Exercise a signed draw, copy the hash, and verify it via the UI or `GET /api/receipts/<hash>`.
