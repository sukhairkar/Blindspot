import { Chess, type Color, type Move, type PieceSymbol, type Square } from "chess.js";
import { ANALYSIS_CONFIG, PIECE_VALUES } from "../config/analysisConfig";
import type {
  CoachExplanationInput,
  PerspectiveEval,
  TacticalMotif,
  TacticalMotifType,
} from "../types/backend";

const PIECE_NAMES: Record<PieceSymbol, string> = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};

const ORTHOGONAL_DIRS: readonly [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

const DIAGONAL_DIRS: readonly [number, number][] = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

const FILES = "abcdefgh";

function oppositeColor(color: Color): Color {
  return color === "w" ? "b" : "w";
}

function colorLabel(color: Color): string {
  return color === "w" ? "White" : "Black";
}

function parseUci(uci: string): {
  from: Square;
  to: Square;
  promotion?: PieceSymbol;
} | null {
  const trimmed = uci.trim().toLowerCase();
  if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(trimmed)) {
    return null;
  }
  return {
    from: trimmed.slice(0, 2) as Square,
    to: trimmed.slice(2, 4) as Square,
    promotion:
      trimmed.length === 5 ? (trimmed[4] as PieceSymbol) : undefined,
  };
}

function tryLoadChess(fen: string): Chess | null {
  try {
    return new Chess(fen);
  } catch {
    return null;
  }
}

function tryPlayUci(chess: Chess, uci: string): Move | null {
  const parsed = parseUci(uci);
  if (!parsed) return null;
  try {
    return chess.move(parsed);
  } catch {
    return null;
  }
}

function squareToCoords(sq: Square): [number, number] {
  return [FILES.indexOf(sq[0]), Number(sq[1]) - 1];
}

function coordsToSquare(file: number, rank: number): Square | null {
  if (file < 0 || file > 7 || rank < 0 || rank > 7) return null;
  return `${FILES[file]}${rank + 1}` as Square;
}

function getMaterialBalance(chess: Chess, perspective: Color): number {
  let balance = 0;
  for (const row of chess.board()) {
    for (const cell of row) {
      if (!cell) continue;
      const val = PIECE_VALUES[cell.type] ?? 0;
      balance += cell.color === perspective ? val : -val;
    }
  }
  return balance;
}

function isMateForSide(ev: PerspectiveEval, side: Color): boolean {
  if (ev.mate === null || ev.mate === 0) return false;
  return side === "w" ? ev.mate > 0 : ev.mate < 0;
}

function evalToMoverCp(ev: PerspectiveEval, mover: Color): number | null {
  if (ev.mate !== null) {
    const sign = isMateForSide(ev, mover) ? 1 : -1;
    return sign * (10_000 - Math.abs(ev.mate) * 10);
  }
  if (ev.cp === null) return null;
  return mover === "w" ? ev.cp : -ev.cp;
}

function seePieceRank(type: PieceSymbol): number {
  return type === "k" ? 100 : (PIECE_VALUES[type] ?? 0);
}

/**
 * Static exchange evaluation (SEE) for a capture move starting from `fenBefore`.
 * Returns net material gain in pawn units from the mover's perspective.
 */
function estimateCaptureSee(fenBefore: string, moveUci: string): number {
  const chess = tryLoadChess(fenBefore);
  if (!chess) return 0;

  const firstMove = tryPlayUci(chess, moveUci);
  if (!firstMove || !firstMove.isCapture() || !firstMove.captured) {
    return 0;
  }

  const targetSq = firstMove.to;
  const promotionBonus = firstMove.promotion
    ? (PIECE_VALUES[firstMove.promotion] ?? 0) - PIECE_VALUES.p
    : 0;
  const gains: number[] = [
    (PIECE_VALUES[firstMove.captured] ?? 0) + promotionBonus,
  ];
  let pieceOnSquareValue =
    PIECE_VALUES[firstMove.promotion ?? firstMove.piece] ?? 0;

  // Simulate alternating lowest-value recaptures on targetSq
  for (let ply = 0; ply < 16; ply++) {
    const recaptures = chess
      .moves({ verbose: true })
      .filter((m) => m.to === targetSq);
    if (recaptures.length === 0) break;

    recaptures.sort((a, b) => {
      const va = seePieceRank((a.promotion ?? a.piece) as PieceSymbol);
      const vb = seePieceRank((b.promotion ?? b.piece) as PieceSymbol);
      return va - vb;
    });

    const chosen = recaptures[0];
    const promoDelta = chosen.promotion
      ? (PIECE_VALUES[chosen.promotion] ?? 0) - PIECE_VALUES.p
      : 0;
    gains.push(pieceOnSquareValue + promoDelta);
    pieceOnSquareValue = PIECE_VALUES[chosen.promotion ?? chosen.piece] ?? 0;
    chess.move(chosen);
  }

  // Fold minimax from the tail; index 0 is forced (already played) so do not clamp index 0
  for (let i = gains.length - 1; i >= 1; i--) {
    const nextVal = i + 1 < gains.length ? Math.max(0, gains[i + 1]) : 0;
    gains[i] = gains[i] - nextVal;
  }
  return gains[0] - (gains.length > 1 ? Math.max(0, gains[1]) : 0);
}

interface RefutationSimulation {
  materialLossAgainstMover: number;
  capturedMoverSquares: Set<Square>;
  largestLostPiece?: { type: PieceSymbol; square: Square };
}

function simulateRefutation(
  fenAfter: string,
  moverColor: Color,
  refutationLineUci: string[]
): RefutationSimulation {
  const result: RefutationSimulation = {
    materialLossAgainstMover: 0,
    capturedMoverSquares: new Set<Square>(),
  };

  const chess = tryLoadChess(fenAfter);
  if (!chess || refutationLineUci.length === 0) {
    return result;
  }

  const startBalance = getMaterialBalance(chess, moverColor);
  const maxPlies = Math.min(
    refutationLineUci.length,
    ANALYSIS_CONFIG.coach.refutationLookaheadPlies
  );

  let largestVal = -1;
  for (let i = 0; i < maxPlies; i++) {
    const move = tryPlayUci(chess, refutationLineUci[i]);
    if (!move) break;

    if (move.isCapture() && move.captured && move.color !== moverColor) {
      // For en passant, the captured pawn was on [toFile, fromRank], otherwise move.to
      const capSq = move.isEnPassant()
        ? (`${move.to[0]}${move.from[1]}` as Square)
        : move.to;
      result.capturedMoverSquares.add(capSq);
      const val = PIECE_VALUES[move.captured] ?? 0;
      if (val > largestVal) {
        largestVal = val;
        result.largestLostPiece = { type: move.captured, square: capSq };
      }
    }
  }

  const endBalance = getMaterialBalance(chess, moverColor);
  result.materialLossAgainstMover = startBalance - endBalance;
  return result;
}

interface ForkMatch {
  fromRefutation: boolean;
  attackerPiece: PieceSymbol;
  attackerSquare: Square;
  targets: { type: PieceSymbol; square: Square }[];
  moveSan: string;
}

function inspectMoveForFork(
  fen: string,
  moveUci: string,
  attackerColor: Color,
  fromRefutation: boolean,
  fallbackSan?: string
): ForkMatch | null {
  const chess = tryLoadChess(fen);
  if (!chess) return null;
  const move = tryPlayUci(chess, moveUci);
  if (!move || move.color !== attackerColor) return null;

  const movedType = (move.promotion ?? move.piece) as PieceSymbol;
  const movedValue = PIECE_VALUES[movedType] ?? 0;
  const victimColor = oppositeColor(attackerColor);

  const targets: { type: PieceSymbol; square: Square }[] = [];
  for (const row of chess.board()) {
    for (const cell of row) {
      if (!cell || cell.color !== victimColor) continue;

      const attackers = chess.attackers(cell.square, attackerColor);
      if (!attackers.includes(move.to)) continue;

      const targetValue = PIECE_VALUES[cell.type] ?? 0;
      const isKing = cell.type === "k";
      const isHigherValue = targetValue > movedValue;
      const isUndefended = chess.attackers(cell.square, victimColor).length === 0;

      if (isKing || isHigherValue || isUndefended) {
        targets.push({ type: cell.type, square: cell.square });
      }
    }
  }

  if (targets.length < 2) return null;

  return {
    fromRefutation,
    attackerPiece: movedType,
    attackerSquare: move.to,
    targets,
    moveSan: fallbackSan || move.san,
  };
}

interface PinOrSkewerMatch {
  fromRefutation: boolean;
  kind: "pin" | "skewer";
  attackerPiece: PieceSymbol;
  attackerSquare: Square;
  frontPiece: { type: PieceSymbol; square: Square };
  backPiece: { type: PieceSymbol; square: Square };
  moveSan: string;
}

function inspectMoveForPinOrSkewer(
  fen: string,
  moveUci: string,
  attackerColor: Color,
  fromRefutation: boolean,
  fallbackSan?: string
): PinOrSkewerMatch | null {
  const chess = tryLoadChess(fen);
  if (!chess) return null;
  const move = tryPlayUci(chess, moveUci);
  if (!move || move.color !== attackerColor) return null;

  const movedType = (move.promotion ?? move.piece) as PieceSymbol;
  if (movedType !== "b" && movedType !== "r" && movedType !== "q") {
    return null;
  }

  const victimColor = oppositeColor(attackerColor);
  const dirs: readonly [number, number][] =
    movedType === "b"
      ? DIAGONAL_DIRS
      : movedType === "r"
        ? ORTHOGONAL_DIRS
        : [...ORTHOGONAL_DIRS, ...DIAGONAL_DIRS];

  const [startFile, startRank] = squareToCoords(move.to);

  for (const [df, dr] of dirs) {
    let front: { type: PieceSymbol; square: Square } | null = null;

    for (let step = 1; step < 8; step++) {
      const sq = coordsToSquare(startFile + df * step, startRank + dr * step);
      if (!sq) break;

      const piece = chess.get(sq);
      if (!piece) continue;

      if (piece.color === attackerColor) {
        break;
      }

      if (!front) {
        front = { type: piece.type, square: sq };
        continue;
      }

      // Second enemy piece along the same ray
      const back = { type: piece.type, square: sq };
      const frontVal = PIECE_VALUES[front.type] ?? 0;
      const backVal = PIECE_VALUES[back.type] ?? 0;
      const attackerVal = PIECE_VALUES[movedType] ?? 0;

      // Pin: front non-king piece shields a King or strictly higher-value piece behind it
      if (front.type !== "k" && (back.type === "k" || backVal > frontVal)) {
        return {
          fromRefutation,
          kind: "pin",
          attackerPiece: movedType,
          attackerSquare: move.to,
          frontPiece: front,
          backPiece: back,
          moveSan: fallbackSan || move.san,
        };
      }

      // Skewer: King (or higher-value piece than attacker) in front shields a valuable piece behind
      const isKingSkewer =
        front.type === "k" &&
        (backVal >= 3 || chess.attackers(back.square, victimColor).length === 0);
      const isValueSkewer =
        front.type !== "k" &&
        frontVal > attackerVal &&
        backVal >= 3;

      if (isKingSkewer || isValueSkewer) {
        return {
          fromRefutation,
          kind: "skewer",
          attackerPiece: movedType,
          attackerSquare: move.to,
          frontPiece: front,
          backPiece: back,
          moveSan: fallbackSan || move.san,
        };
      }

      break;
    }
  }

  return null;
}

/**
 * Inspects a played move, best alternative, and engine refutation line to detect
 * deterministic tactical motifs sorted by severity descending (deduplicated by type).
 */
export function detectTacticalMotifs(
  input: CoachExplanationInput
): TacticalMotif[] {
  const candidates: TacticalMotif[] = [];
  const mover = input.color;
  const opponent = oppositeColor(mover);
  const playedSameAsBest =
    input.uci.trim().toLowerCase() === input.bestMoveUci.trim().toLowerCase();
  const refutationSanSlice =
    input.refutationLineSan.length > 0
      ? input.refutationLineSan.slice(
          0,
          ANALYSIS_CONFIG.coach.refutationLookaheadPlies
        )
      : undefined;

  // 1. missed_mate
  const moverHadMate = isMateForSide(input.evalBefore, mover);
  const moverStillHasMate = isMateForSide(input.evalAfter, mover);
  if (moverHadMate && !playedSameAsBest && !moverStillHasMate) {
    const mateFlipped = isMateForSide(input.evalAfter, opponent);
    const mateDist = Math.abs(input.evalBefore.mate ?? 1);
    candidates.push({
      type: "missed_mate",
      severity: mateFlipped ? 98 : 95,
      description: `Missed forced checkmate in ${mateDist} (${input.bestMoveSan || input.bestMoveUci}).`,
      refutationSan: refutationSanSlice,
    });
  }

  // 2. mate_threat_allowed
  const opponentHadMate = isMateForSide(input.evalBefore, opponent);
  const opponentHasMateAfter = isMateForSide(input.evalAfter, opponent);
  if (!opponentHadMate && opponentHasMateAfter) {
    const mateIn = Math.abs(input.evalAfter.mate ?? 1);
    candidates.push({
      type: "mate_threat_allowed",
      severity: 90 + Math.max(1, 10 - Math.min(mateIn, 9)),
      description: `Allows forced checkmate in ${mateIn} for ${colorLabel(opponent)}.`,
      refutationSan: refutationSanSlice,
    });
  }

  // 3. lost_material
  const refSim = simulateRefutation(
    input.fenAfter,
    mover,
    input.refutationLineUci
  );
  if (
    refSim.materialLossAgainstMover >=
    ANALYSIS_CONFIG.coach.minMaterialLossPawns
  ) {
    candidates.push({
      type: "lost_material",
      severity: 60 + Math.min(25, refSim.materialLossAgainstMover * 3),
      description: `Loses ${refSim.materialLossAgainstMover} pawn(s) of material in the refutation.`,
      piece: refSim.largestLostPiece?.type,
      targetSquare: refSim.largestLostPiece?.square,
      materialDiff: refSim.materialLossAgainstMover,
      refutationSan: refutationSanSlice,
    });
  }

  // 4. hanging_piece
  const chessAfter = tryLoadChess(input.fenAfter);
  if (chessAfter) {
    let bestHanging: {
      type: PieceSymbol;
      square: Square;
      capturedInPv: boolean;
      score: number;
    } | null = null;

    for (const row of chessAfter.board()) {
      for (const cell of row) {
        if (!cell || cell.color !== mover || cell.type === "k") continue;

        const attackers = chessAfter.attackers(cell.square, opponent);
        if (attackers.length === 0) continue;

        const defenders = chessAfter.attackers(cell.square, mover);
        const pieceVal = PIECE_VALUES[cell.type] ?? 0;

        let minAttackerVal = Infinity;
        for (const attSq of attackers) {
          const attPiece = chessAfter.get(attSq);
          if (attPiece) {
            const val = PIECE_VALUES[attPiece.type] ?? 0;
            if (val < minAttackerVal) minAttackerVal = val;
          }
        }

        const capturedInPv = refSim.capturedMoverSquares.has(cell.square);
        const isUndefended = defenders.length === 0;
        const isOutnumbered =
          attackers.length > defenders.length &&
          (isUndefended || minAttackerVal <= pieceVal || capturedInPv);
        const isLowerValueAttack =
          minAttackerVal < pieceVal &&
          (capturedInPv || input.refutationLineUci.length === 0);

        if (isOutnumbered || isLowerValueAttack) {
          const score =
            62 + pieceVal * 3 + (capturedInPv ? 4 : 0) + (isUndefended ? 2 : 0);
          if (!bestHanging || score > bestHanging.score) {
            bestHanging = {
              type: cell.type,
              square: cell.square,
              capturedInPv,
              score,
            };
          }
        }
      }
    }

    if (bestHanging) {
      candidates.push({
        type: "hanging_piece",
        severity: bestHanging.score,
        description: `Leaves the ${PIECE_NAMES[bestHanging.type]} on ${bestHanging.square} undefended or under-defended.`,
        piece: bestHanging.type,
        targetSquare: bestHanging.square,
        materialDiff: PIECE_VALUES[bestHanging.type],
        refutationSan: refutationSanSlice,
      });
    }
  }

  // 5. fork (opponent's first refutation move OR mover's missed bestMove)
  const refutationFirstUci = input.refutationLineUci[0];
  const refutationFork = refutationFirstUci
    ? inspectMoveForFork(
        input.fenAfter,
        refutationFirstUci,
        opponent,
        true,
        input.refutationLineSan[0]
      )
    : null;
  const bestMoveFork =
    !playedSameAsBest && input.bestMoveUci
      ? inspectMoveForFork(
          input.fenBefore,
          input.bestMoveUci,
          mover,
          false,
          input.bestMoveSan
        )
      : null;

  const chosenFork = refutationFork ?? bestMoveFork;
  if (chosenFork) {
    const hasKingTarget = chosenFork.targets.some((t) => t.type === "k");
    const targetList = chosenFork.targets
      .map((t) => `${PIECE_NAMES[t.type]} on ${t.square}`)
      .join(" and ");
    candidates.push({
      type: "fork",
      severity: hasKingTarget ? 86 : 80,
      description: chosenFork.fromRefutation
        ? `Allows a fork with ${chosenFork.moveSan} targeting ${targetList}.`
        : `Missed a fork with ${chosenFork.moveSan} targeting ${targetList}.`,
      piece: chosenFork.attackerPiece,
      targetSquare: chosenFork.attackerSquare,
      refutationSan: chosenFork.fromRefutation ? refutationSanSlice : undefined,
    });
  }

  // 6. pin_or_skewer (opponent's refutation move OR mover's missed bestMove)
  const refutationPin = refutationFirstUci
    ? inspectMoveForPinOrSkewer(
        input.fenAfter,
        refutationFirstUci,
        opponent,
        true,
        input.refutationLineSan[0]
      )
    : null;
  const bestMovePin =
    !playedSameAsBest && input.bestMoveUci
      ? inspectMoveForPinOrSkewer(
          input.fenBefore,
          input.bestMoveUci,
          mover,
          false,
          input.bestMoveSan
        )
      : null;

  const chosenPin = refutationPin ?? bestMovePin;
  if (chosenPin) {
    const involvesKing = chosenPin.backPiece.type === "k" || chosenPin.frontPiece.type === "k";
    const actionPhrase = `${chosenPin.kind} on ${chosenPin.frontPiece.square} against ${PIECE_NAMES[chosenPin.backPiece.type]} on ${chosenPin.backPiece.square}`;
    candidates.push({
      type: "pin_or_skewer",
      severity: involvesKing ? 82 : 76,
      description: chosenPin.fromRefutation
        ? `Allows a ${actionPhrase} after ${chosenPin.moveSan}.`
        : `Missed a ${actionPhrase} with ${chosenPin.moveSan}.`,
      piece: chosenPin.attackerPiece,
      targetSquare: chosenPin.frontPiece.square,
      refutationSan: chosenPin.fromRefutation ? refutationSanSlice : undefined,
    });
  }

  // 7. missed_capture
  if (!playedSameAsBest && input.bestMoveUci) {
    const bestSee = estimateCaptureSee(input.fenBefore, input.bestMoveUci);
    const playedSee = estimateCaptureSee(input.fenBefore, input.uci);
    if (bestSee >= 1 && bestSee > playedSee) {
      const chessBefore = tryLoadChess(input.fenBefore);
      const bestMove = chessBefore
        ? tryPlayUci(chessBefore, input.bestMoveUci)
        : null;
      const capturedPiece = bestMove?.captured;
      candidates.push({
        type: "missed_capture",
        severity: 58 + Math.min(22, bestSee * 2),
        description: `Missed a winning capture (${input.bestMoveSan || input.bestMoveUci}) gaining ~${bestSee} pawn(s).`,
        piece: capturedPiece,
        targetSquare: bestMove?.to,
        materialDiff: bestSee,
      });
    }
  }

  // 8. missed_check
  if (!playedSameAsBest && input.bestMoveUci) {
    const chessBefore = tryLoadChess(input.fenBefore);
    const bestMove = chessBefore
      ? tryPlayUci(chessBefore, input.bestMoveUci)
      : null;
    if (chessBefore && bestMove && chessBefore.isCheck()) {
      const moverCpBefore = evalToMoverCp(input.evalBefore, mover);
      const strongAdvantage =
        (moverCpBefore !== null && moverCpBefore >= 150) ||
        input.winPercentDrop >= 8;
      if (strongAdvantage) {
        candidates.push({
          type: "missed_check",
          severity:
            moverCpBefore !== null && moverCpBefore >= 300 ? 58 : 54,
          description: `Missed a strong check with ${input.bestMoveSan || input.bestMoveUci}.`,
          piece: bestMove.piece,
          targetSquare: bestMove.to,
        });
      }
    }
  }

  // Deduplicate by type keeping highest severity, then sort descending by severity
  const byType = new Map<TacticalMotifType, TacticalMotif>();
  for (const motif of candidates) {
    const existing = byType.get(motif.type);
    if (!existing || motif.severity > existing.severity) {
      byType.set(motif.type, motif);
    }
  }

  return Array.from(byType.values()).sort((a, b) => b.severity - a.severity);
}
