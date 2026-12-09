import { useEffect } from "react";
import { evaluatePositionLive } from "../state/reviewService";
import { useReviewStore } from "../store/useReviewStore";
import type { MultiPvCount } from "../types/backend";
import { STARTING_FEN } from "../utils/chessHelpers";

export function buildLiveCacheKey(
  fen: string,
  depth: number,
  multiPv: number
): string {
  return `${fen}|d${depth}|pv${multiPv}`;
}

/**
 * Automatically runs live Stockfish MultiPV (>= 3) analysis whenever the user
 * enters a "what-if" exploration branch, previews a line step, or inspects
 * the starting position (ply 0), caching results by FEN + depth + multiPv.
 */
export function useLiveExploration(): void {
  const screen = useReviewStore((s) => s.screen);
  const currentPly = useReviewStore((s) => s.currentPly);
  const exploration = useReviewStore((s) => s.exploration);
  const previewMode = useReviewStore((s) => s.previewMode);
  const retryActive = useReviewStore((s) => s.retryState.active);
  const settings = useReviewStore((s) => s.settings);
  const livePositionCache = useReviewStore((s) => s.livePositionCache);
  const setExplorationAnalysis = useReviewStore((s) => s.setExplorationAnalysis);
  const setExplorationError = useReviewStore((s) => s.setExplorationError);
  const setLivePositionAnalysis = useReviewStore((s) => s.setLivePositionAnalysis);

  const effectiveMultiPv = Math.max(3, settings.multiPv) as MultiPvCount;
  const activeExpMove = exploration
    ? exploration.moves[exploration.stepIndex]
    : undefined;

  let targetFen: string | null = null;
  let isExplorationTarget = false;

  if (screen === "review" && !retryActive) {
    if (activeExpMove && activeExpMove.eval === null) {
      targetFen = activeExpMove.fenAfter;
      isExplorationTarget = true;
    } else if (!exploration && previewMode?.type === "line") {
      targetFen = previewMode.fens[previewMode.stepIndex] ?? null;
    } else if (!exploration && !previewMode && currentPly === 0) {
      targetFen = STARTING_FEN;
    }
  }

  useEffect(() => {
    if (!targetFen) return;

    const cacheKey = buildLiveCacheKey(targetFen, settings.depth, effectiveMultiPv);
    const cached = livePositionCache[cacheKey];
    if (cached) {
      if (isExplorationTarget) {
        setExplorationAnalysis(targetFen, cached.eval, cached.lines);
      }
      return;
    }

    const controller = new AbortController();

    evaluatePositionLive(targetFen, {
      depth: settings.depth,
      multiPv: effectiveMultiPv,
      movetimeMs: 750,
      signal: controller.signal,
    })
      .then((res) => {
        if (controller.signal.aborted) return;
        setLivePositionAnalysis(cacheKey, res);
        if (isExplorationTarget) {
          setExplorationAnalysis(targetFen, res.eval, res.lines);
        }
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (err instanceof Error && err.name === "AbortError") return;
        if (isExplorationTarget) {
          setExplorationError(
            err instanceof Error
              ? err.message
              : "Live engine evaluation failed for this variation."
          );
        }
      });

    return () => {
      controller.abort();
    };
  }, [
    targetFen,
    isExplorationTarget,
    settings.depth,
    effectiveMultiPv,
    livePositionCache,
    setExplorationAnalysis,
    setExplorationError,
    setLivePositionAnalysis,
  ]);
}
