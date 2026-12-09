import { Heart, Search } from "lucide-react";
import type { GameReview } from "../types";
import { useReviewStore } from "../store/useReviewStore";
import { CoachCard } from "../components/CoachCard";
import { EvalGraph } from "../components/EvalGraph";
import { PlayerSummaryCard } from "../components/PlayerSummaryCard";
import { ClassificationTable } from "../components/ClassificationTable";

interface SummaryScreenProps {
  review: GameReview;
}

export function SummaryScreen({ review }: SummaryScreenProps) {
  const savedReview = useReviewStore((s) => s.savedReview);
  const toggleSavedReview = useReviewStore((s) => s.toggleSavedReview);
  const reviewAs = useReviewStore((s) => s.reviewAs);
  const setReviewAs = useReviewStore((s) => s.setReviewAs);
  const setScreen = useReviewStore((s) => s.setScreen);
  const setCurrentPly = useReviewStore((s) => s.setCurrentPly);

  const handleJumpToMove = (ply: number) => {
    setScreen("review");
    setCurrentPly(ply);
  };

  const handleStartReview = () => {
    setScreen("review");
    setCurrentPly(review.moves.length > 0 ? 1 : 0);
  };

  return (
    <div className="min-h-dvh flex items-center justify-center px-4 py-6 sm:py-10">
      <main className="w-full max-w-[540px] rounded-2xl bg-surface border border-border-subtle shadow-[var(--shadow-card)] overflow-hidden">
        {/* Header bar: Heart/Save left, "Game Review" center, Search/Analyze right */}
        <header className="flex items-center justify-between px-4 py-3.5 border-b border-border-subtle bg-surface-elevated/45">
          <button
            type="button"
            onClick={toggleSavedReview}
            aria-label={savedReview ? "Remove saved review" : "Save game review"}
            aria-pressed={savedReview}
            className={`p-2 rounded-xl transition-colors ${
              savedReview
                ? "text-cls-miss bg-cls-miss/15"
                : "text-ink-secondary hover:text-ink-primary hover:bg-surface-hover"
            }`}
          >
            <Heart className={`w-5 h-5 ${savedReview ? "fill-current" : ""}`} />
          </button>

          <div className="text-center">
            <h1 className="font-display font-bold text-base sm:text-lg text-ink-primary tracking-tight">
              Game Review
            </h1>
          </div>

          <button
            type="button"
            onClick={() => setScreen("home")}
            aria-label="Analyze another game"
            title="Analyze another game"
            className="p-2 rounded-xl text-ink-secondary hover:text-ink-primary hover:bg-surface-hover transition-colors"
          >
            <Search className="w-5 h-5" />
          </button>
        </header>

        <div className="p-4 sm:p-5 space-y-4">
          {/* Coach card */}
          <CoachCard message={review.coachSummary} />

          {/* Evaluation graph */}
          <section aria-label="Evaluation graph">
            <EvalGraph
              moves={review.moves}
              onSelectPly={handleJumpToMove}
            />
          </section>

          {/* Players table */}
          <PlayerSummaryCard
            white={review.white}
            black={review.black}
            selectedSide={reviewAs}
            onSelectSide={setReviewAs}
          />

          {/* Classification table */}
          <ClassificationTable
            whiteCounts={review.white.counts}
            blackCounts={review.black.counts}
          />

          {/* Game Rating row */}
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

          {/* Primary CTA */}
          <button
            type="button"
            onClick={handleStartReview}
            className="w-full rounded-xl bg-accent hover:bg-accent-hover active:bg-accent-active text-accent-ink font-display font-bold text-base py-3.5 shadow-[var(--shadow-card)] transition-colors"
          >
            Start Review
          </button>
        </div>
      </main>
    </div>
  );
}
