import {
  ValidationError,
  flipCoin,
  randomBool,
  randomListItem,
  randomNumber,
  rollDice,
} from "@randyrand/core";
import { createBrowserRng, isBrowserRngAvailable } from "./browser-rng";
import {
  appendHistory,
  clearHistory,
  loadHistory,
  type HistoryMode,
} from "./history";
import {
  applyTheme,
  resolveTheme,
  systemTheme,
  toggleTheme,
  type Theme,
} from "./theme";

type Mode = HistoryMode;

const DICE_PRESETS = [4, 6, 8, 10, 12, 20] as const;

const fatalEl = document.querySelector<HTMLElement>("#fatal")!;
const controlsEl = document.querySelector<HTMLElement>("#controls")!;
const errorEl = document.querySelector<HTMLElement>("#error")!;
const resultEl = document.querySelector<HTMLElement>("#result")!;
const visualEl = document.querySelector<HTMLElement>("#visual")!;
const generateBtn = document.querySelector<HTMLButtonElement>("#generate")!;
const themeToggle = document.querySelector<HTMLButtonElement>("#theme-toggle")!;
const historyList = document.querySelector<HTMLUListElement>("#history-list")!;
const historyEmpty = document.querySelector<HTMLElement>("#history-empty")!;
const clearHistoryBtn =
  document.querySelector<HTMLButtonElement>("#clear-history")!;
const modeButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>(".mode"),
);

let mode: Mode = "number";
let lastGoodResult: string | null = null;
let rng: ReturnType<typeof createBrowserRng> | null = null;
let currentTheme: Theme = resolveTheme(localStorage, systemTheme());

if (!isBrowserRngAvailable()) {
  fatalEl.textContent =
    "Web Crypto is unavailable. randyrand will not use insecure Math.random().";
  fatalEl.classList.remove("hidden");
  generateBtn.disabled = true;
} else {
  rng = createBrowserRng();
}

applyTheme(currentTheme);
updateThemeToggleLabel();

function updateThemeToggleLabel(): void {
  themeToggle.textContent = currentTheme === "dark" ? "Light" : "Dark";
  themeToggle.setAttribute(
    "aria-label",
    currentTheme === "dark" ? "Switch to light mode" : "Switch to dark mode",
  );
}

function showError(message: string | null): void {
  if (!message) {
    errorEl.classList.add("hidden");
    errorEl.textContent = "";
    return;
  }
  errorEl.textContent = message;
  errorEl.classList.remove("hidden");
}

function recordSuccess(text: string): void {
  lastGoodResult = text;
  resultEl.textContent = text;
  appendHistory(localStorage, {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    at: new Date().toISOString(),
    mode,
    result: text,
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
  historyList.innerHTML = "";
  if (entries.length === 0) {
    historyEmpty.classList.remove("hidden");
    return;
  }
  historyEmpty.classList.add("hidden");
  for (const entry of entries) {
    const li = document.createElement("li");
    li.className = "history-item";
    li.innerHTML = `
      <div class="history-main">
        <span class="history-mode">${entry.mode}</span>
        <span class="history-result">${escapeHtml(entry.result)}</span>
      </div>
      <time class="history-time" datetime="${entry.at}">${formatWhen(entry.at)}</time>
    `;
    historyList.appendChild(li);
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderControls(): void {
  showError(null);
  if (mode === "number") {
    controlsEl.innerHTML = `
      <div class="row">
        <div class="field">
          <label for="min">Min</label>
          <input id="min" type="number" value="1" inputmode="numeric" />
        </div>
        <div class="field">
          <label for="max">Max</label>
          <input id="max" type="number" value="100" inputmode="numeric" />
        </div>
      </div>`;
    return;
  }
  if (mode === "list") {
    controlsEl.innerHTML = `
      <div class="field">
        <label for="list">Items (one per line)</label>
        <textarea id="list" placeholder="pizza&#10;tacos&#10;ramen"></textarea>
      </div>`;
    return;
  }
  if (mode === "bool" || mode === "coin") {
    controlsEl.innerHTML = `<p class="field"><span>No options — just hit Generate.</span></p>`;
    return;
  }
  controlsEl.innerHTML = `
    <div class="row">
      <div class="field">
        <label for="count">Dice count</label>
        <input id="count" type="number" min="1" max="100" value="1" inputmode="numeric" />
      </div>
      <div class="field">
        <label for="sides">Sides</label>
        <input id="sides" type="number" min="2" value="6" inputmode="numeric" />
      </div>
    </div>
    <div class="field">
      <span>Presets</span>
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
}

function parseList(raw: string): string[] {
  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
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
  visualEl.innerHTML = `<div class="bool-pill is-pop">${value ? "TRUE" : "FALSE"}</div>`;
}

function generate(): void {
  if (!rng) return;
  showError(null);

  try {
    if (mode === "number") {
      const min = Number(document.querySelector<HTMLInputElement>("#min")?.value);
      const max = Number(document.querySelector<HTMLInputElement>("#max")?.value);
      const value = randomNumber(rng, min, max);
      visualEl.innerHTML = "";
      recordSuccess(String(value));
      return;
    }
    if (mode === "list") {
      const items = parseList(
        document.querySelector<HTMLTextAreaElement>("#list")?.value ?? "",
      );
      const value = randomListItem(rng, items);
      visualEl.innerHTML = "";
      recordSuccess(value);
      return;
    }
    if (mode === "bool") {
      const value = randomBool(rng);
      animateBool(value);
      recordSuccess(String(value));
      return;
    }
    if (mode === "coin") {
      const value = flipCoin(rng);
      animateCoin(value);
      recordSuccess(value);
      return;
    }
    const count = Number(
      document.querySelector<HTMLInputElement>("#count")?.value,
    );
    const sides = Number(
      document.querySelector<HTMLInputElement>("#sides")?.value,
    );
    const value = rollDice(rng, count, sides);
    animateDice(value.faces);
    recordSuccess(
      value.faces.length === 1
        ? String(value.faces[0])
        : `${value.faces.join(" + ")} = ${value.sum}`,
    );
  } catch (err) {
    const message =
      err instanceof ValidationError || err instanceof Error
        ? err.message
        : String(err);
    showError(message);
    if (lastGoodResult !== null) {
      resultEl.textContent = lastGoodResult;
    }
  }
}

function setMode(next: Mode): void {
  mode = next;
  for (const btn of modeButtons) {
    const active = btn.dataset.mode === next;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", String(active));
  }
  renderControls();
}

for (const btn of modeButtons) {
  btn.addEventListener("click", () => {
    setMode((btn.dataset.mode as Mode) ?? "number");
  });
}

themeToggle.addEventListener("click", () => {
  currentTheme = toggleTheme(localStorage, currentTheme);
  applyTheme(currentTheme);
  updateThemeToggleLabel();
});

clearHistoryBtn.addEventListener("click", () => {
  clearHistory(localStorage);
  renderHistory();
});

generateBtn.addEventListener("click", generate);
renderControls();
renderHistory();
