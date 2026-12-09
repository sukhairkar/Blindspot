import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import {
  generateGameCoachSummary,
  generateMoveCoachText,
} from "../coach/coachGenerator";
import type {
  AnalyzedMove,
  Classification,
  CoachExplanationInput,
  PlayerSummary,
} from "../types/backend";

function buildMoveInput(
  fenBefore: string,
  playedUci: string,
  overrides: Partial<CoachExplanationInput> = {}
): CoachExplanationInput {
  const chess = new Chess(fenBefore);
  const move = chess.move({
    from: playedUci.slice(0, 2),
    to: playedUci.slice(2, 4),
    promotion: playedUci.length > 4 ? playedUci.slice(4, 5) : undefined,
  });

  const bestUci = overrides.bestMoveUci ?? playedUci;
  let bestSan = overrides.bestMoveSan ?? move.san;
  if (!overrides.bestMoveSan && bestUci !== playedUci) {
    const tmp = new Chess(fenBefore);
    const bm = tmp.move({
      from: bestUci.slice(0, 2),
      to: bestUci.slice(2, 4),
      promotion: bestUci.length > 4 ? bestUci.slice(4, 5) : undefined,
    });
    bestSan = bm.san;
  }

  return {
    ply: 25,
    san: move.san,
    uci: playedUci,
    color: move.color,
    fenBefore,
    fenAfter: chess.fen(),
    classification: "blunder",
    bestMoveSan: bestSan,
    bestMoveUci: bestUci,
    bestLineSan: [bestSan],
    refutationLineSan: [],
    refutationLineUci: [],
    evalBefore: { cp: 0, mate: null },
    evalAfter: { cp: -300, mate: null },
    winPercentDrop: 25,
    ...overrides,
  };
}

function emptyCounts(): Record<Classification, number> {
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

function makeSummary(
  name: string,
  accuracy: number,
  countsOverride: Partial<Record<Classification, number>> = {}
): PlayerSummary {
  return {
    name,
    accuracy,
    gameRating: 1500,
    counts: { ...emptyCounts(), ...countsOverride },
  };
}

function makeAnalyzedMoves(
  count: number,
  options: {
    lastSan?: string;
    openingName?: string;
    blunderAtPly?: number;
    keyMoments?: number;
    swings?: boolean;
  } = {}
): AnalyzedMove[] {
  const moves: AnalyzedMove[] = [];
  for (let ply = 1; ply <= count; ply++) {
    const color = ply % 2 === 1 ? "w" : "b";
    let evalCp = 20;
    if (options.swings) {
      evalCp = ply % 8 < 4 ? 250 : -250;
    }
    const isBlunder = options.blunderAtPly === ply;
    const isKey =
      isBlunder ||
      (options.keyMoments !== undefined && ply <= options.keyMoments);

    moves.push({
      ply,
      san: ply === count && options.lastSan ? options.lastSan : "Nf3",
      uci: "g1f3",
      color,
      fenBefore: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
      fenAfter: "rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R b KQkq - 1 1",
      classification: isBlunder ? "blunder" : ply <= 4 ? "book" : "good",
      evalAfter: { cp: evalCp, mate: null },
      bestMoveSan: "Nf3",
      bestMoveUci: "g1f3",
      lines: [],
      openingName: ply <= 4 ? options.openingName : undefined,
      isKeyMoment: isKey,
    });
  }
  return moves;
}

describe("generateMoveCoachText", () => {
  it("references bestMoveSan and missed checkmate for missed_mate", () => {
    const fen = "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1";
    const input = buildMoveInput(fen, "h2h3", {
      classification: "miss",
      bestMoveUci: "d1d8",
      bestMoveSan: "Rd8#",
      evalBefore: { cp: null, mate: 1 },
      evalAfter: { cp: 100, mate: null },
    });

    const result = generateMoveCoachText(input);
    expect(result.motifs[0]?.type).toBe("missed_mate");
    expect(result.text).toContain("Rd8#");
    expect(result.text.toLowerCase()).toContain("checkmate");
  });

  it("references bestMoveSan and fork motif when walking into a fork", () => {
    const fen = "4k3/8/8/8/1n6/8/7P/R3K3 w - - 0 1";
    const input = buildMoveInput(fen, "h2h3", {
      classification: "blunder",
      bestMoveUci: "e1d2",
      bestMoveSan: "Kd2",
      refutationLineUci: ["b4c2", "e1d2", "c2a1"],
      refutationLineSan: ["Nc2+", "Kd2", "Nxa1"],
    });

    const result = generateMoveCoachText(input);
    expect(result.motifs.some((m) => m.type === "fork")).toBe(true);
    expect(result.text).toContain("Kd2");
    expect(result.text.toLowerCase()).toContain("fork");
  });

  it("references bestMoveSan and hanging piece motif", () => {
    const fen = "4k3/8/5b2/8/3N4/8/8/4K3 w - - 0 1";
    const input = buildMoveInput(fen, "e1e2", {
      classification: "mistake",
      bestMoveUci: "d4f3",
      bestMoveSan: "Nf3",
      refutationLineUci: ["f6d4"],
      refutationLineSan: ["Bxd4"],
    });

    const result = generateMoveCoachText(input);
    expect(result.motifs.some((m) => m.type === "hanging_piece")).toBe(true);
    expect(result.text).toContain("Nf3");
    expect(result.text.toLowerCase()).toContain("hanging");
  });

  it("references bestMoveSan and pin/skewer motif", () => {
    const fen = "4k3/8/8/2b5/8/8/3Q3P/4K3 w - - 0 1";
    const input = buildMoveInput(fen, "h2h3", {
      classification: "blunder",
      bestMoveUci: "d2e2",
      bestMoveSan: "Qe2",
      refutationLineUci: ["c5b4"],
      refutationLineSan: ["Bb4"],
    });

    const result = generateMoveCoachText(input);
    expect(result.motifs.some((m) => m.type === "pin_or_skewer")).toBe(true);
    expect(result.text).toContain("Qe2");
    expect(result.text.toLowerCase()).toContain("pin");
  });

  it("references bestMoveSan and capture motif for missed_capture", () => {
    const fen = "4k3/8/8/3n4/2P5/8/8/4K3 w - - 0 1";
    const input = buildMoveInput(fen, "e1e2", {
      classification: "miss",
      bestMoveUci: "c4d5",
      bestMoveSan: "cxd5",
      evalBefore: { cp: 320, mate: null },
      evalAfter: { cp: 0, mate: null },
    });

    const result = generateMoveCoachText(input);
    expect(result.motifs.some((m) => m.type === "missed_capture")).toBe(true);
    expect(result.text).toContain("cxd5");
    expect(result.text.toLowerCase()).toContain("capture");
  });

  it("returns short praise for brilliant and great moves", () => {
    const fen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const brilliant = generateMoveCoachText(
      buildMoveInput(fen, "e2e4", {
        classification: "brilliant",
        evalAfter: { cp: 250, mate: null },
      })
    );
    expect(brilliant.text.toLowerCase()).toContain("brilliant");
    expect(brilliant.motifs).toEqual([]);

    const great = generateMoveCoachText(
      buildMoveInput(fen, "e2e4", {
        classification: "great",
        bestLineSan: ["e4", "e5", "Nf3"],
      })
    );
    expect(great.text.toLowerCase()).toContain("great");
    expect(great.motifs).toEqual([]);
  });

  it("handles mate_threat_allowed, missed_check, and positional fallback cleanly", () => {
    const mateFen = "4r1k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1";
    const mateRes = generateMoveCoachText(
      buildMoveInput(mateFen, "d1d7", {
        classification: "blunder",
        bestMoveUci: "h2h3",
        bestMoveSan: "h3",
        evalBefore: { cp: 10, mate: null },
        evalAfter: { cp: null, mate: -1 },
        refutationLineUci: ["e8e1"],
        refutationLineSan: ["Re1#"],
      })
    );
    expect(mateRes.text).toContain("h3");
    expect(mateRes.text.toLowerCase()).toContain("checkmate");

    const checkFen = "4k3/5ppp/8/3Q4/8/8/6PP/6K1 w - - 0 1";
    const checkRes = generateMoveCoachText(
      buildMoveInput(checkFen, "d5d4", {
        classification: "inaccuracy",
        bestMoveUci: "d5a8",
        bestMoveSan: "Qa8+",
        evalBefore: { cp: 650, mate: null },
        evalAfter: { cp: 400, mate: null },
        winPercentDrop: 12,
      })
    );
    expect(checkRes.text).toContain("Qa8+");
    expect(checkRes.text.toLowerCase()).toContain("check");

    const startFen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const fallbackRes = generateMoveCoachText(
      buildMoveInput(startFen, "a2a3", {
        classification: "inaccuracy",
        bestMoveUci: "e2e4",
        bestMoveSan: "e4",
        evalBefore: { cp: 25, mate: null },
        evalAfter: { cp: -10, mate: null },
        winPercentDrop: 6,
      })
    );
    expect(fallbackRes.text).toContain("e4");
    expect(fallbackRes.text.toLowerCase()).toContain("imprecise");
  });
});

describe("generateGameCoachSummary", () => {
  it("describes an opening collapse for short decisive games", () => {
    const summary = generateGameCoachSummary({
      white: makeSummary("Alice", 91.2, { best: 8 }),
      black: makeSummary("Bob", 54.0, { blunder: 2 }),
      result: "1-0",
      moves: makeAnalyzedMoves(22, {
        openingName: "Sicilian Defense",
        blunderAtPly: 12,
      }),
    });

    expect(summary).toContain("White");
    expect(summary.toLowerCase()).toContain("opening collapse");
    expect(summary).toContain("Sicilian Defense");
  });

  it("describes a checkmate endgame attack for long checkmate games", () => {
    const summary = generateGameCoachSummary({
      white: makeSummary("Alice", 84.0),
      black: makeSummary("Bob", 76.0, { blunder: 1 }),
      result: "1-0",
      moves: makeAnalyzedMoves(58, { lastSan: "Qh7#" }),
    });

    expect(summary).toContain("White");
    expect(summary.toLowerCase()).toContain("checkmate");
    expect(summary.toLowerCase()).toContain("endgame");
  });

  it("describes mutual blunders when both sides blunder heavily", () => {
    const summary = generateGameCoachSummary({
      white: makeSummary("Alice", 62.0, { blunder: 3 }),
      black: makeSummary("Bob", 58.0, { blunder: 2 }),
      result: "0-1",
      moves: makeAnalyzedMoves(60),
    });

    expect(summary.toLowerCase()).toContain("mutual blunders");
    expect(summary).toContain("Black");
  });

  it("describes a clean positional win for high-accuracy blunder-free winner", () => {
    const summary = generateGameCoachSummary({
      white: makeSummary("Alice", 92.4, { best: 20, blunder: 0 }),
      black: makeSummary("Bob", 78.5, { mistake: 2 }),
      result: "1-0",
      moves: makeAnalyzedMoves(64, { openingName: "Queen's Gambit" }),
    });

    expect(summary.toLowerCase()).toContain("positional win");
    expect(summary).toContain("92.4%");
  });

  it("describes sharp tactical swings when eval swings repeatedly", () => {
    const summary = generateGameCoachSummary({
      white: makeSummary("Alice", 79.0, { blunder: 1 }),
      black: makeSummary("Bob", 74.0, { blunder: 1 }),
      result: "1-0",
      moves: makeAnalyzedMoves(56, { swings: true, keyMoments: 8 }),
    });

    expect(summary.toLowerCase()).toContain("swings");
  });

  it("describes a solid draw when both sides play accurately", () => {
    const summary = generateGameCoachSummary({
      white: makeSummary("Alice", 91.0),
      black: makeSummary("Bob", 90.2),
      result: "1/2-1/2",
      moves: makeAnalyzedMoves(60, { openingName: "Ruy Lopez" }),
    });

    expect(summary.toLowerCase()).toContain("draw");
    expect(summary.toLowerCase()).toContain("accuracy");
  });
});
