import type { HistoryMode } from "./history";
import { COPY } from "./copy";

export type ModeView = {
  result: string;
  signed: boolean;
  hash: string | null;
  visual: string;
  unsigned: boolean;
};

export function emptyModeView(): ModeView {
  return {
    result: COPY.emptyResult,
    signed: false,
    hash: null,
    visual: "",
    unsigned: false,
  };
}

export function createModeViewStore(): {
  get(mode: HistoryMode): ModeView;
  save(mode: HistoryMode, view: ModeView): void;
  clear(mode: HistoryMode): void;
} {
  const views = new Map<HistoryMode, ModeView>();
  return {
    get(mode) {
      return views.get(mode) ?? emptyModeView();
    },
    save(mode, view) {
      views.set(mode, { ...view });
    },
    clear(mode) {
      views.delete(mode);
    },
  };
}
