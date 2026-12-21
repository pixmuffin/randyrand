import { expect, test } from "bun:test";
import { ValidationError } from "@randyrand/core";
import { parseDrawRequest } from "./validate";

test("parseDrawRequest trims list items and drops empties", () => {
  const parsed = parseDrawRequest({
    mode: "list",
    inputs: { items: ["  a ", "", "b"] },
  });
  expect(parsed).toEqual({ mode: "list", inputs: { items: ["a", "b"] } });
});

test("parseDrawRequest rejects 201 raffle tickets", () => {
  const tickets = Array.from({ length: 201 }, (_, i) => `t${i}`);
  expect(() =>
    parseDrawRequest({ mode: "raffle", inputs: { tickets } }),
  ).toThrow(ValidationError);
});

test("parseDrawRequest rejects ticket longer than 200 chars", () => {
  expect(() =>
    parseDrawRequest({
      mode: "raffle",
      inputs: { tickets: ["x".repeat(201)] },
    }),
  ).toThrow(ValidationError);
});

test("parseDrawRequest rejects unknown mode", () => {
  expect(() => parseDrawRequest({ mode: "roulette", inputs: {} })).toThrow(
    ValidationError,
  );
});

test("parseDrawRequest rejects an empty list with a distinct error", () => {
  expect(() =>
    parseDrawRequest({ mode: "list", inputs: { items: ["", "  "] } }),
  ).toThrow("list must not be empty");
});

test("parseDrawRequest rejects an empty raffle with a distinct error", () => {
  expect(() =>
    parseDrawRequest({ mode: "raffle", inputs: { tickets: [] } }),
  ).toThrow("raffle must not be empty");
});

test("parseDrawRequest rejects more than 200 list items", () => {
  const items = Array.from({ length: 201 }, (_, i) => `i${i}`);
  expect(() =>
    parseDrawRequest({ mode: "list", inputs: { items } }),
  ).toThrow("items cannot exceed 200 entries");
});