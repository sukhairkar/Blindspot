import openingsRaw from "./data/openings.json";
import type { OpeningMatchResult, ParsedMove } from "../types/backend";

type OpeningTuple = [eco: string, name: string];

const openingsMap = openingsRaw as unknown as Record<string, OpeningTuple>;

/**
 * Maximum ply depth scanned for opening book matches.
 * Scanning up to ply 30 allows multi-move main lines to retain book status
 * even when intermediate plies do not have their own dedicated ECO row.
 */
export const MAX_OPENING_BOOK_PLY = 30;

/**
 * Extracts the 4-field EPD key (piece placement, active color, castling, en passant)
 * used as keys in `src/openings/data/openings.json`.
 */
export function fenToEpd4(fen: string): string {
  const parts = fen.trim().split(/\s+/);
  return parts.slice(0, 4).join(" ");
}

function lookupBookEntry(fen: string): OpeningTuple | undefined {
  const epd4 = fenToEpd4(fen);
  const direct = openingsMap[epd4];
  if (direct) return direct;

  // Fallback without en-passant target square in case a book entry omitted it
  const parts = epd4.split(" ");
  if (parts.length === 4 && parts[3] !== "-") {
    const noEp = `${parts[0]} ${parts[1]} ${parts[2]} -`;
    return openingsMap[noEp];
  }
  return undefined;
}

/**
 * Matches parsed moves against the local Lichess ECO opening book.
 *
 * Intermediate-ply gap handling:
 * In Lichess `chess-openings`, some deep main lines skip intermediate plies
 * (for example, Ruy Lopez Morphy Defense has entries at 3...a6 and 5. O-O,
 * but not after 4. Ba4 or 4...Nf6). To avoid prematurely terminating book
 * classification on those intermediate plies, we record `lastBookPly` as the
 * deepest book match within `ply <= MAX_OPENING_BOOK_PLY` (30) and treat
 * plies `1..lastBookPly` as book moves, carrying forward the latest matched
 * ECO/name across any intermediate gap.
 */
export function matchOpeningBook(moves: ParsedMove[]): OpeningMatchResult {
  if (moves.length === 0) {
    return {
      eco: null,
      name: null,
      lastBookPly: 0,
      leftBookBy: null,
      bookPlyNames: {},
    };
  }

  const scanLimit = Math.min(moves.length, MAX_OPENING_BOOK_PLY);
  const rawMatches = new Map<number, { eco: string; name: string }>();
  let lastBookPly = 0;

  for (let i = 0; i < scanLimit; i++) {
    const move = moves[i];
    const entry = lookupBookEntry(move.fenAfter);
    if (entry) {
      lastBookPly = move.ply;
      rawMatches.set(move.ply, { eco: entry[0], name: entry[1] });
    }
  }

  if (lastBookPly === 0) {
    return {
      eco: null,
      name: null,
      lastBookPly: 0,
      leftBookBy: null,
      bookPlyNames: {},
    };
  }

  // Populate bookPlyNames for every ply 1..lastBookPly so intermediate-ply gaps
  // inherit the active opening name cleanly.
  const bookPlyNames: Record<number, { eco: string; name: string }> = {};
  const firstHit = Array.from(rawMatches.values())[0];
  let active = firstHit;

  for (let i = 0; i < moves.length; i++) {
    const ply = moves[i].ply;
    if (ply > lastBookPly) break;
    const hit = rawMatches.get(ply);
    if (hit) {
      active = hit;
    }
    bookPlyNames[ply] = { eco: active.eco, name: active.name };
  }

  const deepest = rawMatches.get(lastBookPly)!;
  const nextMoveIndex = moves.findIndex((m) => m.ply === lastBookPly) + 1;
  const leftBookBy =
    nextMoveIndex > 0 && nextMoveIndex < moves.length
      ? moves[nextMoveIndex].color
      : null;

  return {
    eco: deepest.eco,
    name: deepest.name,
    lastBookPly,
    leftBookBy,
    bookPlyNames,
  };
}
