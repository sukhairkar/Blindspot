import { describe, expect, it } from "vitest";
import { ANALYSIS_CONFIG } from "../config/analysisConfig";
import {
  computeWinPercentDrop,
  cpToWinPercent,
  evalToMoverWinPercent,
  evalToSortableCp,
  evalToWhiteWinPercent,
} from "../analysis/winProbability";

describe("winProbability", () => {
  describe("cpToWinPercent", () => {
    it("returns 50% at 0 cp", () => {
      expect(cpToWinPercent(0)).toBeCloseTo(50, 6);
    });

    it("matches the Lichess logistic formula", () => {
      const k = ANALYSIS_CONFIG.winProbability.cpCoefficient;
      for (const cp of [-600, -150, 100, 300, 800]) {
        const expected = 50 + 50 * (2 / (1 + Math.exp(k * cp)) - 1);
        expect(cpToWinPercent(cp)).toBeCloseTo(expected, 8);
      }
    });

    it("is symmetric around 50%", () => {
      for (const cp of [50, 175, 420, 900]) {
        expect(cpToWinPercent(cp) + cpToWinPercent(-cp)).toBeCloseTo(100, 8);
      }
    });

    it("clamps extreme values to [0, 100]", () => {
      expect(cpToWinPercent(100_000)).toBe(100);
      expect(cpToWinPercent(-100_000)).toBe(0);
    });
  });

  describe("evalToWhiteWinPercent", () => {
    it("maps positive mate to 100 and negative mate to 0", () => {
      expect(evalToWhiteWinPercent({ cp: null, mate: 1 })).toBe(100);
      expect(evalToWhiteWinPercent({ cp: null, mate: 5 })).toBe(100);
      expect(evalToWhiteWinPercent({ cp: null, mate: -1 })).toBe(0);
      expect(evalToWhiteWinPercent({ cp: null, mate: -4 })).toBe(0);
    });

    it("falls back to 50 when both cp and mate are null", () => {
      expect(evalToWhiteWinPercent({ cp: null, mate: null })).toBe(50);
    });

    it("uses cpToWinPercent when cp is provided", () => {
      expect(evalToWhiteWinPercent({ cp: 150, mate: null })).toBeCloseTo(
        cpToWinPercent(150),
        8
      );
    });
  });

  describe("evalToMoverWinPercent", () => {
    it("maintains w/b symmetry for cp and mate evals", () => {
      const evCp = { cp: 220, mate: null };
      const wWin = evalToMoverWinPercent(evCp, "w");
      const bWin = evalToMoverWinPercent(evCp, "b");
      expect(wWin).toBeGreaterThan(50);
      expect(wWin + bWin).toBeCloseTo(100, 8);

      expect(evalToMoverWinPercent({ cp: null, mate: 2 }, "w")).toBe(100);
      expect(evalToMoverWinPercent({ cp: null, mate: 2 }, "b")).toBe(0);
      expect(evalToMoverWinPercent({ cp: null, mate: -3 }, "w")).toBe(0);
      expect(evalToMoverWinPercent({ cp: null, mate: -3 }, "b")).toBe(100);
    });
  });

  describe("evalToSortableCp", () => {
    it("orders faster mates ahead of slower mates and cp evals", () => {
      const m1 = evalToSortableCp({ cp: null, mate: 1 });
      const m3 = evalToSortableCp({ cp: null, mate: 3 });
      const negM1 = evalToSortableCp({ cp: null, mate: -1 });
      const negM3 = evalToSortableCp({ cp: null, mate: -3 });

      expect(m1).toBe(9990);
      expect(m3).toBe(9970);
      expect(negM1).toBe(-9990);
      expect(negM3).toBe(-9970);
      expect(m1).toBeGreaterThan(m3);
      expect(m3).toBeGreaterThan(evalToSortableCp({ cp: 1500, mate: null }));
      expect(negM1).toBeLessThan(negM3);
    });
  });

  describe("computeWinPercentDrop", () => {
    it("computes win% drop for White and Black symmetrically", () => {
      const dropW = computeWinPercentDrop(
        { cp: 100, mate: null },
        { cp: -100, mate: null },
        "w"
      );
      const dropB = computeWinPercentDrop(
        { cp: -100, mate: null },
        { cp: 100, mate: null },
        "b"
      );

      expect(dropW.winPctBefore).toBeCloseTo(dropB.winPctBefore, 8);
      expect(dropW.winPctAfter).toBeCloseTo(dropB.winPctAfter, 8);
      expect(dropW.winPercentDrop).toBeCloseTo(dropB.winPercentDrop, 8);
      expect(dropW.winPercentDrop).toBeGreaterThan(15);
    });

    it("clamps winPercentDrop to 0 when played move evaluates higher than evalBeforeBest", () => {
      const res = computeWinPercentDrop(
        { cp: 50, mate: null },
        { cp: 120, mate: null },
        "w"
      );
      expect(res.winPctAfter).toBeGreaterThan(res.winPctBefore);
      expect(res.winPercentDrop).toBe(0);
    });
  });
});
