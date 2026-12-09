import type { PlayerSummary, ReviewAs } from "../types";

interface PlayerSummaryCardProps {
  white: PlayerSummary;
  black: PlayerSummary;
  selectedSide: ReviewAs;
  onSelectSide: (side: ReviewAs) => void;
}

function PlayerBadge({
  player,
  side,
  isSelected,
  onClick,
}: {
  player: PlayerSummary;
  side: "w" | "b";
  isSelected: boolean;
  onClick: () => void;
}) {
  const initials = player.name.slice(0, 2).toUpperCase();

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isSelected}
      className="flex-1 flex flex-col items-center gap-2 rounded-xl px-2 py-2 hover:bg-surface-elevated/60 transition-colors focus-visible:ring-2 focus-visible:ring-accent"
    >
      <div
        className={`relative w-12 h-12 rounded-xl flex items-center justify-center font-display font-bold text-sm transition-all border-2 ${
          isSelected
            ? "border-accent shadow-[0_0_0_2px_rgba(129,182,76,0.25)]"
            : "border-border-strong"
        } ${
          side === "w"
            ? "bg-eval-white text-canvas"
            : "bg-eval-black text-ink-primary"
        }`}
      >
        {player.avatarUrl ? (
          <img
            src={player.avatarUrl}
            alt={player.name}
            className="w-full h-full object-cover rounded-[10px]"
          />
        ) : (
          <span>{initials}</span>
        )}
        <span
          aria-hidden="true"
          className={`absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full border-2 border-surface ${
            side === "w" ? "bg-eval-white" : "bg-eval-black"
          }`}
        />
      </div>

      <div className="text-center min-w-0 max-w-full">
        <div className="text-xs font-semibold text-ink-primary truncate">
          {player.name}
        </div>
        {player.rating !== undefined && (
          <div className="font-mono text-[11px] text-ink-muted tabular-nums">
            {player.rating}
          </div>
        )}
      </div>

      <div
        className={`w-full max-w-[116px] rounded-xl py-1.5 px-3 text-center border font-display font-bold text-base tabular-nums ${
          isSelected
            ? "bg-accent/15 border-accent/60 text-ink-primary"
            : "bg-surface-elevated border-border-subtle text-ink-primary"
        }`}
      >
        {player.accuracy.toFixed(1)}%
      </div>
    </button>
  );
}

export function PlayerSummaryCard({
  white,
  black,
  selectedSide,
  onSelectSide,
}: PlayerSummaryCardProps) {
  const whiteSelected = selectedSide === "w";
  const blackSelected = selectedSide === "b";

  return (
    <div className="rounded-xl bg-canvas/55 border border-border-subtle p-3">
      <div className="flex items-center gap-2">
        <PlayerBadge
          player={white}
          side="w"
          isSelected={whiteSelected}
          onClick={() => onSelectSide("w")}
        />
        <div className="flex flex-col items-center justify-center px-1 text-center shrink-0">
          <span className="text-[11px] font-medium text-ink-muted">Accuracy</span>
        </div>
        <PlayerBadge
          player={black}
          side="b"
          isSelected={blackSelected}
          onClick={() => onSelectSide("b")}
        />
      </div>
    </div>
  );
}
