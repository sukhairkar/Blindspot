import { Chess } from "chess.js";
import type { GameHeaders, ParsedGame, ParsedMove } from "../types/backend";

const DEFAULT_START_FEN =
  "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

function optionalHeader(
  headers: Record<string, string>,
  key: string
): string | undefined {
  const val = headers[key]?.trim();
  if (!val || val === "?") return undefined;
  return val;
}

function parseOptionalElo(
  headers: Record<string, string>,
  key: string
): number | undefined {
  const raw = headers[key]?.trim();
  if (!raw || raw === "?") return undefined;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

function extractHeaders(rawHeaders: Record<string, string>): GameHeaders {
  return {
    white: optionalHeader(rawHeaders, "White") ?? "White",
    black: optionalHeader(rawHeaders, "Black") ?? "Black",
    whiteElo: parseOptionalElo(rawHeaders, "WhiteElo"),
    blackElo: parseOptionalElo(rawHeaders, "BlackElo"),
    result: optionalHeader(rawHeaders, "Result") ?? "*",
    event: optionalHeader(rawHeaders, "Event"),
    site: optionalHeader(rawHeaders, "Site"),
    date: optionalHeader(rawHeaders, "Date"),
    timeControl: optionalHeader(rawHeaders, "TimeControl"),
    eco: optionalHeader(rawHeaders, "ECO"),
    opening: optionalHeader(rawHeaders, "Opening"),
  };
}

/**
 * Computes a deterministic SHA-256 hex digest from the starting FEN and UCI move list.
 * Works in both modern browsers and Node 20+ via Web Crypto (`crypto.subtle`).
 */
export async function computePgnHash(
  startFen: string,
  uciMoves: string[]
): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error(
      "Web Crypto API (crypto.subtle) is unavailable in this environment."
    );
  }

  const normalized = `${startFen.trim()}|${uciMoves.join(" ")}`;
  const bytes = new TextEncoder().encode(normalized);
  const digest = await subtle.digest("SHA-256", bytes);
  const hashBytes = new Uint8Array(digest);

  let hex = "";
  for (let i = 0; i < hashBytes.length; i++) {
    hex += hashBytes[i].toString(16).padStart(2, "0");
  }
  return hex;
}

/**
 * Parses a PGN string into normalized headers, start FEN, deterministic hash,
 * and 1-indexed verbose move records.
 */
export async function parsePgnGame(pgnText: string): Promise<ParsedGame> {
  if (typeof pgnText !== "string" || pgnText.trim().length === 0) {
    throw new Error("PGN text is empty.");
  }

  const trimmed = pgnText.trim();
  const chess = new Chess();

  try {
    chess.loadPgn(trimmed);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Invalid PGN: ${message}`);
  }

  const verboseMoves = chess.history({ verbose: true });
  if (verboseMoves.length === 0) {
    throw new Error("PGN contains no moves.");
  }

  const rawHeaders = chess.getHeaders();
  const headers = extractHeaders(rawHeaders);
  const startFen =
    verboseMoves[0].before || rawHeaders["FEN"]?.trim() || DEFAULT_START_FEN;

  const moves: ParsedMove[] = verboseMoves.map((move, index) => {
    const uci = `${move.from}${move.to}${move.promotion ?? ""}`;
    const fenParts = move.before.split(" ");
    const fullMove = Number.parseInt(fenParts[5] ?? "", 10);
    const moveNumber =
      Number.isFinite(fullMove) && fullMove > 0
        ? fullMove
        : Math.floor(index / 2) + 1;

    const parsed: ParsedMove = {
      ply: index + 1,
      moveNumber,
      san: move.san,
      uci,
      color: move.color,
      from: move.from,
      to: move.to,
      piece: move.piece,
      fenBefore: move.before,
      fenAfter: move.after,
    };

    if (move.captured !== undefined) {
      parsed.captured = move.captured;
    }
    if (move.promotion !== undefined) {
      parsed.promotion = move.promotion;
    }

    return parsed;
  });

  const pgnHash = await computePgnHash(
    startFen,
    moves.map((m) => m.uci)
  );

  return {
    pgn: trimmed,
    pgnHash,
    startFen,
    headers,
    moves,
  };
}
