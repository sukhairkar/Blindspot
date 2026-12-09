import {
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  FlipVertical2,
  Pause,
  Play,
} from "lucide-react";

interface MoveNavBarProps {
  canGoPrev: boolean;
  canGoNext: boolean;
  canGoFirst: boolean;
  canGoLast: boolean;
  isAutoplay: boolean;
  onFirst: () => void;
  onPrev: () => void;
  onToggleAutoplay: () => void;
  onNext: () => void;
  onLast: () => void;
  onFlip: () => void;
  compact?: boolean;
}

export function MoveNavBar({
  canGoPrev,
  canGoNext,
  canGoFirst,
  canGoLast,
  isAutoplay,
  onFirst,
  onPrev,
  onToggleAutoplay,
  onNext,
  onLast,
  onFlip,
  compact = false,
}: MoveNavBarProps) {
  return (
    <nav
      aria-label="Move navigation controls"
      className="flex items-center justify-between gap-1.5 rounded-xl bg-surface border border-border-subtle p-1.5 shadow-[var(--shadow-card)]"
    >
      <button
        type="button"
        onClick={onFirst}
        disabled={!canGoFirst}
        aria-label="First move"
        title="First move (Home)"
        className="min-h-[44px] min-w-[40px] flex items-center justify-center rounded-lg text-ink-secondary hover:text-ink-primary hover:bg-surface-elevated disabled:opacity-35 disabled:pointer-events-none transition-all duration-150 ease-out active:scale-95"
      >
        <ChevronFirst className="w-5 h-5" />
      </button>

      <button
        type="button"
        onClick={onPrev}
        disabled={!canGoPrev}
        aria-label="Previous move"
        title="Previous move (Left Arrow)"
        className="flex-1 min-h-[44px] flex items-center justify-center gap-1.5 px-3 rounded-lg bg-surface-elevated hover:bg-surface-hover border border-border-subtle text-ink-primary font-semibold text-xs sm:text-sm disabled:opacity-35 disabled:pointer-events-none transition-all duration-150 ease-out active:scale-[0.97]"
      >
        <ChevronLeft className="w-4 h-4 shrink-0" />
        <span>{compact ? "Prev" : "Back"}</span>
      </button>

      <button
        type="button"
        onClick={onToggleAutoplay}
        aria-label={isAutoplay ? "Pause autoplay" : "Start autoplay"}
        aria-pressed={isAutoplay}
        title="Autoplay (Space)"
        className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg transition-all duration-150 ease-out active:scale-95 ${
          isAutoplay
            ? "bg-accent text-accent-ink"
            : "text-ink-secondary hover:text-ink-primary hover:bg-surface-elevated"
        }`}
      >
        {isAutoplay ? (
          <Pause className="w-4 h-4" />
        ) : (
          <Play className="w-4 h-4" />
        )}
      </button>

      <button
        type="button"
        onClick={onNext}
        disabled={!canGoNext}
        aria-label="Next move"
        title="Next move (Right Arrow)"
        className="flex-1 min-h-[44px] flex items-center justify-center gap-1.5 px-3 rounded-lg bg-surface-elevated hover:bg-surface-hover border border-border-subtle text-ink-primary font-semibold text-xs sm:text-sm disabled:opacity-35 disabled:pointer-events-none transition-all duration-150 ease-out active:scale-[0.97]"
      >
        <span>Next</span>
        <ChevronRight className="w-4 h-4 shrink-0" />
      </button>

      <button
        type="button"
        onClick={onLast}
        disabled={!canGoLast}
        aria-label="Last move"
        title="Last move (End)"
        className="min-h-[44px] min-w-[40px] flex items-center justify-center rounded-lg text-ink-secondary hover:text-ink-primary hover:bg-surface-elevated disabled:opacity-35 disabled:pointer-events-none transition-colors"
      >
        <ChevronLast className="w-5 h-5" />
      </button>

      <div className="w-px h-6 bg-border-subtle mx-0.5" aria-hidden="true" />

      <button
        type="button"
        onClick={onFlip}
        aria-label="Flip board"
        title="Flip board (F)"
        className="min-h-[44px] min-w-[42px] flex items-center justify-center rounded-lg text-ink-secondary hover:text-ink-primary hover:bg-surface-elevated transition-colors"
      >
        <FlipVertical2 className="w-4 h-4" />
      </button>
    </nav>
  );
}
