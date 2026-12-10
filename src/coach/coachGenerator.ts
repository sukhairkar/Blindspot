import type {
  AnalyzedMove,
  CoachExplanationInput,
  CoachExplanationResult,
  PlayerSummary,
  TacticalMotif,
} from "../types/backend";
import type { CoachId } from "./coaches";
import {
  formatPersonaGameSummary,
  formatPersonaMoveComment,
} from "./personas";
import { detectTacticalMotifs } from "./tacticsDetector";

const PIECE_LABELS: Record<string, string> = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};

function formatPieceLabel(piece?: string): string {
  if (!piece) return "piece";
  return PIECE_LABELS[piece] ?? piece;
}

function formatRefutation(refSan: string[], maxPlies = 3): string {
  return refSan.slice(0, maxPlies).join(" ").trim();
}

function bestMoveSuggestion(input: CoachExplanationInput): string {
  const best = input.bestMoveSan.trim();
  if (!best || best === input.san.trim()) return "";
  return best;
}

function formatErrorMoveText(
  input: CoachExplanationInput,
  motifs: TacticalMotif[]
): string {
  const played = input.san.trim();
  const best = bestMoveSuggestion(input);
  const refStr = formatRefutation(input.refutationLineSan, 3);
  const top = motifs[0];
  const secondary = motifs[1];

  if (!top) {
    if (input.classification === "miss") {
      return best
        ? `${played} misses a critical opportunity. ${best} was much stronger.`
        : `${played} misses a critical opportunity in the position.`;
    }
    if (input.classification === "blunder") {
      return `${played} is a critical blunder${refStr ? ` allowing ${refStr}` : ""}.${best ? ` ${best} was needed here.` : ""}`;
    }
    if (input.classification === "mistake") {
      return `${played} is a mistake that concedes the advantage${refStr ? ` after ${refStr}` : ""}.${best ? ` ${best} was stronger.` : ""}`;
    }
    return `${played} is slightly imprecise.${best ? ` Playing ${best} kept tighter control.` : ""}`;
  }

  switch (top.type) {
    case "missed_mate": {
      const mateDist = Math.abs(input.evalBefore.mate ?? 1);
      return best
        ? `${played} misses a forced checkmate in ${mateDist}! ${best} finished the game directly.`
        : `${played} misses a forced checkmate in ${mateDist}!`;
    }

    case "mate_threat_allowed": {
      const mateIn = Math.abs(input.evalAfter.mate ?? 1);
      return `${played} blunders into forced checkmate in ${mateIn}${refStr ? ` after ${refStr}` : ""}.${best ? ` ${best} was required to defend.` : ""}`;
    }

    case "fork": {
      const isMissedFork = top.description.startsWith("Missed");
      if (isMissedFork) {
        return best
          ? `${played} misses a tactical fork with ${best}${top.targetSquare ? ` on ${top.targetSquare}` : ""}.`
          : `${played} misses a tactical fork in the position.`;
      }
      const refFirst = input.refutationLineSan[0] ?? "";
      return `${played} walks into a fork${refFirst ? ` with ${refFirst}` : ""}${top.targetSquare ? ` on ${top.targetSquare}` : ""}.${best ? ` ${best} avoided the tactic.` : ""}`;
    }

    case "pin_or_skewer": {
      const isMissedPin = top.description.startsWith("Missed");
      const kindWord = top.description.includes("skewer") ? "skewer" : "pin";
      if (isMissedPin) {
        return best
          ? `${played} misses a decisive ${kindWord} with ${best}.`
          : `${played} misses a decisive ${kindWord}.`;
      }
      const refFirst = input.refutationLineSan[0] ?? "";
      return `${played} allows a dangerous ${kindWord}${refFirst ? ` with ${refFirst}` : ""}${top.targetSquare ? ` targeting ${top.targetSquare}` : ""}.${best ? ` ${best} kept everything protected.` : ""}`;
    }

    case "hanging_piece": {
      const pieceWord = formatPieceLabel(top.piece);
      const sqWord = top.targetSquare ? ` on ${top.targetSquare}` : "";
      return `${played} leaves the ${pieceWord}${sqWord} hanging${refStr ? `, punished by ${refStr}` : ""}.${best ? ` ${best} was much safer.` : ""}`;
    }

    case "lost_material": {
      const diff = top.materialDiff ?? 1;
      const lossWord =
        diff >= 8
          ? "decisive material"
          : diff >= 3
            ? "significant material"
            : "a pawn";
      const extraMotif =
        secondary?.type === "fork"
          ? " to a fork"
          : secondary?.type === "pin_or_skewer"
            ? " to a pin"
            : "";
      return `${played} loses ${lossWord}${extraMotif}${refStr ? ` after ${refStr}` : ""}.${best ? ` Playing ${best} kept the balance.` : ""}`;
    }

    case "missed_capture": {
      const capWord = top.piece ? ` the ${formatPieceLabel(top.piece)}` : "";
      return best
        ? `${played} misses a winning capture with ${best} (winning${capWord || " material"}).`
        : `${played} misses a winning capture.`;
    }

    case "missed_check": {
      return best
        ? `${played} misses a strong check with ${best} that kept the initiative.`
        : `${played} misses a strong check in the position.`;
    }
  }
}

/**
 * Generates concise, natural-language coaching commentary for a single move
 * using tactical motif detection, best move SAN, and refutation lines.
 */
export function generateMoveCoachText(
  input: CoachExplanationInput
): CoachExplanationResult {
  const played = input.san.trim();

  if (input.classification === "brilliant") {
    const mateForMover =
      input.evalAfter.mate !== null &&
      ((input.color === "w" && input.evalAfter.mate > 0) ||
        (input.color === "b" && input.evalAfter.mate < 0));
    const text = mateForMover
      ? `Brilliant sacrifice! ${played} shatters the defense and forces checkmate in ${Math.abs(input.evalAfter.mate!)}.`
      : `Brilliant sacrifice! ${played} boldly gives up material to seize a dangerous initiative.`;
    return { text, motifs: [] };
  }

  if (input.classification === "great") {
    const lineNote =
      input.bestLineSan.length > 1
        ? ` Follow-up ${input.bestLineSan.slice(0, 3).join(" ")} keeps full control.`
        : "";
    return {
      text: `Great find! ${played} was the only move to hold the position together.${lineNote}`,
      motifs: [],
    };
  }

  if (input.classification === "book") {
    return { text: "Standard opening theory.", motifs: [] };
  }

  if (input.classification === "best") {
    return {
      text: `${played} is the top engine choice here.`,
      motifs: [],
    };
  }

  if (input.classification === "excellent") {
    return {
      text: `${played} is an accurate move that keeps the position on track.`,
      motifs: [],
    };
  }

  if (input.classification === "good") {
    return {
      text: `${played} is a solid, playable move.`,
      motifs: [],
    };
  }

  // inaccuracy | mistake | miss | blunder
  const motifs = detectTacticalMotifs(input);
  const text = formatErrorMoveText(input, motifs);
  return { text, motifs };
}

function getLastOpeningName(moves: AnalyzedMove[]): string | undefined {
  for (let i = moves.length - 1; i >= 0; i--) {
    if (moves[i].openingName) {
      return moves[i].openingName;
    }
  }
  return undefined;
}

function countEvalSwings(moves: AnalyzedMove[]): number {
  let swings = 0;
  let prevSign = 0;
  for (const m of moves) {
    const cp =
      m.evalAfter.mate !== null
        ? m.evalAfter.mate > 0
          ? 1000
          : -1000
        : m.evalAfter.cp;
    if (cp === null) continue;
    const sign = cp >= 150 ? 1 : cp <= -150 ? -1 : 0;
    if (sign !== 0 && prevSign !== 0 && sign !== prevSign) {
      swings++;
    }
    if (sign !== 0) {
      prevSign = sign;
    }
  }
  return swings;
}

/**
 * Generates a deterministic one-line game summary for the Summary screen's coach bubble.
 */
export function generateGameCoachSummary(params: {
  white: PlayerSummary;
  black: PlayerSummary;
  result: string;
  moves: AnalyzedMove[];
}): string {
  const { white, black, result, moves } = params;
  if (moves.length === 0) {
    return "No moves were played in this game.";
  }

  const totalPlies = moves.length;
  const totalMoves = Math.ceil(totalPlies / 2);
  const opening = getLastOpeningName(moves);
  const openingClause = opening ? ` in the ${opening}` : "";

  const winner =
    result === "1-0" ? "White" : result === "0-1" ? "Black" : null;
  const loser = winner === "White" ? "Black" : winner === "Black" ? "White" : null;
  const winnerSummary =
    winner === "White" ? white : winner === "Black" ? black : null;
  const loserColor = loser === "White" ? "w" : loser === "Black" ? "b" : null;

  const lastMove = moves[moves.length - 1];
  const endedInCheckmate = lastMove.san.includes("#");
  const totalBlunders = white.counts.blunder + black.counts.blunder;
  const keyMoments = moves.filter((m) => m.isKeyMoment).length;
  const evalSwings = countEvalSwings(moves);

  // Draw summary variants
  if (result === "1/2-1/2") {
    if (white.accuracy >= 85 && black.accuracy >= 85 && totalBlunders === 0) {
      return `A well-played, balanced draw${openingClause} where both sides neutralized threats with high accuracy.`;
    }
    if (totalBlunders >= 3 || evalSwings >= 2) {
      return `A sharp, back-and-forth tactical battle${openingClause} with major swings from both sides that ended in a draw.`;
    }
    return `A competitive draw${openingClause} after ${totalMoves} moves, with neither side able to break through.`;
  }

  if (!winner || !loser || !winnerSummary) {
    return `An unfinished game${openingClause} after ${totalMoves} moves (${white.accuracy.toFixed(1)}% vs ${black.accuracy.toFixed(1)}% accuracy).`;
  }

  // Opening collapse: very short game or decisive early blunder by the loser
  const earlyLoserBlunder = moves.some(
    (m) =>
      m.ply <= 20 &&
      m.color === loserColor &&
      (m.classification === "blunder" || m.classification === "mistake")
  );
  if (totalPlies <= 34 || (earlyLoserBlunder && totalPlies <= 46)) {
    return `${winner} capitalized on an early opening collapse by ${loser}${openingClause}, sealing victory in ${totalMoves} moves.`;
  }

  // Mutual blunders
  if (
    totalBlunders >= 4 ||
    (white.counts.blunder >= 2 && black.counts.blunder >= 2)
  ) {
    return `A turbulent game filled with mutual blunders${openingClause}, with ${winner} landing the final decisive blow.`;
  }

  // Checkmate endgame attack vs general checkmate
  if (endedInCheckmate && totalPlies >= 48) {
    return `${winner} built relentless endgame pressure${openingClause} and broke through with a decisive checkmate attack on move ${totalMoves}.`;
  }

  if (endedInCheckmate) {
    if (winnerSummary.counts.brilliant > 0) {
      return `${winner} unleashed a brilliant sacrifice${openingClause} and closed out the attack with checkmate.`;
    }
    return `${winner} seized the initiative${openingClause} and finished the game with a clinical checkmate.`;
  }

  // Clean positional win
  if (winnerSummary.accuracy >= 85 && winnerSummary.counts.blunder === 0) {
    return `${winner} delivered a clean positional win (${winnerSummary.accuracy.toFixed(1)}% accuracy)${openingClause}, steadily outplaying ${loser}.`;
  }

  // Sharp tactical swings
  if (evalSwings >= 2 || keyMoments >= 6) {
    return `A sharp game with big tactical swings${openingClause}, where ${winner} navigated the complications to claim the win.`;
  }

  // Default decisive result
  return `${winner} converted the advantage${openingClause} after ${loser}'s critical slips, wrapping up the win in ${totalMoves} moves.`;
}

/**
 * Generates move commentary for both Klara and Rei using detected tactical motifs.
 */
export function generateCoachMoveComments(
  input: CoachExplanationInput
): Record<CoachId, string> {
  const isError =
    input.classification === "inaccuracy" ||
    input.classification === "mistake" ||
    input.classification === "miss" ||
    input.classification === "blunder";
  const motifs = isError ? detectTacticalMotifs(input) : [];
  return {
    klara: formatPersonaMoveComment(input, motifs, "klara"),
    rei: formatPersonaMoveComment(input, motifs, "rei"),
  };
}

/**
 * Generates Summary-screen coach bubble lines for both Klara and Rei.
 */
export function generateCoachGameSummaries(params: {
  white: PlayerSummary;
  black: PlayerSummary;
  result: string;
  moves: AnalyzedMove[];
}): Record<CoachId, string> {
  return {
    klara: formatPersonaGameSummary(params, "klara"),
    rei: formatPersonaGameSummary(params, "rei"),
  };
}
