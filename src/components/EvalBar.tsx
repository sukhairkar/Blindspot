import { evalToWhitePercent, formatEval } from "../utils/chessHelpers";

interface EvalBarProps {
  cp: number | null;
  mate: number | null;
  orientation: "white" | "black";
}

export function EvalBar({ cp, mate, orientation }: EvalBarProps) {
  const whitePct = evalToWhitePercent(cp, mate);
  const evalLabel = formatEval(cp, mate);
  const whiteWinning = mate !== null ? mate > 0 : (cp ?? 0) >= 0;

  // When orientation is white, White's advantage fills up from the bottom.
  // When orientation is black, White's advantage fills down from the top.
  const whiteAnchoredTop = orientation === "black";

  const showLabelAtTop =
    (orientation === "white" && !whiteWinning) ||
    (orientation === "black" && whiteWinning);

  return (
    <div
      className="relative w-7 sm:w-8 self-stretch rounded-lg overflow-hidden border border-border-subtle bg-eval-black select-none shrink-0"
      role="meter"
      aria-label={`Position evaluation ${evalLabel}`}
      aria-valuemin={-10}
      aria-valuemax={10}
      aria-valuenow={
        mate !== null
          ? mate > 0
            ? 10
            : -10
          : Math.max(-10, Math.min(10, (cp ?? 0) / 100))
      }
    >
      {/* White advantage fill anchored via absolute positioning so percentage height resolves against stretched container */}
      <div
        className={`absolute inset-x-0 bg-eval-white transition-[height] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          whiteAnchoredTop ? "top-0" : "bottom-0"
        }`}
        style={{ height: `${whitePct}%` }}
      />

      {/* Center 0.0 tick */}
      <div
        aria-hidden="true"
        className="absolute left-0 right-0 top-1/2 h-px bg-accent-brass/50 pointer-events-none z-10"
      />

      {/* Evaluation numeric readout */}
      <span
        className={`absolute left-0 right-0 z-10 text-center font-mono text-[10px] font-bold leading-none px-0.5 tabular-nums pointer-events-none ${
          showLabelAtTop ? "top-1.5" : "bottom-1.5"
        } ${whiteWinning ? "text-canvas" : "text-ink-primary"}`}
      >
        {evalLabel}
      </span>
    </div>
  );
}
