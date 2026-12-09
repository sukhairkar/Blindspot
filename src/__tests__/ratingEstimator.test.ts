import { describe, expect, it } from "vitest";
import { ANALYSIS_CONFIG } from "../config/analysisConfig";
import { estimateGameRating } from "../analysis/ratingEstimator";

describe("ratingEstimator", () => {
  it("matches exact anchor points", () => {
    for (const anchor of ANALYSIS_CONFIG.ratingEstimate.anchors) {
      const est = estimateGameRating(anchor.accuracy);
      expect(est.elo).toBe(anchor.elo);
      expect(est.isEstimate).toBe(true);
      expect(est.disclaimer).toBe(ANALYSIS_CONFIG.ratingEstimate.disclaimer);
      expect(est.basis).toContain(anchor.accuracy.toFixed(1));
    }
  });

  it("performs piecewise-linear interpolation between anchors", () => {
    // Midpoint between (0, 200) and (50, 500) is 350
    expect(estimateGameRating(25).elo).toBe(350);
    // Midpoint between (72, 1150) and (80, 1500) is 1325
    expect(estimateGameRating(76).elo).toBe(1325);
    // Midpoint between (80, 1500) and (87, 1850) at 83.5 is 1675
    expect(estimateGameRating(83.5).elo).toBe(1675);
  });

  it("clamps accuracy below 0 and above 100 within [minElo, maxElo]", () => {
    const low = estimateGameRating(-20);
    const high = estimateGameRating(120);

    expect(low.elo).toBe(ANALYSIS_CONFIG.ratingEstimate.minElo);
    expect(high.elo).toBe(2900);
    expect(high.elo).toBeLessThanOrEqual(ANALYSIS_CONFIG.ratingEstimate.maxElo);
  });
});
