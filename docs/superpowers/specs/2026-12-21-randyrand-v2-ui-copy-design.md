# randyrand v2 — Result, history, and copy design

**Date:** 2026-12-21  
**Status:** Approved  
**Product:** Public web UI copy and layout for randyrand v2

## Goal

Make the web app easier for a general audience to use, while keeping signed draws, raffle sessions, and 90-day checks.

- Public copy follows GOV.UK plain English. Google developer style is secondary. GOV.UK wins on conflict.
- Page UI follows Anthony Hobday’s visual design advice: [saferules](https://anthonyhobday.com/sideprojects/saferules/) and the [visual design quick start](https://anthonyhobday.com/sideprojects/quickstart/visualdesign).
- Sentence case. Short sentences. No jargon in the main UI.
- Technical detail stays collapsed until needed.
- CLI stays v1 and developer-facing.
- Unsigned fallback copy stays exactly: `Unsigned — not stored, not verifiable`
- Colour and layout still meet WCAG 2.2 AA.

## Wording rules

- Call the public lookup value a **check code**, not a hash or receipt.
- Headings and labels are sentence case, with no trailing full stop.
- Other copy uses full sentences and a full stop.
- Buttons describe the action: “Get a result”, “Copy check code”, “Check this result”.
- Do not mention Cloudflare, Workers, signatures, or hexadecimal in the main UI.

## Page chrome

- Skip link: `Skip to the draw`
- Eyebrow: `Results you can check`
- Tagline and meta description: `Get a random result. You can check it for 90 days.`
- Empty result: `Choose a mode, then get a result`
- Primary button: `Get a result`, or `Draw winner` in raffle mode
- Busy status: `Getting a result…`

### Trust explainer

Under the tagline, a closed disclosure labelled `Why you can trust these results`:

- Each result is picked at random.
- A saved result comes with a check code.
- Anyone with that code can check the result for 90 days.
- If a result cannot be saved, it is marked unsigned. You cannot check that result later.
- Recent results stay on this device.

A toast is used only for copy confirmation: `Check code copied`.

## Mode controls

| Current | Public copy |
|---|---|
| Min / Max | Lowest number / Highest number |
| Items (one per line) | List items, one per line |
| No options — just hit Generate. | No options. Get a result. |
| Dice count / Sides / Presets | Number of dice / Sides on each die / Common dice |
| Paste tickets (one per line) | Paste names, one per line |
| Replace list | Replace names |
| Add ticket | Add a name |
| Remaining tickets | Names left |
| Add at least one ticket. | Add at least one name. |
| TRUE / FALSE | True / False |

Privacy note on List and Raffle:

`Names and list items are stored for 90 days. Anyone with the check code can view them.`

## Result panel

- Non-raffle results keep the current result text.
- Raffle results show `The winner is` and the winning name.
- Under the latest raffle winner, list every winner from the current raffle session.
- After a signed draw, group the check code, `Copy check code`, and `Check this result`.
- Helper text: `Use this code to check the result. Anyone with the code can view it for 90 days.`
- Selecting copy writes the full code and shows `Check code copied`.
- A truncated check code is the first 8 characters, an ellipsis, and the last 4 characters. Example: `a1b2c3d4…9f0e`.
- History stores the same result text as today. Raffle history stores the winning name. The result panel adds `The winner is` above that name.
- True / false results display as `True` or `False`.
- Under the latest raffle winner, the session list heading is `Winners in this raffle`.
- History mode labels are `Number`, `List`, `True / False`, `Coin`, `Dice`, and `Raffle`.
- The check query parameter stays `?verify=<code>`.

## Raffle session

- A session starts when the live list first has names. The session id is generated on this device.
- The session stays open while drawing from that same list, including if the user leaves Raffle and comes back.
- The session closes when the list is replaced or becomes empty. The next names start a new session.
- Replacing the list with a new non-empty list closes the old session and starts a new one.
- History stores a `raffleSessionId` on each raffle draw in that session.

## Recent results

- Heading: `Recent results`
- Note: `These results stay on this device. The last 20 are kept.`
- Button: `Clear recent results`
- Empty: `No results yet.`
- Each signed row shows mode, result, time, and a truncated check code under the time.
- Selecting the truncated code copies the full code and shows `Check code copied`.
- Unsigned rows have no check code.
- Raffle draws that share a `raffleSessionId` appear as one group, with each winner and check code listed in that group.
- Place that group at the newest draw from the session. Draws from other modes that happened in between stay in time order as their own rows.
- Older history rows with no `raffleSessionId` stay as single rows.
- History still keeps the last 20 draws. Grouping is display-only.

## Check a result

- Heading: `Check a result`
- Field label: `Check code`
- Placeholder: `Paste the check code`
- Button: `Check this result`
- Success, first view: `This result is valid`, the result, and the date.
- `Technical details` stays closed until opened. It contains mode, names or list items, full check code, issued time, expiry, and the raw check outcome.
- Failed checks use plain messages first. The same collapsed section may show the technical reason.

| Case | Public message |
|---|---|
| Not found or expired | This check code was not found, or it has expired. |
| Hash mismatch | This result does not match the check code. |
| Bad signature | This result could not be confirmed. |
| Bad code | Enter the full check code. |
| Unavailable | This result cannot be checked at the moment. Try again later. |

`?verify=<code>` still opens this section and runs the check.

## Errors shown in the web app

Map validation and session errors to plain English:

- `Each name must be 200 characters or fewer.`
- `You can add up to 200 names.`
- `Add at least one name.`
- `Paste at least one name to replace the list.`
- `The names changed while the winner was being drawn, so the winner was not removed.`
- `Each list item must be 200 characters or fewer.`
- `You can add up to 200 list items.`
- `Add at least one list item.`
- `The lowest number must be less than or equal to the highest number.`
- `Enter whole numbers for the lowest and highest numbers.`
- `Enter a whole number of dice from 1 to 100.`
- `Enter 2 or more sides on each die.`
- `This browser cannot create a secure random result.`
- `Could not get a result. Check the form and try again.`

Worker JSON can stay technical. The web app shows the plain messages above.

## Visual design

The page should feel clear, trustworthy, calm, and approachable. Keep the existing green palette. Do not restyle it as GOV.UK.

Apply Hobday’s safe rules and quick-start guidelines:

- Use near-black and near-white, not pure black or pure white. Keep neutrals slightly green.
- Body text is at least 16px, with about 150% line height. Large headings use a tighter line height and letter spacing.
- Prefer left-aligned body text. The brand name may stay centred as a short title.
- Use at most two typefaces. Keep the current pairing.
- Spacing, padding, and control sizes come from an 8px scale: 8, 16, 24, 32, and 48. Default gap follows body line height where practical.
- Page side margins are 16px on small screens. Body text width is about 40rem.
- Outer panel radius is 24px. Inner radius is outer radius minus the gap.
- Align related elements. Group related controls closer together than unrelated blocks.
- Use as few hierarchy levels as possible: result first, then check code and actions, then supporting text.
- Important actions have high contrast. Structural borders stay quieter, but field borders still meet 3:1.
- Container borders contrast with both the container and the page background.
- Closer surfaces are lighter than the page behind them.
- Do not use drop shadows in dark mode. Use one depth method across the page: border and surface colour, not mixed shadow styles.
- Avoid a complex background behind complex foregrounds. Simplify the page wash so text and cards stay easy to read.
- Outer container padding is equal to or greater than inner padding.
- Nested corner radii equal the outer radius minus the gap.
- Do not place two hard divides next to each other.
- Primary actions are full width on small screens. Button horizontal padding is about twice the vertical padding.
- Small screens use one column and narrow side margins.
- Line length stays around 60 to 80 characters for body text.

## Out of scope

- CLI copy
- README developer instructions, except where the public UI terms would otherwise confuse a later edit
- Changing receipt cryptography, storage, or free-tier constraints
- A full GOV.UK Design System visual restyle

## Testing

- History grouping: raffle draws with the same session id render as one group; a replaced or emptied list starts a new group; draws from other modes stay in time order.
- Truncated check codes use the first 8 and last 4 characters.
- History check code: signed rows include a truncated code; unsigned rows do not.
- Raffle result text includes `The winner is`.
- Session winners list grows with each draw in the open session and clears when the session closes.
- Verify success shows the plain result first; technical fields are in the collapsed section.
- Public copy strings used by the UI are covered by unit tests where they are produced by helpers.
- Browser check: raffle session grouping, copy check code, collapsed technical details, trust explainer, 320px layout, light and dark mode.
- Contrast tests still cover body text, field borders, focus, and the primary action.
