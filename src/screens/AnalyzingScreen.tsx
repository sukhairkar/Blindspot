import { X } from "lucide-react";
import { useReviewStore } from "../store/useReviewStore";
import { BlindspotMark } from "../icons/CoachAvatar";

interface AnalyzingScreenProps {
  onCancel: () => void;
}

export function AnalyzingScreen({ onCancel }: AnalyzingScreenProps) {
  const progress = useReviewStore((s) => s.analysisProgress);
  const settings = useReviewStore((s) => s.settings);

  const pct =
    progress.totalMoves > 0
      ? Math.min(100, Math.round((progress.currentMove / progress.totalMoves) * 100))
      : 0;

  return (
    <div className="min-h-dvh flex items-center justify-center p-4">
      <div
        role="region"
        aria-label="Game analysis progress"
        className="w-full max-w-md rounded-2xl bg-surface border border-border-subtle p-6 sm:p-8 shadow-[var(--shadow-card)] space-y-6"
      >
        <div className="flex items-center gap-4">
          <div className="relative flex items-center justify-center">
            <div className="absolute inset-0 rounded-2xl bg-accent/20 animate-ping" />
            <div className="relative">
              <BlindspotMark size={44} />
            </div>
          </div>
          <div className="min-w-0">
            <h1 className="font-display font-bold text-lg text-ink-primary">
              Analyzing your game
            </h1>
            <p className="text-xs text-ink-secondary truncate mt-0.5">
              {progress.sourceLabel} · Depth {settings.depth} · {settings.multiPv}{" "}
              {settings.multiPv === 1 ? "line" : "lines"}
            </p>
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-sm">
            <span className="text-ink-primary font-medium tabular-nums">
              Analyzing move {progress.currentMove} of {progress.totalMoves}
            </span>
            <span className="font-mono text-xs text-accent font-semibold tabular-nums">
              {pct}%
            </span>
          </div>

          <div
            role="progressbar"
            aria-valuenow={progress.currentMove}
            aria-valuemin={0}
            aria-valuemax={progress.totalMoves}
            className="h-3 w-full rounded-full bg-canvas border border-border-subtle overflow-hidden"
          >
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-150 ease-out"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-border-subtle">
          <span className="text-xs text-ink-muted">
            Evaluating turning points &amp; best continuations
          </span>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 rounded-xl bg-surface-elevated hover:bg-surface-hover border border-border-subtle px-3.5 py-2 text-xs font-semibold text-ink-primary transition-colors"
          >
            <X className="w-3.5 h-3.5" />
            <span>Cancel</span>
          </button>
        </div>
      </div>
    </div>
  );
}
