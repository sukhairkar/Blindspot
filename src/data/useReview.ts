import { useState, useCallback } from "react";
import { Chess } from "chess.js";
import { SAMPLE_REVIEW } from "../mock/sampleReview";
import { analyzePgnGame } from "../state/reviewService";
import type { GameReview, RecentGameEntry } from "../types";
import type {
  AnalysisDepth,
  AnalysisProgress,
  MultiPvCount,
} from "../types/backend";

const RECENT_STORAGE_KEY = "blindspot_recent_games_v1";
const MAX_RECENT_GAMES = 8;

const DEFAULT_RECENT_ENTRY: RecentGameEntry = {
  id: "sample-italian-game",
  sourceLabel: "Featured Italian Game",
  createdAt: "Sample",
  review: SAMPLE_REVIEW,
};

function readStoredRecentGames(): RecentGameEntry[] {
  if (typeof window === "undefined") return [DEFAULT_RECENT_ENTRY];
  try {
    const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [DEFAULT_RECENT_ENTRY];
    const parsed = JSON.parse(raw) as RecentGameEntry[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [DEFAULT_RECENT_ENTRY];
    }
    return parsed;
  } catch {
    return [DEFAULT_RECENT_ENTRY];
  }
}

function persistRecentGames(entries: RecentGameEntry[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      RECENT_STORAGE_KEY,
      JSON.stringify(entries.slice(0, MAX_RECENT_GAMES))
    );
  } catch {
    // Ignore storage quota issues cleanly
  }
}

export interface LoadReviewOptions {
  depth?: AnalysisDepth;
  multiPv?: MultiPvCount;
  signal?: AbortSignal;
  onProgress?: (progress: AnalysisProgress) => void;
  sourceLabel?: string;
}

export interface UseReviewResult {
  review: GameReview;
  isMock: boolean;
  recentGames: RecentGameEntry[];
  activeGameId: string;
  selectRecentGame: (id: string) => void;
  validatePgn: (pgn: string) => { valid: boolean; totalPlies: number; error?: string };
  loadReviewForPgn: (
    pgn: string,
    options?: LoadReviewOptions
  ) => Promise<GameReview>;
}

/**
 * Data access hook for GameReview wired to the Stockfish WASM + classification pipeline.
 */
export function useReview(): UseReviewResult {
  const [recentGames, setRecentGames] = useState<RecentGameEntry[]>(() =>
    readStoredRecentGames()
  );
  const [activeGameId, setActiveGameId] = useState<string>(
    () => readStoredRecentGames()[0]?.id ?? DEFAULT_RECENT_ENTRY.id
  );
  const [review, setReview] = useState<GameReview>(
    () => readStoredRecentGames()[0]?.review ?? SAMPLE_REVIEW
  );
  const [isMock, setIsMock] = useState(
    () => (readStoredRecentGames()[0]?.id ?? DEFAULT_RECENT_ENTRY.id) === DEFAULT_RECENT_ENTRY.id
  );

  const validatePgn = useCallback((pgn: string) => {
    const trimmed = pgn.trim();
    if (!trimmed) {
      return {
        valid: false,
        totalPlies: 0,
        error: "Paste a PGN or upload a .pgn file before starting analysis.",
      };
    }

    try {
      const parser = new Chess();
      parser.loadPgn(trimmed);
      const history = parser.history();
      if (history.length === 0) {
        return {
          valid: false,
          totalPlies: 0,
          error: "No legal chess moves were found in that PGN.",
        };
      }
      return { valid: true, totalPlies: history.length };
    } catch {
      return {
        valid: false,
        totalPlies: 0,
        error:
          "Invalid PGN syntax. Check that move numbers and SAN notation (e.g. 1. e4 e5) are formatted correctly.",
      };
    }
  }, []);

  const selectRecentGame = useCallback(
    (id: string) => {
      const found = recentGames.find((g) => g.id === id);
      if (!found) return;
      setActiveGameId(found.id);
      setReview(found.review);
      setIsMock(found.id === DEFAULT_RECENT_ENTRY.id);
    },
    [recentGames]
  );

  const loadReviewForPgn = useCallback(
    async (pgn: string, options: LoadReviewOptions = {}) => {
      const analyzed = await analyzePgnGame(pgn, options);
      const newEntry: RecentGameEntry = {
        id: `game-${Date.now()}`,
        sourceLabel:
          options.sourceLabel ??
          `${analyzed.white.name} vs ${analyzed.black.name}`,
        createdAt: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        review: analyzed,
      };

      setRecentGames((prev) => {
        const filtered = prev.filter(
          (item) =>
            !(
              item.review.white.name === analyzed.white.name &&
              item.review.black.name === analyzed.black.name &&
              item.review.moves.length === analyzed.moves.length &&
              item.review.result === analyzed.result
            )
        );
        const next = [newEntry, ...filtered].slice(0, MAX_RECENT_GAMES);
        persistRecentGames(next);
        return next;
      });

      setActiveGameId(newEntry.id);
      setReview(analyzed);
      setIsMock(false);
      return analyzed;
    },
    []
  );

  return {
    review,
    isMock,
    recentGames,
    activeGameId,
    selectRecentGame,
    validatePgn,
    loadReviewForPgn,
  };
}
