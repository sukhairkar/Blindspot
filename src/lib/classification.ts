import type { Classification } from "@/types";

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

export const CLASSIFICATION_META: Record<
  Classification,
  { label: string; color: string; article: string }
> = {
  brilliant: { label: "Brilliant", color: "#26C2A3", article: "a brilliant move" },
  great: { label: "Great", color: "#4B9CD3", article: "a great move" },
  best: { label: "Best", color: "#81B64C", article: "the best move" },
  excellent: { label: "Excellent", color: "#96BC4B", article: "an excellent move" },
  good: { label: "Good", color: "#A8C66C", article: "a good move" },
  book: { label: "Book", color: "#B58863", article: "a book move" },
  inaccuracy: { label: "Inaccuracy", color: "#F0C15A", article: "an inaccuracy" },
  mistake: { label: "Mistake", color: "#E6912C", article: "a mistake" },
  miss: { label: "Miss", color: "#E05A6D", article: "a miss" },
  blunder: { label: "Blunder", color: "#E04F4F", article: "a blunder" },
};

export const KEY_CLASSIFICATIONS: Classification[] = [
  "brilliant",
  "great",
  "mistake",
  "miss",
  "blunder",
];

export function emptyCounts(): Record<Classification, number> {
  return {
    brilliant: 0,
    great: 0,
    best: 0,
    excellent: 0,
    good: 0,
    book: 0,
    inaccuracy: 0,
    mistake: 0,
    miss: 0,
    blunder: 0,
  };
}

/** Format an evaluation from White's point of view, e.g. "+1.4", "-0.3", "M3". */
export function formatEval(ev: { cp: number | null; mate: number | null }): string {
  if (ev.mate !== null) return `${ev.mate < 0 ? "-" : ""}M${Math.abs(ev.mate)}`;
  const cp = ev.cp ?? 0;
  const v = cp / 100;
  return `${v > 0 ? "+" : ""}${v.toFixed(Math.abs(v) >= 10 ? 0 : 1)}`;
}

/** Share of the eval bar that belongs to White, 0..1. */
export function whiteShare(ev: { cp: number | null; mate: number | null }): number {
  if (ev.mate !== null) return ev.mate > 0 ? 0.97 : 0.03;
  const cp = ev.cp ?? 0;
  const s = 1 / (1 + Math.exp(-cp / 260));
  return Math.min(0.97, Math.max(0.03, s));
}
