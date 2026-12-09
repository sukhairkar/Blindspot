import { create } from "zustand";
import type {
  AnalyzedMove,
  AppScreen,
  EngineLine,
  ImportTab,
  ReviewAs,
  ReviewSettings,
  ToastItem,
} from "../types";
import { buildLinePreview } from "../utils/chessHelpers";

export interface ExplorationMove {
  san: string;
  uci: string;
  from: string;
  to: string;
  fenBefore: string;
  fenAfter: string;
  eval: { cp: number | null; mate: number | null } | null;
  lines: EngineLine[];
}

export interface ExplorationState {
  anchorPly: number;
  baseFen: string;
  baseEval: { cp: number | null; mate: number | null };
  moves: ExplorationMove[];
  stepIndex: number;
  isAnalyzing: boolean;
  error: string | null;
}

export type PreviewMode =
  | null
  | { type: "best" }
  | {
      type: "line";
      lineIndex: number;
      stepIndex: number;
      fens: string[];
      sans: string[];
      arrows: { from: string; to: string }[];
    };

export interface CachedLivePosition {
  eval: { cp: number | null; mate: number | null };
  lines: EngineLine[];
}

export interface RetryState {
  active: boolean;
  status: "prompt" | "success" | "wrong";
  lastTriedUci?: string;
  showHintArrow: boolean;
}

interface ReviewStoreState {
  screen: AppScreen;
  importTab: ImportTab;
  savedReview: boolean;
  currentPly: number;
  boardOrientation: "white" | "black";
  reviewAs: ReviewAs;
  keyMomentsOnly: boolean;
  isAutoplay: boolean;
  previewMode: PreviewMode;
  exploration: ExplorationState | null;
  livePositionCache: Record<string, CachedLivePosition>;
  retryState: RetryState;
  analysisProgress: {
    currentMove: number;
    totalMoves: number;
    sourceLabel: string;
  };
  settings: ReviewSettings;
  settingsOpen: boolean;
  settingsDrawerOpen: boolean;
  shortcutsOpen: boolean;
  mobileSidebarOpen: boolean;
  toasts: ToastItem[];
  errorBanner: { title: string; message: string } | null;

  // Actions
  setScreen: (screen: AppScreen) => void;
  setImportTab: (tab: ImportTab) => void;
  toggleSavedReview: () => void;
  setCurrentPly: (ply: number) => void;
  stepMove: (delta: -1 | 1, moves: AnalyzedMove[]) => void;
  goFirst: () => void;
  goLast: (totalPlies: number) => void;
  flipBoard: () => void;
  setReviewAs: (side: ReviewAs) => void;
  toggleKeyMomentsOnly: (moves?: AnalyzedMove[]) => void;
  setAutoplay: (active: boolean) => void;

  startBestPreview: () => void;
  startLinePreview: (move: AnalyzedMove, lineIndex: number) => void;
  stepLinePreview: (delta: -1 | 1) => void;
  clearPreview: () => void;

  playExplorationMove: (
    anchorPly: number,
    baseFen: string,
    baseEval: { cp: number | null; mate: number | null },
    move: Omit<ExplorationMove, "eval" | "lines">
  ) => void;
  stepExploration: (delta: -1 | 1) => void;
  jumpExploration: (index: number) => void;
  setExplorationAnalysis: (
    fen: string,
    evalResult: { cp: number | null; mate: number | null },
    lines: EngineLine[]
  ) => void;
  setExplorationError: (error: string | null) => void;
  exitExploration: () => void;
  setLivePositionAnalysis: (
    cacheKey: string,
    result: CachedLivePosition
  ) => void;

  enterRetry: () => void;
  exitRetry: () => void;
  submitRetryResult: (matched: boolean, uci: string) => void;
  revealRetryHint: () => void;

  setAnalysisProgress: (progress: {
    currentMove: number;
    totalMoves: number;
    sourceLabel: string;
  }) => void;
  updateSettings: (partial: Partial<ReviewSettings>) => void;
  setSettingsOpen: (open: boolean) => void;
  setSettingsDrawerOpen: (open: boolean) => void;
  setShortcutsOpen: (open: boolean) => void;
  setMobileSidebarOpen: (open: boolean) => void;
  setErrorBanner: (err: { title: string; message: string } | null) => void;
  addToast: (message: string, variant?: ToastItem["variant"]) => void;
  dismissToast: (id: string) => void;
}

const DEFAULT_SETTINGS: ReviewSettings = {
  depth: 16,
  multiPv: 3,
  showBestArrow: true,
  showCoachText: true,
  soundEnabled: true,
  boardTheme: "walnut",
  pieceSet: "classic",
};

const EMPTY_RETRY: RetryState = {
  active: false,
  status: "prompt",
  showHintArrow: false,
};

function matchesReviewSide(move: AnalyzedMove, reviewAs: ReviewAs): boolean {
  return move.color === reviewAs;
}

export const useReviewStore = create<ReviewStoreState>((set, get) => ({
  screen: "home",
  importTab: "pgn",
  savedReview: false,
  currentPly: 0,
  boardOrientation: "white",
  reviewAs: "w",
  keyMomentsOnly: false,
  isAutoplay: false,
  previewMode: null,
  exploration: null,
  livePositionCache: {},
  retryState: EMPTY_RETRY,
  analysisProgress: {
    currentMove: 0,
    totalMoves: 35,
    sourceLabel: "Pasted PGN",
  },
  settings: DEFAULT_SETTINGS,
  settingsOpen: false,
  settingsDrawerOpen: false,
  shortcutsOpen: false,
  mobileSidebarOpen: false,
  toasts: [],
  errorBanner: null,

  setScreen: (screen) =>
    set({
      screen,
      isAutoplay: false,
      previewMode: null,
      exploration: null,
      retryState: EMPTY_RETRY,
    }),

  setImportTab: (importTab) => set({ importTab, errorBanner: null }),

  toggleSavedReview: () => {
    const next = !get().savedReview;
    set({ savedReview: next });
    get().addToast(
      next ? "Saved game review to your library" : "Removed from saved reviews",
      next ? "success" : "info"
    );
  },

  setCurrentPly: (ply) =>
    set({
      currentPly: Math.max(0, ply),
      previewMode: null,
      exploration: null,
      retryState: EMPTY_RETRY,
    }),

  stepMove: (delta, moves) => {
    const { currentPly, keyMomentsOnly, reviewAs } = get();
    if (moves.length === 0) return;

    if (!keyMomentsOnly) {
      const next = Math.max(0, Math.min(moves.length, currentPly + delta));
      if (next !== currentPly) {
        set({
          currentPly: next,
          previewMode: null,
          exploration: null,
          retryState: EMPTY_RETRY,
        });
      }
      return;
    }

    const keyPlies = moves
      .filter((m) => m.isKeyMoment && matchesReviewSide(m, reviewAs))
      .map((m) => m.ply);

    if (keyPlies.length === 0) {
      const next = Math.max(0, Math.min(moves.length, currentPly + delta));
      set({
        currentPly: next,
        previewMode: null,
        exploration: null,
        retryState: EMPTY_RETRY,
      });
      return;
    }

    let target: number | undefined;
    if (delta > 0) {
      target = keyPlies.find((p) => p > currentPly) ?? keyPlies[keyPlies.length - 1];
    } else {
      const earlier = keyPlies.filter((p) => p < currentPly);
      target = earlier.length > 0 ? earlier[earlier.length - 1] : keyPlies[0];
    }

    if (target !== undefined) {
      set({
        currentPly: target,
        previewMode: null,
        exploration: null,
        retryState: EMPTY_RETRY,
      });
    }
  },

  goFirst: () =>
    set({
      currentPly: 0,
      isAutoplay: false,
      previewMode: null,
      exploration: null,
      retryState: EMPTY_RETRY,
    }),

  goLast: (totalPlies) =>
    set({
      currentPly: totalPlies,
      isAutoplay: false,
      previewMode: null,
      exploration: null,
      retryState: EMPTY_RETRY,
    }),

  flipBoard: () =>
    set((s) => ({
      boardOrientation: s.boardOrientation === "white" ? "black" : "white",
    })),

  setReviewAs: (reviewAs) =>
    set({
      reviewAs,
      boardOrientation: reviewAs === "b" ? "black" : "white",
    }),

  toggleKeyMomentsOnly: (moves) => {
    const next = !get().keyMomentsOnly;
    if (next && moves && moves.length > 0) {
      const { currentPly, reviewAs } = get();
      const currentMove = moves[currentPly - 1];
      const isAlreadyOnKey =
        currentMove?.isKeyMoment && matchesReviewSide(currentMove, reviewAs);
      if (!isAlreadyOnKey) {
        const firstKey =
          moves.find((m) => m.isKeyMoment && m.ply >= currentPly && matchesReviewSide(m, reviewAs)) ??
          moves.find((m) => m.isKeyMoment && matchesReviewSide(m, reviewAs));
        if (firstKey) {
          set({
            keyMomentsOnly: true,
            currentPly: firstKey.ply,
            isAutoplay: false,
            previewMode: null,
            exploration: null,
            retryState: EMPTY_RETRY,
          });
          return;
        }
      }
    }
    set({ keyMomentsOnly: next, isAutoplay: false });
  },

  setAutoplay: (isAutoplay) =>
    set((s) => ({
      isAutoplay,
      previewMode: null,
      exploration: isAutoplay ? null : s.exploration,
      retryState: EMPTY_RETRY,
    })),

  startBestPreview: () =>
    set({
      isAutoplay: false,
      retryState: EMPTY_RETRY,
      exploration: null,
      previewMode: { type: "best" },
    }),

  startLinePreview: (move, lineIndex) => {
    const line = move.lines[lineIndex];
    if (!line) return;
    const { fens, sans, arrows } = buildLinePreview(move.fenBefore, line);
    if (fens.length === 0) return;
    set({
      isAutoplay: false,
      retryState: EMPTY_RETRY,
      exploration: null,
      previewMode: {
        type: "line",
        lineIndex,
        stepIndex: 0,
        fens,
        sans,
        arrows,
      },
    });
  },

  stepLinePreview: (delta) =>
    set((s) => {
      if (s.previewMode?.type !== "line") return s;
      const nextStep = Math.max(
        0,
        Math.min(s.previewMode.fens.length - 1, s.previewMode.stepIndex + delta)
      );
      return {
        previewMode: {
          ...s.previewMode,
          stepIndex: nextStep,
        },
      };
    }),

  clearPreview: () => set({ previewMode: null }),

  playExplorationMove: (anchorPly, baseFen, baseEval, move) =>
    set((s) => {
      const existing = s.exploration;
      const prefix = existing
        ? existing.moves.slice(0, existing.stepIndex + 1)
        : [];
      const multiPv = Math.max(3, s.settings.multiPv);
      const cacheKey = `${move.fenAfter}|d${s.settings.depth}|pv${multiPv}`;
      const cached = s.livePositionCache[cacheKey];
      const nextMove: ExplorationMove = {
        ...move,
        eval: cached ? cached.eval : null,
        lines: cached ? cached.lines : [],
      };
      const nextMoves = [...prefix, nextMove];
      return {
        isAutoplay: false,
        previewMode: null,
        retryState: EMPTY_RETRY,
        exploration: {
          anchorPly: existing ? existing.anchorPly : anchorPly,
          baseFen: existing ? existing.baseFen : baseFen,
          baseEval: existing ? existing.baseEval : baseEval,
          moves: nextMoves,
          stepIndex: nextMoves.length - 1,
          isAnalyzing: !cached,
          error: null,
        },
      };
    }),

  stepExploration: (delta) =>
    set((s) => {
      const exp = s.exploration;
      if (!exp) return s;
      if (delta < 0) {
        if (exp.stepIndex <= 0) {
          return { exploration: null };
        }
        const nextStep = exp.stepIndex - 1;
        const target = exp.moves[nextStep];
        return {
          exploration: {
            ...exp,
            stepIndex: nextStep,
            isAnalyzing: target ? target.eval === null : false,
            error: null,
          },
        };
      }
      if (exp.stepIndex < exp.moves.length - 1) {
        const nextStep = exp.stepIndex + 1;
        const target = exp.moves[nextStep];
        return {
          exploration: {
            ...exp,
            stepIndex: nextStep,
            isAnalyzing: target ? target.eval === null : false,
            error: null,
          },
        };
      }
      return s;
    }),

  jumpExploration: (index) =>
    set((s) => {
      const exp = s.exploration;
      if (!exp) return s;
      if (index < 0) {
        return { exploration: null };
      }
      const nextStep = Math.max(0, Math.min(exp.moves.length - 1, index));
      const target = exp.moves[nextStep];
      return {
        exploration: {
          ...exp,
          stepIndex: nextStep,
          isAnalyzing: target ? target.eval === null : false,
          error: null,
        },
      };
    }),

  setExplorationAnalysis: (fen, evalResult, lines) =>
    set((s) => {
      const exp = s.exploration;
      if (!exp) return s;
      let updated = false;
      const nextMoves = exp.moves.map((m) => {
        if (m.fenAfter === fen) {
          updated = true;
          return { ...m, eval: evalResult, lines };
        }
        return m;
      });
      if (!updated) return s;
      const activeMove = nextMoves[exp.stepIndex];
      return {
        exploration: {
          ...exp,
          moves: nextMoves,
          isAnalyzing: activeMove ? activeMove.eval === null : false,
          error: null,
        },
      };
    }),

  setExplorationError: (error) =>
    set((s) => {
      if (!s.exploration) return s;
      return {
        exploration: {
          ...s.exploration,
          isAnalyzing: false,
          error,
        },
      };
    }),

  exitExploration: () => set({ exploration: null }),

  setLivePositionAnalysis: (cacheKey, result) =>
    set((s) => ({
      livePositionCache: {
        ...s.livePositionCache,
        [cacheKey]: result,
      },
    })),

  enterRetry: () =>
    set({
      isAutoplay: false,
      previewMode: null,
      exploration: null,
      retryState: {
        active: true,
        status: "prompt",
        showHintArrow: false,
      },
    }),

  exitRetry: () => set({ retryState: EMPTY_RETRY }),

  submitRetryResult: (matched, uci) =>
    set({
      retryState: {
        active: true,
        status: matched ? "success" : "wrong",
        lastTriedUci: uci,
        showHintArrow: false,
      },
    }),

  revealRetryHint: () =>
    set((s) => ({
      retryState: {
        ...s.retryState,
        showHintArrow: true,
      },
    })),

  setAnalysisProgress: (analysisProgress) => set({ analysisProgress }),

  updateSettings: (partial) =>
    set((s) => ({ settings: { ...s.settings, ...partial } })),

  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
  setSettingsDrawerOpen: (settingsDrawerOpen) => set({ settingsDrawerOpen }),
  setShortcutsOpen: (shortcutsOpen) => set({ shortcutsOpen }),
  setMobileSidebarOpen: (mobileSidebarOpen) => set({ mobileSidebarOpen }),
  setErrorBanner: (errorBanner) => set({ errorBanner }),

  addToast: (message, variant = "info") => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, message, variant }] }));
    setTimeout(() => {
      get().dismissToast(id);
    }, 3200);
  },

  dismissToast: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
