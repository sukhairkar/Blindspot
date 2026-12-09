import { useState, useId } from "react";
import type { AnalyzedMove, Classification } from "../types";
import { evalToGraphPawns, formatEval } from "../utils/chessHelpers";
import { CLASSIFICATION_META } from "../icons/ClassificationIcon";

interface EvalGraphProps {
  moves: AnalyzedMove[];
  currentPly?: number;
  onSelectPly: (ply: number) => void;
  height?: number;
}

function getDotColor(cls: Classification): string {
  switch (cls) {
    case "great":
      return "var(--cls-great)";
    case "mistake":
      return "var(--cls-mistake)";
    case "blunder":
      return "var(--cls-blunder)";
    case "brilliant":
      return "var(--cls-brilliant)";
    case "miss":
      return "var(--cls-miss)";
    case "inaccuracy":
      return "var(--cls-inaccuracy)";
    default:
      return "var(--cls-best)";
  }
}

export function EvalGraph({
  moves,
  currentPly,
  onSelectPly,
  height = 144,
}: EvalGraphProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const clipAboveId = useId();
  const clipBelowId = useId();

  const width = 520;
  const padX = 8;
  const padY = 10;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;
  const midY = padY + plotH / 2;

  const total = moves.length;
  const points = moves.map((m, idx) => {
    const pawns = evalToGraphPawns(m.evalAfter.cp, m.evalAfter.mate);
    const x =
      total > 1 ? padX + (idx / (total - 1)) * plotW : padX + plotW / 2;
    // +10 pawns => padY (top), -10 pawns => padY + plotH (bottom)
    const y = midY - (pawns / 10) * (plotH / 2);
    return { x, y, move: m };
  });

  if (points.length === 0) {
    return (
      <div className="h-32 rounded-xl bg-canvas border border-border-subtle flex items-center justify-center text-xs text-ink-muted">
        No evaluation data available
      </div>
    );
  }

  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");

  const firstX = points[0].x.toFixed(1);
  const lastX = points[points.length - 1].x.toFixed(1);
  const areaPath = `${linePath} L${lastX},${midY.toFixed(1)} L${firstX},${midY.toFixed(1)} Z`;

  const hoveredPoint = hoveredIdx !== null ? points[hoveredIdx] : null;
  const activePoint =
    currentPly && currentPly > 0 && currentPly <= points.length
      ? points[currentPly - 1]
      : null;

  return (
    <div className="relative rounded-xl bg-canvas border border-border-subtle p-2 select-none">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto block overflow-visible"
        role="img"
        aria-label="Game evaluation chart. Click any point or key moment marker to inspect that move."
      >
        <defs>
          <clipPath id={clipAboveId}>
            <rect x={0} y={0} width={width} height={midY} />
          </clipPath>
          <clipPath id={clipBelowId}>
            <rect x={0} y={midY} width={width} height={height - midY} />
          </clipPath>
        </defs>

        {/* Subtle dark background regions */}
        <rect
          x={padX}
          y={padY}
          width={plotW}
          height={plotH / 2}
          fill="rgba(255, 255, 255, 0.03)"
          rx="4"
        />
        <rect
          x={padX}
          y={midY}
          width={plotW}
          height={plotH / 2}
          fill="rgba(0, 0, 0, 0.25)"
          rx="4"
        />

        {/* White advantage area (above 0 line) */}
        <path
          d={areaPath}
          fill="var(--eval-white)"
          fillOpacity="0.88"
          clipPath={`url(#${clipAboveId})`}
        />

        {/* Black advantage area (below 0 line) */}
        <path
          d={areaPath}
          fill="var(--eval-black)"
          fillOpacity="0.95"
          clipPath={`url(#${clipBelowId})`}
        />

        {/* Center 0.0 line */}
        <line
          x1={padX}
          y1={midY}
          x2={width - padX}
          y2={midY}
          stroke="var(--border-strong)"
          strokeWidth="1"
          strokeDasharray="3 3"
        />

        {/* Crisp evaluation contour */}
        <path
          d={linePath}
          fill="none"
          stroke="var(--text-secondary)"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />

        {/* Active ply indicator line */}
        {activePoint && (
          <line
            x1={activePoint.x}
            y1={padY}
            x2={activePoint.x}
            y2={padY + plotH}
            stroke="var(--accent-primary)"
            strokeWidth="1.5"
          />
        )}

        {/* Hovered crosshair */}
        {hoveredPoint && (
          <line
            x1={hoveredPoint.x}
            y1={padY}
            x2={hoveredPoint.x}
            y2={padY + plotH}
            stroke="var(--text-primary)"
            strokeOpacity="0.45"
            strokeWidth="1"
          />
        )}

        {/* Invisible vertical hit slices for smooth hover/click on every move */}
        {points.map((pt, idx) => {
          const sliceW = total > 1 ? plotW / (total - 1) : plotW;
          return (
            <rect
              key={`hit-${pt.move.ply}`}
              x={pt.x - sliceW / 2}
              y={padY}
              width={Math.max(6, sliceW)}
              height={plotH}
              fill="transparent"
              className="cursor-pointer"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onClick={() => onSelectPly(pt.move.ply)}
            />
          );
        })}

        {/* Colored dots on key moments */}
        {points.map((pt, idx) => {
          if (!pt.move.isKeyMoment) return null;
          const color = getDotColor(pt.move.classification);
          const isHovered = hoveredIdx === idx;
          return (
            <g
              key={`dot-${pt.move.ply}`}
              className="cursor-pointer"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onClick={() => onSelectPly(pt.move.ply)}
            >
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isHovered ? 6.5 : 4.6}
                fill={color}
                stroke="var(--bg-canvas)"
                strokeWidth="1.6"
              />
            </g>
          );
        })}

        {/* Hover dot */}
        {hoveredPoint && !hoveredPoint.move.isKeyMoment && (
          <circle
            cx={hoveredPoint.x}
            cy={hoveredPoint.y}
            r={4}
            fill="var(--text-primary)"
            stroke="var(--bg-canvas)"
            strokeWidth="1.5"
            pointerEvents="none"
          />
        )}
      </svg>

      {/* Hover Tooltip */}
      {hoveredPoint && (
        <div
          className="pointer-events-none absolute top-2 z-20 -translate-x-1/2 rounded-lg bg-surface-elevated border border-border-strong px-2.5 py-1.5 shadow-[var(--shadow-popover)] text-xs whitespace-nowrap flex items-center gap-2"
          style={{
            left: `${Math.max(16, Math.min(84, (hoveredPoint.x / width) * 100))}%`,
          }}
        >
          <span className="font-mono font-semibold text-ink-primary">
            {Math.ceil(hoveredPoint.move.ply / 2)}
            {hoveredPoint.move.color === "w" ? "." : "..."}
            {hoveredPoint.move.san}
          </span>
          <span className="font-mono text-ink-secondary tabular-nums">
            {formatEval(
              hoveredPoint.move.evalAfter.cp,
              hoveredPoint.move.evalAfter.mate
            )}
          </span>
          {hoveredPoint.move.isKeyMoment && (
            <span
              className="text-[11px] font-semibold"
              style={{
                color: CLASSIFICATION_META[hoveredPoint.move.classification].colorVar,
              }}
            >
              {CLASSIFICATION_META[hoveredPoint.move.classification].label}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
