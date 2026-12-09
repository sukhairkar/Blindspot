import type { GameReview } from "../types";
import { useReviewStore } from "../store/useReviewStore";
import { CoachCard } from "./CoachCard";
import { EvalGraph } from "./EvalGraph";
import { PlayerSummaryCard } from "./PlayerSummaryCard";
import { ClassificationTable } from "./ClassificationTable";

interface SummaryPanelContentProps {
  review: GameReview;
  onJumpToMove: (ply: number) => void;
  onStartReview: () => void;
}

export function SummaryPanelContent({
  review,
  onJumpToMove,
  onStartReview,
}: SummaryPanelContentProps) {
  const reviewAs = useReviewStore((s) => s.reviewAs);
  const setReviewAs = useReviewStore((s) => s.setReviewAs);

  return (
    <div className="space-y-4">
      <CoachCard message={review.coachSummary} />

      <section aria-label="Evaluation graph">
        <EvalGraph moves={review.moves} onSelectPly={onJumpToMove} />
      </section>

      <PlayerSummaryCard
        white={review.white}
        black={review.black}
        selectedSide={reviewAs}
        onSelectSide={setReviewAs}
      />

      <ClassificationTable
        whiteCounts={review.white.counts}
        blackCounts={review.black.counts}
      />

      <div className="rounded-xl bg-canvas/55 border border-border-subtle px-4 py-2.5 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <div className="flex justify-center">
          <span className="inline-flex items-center justify-center min-w-[84px] rounded-xl bg-surface-elevated border border-border-subtle px-3 py-1.5 font-display font-bold text-base text-ink-primary tabular-nums">
            {review.white.gameRating}
          </span>
        </div>
        <span className="text-xs font-medium text-ink-secondary text-center min-w-[110px]">
          Game Rating
        </span>
        <div className="flex justify-center">
          <span className="inline-flex items-center justify-center min-w-[84px] rounded-xl bg-surface-elevated border border-border-subtle px-3 py-1.5 font-display font-bold text-base text-ink-primary tabular-nums">
            {review.black.gameRating}
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={onStartReview}
        className="w-full rounded-xl bg-accent hover:bg-accent-hover active:bg-accent-active text-accent-ink font-display font-bold text-base py-3.5 shadow-[var(--shadow-card)] transition-colors"
      >
        Start Review
      </button>
    </div>
  );
}
