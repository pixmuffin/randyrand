import { expect, test } from "bun:test";
import {
  COPY,
  formatDrawResult,
  formatRaffleResult,
  modeLabel,
} from "./copy";

test("chrome and trust copy match the spec", () => {
  expect(COPY.skip).toBe("Skip to the draw");
  expect(COPY.eyebrow).toBe("Results you can check");
  expect(COPY.tagline).toBe("Get a random result. You can check it for 90 days.");
  expect(COPY.emptyResult).toBe("Choose a mode, then get a result");
  expect(COPY.getResult).toBe("Get a result");
  expect(COPY.drawWinner).toBe("Draw winner");
  expect(COPY.busy).toBe("Getting a result…");
  expect(COPY.trustSummary).toBe("Why you can trust these results");
  expect(COPY.trustPoints).toEqual([
    "Each result is picked at random.",
    "A saved result comes with a check code.",
    "Anyone with that code can check the result for 90 days.",
    "If a result cannot be saved, it is marked unsigned. You cannot check that result later.",
    "Recent results stay on this device.",
  ]);
  expect(COPY.checkCodeCopied).toBe("Check code copied");
  expect(COPY.checkCodeHelper).toBe(
    "Use this code to check the result. Anyone with the code can view it for 90 days.",
  );
});

test("mode labels and result text are public English", () => {
  expect(modeLabel("number")).toBe("Number");
  expect(modeLabel("list")).toBe("List");
  expect(modeLabel("bool")).toBe("True / False");
  expect(modeLabel("coin")).toBe("Coin");
  expect(modeLabel("dice")).toBe("Dice");
  expect(modeLabel("raffle")).toBe("Raffle");
  expect(formatDrawResult("bool", true)).toBe("True");
  expect(formatDrawResult("bool", false)).toBe("False");
  expect(formatDrawResult("coin", "heads")).toBe("heads");
  expect(formatDrawResult("dice", { faces: [2, 5], sum: 7 })).toBe("2 + 5 = 7");
  expect(formatDrawResult("list", { item: "tacos", index: 1 })).toBe("tacos");
  expect(formatRaffleResult("ann")).toBe("The winner is ann");
});