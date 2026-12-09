import { ANALYSIS_CONFIG } from "../config/analysisConfig";
import type { PerspectiveEval } from "../types/backend";

const { cpCoefficient, wdlBlendWeight, mateBaseCp, mateStepCp } =
  ANALYSIS_CONFIG.winProbability;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Converts a centipawn evaluation to a 0-100 win percentage using the Lichess logistic curve.
 */
export function cpToWinPercent(cp: number): number {
  const raw = 50 + 50 * (2 / (1 + Math.exp(cpCoefficient * cp)) - 1);
  return clamp(raw, 0, 100);
}

/**
 * Converts a White-perspective WDL per-mille triple `[whiteWin, draw, blackWin]`
 * into White's Expected Points percentage (0-100).
 */
export function wdlToWhiteWinPercent(wdl: [number, number, number]): number {
  const [win, draw, loss] = wdl;
  const total = win + draw + loss;
  if (total <= 0) return 50;
  return clamp(((win + 0.5 * draw) / total) * 100, 0, 100);
}

/**
 * Converts a White-perspective evaluation (mate, blended WDL + cp, or cp) into White's win percentage (0-100).
 * Blending Stockfish 19's engine WDL with the human-calibrated cp sigmoid prevents 3400-Elo draw/loss
 * steepness from over-penalizing ordinary human inaccuracies as blunders.
 */
export function evalToWhiteWinPercent(ev: PerspectiveEval): number {
  if (ev.mate !== null) {
    if (ev.mate > 0) return 100;
    if (ev.mate < 0) return 0;
    return 50;
  }
  if (ev.wdl) {
    const wdlWin = wdlToWhiteWinPercent(ev.wdl);
    if (ev.cp !== null) {
      const cpWin = cpToWinPercent(ev.cp);
      return clamp(
        wdlBlendWeight * wdlWin + (1 - wdlBlendWeight) * cpWin,
        0,
        100
      );
    }
    return wdlWin;
  }
  if (ev.cp !== null) {
    return cpToWinPercent(ev.cp);
  }
  return 50;
}

/**
 * Converts a White-perspective evaluation into the mover's (`color`) win percentage (0-100).
 */
export function evalToMoverWinPercent(
  ev: PerspectiveEval,
  color: "w" | "b"
): number {
  const whiteWin = evalToWhiteWinPercent(ev);
  return color === "w" ? whiteWin : 100 - whiteWin;
}

/**
 * Maps a White-perspective evaluation (cp or mate) onto a single sortable centipawn scale
 * where mate-in-N maps to ±(mateBaseCp - |N| * mateStepCp).
 */
export function evalToSortableCp(ev: PerspectiveEval): number {
  if (ev.mate !== null) {
    if (ev.mate === 0) return 0;
    const magnitude = mateBaseCp - Math.abs(ev.mate) * mateStepCp;
    return ev.mate > 0 ? magnitude : -magnitude;
  }
  if (ev.cp !== null) {
    return ev.cp;
  }
  return 0;
}

/**
 * Computes mover win percentages before (best play) and after (played move) along with the non-negative drop.
 */
export function computeWinPercentDrop(
  evalBeforeBest: PerspectiveEval,
  evalAfterPlayed: PerspectiveEval,
  color: "w" | "b"
): { winPctBefore: number; winPctAfter: number; winPercentDrop: number } {
  const winPctBefore = evalToMoverWinPercent(evalBeforeBest, color);
  const winPctAfter = evalToMoverWinPercent(evalAfterPlayed, color);
  const winPercentDrop = Math.max(0, winPctBefore - winPctAfter);
  return { winPctBefore, winPctAfter, winPercentDrop };
}
