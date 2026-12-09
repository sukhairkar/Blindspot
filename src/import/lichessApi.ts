import type { RemoteGameSummary } from "../types/backend";

interface LichessPlayer {
  user?: {
    name?: string;
    id?: string;
  };
  rating?: number;
  aiLevel?: number;
}

interface LichessGameRecord {
  id?: string;
  rated?: boolean;
  variant?: string;
  speed?: string;
  createdAt?: number;
  status?: string;
  winner?: "white" | "black";
  moves?: string;
  pgn?: string;
  clock?: {
    initial?: number;
    increment?: number;
  };
  opening?: {
    eco?: string;
    name?: string;
    ply?: number;
  };
  players?: {
    white?: LichessPlayer;
    black?: LichessPlayer;
  };
}

function capitalize(word: string): string {
  if (!word) return "";
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

function formatLichessTimeControl(game: LichessGameRecord): string {
  const speed = game.speed ? capitalize(game.speed) : "";
  if (
    game.clock &&
    typeof game.clock.initial === "number" &&
    typeof game.clock.increment === "number"
  ) {
    const mins =
      game.clock.initial >= 60
        ? `${Math.round(game.clock.initial / 60)}`
        : `${game.clock.initial}s`;
    return `${mins}+${game.clock.increment}${speed ? ` ${speed}` : ""}`;
  }
  return speed || "Correspondence";
}

function deriveLichessResult(game: LichessGameRecord): string {
  if (game.winner === "white") return "1-0";
  if (game.winner === "black") return "0-1";

  const drawStatuses = new Set([
    "draw",
    "stalemate",
    "insufficientMaterial",
    "fiftyMoves",
    "repetition",
  ]);
  if (game.status && drawStatuses.has(game.status)) {
    return "1/2-1/2";
  }

  if (game.pgn) {
    const match = game.pgn.match(/\[Result\s+"([^"]*)"\]/i);
    if (match?.[1]) return match[1];
  }

  return "*";
}

function formatPlayerName(player?: LichessPlayer, fallback = "Anonymous"): string {
  if (player?.user?.name) return player.user.name;
  if (player?.aiLevel !== undefined) return `Stockfish Lvl ${player.aiLevel}`;
  return fallback;
}

function countLichessMoves(game: LichessGameRecord): number {
  if (typeof game.moves === "string" && game.moves.trim().length > 0) {
    return Math.ceil(game.moves.trim().split(/\s+/).length / 2);
  }
  if (typeof game.pgn === "string" && game.pgn.trim().length > 0) {
    const body = game.pgn
      .replace(/\[[^\]]*\]/g, " ")
      .replace(/\{[^}]*\}/g, " ")
      .replace(/\([^)]*\)/g, " ");
    const tokens = body
      .split(/\s+/)
      .filter(
        (t) =>
          t.length > 0 &&
          !/^\d+\.+$/.test(t) &&
          t !== "1-0" &&
          t !== "0-1" &&
          t !== "1/2-1/2" &&
          t !== "*"
      );
    return Math.ceil(tokens.length / 2);
  }
  return 0;
}

/**
 * Fetches up to `limit` most recent standard chess games for a Lichess username
 * using the Lichess NDJSON games export endpoint.
 */
export async function fetchLichessGames(
  username: string,
  limit = 20
): Promise<RemoteGameSummary[]> {
  const trimmed = username.trim();
  if (!trimmed) {
    throw new Error("Lichess username is required.");
  }

  const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)));
  const url = `https://lichess.org/api/games/user/${encodeURIComponent(
    trimmed
  )}?max=${safeLimit}&pgnInJson=true&opening=true`;

  let res: Response;
  try {
    res = await fetch(url, {
      headers: {
        Accept: "application/x-ndjson",
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to reach Lichess API: ${msg}`);
  }

  if (res.status === 404) {
    throw new Error(`Lichess user "${trimmed}" was not found.`);
  }
  if (res.status === 429) {
    throw new Error(
      "Lichess API rate limit exceeded. Please wait a moment and try again."
    );
  }
  if (!res.ok) {
    throw new Error(
      `Lichess API error (${res.status} ${res.statusText}).`
    );
  }

  const bodyText = await res.text();
  if (!bodyText.trim()) {
    return [];
  }

  const lines = bodyText.split(/\r?\n/);
  const results: RemoteGameSummary[] = [];

  for (const line of lines) {
    const trimmedLine = line.trim();
    if (!trimmedLine) continue;

    let record: LichessGameRecord;
    try {
      record = JSON.parse(trimmedLine) as LichessGameRecord;
    } catch {
      continue;
    }

    if (record.variant && record.variant !== "standard") {
      continue;
    }
    if (typeof record.pgn !== "string" || record.pgn.trim().length === 0) {
      continue;
    }

    const id = record.id?.trim() || `lichess-${trimmed}-${results.length}`;
    const whitePlayer = record.players?.white;
    const blackPlayer = record.players?.black;
    const dateStr =
      typeof record.createdAt === "number" && Number.isFinite(record.createdAt)
        ? new Date(record.createdAt).toISOString().slice(0, 10)
        : "";

    results.push({
      id,
      platform: "lichess",
      url: record.id ? `https://lichess.org/${record.id}` : undefined,
      white: {
        name: formatPlayerName(whitePlayer, "White"),
        rating:
          typeof whitePlayer?.rating === "number"
            ? whitePlayer.rating
            : undefined,
      },
      black: {
        name: formatPlayerName(blackPlayer, "Black"),
        rating:
          typeof blackPlayer?.rating === "number"
            ? blackPlayer.rating
            : undefined,
      },
      result: deriveLichessResult(record),
      timeControl: formatLichessTimeControl(record),
      date: dateStr,
      opening: record.opening?.name?.trim() || undefined,
      movesCount: countLichessMoves(record),
      pgn: record.pgn.trim(),
    });
  }

  return results;
}
