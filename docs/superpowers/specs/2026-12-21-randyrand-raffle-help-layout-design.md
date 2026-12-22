# randyrand — Raffle sessions, help, and layout

**Date:** 2026-12-21  
**Status:** Approved  
**Product:** Raffle session checks, prizes, help, copy, and a two-column layout

This spec extends the approved v2 draw and UI-copy specs. Where this spec names a raffle, help, or layout rule, this spec wins.

## Goal

Make raffles easier to finish, check, and explain, and make the page easier to use on a wide screen.

- After the last name is drawn, keep the result and the winners on screen.
- A raffle can be checked as a whole, including draw order.
- Prizes are optional and can be checked with the raffle.
- A help page explains how to use the generator.
- Public copy follows GOV.UK plain English and GOV.UK button guidance.
- Desktop and iPad use two columns. Phone stays one column.
- Signed draws, 90-day checks, unsigned fallback, WCAG 2.2 AA, and Cloudflare Free stay as they are.
- CLI stays v1.

## Wording

Keep the current public terms: **check code**, sentence case, short sentences.

New or changed copy:

| Place | Copy |
|---|---|
| Help link | `How this works` |
| Help page title | `How this works` |
| Raffle draw button | `Draw the next winner` |
| Raffle hint above the draw button | `Each draw picks one winner. You can keep drawing until every name has been drawn.` |
| Paste-box button | `Update names` |
| Prize field | `Prizes, one per line (optional)` |
| After the last name | `All names have been drawn.` |
| Keep the raffle open | `Continue this raffle` |
| Start again | `Start a new raffle` |
| Unsigned raffle warning | `This raffle is not verified.` |
| Session code label | `Session check code` |
| Session helper | `Use this code to check the whole raffle so far, including the order of winners.` |
| Valid session check | `This raffle is valid` |

True / False and Coin no longer show `No options. Get a result.`

The storage note is removed from every mode.

Do not mention Cloudflare, Workers, signatures, or hexadecimal in the main UI. The help page stays a plain how-to. It does not explain how to recalculate a check code.

## Help page

`How this works` is a separate page. It explains, in short sentences:

- how to get a result
- that a saved result comes with a check code
- that anyone with the code can check it for 90 days
- what an unsigned result means
- how a raffle works, including optional prizes, drawing until every name has been drawn, session check codes, and winner order
- that names and prizes in a saved raffle can be viewed by anyone with the check code

The generator page links to this help page near the top.

## Layout

Phone, below 768px: one column. Result first, then options and the draw button, then Check a result, then Recent results.

Desktop and iPad, 768px and wider:

- Header and mode tabs stay full width.
- The draw panel splits into two columns.
- Left: result, raffle winners, check code or session check code, and unsigned or unverified messages.
- Right: the current mode’s options and the primary button.
- Below the draw panel: Check a result, then Recent results.

The result area has a stronger outline. A signed result shows a check icon next to the result text. An unsigned result keeps `Unsigned — not stored, not verifiable` and does not show that icon. Signed and unsigned stay distinct in text, not by colour alone. Outline, icon, and text meet WCAG 2.2 AA in light and dark mode.

The page keeps the current green style and Anthony Hobday visual rules. It does not switch to a GOV.UK visual restyle.

## Raffle session

A raffle session starts when the live list first has names.

After each winner:

- show `The winner is` and the name
- if that draw has a prize, show the prize
- keep `Winners in this raffle`, with each winner and prize when one was set
- remove that name from the names left

When the last name is drawn, do not clear the result or the winners. Show `All names have been drawn.` Keep the session check code if the raffle is still verified. Then show:

- `Continue this raffle` — keep this raffle open so names can be added and drawn next
- `Start a new raffle` — clear names, prizes, winners, and the result, and start again

Adding a name after the last draw continues the same raffle. After `Continue this raffle`, the primary button returns to `Draw the next winner` once at least one name is left.

`Update names` replaces the names left with the paste box. That starts a new raffle, as replacing names does today.

Removing the last remaining name with **Remove**, without drawing it, still closes the raffle.

Leaving Raffle and coming back keeps an open raffle, including a finished raffle that has not been continued or started again.

## Prizes

Prizes are optional. The prize list is one prize per line, in draw order.

- Trim each line. Drop empty lines.
- Each prize is 200 characters or fewer.
- There can be up to 200 prizes.
- An empty prize list means the raffle has no prizes.
- The first winner gets the first prize, the second winner gets the second prize, and so on.
- Extra winners have no prize.
- A prize is assigned when that winner is drawn. Assigned prizes stay as they were.
- After a draw, remaining prizes can still be edited.
- The prize for a later winner is the next remaining prize at the moment of that draw.

Prize text is stored with a signed raffle draw and with the session snapshot for 90 days.

## Draw and session receipts

Non-raffle draws stay on receipt version 1.

A signed raffle draw uses receipt version 2. The stored body includes:

- `v`: 2
- `kind`: `draw`
- `keyId`, `mode`, `issuedAt`, `expiresAt`
- `inputs.tickets`: names left at that draw
- `inputs.prizes`: prize list at that draw
- `result.item`, `result.index`
- `result.prize`: the prize for that winner, or omitted when there is none
- `order`: the ordered winners so far, including this draw

Each previous `order` entry includes:

- `draw`: 1-based draw number
- `name`
- `checkCode`: that earlier draw’s check code
- `prize`, when one was set

The current draw’s `order` entry includes `draw`, `name`, and `prize` when one was set. It does not include this draw’s own check code, because that code is the hash of this body. The page shows this draw’s check code from the stored receipt hash.

After each signed raffle draw that belongs to a verified session, the Worker also stores a signed session receipt:

- `v`: 2
- `kind`: `session`
- `keyId`, `issuedAt`, `expiresAt`
- `order`: every winner so far, each with `draw`, `name`, `checkCode`, and `prize` when one was set

The session check code is the SHA-256 of that session body’s canonical JSON. Canonical JSON stays sorted keys, array order preserved, UTF-8, no extra spaces. The session receipt is signed with the same Ed25519 key.

The first signed raffle draw starts the session and needs no previous session check code. Each later signed raffle draw sends `previousSessionCheckCode`. The Worker loads that snapshot, checks it belongs to this raffle’s next draw, appends the new draw, and stores a new session receipt.

Each earlier session check code still works. It checks the raffle as it stood after that draw.

`GET /api/receipts/:hash` returns either a draw or a session. Check a result accepts both kinds of code.

A valid raffle draw check shows `This result is valid`, the winner, the prize when one was set, the ordered winners up to that draw, and the date.

A valid session check shows `This raffle is valid`, the ordered winners, each draw’s check code, each prize when one was set, and the date of the latest draw in that snapshot.

Technical details stay collapsed.

## Unsigned raffle draws

If a raffle draw is unsigned:

- show the unsigned label
- show `This raffle is not verified.`
- do not store a new session receipt
- do not show a new session check code
- keep earlier session check codes from before the unsigned draw

Later draws in that same raffle do not create session check codes. A later signed draw still gets its own draw check code. `Start a new raffle` starts a fresh raffle that can be verified again.

## API additions

`POST /api/draw` for raffle:

```json
{
  "mode": "raffle",
  "inputs": { "tickets": ["ann", "bob"], "prizes": ["mug"] },
  "previousSessionCheckCode": "optional 64 hex chars"
}
```

`prizes` may be omitted or empty. `previousSessionCheckCode` is omitted on the first signed draw of a verified raffle.

Success for a verified signed raffle draw also returns `sessionCheckCode`.

Other modes keep the current request and response.

If `previousSessionCheckCode` is missing when a later verified draw needs it, unknown, expired, not a session, or not the latest snapshot for the next draw, return `400` and do not store a draw.

Request body limit stays 32 KB. Raffle names and prizes still cannot exceed 200 entries or 200 characters.

## Storage and cost

Draw receipts and session receipts use the existing D1 `receipts` table. Lookup stays by hash. Expiry stays 90 days. Cleanup stays opportunistic.

Each verified signed raffle draw writes two rows. Other signed draws still write one row. Stay on Workers Free, D1 Free, and Pages. Do not add KV, R2, Durable Objects, Cron Triggers, or a paid plan.

## Errors

| Case | Public result |
|---|---|
| Invalid names or prizes | Plain error. No draw. |
| Previous session check missing or not valid for this raffle | `This raffle could not be continued. Start a new raffle and try again.` |
| Worker cannot complete a signed draw | Unsigned result. In raffle, also `This raffle is not verified.` |
| Check code not found or expired | `This check code was not found, or it has expired.` |
| Check code does not match | `This result does not match the check code.` |
| Signature fails | `This result could not be confirmed.` |
| Code is not 64 hex characters | `Enter the full check code.` |
| Check cannot run | `This result cannot be checked at the moment. Try again later.` |

A session check fails if any listed draw is missing, expired, or does not match that session’s order.

## Testing

TDD. Watch each new test fail before production code.

- Drawing the last name keeps the winners and shows `All names have been drawn.`
- `Continue this raffle` keeps the same session. `Start a new raffle` clears it.
- Adding a name after the last draw continues the same raffle.
- Prizes assign in draw order. Remaining prizes can change after a draw. Assigned prizes stay.
- Each signed raffle draw stores the order so far.
- Each verified signed raffle draw stores a new session snapshot. Earlier session codes still check.
- An unsigned raffle draw stores no new session code. Later draws in that raffle store no session code.
- Check a result accepts a draw code and a session code.
- Help page copy, new button names, removed storage notes, removed True / False and Coin empty-options line, result outline, and signed check icon.
- Two-column layout at 768px and wider. One column below 768px.

Done means a fresh `bun test`, a web production build, and a browser check of raffle, help, check, desktop, iPad, and phone, with output recorded.

## Out of scope

- Recalculating a check code on the help page
- CLI changes
- Changing the 90-day retention, free-tier products, or unsigned fallback label
- A full GOV.UK visual restyle
