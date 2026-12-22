import { expect, test } from "bun:test";
import { COPY } from "./copy";
import {
  createModeViewStore,
  emptyModeView,
} from "./mode-view";

test("each mode starts with the empty result", () => {
  const store = createModeViewStore();
  expect(store.get("number")).toEqual(emptyModeView());
  expect(store.get("raffle").result).toBe(COPY.emptyResult);
});

test("saving a raffle result does not change another mode", () => {
  const store = createModeViewStore();
  store.save("raffle", {
    result: "The winner is bob — mug",
    signed: true,
    hash: "a".repeat(64),
    visual: "",
    unsigned: false,
  });
  expect(store.get("number").result).toBe(COPY.emptyResult);
  expect(store.get("number").hash).toBeNull();
  expect(store.get("raffle").result).toBe("The winner is bob — mug");
  expect(store.get("raffle").hash).toBe("a".repeat(64));
});

test("returning to a mode restores that mode's last result", () => {
  const store = createModeViewStore();
  store.save("number", {
    result: "42",
    signed: true,
    hash: "b".repeat(64),
    visual: "",
    unsigned: false,
  });
  store.save("raffle", {
    result: "The winner is ann",
    signed: true,
    hash: "c".repeat(64),
    visual: "",
    unsigned: false,
  });
  expect(store.get("number").result).toBe("42");
  expect(store.get("raffle").result).toBe("The winner is ann");
});
