import type { HistoryMode } from "./history";

export const COPY = {
  skip: "Skip to the draw",
  eyebrow: "Results you can check",
  tagline: "Get a random result. You can check it for 90 days.",
  emptyResult: "Choose a mode, then get a result",
  getResult: "Get a result",
  drawWinner: "Draw the next winner",
  busy: "Getting a result…",
  trustSummary: "Why you can trust these results",
  trustPoints: [
    "Each result is picked at random.",
    "A saved result comes with a check code.",
    "Anyone with that code can check the result for 90 days.",
    "If a result cannot be saved, it is marked unsigned. You cannot check that result later.",
    "Recent results stay on this device.",
  ],
  copyCheckCode: "Copy check code",
  checkThisResult: "Check this result",
  checkCodeCopied: "Check code copied",
  checkCodeHelper:
    "Use this code to check the result. Anyone with the code can view it for 90 days.",
  checkCodeHelp: "What a check code is",
  copySessionCheckCode: "Copy session check code",
  checkThisRaffle: "Check this raffle",
  sessionCheckHelp: "What a session check code is",
  privacyNote:
    "Names and list items are stored for 90 days. Anyone with the check code can view them.",
  noOptions: "No options. Get a result.",
  lowestNumber: "Lowest number",
  highestNumber: "Highest number",
  listItems: "List items, one per line",
  diceCount: "Number of dice",
  diceSides: "Sides on each die",
  dicePresets: "Common dice",
  pasteNames: "Paste names, one per line",
  replaceNames: "Update names",
  prizes: "Prizes, one per line (optional)",
  raffleHint:
    "Each draw picks one winner. You can keep drawing until every name has been drawn.",
  allDrawn: "All names have been drawn.",
  continueRaffle: "Continue this raffle",
  newRaffle: "Start a new raffle",
  raffleUnverified: "This raffle is not verified.",
  sessionCheckCode: "Session check code",
  sessionCheckHelper:
    "Use this code to check the whole raffle so far, including the order of winners.",
  helpLink: "How this works",
  verifySessionValid: "This raffle is valid",
  addName: "Add a name",
  namesLeft: "Names left",
  addNameHint: "Add at least one name.",
  raffleWinners: "Winners in this raffle",
  recentHeading: "Recent results",
  recentNote: "These results stay on this device. The last 20 are kept.",
  clearRecent: "Clear recent results",
  recentEmpty: "No results yet.",
  checkHeading: "Check a result",
  checkCodeLabel: "Check code",
  checkCodePlaceholder: "Paste the check code",
  technicalDetails: "Technical details",
  verifyValid: "This result is valid",
} as const;

const MODE_LABELS: Record<HistoryMode, string> = {
  number: "Number",
  list: "List",
  bool: "True / False",
  coin: "Coin",
  dice: "Dice",
  raffle: "Raffle",
};

export function modeLabel(mode: HistoryMode): string {
  return MODE_LABELS[mode];
}

export function formatDrawResult(mode: HistoryMode, result: unknown): string {
  if (mode === "bool") return result ? "True" : "False";
  if (mode === "number" || mode === "coin") return String(result);
  if (mode === "list" || mode === "raffle") {
    return (result as { item: string }).item;
  }
  const dice = result as { faces: number[]; sum: number };
  return dice.faces.length === 1
    ? String(dice.faces[0])
    : `${dice.faces.join(" + ")} = ${dice.sum}`;
}

export function formatRaffleResult(winner: string, prize?: string): string {
  return prize ? `The winner is ${winner} — ${prize}` : `The winner is ${winner}`;
}