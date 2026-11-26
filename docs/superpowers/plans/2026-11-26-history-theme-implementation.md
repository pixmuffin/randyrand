# History + Theme + Responsive Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans or subagent-driven-development. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Add localStorage history (last 20), system+override dark mode, and responsive polish to `@randyrand/web`.

**Architecture:** Pure helpers `history.ts` / `theme.ts` with injectable storage; wire in `main.ts`; CSS `[data-theme]` tokens.

**Tech Stack:** Bun test, TypeScript, existing Vite SPA.

## Global Constraints

- Web only; keys `randyrand.history`, `randyrand.theme`
- Cap 20; successful generates only
- Theme: stored override else system; toggle writes light/dark
- TDD for helpers; then UI; redeploy Pages

### Task 1: history.ts (TDD)

- [ ] Failing tests: empty load, append prepends, cap 20, clear
- [ ] Implement `HistoryEntry`, `loadHistory`, `appendHistory`, `clearHistory`
- [ ] Green + commit

### Task 2: theme.ts (TDD)

- [ ] Failing tests: resolve system when unset; honor stored; setStoredTheme
- [ ] Implement + applyTheme helper
- [ ] Green + commit

### Task 3: Wire UI + CSS

- [ ] Theme toggle in header; Recent section + Clear; append on success
- [ ] Dark tokens + responsive tweaks
- [ ] `bun test` + `bun run build:web` + commit
- [ ] `bun run deploy`
