import { motion } from "framer-motion";
import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import type { ReactNode } from "react";
import { formatEval, whiteShare } from "@/lib/classification";
import { GLYPH } from "@/lib/board";
import { cn } from "@/lib/utils";

type Eval = { cp: number | null; mate: number | null };

export function EvalBar({ value, orientation }: { value: Eval; orientation: "white" | "black" }) {
  const share = whiteShare(value);
  const whiteAhead = share >= 0.5;
  const whiteAtBottom = orientation === "white";
  return (
    <div
      role="meter"
      aria-label="Evaluation"
      aria-valuetext={`${formatEval(value)} for White`}
      aria-valuenow={Math.round(share * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
      className="relative w-5 shrink-0 overflow-hidden rounded-md border border-border bg-background sm:w-7"
    >
      <motion.div
        className={cn("absolute inset-x-0 bg-ivory", whiteAtBottom ? "bottom-0" : "top-0")}
        initial={false}
        animate={{ height: `${share * 100}%` }}
        transition={{ type: "spring", stiffness: 140, damping: 22 }}
      />
      <span className="absolute inset-x-0 top-1/2 h-px bg-coral/70" />
      <span
        className={cn(
          "absolute inset-x-0 text-center text-[9px] font-bold tabular-nums sm:text-[10px]",
          whiteAhead === whiteAtBottom ? "bottom-1" : "top-1",
          whiteAhead ? "text-background" : "text-ivory",
        )}
      >
        {formatEval(value).replace("+", "").replace("-", "")}
      </span>
    </div>
  );
}

export function Avatar({
  name,
  color,
  avatarUrl,
  className,
}: {
  name: string;
  color: "w" | "b";
  avatarUrl?: string;
  className?: string;
}) {
  const initials = name
    .split(/[\s,._]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join("");
  return (
    <span
      className={cn(
        "flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border text-xs font-bold",
        color === "w" ? "bg-ivory text-background" : "bg-background text-ivory",
        className,
      )}
    >
      {avatarUrl ? (
        <img src={avatarUrl} alt={name} className="size-full object-cover" loading="lazy" />
      ) : (
        initials || "?"
      )}
    </span>
  );
}

export function PlayerBar({
  name,
  rating,
  avatarUrl,
  color,
  lost,
  advantage,
  right,
  active,
}: {
  name: string;
  rating?: number | undefined;
  avatarUrl?: string;
  color: "w" | "b";
  /** Opponent pieces this player has captured. */
  lost: string[];
  advantage: number;
  right?: ReactNode;
  active?: boolean;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
      <div className="flex min-w-0 items-center gap-2.5">
        <Avatar name={name} color={color} avatarUrl={avatarUrl} className={active ? "ring-2 ring-emerald" : ""} />
        <div className="min-w-0">
          <div className="flex items-baseline gap-2">
            <span className="truncate text-sm font-semibold">{name}</span>
            {rating !== undefined && <span className="shrink-0 text-xs text-muted-foreground">{rating}</span>}
          </div>
          <div className="flex h-4 items-center gap-1 text-xs text-muted-foreground">
            <span className="truncate tracking-tighter" aria-label={`Captured: ${lost.length} pieces`}>
              {lost.map((t) => GLYPH[t]).join("")}
            </span>
            {advantage > 0 && <span className="shrink-0 font-semibold text-emerald">+{advantage}</span>}
          </div>
        </div>
      </div>
      <div className="shrink-0">{right}</div>
    </div>
  );
}

export function NavButton({
  label,
  onClick,
  disabled,
  children,
  wide,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex h-11 items-center justify-center rounded-xl border border-border bg-foreground/5 transition-colors hover:bg-foreground/10 active:scale-95 disabled:opacity-35",
        wide ? "grow" : "w-11 shrink-0 sm:w-14",
      )}
    >
      {children}
    </button>
  );
}

export function MoveNavBar({
  onFirst,
  onPrev,
  onNext,
  onLast,
  playing,
  onTogglePlay,
  atStart,
  atEnd,
}: {
  onFirst: () => void;
  onPrev: () => void;
  onNext: () => void;
  onLast: () => void;
  playing?: boolean;
  onTogglePlay?: () => void;
  atStart: boolean;
  atEnd: boolean;
}) {
  return (
    <div className="flex items-center gap-2" role="toolbar" aria-label="Move navigation">
      <NavButton label="First move (Home)" onClick={onFirst} disabled={atStart}>
        <ChevronFirst className="size-5" />
      </NavButton>
      <NavButton label="Previous move (←)" onClick={onPrev} disabled={atStart} wide>
        <ChevronLeft className="size-5" />
      </NavButton>
      {onTogglePlay && (
        <NavButton label={playing ? "Pause (Space)" : "Auto-play (Space)"} onClick={onTogglePlay} disabled={atEnd && !playing}>
          {playing ? <Pause className="size-5" /> : <Play className="size-5" />}
        </NavButton>
      )}
      <NavButton label="Next move (→)" onClick={onNext} disabled={atEnd} wide>
        <ChevronRight className="size-5" />
      </NavButton>
      <NavButton label="Last move (End)" onClick={onLast} disabled={atEnd}>
        <ChevronLast className="size-5" />
      </NavButton>
    </div>
  );
}
