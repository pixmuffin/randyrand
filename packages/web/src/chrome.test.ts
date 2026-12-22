import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { COPY } from "./copy";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const help = readFileSync(new URL("../help.html", import.meta.url), "utf8");
const css = readFileSync(new URL("./styles.css", import.meta.url), "utf8");
const main = readFileSync(new URL("./main.ts", import.meta.url), "utf8");

test("index.html uses the public chrome copy", () => {
  expect(html).toContain(COPY.skip);
  expect(html).toContain(COPY.eyebrow);
  expect(html).toContain(COPY.tagline);
  expect(html).toContain(COPY.trustSummary);
  expect(html).toContain(COPY.emptyResult);
  expect(html).toContain(COPY.getResult);
  expect(html).toContain(COPY.checkHeading);
  expect(html).toContain(COPY.checkCodeLabel);
  expect(html).toContain(COPY.recentHeading);
  expect(html).not.toContain("Cloudflare");
  expect(html).not.toContain("Receipt hash");
  expect(html).not.toContain("Verify receipt");
});

test("index.html links to the help page and uses the two-column draw layout", () => {
  expect(html).toContain(COPY.helpLink);
  expect(html).toContain('href="/help.html"');
  expect(html).toContain('class="draw-layout"');
  expect(html).toContain('id="session-code-group"');
  expect(html).toContain('id="result-check"');
});

test("result panel markup groups the check code", () => {
  expect(html).toContain('id="check-code-group"');
  expect(html).toContain("Copy check code");
  expect(html).toContain("Check this result");
  expect(html).toContain(COPY.checkCodeHelper);
  expect(html).toContain('id="copy-toast"');
  expect(html).toContain('id="raffle-winners"');
});

test("check code and session check code are separate, with help tooltips", () => {
  expect(html).toContain('id="check-code-help"');
  expect(html).toContain('id="session-code-help"');
  expect(html).toContain(COPY.checkCodeHelp);
  expect(html).toContain(COPY.sessionCheckHelp);
  expect(html).toContain(COPY.copySessionCheckCode);
  expect(html).toContain(COPY.checkThisRaffle);
  expect(html).toContain('aria-describedby="check-code-help"');
  expect(html).toContain('aria-describedby="session-code-help"');
  expect(html).toMatch(/id="check-code-group"[\s\S]*id="session-code-group"/);
});

test("leaving raffle restores the other mode and hides raffle chrome", () => {
  expect(main).toContain("createModeViewStore");
  expect(main).toContain("restoreModeView");
  expect(main).toMatch(/function setMode[\s\S]*renderRaffleChrome\(\)/);
});

test("check a result keeps technical details collapsed", () => {
  expect(html).toContain("<details");
  expect(html).toContain("Technical details");
  expect(html).toContain('id="verify-technical"');
});

test("help page explains how to use the generator without hash steps", () => {
  expect(help).toContain(COPY.helpLink);
  expect(help).toContain("Get a result");
  expect(help).toContain("check code");
  expect(help).toContain("90 days");
  expect(help).toContain("unsigned");
  expect(help).toContain("session check code");
  expect(help).toContain("prize");
  expect(help).not.toContain("SHA-256");
  expect(help).not.toContain("canonical");
});

test("two-column layout starts at 768px and the result area has a stronger outline", () => {
  expect(css).toContain("@media (min-width: 768px)");
  expect(css).toContain(".draw-layout");
  expect(css).toMatch(/\.stage\s*\{[^}]*border:\s*2px solid/);
});

test("draw controls, hints, and code actions keep a gap", () => {
  expect(css).toMatch(/#raffle-hint\s*\{[^}]*margin-bottom:\s*16px/);
  expect(css).toMatch(/\.draw-status\s*\{[^}]*margin-bottom:\s*16px/);
  expect(css).toMatch(/\.receipt-actions\s*\{[^}]*margin-top:\s*16px/);
  expect(css).toMatch(/\.receipt\s*\{[^}]*margin-bottom:\s*8px/);
  expect(css).toMatch(/\.help-page h2\s*\{[^}]*margin-top:\s*24px/);
});

test("runtime chrome drops storage notes and empty option copy", () => {
  expect(main).not.toContain("COPY.privacyNote");
  expect(main).not.toContain("COPY.noOptions");
  expect(html).not.toContain(COPY.privacyNote);
  expect(html).not.toContain(COPY.noOptions);
});

test("only the result is a polite live region", () => {
  expect(html).toContain('id="result" class="result" aria-live="polite"');
  expect(html).not.toContain('id="panel" aria-live="polite"');
  expect(html).toMatch(/<section class="panel" id="panel">/);
});