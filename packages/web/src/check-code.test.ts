import { expect, test } from "bun:test";
import { truncateCheckCode } from "./check-code";

test("truncateCheckCode shows the first 8 and last 4 characters", () => {
  expect(truncateCheckCode("a1b2c3d4ffffffffffffffffffffffffffffffffffff9f0e")).toBe(
    "a1b2c3d4…9f0e",
  );
});

test("truncateCheckCode returns short values unchanged", () => {
  expect(truncateCheckCode("abc")).toBe("abc");
});