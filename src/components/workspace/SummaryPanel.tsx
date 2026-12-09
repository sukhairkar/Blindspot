import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Play, Trophy } from "lucide-react";
import { useState } from "react";
import type { GameReview, PlayerSummary } from "@/types";
import { Avatar } from "@/components/board/parts";
import { ClassificationBadge } from "@/components/ClassificationBadge";
import { CountUp, cta } from "@/components/fx";
import { EvalGraph } from "@/components/workspace/EvalGraph";
import { CLASSIFICATION_META, CLASSIFICATION_ORDER } from "@/lib/classification";
import { cn } from "@/lib/utils";
import { useApp } from "@/store/app";

/** Illustrated coach: an owl in a headset. */
export function CoachAvatar({ size = 52 }: { size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden className="shrink-0">
      <circle cx="32" cy="32" r="31" fill="var(--emerald)" opacity=".18" />
      <path d="M14 26c0-12 8-18 18-18s18 6 18 18v12c0 10-8 17-18 17s-18-7-18-17Z" fill="var(--surface)" stroke="var(--ivory)" strokeWidth="2" />
      <path d="m16 14 7 7M48 14l-7 7" stroke="var(--ivory)" strokeWidth="3" strokeLinecap="round" />
      <circle cx="24.5" cy="29" r="7" fill="var(--ivory)" />
      <circle cx="39.5" cy="29" r="7" fill="var(--ivory)" />
      <circle cx="25.5" cy="30" r="3" fill="var(--background)" />
      <circle cx="38.5" cy="30" r="3" fill="var(--background)" />
      <path d="m32 34-3.5 6h7Z" fill="var(--brass)" />
      <path d="M12 30v-5a20 20 0 0 1 40 0v5" fill="none" stroke="var(--emerald)" strokeWidth="3" strokeLinecap="round" />
      <rect x="8" y="27" width="7" height="12" rx="3.5" fill="var(--emerald)" />
      <rect x="49" y="27" width="7" height="12" rx="3.5" fill="var(--emerald)" />
      <path d="M52 39c0 6-5 9-11 9" fill="none" stroke="var(--emerald)" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function CoachBubble({ text, tone }: { text: string; tone?: string }) {
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3">
      <motion.div animate={{ y: [0, -3, 0] }} transition={{ duration: 3, repeat: Infinity }}>
        <CoachAvatar />
      </motion.div>
      <AnimatePresence mode="wait">
        <motion.div
          key={text}
          initial={{ opacity: 0, scale: 0.92, x: -8 }}
          animate={{ opacity: 1, scale: 1, x: 0 }}
          exit={{ opacity: 0, scale: 0.96 }}
          transition={{ type: "spring", stiffness: 380, damping: 26 }}
          className="relative origin-left rounded-2xl rounded-tl-sm border border-border bg-foreground/[0.06] p-3 text-sm leading-relaxed"
          style={tone ? { borderColor: `${tone}66` } : {}}
        >
          {text}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function PlayerCard({ p, color, active, onClick }: { p: PlayerSummary; color: "w" | "b"; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={`View from ${color === "w" ? "White" : "Black"}: ${p.name}, accuracy ${p.accuracy}%`}
      className={cn(
        "min-w-0 rounded-2xl border p-3 text-left transition-all",
        active ? "border-emerald bg-emerald/10 shadow-[var(--glow-emerald)]" : "border-border bg-foreground/[0.03] hover:border-foreground/25",
      )}
    >
      <div className="flex items-center gap-2">
        <Avatar name={p.name} color={color} avatarUrl={p.avatarUrl} />
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold">{p.name}</div>
          <div className="text-xs text-muted-foreground">{p.rating ?? (color === "w" ? "White" : "Black")}</div>
        </div>
      </div>
      <div className="mt-3 font-display text-3xl font-extrabold tracking-tight">
        <CountUp value={p.accuracy} decimals={1} suffix="%" />
      </div>
      <div className="text-[11px] tracking-wider text-muted-foreground uppercase">Accuracy</div>
    </button>
  );
}

const COLLAPSED = ["brilliant", "great", "best", "mistake", "miss", "blunder"] as const;

export function SummaryPanel({
  review,
  currentPly,
  onSelectPly,
  onStart,
}: {
  review: GameReview;
  currentPly: number;
  onSelectPly: (ply: number) => void;
  onStart: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const perspective = useApp((s) => s.perspective);
  const setPerspective = useApp((s) => s.setPerspective);
  const rows = expanded ? CLASSIFICATION_ORDER : CLASSIFICATION_ORDER.filter((c) => (COLLAPSED as readonly string[]).includes(c));

  return (
    <div className="space-y-4">
      <CoachBubble text={review.coachSummary} />

      <EvalGraph moves={review.moves} currentPly={currentPly} onSelect={onSelectPly} />

      <div className="grid grid-cols-2 gap-3">
        <PlayerCard p={review.white} color="w" active={perspective === "w"} onClick={() => setPerspective("w")} />
        <PlayerCard p={review.black} color="b" active={perspective === "b"} onClick={() => setPerspective("b")} />
      </div>

      <div className="rounded-2xl border border-border bg-foreground/[0.03]">
        <motion.ul layout className="px-3 py-1">
          <AnimatePresence initial={false}>
            {rows.map((c, i) => (
              <motion.li
                key={c}
                layout
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ delay: i * 0.035 }}
                className="grid grid-cols-[2.5rem_minmax(0,1fr)_2.5rem] items-center py-1.5 text-sm"
              >
                <span className="text-center font-semibold tabular-nums" style={{ color: review.white.counts[c] ? CLASSIFICATION_META[c].color : undefined }}>
                  {review.white.counts[c]}
                </span>
                <span className="flex items-center justify-center gap-2 text-muted-foreground">
                  <ClassificationBadge type={c} size={20} />
                  <span className="w-20 truncate text-foreground">{CLASSIFICATION_META[c].label}</span>
                </span>
                <span className="text-center font-semibold tabular-nums" style={{ color: review.black.counts[c] ? CLASSIFICATION_META[c].color : undefined }}>
                  {review.black.counts[c]}
                </span>
              </motion.li>
            ))}
          </AnimatePresence>
        </motion.ul>
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((e) => !e)}
          className="flex w-full items-center justify-center gap-1 border-t border-border py-2 text-xs text-muted-foreground hover:text-foreground"
        >
          {expanded ? "Show fewer" : "Show all 10"}
          <motion.span animate={{ rotate: expanded ? 180 : 0 }}>
            <ChevronDown className="size-4" />
          </motion.span>
        </button>
      </div>

      <div className="grid grid-cols-[2.5rem_minmax(0,1fr)_2.5rem] items-center rounded-2xl border border-border bg-foreground/[0.03] px-3 py-3">
        <span className="-mx-2 rounded-lg bg-ivory py-1 text-center text-sm font-bold text-background">
          <CountUp value={review.white.gameRating} />
        </span>
        <span className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Trophy className="size-4 text-brass" /> Game Rating
        </span>
        <span className="-mx-2 rounded-lg border border-border bg-background py-1 text-center text-sm font-bold">
          <CountUp value={review.black.gameRating} />
        </span>
      </div>

      <button type="button" onClick={onStart} className={cn(cta("emerald", "lg"), "w-full")}>
        <Play className="size-4 fill-current" /> Start Review
      </button>
    </div>
  );
}
