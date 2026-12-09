import { ANALYSIS_CONFIG } from "../config/analysisConfig";

const {
  multiplier,
  decayRate,
  offset,
  volatilityWindowSize,
  volatilityFloor,
  volatilityCap,
  harmonicFloor,
  volatilityWeight,
  harmonicWeight,
} = ANALYSIS_CONFIG.accuracy;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function stdDev(values: number[]): number {
  if (values.length <= 1) return 0;
  const mean = values.reduce((acc, v) => acc + v, 0) / values.length;
  const variance =
    values.reduce((acc, v) => acc + (v - mean) * (v - mean), 0) / values.length;
  return Math.sqrt(variance);
}

/**
 * Computes per-move accuracy (0-100) from win-percentage drop using the Lichess exponential formula.
 */
export function computeMoveAccuracy(winPercentDrop: number): number {
  const drop = Math.max(0, winPercentDrop);
  const raw = multiplier * Math.exp(decayRate * drop) + offset;
  return clamp(raw, 0, 100);
}

/**
 * Computes a player's overall game accuracy (0-100, rounded to 1 decimal place) by blending
 * a volatility-weighted mean and a harmonic mean over non-book moves (or all moves if 100% book).
 */
export function computePlayerAccuracy(
  moves: Array<{ winPctBefore: number; moveAccuracy: number; isBook: boolean }>
): number {
  if (moves.length === 0) return 0;

  const nonBookMoves = moves.filter((m) => !m.isBook);
  const activeMoves = nonBookMoves.length > 0 ? nonBookMoves : moves;

  const n = activeMoves.length;
  const windowSize = Math.min(volatilityWindowSize, n);
  const halfWindow = Math.floor(windowSize / 2);

  let weightedSum = 0;
  let weightTotal = 0;
  let reciprocalSum = 0;

  for (let i = 0; i < n; i++) {
    const start = Math.max(0, Math.min(i - halfWindow, n - windowSize));
    const end = Math.min(n, start + windowSize);
    const windowWinPcts = activeMoves
      .slice(start, end)
      .map((m) => m.winPctBefore);

    const weight = clamp(
      stdDev(windowWinPcts),
      volatilityFloor,
      volatilityCap
    );
    const acc = clamp(activeMoves[i].moveAccuracy, 0, 100);

    weightedSum += weight * acc;
    weightTotal += weight;
    reciprocalSum += 1 / Math.max(harmonicFloor, acc);
  }

  const volatilityWeightedMean =
    weightTotal > 0 ? weightedSum / weightTotal : 0;
  const harmonicMean = reciprocalSum > 0 ? n / reciprocalSum : 0;

  const blended =
    volatilityWeight * volatilityWeightedMean + harmonicWeight * harmonicMean;
  const clamped = clamp(blended, 0, 100);
  return Math.round(clamped * 10) / 10;
}
