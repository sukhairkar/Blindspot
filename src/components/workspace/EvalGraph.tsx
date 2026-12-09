import { motion } from "framer-motion";
import { useRef, useState } from "react";
import type { AnalyzedMove } from "@/types";
import { ClassificationBadge } from "@/components/ClassificationBadge";
import { CLASSIFICATION_META, formatEval, whiteShare } from "@/lib/classification";

const W = 600;
const H = 150;

function dotColor(m: AnalyzedMove): string | null {
  if (!m.isKeyMoment) return null;
  if (m.classification === "great" || m.classification === "brilliant") return CLASSIFICATION_META.great.color;
  if (m.classification === "mistake") return CLASSIFICATION_META.mistake.color;
  return CLASSIFICATION_META.blunder.color;
}

export function moveLabel(m: AnalyzedMove) {
  return `${Math.ceil(m.ply / 2)}${m.color === "w" ? "." : "..."} ${m.san}`;
}

/** White/black area chart of the evaluation; click anywhere to jump to that move. */
export function EvalGraph({
  moves,
  currentPly,
  onSelect,
}: {
  moves: AnalyzedMove[];
  currentPly: number;
  onSelect: (ply: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const n = moves.length;
  const x = (ply: number) => (ply / n) * W;
  const y = (m: AnalyzedMove) => H * (1 - whiteShare(m.evalAfter));
  const pts = [`0,${H / 2}`, ...moves.map((m) => `${x(m.ply).toFixed(1)},${y(m).toFixed(1)}`)];
  const line = `M${pts.join(" L")}`;
  const area = `${line} L${W},${H} L0,${H} Z`;
  const hovered = hover !== null ? moves[hover - 1] : undefined;

  function plyAt(clientX: number) {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return 1;
    return Math.min(n, Math.max(1, Math.round(((clientX - r.left) / r.width) * n)));
  }

  return (
    <div
      ref={ref}
      className="relative cursor-pointer overflow-hidden rounded-2xl border border-border bg-background"
      onPointerMove={(e) => setHover(plyAt(e.clientX))}
      onPointerLeave={() => setHover(null)}
      onClick={(e) => onSelect(plyAt(e.clientX))}
    >
      <motion.div
        initial={{ clipPath: "inset(0 100% 0 0)" }}
        animate={{ clipPath: "inset(0 0% 0 0)" }}
        transition={{ duration: 1.5, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
      >
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block h-36 w-full" role="img" aria-label="Evaluation graph across the game">
          <path d={area} fill="var(--ivory)" opacity=".92" />
          <path d={line} fill="none" stroke="var(--emerald)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          <line x1="0" x2={W} y1={H / 2} y2={H / 2} stroke="var(--coral)" strokeOpacity=".55" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
          {currentPly > 0 && (
            <line x1={x(currentPly)} x2={x(currentPly)} y1="0" y2={H} stroke="var(--brass)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          )}
          {hover !== null && (
            <line x1={x(hover)} x2={x(hover)} y1="0" y2={H} stroke="var(--cyan)" strokeOpacity=".8" vectorEffect="non-scaling-stroke" />
          )}
        </svg>
      </motion.div>

      {/* key-moment dots sit in HTML so they stay round at any width */}
      {moves.map((m, i) => {
        const color = dotColor(m);
        if (!color) return null;
        return (
          <motion.button
            key={m.ply}
            type="button"
            aria-label={`Jump to ${moveLabel(m)}, ${CLASSIFICATION_META[m.classification].label}`}
            className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background"
            style={{ left: `${(m.ply / n) * 100}%`, top: `${(1 - whiteShare(m.evalAfter)) * 100}%`, background: color }}
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.3 + (i / n) * 1.3, type: "spring", stiffness: 500, damping: 18 }}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(m.ply);
            }}
          >
            <span className="pulse-beacon absolute inset-0 rounded-full" style={{ background: color, animationDelay: `${(i % 5) * 0.3}s` }} />
          </motion.button>
        );
      })}

      {hovered && (
        <div
          className="glass pointer-events-none absolute top-2 z-10 flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs whitespace-nowrap"
          style={{
            left: `${Math.min(78, Math.max(2, (hovered.ply / n) * 100 - 12))}%`,
          }}
        >
          <ClassificationBadge type={hovered.classification} size={16} />
          <span className="font-semibold">{moveLabel(hovered)}</span>
          <span className="font-mono text-muted-foreground">{formatEval(hovered.evalAfter)}</span>
        </div>
      )}
    </div>
  );
}
