import type { Classification } from "@/types";
import { CLASSIFICATION_META } from "@/lib/classification";

const INK = "#0B0D12";

function Glyph({ type }: { type: Classification }) {
  const text = (t: string, size = 15, x = 16) => (
    <text
      x={x}
      y={21.5}
      textAnchor="middle"
      fontSize={size}
      fontWeight={900}
      fontFamily="'Bricolage Grotesque', system-ui, sans-serif"
      fill="#fff"
      letterSpacing="-1"
    >
      {t}
    </text>
  );
  switch (type) {
    case "brilliant":
      return text("!!", 17);
    case "great":
      return text("!", 18);
    case "inaccuracy":
      return text("?!", 15);
    case "mistake":
      return text("?", 18);
    case "blunder":
      return text("??", 15);
    case "best":
      return (
        <path
          d="m16 7.5 2.5 5.3 5.8.7-4.3 4 1.1 5.700L16 20.400l-5.1 2.8 1.1-5.7-4.3-4 5.8-.700Z"
          fill="#fff"
        />
      );
    case "excellent":
      return (
        <path
          d="M9.5 16.5 14 21l9-10"
          fill="none"
          stroke="#fff"
          strokeWidth="3.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    case "good":
      return (
        <path
          d="M11 16.8 14.6 20.2 21 12.5"
          fill="none"
          stroke={INK}
          strokeOpacity=".8"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    case "book":
      return (
        <g fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
          <path d="M16 11.500c-2-1.5-4.5-1.8-7-1.300v10.500c2.5-.5 5-.2 7 1.3 2-1.5 4.5-1.8 7-1.300V10.200c-2.5-.5-5-.2-7 1.300Z" />
          <path d="M16 11.500V22" />
        </g>
      );
    case "miss":
      return (
        <path
          d="m11 11 10 10M21 11 11 21"
          stroke="#fff"
          strokeWidth="3.2"
          strokeLinecap="round"
          fill="none"
        />
      );
  }
}

/** Original Blindspot move-classification badge. */
export function ClassificationBadge({
  type,
  size = 22,
  className,
}: {
  type: Classification;
  size?: number;
  className?: string;
}) {
  const meta = CLASSIFICATION_META[type];
  const square = type === "book";
  const diamond = type === "brilliant";
  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      role="img"
      aria-label={meta.label}
      className={className}
      style={{ filter: `drop-shadow(0 2px 4px ${meta.color}66)`, flexShrink: 0 }}
    >
      {square ? (
        <rect x="2" y="2" width="28" height="28" rx="8" fill={meta.color} />
      ) : diamond ? (
        <rect x="3.5" y="3.5" width="25" height="25" rx="7" fill={meta.color} transform="rotate(45 16 16)" />
      ) : (
        <circle cx="16" cy="16" r="14" fill={meta.color} />
      )}
      {/* gloss */}
      <ellipse cx="16" cy="9.5" rx={diamond ? 7 : 10} ry="5" fill="#fff" opacity=".22" />
      <circle cx="16" cy="16" r="12.5" fill="none" stroke="#000" strokeOpacity={diamond ? 0 : 0.14} />
      <Glyph type={type} />
    </svg>
  );
}
