import { ChevronLeft, ChevronRight, Undo2, Cpu, Loader2, GitBranch } from "lucide-react";
import type { AnalyzedMove, EngineLine } from "../types";
import { useReviewStore } from "../store/useReviewStore";
import { buildLiveCacheKey } from "../hooks/useLiveExploration";
import {
  STARTING_FEN,
  TOP_LINE_RANK_STYLES,
  formatEval,
  playMoveSound,
  playSanFromFen,
} from "../utils/chessHelpers";

interface EngineLinesProps {
  move: AnalyzedMove | undefined;
}

export function EngineLines({ move }: EngineLinesProps) {
  const settings = useReviewStore((s) => s.settings);
  const previewMode = useReviewStore((s) => s.previewMode);
  const exploration = useReviewStore((s) => s.exploration);
  const livePositionCache = useReviewStore((s) => s.livePositionCache);
  const currentPly = useReviewStore((s) => s.currentPly);
  const startLinePreview = useReviewStore((s) => s.startLinePreview);
  const stepLinePreview = useReviewStore((s) => s.stepLinePreview);
  const clearPreview = useReviewStore((s) => s.clearPreview);
  const playExplorationMove = useReviewStore((s) => s.playExplorationMove);

  const effectiveMultiPv = Math.max(3, settings.multiPv);

  const branchIntoExploration = (
    targetFen: string,
    baseEval: { cp: number | null; mate: number | null },
    firstSan: string | undefined
  ) => {
    const played = playSanFromFen(targetFen, firstSan);
    if (!played) return;
    playMoveSound(
      played.captured ? "capture" : "move",
      settings.soundEnabled
    );
    playExplorationMove(currentPly, targetFen, baseEval, played);
  };

  if (exploration) {
    const activeMove = exploration.moves[exploration.stepIndex];
    const visibleLines = (activeMove?.lines ?? []).slice(0, effectiveMultiPv);

    return (
      <section
        aria-label="Live exploration engine lines"
        className="rounded-xl bg-canvas/55 border border-border-subtle overflow-hidden"
      >
        <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-border-subtle bg-surface-elevated/40">
          <div className="flex items-center gap-2 text-xs font-medium text-ink-secondary">
            <Cpu className="w-3.5 h-3.5 text-brass" />
            <span>Top {Math.max(3, visibleLines.length)} What-If lines (depth {settings.depth})</span>
          </div>
          {exploration.isAnalyzing && (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-accent" />
          )}
        </div>

        {visibleLines.length === 0 ? (
          <div className="px-3 py-2.5 text-xs text-ink-muted">
            {exploration.isAnalyzing
              ? "Calculating top 3 continuations for this position..."
              : "No legal continuations available."}
          </div>
        ) : (
          <div className="divide-y divide-border-subtle/50">
            {visibleLines.map((line, idx) => {
              const evalLabel = formatEval(line.evalCp, line.mate);
              const isPositive =
                line.mate !== null ? line.mate > 0 : (line.evalCp ?? 0) >= 0;
              const rankStyle =
                TOP_LINE_RANK_STYLES[idx] ?? TOP_LINE_RANK_STYLES[2];
              return (
                <button
                  key={line.rank}
                  type="button"
                  onClick={() =>
                    activeMove &&
                    branchIntoExploration(
                      activeMove.fenAfter,
                      activeMove.eval ?? exploration.baseEval,
                      line.san[0]
                    )
                  }
                  className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-surface-elevated/70 transition-colors"
                >
                  <span
                    className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${rankStyle.badge}`}
                  >
                    #{line.rank}
                  </span>

                  <span
                    className={`font-mono text-[11px] font-bold px-1.5 py-0.5 rounded min-w-[46px] text-center tabular-nums shrink-0 ${
                      isPositive
                        ? "bg-eval-white text-canvas"
                        : "bg-eval-black text-ink-primary border border-border-strong"
                    }`}
                  >
                    {evalLabel}
                  </span>

                  <span className="font-mono text-xs text-ink-primary truncate flex-1">
                    {line.san.join(" ")}
                  </span>

                  <span className="text-[11px] font-medium text-ink-muted shrink-0">
                    Play
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  // Starting position (ply 0): show live top-3 opening continuations
  if (!move) {
    const startCacheKey = buildLiveCacheKey(
      STARTING_FEN,
      settings.depth,
      effectiveMultiPv
    );
    const startData = livePositionCache[startCacheKey];
    const startLines: EngineLine[] = (startData?.lines ?? []).slice(0, effectiveMultiPv);

    return (
      <section
        aria-label="Top starting moves"
        className="rounded-xl bg-canvas/55 border border-border-subtle overflow-hidden"
      >
        <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-border-subtle bg-surface-elevated/40">
          <div className="flex items-center gap-2 text-xs font-medium text-ink-secondary">
            <Cpu className="w-3.5 h-3.5 text-accent" />
            <span>Top 3 opening moves (depth {settings.depth})</span>
          </div>
          {!startData && <Loader2 className="w-3.5 h-3.5 animate-spin text-accent" />}
        </div>

        {startLines.length === 0 ? (
          <div className="px-3 py-2.5 text-xs text-ink-muted">
            Calculating top 3 opening lines, or move any piece on the board to explore.
          </div>
        ) : (
          <div className="divide-y divide-border-subtle/50">
            {startLines.map((line, idx) => {
              const evalLabel = formatEval(line.evalCp, line.mate);
              const isPositive =
                line.mate !== null ? line.mate > 0 : (line.evalCp ?? 0) >= 0;
              const rankStyle =
                TOP_LINE_RANK_STYLES[idx] ?? TOP_LINE_RANK_STYLES[2];
              return (
                <button
                  key={line.rank}
                  type="button"
                  onClick={() =>
                    branchIntoExploration(
                      STARTING_FEN,
                      startData?.eval ?? { cp: 20, mate: null },
                      line.san[0]
                    )
                  }
                  className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-surface-elevated/70 transition-colors"
                >
                  <span
                    className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${rankStyle.badge}`}
                  >
                    #{line.rank}
                  </span>
                  <span
                    className={`font-mono text-[11px] font-bold px-1.5 py-0.5 rounded min-w-[46px] text-center tabular-nums shrink-0 ${
                      isPositive
                        ? "bg-eval-white text-canvas"
                        : "bg-eval-black text-ink-primary border border-border-strong"
                    }`}
                  >
                    {evalLabel}
                  </span>
                  <span className="font-mono text-xs text-ink-primary truncate flex-1">
                    {line.san.join(" ")}
                  </span>
                  <span className="text-[11px] font-medium text-ink-muted shrink-0">
                    Explore
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  const visibleLines = move.lines.slice(0, settings.multiPv);
  const activeLinePreview =
    previewMode?.type === "line" ? previewMode : null;
  const previewFen = activeLinePreview
    ? activeLinePreview.fens[activeLinePreview.stepIndex]
    : null;
  const previewLiveData = previewFen
    ? livePositionCache[
        buildLiveCacheKey(previewFen, settings.depth, effectiveMultiPv)
      ]
    : undefined;

  return (
    <section
      aria-label="Top engine lines"
      className="rounded-xl bg-canvas/55 border border-border-subtle overflow-hidden"
    >
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-border-subtle bg-surface-elevated/40">
        <div className="flex items-center gap-2 text-xs font-medium text-ink-secondary">
          <Cpu className="w-3.5 h-3.5 text-accent" />
          <span>Engine lines (depth {settings.depth})</span>
        </div>

        {activeLinePreview && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => stepLinePreview(-1)}
              disabled={activeLinePreview.stepIndex <= 0}
              className="p-1 rounded-md bg-surface-elevated hover:bg-surface-hover disabled:opacity-40 text-ink-primary"
              aria-label="Previous preview move"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => stepLinePreview(1)}
              disabled={
                activeLinePreview.stepIndex >= activeLinePreview.fens.length - 1
              }
              className="p-1 rounded-md bg-surface-elevated hover:bg-surface-hover disabled:opacity-40 text-ink-primary"
              aria-label="Next preview move"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={clearPreview}
              className="inline-flex items-center gap-1 rounded-md bg-cls-great/20 border border-cls-great/50 px-2 py-0.5 text-[11px] font-semibold text-ink-primary"
            >
              <Undo2 className="w-3 h-3 text-cls-great" />
              <span>Back to game</span>
            </button>
          </div>
        )}
      </div>

      <div className="divide-y divide-border-subtle/50">
        {visibleLines.map((line, idx) => {
          const evalLabel = formatEval(line.evalCp, line.mate);
          const isPositive =
            line.mate !== null ? line.mate > 0 : (line.evalCp ?? 0) >= 0;
          const isPreviewingThis = activeLinePreview?.lineIndex === idx;
          const rankStyle =
            TOP_LINE_RANK_STYLES[idx] ?? TOP_LINE_RANK_STYLES[2];

          return (
            <button
              key={line.rank}
              type="button"
              onClick={() =>
                isPreviewingThis ? clearPreview() : startLinePreview(move, idx)
              }
              aria-pressed={isPreviewingThis}
              className={`w-full flex items-center gap-2 px-3 py-2 text-left transition-colors ${
                isPreviewingThis
                  ? "bg-cls-great/14"
                  : "hover:bg-surface-elevated/70"
              }`}
            >
              <span
                className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${rankStyle.badge}`}
              >
                #{line.rank}
              </span>

              <span
                className={`font-mono text-[11px] font-bold px-1.5 py-0.5 rounded min-w-[46px] text-center tabular-nums shrink-0 ${
                  isPositive
                    ? "bg-eval-white text-canvas"
                    : "bg-eval-black text-ink-primary border border-border-strong"
                }`}
              >
                {evalLabel}
              </span>

              <span className="font-mono text-xs text-ink-primary truncate flex-1">
                {line.san.join(" ")}
              </span>

              <span className="text-[11px] font-medium text-ink-muted shrink-0">
                {isPreviewingThis ? "Exit" : "Preview"}
              </span>
            </button>
          );
        })}
      </div>

      {/* Live top-3 responses from the currently previewed line position */}
      {activeLinePreview && previewFen && (
        <div className="border-t border-border-subtle bg-surface-elevated/35 p-2.5 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-ink-secondary">
            <span className="inline-flex items-center gap-1.5">
              <GitBranch className="w-3 h-3 text-brass" />
              <span>Top 3 What-If responses from preview</span>
            </span>
            {!previewLiveData && (
              <Loader2 className="w-3 h-3 animate-spin text-accent" />
            )}
          </div>

          {previewLiveData && previewLiveData.lines.length > 0 ? (
            <div className="space-y-1">
              {previewLiveData.lines.slice(0, 3).map((line, idx) => {
                const rankStyle =
                  TOP_LINE_RANK_STYLES[idx] ?? TOP_LINE_RANK_STYLES[2];
                return (
                  <button
                    key={line.rank}
                    type="button"
                    onClick={() =>
                      branchIntoExploration(
                        previewFen,
                        previewLiveData.eval,
                        line.san[0]
                      )
                    }
                    className="w-full flex items-center gap-2 rounded-lg bg-canvas/70 hover:bg-surface-hover border border-border-subtle px-2 py-1 text-left transition-colors"
                  >
                    <span
                      className={`font-mono text-[10px] font-bold px-1 py-0.5 rounded border shrink-0 ${rankStyle.badge}`}
                    >
                      #{line.rank}
                    </span>
                    <span className="font-mono text-xs font-semibold text-ink-primary shrink-0">
                      {line.san[0]}
                    </span>
                    <span className="font-mono text-[11px] text-ink-muted truncate flex-1">
                      {line.san.slice(1, 4).join(" ")}
                    </span>
                    <span className="font-mono text-[11px] text-ink-secondary tabular-nums shrink-0">
                      {formatEval(line.evalCp, line.mate)}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="text-[11px] text-ink-muted">
              Evaluating top 3 continuations for this preview step...
            </div>
          )}
        </div>
      )}
    </section>
  );
}
