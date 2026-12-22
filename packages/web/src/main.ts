import type { Rng } from "@randyrand/core";
import { postDraw } from "./api";
import { executeDraw, type DrawOutcome } from "./draw-flow";
import { createBrowserRng, isBrowserRngAvailable } from "./browser-rng";
import { fallbackDraw, unsignedLabel, type DrawMode } from "./fallback-draw";
import {
  appendHistory,
  clearHistory,
  loadHistory,
  type HistoryMode,
} from "./history";
import { newHistoryId } from "./ids";
import {
  addTicket,
  continueRaffle,
  createRaffleSession,
  markUnverified,
  pasteTickets,
  reconcileRaffleWinner,
  recordRaffleWinner,
  removeTicket,
  setRemainingPrizes,
  setSessionCheckCode,
  startNewRaffle,
  takePrize,
  type RaffleSession,
} from "./raffle-session";
import {
  applyTheme,
  resolveTheme,
  systemTheme,
  toggleTheme,
  type Theme,
} from "./theme";
import { COPY, formatDrawResult, formatRaffleResult } from "./copy";
import {
  createModeViewStore,
  emptyModeView,
  type ModeView,
} from "./mode-view";
import { renderHistoryList } from "./history-view";
import { prepareDrawInputs } from "./prepare-draw";
import { toPublicError } from "./public-errors";
import { formatVerifyFailView, formatVerifySuccessView } from "./verify-view";
import { verifyReceipt } from "./verify";

type Mode = HistoryMode;

const DICE_PRESETS = [4, 6, 8, 10, 12, 20] as const;

const fatalEl = document.querySelector<HTMLElement>("#fatal")!;
const controlsEl = document.querySelector<HTMLElement>("#controls")!;
const errorEl = document.querySelector<HTMLElement>("#error")!;
const resultEl = document.querySelector<HTMLElement>("#result")!;
const resultCheckEl = document.querySelector<HTMLElement>("#result-check")!;
const visualEl = document.querySelector<HTMLElement>("#visual")!;
const statusEl = document.querySelector<HTMLElement>("#draw-status")!;
const generateBtn = document.querySelector<HTMLButtonElement>("#generate")!;
const themeToggle = document.querySelector<HTMLButtonElement>("#theme-toggle")!;
const historyList = document.querySelector<HTMLUListElement>("#history-list")!;
const historyEmpty = document.querySelector<HTMLElement>("#history-empty")!;
const clearHistoryBtn =
  document.querySelector<HTMLButtonElement>("#clear-history")!;
const modesNav = document.querySelector<HTMLElement>(".modes")!;
const modeButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>(".mode"),
);
const raffleWinnersEl =
  document.querySelector<HTMLElement>("#raffle-winners")!;
const raffleWinnersList =
  document.querySelector<HTMLOListElement>("#raffle-winners-list")!;
const allDrawnEl = document.querySelector<HTMLElement>("#all-drawn")!;
const raffleHintEl = document.querySelector<HTMLElement>("#raffle-hint")!;
const finishActionsEl =
  document.querySelector<HTMLElement>("#raffle-finish-actions")!;
const continueRaffleBtn =
  document.querySelector<HTMLButtonElement>("#continue-raffle")!;
const newRaffleBtn = document.querySelector<HTMLButtonElement>("#new-raffle")!;
const checkCodeGroup =
  document.querySelector<HTMLElement>("#check-code-group")!;
const receiptEl = document.querySelector<HTMLElement>("#receipt")!;
const copyHashBtn =
  document.querySelector<HTMLButtonElement>("#copy-hash")!;
const verifyOpenBtn =
  document.querySelector<HTMLButtonElement>("#verify-open")!;
const sessionCodeGroup =
  document.querySelector<HTMLElement>("#session-code-group")!;
const sessionReceiptEl =
  document.querySelector<HTMLElement>("#session-receipt")!;
const copySessionBtn =
  document.querySelector<HTMLButtonElement>("#copy-session")!;
const verifySessionBtn =
  document.querySelector<HTMLButtonElement>("#verify-session")!;
const unsignedEl = document.querySelector<HTMLElement>("#unsigned")!;
const raffleUnverifiedEl =
  document.querySelector<HTMLElement>("#raffle-unverified")!;
const copyToastEl = document.querySelector<HTMLElement>("#copy-toast")!;
const verifyPanel = document.querySelector<HTMLElement>("#verify-panel")!;
const verifyHashInput =
  document.querySelector<HTMLInputElement>("#verify-hash")!;
const verifyRunBtn =
  document.querySelector<HTMLButtonElement>("#verify-run")!;
const verifyOutEl = document.querySelector<HTMLElement>("#verify-out")!;
const verifyTechnicalWrap =
  document.querySelector<HTMLDetailsElement>("#verify-technical-wrap")!;
const verifyTechnicalEl =
  document.querySelector<HTMLPreElement>("#verify-technical")!;

let mode: Mode = "number";
let lastGoodResult: string | null = null;
let rng: Rng | null = null;
let currentTheme: Theme = resolveTheme(localStorage, systemTheme());
let raffleSession: RaffleSession = createRaffleSession();
let lastReceiptHash: string | null = null;
let lastDrawSigned = false;
let busy = false;
let copyToastTimer: ReturnType<typeof setTimeout> | null = null;
const modeViews = createModeViewStore();

if (!isBrowserRngAvailable()) {
  fatalEl.textContent = toPublicError(
    "Web Crypto is unavailable. randyrand will not use insecure Math.random().",
  );
  fatalEl.classList.remove("hidden");
  generateBtn.disabled = true;
} else {
  rng = createBrowserRng();
}

applyTheme(currentTheme);
updateThemeToggleLabel();
updateGenerateLabel();
syncDrawButton();

function updateThemeToggleLabel(): void {
  themeToggle.textContent = currentTheme === "dark" ? "Light" : "Dark";
  themeToggle.setAttribute(
    "aria-label",
    currentTheme === "dark" ? "Switch to light mode" : "Switch to dark mode",
  );
}

function updateGenerateLabel(): void {
  generateBtn.textContent =
    mode === "raffle" ? COPY.drawWinner : COPY.getResult;
}

function syncDrawButton(): void {
  const raffleFinished = mode === "raffle" && raffleSession.finished;
  generateBtn.classList.toggle("hidden", raffleFinished);
  finishActionsEl.classList.toggle("hidden", !raffleFinished);
  raffleHintEl.classList.toggle(
    "hidden",
    mode !== "raffle" || raffleSession.finished,
  );
  if (!rng || busy) {
    generateBtn.disabled = true;
    continueRaffleBtn.disabled = true;
    newRaffleBtn.disabled = true;
    return;
  }
  continueRaffleBtn.disabled = false;
  newRaffleBtn.disabled = false;
  if (mode === "raffle") {
    generateBtn.disabled =
      raffleSession.tickets.length === 0 || raffleSession.finished;
    return;
  }
  generateBtn.disabled = false;
}

function setBusy(next: boolean): void {
  busy = next;
  statusEl.textContent = next ? COPY.busy : "";
  statusEl.classList.toggle("hidden", !next);
  for (const btn of modeButtons) btn.disabled = next;
  for (const el of controlsEl.querySelectorAll<
    HTMLButtonElement | HTMLInputElement | HTMLTextAreaElement
  >(".raffle-lockable")) {
    el.disabled = next;
  }
  syncDrawButton();
}

function publicErrorMessage(message: string): string {
  if (mode === "raffle") {
    if (message === "each entry must be at most 200 characters") {
      return "Each name must be 200 characters or fewer.";
    }
    if (
      message === "items must contain 1 to 200 entries" ||
      message === "tickets must contain 1 to 200 entries" ||
      message === "items cannot exceed 200 entries" ||
      message === "tickets cannot exceed 200 entries"
    ) {
      return "You can add up to 200 names.";
    }
  }
  return toPublicError(message);
}

function showError(message: string | null): void {
  if (!message) {
    errorEl.classList.add("hidden");
    errorEl.textContent = "";
    return;
  }
  errorEl.textContent = publicErrorMessage(message);
  errorEl.classList.remove("hidden");
}

function restoreLastResult(): void {
  if (lastGoodResult !== null) {
    resultEl.textContent = lastGoodResult;
  }
}

function currentModeView(): ModeView {
  return {
    result: resultEl.textContent ?? COPY.emptyResult,
    signed: lastDrawSigned,
    hash: lastReceiptHash,
    visual: visualEl.innerHTML,
    unsigned:
      !unsignedEl.classList.contains("hidden") && unsignedEl.textContent !== "",
  };
}

function saveModeView(target: Mode = mode): void {
  modeViews.save(target, currentModeView());
}

function restoreModeView(next: Mode): void {
  const view = modeViews.get(next);
  resultEl.textContent = view.result;
  lastGoodResult = view.result === COPY.emptyResult ? null : view.result;
  visualEl.innerHTML = view.visual;
  if (view.signed && view.hash) {
    setReceiptUi({ signed: true, hash: view.hash });
    return;
  }
  if (view.unsigned) {
    setReceiptUi({ signed: false });
    return;
  }
  hideReceiptExtras();
}

function setResultCheck(signed: boolean): void {
  lastDrawSigned = signed;
  resultCheckEl.classList.toggle("hidden", !signed);
}

function setReceiptUi(opts: { signed: boolean; hash?: string }): void {
  if (opts.signed && opts.hash) {
    checkCodeGroup.classList.remove("hidden");
    receiptEl.textContent = opts.hash;
    unsignedEl.classList.add("hidden");
    unsignedEl.textContent = "";
    lastReceiptHash = opts.hash;
    setResultCheck(true);
    return;
  }
  checkCodeGroup.classList.add("hidden");
  receiptEl.textContent = "";
  unsignedEl.textContent = unsignedLabel();
  unsignedEl.classList.remove("hidden");
  lastReceiptHash = null;
  setResultCheck(false);
}

function hideSessionUi(): void {
  sessionCodeGroup.classList.add("hidden");
  sessionReceiptEl.textContent = "";
  raffleUnverifiedEl.classList.add("hidden");
  raffleUnverifiedEl.textContent = "";
  allDrawnEl.classList.add("hidden");
}

function closeHintButtons(): void {
  for (const button of document.querySelectorAll<HTMLButtonElement>(".hint-btn")) {
    button.dataset.pinned = "false";
    setHintOpen(button, false);
  }
}

function hideReceiptExtras(): void {
  checkCodeGroup.classList.add("hidden");
  receiptEl.textContent = "";
  unsignedEl.textContent = "";
  unsignedEl.classList.add("hidden");
  lastReceiptHash = null;
  setResultCheck(false);
  hideSessionUi();
  hideCopyToast();
  closeHintButtons();
}

function hideCopyToast(): void {
  if (copyToastTimer !== null) {
    clearTimeout(copyToastTimer);
    copyToastTimer = null;
  }
  copyToastEl.classList.add("hidden");
}

function showCopyToast(): void {
  hideCopyToast();
  copyToastEl.classList.remove("hidden");
  copyToastTimer = setTimeout(() => {
    copyToastEl.classList.add("hidden");
    copyToastTimer = null;
  }, 2000);
}

function renderRaffleWinners(): void {
  const show =
    raffleSession.sessionId !== null && raffleSession.winners.length > 0;
  raffleWinnersEl.classList.toggle("hidden", !show);
  if (!show) {
    raffleWinnersList.innerHTML = "";
    return;
  }
  raffleWinnersList.innerHTML = "";
  for (const winner of raffleSession.winners) {
    const li = document.createElement("li");
    li.textContent = winner.prize
      ? `${winner.name} — ${winner.prize}`
      : winner.name;
    raffleWinnersList.appendChild(li);
  }
}

function renderRaffleChrome(): void {
  if (mode !== "raffle") {
    raffleWinnersEl.classList.add("hidden");
    hideSessionUi();
    finishActionsEl.classList.add("hidden");
    raffleHintEl.classList.add("hidden");
    generateBtn.classList.remove("hidden");
    return;
  }
  renderRaffleWinners();
  allDrawnEl.classList.toggle("hidden", !raffleSession.finished);
  if (raffleSession.sessionCheckCode) {
    sessionCodeGroup.classList.remove("hidden");
    sessionReceiptEl.textContent = raffleSession.sessionCheckCode;
  } else {
    sessionCodeGroup.classList.add("hidden");
    sessionReceiptEl.textContent = "";
  }
  const showUnverified =
    !raffleSession.verified && raffleSession.winners.length > 0;
  raffleUnverifiedEl.textContent = showUnverified ? COPY.raffleUnverified : "";
  raffleUnverifiedEl.classList.toggle("hidden", !showUnverified);
  syncDrawButton();
}

function recordSuccess(drawMode: Mode, text: string, receiptHash?: string): void {
  lastGoodResult = text;
  resultEl.textContent = text;
  const raffleSessionId =
    drawMode === "raffle" ? raffleSession.sessionId : null;
  appendHistory(localStorage, {
    id: newHistoryId(),
    at: new Date().toISOString(),
    mode: drawMode,
    result: text,
    ...(receiptHash ? { receiptHash } : {}),
    ...(raffleSessionId ? { raffleSessionId } : {}),
  });
  renderHistory();
}

function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function renderHistory(): void {
  const entries = loadHistory(localStorage);
  if (entries.length === 0) {
    historyList.replaceChildren();
    historyEmpty.classList.remove("hidden");
    return;
  }
  historyEmpty.classList.add("hidden");
  renderHistoryList(historyList, entries, {
    formatWhen,
    onCopyCheckCode(code) {
      void navigator.clipboard.writeText(code).then(() => {
        copyToastEl.textContent = COPY.checkCodeCopied;
        showCopyToast();
      });
    },
  });
}

function parseList(raw: string): string[] {
  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function syncRemainingPrizes(): void {
  const prizeField =
    controlsEl.querySelector<HTMLTextAreaElement>("#raffle-prizes");
  if (!prizeField) return;
  raffleSession = setRemainingPrizes(raffleSession, prizeField.value);
}

function collectInputs(): Record<string, unknown> {
  if (mode === "number") {
    return {
      min: Number(document.querySelector<HTMLInputElement>("#min")?.value),
      max: Number(document.querySelector<HTMLInputElement>("#max")?.value),
    };
  }
  if (mode === "list") {
    const items = parseList(
      document.querySelector<HTMLTextAreaElement>("#list")?.value ?? "",
    );
    return { items };
  }
  if (mode === "dice") {
    return {
      count: Number(document.querySelector<HTMLInputElement>("#count")?.value),
      sides: Number(document.querySelector<HTMLInputElement>("#sides")?.value),
    };
  }
  if (mode === "raffle") {
    syncRemainingPrizes();
    return {
      tickets: [...raffleSession.tickets],
      prizes: [...raffleSession.prizes],
    };
  }
  return {};
}

function animateResult(drawMode: Mode, result: unknown): void {
  if (drawMode === "bool") {
    animateBool(result as boolean);
    return;
  }
  if (drawMode === "coin") {
    animateCoin(result as "heads" | "tails");
    return;
  }
  if (drawMode === "dice") {
    animateDice((result as { faces: number[] }).faces);
    return;
  }
  visualEl.innerHTML = "";
}

type DrawSnapshot = {
  mode: Mode;
  inputs: Record<string, unknown>;
  tickets: string[];
  verified: boolean;
  sessionCheckCode: string | null;
};

function applyRaffleWinner(
  snapshot: DrawSnapshot,
  result: unknown,
  receiptHash?: string,
): void {
  if (snapshot.mode !== "raffle") return;
  const pick = result as { index: number; item: string; prize?: string };
  const rec = reconcileRaffleWinner(
    snapshot.tickets,
    raffleSession.tickets,
    pick,
  );
  if (!rec.ok) {
    showError(rec.error);
    return;
  }
  let next: RaffleSession = {
    ...raffleSession,
    tickets: rec.session.tickets,
    finished: rec.session.finished,
  };
  const taken = takePrize(next);
  next = taken.session;
  const prize = pick.prize ?? taken.prize;
  next = recordRaffleWinner(next, {
    name: pick.item,
    ...(prize ? { prize } : {}),
    ...(receiptHash ? { receiptHash } : {}),
  });
  raffleSession = next;
  if (mode === "raffle") renderControls();
  renderRaffleChrome();
}

function finishDraw(
  snapshot: DrawSnapshot,
  result: unknown,
  opts: { signed: boolean; hash?: string; sessionCheckCode?: string },
): void {
  animateResult(snapshot.mode, result);
  const historyText = formatDrawResult(snapshot.mode, result);
  if (opts.signed && opts.hash) {
    setReceiptUi({ signed: true, hash: opts.hash });
    recordSuccess(snapshot.mode, historyText, opts.hash);
  } else {
    setReceiptUi({ signed: false });
    recordSuccess(snapshot.mode, historyText);
  }
  if (snapshot.mode === "raffle") {
    const pick = result as { item: string; prize?: string };
    const prize =
      pick.prize ??
      (snapshot.inputs.prizes as string[] | undefined)?.[0];
    resultEl.textContent = formatRaffleResult(pick.item, prize);
    lastGoodResult = resultEl.textContent;
  }
  applyRaffleWinner(
    snapshot,
    result,
    opts.signed ? opts.hash : undefined,
  );
  if (snapshot.mode === "raffle") {
    if (opts.signed && opts.sessionCheckCode && raffleSession.verified) {
      raffleSession = setSessionCheckCode(
        raffleSession,
        opts.sessionCheckCode,
      );
    } else if (!opts.signed) {
      raffleSession = markUnverified(raffleSession);
    }
    renderRaffleChrome();
  }
  saveModeView(snapshot.mode);
  syncDrawButton();
}

function wireRaffleControls(): void {
  const paste = controlsEl.querySelector<HTMLTextAreaElement>("#raffle-paste");
  const applyBtn = controlsEl.querySelector<HTMLButtonElement>("#raffle-apply");
  const addInput = controlsEl.querySelector<HTMLInputElement>("#raffle-add");
  const addBtn = controlsEl.querySelector<HTMLButtonElement>("#raffle-add-btn");
  const listEl = controlsEl.querySelector<HTMLUListElement>("#raffle-list");
  const emptyHint = controlsEl.querySelector<HTMLElement>("#raffle-empty-hint");
  const prizeField =
    controlsEl.querySelector<HTMLTextAreaElement>("#raffle-prizes");

  const renderTicketList = (): void => {
    if (!listEl) return;
    listEl.innerHTML = "";
    raffleSession.tickets.forEach((ticket, index) => {
      const li = document.createElement("li");
      li.className = "raffle-item";
      const label = document.createElement("span");
      label.textContent = ticket;
      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "text-btn raffle-remove raffle-lockable";
      removeBtn.disabled = busy;
      removeBtn.textContent = "Remove";
      removeBtn.addEventListener("click", () => {
        if (busy) return;
        try {
          raffleSession = removeTicket(raffleSession, index);
          renderTicketList();
          renderRaffleChrome();
          showError(null);
        } catch (err) {
          showError(err instanceof Error ? err.message : String(err));
        }
      });
      li.append(label, removeBtn);
      listEl.appendChild(li);
    });
    if (emptyHint) {
      emptyHint.classList.toggle("hidden", raffleSession.tickets.length > 0);
    }
    // Remaining tickets are the source of truth; keep the paste box in sync.
    if (paste) paste.value = raffleSession.tickets.join("\n");
    if (prizeField) prizeField.value = raffleSession.prizes.join("\n");
    syncDrawButton();
  };

  renderTicketList();

  applyBtn?.addEventListener("click", () => {
    if (busy) return;
    try {
      showError(null);
      raffleSession = pasteTickets(
        raffleSession,
        paste?.value ?? "",
        newHistoryId,
      );
      hideReceiptExtras();
      resultEl.textContent = COPY.emptyResult;
      lastGoodResult = null;
      visualEl.innerHTML = "";
      modeViews.clear("raffle");
      renderTicketList();
      renderRaffleChrome();
    } catch (err) {
      showError(err instanceof Error ? err.message : String(err));
      restoreLastResult();
    }
  });

  const addOne = (): void => {
    if (busy) return;
    try {
      showError(null);
      raffleSession = addTicket(
        raffleSession,
        addInput?.value ?? "",
        newHistoryId,
      );
      if (addInput) addInput.value = "";
      renderTicketList();
      renderRaffleChrome();
    } catch (err) {
      showError(err instanceof Error ? err.message : String(err));
      restoreLastResult();
    }
  };

  addBtn?.addEventListener("click", addOne);
  addInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addOne();
    }
  });
  prizeField?.addEventListener("change", () => {
    try {
      showError(null);
      syncRemainingPrizes();
    } catch (err) {
      showError(err instanceof Error ? err.message : String(err));
    }
  });
}

function renderControls(): void {
  showError(null);
  if (mode === "number") {
    controlsEl.innerHTML = `
      <div class="row">
        <div class="field">
          <label for="min">${COPY.lowestNumber}</label>
          <input id="min" type="number" value="1" inputmode="numeric" />
        </div>
        <div class="field">
          <label for="max">${COPY.highestNumber}</label>
          <input id="max" type="number" value="100" inputmode="numeric" />
        </div>
      </div>`;
    syncDrawButton();
    return;
  }
  if (mode === "list") {
    controlsEl.innerHTML = `
      <div class="field">
        <label for="list">${COPY.listItems}</label>
        <textarea id="list" placeholder="pizza&#10;tacos&#10;ramen"></textarea>
      </div>`;
    syncDrawButton();
    return;
  }
  if (mode === "bool" || mode === "coin") {
    controlsEl.replaceChildren();
    syncDrawButton();
    return;
  }
  if (mode === "raffle") {
    controlsEl.innerHTML = `
      <div class="field">
        <label for="raffle-paste">${COPY.pasteNames}</label>
        <textarea id="raffle-paste" class="raffle-lockable" placeholder="ann&#10;bob&#10;cam"></textarea>
        <button type="button" id="raffle-apply" class="text-btn raffle-apply raffle-lockable">${COPY.replaceNames}</button>
      </div>
      <div class="field">
        <label for="raffle-prizes">${COPY.prizes}</label>
        <textarea id="raffle-prizes" class="raffle-lockable" placeholder="mug&#10;book"></textarea>
      </div>
      <div class="field">
        <label for="raffle-add">${COPY.addName}</label>
        <div class="add-row">
          <input id="raffle-add" class="raffle-lockable" type="text" autocomplete="off" />
          <button type="button" id="raffle-add-btn" class="text-btn raffle-lockable">${COPY.addName}</button>
        </div>
      </div>
      <div class="field">
        <span>${COPY.namesLeft}</span>
        <ul id="raffle-list" class="raffle-list"></ul>
        <p id="raffle-empty-hint" class="field-hint ${raffleSession.tickets.length === 0 ? "" : "hidden"}">${COPY.addNameHint}</p>
      </div>`;
    wireRaffleControls();
    renderRaffleChrome();
    return;
  }
  controlsEl.innerHTML = `
    <div class="row">
      <div class="field">
        <label for="count">${COPY.diceCount}</label>
        <input id="count" type="number" min="1" max="100" value="1" inputmode="numeric" />
      </div>
      <div class="field">
        <label for="sides">${COPY.diceSides}</label>
        <input id="sides" type="number" min="2" value="6" inputmode="numeric" />
      </div>
    </div>
    <div class="field">
      <span>${COPY.dicePresets}</span>
      <div class="presets" id="presets"></div>
    </div>`;
  const presets = controlsEl.querySelector("#presets")!;
  for (const s of DICE_PRESETS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip";
    btn.textContent = `d${s}`;
    btn.addEventListener("click", () => {
      const sides = document.querySelector<HTMLInputElement>("#sides");
      if (sides) sides.value = String(s);
    });
    presets.appendChild(btn);
  }
  syncDrawButton();
}

function animateCoin(face: "heads" | "tails"): void {
  visualEl.innerHTML = `<div class="coin is-flip">${face === "heads" ? "H" : "T"}</div>`;
}

function animateDice(faces: number[]): void {
  visualEl.innerHTML = `<div class="dice-row">${faces
    .map((f) => `<div class="die is-roll">${f}</div>`)
    .join("")}</div>`;
}

function animateBool(value: boolean): void {
  visualEl.innerHTML = `<div class="bool-pill is-pop">${value ? "True" : "False"}</div>`;
}

async function generate(): Promise<void> {
  if (!rng || busy) return;
  if (mode === "raffle" && raffleSession.finished) return;
  showError(null);

  // Snapshot mode, inputs and raffle tickets at request start; the result is
  // applied against this snapshot, never against whatever the UI shows later.
  const snapshotMode = mode;
  let inputs: Record<string, unknown>;
  try {
    inputs = prepareDrawInputs(snapshotMode, collectInputs());
  } catch (err) {
    showError(err instanceof Error ? err.message : String(err));
    restoreLastResult();
    return;
  }
  const snapshot: DrawSnapshot = {
    mode: snapshotMode,
    inputs,
    tickets: [...raffleSession.tickets],
    verified: raffleSession.verified,
    sessionCheckCode: raffleSession.sessionCheckCode,
  };
  const drawRng = rng;
  const raffleVerified = snapshot.verified;
  const previousSessionCheckCode =
    snapshotMode === "raffle" &&
    raffleVerified &&
    snapshot.sessionCheckCode &&
    raffleSession.winners.length > 0
      ? snapshot.sessionCheckCode
      : undefined;

  const focused = document.activeElement as HTMLElement | null;
  setBusy(true);
  let outcome: DrawOutcome;
  try {
    outcome = await executeDraw({
      post: () =>
        postDraw(fetch, snapshot.mode, snapshot.inputs, {
          ...(previousSessionCheckCode
            ? { previousSessionCheckCode }
            : {}),
          ...(snapshotMode === "raffle" && !raffleVerified
            ? { storeSession: false }
            : {}),
        }),
      fallback: () =>
        fallbackDraw(drawRng, snapshot.mode as DrawMode, snapshot.inputs),
      finish: (o) => {
        if (o.kind === "signed") {
          finishDraw(snapshot, o.draw.result, {
            signed: true,
            hash: o.draw.receiptHash,
            sessionCheckCode: o.draw.sessionCheckCode,
          });
        } else if (o.kind === "unsigned") {
          finishDraw(snapshot, o.result, { signed: false });
        }
      },
    });
  } finally {
    setBusy(false);
    if (focused?.isConnected) focused.focus();
  }
  if (outcome.kind === "error") {
    showError(outcome.message);
    restoreLastResult();
  }
}

function restoreRaffleResultUi(): void {
  const lastWinner = raffleSession.winners.at(-1);
  if (!lastWinner) return;
  resultEl.textContent = formatRaffleResult(lastWinner.name, lastWinner.prize);
  lastGoodResult = resultEl.textContent;
  if (lastWinner.receiptHash) {
    setReceiptUi({ signed: true, hash: lastWinner.receiptHash });
  } else {
    setReceiptUi({ signed: false });
  }
}

function setMode(next: Mode): void {
  if (busy) return;
  saveModeView();
  mode = next;
  for (const btn of modeButtons) {
    const active = btn.dataset.mode === next;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", String(active));
  }
  hideReceiptExtras();
  updateGenerateLabel();
  renderControls();
  restoreModeView(mode);
  if (mode === "raffle") {
    restoreRaffleResultUi();
  }
  renderRaffleChrome();
}

function openVerifyPanel(hash?: string): void {
  if (hash) {
    verifyHashInput.value = hash;
  } else if (lastReceiptHash) {
    verifyHashInput.value = lastReceiptHash;
  }
  verifyPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
  verifyHashInput.focus();
}

function resetVerifyOutput(): void {
  verifyOutEl.textContent = "";
  verifyOutEl.classList.remove("verify-out--ok", "verify-out--fail");
  verifyTechnicalEl.textContent = "";
  verifyTechnicalWrap.classList.add("hidden");
  verifyTechnicalWrap.open = false;
}

function showVerifyTechnical(lines: string[]): void {
  verifyTechnicalEl.textContent = lines.join("\n");
  verifyTechnicalWrap.classList.remove("hidden");
  verifyTechnicalWrap.open = false;
}

async function runVerify(): Promise<void> {
  const hash = verifyHashInput.value.trim().toLowerCase();
  resetVerifyOutput();

  try {
    const result = await verifyReceipt({ hash, fetchFn: fetch });
    if (result.ok) {
      const view = formatVerifySuccessView(result.body, hash);
      verifyOutEl.textContent = [
        view.headline,
        view.result,
        ...(view.order ?? []),
        view.date,
      ].join("\n");
      verifyOutEl.classList.add("verify-out--ok");
      showVerifyTechnical(view.technical);
      return;
    }
    const view = formatVerifyFailView(result.reason);
    verifyOutEl.textContent = view.message;
    verifyOutEl.classList.add("verify-out--fail");
    showVerifyTechnical(view.technical);
  } catch {
    const view = formatVerifyFailView("unavailable");
    verifyOutEl.textContent = view.message;
    verifyOutEl.classList.add("verify-out--fail");
    showVerifyTechnical(view.technical);
  }
}

function resetRaffleUi(): void {
  raffleSession = startNewRaffle();
  lastGoodResult = null;
  resultEl.textContent = COPY.emptyResult;
  visualEl.innerHTML = "";
  hideReceiptExtras();
  modeViews.save("raffle", emptyModeView());
  renderControls();
  renderRaffleChrome();
}

function setHintOpen(button: HTMLButtonElement, open: boolean): void {
  const tipId = button.getAttribute("aria-describedby");
  const tip = tipId ? document.getElementById(tipId) : null;
  button.setAttribute("aria-expanded", String(open));
  tip?.classList.toggle("hidden", !open);
}

function wireHintButtons(): void {
  const buttons = Array.from(
    document.querySelectorAll<HTMLButtonElement>(".hint-btn"),
  );
  for (const button of buttons) {
    const sync = (): void => {
      const open =
        button.dataset.pinned === "true" ||
        document.activeElement === button ||
        button.matches(":hover");
      setHintOpen(button, open);
    };
    button.addEventListener("click", () => {
      button.dataset.pinned =
        button.dataset.pinned === "true" ? "false" : "true";
      sync();
    });
    button.addEventListener("mouseenter", sync);
    button.addEventListener("mouseleave", sync);
    button.addEventListener("focus", sync);
    button.addEventListener("blur", () => {
      button.dataset.pinned = "false";
      sync();
    });
    button.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        button.dataset.pinned = "false";
        setHintOpen(button, false);
      }
    });
  }
}

for (const btn of modeButtons) {
  btn.addEventListener("click", () => {
    setMode((btn.dataset.mode as Mode) ?? "number");
  });
}

modesNav.addEventListener("keydown", (e) => {
  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
  if (busy) return;
  const index = modeButtons.findIndex((btn) => btn.dataset.mode === mode);
  if (index < 0) return;
  e.preventDefault();
  const delta = e.key === "ArrowRight" ? 1 : -1;
  const next = (index + delta + modeButtons.length) % modeButtons.length;
  const nextBtn = modeButtons[next]!;
  nextBtn.focus();
  setMode((nextBtn.dataset.mode as Mode) ?? "number");
});

themeToggle.addEventListener("click", () => {
  currentTheme = toggleTheme(localStorage, currentTheme);
  applyTheme(currentTheme);
  updateThemeToggleLabel();
});

clearHistoryBtn.addEventListener("click", () => {
  clearHistory(localStorage);
  renderHistory();
});

generateBtn.addEventListener("click", () => {
  void generate();
});

continueRaffleBtn.addEventListener("click", () => {
  if (busy) return;
  raffleSession = continueRaffle(raffleSession);
  renderControls();
  renderRaffleChrome();
});

newRaffleBtn.addEventListener("click", () => {
  if (busy) return;
  resetRaffleUi();
});

copyHashBtn.addEventListener("click", () => {
  const hash = receiptEl.textContent?.trim();
  if (!hash) return;
  void navigator.clipboard.writeText(hash).then(() => {
    showCopyToast();
  });
});

copySessionBtn.addEventListener("click", () => {
  const hash = sessionReceiptEl.textContent?.trim();
  if (!hash) return;
  void navigator.clipboard.writeText(hash).then(() => {
    showCopyToast();
  });
});

verifyOpenBtn.addEventListener("click", () => {
  openVerifyPanel();
});

verifySessionBtn.addEventListener("click", () => {
  openVerifyPanel(sessionReceiptEl.textContent?.trim());
});

verifyRunBtn.addEventListener("click", () => {
  void runVerify();
});

renderControls();
renderHistory();
renderRaffleChrome();
hideReceiptExtras();
wireHintButtons();

const verifyParam = new URLSearchParams(location.search).get("verify");
if (verifyParam) {
  verifyHashInput.value = verifyParam;
  openVerifyPanel(verifyParam);
  void runVerify();
}
