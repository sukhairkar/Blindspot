import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { detectTacticalMotifs } from "../coach/tacticsDetector";
import type { CoachExplanationInput } from "../types/backend";

function makeInput(
  fenBefore: string,
  playedUci: string,
  overrides: Partial<CoachExplanationInput> = {}
): CoachExplanationInput {
  const chessBefore = new Chess(fenBefore);
  const move = chessBefore.move({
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
    ply: 21,
    san: move.san,
    uci: playedUci,
    color: move.color,
    fenBefore,
    fenAfter: chessBefore.fen(),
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

describe("detectTacticalMotifs", () => {
  it("detects missed_mate for White when a forced mate is dropped", () => {
    const fen = "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1";
    const input = makeInput(fen, "h2h3", {
      classification: "miss",
      bestMoveUci: "d1d8",
      evalBefore: { cp: null, mate: 1 },
      evalAfter: { cp: 90, mate: null },
    });

    const motifs = detectTacticalMotifs(input);
    expect(motifs[0]?.type).toBe("missed_mate");
    expect(motifs[0]?.severity).toBeGreaterThanOrEqual(90);
  });

  it("detects missed_mate for Black when Black drops forced mate", () => {
    const fen = "3r2k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1";
    const input = makeInput(fen, "h7h6", {
      classification: "miss",
      bestMoveUci: "d8d1",
      evalBefore: { cp: null, mate: -1 },
      evalAfter: { cp: -80, mate: null },
    });

    const motifs = detectTacticalMotifs(input);
    expect(motifs.some((m) => m.type === "missed_mate")).toBe(true);
  });

  it("detects mate_threat_allowed when move allows opponent forced mate", () => {
    const fen = "4r1k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1";
    const input = makeInput(fen, "d1d7", {
      classification: "blunder",
      bestMoveUci: "h2h3",
      evalBefore: { cp: 10, mate: null },
      evalAfter: { cp: null, mate: -1 },
      refutationLineUci: ["e8e1"],
      refutationLineSan: ["Re1#"],
    });

    const motifs = detectTacticalMotifs(input);
    expect(motifs[0]?.type).toBe("mate_threat_allowed");
  });

  it("does not flag mate_threat_allowed if opponent already had forced mate before the move", () => {
    const fen = "4r1k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1";
    const input = makeInput(fen, "d1d7", {
      evalBefore: { cp: null, mate: -2 },
      evalAfter: { cp: null, mate: -1 },
      bestMoveUci: "h2h3",
    });

    const motifs = detectTacticalMotifs(input);
    expect(motifs.some((m) => m.type === "mate_threat_allowed")).toBe(false);
  });

  it("detects lost_material across refutation PV plies", () => {
    const fen = "4k3/8/8/8/3r4/8/3N4/3QK3 w - - 0 1";
    // White moves Nb3, allowing Rxd1+ Kxd1 (losing Queen for Rook = 4 pawns)
    const input = makeInput(fen, "d2b3", {
      bestMoveUci: "d1e2",
      refutationLineUci: ["d4d1", "e1d1"],
      refutationLineSan: ["Rxd1+", "Kxd1"],
      evalBefore: { cp: -100, mate: null },
      evalAfter: { cp: -500, mate: null },
    });

    const motifs = detectTacticalMotifs(input);
    const lost = motifs.find((m) => m.type === "lost_material");
    expect(lost).toBeDefined();
    expect(lost?.materialDiff).toBe(4);
  });

  it("detects hanging_piece for an undefended piece left en prise", () => {
    const fen = "4k3/8/5b2/8/3N4/8/8/4K3 w - - 0 1";
    const input = makeInput(fen, "e1e2", {
      bestMoveUci: "d4f3",
      refutationLineUci: ["f6d4"],
      refutationLineSan: ["Bxd4"],
    });

    const motifs = detectTacticalMotifs(input);
    const hanging = motifs.find((m) => m.type === "hanging_piece");
    expect(hanging).toBeDefined();
    expect(hanging?.piece).toBe("n");
    expect(hanging?.targetSquare).toBe("d4");
  });

  it("detects hanging_piece when a lower-value attacker attacks a defended higher-value piece and captures in PV", () => {
    const fen = "4k3/8/8/2p5/8/2P5/8/3QK3 w - - 0 1";
    // Qd4 is defended by c3 pawn, but attacked by c5 pawn (1 < 9) and captured
    const input = makeInput(fen, "d1d4", {
      bestMoveUci: "d1e2",
      refutationLineUci: ["c5d4", "c3d4"],
      refutationLineSan: ["cxd4", "cxd4"],
    });

    const motifs = detectTacticalMotifs(input);
    const hanging = motifs.find((m) => m.type === "hanging_piece");
    expect(hanging).toBeDefined();
    expect(hanging?.piece).toBe("q");
    expect(hanging?.targetSquare).toBe("d4");
  });

  it("does not flag a well-defended equal-value piece as hanging", () => {
    const fen = "4k3/8/2n5/8/3N4/2P5/8/4K3 w - - 0 1";
    const input = makeInput(fen, "e1e2", {
      bestMoveUci: "e1f2",
      refutationLineUci: [],
      evalBefore: { cp: 0, mate: null },
      evalAfter: { cp: 0, mate: null },
      winPercentDrop: 1,
    });

    const motifs = detectTacticalMotifs(input);
    expect(motifs.some((m) => m.type === "hanging_piece")).toBe(false);
  });

  it("detects fork in opponent refutation move (royal fork)", () => {
    const fen = "4k3/8/8/8/1n6/8/7P/R3K3 w - - 0 1";
    const input = makeInput(fen, "h2h3", {
      bestMoveUci: "e1d2",
      refutationLineUci: ["b4c2", "e1d2", "c2a1"],
      refutationLineSan: ["Nc2+", "Kd2", "Nxa1"],
    });

    const motifs = detectTacticalMotifs(input);
    const fork = motifs.find((m) => m.type === "fork");
    expect(fork).toBeDefined();
    expect(fork?.targetSquare).toBe("c2");
    expect(fork?.piece).toBe("n");
  });

  it("detects missed fork in bestMoveUci", () => {
    const fen = "r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1";
    const input = makeInput(fen, "e1e2", {
      classification: "miss",
      bestMoveUci: "d5c7",
      evalBefore: { cp: 600, mate: null },
      evalAfter: { cp: 200, mate: null },
    });

    const motifs = detectTacticalMotifs(input);
    const fork = motifs.find((m) => m.type === "fork");
    expect(fork).toBeDefined();
    expect(fork?.targetSquare).toBe("c7");
  });

  it("detects pin_or_skewer from opponent refutation pin", () => {
    const fen = "4k3/8/8/2b5/8/8/3Q3P/4K3 w - - 0 1";
    const input = makeInput(fen, "h2h3", {
      bestMoveUci: "d2e2",
      refutationLineUci: ["c5b4"],
      refutationLineSan: ["Bb4"],
    });

    const motifs = detectTacticalMotifs(input);
    const pin = motifs.find((m) => m.type === "pin_or_skewer");
    expect(pin).toBeDefined();
    expect(pin?.targetSquare).toBe("d2");
    expect(pin?.description.toLowerCase()).toContain("pin");
  });

  it("detects pin_or_skewer from missed skewer in bestMoveUci", () => {
    const fen = "4q3/4k3/8/8/8/8/8/3R2K1 w - - 0 1";
    const input = makeInput(fen, "g1f1", {
      classification: "miss",
      bestMoveUci: "d1e1",
      evalBefore: { cp: 500, mate: null },
      evalAfter: { cp: 0, mate: null },
    });

    const motifs = detectTacticalMotifs(input);
    const skewer = motifs.find((m) => m.type === "pin_or_skewer");
    expect(skewer).toBeDefined();
    expect(skewer?.description.toLowerCase()).toContain("skewer");
  });

  it("detects missed_capture when bestMoveUci wins material", () => {
    const fen = "4k3/8/8/3n4/2P5/8/8/4K3 w - - 0 1";
    const input = makeInput(fen, "e1e2", {
      classification: "miss",
      bestMoveUci: "c4d5",
      evalBefore: { cp: 320, mate: null },
      evalAfter: { cp: 0, mate: null },
    });

    const motifs = detectTacticalMotifs(input);
    const cap = motifs.find((m) => m.type === "missed_capture");
    expect(cap).toBeDefined();
    expect(cap?.materialDiff).toBe(3);
    expect(cap?.targetSquare).toBe("d5");
  });

  it("does not flag missed_capture for an equal trade", () => {
    // Black knight on d5 is defended by Rook on d8; White Bishop Bxd5 is an equal trade (3 vs 3)
    const fen = "3r2k1/8/8/3n4/8/1B6/8/4K3 w - - 0 1";
    const input = makeInput(fen, "e1e2", {
      classification: "inaccuracy",
      bestMoveUci: "b3d5",
      evalBefore: { cp: 15, mate: null },
      evalAfter: { cp: 0, mate: null },
      winPercentDrop: 2,
    });

    const motifs = detectTacticalMotifs(input);
    expect(motifs.some((m) => m.type === "missed_capture")).toBe(false);
  });

  it("detects missed_check when bestMoveUci gives check with strong advantage", () => {
    const fen = "4k3/5ppp/8/3Q4/8/8/6PP/6K1 w - - 0 1";
    const input = makeInput(fen, "d5d4", {
      classification: "mistake",
      bestMoveUci: "d5a8",
      evalBefore: { cp: 650, mate: null },
      evalAfter: { cp: 400, mate: null },
      winPercentDrop: 12,
    });

    const motifs = detectTacticalMotifs(input);
    const chk = motifs.find((m) => m.type === "missed_check");
    expect(chk).toBeDefined();
    expect(chk?.targetSquare).toBe("a8");
  });

  it("does not flag missed_check when check brings no strong advantage", () => {
    const fen = "4k3/5ppp/8/3Q4/8/8/6PP/6K1 w - - 0 1";
    const input = makeInput(fen, "d5d4", {
      classification: "good",
      bestMoveUci: "d5a8",
      evalBefore: { cp: 20, mate: null },
      evalAfter: { cp: 10, mate: null },
      winPercentDrop: 1.5,
    });

    const motifs = detectTacticalMotifs(input);
    expect(motifs.some((m) => m.type === "missed_check")).toBe(false);
  });

  it("sorts motifs by severity descending and deduplicates by type", () => {
    const fen = "4k3/8/8/8/1n6/8/7P/R3K3 w - - 0 1";
    const input = makeInput(fen, "h2h3", {
      bestMoveUci: "e1d2",
      refutationLineUci: ["b4c2", "e1d2", "c2a1"],
      refutationLineSan: ["Nc2+", "Kd2", "Nxa1"],
      evalBefore: { cp: 0, mate: null },
      evalAfter: { cp: -500, mate: null },
    });

    const motifs = detectTacticalMotifs(input);
    const types = motifs.map((m) => m.type);
    expect(new Set(types).size).toBe(types.length);
    for (let i = 1; i < motifs.length; i++) {
      expect(motifs[i - 1].severity).toBeGreaterThanOrEqual(motifs[i].severity);
    }
  });
});
