import { useEffect, useRef } from "react";
import type { AnalyzedMove, ReviewAs } from "../types";
import { ClassificationIcon, CLASSIFICATION_META } from "../icons/ClassificationIcon";

interface MoveListProps {
  moves: AnalyzedMove[];
  currentPly: number;
  keyMomentsOnly: boolean;
  reviewAs: ReviewAs;
  onSelectPly: (ply: number) => void;
}

interface MovePair {
  moveNumber: number;
  white?: AnalyzedMove;
  black?: AnalyzedMove;
}

export function MoveList({
  moves,
  currentPly,
  keyMomentsOnly,
  reviewAs,
  onSelectPly,
}: MoveListProps) {
  const listContainerRef = useRef<HTMLDivElement | null>(null);
  const activeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const container = listContainerRef.current;
    const activeEl = activeButtonRef.current;
    if (!container || !activeEl) return;

    const cRect = container.getBoundingClientRect();
    const eRect = activeEl.getBoundingClientRect();
    const offsetTop = eRect.top - cRect.top + container.scrollTop;
    const offsetBottom = offsetTop + eRect.height;

    if (offsetTop < container.scrollTop) {
      container.scrollTo({ top: Math.max(0, offsetTop - 4), behavior: "smooth" });
    } else if (offsetBottom > container.scrollTop + container.clientHeight) {
      container.scrollTo({
        top: offsetBottom - container.clientHeight + 4,
        behavior: "smooth",
      });
    }
  }, [currentPly]);

  const pairs: MovePair[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    pairs.push({
      moveNumber: Math.floor(i / 2) + 1,
      white: moves[i],
      black: moves[i + 1],
    });
  }

  const renderMoveCell = (move: AnalyzedMove | undefined) => {
    if (!move) return <div className="h-8" />;
    const isActive = move.ply === currentPly;
    const isDimmedByKeyFilter =
      keyMomentsOnly && (!move.isKeyMoment || move.color !== reviewAs);

    return (
      <button
        ref={isActive ? activeButtonRef : null}
        type="button"
        onClick={() => onSelectPly(move.ply)}
        aria-current={isActive ? "step" : undefined}
        aria-label={`Move ${Math.ceil(move.ply / 2)} ${
          move.color === "w" ? "White" : "Black"
        } ${move.san}, ${CLASSIFICATION_META[move.classification].label}`}
        className={`flex items-center justify-between gap-1.5 rounded-lg px-2.5 py-1.5 text-left transition-colors ${
          isActive
            ? "bg-accent/22 border border-accent/60 text-ink-primary"
            : "border border-transparent hover:bg-surface-hover text-ink-primary"
        } ${isDimmedByKeyFilter ? "opacity-40" : "opacity-100"}`}
      >
        <span className="font-mono text-xs sm:text-[13px] font-semibold truncate">
          {move.san}
        </span>
        <span className="flex items-center gap-1 shrink-0">
          {move.isKeyMoment && (
            <span
              className="w-1.5 h-1.5 rounded-full bg-brass"
              title="Key moment"
              aria-hidden="true"
            />
          )}
          <ClassificationIcon
            classification={move.classification}
            size={15}
            decorative
          />
        </span>
      </button>
    );
  };

  return (
    <div
      className="rounded-xl bg-canvas/55 border border-border-subtle overflow-hidden flex flex-col"
      role="region"
      aria-label="Move list"
    >
      <div className="flex items-center justify-between px-3 py-2 border-b border-border-subtle bg-surface-elevated/40 text-xs font-medium text-ink-secondary">
        <span>Moves</span>
        <span className="font-mono text-[11px] text-ink-muted tabular-nums">
          {currentPly}/{moves.length} plies
        </span>
      </div>

      <div
        ref={listContainerRef}
        className="max-h-64 lg:max-h-[340px] overflow-y-auto p-1.5 space-y-0.5"
      >
        {pairs.map((pair) => (
          <div
            key={pair.moveNumber}
            className="grid grid-cols-[34px_1fr_1fr] items-center gap-1"
          >
            <span className="font-mono text-[11px] text-ink-muted text-right pr-1.5 tabular-nums select-none">
              {pair.moveNumber}.
            </span>
            {renderMoveCell(pair.white)}
            {renderMoveCell(pair.black)}
          </div>
        ))}
      </div>
    </div>
  );
}
