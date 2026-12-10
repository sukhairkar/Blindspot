import { Chess } from "chess.js";
import { ANALYSIS_CONFIG } from "../config/analysisConfig";
import type { IEngineClient } from "../engine/stockfishClient";
import { StockfishPool } from "../engine/stockfishPool";
import { uciPvToSan } from "../engine/uciParser";
import { parsePgnGame } from "../import/pgnParser";
import { matchOpeningBook } from "../openings/openingBook";
import {
  buildCacheKey,
  getCachedAnalysis,
  saveCachedAnalysis,
} from "../storage/analysisCache";
import { computePlayerAccuracy } from "./accuracy";
import { estimateGameRating } from "./ratingEstimator";
import { classifyMove, createEmptyCounts } from "../classification/classifyMove";
import {
  generateCoachGameSummaries,
  generateCoachMoveComments,
  generateGameCoachSummary,
  generateMoveCoachText,
} from "../coach/coachGenerator";
import type {
  AnalysisDepth,
  AnalysisProgress,
  AnalyzedMove,
  Classification,
  EngineLine,
  EngineLineInternal,
  ExtendedGameReview,
  MultiPvCount,
  PerspectiveEval,
  PlayerSummary,
  PositionAnalysis,
} from "../types/backend";

export interface AnalyzeGameOptions {
  depth?: AnalysisDepth;
  multiPv?: MultiPvCount;
  signal?: AbortSignal;
  onProgress?: (progress: AnalysisProgress) => void;
  engineClient?: IEngineClient;
  skipCache?: boolean;
  /** Optional override for per-position engine time cap in ms. */
  movetimeMs?: number;
}

const COACH_TEXT_CLASSES: ReadonlySet<Classification> = new Set([
  "brilliant",
  "great",
  "inaccuracy",
  "mistake",
  "miss",
  "blunder",
]);

function createAbortError(message = "Game analysis aborted"): Error {
  if (typeof DOMException !== "undefined") {
    return new DOMException(message, "AbortError");
  }
  const error = new Error(message);
  error.name = "AbortError";
  return error;
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw createAbortError();
  }
}

function lineToPerspectiveEval(line?: EngineLineInternal): PerspectiveEval {
  if (!line) {
    return { cp: 0, mate: null };
  }
  return line.wdl
    ? { cp: line.evalCp, mate: line.mate, wdl: line.wdl }
    : { cp: line.evalCp, mate: line.mate };
}

/**
 * Resolves the post-move White-perspective evaluation, cleanly normalizing
 * terminal checkmate/stalemate positions where Stockfish has 0 legal moves
 * or reports `mate 0`.
 */
function resolveEvalAfter(
  fenAfter: string,
  moverColor: "w" | "b",
  posAfter?: PositionAnalysis
): PerspectiveEval {
  try {
    const chess = new Chess(fenAfter);
    if (chess.isCheckmate()) {
      return { cp: null, mate: moverColor === "w" ? 1 : -1 };
    }
    if (chess.isStalemate() || chess.moves().length === 0) {
      return { cp: 0, mate: null };
    }
  } catch {
    // Fall back to engine evaluation if FEN parsing fails.
  }

  const topLine = posAfter?.lines[0];
  if (!topLine || topLine.mate === 0) {
    return { cp: 0, mate: null };
  }

  return topLine.wdl
    ? { cp: topLine.evalCp, mate: topLine.mate, wdl: topLine.wdl }
    : { cp: topLine.evalCp, mate: topLine.mate };
}

function resolveBestMove(
  fenBefore: string,
  fallbackSan: string,
  fallbackUci: string,
  posBefore?: PositionAnalysis
): { bestMoveUci: string; bestMoveSan: string } {
  const topLine = posBefore?.lines[0];
  const bestMoveUci =
    posBefore?.bestMoveUci || topLine?.uciMoves[0] || fallbackUci;

  let bestMoveSan = "";
  if (
    topLine &&
    topLine.sanMoves.length > 0 &&
    topLine.uciMoves[0]?.toLowerCase() === bestMoveUci.toLowerCase()
  ) {
    bestMoveSan = topLine.sanMoves[0];
  } else if (bestMoveUci) {
    bestMoveSan = uciPvToSan(fenBefore, [bestMoveUci])[0] ?? "";
  }

  if (!bestMoveSan) {
    bestMoveSan = topLine?.sanMoves[0] ?? fallbackSan;
  }

  return { bestMoveUci, bestMoveSan };
}

function toPublicEngineLines(
  fenBefore: string,
  posBefore: PositionAnalysis | undefined,
  multiPv: MultiPvCount
): EngineLine[] {
  if (!posBefore) return [];
  return posBefore.lines.slice(0, multiPv).map((line) => ({
    rank: line.rank,
    evalCp: line.evalCp,
    mate: line.mate,
    san:
      line.sanMoves.length > 0
        ? line.sanMoves
        : uciPvToSan(fenBefore, line.uciMoves),
  }));
}

/**
 * Runs the end-to-end Blindspot game review pipeline:
 * PGN parsing -> opening book matching -> IndexedDB cache lookup ->
 * Stockfish MultiPV position evaluation -> move classification & coaching ->
 * accuracy, game rating, and game summary aggregation.
 */
export async function analyzeGame(
  pgnText: string,
  options: AnalyzeGameOptions = {}
): Promise<ExtendedGameReview> {
  const depth = options.depth ?? ANALYSIS_CONFIG.engine.defaultDepth;
  const multiPv = options.multiPv ?? ANALYSIS_CONFIG.engine.defaultMultiPv;
  const { signal, onProgress, skipCache = false } = options;

  throwIfAborted(signal);

  // 1. Parse PGN
  const parsed = await parsePgnGame(pgnText);
  const totalMoves = parsed.moves.length;
  throwIfAborted(signal);

  // 2. Match ECO opening book
  onProgress?.({
    phase: "book",
    currentMove: 0,
    totalMoves,
    percent: 5,
    message: "Matching opening book...",
  });
  const openingMatch = matchOpeningBook(parsed.moves);
  throwIfAborted(signal);

  // 3. Check IndexedDB analysis cache
  onProgress?.({
    phase: "cache",
    currentMove: 0,
    totalMoves,
    percent: 10,
    message: "Checking local analysis cache...",
  });
  const cacheKey = buildCacheKey(parsed.pgnHash, depth, multiPv);
  const cached = skipCache ? null : await getCachedAnalysis(cacheKey);
  throwIfAborted(signal);

  const positionsMap: Record<string, PositionAnalysis> = cached?.positions
    ? { ...cached.positions }
    : {};

  // Deduplicate startFen + every move.fenAfter preserving chronological order
  const uniqueFens: string[] = [];
  const seenFens = new Set<string>();
  const registerFen = (fen: string) => {
    if (!seenFens.has(fen)) {
      seenFens.add(fen);
      uniqueFens.push(fen);
    }
  };
  registerFen(parsed.startFen);
  for (const move of parsed.moves) {
    registerFen(move.fenAfter);
  }

  // Track which FENs are strictly internal to the opening book (never used as fenBefore
  // of a non-book move), so they can use a fast shallow pass instead of full MultiPV search.
  const nonBookFens = new Set<string>();
  if (openingMatch.lastBookPly === 0) {
    nonBookFens.add(parsed.startFen);
  }
  for (const move of parsed.moves) {
    if (move.ply >= openingMatch.lastBookPly) {
      nonBookFens.add(move.fenAfter);
    }
    if (move.ply > openingMatch.lastBookPly) {
      nonBookFens.add(move.fenBefore);
    }
  }

  // Resolve terminal checkmate/stalemate positions locally without invoking the engine
  const uncachedTasks: Array<{
    fen: string;
    depth: AnalysisDepth;
    multiPv: MultiPvCount;
    movetimeMs: number;
  }> = [];

  for (const fen of uniqueFens) {
    if (positionsMap[fen]) continue;

    let isTerminal = false;
    try {
      const chess = new Chess(fen);
      if (chess.moves().length === 0) {
        isTerminal = true;
      }
    } catch {
      // Fall through to engine
    }

    if (isTerminal) {
      positionsMap[fen] = {
        fen,
        depth,
        bestMoveUci: "",
        lines: [],
      };
      continue;
    }

    const isFastBookFen =
      openingMatch.lastBookPly >= 1 && !nonBookFens.has(fen);

    if (isFastBookFen) {
      uncachedTasks.push({
        fen,
        depth: ANALYSIS_CONFIG.engine.bookPassDepth,
        multiPv: 1,
        movetimeMs:
          options.movetimeMs ?? ANALYSIS_CONFIG.engine.bookPassMovetimeMs,
      });
    } else {
      uncachedTasks.push({
        fen,
        depth,
        multiPv,
        movetimeMs:
          options.movetimeMs ?? ANALYSIS_CONFIG.engine.movetimeByDepthMs[depth],
      });
    }
  }

  // 4. Evaluate uncached FENs in parallel via StockfishPool (or sequentially on single/mock client)
  if (uncachedTasks.length > 0) {
    let client = options.engineClient;
    let ownsClient = false;
    if (!client) {
      client = new StockfishPool();
      ownsClient = true;
    }

    const totalToAnalyze = uncachedTasks.length;
    const baseCachedCount = uniqueFens.length - totalToAnalyze;
    const workerCount = Math.min(
      totalToAnalyze,
      Math.max(1, client.concurrency ?? 1)
    );
    let completedEngineCount = 0;

    const emitProgress = (completedNow: number) => {
      const doneTotal = baseCachedCount + completedNow;
      const currentMove = Math.min(
        totalMoves,
        Math.round((doneTotal / uniqueFens.length) * totalMoves)
      );
      const percent = 15 + Math.round((doneTotal / uniqueFens.length) * 70);
      onProgress?.({
        phase: "engine",
        currentMove,
        totalMoves,
        percent,
        message: `Analyzing position ${Math.min(totalToAnalyze, completedNow + 1)} of ${totalToAnalyze}...`,
      });
    };

    try {
      if (workerCount === 1) {
        for (let i = 0; i < totalToAnalyze; i++) {
          throwIfAborted(signal);
          emitProgress(i);
          const task = uncachedTasks[i];
          const posAnalysis = await client.analyzePosition(task.fen, {
            depth: task.depth,
            multiPv: task.multiPv,
            movetimeMs: task.movetimeMs,
            signal,
          });
          positionsMap[task.fen] = posAnalysis;
        }
      } else {
        emitProgress(0);
        // Partition uncached positions into contiguous chronological chunks so each
        // worker keeps its transposition table hot between consecutive plies (+2-3 depth).
        const chunkSize = Math.ceil(totalToAnalyze / workerCount);
        const runWorker = async (workerIndex: number) => {
          const start = workerIndex * chunkSize;
          const end = Math.min(totalToAnalyze, start + chunkSize);
          for (let taskIdx = start; taskIdx < end; taskIdx++) {
            throwIfAborted(signal);
            const task = uncachedTasks[taskIdx];
            const posAnalysis = await client.analyzePosition(task.fen, {
              depth: task.depth,
              multiPv: task.multiPv,
              movetimeMs: task.movetimeMs,
              signal,
            });
            positionsMap[task.fen] = posAnalysis;
            completedEngineCount++;
            emitProgress(completedEngineCount);
          }
        };
        await Promise.all(
          Array.from({ length: workerCount }, (_, idx) => runWorker(idx))
        );
      }
    } finally {
      if (ownsClient) {
        client.dispose();
      }
    }

    throwIfAborted(signal);

    if (!skipCache) {
      await saveCachedAnalysis({
        cacheKey,
        pgnHash: parsed.pgnHash,
        depth,
        multiPv,
        createdAt: Date.now(),
        positions: positionsMap,
      });
    }
  }

  throwIfAborted(signal);

  // 5. Classify moves and generate coaching explanations
  onProgress?.({
    phase: "classify",
    currentMove: totalMoves,
    totalMoves,
    percent: 90,
    message: "Classifying moves and generating coaching...",
  });

  const analyzedMoves: AnalyzedMove[] = [];
  const whiteCounts = createEmptyCounts();
  const blackCounts = createEmptyCounts();
  const whiteAccInputs: Array<{
    winPctBefore: number;
    moveAccuracy: number;
    isBook: boolean;
  }> = [];
  const blackAccInputs: Array<{
    winPctBefore: number;
    moveAccuracy: number;
    isBook: boolean;
  }> = [];

  let prevOpponentWinDrop = 0;
  let prevOpponentClassification: Classification | null = null;

  for (const move of parsed.moves) {
    const posBefore = positionsMap[move.fenBefore];
    const posAfter = positionsMap[move.fenAfter];

    const evalBeforeBest = lineToPerspectiveEval(posBefore?.lines[0]);
    const evalBeforeSecondBest =
      posBefore && posBefore.lines.length >= 2
        ? lineToPerspectiveEval(posBefore.lines[1])
        : null;
    const evalAfterPlayed = resolveEvalAfter(
      move.fenAfter,
      move.color,
      posAfter
    );

    const { bestMoveUci, bestMoveSan } = resolveBestMove(
      move.fenBefore,
      move.san,
      move.uci,
      posBefore
    );

    const isBookMove = move.ply <= openingMatch.lastBookPly;
    const openingName = openingMatch.bookPlyNames[move.ply]?.name;

    const clsOutput = classifyMove({
      ply: move.ply,
      san: move.san,
      uci: move.uci,
      color: move.color,
      fenBefore: move.fenBefore,
      fenAfter: move.fenAfter,
      bestMoveUci,
      evalBeforeBest,
      evalBeforeSecondBest,
      evalAfterPlayed,
      prevOpponentWinDrop,
      prevOpponentClassification,
      isBookMove,
    });

    const lines = toPublicEngineLines(move.fenBefore, posBefore, multiPv);

    const refLine = posAfter?.lines[0];
    const refutationLineUci = refLine?.uciMoves ?? [];
    const refutationLineSan = refLine
      ? refLine.sanMoves.length > 0
        ? refLine.sanMoves
        : uciPvToSan(move.fenAfter, refutationLineUci)
      : [];
    const bestLineSan =
      lines[0]?.san && lines[0].san.length > 0
        ? lines[0].san
        : bestMoveSan
          ? [bestMoveSan]
          : [];

    const coachInput = {
      ply: move.ply,
      san: move.san,
      uci: move.uci,
      color: move.color,
      fenBefore: move.fenBefore,
      fenAfter: move.fenAfter,
      classification: clsOutput.classification,
      bestMoveSan,
      bestMoveUci,
      bestLineSan,
      refutationLineSan,
      refutationLineUci,
      evalBefore: evalBeforeBest,
      evalAfter: evalAfterPlayed,
      winPercentDrop: clsOutput.winPercentDrop,
    };

    const coachComments = generateCoachMoveComments(coachInput);
    const coachText = COACH_TEXT_CLASSES.has(clsOutput.classification)
      ? generateMoveCoachText(coachInput).text
      : undefined;

    const analyzedMove: AnalyzedMove = {
      ply: move.ply,
      san: move.san,
      uci: move.uci,
      color: move.color,
      fenBefore: move.fenBefore,
      fenAfter: move.fenAfter,
      classification: clsOutput.classification,
      evalAfter: {
        cp: evalAfterPlayed.cp,
        mate: evalAfterPlayed.mate,
      },
      bestMoveSan,
      bestMoveUci,
      lines,
      coachComments,
      ...(coachText !== undefined ? { coachText } : {}),
      ...(openingName !== undefined ? { openingName } : {}),
      isKeyMoment: clsOutput.isKeyMoment,
    };

    analyzedMoves.push(analyzedMove);

    if (move.color === "w") {
      whiteCounts[clsOutput.classification]++;
      whiteAccInputs.push({
        winPctBefore: clsOutput.winPctBefore,
        moveAccuracy: clsOutput.moveAccuracy,
        isBook: isBookMove,
      });
    } else {
      blackCounts[clsOutput.classification]++;
      blackAccInputs.push({
        winPctBefore: clsOutput.winPctBefore,
        moveAccuracy: clsOutput.moveAccuracy,
        isBook: isBookMove,
      });
    }

    prevOpponentWinDrop = clsOutput.winPercentDrop;
    prevOpponentClassification = clsOutput.classification;
  }

  // 6. Aggregate player summaries, ratings, and coach summary
  const whiteAccuracy = computePlayerAccuracy(whiteAccInputs);
  const blackAccuracy = computePlayerAccuracy(blackAccInputs);
  const whiteRating = estimateGameRating(whiteAccuracy);
  const blackRating = estimateGameRating(blackAccuracy);

  const white: PlayerSummary = {
    name: parsed.headers.white,
    ...(parsed.headers.whiteElo !== undefined
      ? { rating: parsed.headers.whiteElo }
      : {}),
    accuracy: whiteAccuracy,
    gameRating: whiteRating.elo,
    counts: whiteCounts,
  };

  const black: PlayerSummary = {
    name: parsed.headers.black,
    ...(parsed.headers.blackElo !== undefined
      ? { rating: parsed.headers.blackElo }
      : {}),
    accuracy: blackAccuracy,
    gameRating: blackRating.elo,
    counts: blackCounts,
  };

  const coachSummary = generateGameCoachSummary({
    white,
    black,
    result: parsed.headers.result,
    moves: analyzedMoves,
  });
  const coachSummaries = generateCoachGameSummaries({
    white,
    black,
    result: parsed.headers.result,
    moves: analyzedMoves,
  });

  onProgress?.({
    phase: "done",
    currentMove: totalMoves,
    totalMoves,
    percent: 100,
    message: "Analysis complete.",
  });

  const openingEco = openingMatch.eco ?? parsed.headers.eco;
  const openingName = openingMatch.name ?? parsed.headers.opening;

  return {
    white,
    black,
    result: parsed.headers.result,
    coachSummary,
    coachSummaries,
    moves: analyzedMoves,
    pgnHash: parsed.pgnHash,
    ...(openingEco !== undefined ? { openingEco } : {}),
    ...(openingName !== undefined ? { openingName } : {}),
    leftBookAtPly: openingMatch.lastBookPly,
    leftBookBy: openingMatch.leftBookBy,
    depth,
    multiPv,
    ratingDisclaimer: ANALYSIS_CONFIG.ratingEstimate.disclaimer,
  };
}
