import { useEffect, useState } from "react";
import { Chess } from "chess.js";
import { create } from "zustand";
import type { EngineLine, GameReview } from "@/types";
import type { MultiPvCount } from "@/types/backend";
import { SAMPLE_PGN } from "@/mock/samplePgn";
import {
  analyzePgnGame,
  evaluatePositionLive,
} from "@/state/reviewService";
import { useApp } from "@/store/app";

function validatePgnQuick(pgn: string): number {
  const c = new Chess();
  c.loadPgn(pgn.trim());
  const moves = c.history();
  if (moves.length === 0) throw new Error("No moves found in this PGN.");
  return moves.length;
}

export type RecentGame = {
  id: string;
  title: string;
  result: string;
  pgn: string;
  sample: boolean;
};

type ReviewState = {
  status: "idle" | "analyzing" | "ready" | "error";
  review: GameReview | null;
  reviewId: string | null;
  pgn: string | null;
  progress: { done: number; total: number };
  error: string | null;
  recents: RecentGame[];
  saved: string[];
  analyzeSample: () => void;
  analyzePgn: (pgn: string) => boolean;
  openRecent: (id: string) => void;
  cancel: () => void;
  toggleSaved: () => void;
  clearError: () => void;
};

let runToken = 0;
let activeAbortController: AbortController | null = null;

const liveLineCache = new Map<string, EngineLine[]>();
const MAX_LIVE_CACHE = 300;

function cacheLiveLines(key: string, lines: EngineLine[]): void {
  if (liveLineCache.size >= MAX_LIVE_CACHE) {
    const oldest = liveLineCache.keys().next().value;
    if (oldest !== undefined) liveLineCache.delete(oldest);
  }
  liveLineCache.set(key, lines);
}

export const useReviewStore = create<ReviewState>((set, get) => {
  async function runStockfishAnalysis(pgn: string, totalPlies: number, sample: boolean) {
    activeAbortController?.abort();
    const controller = new AbortController();
    activeAbortController = controller;
    const token = ++runToken;

    const { lines, depth } = useApp.getState().settings;
    const clampedMultiPv = Math.max(1, Math.min(5, lines)) as MultiPvCount;

    set({
      status: "analyzing",
      progress: { done: 0, total: Math.max(1, totalPlies) },
      error: null,
    });

    try {
      const review = await analyzePgnGame(pgn, {
        depth,
        multiPv: clampedMultiPv,
        signal: controller.signal,
        onProgress: (p) => {
          if (token !== runToken || controller.signal.aborted) return;
          set({
            progress: {
              done: p.currentMove,
              total: Math.max(1, p.totalMoves),
            },
          });
        },
      });

      if (token !== runToken || controller.signal.aborted) return;
      activeAbortController = null;

      const id = `g${Date.now()}`;
      const title = `${review.white.name} vs ${review.black.name}`;
      const recents = [
        { id, title, result: review.result, pgn, sample },
        ...get().recents.filter((r) => r.pgn !== pgn),
      ].slice(0, 6);

      set({
        status: "ready",
        review,
        reviewId: id,
        pgn,
        progress: { done: review.moves.length, total: Math.max(1, review.moves.length) },
        recents,
      });
    } catch (e) {
      if (token !== runToken || controller.signal.aborted) return;
      if (e instanceof Error && e.name === "AbortError") return;
      activeAbortController = null;
      set({
        status: "error",
        error: e instanceof Error ? e.message : "Engine analysis failed.",
      });
    }
  }

  return {
    status: "idle",
    review: null,
    reviewId: null,
    pgn: null,
    progress: { done: 0, total: 0 },
    error: null,
    recents: [],
    saved: [],

    analyzeSample: () => {
      try {
        const count = validatePgnQuick(SAMPLE_PGN);
        void runStockfishAnalysis(SAMPLE_PGN, count, true);
      } catch {
        void runStockfishAnalysis(SAMPLE_PGN, 70, true);
      }
    },

    analyzePgn: (pgn) => {
      try {
        const count = validatePgnQuick(pgn);
        void runStockfishAnalysis(pgn, count, false);
        return true;
      } catch (e) {
        const detail = e instanceof Error ? e.message : "";
        set({
          error: `That PGN couldn't be read. Check that it's a complete game. ${detail}`.trim(),
        });
        return false;
      }
    },

    openRecent: (id) => {
      const r = get().recents.find((x) => x.id === id);
      if (!r) return;
      if (r.sample) get().analyzeSample();
      else get().analyzePgn(r.pgn);
    },

    cancel: () => {
      runToken++;
      activeAbortController?.abort();
      activeAbortController = null;
      set({
        status: get().review ? "ready" : "idle",
        progress: { done: 0, total: 0 },
      });
    },

    toggleSaved: () => {
      const id = get().reviewId;
      if (!id) return;
      const saved = get().saved;
      set({
        saved: saved.includes(id)
          ? saved.filter((s) => s !== id)
          : [...saved, id],
      });
    },

    clearError: () => set({ error: null }),
  };
});

/** Synchronous cached lines helper. */
export function getLines(fen: string, lines: number, depth: number): EngineLine[] {
  const key = `${fen}|d${depth}|pv${lines}`;
  return liveLineCache.get(key) ?? [];
}

/**
 * Live Stockfish MultiPV lines for any position (What-If exploration, line previews,
 * and final position). Caches by FEN + depth + line count and aborts stale calls.
 */
export function useEngineLines(
  fen: string | null,
  count?: number
): EngineLine[] | null {
  const linesSetting = useApp((s) => s.settings.lines);
  const depth = useApp((s) => s.settings.depth);
  const n = Math.max(1, Math.min(5, count ?? linesSetting)) as MultiPvCount;
  const cacheKey = fen ? `${fen}|d${depth}|pv${n}` : null;
  const cached = cacheKey ? liveLineCache.get(cacheKey) : undefined;

  const [state, setState] = useState<{ key: string; lines: EngineLine[] } | null>(
    null
  );

  useEffect(() => {
    if (!fen || !cacheKey) return;
    if (liveLineCache.has(cacheKey)) return;

    const controller = new AbortController();

    evaluatePositionLive(fen, {
      depth,
      multiPv: n,
      movetimeMs: 650,
      signal: controller.signal,
    })
      .then((res) => {
        if (controller.signal.aborted) return;
        cacheLiveLines(cacheKey, res.lines);
        setState({ key: cacheKey, lines: res.lines });
      })
      .catch(() => {
        if (controller.signal.aborted) return;
      });

    return () => {
      controller.abort();
    };
  }, [fen, cacheKey, n, depth]);

  if (!fen || !cacheKey) return null;
  if (cached) return cached;
  return state?.key === cacheKey ? state.lines : null;
}

export function useReview() {
  return useReviewStore();
}

/** Evaluation shown for a live (What-If / preview) position. */
export function evalFromLines(
  lines: EngineLine[] | null,
  fen: string
): { cp: number | null; mate: number | null } | null {
  if (lines === null) return null;
  const top = lines[0];
  if (top) return { cp: top.evalCp, mate: top.mate };
  try {
    const c = new Chess(fen);
    if (c.isCheckmate()) return { cp: null, mate: c.turn() === "w" ? -1 : 1 };
  } catch {
    // Ignore invalid FEN
  }
  return { cp: 0, mate: null };
}

/** Terminal evaluation helper. */
export function getEval(fen: string) {
  try {
    const c = new Chess(fen);
    if (c.isCheckmate()) return { cp: null, mate: c.turn() === "w" ? -1 : 1 };
  } catch {
    // Ignore invalid FEN
  }
  return { cp: 0, mate: null };
}
