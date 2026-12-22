import { expect, test } from "bun:test";
import { toPublicError } from "./public-errors";

test("toPublicError maps known technical messages", () => {
  expect(toPublicError("each ticket must be at most 200 characters")).toBe(
    "Each name must be 200 characters or fewer.",
  );
  expect(toPublicError("raffle cannot exceed 200 tickets")).toBe(
    "You can add up to 200 names.",
  );
  expect(toPublicError("raffle must not be empty")).toBe("Add at least one name.");
  expect(toPublicError("list must not be empty")).toBe(
    "Add at least one list item.",
  );
  expect(toPublicError("items must contain 1 to 200 entries")).toBe(
    "You can add up to 200 list items.",
  );
  expect(toPublicError("items cannot exceed 200 entries")).toBe(
    "You can add up to 200 list items.",
  );
  expect(toPublicError("tickets cannot exceed 200 entries")).toBe(
    "You can add up to 200 names.",
  );
  expect(toPublicError("each entry must be at most 200 characters")).toBe(
    "Each list item must be 200 characters or fewer.",
  );
  expect(toPublicError("min must be <= max")).toBe(
    "The lowest number must be less than or equal to the highest number.",
  );
  expect(toPublicError("min and max must be numbers")).toBe(
    "Enter whole numbers for the lowest and highest numbers.",
  );
  expect(toPublicError("dice count must be an integer from 1 to 100")).toBe(
    "Enter a whole number of dice from 1 to 100.",
  );
  expect(toPublicError("dice sides must be an integer >= 2")).toBe(
    "Enter 2 or more sides on each die.",
  );
  expect(
    toPublicError(
      "Web Crypto is unavailable in this browser. randyrand cannot fall back to insecure randomness.",
    ),
  ).toBe("This browser cannot create a secure random result.");
});

test("toPublicError keeps already-public messages", () => {
  expect(toPublicError("Paste at least one name to replace the list.")).toBe(
    "Paste at least one name to replace the list.",
  );
});

test("toPublicError maps prize and raffle session errors", () => {
  expect(toPublicError("Each prize must be 200 characters or fewer.")).toBe(
    "Each prize must be 200 characters or fewer.",
  );
  expect(toPublicError("You can add up to 200 prizes.")).toBe(
    "You can add up to 200 prizes.",
  );
  expect(toPublicError("raffle session cannot be continued")).toBe(
    "This raffle could not be continued. Start a new raffle and try again.",
  );
  expect(toPublicError("prizes cannot exceed 200 entries")).toBe(
    "You can add up to 200 prizes.",
  );
});

test("toPublicError hides unknown technical messages", () => {
  expect(toPublicError("unknown mode")).toBe(
    "Could not get a result. Check the form and try again.",
  );
});