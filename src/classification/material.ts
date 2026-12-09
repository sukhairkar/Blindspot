import { Chess, type Square } from "chess.js";
import { ANALYSIS_CONFIG, PIECE_VALUES } from "../config/analysisConfig";

const SACRIFICE_PIECE_TYPES = new Set(["n", "b", "r", "q"]);
const MAX_SEE_DEPTH = 8;

function getAttackerSortOrder(pieceType: string): number {
  if (pieceType === "k") return 100;
  return PIECE_VALUES[pieceType] ?? 0;
}

/**
 * Static Exchange Evaluation (SEE) on `targetSquare` from the side-to-move's perspective.
 * Returns the net material (in pawns) the side-to-move can gain by initiating captures on `targetSquare`.
 */
function computeSquareSee(
  chess: Chess,
  targetSquare: Square,
  depth = 0
): number {
  if (depth >= MAX_SEE_DEPTH) return 0;
  const targetPiece = chess.get(targetSquare);
  if (!targetPiece) return 0;

  const captures = chess
    .moves({ verbose: true })
    .filter(
      (m) => m.to === targetSquare && (m.isCapture() || m.captured !== undefined)
    );
  if (captures.length === 0) return 0;

  captures.sort(
    (a, b) => getAttackerSortOrder(a.piece) - getAttackerSortOrder(b.piece)
  );

  const move = captures[0];
  const capturedVal = PIECE_VALUES[targetPiece.type] ?? 0;
  const promoBonus = move.promotion
    ? (PIECE_VALUES[move.promotion] ?? 0) - (PIECE_VALUES.p ?? 1)
    : 0;

  chess.move(move);
  const replyGain = computeSquareSee(chess, targetSquare, depth + 1);
  chess.undo();

  return Math.max(0, capturedVal + promoBonus - replyGain);
}

/**
 * Computes material balance in pawn units from `color`'s perspective using `PIECE_VALUES`.
 */
export function getMaterialBalance(fen: string, color: "w" | "b"): number {
  const chess = new Chess(fen);
  let balance = 0;

  for (const row of chess.board()) {
    for (const square of row) {
      if (!square) continue;
      const val = PIECE_VALUES[square.type] ?? 0;
      balance += square.color === color ? val : -val;
    }
  }

  return balance;
}

/**
 * Detects whether a move placed a non-pawn piece (N/B/R/Q) on a square where the opponent
 * can win at least `minSacrificePawns` of net material (after SEE recaptures and subtracting
 * any piece captured by the move itself).
 */
export function isPieceSacrifice(
  fenBefore: string,
  uci: string,
  fenAfter: string,
  color: "w" | "b"
): boolean {
  if (uci.length < 4) return false;
  const from = uci.slice(0, 2) as Square;
  const to = uci.slice(2, 4) as Square;

  const chessBefore = new Chess(fenBefore);
  const movingPiece = chessBefore.get(from);
  if (!movingPiece || movingPiece.color !== color) return false;
  if (!SACRIFICE_PIECE_TYPES.has(movingPiece.type)) return false;

  const capturedPiece = chessBefore.get(to);
  const capturedValue = capturedPiece
    ? (PIECE_VALUES[capturedPiece.type] ?? 0)
    : 0;

  const chessAfter = new Chess(fenAfter);
  if (chessAfter.turn() === color) return false;

  const seeGainByOpponent = computeSquareSee(chessAfter, to);
  const netMaterialLost = seeGainByOpponent - capturedValue;

  return netMaterialLost >= ANALYSIS_CONFIG.classification.brilliant.minSacrificePawns;
}
