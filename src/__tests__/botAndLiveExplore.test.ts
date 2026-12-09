import { describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import type { IEngineClient } from "../engine/stockfishClient";
import { playBotMove, evaluatePositionLive } from "../state/reviewService";
import { useBotGameStore } from "../store/useBotGameStore";
import { useReviewStore } from "../store/useReviewStore";
import { buildLiveCacheKey } from "../hooks/useLiveExploration";
import { STARTING_FEN, playSanFromFen } from "../utils/chessHelpers";
import type { EngineAnalyzeOptions, PositionAnalysis } from "../types/backend";

function createMockEngine(
  handler: (fen: string, options: EngineAnalyzeOptions) => PositionAnalysis
): IEngineClient {
  return {
    analyzePosition: async (fen, options) => {
      if (options.signal?.aborted) {
        const err = new Error("Aborted");
        err.name = "AbortError";
        throw err;
      }
      return handler(fen, options);
    },
    dispose: () => {},
  };
}

describe("playBotMove & evaluatePositionLive", () => {
  it("requests MultiPV=1 for playBotMove and returns a legal move", async () => {
    const seen: EngineAnalyzeOptions[] = [];
    const engine = createMockEngine((fen, options) => {
      seen.push(options);
      return {
        fen,
        depth: options.depth,
        bestMoveUci: "e2e4",
        lines: [
          {
            rank: 1,
            evalCp: 25,
            mate: null,
            uciMoves: ["e2e4", "e7e5"],
            sanMoves: ["e4", "e5"],
          },
        ],
      };
    });

    const result = await playBotMove(STARTING_FEN, {
      depth: 22,
      movetimeMs: 2500,
      engineClient: engine,
    });

    expect(seen[0]?.multiPv).toBe(1);
    expect(seen[0]?.depth).toBe(22);
    expect(result).not.toBeNull();
    expect(result?.uci).toBe("e2e4");
    expect(result?.san).toBe("e4");
    expect(result?.eval.cp).toBe(25);
  });

  it("returns null on terminal checkmate position in playBotMove", async () => {
    const foolsMateFen =
      "rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3";
    const engine = createMockEngine(() => {
      throw new Error("Should not invoke engine on checkmate");
    });

    const result = await playBotMove(foolsMateFen, { engineClient: engine });
    expect(result).toBeNull();
  });

  it("returns top 3 lines from evaluatePositionLive", async () => {
    const engine = createMockEngine((fen, options) => ({
      fen,
      depth: options.depth,
      bestMoveUci: "e2e4",
      lines: [
        { rank: 1, evalCp: 24, mate: null, uciMoves: ["e2e4"], sanMoves: ["e4"] },
        { rank: 2, evalCp: 20, mate: null, uciMoves: ["d2d4"], sanMoves: ["d4"] },
        { rank: 3, evalCp: 16, mate: null, uciMoves: ["c2c4"], sanMoves: ["c4"] },
      ],
    }));

    const res = await evaluatePositionLive(STARTING_FEN, {
      depth: 16,
      multiPv: 3,
      engineClient: engine,
    });

    expect(res.lines).toHaveLength(3);
    expect(res.lines.map((l) => l.san[0])).toEqual(["e4", "d4", "c4"]);
  });
});

describe("useBotGameStore", () => {
  it("supports White, Black, and Random side selection", () => {
    const store = useBotGameStore.getState();

    store.setSideChoice("w");
    store.startNewMatch();
    expect(useBotGameStore.getState().playerColor).toBe("w");
    expect(useBotGameStore.getState().boardOrientation).toBe("white");

    store.setSideChoice("b");
    store.startNewMatch();
    expect(useBotGameStore.getState().playerColor).toBe("b");
    expect(useBotGameStore.getState().boardOrientation).toBe("black");
    // Human cannot move when it is White's (bot's) turn
    expect(useBotGameStore.getState().applyHumanMove("e7", "e5")).toBeNull();

    store.setSideChoice("random");
    store.startNewMatch(() => 0.2);
    expect(useBotGameStore.getState().playerColor).toBe("w");
    store.startNewMatch(() => 0.8);
    expect(useBotGameStore.getState().playerColor).toBe("b");
  });

  it("plays human + bot moves, detects checkmate, and exports valid PGN", () => {
    const store = useBotGameStore.getState();
    store.setSideChoice("w");
    store.startNewMatch();

    const m1 = store.applyHumanMove("f2", "f3");
    expect(m1?.san).toBe("f3");

    const chess = new Chess(useBotGameStore.getState().fen);
    const e5 = chess.move("e5");
    store.applyBotMove({
      uci: "e7e5",
      san: e5.san,
      from: "e7",
      to: "e5",
      fenAfter: chess.fen(),
      eval: { cp: -40, mate: null },
      depth: 22,
    });

    const m3 = store.applyHumanMove("g2", "g4");
    expect(m3?.san).toBe("g4");

    const chessAfterG4 = new Chess(useBotGameStore.getState().fen);
    const qh4 = chessAfterG4.move("Qh4#");
    store.applyBotMove({
      uci: "d8h4",
      san: qh4.san,
      from: "d8",
      to: "h4",
      fenAfter: chessAfterG4.fen(),
      eval: { cp: null, mate: -1 },
      depth: 22,
    });

    const finalState = useBotGameStore.getState();
    expect(finalState.status).toBe("gameover");
    expect(finalState.result).toBe("0-1");
    expect(finalState.resultReason).toBe("Checkmate");

    const pgn = finalState.exportPgn();
    const verifier = new Chess();
    verifier.loadPgn(pgn);
    expect(verifier.history()).toEqual(["f3", "e5", "g4", "Qh4#"]);
  });

  it("handles resign and draw offers based on evaluation", () => {
    const store = useBotGameStore.getState();
    store.setSideChoice("w");
    store.startNewMatch();

    // Resign
    store.resignMatch();
    expect(useBotGameStore.getState().status).toBe("gameover");
    expect(useBotGameStore.getState().result).toBe("0-1");
    expect(useBotGameStore.getState().resultReason).toBe("Resignation");

    // Draw offer declined before 10 plies
    store.startNewMatch();
    expect(store.offerDraw()).toBe(false);
    expect(useBotGameStore.getState().drawFeedback).toContain("5 full moves");
  });
});

describe("What-If live cache & SAN helper", () => {
  it("hydrates playExplorationMove immediately when livePositionCache has top 3 lines", () => {
    const store = useReviewStore.getState();
    store.exitExploration();

    const played = playSanFromFen(STARTING_FEN, "e4");
    expect(played).not.toBeNull();
    if (!played) return;

    const multiPv = Math.max(3, store.settings.multiPv);
    const cacheKey = buildLiveCacheKey(
      played.fenAfter,
      store.settings.depth,
      multiPv
    );
    store.setLivePositionAnalysis(cacheKey, {
      eval: { cp: 22, mate: null },
      lines: [
        { rank: 1, evalCp: 22, mate: null, san: ["c5", "Nf3"] },
        { rank: 2, evalCp: 24, mate: null, san: ["e5", "Nf3"] },
        { rank: 3, evalCp: 28, mate: null, san: ["e6", "d4"] },
      ],
    });

    store.playExplorationMove(0, STARTING_FEN, { cp: 20, mate: null }, played);

    const exp = useReviewStore.getState().exploration;
    expect(exp?.isAnalyzing).toBe(false);
    expect(exp?.moves[0]?.lines).toHaveLength(3);
    expect(exp?.moves[0]?.lines.map((l) => l.san[0])).toEqual(["c5", "e5", "e6"]);
    store.exitExploration();
  });
});
