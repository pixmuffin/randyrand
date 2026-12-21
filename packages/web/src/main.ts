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
  createRaffleSession,
  pasteTickets,
  reconcileRaffleWinner,
  recordRaffleWinner,
  removeTicket,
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
const checkCodeGroup =
  document.querySelector<HTMLElement>("#check-code-group")!;
const receiptEl = document.querySelector<HTMLElement>("#receipt")!;
const copyHashBtn =
  document.querySelector<HTMLButtonElement>("#copy-hash")!;
const verifyOpenBtn =
  document.querySelector<HTMLButtonElement>("#verify-open")!;
const unsignedEl = document.querySelector<HTMLElement>("#unsigned")!;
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
let busy = false;
let copyToastTimer: ReturnType<typeof setTimeout> | null = null;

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
  if (!rng || busy) {
    generateBtn.disabled = true;
    return;
  }
  if (mode === "raffle") {
    generateBtn.disabled = raffleSession.tickets.length === 0;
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

function setReceiptUi(opts: { signed: boolean; hash?: string }): void {
  if (opts.signed && opts.hash) {
    checkCodeGroup.classList.remove("hidden");
    receiptEl.textContent = opts.hash;
    unsignedEl.classList.add("hidden");
    unsignedEl.textContent = "";
    lastReceiptHash = opts.hash;
    return;
  }
  checkCodeGroup.classList.add("hidden");
  receiptEl.textContent = "";
  unsignedEl.textContent = unsignedLabel();
  unsignedEl.classList.remove("hidden");
  lastReceiptHash = null;
}

function hideReceiptExtras(): void {
  checkCodeGroup.classList.add("hidden");
  receiptEl.textContent = "";
  unsignedEl.textContent = "";
  unsignedEl.classList.add("hidden");
  lastReceiptHash = null;
  hideCopyToast();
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
    li.textContent = winner.name;
    raffleWinnersList.appendChild(li);
  }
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
    return { tickets: [...raffleSession.tickets] };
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
};

function applyRaffleWinner(
  snapshot: DrawSnapshot,
  result: unknown,
  receiptHash?: string,
): void {
  if (snapshot.mode !== "raffle") return;
  const pick = result as { index: number; item: string };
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
    sessionId: raffleSession.sessionId,
    winners: raffleSession.winners,
    tickets: rec.session.tickets,
  };
  next = recordRaffleWinner(next, {
    name: pick.item,
    ...(receiptHash ? { receiptHash } : {}),
  });
  if (next.tickets.length === 0) {
    next = createRaffleSession();
  }
  raffleSession = next;
  renderRaffleWinners();
  if (mode === "raffle") renderControls();
}

function finishDraw(
  snapshot: DrawSnapshot,
  result: unknown,
  opts: { signed: boolean; hash?: string },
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
    resultEl.textContent = formatRaffleResult(
      (result as { item: string }).item,
    );
    lastGoodResult = resultEl.textContent;
  }
  applyRaffleWinner(
    snapshot,
    result,
    opts.signed ? opts.hash : undefined,
  );
  syncDrawButton();
}

function wireRaffleControls(): void {
  const paste = controlsEl.querySelector<HTMLTextAreaElement>("#raffle-paste");
  const applyBtn = controlsEl.querySelector<HTMLButtonElement>("#raffle-apply");
  const addInput = controlsEl.querySelector<HTMLInputElement>("#raffle-add");
  const addBtn = controlsEl.querySelector<HTMLButtonElement>("#raffle-add-btn");
  const listEl = controlsEl.querySelector<HTMLUListElement>("#raffle-list");
  const emptyHint = controlsEl.querySelector<HTMLElement>("#raffle-empty-hint");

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
          renderRaffleWinners();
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
      renderTicketList();
      renderRaffleWinners();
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
        <p class="field-note">${COPY.privacyNote}</p>
      </div>`;
    syncDrawButton();
    return;
  }
  if (mode === "bool" || mode === "coin") {
    controlsEl.innerHTML = `<p class="field"><span>${COPY.noOptions}</span></p>`;
    syncDrawButton();
    return;
  }
  if (mode === "raffle") {
    controlsEl.innerHTML = `
      <div class="field">
        <label for="raffle-paste">${COPY.pasteNames}</label>
        <textarea id="raffle-paste" class="raffle-lockable" placeholder="ann&#10;bob&#10;cam"></textarea>
        <button type="button" id="raffle-apply" class="text-btn raffle-apply raffle-lockable">${COPY.replaceNames}</button>
        <p class="field-note">${COPY.privacyNote}</p>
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
  };
  const drawRng = rng;

  const focused = document.activeElement as HTMLElement | null;
  setBusy(true);
  let outcome: DrawOutcome;
  try {
    outcome = await executeDraw({
      post: () => postDraw(fetch, snapshot.mode, snapshot.inputs),
      fallback: () =>
        fallbackDraw(drawRng, snapshot.mode as DrawMode, snapshot.inputs),
      finish: (o) => {
        if (o.kind === "signed") {
          finishDraw(snapshot, o.draw.result, {
            signed: true,
            hash: o.draw.receiptHash,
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

function setMode(next: Mode): void {
  if (busy) return;
  mode = next;
  for (const btn of modeButtons) {
    const active = btn.dataset.mode === next;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", String(active));
  }
  hideReceiptExtras();
  updateGenerateLabel();
  renderControls();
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
      verifyOutEl.textContent = [view.headline, view.result, view.date].join(
        "\n",
      );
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

copyHashBtn.addEventListener("click", () => {
  const hash = receiptEl.textContent?.trim();
  if (!hash) return;
  void navigator.clipboard.writeText(hash).then(() => {
    showCopyToast();
  });
});

verifyOpenBtn.addEventListener("click", () => {
  openVerifyPanel();
});

verifyRunBtn.addEventListener("click", () => {
  void runVerify();
});

renderControls();
renderHistory();
renderRaffleWinners();
hideReceiptExtras();

const verifyParam = new URLSearchParams(location.search).get("verify");
if (verifyParam) {
  verifyHashInput.value = verifyParam;
  openVerifyPanel(verifyParam);
  void runVerify();
}