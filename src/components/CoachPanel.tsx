import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Eye,
  GitBranch,
  Loader2,
  RotateCcw,
  Undo2,
} from "lucide-react";
import type { AnalyzedMove, Classification } from "../types";
import { useReviewStore } from "../store/useReviewStore";
import {
  CLASSIFICATION_META,
  ClassificationIcon,
} from "../icons/ClassificationIcon";
import { CoachCard } from "./CoachCard";
import { RetryPanel } from "./RetryPanel";
import {
  TOP_LINE_RANK_STYLES,
  formatEval,
  getActiveOpeningName,
  playMoveSound,
  playSanFromFen,
} from "../utils/chessHelpers";

interface CoachPanelProps {
  moves: AnalyzedMove[];
  coachSummary: string;
  onNextMove: () => void;
}

const ERROR_CLASSES: Set<Classification> = new Set([
  "inaccuracy",
  "mistake",
  "miss",
  "blunder",
]);

export function CoachPanel({
  moves,
  coachSummary,
  onNextMove,
}: CoachPanelProps) {
  const currentPly = useReviewStore((s) => s.currentPly);
  const settings = useReviewStore((s) => s.settings);
  const previewMode = useReviewStore((s) => s.previewMode);
  const exploration = useReviewStore((s) => s.exploration);
  const retryState = useReviewStore((s) => s.retryState);
  const startBestPreview = useReviewStore((s) => s.startBestPreview);
  const clearPreview = useReviewStore((s) => s.clearPreview);
  const enterRetry = useReviewStore((s) => s.enterRetry);
  const playExplorationMove = useReviewStore((s) => s.playExplorationMove);
  const stepExploration = useReviewStore((s) => s.stepExploration);
  const jumpExploration = useReviewStore((s) => s.jumpExploration);
  const exitExploration = useReviewStore((s) => s.exitExploration);

  const currentMove = currentPly > 0 ? moves[currentPly - 1] : undefined;
  const activeOpening = getActiveOpeningName(moves, currentPly);

  if (exploration) {
    const activeExpMove = exploration.moves[exploration.stepIndex];
    const displayEval = activeExpMove?.eval ?? exploration.baseEval;
    const expEvalText = formatEval(displayEval.cp, displayEval.mate);
    const whiteAdv =
      displayEval.mate !== null
        ? displayEval.mate > 0
        : (displayEval.cp ?? 0) >= 0;

    return (
      <div
        role="region"
        aria-label="What-if exploration"
        className="rounded-xl border border-brass/50 bg-surface-elevated/85 p-3.5 space-y-3 animate-panel-enter"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <GitBranch className="w-4 h-4 text-brass shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-ink-primary truncate">
                What-if Exploration
              </h3>
              <p className="text-[11px] text-ink-muted truncate">
                Branched from{" "}
                {exploration.anchorPly === 0
                  ? "Starting Position"
                  : `ply ${exploration.anchorPly}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {exploration.isAnalyzing ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-canvas border border-border-subtle px-2 py-1 text-[11px] font-mono text-ink-secondary">
                <Loader2 className="w-3 h-3 animate-spin text-accent" />
                <span>Eval...</span>
              </span>
            ) : (
              <span
                className={`font-mono text-xs font-bold px-2 py-1 rounded-md tabular-nums ${
                  whiteAdv
                    ? "bg-eval-white text-canvas"
                    : "bg-eval-black text-ink-primary border border-border-strong"
                }`}
              >
                {expEvalText}
              </span>
            )}
          </div>
        </div>

        {/* Interactive variation chips */}
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-canvas/70 border border-border-subtle p-2">
          {exploration.moves.map((m, idx) => {
            const isSelected = idx === exploration.stepIndex;
            const plyNum = exploration.anchorPly + idx + 1;
            const moveNum = Math.ceil(plyNum / 2);
            const isWhite = plyNum % 2 === 1;
            const prefix = isWhite
              ? `${moveNum}.`
              : idx === 0
                ? `${moveNum}...`
                : "";
            return (
              <button
                key={`${m.uci}-${idx}`}
                type="button"
                onClick={() => jumpExploration(idx)}
                className={`font-mono text-xs px-1.5 py-0.5 rounded transition-colors ${
                  isSelected
                    ? "bg-brass text-canvas font-bold"
                    : "text-ink-primary hover:bg-surface-hover"
                }`}
              >
                {prefix}
                {m.san}
              </button>
            );
          })}
        </div>

        <p className="text-xs text-ink-secondary leading-relaxed">
          {exploration.error
            ? exploration.error
            : "Move pieces freely on the board to test lines, or pick any of the top 3 responses below."}
        </p>

        {/* Top 3 best responses for the active What-If position */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            <span>Top 3 Best Moves</span>
            {exploration.isAnalyzing && (
              <span className="inline-flex items-center gap-1 text-accent normal-case font-medium">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>Calculating...</span>
              </span>
            )}
          </div>

          {activeExpMove && activeExpMove.lines.length > 0 ? (
            <div className="space-y-1">
              {activeExpMove.lines.slice(0, 3).map((line, idx) => {
                const rankStyle =
                  TOP_LINE_RANK_STYLES[idx] ?? TOP_LINE_RANK_STYLES[2];
                const lineEval = formatEval(line.evalCp, line.mate);
                return (
                  <button
                    key={line.rank}
                    type="button"
                    onClick={() => {
                      const played = playSanFromFen(
                        activeExpMove.fenAfter,
                        line.san[0]
                      );
                      if (!played) return;
                      playMoveSound(
                        played.captured ? "capture" : "move",
                        settings.soundEnabled
                      );
                      playExplorationMove(
                        currentPly,
                        activeExpMove.fenAfter,
                        displayEval,
                        played
                      );
                    }}
                    className="w-full flex items-center gap-2 rounded-lg bg-canvas/75 hover:bg-surface-hover border border-border-subtle px-2.5 py-1.5 text-left transition-colors"
                  >
                    <span
                      className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${rankStyle.badge}`}
                    >
                      {rankStyle.label}
                    </span>
                    <span className="font-mono text-xs font-bold text-ink-primary shrink-0">
                      {line.san[0] ?? "?"}
                    </span>
                    <span className="font-mono text-[11px] text-ink-muted truncate flex-1">
                      {line.san.slice(1, 5).join(" ")}
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-ink-secondary tabular-nums shrink-0">
                      {lineEval}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="rounded-lg bg-canvas/55 border border-border-subtle px-2.5 py-2 text-xs text-ink-muted">
              {exploration.isAnalyzing
                ? "Evaluating top 3 continuations..."
                : "No further legal moves (game over)."}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => stepExploration(-1)}
              className="inline-flex items-center gap-1 rounded-lg bg-surface hover:bg-surface-hover border border-border-subtle px-2.5 py-1.5 text-xs font-medium text-ink-primary transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
            <button
              type="button"
              onClick={() => stepExploration(1)}
              disabled={exploration.stepIndex >= exploration.moves.length - 1}
              className="inline-flex items-center gap-1 rounded-lg bg-surface hover:bg-surface-hover disabled:opacity-40 border border-border-subtle px-2.5 py-1.5 text-xs font-medium text-ink-primary transition-colors"
            >
              <span>Forward</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={exitExploration}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brass/20 hover:bg-brass/30 border border-brass/50 px-3 py-1.5 text-xs font-semibold text-ink-primary transition-colors"
          >
            <Undo2 className="w-3.5 h-3.5 text-brass" />
            <span>Back to game</span>
          </button>
        </div>
      </div>
    );
  }

  if (!currentMove) {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 rounded-xl bg-surface-elevated/60 border border-border-subtle px-3.5 py-2.5">
          <span className="text-sm font-semibold text-ink-primary">
            Starting Position
          </span>
          <button
            type="button"
            onClick={onNextMove}
            className="text-xs font-semibold text-accent hover:text-accent-hover"
          >
            Jump to move 1
          </button>
        </div>
        {settings.showCoachText && <CoachCard message={coachSummary} />}
      </div>
    );
  }

  if (retryState.active) {
    return <RetryPanel move={currentMove} onNextMove={onNextMove} />;
  }

  const meta = CLASSIFICATION_META[currentMove.classification];
  const isErrorMove = ERROR_CLASSES.has(currentMove.classification);
  const evalText = formatEval(currentMove.evalAfter.cp, currentMove.evalAfter.mate);
  const moveLabel = `${Math.ceil(currentMove.ply / 2)}${
    currentMove.color === "w" ? "." : "..."
  }${currentMove.san}`;
  const isPreviewingBest = previewMode?.type === "best";

  return (
    <div className="space-y-3">
      {/* Opening pill while in book */}
      {activeOpening && (
        <div className="inline-flex items-center gap-2 rounded-lg bg-cls-book/15 border border-cls-book/35 px-3 py-1.5 text-xs text-ink-primary">
          <BookOpen className="w-3.5 h-3.5 text-cls-book shrink-0" />
          <span className="font-medium">{activeOpening}</span>
        </div>
      )}

      {/* Move classification headline */}
      <div className="rounded-xl bg-surface-elevated/70 border border-border-subtle px-3.5 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <ClassificationIcon
            classification={currentMove.classification}
            size={24}
            decorative
          />
          <div className="min-w-0">
            <div className="text-sm font-bold text-ink-primary truncate">
              <span className="font-mono">{currentMove.san}</span>{" "}
              <span className="font-sans font-semibold text-ink-secondary">
                is{" "}
                {meta.label === "Inaccuracy" || meta.label === "Excellent"
                  ? "an"
                  : "a"}{" "}
              </span>
              <span style={{ color: meta.colorVar }}>
                {meta.label.toLowerCase()}
              </span>
            </div>
            <div className="text-[11px] text-ink-muted font-mono tabular-nums">
              {moveLabel} · Eval {evalText}
            </div>
          </div>
        </div>

        {isErrorMove && (
          <button
            type="button"
            onClick={enterRetry}
            className="inline-flex items-center gap-1.5 rounded-xl bg-accent hover:bg-accent-hover text-accent-ink font-semibold text-xs px-3 py-2 shrink-0 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        )}
      </div>

      {/* Coach explanation bubble */}
      {settings.showCoachText && (currentMove.coachText || isErrorMove) && (
        <CoachCard
          message={
            currentMove.coachText ??
            `${currentMove.san} gives away momentum. ${currentMove.bestMoveSan} kept tighter control over the position.`
          }
        />
      )}

      {/* Best move recommendation + Preview / Back to game */}
      {isErrorMove && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-canvas/70 border border-border-subtle px-3.5 py-2.5">
          <div className="text-xs text-ink-secondary">
            Best was{" "}
            <span className="font-mono font-bold text-accent">
              {currentMove.bestMoveSan}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {isPreviewingBest ? (
              <button
                type="button"
                onClick={clearPreview}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cls-great/20 border border-cls-great/50 px-2.5 py-1.5 text-xs font-semibold text-ink-primary transition-colors"
              >
                <Undo2 className="w-3.5 h-3.5 text-cls-great" />
                <span>Back to game</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={startBestPreview}
                className="inline-flex items-center gap-1.5 rounded-lg bg-surface-elevated hover:bg-surface-hover border border-border-subtle px-2.5 py-1.5 text-xs font-semibold text-ink-primary transition-colors"
              >
                <Eye className="w-3.5 h-3.5 text-accent" />
                <span>Preview best</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
