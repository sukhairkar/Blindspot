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
    expect(COACHES.klara.avatarUrl).toBe("/images/coaches/klara.jpg");
    expect(COACHES.rei.avatarUrl).toBe("/images/coaches/rei.jpg");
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
    expect(comments.rei).toMatch(/Sacrifice confirmed optimal/i);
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
});
