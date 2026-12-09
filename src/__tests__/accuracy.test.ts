import { describe, expect, it } from "vitest";
import {
  computeMoveAccuracy,
  computePlayerAccuracy,
} from "../analysis/accuracy";

describe("accuracy", () => {
  describe("computeMoveAccuracy", () => {
    it("returns ~100 for 0 win% drop and decreases monotonically with drop", () => {
      const acc0 = computeMoveAccuracy(0);
      const acc2 = computeMoveAccuracy(2);
      const acc10 = computeMoveAccuracy(10);
      const acc30 = computeMoveAccuracy(30);

      expect(acc0).toBeGreaterThan(99.9);
      expect(acc0).toBeLessThanOrEqual(100);
      expect(acc2).toBeLessThan(acc0);
      expect(acc10).toBeLessThan(acc2);
      expect(acc30).toBeLessThan(acc10);
    });

    it("clamps extreme win% drops into [0, 100]", () => {
      expect(computeMoveAccuracy(100)).toBe(0);
      expect(computeMoveAccuracy(-5)).toBeLessThanOrEqual(100);
      expect(computeMoveAccuracy(-5)).toBeGreaterThan(99.9);
    });
  });

  describe("computePlayerAccuracy", () => {
    it("returns 0 for empty move lists", () => {
      expect(computePlayerAccuracy([])).toBe(0);
    });

    it("ignores book moves when non-book moves are present", () => {
      const acc = computePlayerAccuracy([
        { winPctBefore: 50, moveAccuracy: 40, isBook: true },
        { winPctBefore: 50, moveAccuracy: 95, isBook: false },
        { winPctBefore: 51, moveAccuracy: 95, isBook: false },
      ]);
      expect(acc).toBe(95);
    });

    it("falls back to all moves when 100% of moves are book moves", () => {
      const acc = computePlayerAccuracy([
        { winPctBefore: 50, moveAccuracy: 98, isBook: true },
        { winPctBefore: 51, moveAccuracy: 98, isBook: true },
      ]);
      expect(acc).toBe(98);
    });

    it("weights volatile stretches more heavily than flat positions", () => {
      // Moves 0-3 are flat (winPctBefore ~50, accuracy 60), moves 4-7 are volatile (swinging win%, accuracy 98)
      const acc = computePlayerAccuracy([
        { winPctBefore: 50, moveAccuracy: 60, isBook: false },
        { winPctBefore: 50, moveAccuracy: 60, isBook: false },
        { winPctBefore: 50, moveAccuracy: 60, isBook: false },
        { winPctBefore: 50, moveAccuracy: 60, isBook: false },
        { winPctBefore: 20, moveAccuracy: 98, isBook: false },
        { winPctBefore: 80, moveAccuracy: 98, isBook: false },
        { winPctBefore: 25, moveAccuracy: 98, isBook: false },
        { winPctBefore: 75, moveAccuracy: 98, isBook: false },
      ]);
      // Simple average is 79.0; volatility weighting pushes weighted mean up above 90, blended with harmonic (~74.4)
      expect(acc).toBeGreaterThan(80);
      expect(acc).toBeLessThan(98);
    });

    it("uses harmonicFloor safely when moveAccuracy is 0", () => {
      const acc = computePlayerAccuracy([
        { winPctBefore: 50, moveAccuracy: 0, isBook: false },
        { winPctBefore: 50, moveAccuracy: 100, isBook: false },
      ]);
      // weightedMean = 50, harmonicMean = 2 / (1/1 + 1/100) ≈ 1.98, blend ≈ 26.0
      expect(acc).toBeCloseTo(26.0, 1);
    });

    it("handles a single move cleanly and rounds to 1 decimal place", () => {
      const acc = computePlayerAccuracy([
        { winPctBefore: 52, moveAccuracy: 87.34, isBook: false },
      ]);
      expect(acc).toBe(87.3);
    });
  });
});
