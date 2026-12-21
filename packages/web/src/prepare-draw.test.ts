import { expect, test } from "bun:test";
import { prepareDrawInputs } from "./prepare-draw";

test("prepareDrawInputs rejects an empty list", () => {
  expect(() => prepareDrawInputs("list", { items: [] })).toThrow(
    "list must not be empty",
  );
});

test("prepareDrawInputs keeps a valid list", () => {
  expect(prepareDrawInputs("list", { items: ["  a ", "b"] })).toEqual({
    items: ["a", "b"],
  });
});
