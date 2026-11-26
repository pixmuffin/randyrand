import { expect, test } from "bun:test";
import { parseArgs } from "./parse";

test("no args means interactive", () => {
  expect(parseArgs([])).toEqual({ kind: "interactive" });
});

test("parses number flags", () => {
  expect(parseArgs(["number", "--min", "1", "--max", "10"])).toEqual({
    kind: "number",
    min: 1,
    max: 10,
    json: false,
  });
});

test("parses coin with json", () => {
  expect(parseArgs(["coin", "--json"])).toEqual({
    kind: "coin",
    json: true,
  });
});

test("parses bool", () => {
  expect(parseArgs(["bool"])).toEqual({ kind: "bool", json: false });
});

test("parses dice short flags", () => {
  expect(parseArgs(["dice", "-n", "2", "-s", "6"])).toEqual({
    kind: "dice",
    count: 2,
    sides: 6,
    json: false,
  });
});

test("parses list items", () => {
  expect(
    parseArgs(["list", "--item", "alpha", "--item", "beta"]),
  ).toEqual({
    kind: "list",
    items: ["alpha", "beta"],
    json: false,
  });
});

test("rejects unknown mode", () => {
  expect(() => parseArgs(["nope"])).toThrow(/unknown mode/i);
});

test("rejects number without bounds", () => {
  expect(() => parseArgs(["number"])).toThrow(/min/i);
});
