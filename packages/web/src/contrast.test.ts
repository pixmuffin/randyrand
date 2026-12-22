import { expect, test } from "bun:test";
import { contrastRatio, DARK, FESTIVE, LIGHT } from "./contrast";

test("light body text meets 4.5:1", () => {
  expect(contrastRatio(LIGHT.ink, LIGHT.paper)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(LIGHT.ink, LIGHT.surface)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(LIGHT.muted, LIGHT.surface)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(LIGHT.error, LIGHT.surface)).toBeGreaterThanOrEqual(4.5);
});

test("dark body text meets 4.5:1", () => {
  expect(contrastRatio(DARK.ink, DARK.paper)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(DARK.ink, DARK.surface)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(DARK.muted, DARK.surface)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(DARK.error, DARK.surface)).toBeGreaterThanOrEqual(4.5);
});

test("CTA and focus meet contrast floors", () => {
  expect(contrastRatio("#0b1f1c", "#d6ff3f")).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(LIGHT.focus, LIGHT.surface)).toBeGreaterThanOrEqual(3);
  expect(contrastRatio(DARK.focus, DARK.surface)).toBeGreaterThanOrEqual(3);
});

test("form-field borders meet 3:1 against panel and field fill", () => {
  expect(contrastRatio(LIGHT.field, LIGHT.surface)).toBeGreaterThanOrEqual(3);
  expect(contrastRatio(LIGHT.field, LIGHT.paper)).toBeGreaterThanOrEqual(3);
  expect(contrastRatio(DARK.field, DARK.surface)).toBeGreaterThanOrEqual(3);
  expect(contrastRatio(DARK.field, DARK.paper)).toBeGreaterThanOrEqual(3);
});

test("fatal banner ink on flare meets 4.5:1", () => {
  expect(contrastRatio(LIGHT.ink, LIGHT.flare)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(LIGHT.ink, DARK.flare)).toBeGreaterThanOrEqual(4.5);
});

test("container borders meet 3:1 against surface and page", () => {
  expect(contrastRatio(LIGHT.border, LIGHT.surface)).toBeGreaterThanOrEqual(3);
  expect(contrastRatio(LIGHT.border, LIGHT.paper)).toBeGreaterThanOrEqual(3);
  expect(contrastRatio(DARK.border, DARK.surface)).toBeGreaterThanOrEqual(3);
  expect(contrastRatio(DARK.border, DARK.paper)).toBeGreaterThanOrEqual(3);
});

test("neutrals are near-black or near-white", () => {
  expect(LIGHT.ink).not.toBe("#000000");
  expect(LIGHT.paper).not.toBe("#ffffff");
  expect(LIGHT.chip).not.toBe("#ffffff");
  expect(DARK.ink).not.toBe("#ffffff");
  expect(DARK.paper).not.toBe("#000000");
});

test("festive body text meets 4.5:1", () => {
  expect(contrastRatio(FESTIVE.ink, FESTIVE.paper)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(FESTIVE.ink, FESTIVE.surface)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(FESTIVE.muted, FESTIVE.surface)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(FESTIVE.error, FESTIVE.surface)).toBeGreaterThanOrEqual(4.5);
});

test("festive field borders, container borders, focus, and action meet contrast floors", () => {
  expect(contrastRatio(FESTIVE.field, FESTIVE.surface)).toBeGreaterThanOrEqual(3);
  expect(contrastRatio(FESTIVE.field, FESTIVE.paper)).toBeGreaterThanOrEqual(3);
  expect(contrastRatio(FESTIVE.border, FESTIVE.surface)).toBeGreaterThanOrEqual(3);
  expect(contrastRatio(FESTIVE.border, FESTIVE.paper)).toBeGreaterThanOrEqual(3);
  expect(contrastRatio(FESTIVE.focus, FESTIVE.surface)).toBeGreaterThanOrEqual(3);
  expect(contrastRatio("#1a1210", "#e8c36a")).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio("#1a1210", FESTIVE.citrus)).toBeGreaterThanOrEqual(4.5);
});
