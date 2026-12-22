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
  expect(COPY.drawWinner).toBe("Draw the next winner");
  expect(COPY.replaceNames).toBe("Update names");
  expect(COPY.helpLink).toBe("How this works");
  expect(COPY.verifySessionValid).toBe("This raffle is valid");
  expect(COPY.prizes).toBe("Prizes, one per line (optional)");
  expect(COPY.raffleHint).toBe(
    "Each draw picks one winner. You can keep drawing until every name has been drawn.",
  );
  expect(COPY.allDrawn).toBe("All names have been drawn.");
  expect(COPY.continueRaffle).toBe("Continue this raffle");
  expect(COPY.newRaffle).toBe("Start a new raffle");
  expect(COPY.raffleUnverified).toBe("This raffle is not verified.");
  expect(COPY.sessionCheckCode).toBe("Session check code");
  expect(COPY.sessionCheckHelper).toBe(
    "Use this code to check the whole raffle so far, including the order of winners.",
  );
  expect(COPY.checkCodeHelp).toBe("What a check code is");
  expect(COPY.sessionCheckHelp).toBe("What a session check code is");
  expect(COPY.copySessionCheckCode).toBe("Copy session check code");
  expect(COPY.checkThisRaffle).toBe("Check this raffle");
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
  expect(formatRaffleResult("ann", "mug")).toBe("The winner is ann — mug");
});