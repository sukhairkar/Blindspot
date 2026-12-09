import type { RemoteGameSummary } from "../types/backend";

interface ChessComArchivesResponse {
  archives?: string[];
}

interface ChessComPlayerInfo {
  username?: string;
  rating?: number;
  result?: string;
}

interface ChessComGame {
  url?: string;
  uuid?: string;
  pgn?: string;
  time_control?: string;
  time_class?: string;
  end_time?: number;
  rules?: string;
  white?: ChessComPlayerInfo;
  black?: ChessComPlayerInfo;
  eco?: string;
}

interface ChessComMonthlyResponse {
  games?: ChessComGame[];
}

interface ChessComProfileResponse {
  avatar?: string;
}

const profileAvatarCache = new Map<string, string | undefined>();

function capitalize(word: string): string {
  if (!word) return "";
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

function formatChessComTimeControl(
  timeControl?: string,
  timeClass?: string
): string {
  const label = timeClass ? ` ${capitalize(timeClass)}` : "";
  if (!timeControl) return label.trim() || "Unknown";

  // Correspondence format like "1/259200" (1 move per 3 days)
  if (timeControl.includes("/")) {
    const [, secStr] = timeControl.split("/");
    const days = Math.round(Number(secStr) / 86400);
    if (Number.isFinite(days) && days > 0) {
      return `${days}d${label || " Daily"}`;
    }
    return `${timeControl}${label}`;
  }

  const [baseStr, incStr] = timeControl.split("+");
  const baseSec = Number(baseStr);
  const incSec = incStr !== undefined ? Number(incStr) : 0;
  if (Number.isFinite(baseSec) && baseSec > 0) {
    const mins =
      baseSec >= 60 ? `${Math.round(baseSec / 60)}` : `${baseSec}s`;
    const inc = Number.isFinite(incSec) ? incSec : 0;
    return `${mins}+${inc}${label}`;
  }

  return `${timeControl}${label}`;
}

function extractPgnHeader(pgn: string, headerName: string): string | undefined {
  const regex = new RegExp(`\\[${headerName}\\s+"([^"]*)"\\]`, "i");
  const match = pgn.match(regex);
  const val = match?.[1]?.trim();
  return val && val !== "?" ? val : undefined;
}

function formatOpeningFromEcoUrl(ecoUrl?: string): string | undefined {
  if (!ecoUrl) return undefined;
  const idx = ecoUrl.lastIndexOf("/openings/");
  if (idx === -1) return undefined;
  const slug = ecoUrl.slice(idx + "/openings/".length).split("?")[0];
  if (!slug) return undefined;
  return decodeURIComponent(slug).replace(/-/g, " ").trim() || undefined;
}

function deriveChessComResult(game: ChessComGame, pgn: string): string {
  const wRes = game.white?.result?.toLowerCase();
  const bRes = game.black?.result?.toLowerCase();
  if (wRes === "win") return "1-0";
  if (bRes === "win") return "0-1";

  const drawResults = new Set([
    "agreed",
    "repetition",
    "stalemate",
    "insufficient",
    "50move",
    "timevsinsufficient",
  ]);
  if ((wRes && drawResults.has(wRes)) || (bRes && drawResults.has(bRes))) {
    return "1/2-1/2";
  }

  return extractPgnHeader(pgn, "Result") ?? "*";
}

function countMovesFromPgn(pgn: string): number {
  const body = pgn
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/\{[^}]*\}/g, " ")
    .replace(/;[^\n]*/g, " ")
    .replace(/\([^)]*\)/g, " ")
    .replace(/\$\d+/g, " ");

  const tokens = body
    .split(/\s+/)
    .map((t) => t.trim())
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

async function fetchPlayerAvatar(
  cleanUsername: string
): Promise<string | undefined> {
  if (profileAvatarCache.has(cleanUsername)) {
    return profileAvatarCache.get(cleanUsername);
  }

  try {
    const res = await fetch(
      `https://api.chess.com/pub/player/${encodeURIComponent(cleanUsername)}`
    );
    if (!res.ok) {
      profileAvatarCache.set(cleanUsername, undefined);
      return undefined;
    }
    const data = (await res.json()) as ChessComProfileResponse;
    const avatar =
      typeof data.avatar === "string" && data.avatar.trim().length > 0
        ? data.avatar.trim()
        : undefined;
    profileAvatarCache.set(cleanUsername, avatar);
    return avatar;
  } catch {
    return undefined;
  }
}

export function clearChessComAvatarCache(): void {
  profileAvatarCache.clear();
}

/**
 * Fetches up to `limit` most recent standard chess games with valid PGNs
 * for a Chess.com username from the public Chess.com API.
 */
export async function fetchChessComGames(
  username: string,
  limit = 20
): Promise<RemoteGameSummary[]> {
  const trimmed = username.trim();
  if (!trimmed) {
    throw new Error("Chess.com username is required.");
  }

  const cleanUser = trimmed.toLowerCase();
  const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)));

  let archivesRes: Response;
  try {
    archivesRes = await fetch(
      `https://api.chess.com/pub/player/${encodeURIComponent(cleanUser)}/games/archives`
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to reach Chess.com API: ${msg}`);
  }

  if (archivesRes.status === 404) {
    throw new Error(`Chess.com user "${trimmed}" was not found.`);
  }
  if (archivesRes.status === 429) {
    throw new Error(
      "Chess.com API rate limit exceeded. Please try again shortly."
    );
  }
  if (!archivesRes.ok) {
    throw new Error(
      `Chess.com API error (${archivesRes.status} ${archivesRes.statusText}).`
    );
  }

  const archivesJson = (await archivesRes.json()) as ChessComArchivesResponse;
  const archiveUrls = Array.isArray(archivesJson.archives)
    ? archivesJson.archives
    : [];

  if (archiveUrls.length === 0) {
    return [];
  }

  const avatarPromise = fetchPlayerAvatar(cleanUser);
  const collected: RemoteGameSummary[] = [];
  const newestFirstArchives = archiveUrls.slice().reverse();

  for (const archiveUrl of newestFirstArchives) {
    if (collected.length >= safeLimit) break;

    let monthRes: Response;
    try {
      monthRes = await fetch(archiveUrl);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(`Failed to fetch Chess.com archive: ${msg}`);
    }

    if (monthRes.status === 429) {
      throw new Error(
        "Chess.com API rate limit exceeded. Please try again shortly."
      );
    }
    if (!monthRes.ok) {
      continue;
    }

    const monthData = (await monthRes.json()) as ChessComMonthlyResponse;
    const games = Array.isArray(monthData.games) ? monthData.games : [];

    for (let i = games.length - 1; i >= 0; i--) {
      if (collected.length >= safeLimit) break;
      const game = games[i];
      if (!game || typeof game.pgn !== "string" || game.pgn.trim() === "") {
        continue;
      }
      if (game.rules && game.rules !== "chess") {
        continue;
      }

      const pgn = game.pgn.trim();
      const whiteName =
        game.white?.username?.trim() ||
        extractPgnHeader(pgn, "White") ||
        "White";
      const blackName =
        game.black?.username?.trim() ||
        extractPgnHeader(pgn, "Black") ||
        "Black";

      const dateStr =
        typeof game.end_time === "number" && Number.isFinite(game.end_time)
          ? new Date(game.end_time * 1000).toISOString().slice(0, 10)
          : extractPgnHeader(pgn, "Date") ?? "";

      const opening =
        extractPgnHeader(pgn, "Opening") ??
        formatOpeningFromEcoUrl(
          game.eco ?? extractPgnHeader(pgn, "ECOUrl")
        );

      const summary: RemoteGameSummary = {
        id:
          game.uuid ||
          game.url ||
          `chesscom-${cleanUser}-${game.end_time ?? collected.length}`,
        platform: "chesscom",
        url: game.url,
        white: {
          name: whiteName,
          rating: game.white?.rating,
        },
        black: {
          name: blackName,
          rating: game.black?.rating,
        },
        result: deriveChessComResult(game, pgn),
        timeControl: formatChessComTimeControl(
          game.time_control,
          game.time_class
        ),
        date: dateStr,
        opening,
        movesCount: countMovesFromPgn(pgn),
        pgn,
      };

      collected.push(summary);
    }
  }

  const avatarUrl = await avatarPromise;
  if (avatarUrl) {
    for (const game of collected) {
      if (game.white.name.toLowerCase() === cleanUser) {
        game.white.avatarUrl = avatarUrl;
      }
      if (game.black.name.toLowerCase() === cleanUser) {
        game.black.avatarUrl = avatarUrl;
      }
    }
  }

  return collected;
}
