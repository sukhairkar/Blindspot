import { Chess } from "chess.js";
import { ANALYSIS_CONFIG } from "../config/analysisConfig";
import type { AnalyzeGameOptions } from "../analysis/analysisPipeline";
import { computeWinPercentDrop } from "../analysis/winProbability";
import { type IEngineClient } from "../engine/stockfishClient";
import { HybridEngineClient } from "../engine/localServerClient";
import { uciPvToSan } from "../engine/uciParser";
import { fetchChessComGames } from "../import/chessComApi";
import { fetchLichessGames } from "../import/lichessApi";
import type {
  AnalyzedMove,
  BotMoveResult,
  EngineLine,
  EngineMode,
  ExtendedGameReview,
  MultiPvCount,
  PerspectiveEval,
  RemoteGameSummary,
  RetryMoveResult,
} from "../types/backend";

let sharedEnginePool: HybridEngineClient | null = null;

function getSharedEnginePool(): HybridEngineClient {
  if (!sharedEnginePool) {
    sharedEnginePool = new HybridEngineClient();
  }
  return sharedEnginePool;
}

/**
 * Analyzes a PGN game using the shared persistent Stockfish worker pool
 * unless a custom `engineClient` is provided in `options`.
 */
export async function analyzePgnGame(
  pgnText: string,
  options: AnalyzeGameOptions = {}
): Promise<ExtendedGameReview> {
  const [{ analyzeGame }, engineClient] = await Promise.all([
    import("../analysis/analysisPipeline"),
    Promise.resolve(options.engineClient ?? getSharedEnginePool()),
  ]);
  return analyzeGame(pgnText, {
    ...options,
    engineClient,
  });
}

/**
 * Imports recent standard chess games for a Chess.com username.
 */
export async function importChessComGames(
  username: string,
  limit = 20
): Promise<RemoteGameSummary[]> {
  return fetchChessComGames(username, limit);
}

/**
 * Imports recent standard chess games for a Lichess username.
 */
export async function importLichessGames(
  username: string,
  limit = 20
): Promise<RemoteGameSummary[]> {
  return fetchLichessGames(username, limit);
}

/**
 * Evaluates a user's candidate retry move from `move.fenBefore`, checking
 * legality via `chess.js` and comparing against `move.bestMoveUci` and
 * alternative top MultiPV lines.
 */
export function evaluateRetryMove(
  move: AnalyzedMove,
  from: string,
  to: string,
  promotion?: string
): RetryMoveResult {
  const normFrom = from.trim().toLowerCase();
  const normTo = to.trim().toLowerCase();
  const normPromo = promotion?.trim().toLowerCase() || undefined;
  const fallbackUci = `${normFrom}${normTo}${normPromo ?? ""}`;

  let chess: Chess;
  try {
    chess = new Chess(move.fenBefore);
  } catch {
    return {
      isLegal: false,
      isBest: false,
      isAcceptable: false,
      playedUci: fallbackUci,
      bestMoveSan: move.bestMoveSan,
      bestMoveUci: move.bestMoveUci,
      feedback: "Unable to load position for retry evaluation.",
    };
  }

  let playedMove = null;
  try {
    playedMove = chess.move({
      from: normFrom,
      to: normTo,
      promotion: normPromo ?? "q",
    });
  } catch {
    playedMove = null;
  }

  if (!playedMove) {
    return {
      isLegal: false,
      isBest: false,
      isAcceptable: false,
      playedUci: fallbackUci,
      bestMoveSan: move.bestMoveSan,
      bestMoveUci: move.bestMoveUci,
      feedback: "That move is not legal in this position.",
    };
  }

  const playedUci =
    `${playedMove.from}${playedMove.to}${playedMove.promotion ?? ""}`.toLowerCase();
  const playedSan = playedMove.san;
  const bestUciLower = move.bestMoveUci.trim().toLowerCase();
  const isBest =
    bestUciLower.length > 0 &&
    (playedUci === bestUciLower ||
      (bestUciLower.length === 4 && playedUci.slice(0, 4) === bestUciLower));

  if (isBest) {
    return {
      isLegal: true,
      isBest: true,
      isAcceptable: true,
      playedUci,
      playedSan,
      bestMoveSan: move.bestMoveSan,
      bestMoveUci: move.bestMoveUci,
      feedback: `Nice find! ${playedSan} is the top engine move.`,
    };
  }

  // Check whether the played move matches an alternative top MultiPV line
  // within the acceptable win% drop threshold.
  let isAcceptable = false;
  const topLine = move.lines[0];
  const matchedAltLine = move.lines.find((line) => line.san[0] === playedSan);

  if (topLine && matchedAltLine) {
    if (matchedAltLine.rank === 1) {
      isAcceptable = true;
    } else {
      const bestEval: PerspectiveEval = {
        cp: topLine.evalCp,
        mate: topLine.mate,
      };
      const altEval: PerspectiveEval = {
        cp: matchedAltLine.evalCp,
        mate: matchedAltLine.mate,
      };
      const { winPercentDrop } = computeWinPercentDrop(
        bestEval,
        altEval,
        move.color
      );
      if (winPercentDrop <= ANALYSIS_CONFIG.coach.retryAcceptableMaxWinLoss) {
        isAcceptable = true;
      }
    }
  }

  if (isAcceptable) {
    return {
      isLegal: true,
      isBest: false,
      isAcceptable: true,
      playedUci,
      playedSan,
      bestMoveSan: move.bestMoveSan,
      bestMoveUci: move.bestMoveUci,
      feedback: `Strong alternative! ${playedSan} holds nearly the same evaluation as ${move.bestMoveSan}.`,
    };
  }

  const sameAsGameMove = playedUci === move.uci.trim().toLowerCase();
  const feedback = sameAsGameMove
    ? `${playedSan} was the move played in the game. Try finding a stronger continuation.`
    : `Not quite — ${playedSan} misses the strongest continuation. Try again or reveal the best move.`;

  return {
    isLegal: true,
    isBest: false,
    isAcceptable: false,
    playedUci,
    playedSan,
    bestMoveSan: move.bestMoveSan,
    bestMoveUci: move.bestMoveUci,
    feedback,
  };
}

/**
 * Evaluates an arbitrary board FEN (e.g. during interactive "what-if" exploration)
 * using the shared StockfishClient or an injected engine client.
 */
export async function evaluatePositionLive(
  fen: string,
  options: {
    depth?: number;
    multiPv?: MultiPvCount;
    movetimeMs?: number;
    signal?: AbortSignal;
    engineClient?: IEngineClient;
  } = {}
): Promise<{ eval: PerspectiveEval; lines: EngineLine[] }> {
  const depth = options.depth ?? ANALYSIS_CONFIG.engine.defaultDepth;
  const multiPv = options.multiPv ?? ANALYSIS_CONFIG.engine.defaultMultiPv;
  const movetimeMs = options.movetimeMs ?? 650;

  try {
    const chess = new Chess(fen);
    if (chess.isCheckmate()) {
      const winnerMate = chess.turn() === "b" ? 1 : -1;
      return { eval: { cp: null, mate: winnerMate }, lines: [] };
    }
    if (chess.isStalemate() || chess.moves().length === 0) {
      return { eval: { cp: 0, mate: null }, lines: [] };
    }
  } catch {
    // Fall through to engine call if FEN parsing fails
  }

  const client = options.engineClient ?? getSharedEnginePool();
  const analysis = await client.analyzePosition(fen, {
    depth,
    multiPv,
    movetimeMs,
    signal: options.signal,
  });

  const lines: EngineLine[] = analysis.lines.slice(0, multiPv).map((line) => ({
    rank: line.rank,
    evalCp: line.evalCp,
    mate: line.mate,
    san:
      line.sanMoves.length > 0
        ? line.sanMoves
        : uciPvToSan(fen, line.uciMoves),
  }));

  const topLine = lines[0];
  const ev: PerspectiveEval = topLine
    ? { cp: topLine.evalCp, mate: topLine.mate }
    : { cp: 0, mate: null };

  return { eval: ev, lines };
}

/**
 * Returns the active engine tier ("native" | "full-nnue-wasm" | "lite-wasm")
 * and a human-readable strength label.
 */
export async function getEngineCapabilities(): Promise<{
  mode: EngineMode;
  label: string;
}> {
  const mode = await getSharedEnginePool().getEngineMode();
  if (mode === "native") {
    return { mode, label: "Native Stockfish · Max Strength" };
  }
  if (mode === "full-nnue-wasm") {
    return { mode, label: "Stockfish 19 Full NNUE · Max Strength" };
  }
  return { mode, label: "Stockfish 19 WASM · Max Strength" };
}

/**
 * Computes the engine's single strongest move (`MultiPV = 1`) for bot gameplay.
 */
export async function playBotMove(
  fen: string,
  options: {
    depth?: number;
    movetimeMs?: number;
    signal?: AbortSignal;
    engineClient?: IEngineClient;
  } = {}
): Promise<BotMoveResult | null> {
  const chess = new Chess(fen);
  if (chess.isGameOver()) {
    return null;
  }

  const depth = options.depth ?? 22;
  const movetimeMs = options.movetimeMs ?? 2500;
  const client = options.engineClient ?? getSharedEnginePool();

  const analysis = await client.analyzePosition(fen, {
    depth,
    multiPv: 1,
    movetimeMs,
    signal: options.signal,
  });

  const rawUci = (
    analysis.bestMoveUci ||
    analysis.lines[0]?.uciMoves[0] ||
    ""
  ).trim();

  let moveRes = null;
  if (rawUci.length >= 4) {
    const from = rawUci.slice(0, 2).toLowerCase();
    const to = rawUci.slice(2, 4).toLowerCase();
    const promotion = rawUci.length >= 5 ? rawUci[4].toLowerCase() : undefined;
    try {
      moveRes = chess.move(promotion ? { from, to, promotion } : { from, to });
    } catch {
      moveRes = null;
    }
  }

  // Fallback to first legal move only if engine returned empty/unparseable output
  if (!moveRes) {
    const legal = chess.moves({ verbose: true });
    if (legal.length === 0) return null;
    const first = legal[0];
    moveRes = chess.move(first);
  }

  const topLine = analysis.lines[0];
  let ev: PerspectiveEval = topLine
    ? { cp: topLine.evalCp, mate: topLine.mate }
    : { cp: 0, mate: null };

  if (chess.isCheckmate()) {
    // If bot just delivered checkmate, side to move in chess.fen() is the mated side.
    ev = { cp: null, mate: chess.turn() === "b" ? 1 : -1 };
  } else if (chess.isDraw()) {
    ev = { cp: 0, mate: null };
  }

  return {
    uci: `${moveRes.from}${moveRes.to}${moveRes.promotion ?? ""}`,
    san: moveRes.san,
    from: moveRes.from,
    to: moveRes.to,
    promotion: moveRes.promotion,
    fenAfter: chess.fen(),
    eval: ev,
    depth: analysis.depth || depth,
  };
}

/**
 * Returns the 1-indexed ply numbers of all key moments in the reviewed game.
 */
export function getKeyMomentPlies(moves: AnalyzedMove[]): number[] {
  return moves.filter((m) => m.isKeyMoment).map((m) => m.ply);
}

/**
 * Disposes the shared Stockfish Web Worker pool if one has been created.
 */
export function disposeReviewEngine(): void {
  if (sharedEnginePool) {
    sharedEnginePool.dispose();
    sharedEnginePool = null;
  }
}
