import { truncateCheckCode } from "./check-code";
import { COPY, modeLabel } from "./copy";
import { groupHistory, type HistoryEntry } from "./history";

export function historyCopyLabel(truncatedCheckCode: string): string {
  return `${COPY.copyCheckCode} ${truncatedCheckCode}`;
}

export type HistorySingleView = {
  kind: "single";
  modeLabel: string;
  result: string;
  at: string;
  checkCode: string | null;
  truncatedCheckCode: string | null;
};

export type HistoryRaffleEntryView = {
  result: string;
  at: string;
  checkCode: string | null;
  truncatedCheckCode: string | null;
};

export type HistoryRaffleView = {
  kind: "raffle";
  modeLabel: string;
  sessionId: string;
  entries: HistoryRaffleEntryView[];
};

export type HistoryItemView = HistorySingleView | HistoryRaffleView;

export function historyView(entries: HistoryEntry[]): HistoryItemView[] {
  return groupHistory(entries).map((group) => {
    if (group.kind === "single") {
      return {
        kind: "single" as const,
        modeLabel: modeLabel(group.entry.mode),
        result: group.entry.result,
        at: group.entry.at,
        checkCode: group.entry.receiptHash ?? null,
        truncatedCheckCode: group.entry.receiptHash
          ? truncateCheckCode(group.entry.receiptHash)
          : null,
      };
    }
    return {
      kind: "raffle" as const,
      modeLabel: "Raffle",
      sessionId: group.sessionId,
      entries: group.entries.map((entry) => ({
        result: entry.result,
        at: entry.at,
        checkCode: entry.receiptHash ?? null,
        truncatedCheckCode: entry.receiptHash
          ? truncateCheckCode(entry.receiptHash)
          : null,
      })),
    };
  });
}

export type RenderHistoryOptions = {
  formatWhen(iso: string): string;
  onCopyCheckCode(code: string): void;
};

function appendMeta(
  parent: HTMLElement,
  at: string,
  checkCode: string | null,
  truncatedCheckCode: string | null,
  opts: RenderHistoryOptions,
): void {
  const meta = document.createElement("div");
  meta.className = "history-meta";

  const time = document.createElement("time");
  time.className = "history-time";
  time.dateTime = at;
  time.textContent = opts.formatWhen(at);
  meta.append(time);

  if (checkCode && truncatedCheckCode) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "text-btn history-check-code";
    btn.textContent = truncatedCheckCode;
    btn.setAttribute("aria-label", historyCopyLabel(truncatedCheckCode));
    btn.addEventListener("click", () => {
      opts.onCopyCheckCode(checkCode);
    });
    meta.append(btn);
  }

  parent.append(meta);
}

export function renderHistoryList(
  list: HTMLUListElement,
  entries: HistoryEntry[],
  opts: RenderHistoryOptions,
): void {
  list.replaceChildren();
  for (const item of historyView(entries)) {
    const li = document.createElement("li");
    li.className = "history-item";

    if (item.kind === "single") {
      const main = document.createElement("div");
      main.className = "history-main";

      const modeSpan = document.createElement("span");
      modeSpan.className = "history-mode";
      modeSpan.textContent = item.modeLabel;

      const resultSpan = document.createElement("span");
      resultSpan.className = "history-result";
      resultSpan.textContent = item.result;

      main.append(modeSpan, resultSpan);
      li.append(main);
      appendMeta(li, item.at, item.checkCode, item.truncatedCheckCode, opts);
      list.append(li);
      continue;
    }

    const main = document.createElement("div");
    main.className = "history-main";

    const modeSpan = document.createElement("span");
    modeSpan.className = "history-mode";
    modeSpan.textContent = item.modeLabel;
    main.append(modeSpan);

    const raffleList = document.createElement("ul");
    raffleList.className = "history-raffle-rows";
    for (const row of item.entries) {
      const rowLi = document.createElement("li");
      rowLi.className = "history-raffle-row";

      const resultSpan = document.createElement("span");
      resultSpan.className = "history-result";
      resultSpan.textContent = row.result;
      rowLi.append(resultSpan);
      appendMeta(rowLi, row.at, row.checkCode, row.truncatedCheckCode, opts);
      raffleList.append(rowLi);
    }
    main.append(raffleList);
    li.append(main);
    list.append(li);
  }
}