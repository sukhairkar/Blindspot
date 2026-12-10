import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, BookOpen, ChevronLeft, ChevronRight, Eye, GitBranch, Lightbulb, RotateCcw, Sparkles, Undo2 } from "lucide-react";
import { useEffect, useRef } from "react";
import type { AnalyzedMove, EngineLine } from "@/types";
import { ClassificationBadge } from "@/components/ClassificationBadge";
import { CoachBubble } from "@/components/workspace/SummaryPanel";
import { CLASSIFICATION_META, formatEval } from "@/lib/classification";
import { cn } from "@/lib/utils";
import { useApp } from "@/store/app";

export const RANK_COLORS = ["#81B64C", "#D49A45", "#4CC3E6", "#9aa3b5", "#9aa3b5"];

export type VariationView = { kind: "whatif" | "line" | "best"; sans: string[]; idx: number; startPly: number };

const smallBtn =
  "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full border border-border bg-foreground/5 px-3.5 text-xs font-semibold transition-colors hover:bg-foreground/10 disabled:opacity-40";

function EvalPill({ line }: { line: EngineLine }) {
  const ev = { cp: line.evalCp, mate: line.mate };
  const whiteUp = line.mate !== null ? line.mate > 0 : (line.evalCp ?? 0) >= 0;
  return (
    <span
      className={cn(
        "inline-flex h-6 min-w-12 shrink-0 items-center justify-center rounded-md px-1.5 font-mono text-[11px] font-bold tabular-nums",
        whiteUp ? "bg-ivory text-background" : "border border-border bg-background text-ivory",
      )}
    >
      {formatEval(ev)}
    </span>
  );
}

/** Ranked engine lines. Clicking one hands it to `onPick`. */
export function LineList({
  lines,
  onPick,
  startPly,
  pickLabel,
}: {
  lines: EngineLine[] | null;
  onPick: (line: EngineLine) => void;
  /** Ply number of the first move in each line, for move numbering. */
  startPly: number;
  pickLabel: string;
}) {
  if (lines === null) {
    return (
      <ul aria-label="Engine is thinking" className="space-y-1.5">
        {[0, 1, 2].map((i) => (
          <li key={i} className="h-10 animate-pulse rounded-xl bg-foreground/5" />
        ))}
      </ul>
    );
  }
  if (lines.length === 0) return <p className="text-sm text-muted-foreground">The game is over in this position.</p>;
  return (
    <motion.ul className="space-y-1.5" initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.05 } } }}>
      {lines.map((l, i) => (
        <motion.li key={`${l.rank}-${l.san.join("")}`} variants={{ hidden: { opacity: 0, y: 6 }, show: { opacity: 1, y: 0 } }}>
          <button
            type="button"
            onClick={() => onPick(l)}
            aria-label={`${pickLabel} line ${l.rank}: ${l.san.join(" ")}, evaluation ${formatEval({ cp: l.evalCp, mate: l.mate })}`}
            className="grid w-full grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-2 rounded-xl border border-border bg-foreground/[0.03] px-2.5 py-2 text-left transition-colors hover:border-emerald/60 hover:bg-emerald/5"
          >
            <span
              className="flex size-5 items-center justify-center rounded-full text-[10px] font-bold text-background"
              style={{ background: RANK_COLORS[i] ?? "#9aa3b5" }}
            >
              {l.rank}
            </span>
            <EvalPill line={l} />
            <span className="truncate font-mono text-xs">
              {l.san.map((s, k) => {
                const ply = startPly + k;
                const num = ply % 2 === 1 ? `${Math.ceil(ply / 2)}. ` : k === 0 ? `${Math.ceil(ply / 2)}... ` : "";
                return (
                  <span key={k} className={k === 0 ? "font-bold text-foreground" : "text-muted-foreground"}>
                    {num}
                    {s}{" "}
                  </span>
                );
              })}
            </span>
          </button>
        </motion.li>
      ))}
    </motion.ul>
  );
}

function SectionTitle({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mb-2 flex items-center gap-2 font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
      {icon}
      {children}
    </div>
  );
}

export function CoachPanel({
  move,
  variation,
  liveLines,
  retry,
  showCoach,
  onPreviewBest,
  onRetry,
  onShowBest,
  onExit,
  onVarStep,
  onVarJump,
  onPlayLine,
}: {
  move: AnalyzedMove | undefined;
  variation: VariationView | null;
  liveLines: EngineLine[] | null;
  retry: { state: "idle" | "wrong" | "solved"; showBest: boolean } | null;
  showCoach: boolean;
  onPreviewBest: () => void;
  onRetry: () => void;
  onShowBest: () => void;
  onExit: () => void;
  onVarStep: (d: -1 | 1) => void;
  onVarJump: (idx: number) => void;
  onPlayLine: (line: EngineLine) => void;
}) {
  if (variation) {
    const title = variation.kind === "whatif" ? "What if…" : variation.kind === "best" ? "Best line preview" : "Engine line preview";
    return (
      <motion.div
        key="whatif"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-2xl border border-cyan/40 bg-cyan/[0.06] p-3"
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 font-display text-lg font-bold">
            <GitBranch className="size-4 text-cyan" /> {title}
          </h3>
          <span className="rounded-full bg-cyan/15 px-2 py-0.5 font-mono text-[10px] text-cyan uppercase">Exploring</span>
        </div>
        <div className="flex flex-wrap gap-1.5" role="list" aria-label="Variation moves">
          {variation.sans.map((s, k) => {
            const ply = variation.startPly + k;
            const on = k + 1 === variation.idx;
            return (
              <motion.button
                key={`${k}-${s}`}
                type="button"
                role="listitem"
                onClick={() => onVarJump(k + 1)}
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{
                  opacity: k + 1 > variation.idx ? 0.5 : 1,
                  scale: 1,
                  boxShadow: on
                    ? ["0 0 0 0 rgba(76,195,230,.0)", "0 0 16px 2px rgba(76,195,230,.55)", "0 0 0 0 rgba(76,195,230,.0)"]
                    : "0 0 0 0 rgba(0,0,0,0)",
                }}
                transition={{ boxShadow: { duration: 1.6, repeat: on ? Infinity : 0 }, type: "spring", stiffness: 420, damping: 24 }}
                className={cn(
                  "rounded-full border px-2.5 py-1 font-mono text-xs font-semibold",
                  on ? "border-cyan bg-cyan/20 text-foreground" : "border-border bg-background/60 text-muted-foreground",
                )}
              >
                {ply % 2 === 1 ? `${Math.ceil(ply / 2)}.` : `${Math.ceil(ply / 2)}…`} {s}
              </motion.button>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" className={smallBtn} aria-label="Variation back" disabled={variation.idx <= 0} onClick={() => onVarStep(-1)}>
            <ChevronLeft className="size-4" />
          </button>
          <button type="button" className={smallBtn} aria-label="Variation forward" disabled={variation.idx >= variation.sans.length} onClick={() => onVarStep(1)}>
            <ChevronRight className="size-4" />
          </button>
          <button type="button" className={cn(smallBtn, "ml-auto border-cyan/50 text-cyan")} onClick={onExit}>
            <Undo2 className="size-3.5" /> Back to game <kbd className="rounded border border-border px-1 font-mono text-[9px]">Esc</kbd>
          </button>
        </div>
        <div className="mt-3 border-t border-border pt-3">
          <SectionTitle icon={<Sparkles className="size-3" />}>Top 3 best moves here</SectionTitle>
          <LineList lines={liveLines ? liveLines.slice(0, 3) : null} onPick={onPlayLine} startPly={variation.startPly + variation.idx} pickLabel="Play" />
        </div>
      </motion.div>
    );
  }

  if (!move) {
    return (
      <CoachBubble text="This is the starting position. Step forward with the arrows, or play any move on the board to explore a what-if line." />
    );
  }

  const meta = CLASSIFICATION_META[move.classification];
  const notBest = move.bestMoveUci !== move.uci;

  if (retry) {
    return (
      <motion.div key="retry" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl border border-brass/40 bg-brass/[0.07] p-3">
        <h3 className="flex items-center gap-2 font-display text-lg font-bold">
          <RotateCcw className="size-4 text-brass" /> Retry: find a better move than {move.san}
        </h3>
        <div className="mt-2">
          <AnimatePresence mode="wait">
            <motion.p
              key={retry.state}
              role="status"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className={cn("text-sm", retry.state === "solved" ? "font-semibold text-emerald" : retry.state === "wrong" ? "text-coral" : "text-muted-foreground")}
            >
              {retry.state === "solved"
                ? `Yes! ${move.bestMoveSan} is the best move.`
                : retry.state === "wrong"
                  ? "Not quite. That isn't the strongest move, so try again."
                  : `${move.color === "w" ? "White" : "Black"} to move. Drag a piece or tap two squares.`}
            </motion.p>
          </AnimatePresence>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {retry.state !== "solved" && (
            <button type="button" className={smallBtn} onClick={onShowBest} disabled={retry.showBest}>
              <Eye className="size-3.5" /> Show best move
            </button>
          )}
          <button type="button" className={cn(smallBtn, "ml-auto")} onClick={onExit}>
            <ArrowLeft className="size-3.5" /> Back to game
          </button>
        </div>
      </motion.div>
    );
  }

  const coachId = useApp((s) => s.coachId);
  const coachComment = move.coachComments?.[coachId] ?? move.coachText;

  return (
    <div className="space-y-3">
      {move.openingName && (
        <motion.div
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          className="inline-flex max-w-full items-center gap-2 rounded-full border border-border bg-foreground/5 py-1 pr-3 pl-1 text-xs"
        >
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full" style={{ background: CLASSIFICATION_META.book.color }}>
            <BookOpen className="size-3.5 text-background" />
          </span>
          <span className="truncate">{move.openingName}</span>
        </motion.div>
      )}
      <motion.div
        key={move.ply}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18 }}
        className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border p-3"
        style={{ borderColor: `${meta.color}66`, background: `${meta.color}14` }}
      >
        <ClassificationBadge type={move.classification} size={34} />
        <h3 className="min-w-0 font-display text-lg leading-tight font-bold">
          <span className="font-mono">{move.san}</span> is {meta.article}
        </h3>
        <span className="rounded-md bg-background px-2 py-1 font-mono text-xs font-bold">{formatEval(move.evalAfter)}</span>
      </motion.div>
      {showCoach && coachComment && <CoachBubble text={coachComment} tone={meta.color} />}
      <div className="flex flex-wrap items-center gap-2">
        {notBest ? (
          <>
            <span className="flex items-center gap-1.5 text-sm">
              <Lightbulb className="size-4 text-emerald" /> Best was <span className="font-mono font-bold text-emerald">{move.bestMoveSan}</span>
            </span>
            <button type="button" className={cn(smallBtn, "ml-auto")} onClick={onPreviewBest}>
              <Eye className="size-3.5" /> Preview best
            </button>
            <button type="button" className={cn(smallBtn, "border-brass/50 text-brass")} onClick={onRetry}>
              <RotateCcw className="size-3.5" /> Retry
            </button>
          </>
        ) : (
          <span className="text-sm text-muted-foreground">Nothing better here — play a different move on the board to explore.</span>
        )}
      </div>
    </div>
  );
}

export function MoveList({ moves, currentPly, onSelect }: { moves: AnalyzedMove[]; currentPly: number; onSelect: (ply: number) => void }) {
  const listRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const list = listRef.current;
    const el = list?.querySelector<HTMLElement>(`[data-ply="${currentPly}"]`);
    if (!list || !el) return;
    const top = el.offsetTop - list.clientHeight / 2 + el.clientHeight / 2;
    list.scrollTo({ top, behavior: "smooth" });
  }, [currentPly]);

  const pairs: [AnalyzedMove | undefined, AnalyzedMove | undefined][] = [];
  for (let i = 0; i < moves.length; i += 2) pairs.push([moves[i], moves[i + 1]]);

  const cell = (m: AnalyzedMove | undefined) => {
    if (!m) return <span />;
    const on = m.ply === currentPly;
    return (
      <button
        type="button"
        data-ply={m.ply}
        aria-current={on ? "step" : undefined}
        aria-label={`${Math.ceil(m.ply / 2)}${m.color === "w" ? "." : "..."} ${m.san}, ${CLASSIFICATION_META[m.classification].label}`}
        onClick={() => onSelect(m.ply)}
        className={cn(
          "relative flex h-8 min-w-0 items-center gap-1.5 rounded-lg px-2 text-left font-mono text-[13px] transition-colors",
          on ? "font-bold text-foreground" : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
        )}
      >
        {on && (
          <motion.span
            layoutId="active-move"
            className="absolute inset-0 rounded-lg border border-emerald/50 bg-emerald/15 shadow-[0_0_18px_-6px_var(--emerald)]"
            transition={{ type: "spring", stiffness: 520, damping: 38 }}
          />
        )}
        <span className="relative truncate">{m.san}</span>
        {m.classification !== "good" && m.classification !== "excellent" && m.classification !== "book" && (
          <ClassificationBadge type={m.classification} size={15} className="relative" />
        )}
      </button>
    );
  };

  return (
    <ol ref={listRef} aria-label="Moves" className="relative max-h-72 overflow-y-auto pr-1 lg:max-h-none lg:min-h-0 lg:grow">
      {pairs.map(([w, b], i) => (
        <li key={i} className="grid grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)] items-center gap-1 odd:bg-foreground/[0.025]">
          <span className="text-right font-mono text-xs text-muted-foreground/70">{i + 1}.</span>
          {cell(w)}
          {cell(b)}
        </li>
      ))}
    </ol>
  );
}
