import { Chess } from "chess.js";
import type {
  PerspectiveEval,
  RawEngineLine,
  RawUciScore,
} from "../types/backend";

const UCI_MOVE_REGEX = /^[a-h][1-8][a-h][1-8][nbrq]?$/i;

function normalizeZero(value: number): number {
  return value === 0 ? 0 : value;
}

function parseStrictInt(token: string | undefined): number | undefined {
  if (token === undefined || !/^[+-]?\d+$/.test(token)) {
    return undefined;
  }
  const parsed = Number.parseInt(token, 10);
  return Number.isNaN(parsed) ? undefined : normalizeZero(parsed);
}

/**
 * Parses a single UCI `info` line into a structured RawEngineLine.
 * Returns null for non-PV info lines, `info string` messages, or
 * aspiration-window bound lines (`upperbound` / `lowerbound`).
 */
export function parseUciInfoLine(line: string): RawEngineLine | null {
  const trimmed = line.trim();
  if (!trimmed) return null;

  const tokens = trimmed.split(/\s+/);
  if (tokens[0] !== "info") return null;
  if (tokens[1] === "string") return null;

  let depth: number | undefined;
  let seldepth: number | undefined;
  let multipv: number | undefined;
  let nodes: number | undefined;
  let nps: number | undefined;
  let score: RawUciScore | undefined;
  let wdl: [number, number, number] | undefined;
  let pvUci: string[] = [];

  for (let i = 1; i < tokens.length; i++) {
    const token = tokens[i];

    if (token === "upperbound" || token === "lowerbound") {
      return null;
    }

    if (token === "pv") {
      pvUci = tokens.slice(i + 1).filter((m) => m.length > 0);
      break;
    }

    if (token === "depth") {
      depth = parseStrictInt(tokens[++i]);
    } else if (token === "seldepth") {
      seldepth = parseStrictInt(tokens[++i]);
    } else if (token === "multipv") {
      multipv = parseStrictInt(tokens[++i]);
    } else if (token === "nodes") {
      nodes = parseStrictInt(tokens[++i]);
    } else if (token === "nps") {
      nps = parseStrictInt(tokens[++i]);
    } else if (token === "wdl") {
      const w = parseStrictInt(tokens[++i]);
      const d = parseStrictInt(tokens[++i]);
      const l = parseStrictInt(tokens[++i]);
      if (w !== undefined && d !== undefined && l !== undefined) {
        wdl = [w, d, l];
      }
    } else if (token === "score") {
      const scoreType = tokens[++i];
      const scoreVal = parseStrictInt(tokens[++i]);
      if (
        (scoreType === "cp" || scoreType === "mate") &&
        scoreVal !== undefined
      ) {
        score = { type: scoreType, value: scoreVal };
      }
    }
  }

  if (depth === undefined || score === undefined || pvUci.length === 0) {
    return null;
  }

  const resolvedMultiPv = multipv ?? 1;
  if (resolvedMultiPv < 1) {
    return null;
  }

  const result: RawEngineLine = {
    multipv: resolvedMultiPv,
    depth,
    score,
    pvUci,
  };

  if (seldepth !== undefined) result.seldepth = seldepth;
  if (nodes !== undefined) result.nodes = nodes;
  if (nps !== undefined) result.nps = nps;
  if (wdl !== undefined) result.wdl = wdl;

  return result;
}

/**
 * Parses a UCI `bestmove` line, e.g. `bestmove e2e4 ponder e7e5`.
 */
export function parseBestMoveLine(
  line: string
): { bestMoveUci: string; ponderUci?: string } | null {
  const trimmed = line.trim();
  if (!trimmed) return null;

  const tokens = trimmed.split(/\s+/);
  if (tokens[0] !== "bestmove" || !tokens[1]) {
    return null;
  }

  const bestMoveUci = tokens[1];
  if (tokens[2] === "ponder" && tokens[3] && tokens[3] !== "(none)") {
    return { bestMoveUci, ponderUci: tokens[3] };
  }

  return { bestMoveUci };
}

/**
 * Normalizes a Stockfish side-to-move score (and optional WDL triple) to White's perspective
 * (+ = White advantage, - = Black advantage; WDL = [whiteWin, draw, blackWin]).
 */
export function normalizeUciScoreToWhite(
  score: RawUciScore,
  sideToMove: "w" | "b",
  rawWdl?: [number, number, number]
): PerspectiveEval {
  const signed = sideToMove === "b" ? -score.value : score.value;
  const normalized = normalizeZero(signed);

  const normalizedWdl: [number, number, number] | undefined = rawWdl
    ? sideToMove === "b"
      ? [rawWdl[2], rawWdl[1], rawWdl[0]]
      : [rawWdl[0], rawWdl[1], rawWdl[2]]
    : undefined;

  if (score.type === "cp") {
    return normalizedWdl
      ? { cp: normalized, mate: null, wdl: normalizedWdl }
      : { cp: normalized, mate: null };
  }

  return normalizedWdl
    ? { cp: null, mate: normalized, wdl: normalizedWdl }
    : { cp: null, mate: normalized };
}

/**
 * Converts a sequence of UCI moves (e.g. `["e2e4", "e7e5"]`) into SAN notation
 * starting from `fen`. Stops cleanly if the FEN or any move is invalid.
 */
export function uciPvToSan(fen: string, uciMoves: string[]): string[] {
  if (uciMoves.length === 0) return [];

  let chess: Chess;
  try {
    chess = new Chess(fen);
  } catch {
    return [];
  }

  const sans: string[] = [];
  for (const rawMove of uciMoves) {
    const uci = rawMove.trim();
    if (!UCI_MOVE_REGEX.test(uci)) {
      break;
    }

    const from = uci.slice(0, 2).toLowerCase();
    const to = uci.slice(2, 4).toLowerCase();
    const promotion = uci.length === 5 ? uci[4].toLowerCase() : undefined;

    try {
      const move = chess.move(
        promotion ? { from, to, promotion } : { from, to }
      );
      if (!move) break;
      sans.push(move.san);
    } catch {
      break;
    }
  }

  return sans;
}
