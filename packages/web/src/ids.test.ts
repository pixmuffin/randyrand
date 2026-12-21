import { expect, test } from "bun:test";
import { newHistoryId } from "./ids";

test("newHistoryId matches timestamp-hex pattern", () => {
  expect(newHistoryId()).toMatch(/^\d+-[0-9a-f]{16}$/);
});