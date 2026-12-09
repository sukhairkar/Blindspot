import type { Classification } from "../types";

export interface ClassificationMeta {
  id: Classification;
  label: string;
  shortSymbol: string;
  colorVar: string;
  textClass: string;
  bgClass: string;
  description: string;
  isTopSummaryRow: boolean;
}

export const CLASSIFICATION_ORDER: Classification[] = [
  "brilliant",
  "great",
  "best",
  "excellent",
  "good",
  "book",
  "inaccuracy",
  "mistake",
  "miss",
  "blunder",
];

export const CLASSIFICATION_META: Record<Classification, ClassificationMeta> = {
  brilliant: {
    id: "brilliant",
    label: "Brilliant",
    shortSymbol: "!!",
    colorVar: "var(--cls-brilliant)",
    textClass: "text-cls-brilliant",
    bgClass: "bg-cls-brilliant",
    description: "A hard-to-find sacrifice or tactic that turns the position.",
    isTopSummaryRow: true,
  },
  great: {
    id: "great",
    label: "Great",
    shortSymbol: "!",
    colorVar: "var(--cls-great)",
    textClass: "text-cls-great",
    bgClass: "bg-cls-great",
    description: "The only strong move in a demanding position.",
    isTopSummaryRow: true,
  },
  best: {
    id: "best",
    label: "Best",
    shortSymbol: "★",
    colorVar: "var(--cls-best)",
    textClass: "text-cls-best",
    bgClass: "bg-cls-best",
    description: "The strongest continuation found by the engine.",
    isTopSummaryRow: true,
  },
  excellent: {
    id: "excellent",
    label: "Excellent",
    shortSymbol: "+",
    colorVar: "var(--cls-excellent)",
    textClass: "text-cls-excellent",
    bgClass: "bg-cls-excellent",
    description: "Almost identical in strength to the engine's top choice.",
    isTopSummaryRow: false,
  },
  good: {
    id: "good",
    label: "Good",
    shortSymbol: "✓",
    colorVar: "var(--cls-good)",
    textClass: "text-cls-good",
    bgClass: "bg-cls-good",
    description: "Solid, practical move that keeps the game on track.",
    isTopSummaryRow: false,
  },
  book: {
    id: "book",
    label: "Book",
    shortSymbol: "B",
    colorVar: "var(--cls-book)",
    textClass: "text-cls-book",
    bgClass: "bg-cls-book",
    description: "Established opening theory.",
    isTopSummaryRow: false,
  },
  inaccuracy: {
    id: "inaccuracy",
    label: "Inaccuracy",
    shortSymbol: "?!",
    colorVar: "var(--cls-inaccuracy)",
    textClass: "text-cls-inaccuracy",
    bgClass: "bg-cls-inaccuracy",
    description: "Gives away a small slice of your advantage.",
    isTopSummaryRow: true,
  },
  mistake: {
    id: "mistake",
    label: "Mistake",
    shortSymbol: "?",
    colorVar: "var(--cls-mistake)",
    textClass: "text-cls-mistake",
    bgClass: "bg-cls-mistake",
    description: "Worsens your position noticeably and hands over initiative.",
    isTopSummaryRow: true,
  },
  miss: {
    id: "miss",
    label: "Miss",
    shortSymbol: "×",
    colorVar: "var(--cls-miss)",
    textClass: "text-cls-miss",
    bgClass: "bg-cls-miss",
    description: "Overlooked a winning tactic or strong punishing reply.",
    isTopSummaryRow: true,
  },
  blunder: {
    id: "blunder",
    label: "Blunder",
    shortSymbol: "??",
    colorVar: "var(--cls-blunder)",
    textClass: "text-cls-blunder",
    bgClass: "bg-cls-blunder",
    description: "A critical slip that shifts the evaluation sharply.",
    isTopSummaryRow: true,
  },
};

interface ClassificationIconProps {
  classification: Classification;
  size?: number;
  className?: string;
  decorative?: boolean;
}

/**
 * Original circular SVG badges with crisp geometric symbols for all 10 move classifications.
 */
export function ClassificationIcon({
  classification,
  size = 20,
  className = "",
  decorative = false,
}: ClassificationIconProps) {
  const meta = CLASSIFICATION_META[classification];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`shrink-0 ${className}`}
      role={decorative ? undefined : "img"}
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : meta.label}
    >
      <circle cx="12" cy="12" r="11" fill={meta.colorVar} />
      <circle
        cx="12"
        cy="12"
        r="10.25"
        stroke="rgba(255,255,255,0.2)"
        strokeWidth="1"
      />
      {renderSymbol(classification)}
    </svg>
  );
}

function renderSymbol(classification: Classification) {
  switch (classification) {
    case "brilliant":
      // Original twin exclamation + subtle sparkle facet
      return (
        <g fill="var(--bg-canvas)">
          <rect x="7.4" y="6" width="2.7" height="7.4" rx="1.35" />
          <circle cx="8.75" cy="16.4" r="1.45" />
          <rect x="13.9" y="6" width="2.7" height="7.4" rx="1.35" />
          <circle cx="15.25" cy="16.4" r="1.45" />
        </g>
      );
    case "great":
      // Bold single exclamation
      return (
        <g fill="var(--bg-canvas)">
          <rect x="10.5" y="5.5" width="3" height="8.4" rx="1.5" />
          <circle cx="12" cy="17" r="1.65" />
        </g>
      );
    case "best":
      // Crisp 5-point geometric star
      return (
        <path
          d="M12 5.2L13.95 9.25L18.4 9.88L15.18 13L15.95 17.42L12 15.32L8.05 17.42L8.82 13L5.6 9.88L10.05 9.25L12 5.2Z"
          fill="var(--bg-canvas)"
        />
      );
    case "excellent":
      // Clean thumbs-up silhouette
      return (
        <path
          d="M9.6 11.1L12.1 6.2C12.5 5.45 13.7 5.7 13.7 6.55V9.8H16.6C17.45 9.8 18.08 10.6 17.88 11.42L16.9 15.5C16.74 16.18 16.14 16.66 15.44 16.66H9.6V11.1ZM6.4 11.1H8.2V16.66H6.4C5.95 16.66 5.6 16.3 5.6 15.86V11.9C5.6 11.46 5.95 11.1 6.4 11.1Z"
          fill="var(--bg-canvas)"
        />
      );
    case "good":
      // Rounded checkmark
      return (
        <path
          d="M7.2 12.4L10.4 15.5L16.9 8.7"
          stroke="var(--bg-canvas)"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    case "book":
      // Open book pages
      return (
        <g stroke="var(--bg-canvas)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 7.5C10.5 6.6 8.3 6.5 6.5 7.1V16.1C8.3 15.5 10.5 15.6 12 16.5C13.5 15.6 15.7 15.5 17.5 16.1V7.1C15.7 6.5 13.5 6.6 12 7.5Z" />
          <line x1="12" y1="7.6" x2="12" y2="16.4" />
        </g>
      );
    case "inaccuracy":
      // "?!" glyph drawn geometrically
      return (
        <g fill="var(--bg-canvas)">
          <path d="M6.4 8.5C6.4 6.9 7.65 5.8 9.35 5.8C11.05 5.8 12.2 6.8 12.2 8.2C12.2 9.4 11.45 10.1 10.45 10.65C9.85 11 9.65 11.35 9.65 12.1V12.5H7.75V11.95C7.75 10.75 8.25 10.05 9.25 9.45C9.95 9.02 10.25 8.7 10.25 8.2C10.25 7.65 9.85 7.3 9.25 7.3C8.65 7.3 8.25 7.7 8.25 8.5H6.4Z" />
          <circle cx="8.7" cy="15.9" r="1.25" />
          <rect x="14.3" y="6" width="2.35" height="7.1" rx="1.15" />
          <circle cx="15.48" cy="15.9" r="1.25" />
        </g>
      );
    case "mistake":
      // Crisp question mark
      return (
        <g fill="var(--bg-canvas)">
          <path d="M8.5 8.9C8.5 6.95 10.05 5.6 12.2 5.6C14.35 5.6 15.85 6.9 15.85 8.75C15.85 10.15 14.95 11 13.75 11.7C13.05 12.12 12.85 12.5 12.85 13.4V13.8H10.75V13.2C10.75 11.8 11.35 11.05 12.5 10.35C13.25 9.88 13.65 9.5 13.65 8.8C13.65 8.05 13.05 7.55 12.15 7.55C11.25 7.55 10.65 8.1 10.65 8.95H8.5Z" />
          <circle cx="11.85" cy="16.9" r="1.45" />
        </g>
      );
    case "miss":
      // Diagonal cross (missed opportunity)
      return (
        <g stroke="var(--text-primary)" strokeWidth="2.6" strokeLinecap="round">
          <line x1="8" y1="8" x2="16" y2="16" />
          <line x1="16" y1="8" x2="8" y2="16" />
        </g>
      );
    case "blunder":
      // Twin question marks "??"
      return (
        <g fill="var(--text-primary)">
          <path d="M5.4 8.7C5.4 7.05 6.65 5.95 8.35 5.95C10.05 5.95 11.2 6.95 11.2 8.4C11.2 9.55 10.45 10.25 9.55 10.8C9 11.15 8.8 11.45 8.8 12.2V12.55H7.05V12C7.05 10.85 7.55 10.15 8.45 9.6C9.1 9.2 9.4 8.9 9.4 8.4C9.4 7.8 8.95 7.45 8.3 7.45C7.65 7.45 7.2 7.9 7.2 8.7H5.4Z" />
          <circle cx="7.9" cy="15.8" r="1.25" />
          <path d="M12.7 8.7C12.7 7.05 13.95 5.95 15.65 5.95C17.35 5.95 18.5 6.95 18.5 8.4C18.5 9.55 17.75 10.25 16.85 10.8C16.3 11.15 16.1 11.45 16.1 12.2V12.55H14.35V12C14.35 10.85 14.85 10.15 15.75 9.6C16.4 9.2 16.7 8.9 16.7 8.4C16.7 7.8 16.25 7.45 15.6 7.45C14.95 7.45 14.5 7.9 14.5 8.7H12.7Z" />
          <circle cx="15.2" cy="15.8" r="1.25" />
        </g>
      );
  }
}
