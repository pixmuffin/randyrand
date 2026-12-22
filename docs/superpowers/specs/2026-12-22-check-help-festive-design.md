# randyrand — Check page, help, tooltips, and Festive theme

**Date:** 2026-12-22  
**Status:** Approved  
**Product:** Public web UI for checking, help, copy, tooltips, and a third colour theme

This spec extends the approved v2 UI-copy spec and the raffle, help, and layout spec. Where this spec names a check, help, tooltip, copy, or theme rule, this spec wins.

## Goal

Make checking easier to find and read, explain the site in plain English, add help where a label is easy to misunderstand, and add a Festive colour theme.

- Checking moves to its own page.
- A valid or not-valid check uses a clear icon. The result looks different from the check code.
- Public copy follows GOV.UK plain English. Google developer style is secondary. GOV.UK wins on conflict.
- Tooltips avoid technical jargon.
- Light and Dark stay. Festive is a third theme in the cycle.
- Signed draws, 90-day checks, unsigned fallback, WCAG 2.2 AA, and Cloudflare Free stay as they are.
- CLI stays v1.

## Wording

Keep the current public terms: **check code**, **session check code**, sentence case, short sentences.

- Call the public lookup value a **check code**, not a hash or receipt.
- Headings and labels are sentence case, with no trailing full stop.
- Other copy uses full sentences and a full stop.
- Buttons describe the action.
- Do not mention Cloudflare, Workers, signatures, hexadecimal, hash, or receipt in the main UI, help page, or tooltips.
- Technical details may keep the extra check information already shown there. The summary stays `Technical details`.

Visible copy on the generator, help page, and Check page gets one pass against these rules. Existing approved strings stay unless they break a rule above.

## Pages and navigation

The site has three public pages:

| Page | Path | Job |
|---|---|---|
| Generator | `/` | Get a result |
| Help | `/help.html` | How this works |
| Check | `/check.html` | Check a result |

The generator, help page, and Check page share the same header chrome: brand, `How this works`, `Check a result`, and the theme button. The help page keeps `Back to randyrand`.

The generator skip link stays `Skip to the draw`. The help skip link stays `Skip to the help`. The Check page skip link is `Skip to the check`.

The generator page no longer includes the `Check a result` panel.

`Check this result` and `Check this raffle` open `/check.html?verify=<code>` with that code filled in. The Check page then runs the check.

A home-page visit to `/?verify=<code>` redirects to `/check.html?verify=<code>`.

Cloudflare Pages may serve `/help` and `/check` as pretty URLs. Links in the UI use `/help.html` and `/check.html`, matching the current help link.

## Check page

Heading: `Check a result`

Intro: `Paste a check code to see if a saved result is valid.`

Field label: `Check code`  
Placeholder: `Paste the check code`  
Button: `Check this result`

A `?` button next to the field is labelled `What a check code is`. Tooltip:

`Paste the full check code. A check code can check one result, or a whole raffle if it is a session check code.`

The Check page uses the same lookup as today. It accepts a draw check code and a session check code.

### Valid result layout

Use status-first layout A:

1. A tick icon and the headline sit together.
2. The result uses the large display type.
3. The date sits under the result in muted body text.
4. For a raffle draw or session, the ordered winners follow the result in body text.
5. The check code sits below a quiet divider. Label `Check code`. The code uses smaller monospaced text, not the result type.
6. `Technical details` stays closed until opened.

Headlines:

- Draw check: `This result is valid`
- Session check: `This raffle is valid`

The tick is decorative if the headline already says the result is valid. The headline remains visible text.

### Not-valid result layout

1. A cross icon and the public fail message sit together.
2. There is no result block.
3. `Technical details` may show the technical reason and stays closed until opened.

Fail messages stay:

| Case | Public message |
|---|---|
| Not found or expired | This check code was not found, or it has expired. |
| Hash mismatch | This result does not match the check code. |
| Bad signature | This result could not be confirmed. |
| Bad code | Enter the full check code. |
| Unavailable | This result cannot be checked at the moment. Try again later. |

Valid and not-valid stay distinct in text and icon, not by colour alone. Icons, text, and field borders meet WCAG 2.2 AA in Light, Dark, and Festive.

## Tooltips

Keep the existing `?` pattern: a 48px button, hover, focus, and click, `aria-expanded`, and `role="tooltip"`. Escape closes the tooltip.

Add or keep tooltips only in these places:

| Place | Button label | Tooltip |
|---|---|---|
| Check code on the generator | What a check code is | This is the check code for this result. Use this code to check the result. Anyone with the code can view it for 90 days. |
| Session check code | What a session check code is | This is the session check code for the whole raffle. Use this code to check the whole raffle so far, including the order of winners. |
| Unsigned result | What an unsigned result is | This result was not saved. You cannot check it later. |
| Prizes | What prizes do | Prizes are optional. The first winner gets the first prize. |
| Names left | What names left means | These names can still be drawn in this raffle. |
| Recent results | What recent results are | Recent results stay on this device. The last 20 are kept. |
| Technical details | What technical details are | These details are for checking how this result was saved. You can leave them closed. |
| Check page field | What a check code is | Paste the full check code. A check code can check one result, or a whole raffle if it is a session check code. |

Do not add tooltips to mode tabs, number limits, dice controls, or the theme button.

## Help page

Rewrite `How this works` in short GOV.UK sentences. It covers:

- how to get a result
- each mode: Number, List, True / False, Coin, Dice, and Raffle
- that a saved result comes with a check code
- that anyone with the code can check it for 90 days
- how to check a result on the Check page
- what an unsigned result means
- how a raffle works, including optional prizes, names left, drawing until every name has been drawn, session check codes, and winner order
- that names and prizes in a saved raffle can be viewed by anyone with the check code
- that recent results stay on this device

The help page does not explain how to recalculate a check code.

## Festive theme

The theme button cycles `Light` → `Dark` → `Festive`.

- If no theme is saved, follow the system light or dark setting.
- Choosing a theme saves `light`, `dark`, or `festive` on this device.
- The button text is the next theme name: on Light it says `Dark`, on Dark it says `Festive`, on Festive it says `Light`.
- The button accessible name matches that next theme, for example `Switch to festive colours`.

Festive uses the Holly night palette:

| Token | Value |
|---|---|
| ink | `#f7efe6` |
| paper | `#1a1210` |
| surface | `#2a1c18` |
| muted | `#e4d3c4` |
| citrus / main action | `#e8c36a` |
| action text | `#1a1210` |
| border and field border | `#c4a574` |
| error | `#ffb4a4` |
| flare | `#ff7d5e` |
| chip | `#3a2420` |
| focus | `#e8c36a` |

Festive keeps the current layout, type, spacing, and Hobday visual rules. It does not add seasonal illustrations or animation. Contrast tests cover Festive body text, muted text, errors, field borders, container borders, focus, and the main action.

The early theme script on each page accepts `festive`.

## Architecture

- Add `packages/web/check.html` as a Vite page, with `packages/web/src/check.ts` for the Check page.
- Move check rendering out of the generator page. Shared check lookup and view helpers stay reusable.
- The generator page redirects `/?verify=<code>` to `/check.html?verify=<code>`.
- Theme helpers accept three stored values and cycle in the order above.
- Copy stays in `copy.ts`. Help and Check page strings used by tests live there or in the HTML those tests already read.
- No Worker, D1, or CLI change is required for this UI work.

## Testing

TDD. Watch each new test fail before production code.

- Theme storage accepts `festive`. Cycle order is Light, Dark, Festive, Light.
- Unknown stored theme values are ignored.
- Generator HTML no longer contains the Check a result panel.
- Header links include `Check a result`.
- Check page markup includes the field, `Check this result`, status-first result structure, and the check-code tooltip.
- A home-page `?verify=` visit redirects to the Check page.
- Tooltip labels and tooltip sentences match this spec.
- Help page copy covers modes, Check page, raffle, unsigned results, and recent results, with no hash-recalculation steps.
- Valid check view still shows the plain result first. Check code is a separate field in the view model.
- Fail view still uses the public messages.
- Contrast tests include Festive tokens.

Done means a fresh `bun test`, a web production build, and a browser check of the generator, Check page, help, tooltips, theme cycle, desktop, and a narrow screen.

## Out of scope

- Recalculating a check code on the help page
- CLI copy or CLI themes
- Changing receipt cryptography, storage, 90-day retention, or free-tier products
- A full GOV.UK visual restyle
- Seasonal illustrations, snow effects, or sound
