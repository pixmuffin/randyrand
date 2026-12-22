# Check Page, Help, Tooltips, and Festive Theme Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move checking to its own page, rewrite help and visible copy in GOV.UK plain English, add jargon-free tooltips, and add a cycling Festive theme.

**Architecture:** Keep Pages, Worker, and D1 unchanged. Add `check.html` plus `check.ts`. Shared verify lookup and view helpers stay reusable. Theme helpers cycle Light → Dark → Festive. Help, generator, and Check share header chrome and CSS tokens.

**Tech Stack:** Bun, TypeScript, Vite, Cloudflare Pages.

## Global Constraints

- Public copy uses the spec strings exactly. Call the lookup value a check code, never a hash or receipt in the main UI.
- Unsigned fallback stays `Unsigned — not stored, not verifiable`.
- WCAG 2.2 AA for Light, Dark, and Festive.
- Stay on Workers Free, D1 Free, and Pages.
- TDD: failing test first. Do not commit unless asked.
- Do not deploy unless asked.

## File map

| File | Role |
|---|---|
| `packages/web/src/theme.ts` | Store and cycle `light`, `dark`, `festive` |
| `packages/web/src/contrast.ts` | Add `FESTIVE` tokens |
| `packages/web/src/copy.ts` | New public strings |
| `packages/web/src/verify-view.ts` | Separate result, date, order, and check code |
| `packages/web/src/hints.ts` | Shared `?` tooltip wiring |
| `packages/web/check.html` | Check page |
| `packages/web/src/check.ts` | Check page behaviour |
| `packages/web/index.html` | Remove check panel, add Check link, new tooltips |
| `packages/web/help.html` | Rewritten help and shared header |
| `packages/web/src/styles.css` | Festive tokens, Check result layout |
| `packages/web/vite.config.ts` | Add `check.html` input |
| `packages/web/src/main.ts` | Theme cycle, redirect `?verify=`, open Check page |

---

### Task 1: Theme cycle and Festive tokens

**Files:**
- Modify: `packages/web/src/theme.ts`, `packages/web/src/theme.test.ts`, `packages/web/src/contrast.ts`, `packages/web/src/contrast.test.ts`, `packages/web/src/styles.css`, `packages/web/index.html`, `packages/web/help.html`

**Interfaces:**
- `Theme = "light" | "dark" | "festive"`
- `getStoredTheme` returns `festive`
- `nextTheme(current)` returns the next theme in Light → Dark → Festive → Light
- `toggleTheme` uses `nextTheme` and saves it
- `FESTIVE` tokens match the spec hex values

- [ ] **Step 1: Write the failing tests**

Add to `theme.test.ts`:

```ts
import { nextTheme } from "./theme";

test("stored festive theme is kept", () => {
  const storage = memoryStorage({ "randyrand.theme": "festive" });
  expect(getStoredTheme(storage)).toBe("festive");
  expect(resolveTheme(storage, "light")).toBe("festive");
});

test("unknown stored theme is ignored", () => {
  expect(getStoredTheme(memoryStorage({ "randyrand.theme": "neon" }))).toBeNull();
});

test("theme cycle is light, dark, festive, light", () => {
  expect(nextTheme("light")).toBe("dark");
  expect(nextTheme("dark")).toBe("festive");
  expect(nextTheme("festive")).toBe("light");
});
```

Add to `contrast.test.ts`:

```ts
import { FESTIVE } from "./contrast";

test("festive body text meets 4.5:1", () => {
  expect(contrastRatio(FESTIVE.ink, FESTIVE.paper)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(FESTIVE.ink, FESTIVE.surface)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(FESTIVE.muted, FESTIVE.surface)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(FESTIVE.error, FESTIVE.surface)).toBeGreaterThanOrEqual(4.5);
});
```

Also assert Festive field borders, container borders, focus, and `#1a1210` on `#e8c36a` at 4.5:1.

- [ ] **Step 2: Run tests and confirm they fail**

Run: `bun test packages/web/src/theme.test.ts packages/web/src/contrast.test.ts`  
Expected: FAIL because `nextTheme` and `FESTIVE` are missing.

- [ ] **Step 3: Implement theme cycle and tokens**

In `theme.ts`, accept `festive`, add:

```ts
export function nextTheme(current: Theme): Theme {
  if (current === "light") return "dark";
  if (current === "dark") return "festive";
  return "light";
}
```

`toggleTheme` saves and returns `nextTheme(current)`.

Add `FESTIVE` in `contrast.ts` with the spec values. Add `html[data-theme="festive"]` in `styles.css` with those tokens, `color-scheme: dark`, gold CTA, and no drop shadows.

Update the inline theme scripts in `index.html` and `help.html` so `stored === "festive"` is kept.

- [ ] **Step 4: Run tests and confirm they pass**

Run: `bun test packages/web/src/theme.test.ts packages/web/src/contrast.test.ts`  
Expected: PASS

---

### Task 2: Copy strings

**Files:**
- Modify: `packages/web/src/copy.ts`, `packages/web/src/copy.test.ts`

**Interfaces:**
- New `COPY` keys used by later HTML and tests:
  - `checkLink`: `Check a result`
  - `checkSkip`: `Skip to the check`
  - `checkIntro`: `Paste a check code to see if a saved result is valid.`
  - `checkPageHelp`: `Paste the full check code. A check code can check one result, or a whole raffle if it is a session check code.`
  - `unsignedHelp`: `What an unsigned result is`
  - `unsignedTooltip`: `This result was not saved. You cannot check it later.`
  - `prizesHelp`: `What prizes do`
  - `prizesTooltip`: `Prizes are optional. The first winner gets the first prize.`
  - `namesLeftHelp`: `What names left means`
  - `namesLeftTooltip`: `These names can still be drawn in this raffle.`
  - `recentHelp`: `What recent results are`
  - `technicalHelp`: `What technical details are`
  - `technicalTooltip`: `These details are for checking how this result was saved. You can leave them closed.`
  - `themeToDark`: `Dark`
  - `themeToFestive`: `Festive`
  - `themeToLight`: `Light`
  - `themeAriaFestive`: `Switch to festive colours`
  - `themeAriaLight`: `Switch to light mode`
  - `themeAriaDark`: `Switch to dark mode`

- [ ] **Step 1: Write the failing copy test**

```ts
test("check, tooltip, and theme copy match the spec", () => {
  expect(COPY.checkLink).toBe("Check a result");
  expect(COPY.checkSkip).toBe("Skip to the check");
  expect(COPY.checkIntro).toBe(
    "Paste a check code to see if a saved result is valid.",
  );
  expect(COPY.checkPageHelp).toBe(
    "Paste the full check code. A check code can check one result, or a whole raffle if it is a session check code.",
  );
  expect(COPY.unsignedTooltip).toBe(
    "This result was not saved. You cannot check it later.",
  );
  expect(COPY.prizesTooltip).toBe(
    "Prizes are optional. The first winner gets the first prize.",
  );
  expect(COPY.namesLeftTooltip).toBe(
    "These names can still be drawn in this raffle.",
  );
  expect(COPY.technicalTooltip).toBe(
    "These details are for checking how this result was saved. You can leave them closed.",
  );
});
```

- [ ] **Step 2: Run the test and confirm it fails**

Run: `bun test packages/web/src/copy.test.ts`  
Expected: FAIL because the new keys are undefined.

- [ ] **Step 3: Add the COPY strings**

Add every key listed above to `COPY`. Keep existing approved strings unless they contain hash, receipt, signature, or hexadecimal.

- [ ] **Step 4: Run the test and confirm it passes**

Run: `bun test packages/web/src/copy.test.ts`  
Expected: PASS

---

### Task 3: Check view model

**Files:**
- Modify: `packages/web/src/verify-view.ts`, `packages/web/src/verify-view.test.ts`

**Interfaces:**
- Success view adds `checkCode: string`
- Success view keeps `headline`, `result`, `date`, optional `order`, `technical`
- Fail view stays `{ message, technical }`

- [ ] **Step 1: Write the failing test**

```ts
test("success view keeps the check code separate from the result", () => {
  const view = formatVerifySuccessView(body, "a".repeat(64));
  expect(view.result).toBe("ann");
  expect(view.checkCode).toBe("a".repeat(64));
  expect(view.result).not.toContain("a".repeat(64));
});
```

- [ ] **Step 2: Run the test and confirm it fails**

Run: `bun test packages/web/src/verify-view.test.ts`  
Expected: FAIL because `checkCode` is missing.

- [ ] **Step 3: Add `checkCode` to every success return**

Set `checkCode` to the lookup code argument in the session, raffle-draw, and v1 success branches.

- [ ] **Step 4: Run the test and confirm it passes**

Run: `bun test packages/web/src/verify-view.test.ts`  
Expected: PASS

---

### Task 4: Check page

**Files:**
- Create: `packages/web/check.html`, `packages/web/src/check.ts`
- Modify: `packages/web/vite.config.ts`, `packages/web/src/chrome.test.ts`
- Test: `packages/web/src/chrome.test.ts`

**Interfaces:**
- Check page ids: `verify-hash`, `verify-run`, `verify-out`, `verify-technical-wrap`, `verify-technical`
- Result markup uses `#verify-status`, `#verify-icon`, `#verify-headline`, `#verify-result`, `#verify-date`, `#verify-order`, `#verify-code`
- `check.ts` reads `?verify=`, fills the field, and runs the check

- [ ] **Step 1: Write the failing chrome tests**

```ts
const check = readFileSync(new URL("../check.html", import.meta.url), "utf8");

test("check page uses status-first result markup", () => {
  expect(check).toContain(COPY.checkSkip);
  expect(check).toContain(COPY.checkIntro);
  expect(check).toContain(COPY.checkThisResult);
  expect(check).toContain('id="verify-icon"');
  expect(check).toContain('id="verify-result"');
  expect(check).toContain('id="verify-code"');
  expect(check).toContain(COPY.checkPageHelp);
  expect(check).toContain('href="/help.html"');
  expect(check).toContain('href="/check.html"');
});
```

- [ ] **Step 2: Run the test and confirm it fails**

Run: `bun test packages/web/src/chrome.test.ts`  
Expected: FAIL because `check.html` does not exist.

- [ ] **Step 3: Create the Check page**

`check.html` includes the shared header, skip link `Skip to the check`, intro, labelled field, `?` tooltip, `Check this result`, and empty result region:

```html
<div id="verify-out" class="verify-out" role="status">
  <p class="verify-status">
    <span id="verify-icon" class="verify-icon hidden" aria-hidden="true"></span>
    <span id="verify-headline"></span>
  </p>
  <p id="verify-result" class="result hidden"></p>
  <p id="verify-date" class="verify-date hidden"></p>
  <ol id="verify-order" class="verify-order hidden"></ol>
  <div id="verify-code-wrap" class="verify-code hidden">
    <p class="check-code-label">Check code</p>
    <p id="verify-code" class="receipt"></p>
  </div>
</div>
```

`check.ts` imports `verifyReceipt`, `formatVerifySuccessView`, and `formatVerifyFailView`. On success, show `✓`, the headline, result, date, order, and full check code. On failure, show `✕` and the public message. Keep technical details closed. If `?verify=` is present, fill the field and run the check on load.

Add `check: resolve(__dirname, "check.html")` to Vite inputs. Add Check page CSS: status row, large result, muted date, monospaced check code under a divider.

- [ ] **Step 4: Run the test and confirm it passes**

Run: `bun test packages/web/src/chrome.test.ts`  
Expected: PASS for the new Check page test. Older tests that still expect the home-page check panel may fail until Task 5.

---

### Task 5: Move checking off the generator

**Files:**
- Modify: `packages/web/index.html`, `packages/web/src/main.ts`, `packages/web/src/chrome.test.ts`

**Interfaces:**
- `checkPageUrl(code?: string)` returns `/check.html` or `/check.html?verify=<code>`
- Home `?verify=` does `location.replace(checkPageUrl(code))`
- `Check this result` and `Check this raffle` navigate to that URL

- [ ] **Step 1: Write the failing tests**

```ts
test("generator links to the Check page and no longer hosts the checker", () => {
  expect(html).toContain('href="/check.html"');
  expect(html).toContain(COPY.checkLink);
  expect(html).not.toContain('id="verify-panel"');
  expect(main).toContain("check.html?verify=");
});
```

Update `index.html uses the public chrome copy` so it no longer requires `COPY.checkHeading` on the generator.

- [ ] **Step 2: Run the tests and confirm they fail**

Run: `bun test packages/web/src/chrome.test.ts`  
Expected: FAIL while the home-page checker is still present.

- [ ] **Step 3: Remove the generator checker and wire redirects**

Add `<a class="help-link" href="/check.html">Check a result</a>` in the header. Delete the `#verify-panel` section. Point `verify-open` and `verify-session` at the Check page. At startup:

```ts
const verifyParam = new URLSearchParams(location.search).get("verify");
if (verifyParam) {
  location.replace(`/check.html?verify=${encodeURIComponent(verifyParam)}`);
}
```

Remove unused verify DOM lookups from `main.ts`. Update theme toggle labels to the three-way cycle, including `Switch to festive colours`.

- [ ] **Step 4: Run the tests and confirm they pass**

Run: `bun test packages/web/src/chrome.test.ts`  
Expected: PASS

---

### Task 6: Tooltip sweep

**Files:**
- Create: `packages/web/src/hints.ts`
- Modify: `packages/web/index.html`, `packages/web/src/main.ts`, `packages/web/src/check.ts`, `packages/web/src/chrome.test.ts`

**Interfaces:**
- `wireHintButtons(root?: ParentNode): void`
- Generator tooltips exist for unsigned, prizes, names left, recent results
- Check page tooltip exists for technical details

- [ ] **Step 1: Write the failing test**

```ts
test("site sweep adds plain-English tooltips only where labels are easy to miss", () => {
  expect(html).toContain(COPY.unsignedHelp);
  expect(html).toContain(COPY.unsignedTooltip);
  expect(html).toContain(COPY.prizesHelp);
  expect(html).toContain(COPY.namesLeftHelp);
  expect(html).toContain(COPY.recentHelp);
  expect(html).not.toContain('aria-label="What Number mode is"');
  expect(check).toContain(COPY.technicalHelp);
  expect(check).toContain(COPY.technicalTooltip);
});
```

- [ ] **Step 2: Run the test and confirm it fails**

Run: `bun test packages/web/src/chrome.test.ts`  
Expected: FAIL because the new tooltip markup is missing.

- [ ] **Step 3: Add the tooltip markup and shared wiring**

Move the current hint-button listeners from `main.ts` into `hints.ts`. Call `wireHintButtons()` from `main.ts` and `check.ts`.

Put `?` buttons next to unsigned, prizes, names left, recent results, and technical details. Prizes and names-left tooltips live in the raffle controls HTML in `main.ts`. Use the spec sentences exactly. Do not add mode or theme tooltips.

- [ ] **Step 4: Run the test and confirm it passes**

Run: `bun test packages/web/src/chrome.test.ts`  
Expected: PASS

---

### Task 7: Help page rewrite and shared header

**Files:**
- Modify: `packages/web/help.html`, `packages/web/src/chrome.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
test("help page covers modes, the Check page, and recent results", () => {
  expect(help).toContain("Check a result");
  expect(help).toContain('href="/check.html"');
  expect(help).toContain("Number");
  expect(help).toContain("List");
  expect(help).toContain("True / False");
  expect(help).toContain("Coin");
  expect(help).toContain("Dice");
  expect(help).toContain("Raffle");
  expect(help).toContain("Recent results stay on this device.");
  expect(help).toContain('id="theme-toggle"');
  expect(help).not.toContain("SHA-256");
  expect(help).not.toContain("hash");
});
```

- [ ] **Step 2: Run the test and confirm it fails**

Run: `bun test packages/web/src/chrome.test.ts`  
Expected: FAIL because the help page still uses the short how-to and has no shared header.

- [ ] **Step 3: Rewrite help.html**

Add the shared header: brand link to `/`, `How this works`, `Check a result`, theme button. Keep `Back to randyrand`. Replace the body with short sections for Get a result, each mode, Check a saved result, Unsigned results, Raffle, and Recent results. Tell people to open Check a result, paste the check code, then select Check this result. Add a small help script that cycles the theme with the same helpers, or a tiny inline cycle that writes `randyrand.theme`. Prefer importing `/src/theme-page.ts` if that keeps help and check consistent.

- [ ] **Step 4: Run the test and confirm it passes**

Run: `bun test packages/web/src/chrome.test.ts`  
Expected: PASS

---

### Task 8: Full verification

**Files:**
- Modify only if a verification failure needs a fix

- [ ] **Step 1: Run the full suite and production build**

Run: `bun test && bun run build:web`  
Expected: all tests pass, `dist/check.html` exists, build exit 0.

- [ ] **Step 2: Browser-check local Pages**

Use the running local site if present, otherwise `bun run build:web` and `bunx wrangler pages dev --port 8788`.

Check:

- Draw a number, open Check this result, see tick, result, date, and separate check code
- Paste a bad code and see a cross plus the public fail sentence
- `/?verify=<code>` lands on the Check page
- Theme button cycles Light, Dark, Festive
- Tooltips open for check code, unsigned, prizes, names left, recent results, and technical details
- Help page lists each mode and the Check page
- Desktop and ~390px layouts stay readable

- [ ] **Step 3: Stop unless asked to deploy**

Do not deploy unless the user asks.
