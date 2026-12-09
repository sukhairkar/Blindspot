import { ANALYSIS_CONFIG } from "../config/analysisConfig";
import type { RatingEstimate } from "../types/backend";

const { anchors, minElo, maxElo, disclaimer } = ANALYSIS_CONFIG.ratingEstimate;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Estimates single-game performance Elo via piecewise-linear interpolation across accuracy anchors.
 */
export function estimateGameRating(accuracy: number): RatingEstimate {
  const firstAnchor = anchors[0];
  const lastAnchor = anchors[anchors.length - 1];
  const clampedAcc = clamp(accuracy, firstAnchor.accuracy, lastAnchor.accuracy);

  let rawElo = firstAnchor.elo;

  for (let i = 0; i < anchors.length - 1; i++) {
    const low = anchors[i];
    const high = anchors[i + 1];
    if (clampedAcc >= low.accuracy && clampedAcc <= high.accuracy) {
      const span = high.accuracy - low.accuracy;
      const t = span > 0 ? (clampedAcc - low.accuracy) / span : 0;
      rawElo = low.elo + t * (high.elo - low.elo);
      break;
    }
  }

  const rounded = Math.round(clamp(rawElo, minElo, maxElo) / 5) * 5;
  const elo = clamp(rounded, minElo, maxElo);

  return {
    elo,
    isEstimate: true,
    basis: `Single-game accuracy (${clampedAcc.toFixed(1)}%)`,
    disclaimer,
  };
}
