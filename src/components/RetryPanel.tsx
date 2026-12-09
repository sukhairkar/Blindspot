import { CheckCircle2, Eye, RotateCcw, X, ArrowRight } from "lucide-react";
import type { AnalyzedMove } from "../types";
import { useReviewStore } from "../store/useReviewStore";

interface RetryPanelProps {
  move: AnalyzedMove;
  onNextMove: () => void;
}

export function RetryPanel({ move, onNextMove }: RetryPanelProps) {
  const retryState = useReviewStore((s) => s.retryState);
  const exitRetry = useReviewStore((s) => s.exitRetry);
  const revealRetryHint = useReviewStore((s) => s.revealRetryHint);
  const enterRetry = useReviewStore((s) => s.enterRetry);

  const isSuccess = retryState.status === "success";
  const isWrong = retryState.status === "wrong";

  return (
    <div
      role="region"
      aria-label="Retry move challenge"
      className={`rounded-xl border p-4 space-y-3 transition-colors ${
        isSuccess
          ? "bg-accent/12 border-accent"
          : isWrong
          ? "bg-cls-mistake/12 border-cls-mistake/60"
          : "bg-surface-elevated border-accent/50"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            {isSuccess ? (
              <CheckCircle2 className="w-4 h-4 text-accent shrink-0" />
            ) : (
              <RotateCcw className="w-4 h-4 text-accent shrink-0" />
            )}
            <h3 className="text-sm font-bold text-ink-primary">
              {isSuccess
                ? `Nice find! ${move.bestMoveSan} is the best move.`
                : isWrong
                ? "Not quite, try again"
                : `Find a better move for ${move.color === "w" ? "White" : "Black"}`}
            </h3>
          </div>
          <p className="text-xs text-ink-secondary leading-relaxed">
            {isSuccess
              ? "You spotted the engine's top continuation from this position."
              : isWrong
              ? `Instead of ${move.san}, drag the strongest piece on the board or reveal the best move.`
              : `The board is reset before ${move.san}. Drag a piece on the board to play your candidate move.`}
          </p>
        </div>

        <button
          type="button"
          onClick={exitRetry}
          className="p-1.5 rounded-lg text-ink-muted hover:text-ink-primary hover:bg-surface-hover transition-colors"
          aria-label="Exit retry mode"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {isSuccess ? (
          <>
            <button
              type="button"
              onClick={onNextMove}
              className="inline-flex items-center gap-1.5 rounded-xl bg-accent hover:bg-accent-hover text-accent-ink font-semibold text-xs px-3.5 py-2 transition-colors"
            >
              <span>Continue review</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={exitRetry}
              className="inline-flex items-center gap-1.5 rounded-xl bg-surface hover:bg-surface-hover border border-border-subtle text-ink-primary font-medium text-xs px-3 py-2 transition-colors"
            >
              <span>Back to move</span>
            </button>
          </>
        ) : (
          <>
            {isWrong && (
              <button
                type="button"
                onClick={enterRetry}
                className="inline-flex items-center gap-1.5 rounded-xl bg-surface hover:bg-surface-hover border border-border-subtle text-ink-primary font-medium text-xs px-3 py-2 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Try again</span>
              </button>
            )}
            <button
              type="button"
              onClick={revealRetryHint}
              className="inline-flex items-center gap-1.5 rounded-xl bg-surface hover:bg-surface-hover border border-border-subtle text-ink-primary font-medium text-xs px-3 py-2 transition-colors"
            >
              <Eye className="w-3.5 h-3.5 text-accent" />
              <span>
                {retryState.showHintArrow
                  ? `Best move: ${move.bestMoveSan}`
                  : "Show best move"}
              </span>
            </button>
            <button
              type="button"
              onClick={exitRetry}
              className="inline-flex items-center gap-1.5 rounded-xl text-ink-secondary hover:text-ink-primary text-xs font-medium px-2.5 py-2 transition-colors"
            >
              <span>Exit</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
