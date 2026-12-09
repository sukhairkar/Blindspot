import { ANALYSIS_CONFIG } from "../config/analysisConfig";
import { computeMoveAccuracy } from "../analysis/accuracy";
import {
  computeWinPercentDrop,
  evalToMoverWinPercent,
  evalToSortableCp,
} from "../analysis/winProbability";
import type {
  Classification,
  MoveClassificationInput,
  MoveClassificationOutput,
} from "../types/backend";
import { isPieceSacrifice } from "./material";

const clsCfg = ANALYSIS_CONFIG.classification;

/**
 * Creates a zero-initialized count map across all 10 move classifications.
 */
export function createEmptyCounts(): Record<Classification, number> {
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

/**
 * Classifies a played chess move into one of 10 categories using win-probability drops,
 * multi-PV gaps, tactical sacrifices, and opening-book status.
 */
export function classifyMove(
  input: MoveClassificationInput
): MoveClassificationOutput {
  const { winPctBefore, winPctAfter, winPercentDrop: rawWinDrop } =
    computeWinPercentDrop(
      input.evalBeforeBest,
      input.evalAfterPlayed,
      input.color
    );

  const isExactBest =
    input.bestMoveUci !== "" &&
    input.uci.toLowerCase() === input.bestMoveUci.toLowerCase();

  // If the player played the engine's #1 choice, suppress small cross-depth eval noise.
  const winPercentDrop =
    isExactBest && rawWinDrop <= clsCfg.excellentMaxWinLoss ? 0 : rawWinDrop;
  const moveAccuracy = computeMoveAccuracy(winPercentDrop);

  let classification: Classification;

  if (input.isBookMove) {
    classification = "book";
  } else if (
    input.prevOpponentWinDrop >= clsCfg.miss.minOpponentWinLoss &&
    winPercentDrop >= clsCfg.miss.minMissedGain &&
    winPercentDrop >= clsCfg.miss.minMoverWinLoss &&
    // Only label "miss" when the player failed to seize an edge/equality;
    // dropping into a clearly losing position (>20% drop below 45%) is a blunder.
    !(winPercentDrop > clsCfg.mistakeMaxWinLoss && winPctAfter < 45.0)
  ) {
    classification = "miss";
  } else {
    const sortableBefore = evalToSortableCp(input.evalBeforeBest);
    const moverCpBefore = input.color === "w" ? sortableBefore : -sortableBefore;

    const canBeBrilliant =
      winPercentDrop <= clsCfg.brilliant.maxWinLoss &&
      winPctAfter >= clsCfg.brilliant.minWinPctAfter &&
      moverCpBefore <= clsCfg.brilliant.maxAlreadyWinningCp &&
      isPieceSacrifice(input.fenBefore, input.uci, input.fenAfter, input.color);

    const secondBestGap =
      input.evalBeforeSecondBest !== null
        ? winPctBefore -
          evalToMoverWinPercent(input.evalBeforeSecondBest, input.color)
        : 0;
    const isOnlyMove =
      input.evalBeforeSecondBest !== null &&
      secondBestGap >= clsCfg.great.minSecondBestGap;
    const isTurnaround =
      winPctBefore < clsCfg.great.turnaroundBeforeMax &&
      winPctAfter >= clsCfg.great.turnaroundAfterMin;
    const canBeGreat =
      isExactBest &&
      winPercentDrop <= clsCfg.great.maxWinLoss &&
      (isOnlyMove || isTurnaround);

    if (canBeBrilliant) {
      classification = "brilliant";
    } else if (canBeGreat) {
      classification = "great";
    } else if (isExactBest || winPercentDrop <= clsCfg.bestMaxWinLoss) {
      classification = "best";
    } else if (winPercentDrop <= clsCfg.excellentMaxWinLoss) {
      classification = "excellent";
    } else if (winPercentDrop <= clsCfg.goodMaxWinLoss) {
      classification = "good";
    } else if (winPercentDrop <= clsCfg.inaccuracyMaxWinLoss) {
      classification = "inaccuracy";
    } else if (winPercentDrop <= clsCfg.mistakeMaxWinLoss) {
      classification = "mistake";
    } else {
      classification = "blunder";
    }
  }

  const isKeyMoment =
    clsCfg.keyMomentClasses.includes(classification) ||
    winPercentDrop >= clsCfg.keyMomentMinSwingWinPct;

  return {
    classification,
    winPctBefore,
    winPctAfter,
    winPercentDrop,
    moveAccuracy,
    isKeyMoment,
  };
}
