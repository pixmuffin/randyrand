# On-device history, dark mode, responsive UI — Design Spec

**Date:** 2026-11-26  
**Status:** Draft for implementation planning  
**Scope:** `@randyrand/web` only

## Goal

Add **on-device** result history, **system + override** dark mode, and tighten **responsive** layout — without any server storage or Cloudflare involvement.

## History

- **Storage:** `localStorage` key `randyrand.history` (JSON array).
- **When:** Append after each **successful** generate only (not validation failures).
- **Entry shape:**
  - `id` — string (unique, e.g. timestamp + counter)
  - `at` — ISO-8601 timestamp
  - `mode` — `number` | `list` | `bool` | `coin` | `dice`
  - `result` — display string shown in the UI
- **Cap:** Keep newest **20** entries; drop older on append.
- **UI:** “Recent” section below the generator panel; show mode, result, and a short time; **Clear history** button empties storage and the list.
- **Privacy:** Never upload history. Clearing browser site data removes it.

## Theme

- **Default:** Follow `prefers-color-scheme`.
- **Override:** User toggle sets `localStorage` key `randyrand.theme` to `light` or `dark`. Clearing the override (optional “System” or long-press not required in v1 — toggle cycles light ↔ dark while remembering choice; if no key, follow system) — **v1 behavior:** resolve order is (1) stored `light`/`dark` if present, else (2) system preference. Toggle flips between light and dark and **writes** the override (once user toggles, they stay on that mode until they toggle again). No separate “system” reset control in v1.
- **Apply:** `data-theme="light"|"dark"` on `<html>`; CSS custom properties for both themes (keep current playful moss/citrus direction; dark uses deep ink backgrounds and adjusted contrast).
- **Toggle placement:** Header near the brand (reachable on mobile).

## Responsive

- Mode tabs wrap; number/dice fields stack on narrow viewports (already partially present — verify and fix gaps).
- History list remains scannable on phone (no horizontal overflow).
- Touch targets for Generate, mode chips, theme toggle, and Clear remain usable (~44px where practical).

## Architecture

New modules under `packages/web/src/`:

| Module | Role |
|--------|------|
| `history.ts` | `loadHistory`, `appendHistory`, `clearHistory` (pure + storage) |
| `theme.ts` | `getStoredTheme`, `setStoredTheme`, `resolveTheme`, `applyTheme`, `watchSystemTheme` |
| `main.ts` | Wire generate → append; render Recent; theme toggle |
| `styles.css` | `[data-theme]` tokens; history + toggle styles; responsive tweaks |

No changes to `@randyrand/core` or CLI required.

## Testing

- Unit tests (Bun) for history cap/order/clear and theme resolution with in-memory storage stubs.
- Manual: toggle theme, generate across modes, confirm list + Clear; resize to mobile width.

## Out of scope

- CLI history
- Sync / accounts / cloud backup
- Editing or re-running a history row (v1 is display + clear only)
- Explicit “reset to system theme” control (can add later)

## Success criteria

- Last 20 successful results persist across reloads on the same browser.
- Theme follows system until the user toggles; then override persists across reloads.
- Layout works on phone-sized viewports without broken overflow.
- No network calls for history or theme.
