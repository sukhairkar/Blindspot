import { describe, expect, it } from "vitest";
import { parsePgnGame } from "../import/pgnParser";
import { matchOpeningBook } from "../openings/openingBook";

describe("openingBook", () => {
  it("recognizes Sicilian Najdorf across intermediate-ply gaps and detects who left book", async () => {
    const pgn = `1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 6. Be3 e5 7. Nb3 *`;
    const parsed = await parsePgnGame(pgn);
    const match = matchOpeningBook(parsed.moves);

    expect(match.eco).toBe("B90");
    expect(match.name).toContain("Sicilian Defense: Najdorf Variation");
    expect(match.lastBookPly).toBeGreaterThanOrEqual(10);
    // Moves 1..lastBookPly all get bookPlyNames entries (including intermediate plies 4. Nxd4 & 5. Nc3)
    for (let ply = 1; ply <= match.lastBookPly; ply++) {
      expect(match.bookPlyNames[ply]).toBeDefined();
      expect(match.bookPlyNames[ply].eco.length).toBeGreaterThan(0);
    }
    expect(match.bookPlyNames[7]).toBeDefined(); // 4. Nxd4 intermediate gap filled
    expect(match.bookPlyNames[9]).toBeDefined(); // 5. Nc3 intermediate gap filled
    expect(match.bookPlyNames[10]).toEqual({
      eco: "B90",
      name: "Sicilian Defense: Najdorf Variation",
    });

    const nextColor = parsed.moves[match.lastBookPly]?.color ?? null;
    expect(match.leftBookBy).toBe(nextColor);
  });

  it("recognizes Ruy Lopez Morphy Defense across 4. Ba4 and 4...Nf6 gaps", async () => {
    // 5. O-O is ply 9; 5...b5 is ply 10 (C78); let's deviate immediately with 6. a4?! or 5...Qh4?!
    const pgn = `1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O h6 6. h3 *`;
    const parsed = await parsePgnGame(pgn);
    const match = matchOpeningBook(parsed.moves);

    expect(match.eco).toBe("C78");
    expect(match.name).toBe("Ruy Lopez: Morphy Defense");
    expect(match.lastBookPly).toBe(9); // 5. O-O
    expect(match.leftBookBy).toBe("b"); // Black played 5...h6 at ply 10
    expect(match.bookPlyNames[7]).toEqual({
      eco: "C70",
      name: "Ruy Lopez: Morphy Defense",
    });
    expect(match.bookPlyNames[8]).toEqual({
      eco: "C70",
      name: "Ruy Lopez: Morphy Defense",
    });
    expect(match.bookPlyNames[9]).toEqual({
      eco: "C78",
      name: "Ruy Lopez: Morphy Defense",
    });
  });

  it("recognizes Queen's Gambit Declined and detects White leaving book", async () => {
    const pgn = `1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. h4 *`;
    const parsed = await parsePgnGame(pgn);
    const match = matchOpeningBook(parsed.moves);

    expect(match.eco).toBe("D35");
    expect(match.name).toBe("Queen's Gambit Declined: Normal Defense");
    expect(match.lastBookPly).toBe(6); // 3...Nf6
    expect(match.leftBookBy).toBe("w"); // White played 4. h4 at ply 7
  });

  it("returns null leftBookBy when the entire game stays in book", async () => {
    const pgn = `1. d4 d5 2. c4 e6 *`;
    const parsed = await parsePgnGame(pgn);
    const match = matchOpeningBook(parsed.moves);

    expect(match.eco).toBe("D30");
    expect(match.name).toBe("Queen's Gambit Declined");
    expect(match.lastBookPly).toBe(4);
    expect(match.leftBookBy).toBeNull();
  });

  it("returns empty match for empty move list or non-book custom position", async () => {
    expect(matchOpeningBook([])).toEqual({
      eco: null,
      name: null,
      lastBookPly: 0,
      leftBookBy: null,
      bookPlyNames: {},
    });

    const customPgn = `[FEN "8/8/8/8/8/4K3/4P3/4k3 w - - 0 1"]
[SetUp "1"]

1. Kd3 Kf1 2. e4 *`;
    const parsed = await parsePgnGame(customPgn);
    const match = matchOpeningBook(parsed.moves);

    expect(match).toEqual({
      eco: null,
      name: null,
      lastBookPly: 0,
      leftBookBy: null,
      bookPlyNames: {},
    });
  });
});
