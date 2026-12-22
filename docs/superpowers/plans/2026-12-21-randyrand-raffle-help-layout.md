# Raffle Sessions, Help, and Layout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship raffle session checks, optional prizes, a how-to help page, GOV.UK copy updates, and a two-column desktop/iPad layout, then deploy to Cloudflare Pages.

**Architecture:** Keep Pages + Worker + D1. Raffle draws become receipt v2 and store an order snapshot. Each verified signed raffle draw also stores a signed session snapshot. The SPA keeps a finished raffle on screen, assigns remaining prizes, and verifies both draw and session codes. Help is a second Vite page. Layout splits the draw panel at 768px with the result on the left.

**Tech Stack:** Bun, TypeScript, Vite, Cloudflare Pages Functions, D1 Free, Ed25519, SHA-256.

## Global Constraints

- Stay on Workers Free, D1 Free, and Pages. No KV, R2, Durable Objects, Cron, or paid plans.
- Public copy uses the spec strings exactly. Unsigned fallback stays `Unsigned — not stored, not verifiable`.
- Check codes are 64 lowercase hex SHA-256 values. Canonical JSON sorts keys, keeps array order, UTF-8, no extra spaces.
- TDD: failing test first. Do not commit unless asked.
- Deploy to the existing Pages project `randyrand`. Do not print secrets.

---

### Task 1: Worker raffle receipts and session snapshots

**Files:**
- Modify: `packages/worker/src/validate.ts`, `packages/worker/src/canonical.ts`, `packages/worker/src/handler.ts`
- Test: `packages/worker/src/validate.test.ts`, `packages/worker/src/handler.test.ts`

**Interfaces:**
- `parseDrawRequest` returns raffle `inputs: { tickets, prizes }` and optional `previousSessionCheckCode`.
- Verified signed raffle draw response includes `sessionCheckCode`.
- Session body: `{ v: 2, kind: "session", keyId, issuedAt, expiresAt, order }`.

- [ ] Write failing tests for prize parsing, v2 raffle receipts, session chaining, and invalid previous session codes.
- [ ] Implement validation, receipt bodies, and handler storage of two rows.
- [ ] Run `bun test packages/worker`.

### Task 2: Client raffle session, prizes, and finish state

**Files:**
- Modify: `packages/web/src/raffle-session.ts`
- Test: `packages/web/src/raffle-session.test.ts`

**Interfaces:**
- Finished raffle keeps `sessionId` and `winners`.
- `continueRaffle`, `startNewRaffle`, remaining `prizes`, `verified`.

- [ ] Write failing tests for last-name finish, continue, new raffle, and prize assignment.
- [ ] Implement session helpers.
- [ ] Run `bun test packages/web/src/raffle-session.test.ts`.

### Task 3: Verify draw and session codes

**Files:**
- Modify: `packages/web/src/verify.ts`, `packages/web/src/verify-view.ts`, `packages/web/src/api.ts`
- Test: matching `*.test.ts`

- [ ] Write failing tests for session verify and raffle draw order display.
- [ ] Implement verify and view helpers. `postDraw` sends `previousSessionCheckCode` and reads `sessionCheckCode`.
- [ ] Run web verify and api tests.

### Task 4: Copy, help page, layout

**Files:**
- Modify: `packages/web/src/copy.ts`, `packages/web/index.html`, `packages/web/src/styles.css`, `packages/web/vite.config.ts`
- Create: `packages/web/help.html`
- Test: `packages/web/src/copy.test.ts`, `packages/web/src/chrome.test.ts`

- [ ] Write failing copy and chrome tests for new strings, help page, and two-column markup.
- [ ] Implement help page, layout CSS, result outline, and signed check icon.
- [ ] Run copy and chrome tests.

### Task 5: Wire UI, verify, deploy

**Files:**
- Modify: `packages/web/src/main.ts`, `packages/web/src/public-errors.ts`, `packages/web/src/prepare-draw.ts`

- [ ] Wire raffle prizes, finish buttons, session codes, unsigned raffle warning, and verify output.
- [ ] Run `bun test` and `bun run build:web`.
- [ ] Browser-check raffle, help, check, desktop, iPad, and phone.
- [ ] Deploy to Cloudflare Pages project `randyrand` and verify live `/`, `/help.html`, `/api/draw`, and session check.
