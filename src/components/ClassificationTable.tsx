import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import type { Classification } from "../types";
import {
  CLASSIFICATION_META,
  CLASSIFICATION_ORDER,
  ClassificationIcon,
} from "../icons/ClassificationIcon";

interface ClassificationTableProps {
  whiteCounts: Record<Classification, number>;
  blackCounts: Record<Classification, number>;
}

export function ClassificationTable({
  whiteCounts,
  blackCounts,
}: ClassificationTableProps) {
  const [expanded, setExpanded] = useState(false);

  const visibleRows = expanded
    ? CLASSIFICATION_ORDER
    : CLASSIFICATION_ORDER.filter((c) => CLASSIFICATION_META[c].isTopSummaryRow);

  const hiddenCount = CLASSIFICATION_ORDER.length - visibleRows.length;

  return (
    <div className="rounded-xl bg-canvas/55 border border-border-subtle overflow-hidden">
      <div className="divide-y divide-border-subtle/60">
        {visibleRows.map((cls) => {
          const meta = CLASSIFICATION_META[cls];
          const wCount = whiteCounts[cls] ?? 0;
          const bCount = blackCounts[cls] ?? 0;

          return (
            <div
              key={cls}
              className="grid grid-cols-[1fr_auto_1fr] items-center px-4 py-2 text-sm"
            >
              <span
                className="font-display font-bold text-center tabular-nums"
                style={{ color: meta.colorVar }}
              >
                {wCount}
              </span>

              <div className="flex items-center justify-center gap-2 min-w-[132px]">
                <ClassificationIcon classification={cls} size={19} decorative />
                <span className="text-xs font-medium text-ink-secondary">
                  {meta.label}
                </span>
              </div>

              <span
                className="font-display font-bold text-center tabular-nums"
                style={{ color: meta.colorVar }}
              >
                {bCount}
              </span>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="w-full flex items-center justify-center gap-1.5 py-2 border-t border-border-subtle bg-surface-elevated/40 hover:bg-surface-elevated text-xs font-medium text-ink-secondary hover:text-ink-primary transition-colors"
      >
        {expanded ? (
          <>
            <ChevronUp className="w-3.5 h-3.5" />
            <span>Show fewer rows</span>
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5" />
            <span>Show {hiddenCount} more (Excellent, Good, Book)</span>
          </>
        )}
      </button>
    </div>
  );
}
