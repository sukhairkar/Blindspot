import type { PlayerSummary } from "../types";

interface PlayerBarProps {
  player: PlayerSummary;
  side: "w" | "b";
  isTurn: boolean;
  isHighlighted?: boolean;
}

export function PlayerBar({
  player,
  side,
  isTurn,
  isHighlighted = false,
}: PlayerBarProps) {
  const initials = player.name.slice(0, 2).toUpperCase();

  return (
    <div
      className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2 border transition-colors ${
        isHighlighted
          ? "bg-surface border-accent/60"
          : "bg-surface/80 border-border-subtle"
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div
          className={`w-7 h-7 rounded-lg flex items-center justify-center font-display font-bold text-[11px] border shrink-0 ${
            side === "w"
              ? "bg-eval-white text-canvas border-border-strong"
              : "bg-eval-black text-ink-primary border-border-strong"
          }`}
        >
          {player.avatarUrl ? (
            <img
              src={player.avatarUrl}
              alt={player.name}
              className="w-full h-full object-cover rounded-[7px]"
            />
          ) : (
            initials
          )}
        </div>

        <div className="min-w-0 flex items-center gap-2">
          <span className="text-sm font-semibold text-ink-primary truncate">
            {player.name}
          </span>
          {player.rating !== undefined && (
            <span className="font-mono text-xs text-ink-muted tabular-nums">
              ({player.rating})
            </span>
          )}
          {isTurn && (
            <span
              className="w-2 h-2 rounded-full bg-accent shrink-0"
              title="To move"
              aria-label="Side to move"
            />
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-surface-elevated border border-border-subtle text-ink-secondary tabular-nums">
          {player.accuracy.toFixed(1)}%
        </span>
      </div>
    </div>
  );
}
