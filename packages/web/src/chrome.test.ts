import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { COPY } from "./copy";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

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

test("result panel markup groups the check code", () => {
  expect(html).toContain('id="check-code-group"');
  expect(html).toContain("Copy check code");
  expect(html).toContain("Check this result");
  expect(html).toContain(COPY.checkCodeHelper);
  expect(html).toContain('id="copy-toast"');
  expect(html).toContain('id="raffle-winners"');
});

test("check a result keeps technical details collapsed", () => {
  expect(html).toContain("<details");
  expect(html).toContain("Technical details");
  expect(html).toContain('id="verify-technical"');
});

test("only the result is a polite live region", () => {
  expect(html).toContain('id="result" class="result" aria-live="polite"');
  expect(html).not.toContain('id="panel" aria-live="polite"');
  expect(html).toMatch(/<section class="panel" id="panel">/);
});