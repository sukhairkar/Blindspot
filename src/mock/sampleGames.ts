import type { MockRemoteGame } from "../types";

export const SAMPLE_PGN = `[Event "Blindspot Featured Match"]
[Site "Online"]
[Date "2026.12.04"]
[White "AlexMercer"]
[Black "ViktorK_99"]
[WhiteElo "1642"]
[BlackElo "1628"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d3 d6 6. O-O a6 7. Re1 Ba7 8. h3 O-O 9. Nbd2 Be6 10. Bb3 Re8 11. Nf1 h6 12. Ng3 Qd7 13. Nh4 Kh7 14. Qf3 Ng8 15. Nhf5 g6 16. Bxh6 Nxh6 17. Nxh6 Kxh6 18. Nf5+ Kh7 19. Qg4 Qd8 20. Qh4 Qxh4 21. Nxh4 Kg7 22. Bxe6 Rxe6 23. d4 exd4 24. cxd4 Bb6 25. Rad1 Rae8 26. d5 Rf6 27. dxc6 bxc6 28. e5 Rfe6 29. exd6 Rxe1+ 30. Rxe1 Rxe1+ 31. Kh2 Bxf2 32. d7 Bg1+ 33. Kg3 Re3+ 34. Nf3 Rxf3+ 35. gxf3 1-0`;

export const MOCK_CHESSCOM_GAMES: Record<string, MockRemoteGame[]> = {
  alexmercer: [
    {
      id: "cc-1",
      platform: "chesscom",
      white: { name: "AlexMercer", rating: 1642 },
      black: { name: "ViktorK_99", rating: 1628 },
      result: "1-0",
      timeControl: "10+0 Rapid",
      date: "Today, 18:20",
      opening: "Italian Game: Giuoco Piano",
      movesCount: 35,
      pgn: SAMPLE_PGN,
    },
    {
      id: "cc-2",
      platform: "chesscom",
      white: { name: "Nadia_Tactics", rating: 1665 },
      black: { name: "AlexMercer", rating: 1635 },
      result: "0-1",
      timeControl: "5+3 Blitz",
      date: "Yesterday",
      opening: "Sicilian Defense: Najdorf",
      movesCount: 41,
      pgn: SAMPLE_PGN,
    },
    {
      id: "cc-3",
      platform: "chesscom",
      white: { name: "AlexMercer", rating: 1630 },
      black: { name: "RookLift_42", rating: 1618 },
      result: "1/2-1/2",
      timeControl: "10+0 Rapid",
      date: "2 days ago",
      opening: "Queen's Gambit Declined",
      movesCount: 48,
      pgn: SAMPLE_PGN,
    },
  ],
};

export const MOCK_LICHESS_GAMES: Record<string, MockRemoteGame[]> = {
  blindspot_gm: [
    {
      id: "li-1",
      platform: "lichess",
      white: { name: "Blindspot_GM", rating: 1920 },
      black: { name: "EndgameStudy", rating: 1895 },
      result: "1-0",
      timeControl: "10+5 Rapid",
      date: "Today, 14:10",
      opening: "Italian Game: Giuoco Piano",
      movesCount: 35,
      pgn: SAMPLE_PGN,
    },
    {
      id: "li-2",
      platform: "lichess",
      white: { name: "ForkHunter", rating: 1904 },
      black: { name: "Blindspot_GM", rating: 1912 },
      result: "0-1",
      timeControl: "3+2 Blitz",
      date: "Yesterday",
      opening: "Ruy Lopez: Morphy Defense",
      movesCount: 38,
      pgn: SAMPLE_PGN,
    },
    {
      id: "li-3",
      platform: "lichess",
      white: { name: "Blindspot_GM", rating: 1908 },
      black: { name: "CaroKannFan", rating: 1933 },
      result: "1-0",
      timeControl: "15+10 Classical",
      date: "3 days ago",
      opening: "Caro-Kann: Advance Variation",
      movesCount: 44,
      pgn: SAMPLE_PGN,
    },
  ],
};

export function findMockGamesByUsername(
  platform: "chesscom" | "lichess",
  username: string
): MockRemoteGame[] {
  const normalized = username.trim().toLowerCase();
  if (!normalized) return [];

  if (normalized === "notfound" || normalized === "unknown" || normalized === "404") {
    return [];
  }

  const catalog = platform === "chesscom" ? MOCK_CHESSCOM_GAMES : MOCK_LICHESS_GAMES;
  if (catalog[normalized]) {
    return catalog[normalized];
  }

  // For any realistic username query in demo mode, personalize the mock recent games list
  const fallbackList = Object.values(catalog)[0];
  return fallbackList.map((g, idx) => ({
    ...g,
    id: `${platform}-${normalized}-${idx}`,
    white: idx % 2 === 0 ? { ...g.white, name: username.trim() } : g.white,
    black: idx % 2 === 1 ? { ...g.black, name: username.trim() } : g.black,
  }));
}
