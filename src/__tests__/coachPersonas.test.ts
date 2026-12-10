// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { COACHES, getCoach } from "../coach/coaches";
import { generateCoachMoveComments } from "../coach/coachGenerator";
import { generateBotCoachReaction } from "../coach/personas";
import { useApp } from "../store/app";

describe("Klara and Rei coach personas", () => {
  it("resolves Klara and Rei metadata", () => {
    expect(getCoach("klara").name).toBe("Klara");
    expect(getCoach("rei").name).toBe("Rei");
    expect(COACHES.klara.avatarUrl).toBe("/images/coaches/klara.png");
    expect(COACHES.rei.avatarUrl).toBe("/images/coaches/rei.png");
  });

  it("generates distinct Klara (hype) vs Rei (deadpan) commentary", () => {
    const comments = generateCoachMoveComments({
      ply: 28,
      san: "Nxf2",
      uci: "g4f2",
      color: "b",
      fenBefore: "r1bq1rk1/ppp2ppp/2n5/3p4/3P2n1/2N2N2/PPP2PPP/R1BQKB1R b KQ - 0 1",
      fenAfter: "r1bq1rk1/ppp2ppp/2n5/3p4/3P4/2N2N2/PPP2nPP/R1BQKB1R w KQ - 0 2",
      classification: "brilliant",
      bestMoveSan: "Nxf2",
      bestMoveUci: "g4f2",
      bestLineSan: ["Nxf2", "Kxf2"],
      refutationLineSan: [],
      refutationLineUci: [],
      evalBefore: { cp: -180, mate: null },
      evalAfter: { cp: -220, mate: null },
      winPercentDrop: 0,
    });

    expect(comments.klara).toMatch(/Nxf2|sacrifice|king|Tal/i);
    expect(comments.rei).toMatch(/Nxf2/i);
    expect(comments.klara).not.toBe(comments.rei);
  });

  it("generates live Max Bot reactions for both coaches and persists coachId", () => {
    const klaraReact = generateBotCoachReaction(
      {
        ply: 1,
        san: "e4",
        isUserMove: true,
        isCapture: false,
        isCheck: false,
        isCheckmate: false,
        evalCpFromUser: 20,
        mateFromUser: null,
      },
      "klara"
    );
    const reiReact = generateBotCoachReaction(
      {
        ply: 1,
        san: "e4",
        isUserMove: true,
        isCapture: false,
        isCheck: false,
        isCheckmate: false,
        evalCpFromUser: 20,
        mateFromUser: null,
      },
      "rei"
    );

    expect(klaraReact).toContain("e4");
    expect(reiReact).toContain("e4");
    expect(klaraReact).not.toBe(reiReact);

    useApp.getState().setCoachId("rei");
    expect(useApp.getState().coachId).toBe("rei");
    expect(JSON.parse(window.localStorage.getItem("blindspot:coach") ?? "null")).toBe("rei");
  });

  it("reacts uniquely to mate-in-1, mate-in-3, checkmate, and catastrophic blunders", () => {
    const mate1 = generateCoachMoveComments({
      ply: 39,
      san: "Qh5",
      uci: "d1h5",
      color: "w",
      fenBefore: "rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR w KQkq - 0 1",
      fenAfter: "rnbqkbnr/pppp1ppp/8/4p2Q/6P1/5P2/PPPPP2P/RNB1KBNR b KQkq - 1 1",
      classification: "best",
      bestMoveSan: "Qh5",
      bestMoveUci: "d1h5",
      bestLineSan: ["Qh5"],
      refutationLineSan: [],
      refutationLineUci: [],
      evalBefore: { cp: null, mate: 2 },
      evalAfter: { cp: null, mate: 1 },
      winPercentDrop: 0,
    });
    expect(mate1.klara).toMatch(/mate in one/i);
    expect(mate1.rei).toMatch(/mate in one/i);

    const mate3 = generateCoachMoveComments({
      ply: 35,
      san: "Rd8+",
      uci: "d1d8",
      color: "w",
      fenBefore: "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1",
      fenAfter: "3R2k1/5ppp/8/8/8/8/5PPP/6K1 b - - 1 1",
      classification: "best",
      bestMoveSan: "Rd8+",
      bestMoveUci: "d1d8",
      bestLineSan: ["Rd8+"],
      refutationLineSan: [],
      refutationLineUci: [],
      evalBefore: { cp: null, mate: 4 },
      evalAfter: { cp: null, mate: 3 },
      winPercentDrop: 0,
    });
    expect(mate3.klara).toMatch(/mate in 3/i);
    expect(mate3.rei).toMatch(/mate in 3/i);

    const crash = generateCoachMoveComments({
      ply: 24,
      san: "Kf1",
      uci: "e1f1",
      color: "w",
      fenBefore: "r1bq1rk1/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQ - 0 1",
      fenAfter: "r1bq1rk1/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQ1K1R b - - 1 1",
      classification: "blunder",
      bestMoveSan: "O-O",
      bestMoveUci: "e1g1",
      bestLineSan: ["O-O"],
      refutationLineSan: [],
      refutationLineUci: [],
      evalBefore: { cp: 320, mate: null },
      evalAfter: { cp: -640, mate: null },
      winPercentDrop: 48,
    });
    expect(crash.klara).toContain("+3.2 → -6.4");
    expect(crash.rei).toContain("+3.2 → -6.4");
  });
});
