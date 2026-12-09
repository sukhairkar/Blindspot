import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import {
  classifyMove,
  createEmptyCounts,
} from "../classification/classifyMove";
import {
  getMaterialBalance,
  isPieceSacrifice,
} from "../classification/material";
import type { MoveClassificationInput } from "../types/backend";

function makeMoveFens(
  fenBefore: string,
  sanOrUci: string
): { fenBefore: string; fenAfter: string; uci: string; san: string } {
  const chess = new Chess(fenBefore);
  const move = chess.move(sanOrUci);
  return {
    fenBefore,
    fenAfter: chess.fen(),
    uci: `${move.from}${move.to}${move.promotion ?? ""}`,
    san: move.san,
  };
}

function makeBaseInput(
  overrides: Partial<MoveClassificationInput> = {}
): MoveClassificationInput {
  const { fenBefore, fenAfter, uci, san } = makeMoveFens(
    "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    "e4"
  );
  return {
    ply: 1,
    san,
    uci,
    color: "w",
    fenBefore,
    fenAfter,
    bestMoveUci: "e2e4",
    evalBeforeBest: { cp: 30, mate: null },
    evalBeforeSecondBest: { cp: 20, mate: null },
    evalAfterPlayed: { cp: 30, mate: null },
    prevOpponentWinDrop: 0,
    prevOpponentClassification: null,
    isBookMove: false,
    ...overrides,
  };
}

describe("material helpers", () => {
  it("computes material balance from both colors' perspectives", () => {
    const start = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    expect(getMaterialBalance(start, "w")).toBe(0);
    expect(getMaterialBalance(start, "b")).toBe(0);

    // White up a rook (+5) and down a pawn (-1) => +4 for White, -4 for Black
    const imbalanced = "4k3/8/8/8/8/8/4P3/4K2R w - - 0 1";
    expect(getMaterialBalance(imbalanced, "w")).toBe(6);
    expect(getMaterialBalance(imbalanced, "b")).toBe(-6);
  });

  it("detects a real piece sacrifice and rejects trivial equal recaptures", () => {
    // True sacrifice: White plays Ng5 where Black has h6 pawn that can take hxg5 with no recapture
    const sacPos = "4k3/8/7p/8/8/5N2/8/4K3 w - - 0 1";
    const sacMove = makeMoveFens(sacPos, "Ng5");
    expect(
      isPieceSacrifice(sacMove.fenBefore, sacMove.uci, sacMove.fenAfter, "w")
    ).toBe(true);

    // Trivial equal recapture: White Knight takes Black Knight on f6, Black recaptures gxf6 (net = 0)
    const tradePos = "4k3/5pp1/5n2/8/4N3/8/8/4K3 w - - 0 1";
    const tradeMove = makeMoveFens(tradePos, "Nxf6");
    expect(
      isPieceSacrifice(
        tradeMove.fenBefore,
        tradeMove.uci,
        tradeMove.fenAfter,
        "w"
      )
    ).toBe(false);

    // Trivial equal exchange on empty square: White plays Nd5, Black plays Nxd5, White recaptures exd5
    const exchangePos = "4k3/8/2n5/8/4P3/2N5/8/4K3 w - - 0 1";
    const exchangeMove = makeMoveFens(exchangePos, "Nd5");
    expect(
      isPieceSacrifice(
        exchangeMove.fenBefore,
        exchangeMove.uci,
        exchangeMove.fenAfter,
        "w"
      )
    ).toBe(false);

    // Pawn move is never treated as a piece sacrifice
    const pawnMove = makeMoveFens(
      "4k3/7p/8/8/8/6P1/8/4K3 w - - 0 1",
      "g4"
    );
    expect(
      isPieceSacrifice(
        pawnMove.fenBefore,
        pawnMove.uci,
        pawnMove.fenAfter,
        "w"
      )
    ).toBe(false);

    // Black piece sacrifice: Black plays Qa5 where White pawn on b4 can take bxa5
    const blackSacPos = "3qk3/8/8/8/1P6/8/8/4K3 b - - 0 1";
    const blackSacMove = makeMoveFens(blackSacPos, "Qa5");
    expect(
      isPieceSacrifice(
        blackSacMove.fenBefore,
        blackSacMove.uci,
        blackSacMove.fenAfter,
        "b"
      )
    ).toBe(true);
  });
});

describe("classifyMove", () => {
  it("createEmptyCounts initializes all 10 classifications to 0", () => {
    const counts = createEmptyCounts();
    expect(Object.keys(counts)).toHaveLength(10);
    for (const value of Object.values(counts)) {
      expect(value).toBe(0);
    }
  });

  it("classifies book moves", () => {
    const res = classifyMove(makeBaseInput({ isBookMove: true }));
    expect(res.classification).toBe("book");
    expect(res.isKeyMoment).toBe(false);
  });

  it("classifies miss when opponent blundered >=10% and mover lost >=12%", () => {
    const res = classifyMove(
      makeBaseInput({
        uci: "d2d4",
        bestMoveUci: "e2e4",
        evalBeforeBest: { cp: 300, mate: null }, // ~75%
        evalAfterPlayed: { cp: 0, mate: null }, // 50% -> ~25% drop
        prevOpponentWinDrop: 18,
        prevOpponentClassification: "blunder",
      })
    );
    expect(res.classification).toBe("miss");
    expect(res.isKeyMoment).toBe(true);
  });

  it("classifies brilliant on sound piece sacrifice and enforces guards", () => {
    // Sound sacrifice: White plays Ng5 where Black can capture hxg5
    const sac = makeMoveFens("4k3/8/7p/8/8/5N2/8/4K3 w - - 0 1", "Ng5");
    const brilliantRes = classifyMove(
      makeBaseInput({
        ...sac,
        bestMoveUci: sac.uci,
        evalBeforeBest: { cp: 150, mate: null },
        evalAfterPlayed: { cp: 140, mate: null },
      })
    );
    expect(brilliantRes.classification).toBe("brilliant");
    expect(brilliantRes.isKeyMoment).toBe(true);

    // Guard 1: Already crushing (>800 cp) -> NOT brilliant
    const crushingRes = classifyMove(
      makeBaseInput({
        ...sac,
        bestMoveUci: sac.uci,
        evalBeforeBest: { cp: 950, mate: null },
        evalBeforeSecondBest: { cp: 900, mate: null },
        evalAfterPlayed: { cp: 940, mate: null },
      })
    );
    expect(crushingRes.classification).toBe("best");

    // Guard 2: Position remains lost after sacrifice (<45% winPctAfter) -> NOT brilliant
    const losingRes = classifyMove(
      makeBaseInput({
        ...sac,
        bestMoveUci: sac.uci,
        evalBeforeBest: { cp: -100, mate: null }, // ~40.9%
        evalAfterPlayed: { cp: -110, mate: null }, // ~40.0%
      })
    );
    expect(losingRes.classification).toBe("best");

    // Guard 3: Trivial equal recapture is NOT brilliant
    const trade = makeMoveFens(
      "4k3/5pp1/5n2/8/4N3/8/8/4K3 w - - 0 1",
      "Nxf6"
    );
    const tradeRes = classifyMove(
      makeBaseInput({
        ...trade,
        bestMoveUci: trade.uci,
        evalBeforeBest: { cp: 50, mate: null },
        evalAfterPlayed: { cp: 50, mate: null },
      })
    );
    expect(tradeRes.classification).toBe("best");
  });

  it("classifies great via only-move gap and via turnaround rule", () => {
    // Only-move: best = +250 cp (~71.5%), 2nd best = 0 cp (50%), gap ~21.5% >= 12%
    const onlyMoveRes = classifyMove(
      makeBaseInput({
        evalBeforeBest: { cp: 250, mate: null },
        evalBeforeSecondBest: { cp: 0, mate: null },
        evalAfterPlayed: { cp: 245, mate: null },
      })
    );
    expect(onlyMoveRes.classification).toBe("great");
    expect(onlyMoveRes.isKeyMoment).toBe(true);

    // Turnaround: evalBeforeBest < 45% (-100 cp ≈ 40.9%) and evalAfterPlayed >= 52% (+60 cp ≈ 55.5%)
    const turnaroundRes = classifyMove(
      makeBaseInput({
        evalBeforeBest: { cp: -100, mate: null },
        evalBeforeSecondBest: null,
        evalAfterPlayed: { cp: 60, mate: null },
      })
    );
    expect(turnaroundRes.classification).toBe("great");
    expect(turnaroundRes.isKeyMoment).toBe(true);
  });

  it("classifies best for exact PV1 or <=0.5% drop, and excellent/good/inaccuracy/mistake/blunder by thresholds", () => {
    // Exact PV1
    const bestExact = classifyMove(
      makeBaseInput({
        uci: "e2e4",
        bestMoveUci: "e2e4",
        evalBeforeBest: { cp: 50, mate: null },
        evalAfterPlayed: { cp: 30, mate: null },
      })
    );
    expect(bestExact.classification).toBe("best");

    // Non-PV1 within 0.5% drop (0 cp = 50%, -2 cp ≈ 49.82%)
    const bestClose = classifyMove(
      makeBaseInput({
        uci: "d2d4",
        bestMoveUci: "e2e4",
        evalBeforeBest: { cp: 0, mate: null },
        evalAfterPlayed: { cp: -2, mate: null },
      })
    );
    expect(bestClose.classification).toBe("best");

    // Excellent: ~1.1% drop (0 cp -> -12 cp ≈ 48.9%)
    const excellent = classifyMove(
      makeBaseInput({
        uci: "d2d4",
        bestMoveUci: "e2e4",
        evalBeforeBest: { cp: 0, mate: null },
        evalAfterPlayed: { cp: -12, mate: null },
      })
    );
    expect(excellent.classification).toBe("excellent");
    expect(excellent.isKeyMoment).toBe(false);

    // Good: ~3.2% drop (0 cp -> -35 cp ≈ 46.78%)
    const good = classifyMove(
      makeBaseInput({
        uci: "d2d4",
        bestMoveUci: "e2e4",
        evalBeforeBest: { cp: 0, mate: null },
        evalAfterPlayed: { cp: -35, mate: null },
      })
    );
    expect(good.classification).toBe("good");
    expect(good.isKeyMoment).toBe(false);

    // Inaccuracy: ~7.3% drop (0 cp -> -80 cp ≈ 42.7%)
    const inaccuracy = classifyMove(
      makeBaseInput({
        uci: "d2d4",
        bestMoveUci: "e2e4",
        evalBeforeBest: { cp: 0, mate: null },
        evalAfterPlayed: { cp: -80, mate: null },
      })
    );
    expect(inaccuracy.classification).toBe("inaccuracy");
    expect(inaccuracy.isKeyMoment).toBe(false);

    // Mistake: ~14.4% drop (0 cp -> -160 cp ≈ 35.6%)
    const mistake = classifyMove(
      makeBaseInput({
        uci: "d2d4",
        bestMoveUci: "e2e4",
        evalBeforeBest: { cp: 0, mate: null },
        evalAfterPlayed: { cp: -160, mate: null },
      })
    );
    expect(mistake.classification).toBe("mistake");
    expect(mistake.isKeyMoment).toBe(true);

    // Blunder: ~25.7% drop (0 cp -> -300 cp ≈ 24.3%)
    const blunder = classifyMove(
      makeBaseInput({
        uci: "d2d4",
        bestMoveUci: "e2e4",
        evalBeforeBest: { cp: 0, mate: null },
        evalAfterPlayed: { cp: -300, mate: null },
      })
    );
    expect(blunder.classification).toBe("blunder");
    expect(blunder.isKeyMoment).toBe(true);
  });

  it("handles Black perspective identically in classifyMove", () => {
    const blackMistake = classifyMove(
      makeBaseInput({
        ply: 2,
        color: "b",
        uci: "d7d5",
        bestMoveUci: "e7e5",
        evalBeforeBest: { cp: 0, mate: null },
        evalAfterPlayed: { cp: 160, mate: null }, // +160 cp is bad for Black (~14.4% drop)
      })
    );
    expect(blackMistake.classification).toBe("mistake");
    expect(blackMistake.isKeyMoment).toBe(true);
  });
});
