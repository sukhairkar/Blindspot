// @vitest-environment jsdom
import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";
import type { IEngineClient } from "../engine/stockfishClient";
import { playBotMove, evaluatePositionLive } from "../state/reviewService";
import { useApp } from "../store/app";
import { evalFromLines } from "../data/useReview";
import { routeTree } from "../routeTree.gen";
import type { EngineAnalyzeOptions, PositionAnalysis } from "../types/backend";

const STARTING_FEN =
  "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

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

  it("returns top 3 lines from evaluatePositionLive and evalFromLines", async () => {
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
    expect(evalFromLines(res.lines, STARTING_FEN)).toEqual({ cp: 24, mate: null });
  });
});

describe("App store & TanStack routes", () => {
  it("matches all Blindspot routes (/, /analyze, /review, /play)", () => {
    const router = createRouter({
      routeTree,
      history: createMemoryHistory({ initialEntries: ["/"] }),
      context: { queryClient: new QueryClient() },
    });

    for (const path of ["/", "/analyze", "/review", "/play"]) {
      const matches = router.matchRoutes(path);
      expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
    }
  });

  it("updates settings, perspective, flip, and key moments in useApp", () => {
    const s = useApp.getState();
    s.setPerspective("b");
    expect(useApp.getState().perspective).toBe("b");
    expect(useApp.getState().flipped).toBe(false);

    s.toggleFlip();
    expect(useApp.getState().flipped).toBe(true);

    s.toggleKeyMoments();
    expect(useApp.getState().keyMomentsOnly).toBe(true);

    s.setSettings({ depth: 20, lines: 5 });
    expect(useApp.getState().settings.depth).toBe(20);
    expect(useApp.getState().settings.lines).toBe(5);
    expect(useApp.getState().settings.sound).toBe(true);
    expect(JSON.parse(window.localStorage.getItem("blindspot:settings") ?? "{}").depth).toBe(20);
  });

  it("remembers up to 5 deduplicated usernames per site and removes them cleanly", () => {
    window.localStorage.removeItem("blindspot:recent-users");
    const s = useApp.getState();

    for (const name of ["alice", "bob", "carol", "dave", "eve", "frank"]) {
      s.rememberUsername("chesscom", name);
    }
    s.rememberUsername("chesscom", "BOB");

    const chesscomUsers = useApp.getState().savedUsernames.chesscom;
    expect(chesscomUsers).toEqual(["BOB", "frank", "eve", "dave", "carol"]);
    expect(chesscomUsers).toHaveLength(5);

    s.removeSavedUsername("chesscom", "bob");
    expect(useApp.getState().savedUsernames.chesscom).toEqual(["frank", "eve", "dave", "carol"]);
    expect(JSON.parse(window.localStorage.getItem("blindspot:recent-users") ?? "{}").chesscom).toEqual([
      "frank",
      "eve",
      "dave",
      "carol",
    ]);
  });
});
