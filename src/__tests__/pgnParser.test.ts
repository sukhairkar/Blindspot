import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { computePgnHash, parsePgnGame } from "../import/pgnParser";
import {
  clearChessComAvatarCache,
  fetchChessComGames,
} from "../import/chessComApi";
import { fetchLichessGames } from "../import/lichessApi";
import {
  buildCacheKey,
  clearAnalysisCache,
  deleteCachedAnalysis,
  getCachedAnalysis,
  saveCachedAnalysis,
} from "../storage/analysisCache";
import type { CachedGameAnalysis } from "../types/backend";

const FULL_PGN = `[Event "World Championship"]
[Site "London"]
[Date "2026.11.01"]
[White "Alice"]
[Black "Bob"]
[WhiteElo "2150"]
[BlackElo "2110"]
[Result "1-0"]
[TimeControl "600+5"]
[ECO "C50"]
[Opening "Italian Game"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. O-O Nf6 5. d4 exd4 6. e5 d5 7. exf6 dxc4 1-0`;

describe("pgnParser", () => {
  it("parses headers and verbose moves accurately", async () => {
    const parsed = await parsePgnGame(FULL_PGN);

    expect(parsed.headers).toEqual({
      white: "Alice",
      black: "Bob",
      whiteElo: 2150,
      blackElo: 2110,
      result: "1-0",
      event: "World Championship",
      site: "London",
      date: "2026.11.01",
      timeControl: "600+5",
      eco: "C50",
      opening: "Italian Game",
    });

    expect(parsed.startFen).toBe(
      "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
    );
    expect(parsed.moves).toHaveLength(14);

    const firstMove = parsed.moves[0];
    expect(firstMove.ply).toBe(1);
    expect(firstMove.moveNumber).toBe(1);
    expect(firstMove.san).toBe("e4");
    expect(firstMove.uci).toBe("e2e4");
    expect(firstMove.color).toBe("w");
    expect(firstMove.from).toBe("e2");
    expect(firstMove.to).toBe("e4");
    expect(firstMove.piece).toBe("p");
    expect(firstMove.captured).toBeUndefined();
    expect(firstMove.fenBefore).toBe(parsed.startFen);

    // 4. O-O castling UCI
    const castleMove = parsed.moves[6];
    expect(castleMove.ply).toBe(7);
    expect(castleMove.moveNumber).toBe(4);
    expect(castleMove.san).toBe("O-O");
    expect(castleMove.uci).toBe("e1g1");
    expect(castleMove.color).toBe("w");
    expect(castleMove.piece).toBe("k");

    // 5... exd4 capture
    const captureMove = parsed.moves[9];
    expect(captureMove.san).toBe("exd4");
    expect(captureMove.uci).toBe("e5d4");
    expect(captureMove.captured).toBe("p");
  });

  it("parses pawn promotions and queenside castling", async () => {
    const promoPgn = `[FEN "4kr2/4Pppp/8/8/8/8/PPPP1PPP/R3K2R w KQ - 0 12"]
[SetUp "1"]

12. exf8=Q+ Kxf8 13. O-O-O 1-0`;

    const parsed = await parsePgnGame(promoPgn);
    expect(parsed.startFen).toBe(
      "4kr2/4Pppp/8/8/8/8/PPPP1PPP/R3K2R w KQ - 0 12"
    );
    expect(parsed.moves).toHaveLength(3);

    const promo = parsed.moves[0];
    expect(promo.ply).toBe(1);
    expect(promo.moveNumber).toBe(12);
    expect(promo.san).toBe("exf8=Q+");
    expect(promo.uci).toBe("e7f8q");
    expect(promo.captured).toBe("r");
    expect(promo.promotion).toBe("q");

    const queensideCastle = parsed.moves[2];
    expect(queensideCastle.moveNumber).toBe(13);
    expect(queensideCastle.san).toBe("O-O-O");
    expect(queensideCastle.uci).toBe("e1c1");
  });

  it("throws descriptive errors on empty, invalid, or zero-move PGN", async () => {
    await expect(parsePgnGame("")).rejects.toThrow(/empty/i);
    await expect(parsePgnGame("   \n\t  ")).rejects.toThrow(/empty/i);
    await expect(parsePgnGame('[White "A"]\n[Black "B"]\n\n*')).rejects.toThrow(
      /no moves/i
    );
    await expect(parsePgnGame("1. e4 e5 2. Qh5 INVALID_MOVE")).rejects.toThrow(
      /invalid pgn/i
    );
  });

  it("computes deterministic SHA-256 hashes independent of headers or comments", async () => {
    const pgnA = `[White "Player1"]\n[Black "Player2"]\n\n1. e4 e5 2. Nf3 Nc6 1/2-1/2`;
    const pgnB = `[Event "Blitz"]\n\n1. e4 {best} e5 2. Nf3 Nc6 *`;
    const pgnC = `1. e4 c5 2. Nf3 d6 *`;

    const parsedA = await parsePgnGame(pgnA);
    const parsedB = await parsePgnGame(pgnB);
    const parsedC = await parsePgnGame(pgnC);

    expect(parsedA.pgnHash).toMatch(/^[a-f0-9]{64}$/);
    expect(parsedA.pgnHash).toBe(parsedB.pgnHash);
    expect(parsedA.pgnHash).not.toBe(parsedC.pgnHash);

    const directHash = await computePgnHash(parsedA.startFen, [
      "e2e4",
      "e7e5",
      "g1f3",
      "b8c6",
    ]);
    expect(directHash).toBe(parsedA.pgnHash);
  });
});

describe("analysisCache (IndexedDB)", () => {
  beforeEach(async () => {
    await clearAnalysisCache();
  });

  it("performs round-trip save, get, delete, and clear operations", async () => {
    const cacheKey = buildCacheKey("abc123", 16, 3);
    expect(cacheKey).toBe("abc123:d16:pv3");

    expect(await getCachedAnalysis(cacheKey)).toBeNull();

    const entry: CachedGameAnalysis = {
      cacheKey,
      pgnHash: "abc123",
      depth: 16,
      multiPv: 3,
      createdAt: 1_700_000_000_000,
      positions: {
        "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1": {
          fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
          depth: 16,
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
        },
      },
    };

    await saveCachedAnalysis(entry);
    const loaded = await getCachedAnalysis(cacheKey);
    expect(loaded).toMatchObject(entry);
    expect(typeof loaded?.lastAccessedAt).toBe("number");

    await deleteCachedAnalysis(cacheKey);
    expect(await getCachedAnalysis(cacheKey)).toBeNull();

    await saveCachedAnalysis(entry);
    await clearAnalysisCache();
    expect(await getCachedAnalysis(cacheKey)).toBeNull();
  });

  it("falls back gracefully when indexedDB is unavailable", async () => {
    const originalIdb = globalThis.indexedDB;
    Object.defineProperty(globalThis, "indexedDB", {
      value: undefined,
      configurable: true,
    });

    try {
      const key = buildCacheKey("missing", 12, 1);
      expect(await getCachedAnalysis(key)).toBeNull();
      await expect(
        saveCachedAnalysis({
          cacheKey: key,
          pgnHash: "missing",
          depth: 12,
          multiPv: 1,
          createdAt: Date.now(),
          positions: {},
        })
      ).resolves.toBeUndefined();
      await expect(deleteCachedAnalysis(key)).resolves.toBeUndefined();
      await expect(clearAnalysisCache()).resolves.toBeUndefined();
    } finally {
      Object.defineProperty(globalThis, "indexedDB", {
        value: originalIdb,
        configurable: true,
      });
    }
  });
});

describe("remote importers (Chess.com & Lichess)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    clearChessComAvatarCache();
  });

  it("fetches and normalizes Chess.com games across archives with cached avatar", async () => {
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.endsWith("/games/archives")) {
        return new Response(
          JSON.stringify({
            archives: [
              "https://api.chess.com/pub/player/alex/games/2026/11",
              "https://api.chess.com/pub/player/alex/games/2026/12",
            ],
          }),
          { status: 200 }
        );
      }
      if (url.endsWith("/pub/player/alex")) {
        return new Response(
          JSON.stringify({ avatar: "https://images.chess.com/alex.png" }),
          { status: 200 }
        );
      }
      if (url.endsWith("/2026/12")) {
        return new Response(
          JSON.stringify({
            games: [
              {
                uuid: "cc-game-1",
                url: "https://www.chess.com/game/live/1",
                rules: "chess",
                time_control: "600",
                time_class: "rapid",
                end_time: 1796342400,
                eco: "https://www.chess.com/openings/Ruy-Lopez",
                white: { username: "Alex", rating: 1650, result: "win" },
                black: { username: "Opponent1", rating: 1620, result: "resigned" },
                pgn: '[Event "Live Chess"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 1-0',
              },
            ],
          }),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({
          games: [
            {
              uuid: "cc-game-0",
              url: "https://www.chess.com/game/live/0",
              rules: "chess",
              time_control: "180+2",
              time_class: "blitz",
              end_time: 1796256000,
              white: { username: "Opponent0", rating: 1600, result: "agreed" },
              black: { username: "Alex", rating: 1640, result: "agreed" },
              pgn: '[Result "1/2-1/2"]\n\n1. d4 d5 1/2-1/2',
            },
          ],
        }),
        { status: 200 }
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const games = await fetchChessComGames("Alex", 2);
    expect(games).toHaveLength(2);
    expect(games[0]).toMatchObject({
      id: "cc-game-1",
      platform: "chesscom",
      result: "1-0",
      timeControl: "10+0 Rapid",
      opening: "Ruy Lopez",
      movesCount: 3,
      white: {
        name: "Alex",
        rating: 1650,
        avatarUrl: "https://images.chess.com/alex.png",
      },
    });
    expect(games[1].result).toBe("1/2-1/2");
    expect(games[1].timeControl).toBe("3+2 Blitz");
    expect(games[1].black.avatarUrl).toBe("https://images.chess.com/alex.png");
  });

  it("throws clear error for 404 on Chess.com and Lichess", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("Not Found", { status: 404 }))
    );

    await expect(fetchChessComGames("nobody_xyz")).rejects.toThrow(
      /not found/i
    );
    await expect(fetchLichessGames("nobody_xyz")).rejects.toThrow(/not found/i);
  });

  it("parses Lichess NDJSON game stream cleanly", async () => {
    const ndjson = [
      JSON.stringify({
        id: "li123",
        variant: "standard",
        speed: "rapid",
        createdAt: 1796342400000,
        status: "mate",
        winner: "black",
        clock: { initial: 600, increment: 5 },
        opening: { eco: "B90", name: "Sicilian Defense: Najdorf Variation" },
        moves: "e4 c5 Nf3 d6",
        players: {
          white: { user: { name: "WhiteUser" }, rating: 1900 },
          black: { user: { name: "Blindspot_GM" }, rating: 1920 },
        },
        pgn: '[Event "Rated Rapid game"]\n\n1. e4 c5 2. Nf3 d6 0-1',
      }),
      "",
    ].join("\n");

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(ndjson, { status: 200 }))
    );

    const games = await fetchLichessGames("Blindspot_GM", 10);
    expect(games).toHaveLength(1);
    expect(games[0]).toEqual({
      id: "li123",
      platform: "lichess",
      url: "https://lichess.org/li123",
      white: { name: "WhiteUser", rating: 1900 },
      black: { name: "Blindspot_GM", rating: 1920 },
      result: "0-1",
      timeControl: "10+5 Rapid",
      date: "2026-12-04",
      opening: "Sicilian Defense: Najdorf Variation",
      movesCount: 2,
      pgn: '[Event "Rated Rapid game"]\n\n1. e4 c5 2. Nf3 d6 0-1',
    });
  });
});
