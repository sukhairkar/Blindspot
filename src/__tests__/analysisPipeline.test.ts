import "fake-indexeddb/auto";
import { Chess } from "chess.js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { analyzeGame } from "../analysis/analysisPipeline";
import { ANALYSIS_CONFIG } from "../config/analysisConfig";
import type { IEngineClient } from "../engine/stockfishClient";
import { StockfishClient } from "../engine/stockfishClient";
import { StockfishPool } from "../engine/stockfishPool";
import type { EngineWorkerTransport } from "../engine/stockfish.worker";
import {
  normalizeUciScoreToWhite,
  parseUciInfoLine,
  uciPvToSan,
} from "../engine/uciParser";
import {
  cpToWinPercent,
  evalToWhiteWinPercent,
  wdlToWhiteWinPercent,
} from "../analysis/winProbability";
import { parsePgnGame } from "../import/pgnParser";
import {
  analyzePgnGame,
  disposeReviewEngine,
  evaluatePositionLive,
  evaluateRetryMove,
  getKeyMomentPlies,
} from "../state/reviewService";
import { useReviewStore } from "../store/useReviewStore";
import { clearAnalysisCache } from "../storage/analysisCache";
import type {
  AnalysisProgress,
  AnalyzedMove,
  EngineAnalyzeOptions,
  EngineLineInternal,
  GameReview,
  PositionAnalysis,
} from "../types/backend";

function makeLine(
  fen: string,
  rank: number,
  evalCp: number | null,
  mate: number | null,
  uciMoves: string[]
): EngineLineInternal {
  return {
    rank,
    evalCp,
    mate,
    uciMoves,
    sanMoves: uciPvToSan(fen, uciMoves),
  };
}

function createMockEngine(
  resolver: (
    fen: string,
    options: EngineAnalyzeOptions,
    callIndex: number
  ) => PositionAnalysis | Promise<PositionAnalysis>
): {
  client: IEngineClient;
  analyzedFens: string[];
  disposeMock: ReturnType<typeof vi.fn>;
} {
  const analyzedFens: string[] = [];
  const disposeMock = vi.fn();

  const client: IEngineClient = {
    async analyzePosition(fen, options) {
      if (options.signal?.aborted) {
        const err = new Error("Position analysis aborted");
        err.name = "AbortError";
        throw err;
      }
      const callIndex = analyzedFens.length;
      analyzedFens.push(fen);
      return resolver(fen, options, callIndex);
    },
    dispose: disposeMock,
  };

  return { client, analyzedFens, disposeMock };
}

function defaultLegalBestMove(fen: string): string {
  const chess = new Chess(fen);
  const legal = chess.moves({ verbose: true });
  if (legal.length === 0) return "";
  const m = legal[0];
  return `${m.from}${m.to}${m.promotion ?? ""}`;
}

describe("analysisPipeline & reviewService integration", () => {
  beforeEach(async () => {
    await clearAnalysisCache();
    disposeReviewEngine();
  });

  it("analyzes a full game into an ExtendedGameReview conforming to GameReview with book, blunder, coachText, accuracy, and rating bounds", async () => {
    // 1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 (Italian Game book)
    // 4. O-O Nf6 5. Nc3 d6 6. Nxe5? (blunder losing knight to Nxe5) 6...Nxe5 7. d3
    const pgn = `[Event "Test Match"]
[Site "Blindspot"]
[Date "2026.12.01"]
[White "Alice"]
[Black "Bob"]
[WhiteElo "1550"]
[BlackElo "1580"]
[Result "0-1"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. O-O Nf6 5. Nc3 d6 6. Nxe5 Nxe5 7. d3 0-1`;

    const parsed = await parsePgnGame(pgn);
    const fenBeforeBlunder = parsed.moves[10].fenBefore; // before 6. Nxe5 (ply 11)
    const fenAfterBlunder = parsed.moves[10].fenAfter; // after 6. Nxe5
    const fenAfterCapture = parsed.moves[11].fenAfter; // after 6...Nxe5

    const progressEvents: AnalysisProgress[] = [];

    const { client, analyzedFens } = createMockEngine((fen, options) => {
      if (fen === fenBeforeBlunder) {
        // Before 6. Nxe5: position is roughly equal (+20cp), best is d3 (d2d3)
        return {
          fen,
          depth: options.depth,
          bestMoveUci: "d2d3",
          lines: [
            makeLine(fen, 1, 20, null, ["d2d3", "a7a6"]),
            makeLine(fen, 2, 10, null, ["h2h3", "h7h6"]),
            makeLine(fen, 3, 5, null, ["a2a3", "a7a6"]),
          ],
        };
      }

      if (fen === fenAfterBlunder) {
        // After 6. Nxe5: Black wins the knight with 6...Nxe5! Eval collapses to -350cp.
        return {
          fen,
          depth: options.depth,
          bestMoveUci: "c6e5",
          lines: [
            makeLine(fen, 1, -350, null, ["c6e5", "c4b3", "c8g4"]),
            makeLine(fen, 2, -260, null, ["d6e5", "d2d3", "e8g8"]),
          ],
        };
      }

      if (fen === fenAfterCapture) {
        return {
          fen,
          depth: options.depth,
          bestMoveUci: "d2d3",
          lines: [makeLine(fen, 1, -340, null, ["d2d3", "e8g8"])],
        };
      }

      // For all other positions, return the actual played move as top line at +15cp
      const nextMove = parsed.moves.find((m) => m.fenBefore === fen);
      const bestUci = nextMove?.uci ?? defaultLegalBestMove(fen);
      return {
        fen,
        depth: options.depth,
        bestMoveUci: bestUci,
        lines: bestUci ? [makeLine(fen, 1, 15, null, [bestUci])] : [],
      };
    });

    const extended = await analyzeGame(pgn, {
      depth: 12,
      multiPv: 3,
      engineClient: client,
      onProgress: (p) => progressEvents.push(p),
    });

    // Assignable to GameReview contract
    const review: GameReview = extended;

    expect(review.white.name).toBe("Alice");
    expect(review.white.rating).toBe(1550);
    expect(review.black.name).toBe("Bob");
    expect(review.black.rating).toBe(1580);
    expect(review.result).toBe("0-1");
    expect(review.moves).toHaveLength(parsed.moves.length);
    expect(analyzedFens.length).toBe(new Set([parsed.startFen, ...parsed.moves.map((m) => m.fenAfter)]).size);

    // Book detection
    expect(extended.openingEco).toBe("C50");
    expect(extended.openingName).toContain("Italian Game");
    expect(extended.leftBookAtPly).toBeGreaterThanOrEqual(6);
    expect(review.moves[0].classification).toBe("book");
    expect(review.moves[0].openingName).toBeDefined();
    expect(review.moves[0].coachText).toBeUndefined();

    // Blunder detection on ply 11 (6. Nxe5)
    const blunderMove = review.moves[10];
    expect(blunderMove.san).toBe("Nxe5");
    expect(blunderMove.classification).toBe("blunder");
    expect(blunderMove.isKeyMoment).toBe(true);
    expect(blunderMove.bestMoveUci).toBe("d2d3");
    expect(blunderMove.bestMoveSan).toBe("d3");
    expect(blunderMove.lines.length).toBe(3);
    expect(blunderMove.coachText).toBeTruthy();
    expect(blunderMove.coachText).toContain("Nxe5");

    // Counts sum to total moves per side
    const sumCounts = (c: GameReview["white"]["counts"]) =>
      Object.values(c).reduce((acc, v) => acc + v, 0);
    expect(sumCounts(review.white.counts)).toBe(7);
    expect(sumCounts(review.black.counts)).toBe(6);
    expect(review.white.counts.blunder).toBe(1);

    // Accuracy & rating bounds
    expect(review.white.accuracy).toBeGreaterThanOrEqual(0);
    expect(review.white.accuracy).toBeLessThanOrEqual(100);
    expect(review.black.accuracy).toBeGreaterThanOrEqual(0);
    expect(review.black.accuracy).toBeLessThanOrEqual(100);
    expect(review.white.gameRating).toBeGreaterThanOrEqual(
      ANALYSIS_CONFIG.ratingEstimate.minElo
    );
    expect(review.white.gameRating).toBeLessThanOrEqual(
      ANALYSIS_CONFIG.ratingEstimate.maxElo
    );
    expect(review.black.gameRating).toBeGreaterThanOrEqual(
      ANALYSIS_CONFIG.ratingEstimate.minElo
    );
    expect(review.black.gameRating).toBeLessThanOrEqual(
      ANALYSIS_CONFIG.ratingEstimate.maxElo
    );
    expect(review.coachSummary.length).toBeGreaterThan(10);

    // Progress phases emitted cleanly
    const phases = progressEvents.map((p) => p.phase);
    expect(phases).toContain("book");
    expect(phases).toContain("cache");
    expect(phases).toContain("engine");
    expect(phases).toContain("classify");
    expect(phases[phases.length - 1]).toBe("done");
    expect(progressEvents[progressEvents.length - 1].percent).toBe(100);
  });

  it("handles terminal checkmate and stalemate positions cleanly even when engine returns empty lines or mate 0", async () => {
    // Scholar's Mate: White delivers mate on move 4 (ply 7)
    const whiteMatePgn = `[White "MateWhite"]
[Black "VictimBlack"]
[Result "1-0"]

1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0`;

    const parsedWhite = await parsePgnGame(whiteMatePgn);
    const mateFenBefore = parsedWhite.moves[6].fenBefore;
    const mateFenAfter = parsedWhite.moves[6].fenAfter;

    const { client: whiteClient } = createMockEngine((fen, options) => {
      if (fen === mateFenAfter) {
        // Stockfish reports mate 0 / no PV / bestmove (none) on terminal checkmate
        return {
          fen,
          depth: options.depth,
          bestMoveUci: "",
          lines: [
            {
              rank: 1,
              evalCp: null,
              mate: 0,
              uciMoves: [],
              sanMoves: [],
            },
          ],
        };
      }
      if (fen === mateFenBefore) {
        return {
          fen,
          depth: options.depth,
          bestMoveUci: "h5f7",
          lines: [makeLine(fen, 1, null, 1, ["h5f7"])],
        };
      }
      const nextMove = parsedWhite.moves.find((m) => m.fenBefore === fen);
      const bestUci = nextMove?.uci ?? defaultLegalBestMove(fen);
      return {
        fen,
        depth: options.depth,
        bestMoveUci: bestUci,
        lines: bestUci ? [makeLine(fen, 1, 20, null, [bestUci])] : [],
      };
    });

    const whiteMateReview = await analyzeGame(whiteMatePgn, {
      depth: 12,
      multiPv: 3,
      engineClient: whiteClient,
      skipCache: true,
    });

    const whiteMatingMove = whiteMateReview.moves[6];
    expect(whiteMatingMove.san).toBe("Qxf7#");
    expect(whiteMatingMove.evalAfter).toEqual({ cp: null, mate: 1 });
    expect(whiteMatingMove.classification).toBe("best");
    expect(whiteMateReview.coachSummary).toContain("White");

    // Out-of-book Black checkmate (mate -1 from White's perspective)
    const blackMatePgn = `[White "Fool"]
[Black "Winner"]
[Result "0-1"]

1. f3 e5 2. a3 Nc6 3. g4 Qh4# 0-1`;
    const parsedBlack = await parsePgnGame(blackMatePgn);
    const blackMateFenBefore = parsedBlack.moves[5].fenBefore;
    const blackMateFenAfter = parsedBlack.moves[5].fenAfter;

    const { client: blackClient } = createMockEngine((fen, options) => {
      if (fen === blackMateFenAfter) {
        return { fen, depth: options.depth, bestMoveUci: "", lines: [] };
      }
      if (fen === blackMateFenBefore) {
        return {
          fen,
          depth: options.depth,
          bestMoveUci: "d8h4",
          lines: [makeLine(fen, 1, null, -1, ["d8h4"])],
        };
      }
      const nextMove = parsedBlack.moves.find((m) => m.fenBefore === fen);
      const bestUci = nextMove?.uci ?? defaultLegalBestMove(fen);
      return {
        fen,
        depth: options.depth,
        bestMoveUci: bestUci,
        lines: bestUci ? [makeLine(fen, 1, -20, null, [bestUci])] : [],
      };
    });

    const blackMateReview = await analyzeGame(blackMatePgn, {
      depth: 12,
      multiPv: 3,
      engineClient: blackClient,
      skipCache: true,
    });
    expect(blackMateReview.moves[5].evalAfter).toEqual({ cp: null, mate: -1 });
    expect(blackMateReview.moves[5].classification).toBe("best");

    // Stalemate position: White blunders stalemate when winning (+M1 -> 0cp draw)
    const actualStalematePgn = `[FEN "7k/5Q2/5K2/8/8/8/8/8 w - - 0 1"]
[SetUp "1"]
[Result "1/2-1/2"]

1. Kg6 1/2-1/2`;
    const parsedStalemate = await parsePgnGame(actualStalematePgn);
    const stalemateFenAfter = parsedStalemate.moves[0].fenAfter;
    expect(new Chess(stalemateFenAfter).isStalemate()).toBe(true);

    const { client: stalemateClient } = createMockEngine((fen, options) => {
      if (fen === stalemateFenAfter) {
        return { fen, depth: options.depth, bestMoveUci: "", lines: [] };
      }
      // Best move was Qg7# (mate in 1)
      return {
        fen,
        depth: options.depth,
        bestMoveUci: "f7g7",
        lines: [makeLine(fen, 1, null, 1, ["f7g7"])],
      };
    });

    const stalemateReview = await analyzeGame(actualStalematePgn, {
      depth: 12,
      multiPv: 1,
      engineClient: stalemateClient,
      skipCache: true,
    });
    expect(stalemateReview.moves[0].evalAfter).toEqual({ cp: 0, mate: null });
    expect(stalemateReview.moves[0].classification).toBe("blunder");
  });

  it("hits IndexedDB cache on second run with 0 engine calls and supports skipCache", async () => {
    const pgn = `[White "CacheA"]
[Black "CacheB"]
[Result "*"]

1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 *`;

    const { client, analyzedFens } = createMockEngine((fen, options) => {
      const best = defaultLegalBestMove(fen);
      return {
        fen,
        depth: options.depth,
        bestMoveUci: best,
        lines: best ? [makeLine(fen, 1, 25, null, [best])] : [],
      };
    });

    // Run 1: populates cache
    const first = await analyzeGame(pgn, {
      depth: 16,
      multiPv: 3,
      engineClient: client,
    });
    const firstCallCount = analyzedFens.length;
    expect(firstCallCount).toBe(7); // startFen + 6 moves (all unique)

    // Run 2: cache hit -> 0 engine calls
    const secondProgress: AnalysisProgress[] = [];
    const second = await analyzeGame(pgn, {
      depth: 16,
      multiPv: 3,
      engineClient: client,
      onProgress: (p) => secondProgress.push(p),
    });

    expect(analyzedFens.length).toBe(firstCallCount);
    expect(second).toEqual(first);
    expect(secondProgress.some((p) => p.phase === "engine")).toBe(false);
    expect(secondProgress[secondProgress.length - 1].phase).toBe("done");

    // Run 3 with skipCache: true -> re-runs engine
    await analyzeGame(pgn, {
      depth: 16,
      multiPv: 3,
      engineClient: client,
      skipCache: true,
    });
    expect(analyzedFens.length).toBe(firstCallCount * 2);
  });

  it("supports AbortSignal cancellation mid-analysis without polluting cache", async () => {
    const pgn = `1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. d3 *`;
    const controller = new AbortController();

    const { client, analyzedFens } = createMockEngine((fen, options, idx) => {
      if (idx === 1) {
        // Abort after 2nd position starts
        controller.abort();
      }
      const best = defaultLegalBestMove(fen);
      return {
        fen,
        depth: options.depth,
        bestMoveUci: best,
        lines: best ? [makeLine(fen, 1, 10, null, [best])] : [],
      };
    });

    await expect(
      analyzeGame(pgn, {
        depth: 12,
        multiPv: 2,
        signal: controller.signal,
        engineClient: client,
      })
    ).rejects.toMatchObject({ name: "AbortError" });

    expect(analyzedFens.length).toBe(2);

    // Subsequent full run must NOT see a partial cache hit and must analyze all FENs
    const { client: client2, analyzedFens: fens2 } = createMockEngine(
      (fen, options) => {
        const best = defaultLegalBestMove(fen);
        return {
          fen,
          depth: options.depth,
          bestMoveUci: best,
          lines: best ? [makeLine(fen, 1, 10, null, [best])] : [],
        };
      }
    );
    await analyzeGame(pgn, {
      depth: 12,
      multiPv: 2,
      engineClient: client2,
    });
    expect(fens2.length).toBe(8);
  });

  it("evaluates retry moves (best, acceptable alternative, wrong legal move, illegal move) and extracts key moment plies", async () => {
    const fenBefore =
      "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3";
    const chessAfter = new Chess(fenBefore);
    chessAfter.move("h6"); // suboptimal move played in the game

    const analyzedMove: AnalyzedMove = {
      ply: 6,
      san: "h6",
      uci: "h7h6",
      color: "b",
      fenBefore,
      fenAfter: chessAfter.fen(),
      classification: "inaccuracy",
      evalAfter: { cp: 65, mate: null },
      bestMoveSan: "Nf6",
      bestMoveUci: "g8f6",
      lines: [
        { rank: 1, evalCp: 15, mate: null, san: ["Nf6", "d3", "Bc5"] },
        { rank: 2, evalCp: 20, mate: null, san: ["Bc5", "c3", "Nf6"] },
        { rank: 3, evalCp: 95, mate: null, san: ["d6", "d4", "exd4"] },
      ],
      coachText: "h6 is slightly imprecise. Playing Nf6 kept tighter control.",
      isKeyMoment: false,
    };

    // 1. Exact best move
    const bestRes = evaluateRetryMove(analyzedMove, "g8", "f6");
    expect(bestRes.isLegal).toBe(true);
    expect(bestRes.isBest).toBe(true);
    expect(bestRes.isAcceptable).toBe(true);
    expect(bestRes.playedUci).toBe("g8f6");
    expect(bestRes.playedSan).toBe("Nf6");

    // 2. Strong alternative (rank 2 Bc5, only ~5cp / <2% win drop)
    const altRes = evaluateRetryMove(analyzedMove, "f8", "c5");
    expect(altRes.isLegal).toBe(true);
    expect(altRes.isBest).toBe(false);
    expect(altRes.isAcceptable).toBe(true);
    expect(altRes.playedSan).toBe("Bc5");

    // 3. Legal wrong move (e.g. a6 or game's own move h6)
    const wrongRes = evaluateRetryMove(analyzedMove, "a7", "a6");
    expect(wrongRes.isLegal).toBe(true);
    expect(wrongRes.isBest).toBe(false);
    expect(wrongRes.isAcceptable).toBe(false);
    expect(wrongRes.playedSan).toBe("a6");

    const sameAsGameRes = evaluateRetryMove(analyzedMove, "h7", "h6");
    expect(sameAsGameRes.isLegal).toBe(true);
    expect(sameAsGameRes.isBest).toBe(false);
    expect(sameAsGameRes.isAcceptable).toBe(false);
    expect(sameAsGameRes.feedback).toContain("played in the game");

    // 4. Illegal move
    const illegalRes = evaluateRetryMove(analyzedMove, "e8", "e1");
    expect(illegalRes.isLegal).toBe(false);
    expect(illegalRes.isBest).toBe(false);
    expect(illegalRes.isAcceptable).toBe(false);

    // 5. getKeyMomentPlies & analyzePgnGame facade
    const movesList: AnalyzedMove[] = [
      { ...analyzedMove, ply: 1, isKeyMoment: false },
      { ...analyzedMove, ply: 4, isKeyMoment: true },
      { ...analyzedMove, ply: 7, isKeyMoment: true },
    ];
    expect(getKeyMomentPlies(movesList)).toEqual([4, 7]);

    const { client } = createMockEngine((fen, options) => {
      const best = defaultLegalBestMove(fen);
      return {
        fen,
        depth: options.depth,
        bestMoveUci: best,
        lines: best ? [makeLine(fen, 1, 20, null, [best])] : [],
      };
    });

    const serviceReview = await analyzePgnGame("1. e4 e5 2. Nf3 Nc6 *", {
      depth: 12,
      multiPv: 1,
      engineClient: client,
    });
    expect(serviceReview.moves).toHaveLength(4);
  });

  it("supports live what-if exploration evaluation and variation branching in useReviewStore", async () => {
    const startFen =
      "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const c1 = new Chess(startFen);
    const m1 = c1.move("d4");
    const fenAfterD4 = c1.fen();
    const m2 = c1.move("d5");
    const fenAfterD5 = c1.fen();

    const { client } = createMockEngine((fen, options) => {
      if (fen === fenAfterD4) {
        return {
          fen,
          depth: options.depth,
          bestMoveUci: "d7d5",
          lines: [makeLine(fen, 1, 35, null, ["d7d5", "c2c4"])],
        };
      }
      return {
        fen,
        depth: options.depth,
        bestMoveUci: "c2c4",
        lines: [makeLine(fen, 1, 45, null, ["c2c4", "e7e6"])],
      };
    });

    const live1 = await evaluatePositionLive(fenAfterD4, {
      depth: 12,
      multiPv: 1,
      engineClient: client,
    });
    expect(live1.eval).toEqual({ cp: 35, mate: null });
    expect(live1.lines[0].san).toEqual(["d5", "c4"]);

    // Store branching: play d4 -> d5 -> step back to d4 -> branch with Nf6 -> exit
    const store = useReviewStore.getState();
    store.exitExploration();
    store.playExplorationMove(0, startFen, { cp: 20, mate: null }, {
      san: m1.san,
      uci: `${m1.from}${m1.to}`,
      from: m1.from,
      to: m1.to,
      fenBefore: startFen,
      fenAfter: fenAfterD4,
    });
    store.setExplorationAnalysis(fenAfterD4, live1.eval, live1.lines);
    store.playExplorationMove(0, fenAfterD4, live1.eval, {
      san: m2.san,
      uci: `${m2.from}${m2.to}`,
      from: m2.from,
      to: m2.to,
      fenBefore: fenAfterD4,
      fenAfter: fenAfterD5,
    });

    expect(useReviewStore.getState().exploration?.moves).toHaveLength(2);
    expect(useReviewStore.getState().exploration?.stepIndex).toBe(1);

    // Step back to move 0 (d4), then branch with Nf6
    useReviewStore.getState().stepExploration(-1);
    expect(useReviewStore.getState().exploration?.stepIndex).toBe(0);

    const cBranch = new Chess(fenAfterD4);
    const mBranch = cBranch.move("Nf6");
    useReviewStore.getState().playExplorationMove(0, fenAfterD4, live1.eval, {
      san: mBranch.san,
      uci: `${mBranch.from}${mBranch.to}`,
      from: mBranch.from,
      to: mBranch.to,
      fenBefore: fenAfterD4,
      fenAfter: cBranch.fen(),
    });
    expect(
      useReviewStore.getState().exploration?.moves.map((m) => m.san)
    ).toEqual(["d4", "Nf6"]);

    // Stepping back past move 0 exits exploration back to the game
    useReviewStore.getState().stepExploration(-1);
    expect(useReviewStore.getState().exploration?.stepIndex).toBe(0);
    useReviewStore.getState().stepExploration(-1);
    expect(useReviewStore.getState().exploration).toBeNull();
  });

  it("uses StockfishPool parallel workers, movetime caps, and fast opening-book pass", async () => {
    const workerCommands: string[][] = [];
    const pool = new StockfishPool({
      concurrency: 3,
      createWorker: () => {
        const cmds: string[] = [];
        workerCommands.push(cmds);
        const transport: EngineWorkerTransport = {
          postMessage(cmd: string) {
            cmds.push(cmd);
            if (cmd === "uci") {
              queueMicrotask(() =>
                transport.onmessage?.({ data: "uciok" } as MessageEvent)
              );
            } else if (cmd === "isready") {
              queueMicrotask(() =>
                transport.onmessage?.({ data: "readyok" } as MessageEvent)
              );
            } else if (cmd.startsWith("go ")) {
              setTimeout(() => {
                transport.onmessage?.({
                  data: "info depth 12 multipv 1 score cp 20 pv e2e4\nbestmove e2e4",
                } as MessageEvent);
              }, 10);
            }
          },
          terminate() {},
        };
        return transport;
      },
    });

    const pgn = `1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 b5 5. Bb3 h6 *`;
    const review = await analyzeGame(pgn, {
      depth: 16,
      multiPv: 3,
      engineClient: pool,
      skipCache: true,
    });

    expect(review.moves).toHaveLength(10);
    // Pool spun up 3 parallel workers and sent movetime caps
    expect(workerCommands.length).toBe(3);
    const allGoCommands = workerCommands.flat().filter((c) => c.startsWith("go "));
    expect(allGoCommands.some((c) => c.includes("movetime "))).toBe(true);
    // Book pass used fast movetime (40ms) and out-of-book used depth-16 movetime (160ms)
    expect(
      allGoCommands.some(
        (c) => c.includes(`movetime ${ANALYSIS_CONFIG.engine.bookPassMovetimeMs}`)
      )
    ).toBe(true);
    expect(
      allGoCommands.some(
        (c) => c.includes(`movetime ${ANALYSIS_CONFIG.engine.movetimeByDepthMs[16]}`)
      )
    ).toBe(true);

    pool.dispose();
  });

  it("parses UCI_ShowWDL and uses Stockfish Expected Points for accurate move classification", async () => {
    const raw = parseUciInfoLine(
      "info depth 18 seldepth 26 multipv 1 score cp -57 wdl 2 844 154 nodes 221654 pv g8f6 f1d3"
    );
    expect(raw?.wdl).toEqual([2, 844, 154]);

    // Black to move: WDL swaps win/loss so White perspective is [154, 844, 2]
    const normBlack = normalizeUciScoreToWhite(raw!.score, "b", raw!.wdl);
    expect(normBlack).toEqual({ cp: 57, mate: null, wdl: [154, 844, 2] });
    expect(wdlToWhiteWinPercent([154, 844, 2])).toBeCloseTo(57.6, 4);
    const expectedBlend =
      ANALYSIS_CONFIG.winProbability.wdlBlendWeight * 57.6 +
      (1 - ANALYSIS_CONFIG.winProbability.wdlBlendWeight) * cpToWinPercent(57);
    expect(evalToWhiteWinPercent(normBlack)).toBeCloseTo(expectedBlend, 4);

    // StockfishClient automatically enables UCI_ShowWDL when advertised
    const sentCommands: string[] = [];
    const client = new StockfishClient({
      createWorker: () => {
        const transport: EngineWorkerTransport = {
          postMessage(cmd: string) {
            sentCommands.push(cmd);
            if (cmd === "uci") {
              queueMicrotask(() =>
                transport.onmessage?.({
                  data: "option name UCI_ShowWDL type check default false\nuciok",
                } as MessageEvent)
              );
            } else if (cmd === "isready") {
              queueMicrotask(() =>
                transport.onmessage?.({ data: "readyok" } as MessageEvent)
              );
            } else if (cmd.startsWith("go ")) {
              queueMicrotask(() =>
                transport.onmessage?.({
                  data: "info depth 16 multipv 1 score cp -57 wdl 2 844 154 pv g8f6 f1d3\nbestmove g8f6",
                } as MessageEvent)
              );
            }
          },
          terminate() {},
        };
        return transport;
      },
    });

    const pgn = `1. e4 d6 2. d4 e5 3. Nf3 Be7 4. c3 Bg4 *`;
    const parsed = await parsePgnGame(pgn);
    const fenBeforeBg4 = parsed.moves[7].fenBefore;
    const fenAfterBg4 = parsed.moves[7].fenAfter;

    const { client: mockWdlEngine } = createMockEngine((fen, options) => {
      if (fen === fenBeforeBg4) {
        return {
          fen,
          depth: options.depth,
          bestMoveUci: "g8f6",
          lines: [
            {
              rank: 1,
              evalCp: 57,
              mate: null,
              wdl: [154, 844, 2],
              uciMoves: ["g8f6", "f1d3"],
              sanMoves: ["Nf6", "Bd3"],
            },
          ],
        };
      }
      if (fen === fenAfterBg4) {
        return {
          fen,
          depth: options.depth,
          bestMoveUci: "d4e5",
          lines: [
            {
              rank: 1,
              evalCp: 127,
              mate: null,
              wdl: [746, 254, 0],
              uciMoves: ["d4e5", "b8d7"],
              sanMoves: ["dxe5", "Nd7"],
            },
          ],
        };
      }
      const best = defaultLegalBestMove(fen);
      return {
        fen,
        depth: options.depth,
        bestMoveUci: best,
        lines: best ? [makeLine(fen, 1, 20, null, [best])] : [],
      };
    });

    const res = await analyzeGame(pgn, {
      depth: 16,
      multiPv: 1,
      engineClient: mockWdlEngine,
      skipCache: true,
    });
    const bg4 = res.moves[7];
    expect(bg4.bestMoveSan).toBe("Nf6");
    expect(bg4.classification).toBe("mistake");
    expect(bg4.isKeyMoment).toBe(true);

    // Verify StockfishClient WDL command behavior separately
    await client.analyzePosition(fenBeforeBg4, { depth: 16, multiPv: 1 });
    expect(sentCommands).toContain("setoption name UCI_ShowWDL value true");
    client.dispose();
  });
});
