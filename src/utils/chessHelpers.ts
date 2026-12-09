import { Chess } from "chess.js";
import type { AnalyzedMove, BoardThemeId, EngineLine } from "../types";

export const STARTING_FEN =
  "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export function parseUciSquares(uci: string): {
  from: string;
  to: string;
  promotion?: string;
} {
  return {
    from: uci.slice(0, 2),
    to: uci.slice(2, 4),
    promotion: uci.length > 4 ? uci.slice(4, 5) : undefined,
  };
}

export function formatEval(
  cp: number | null,
  mate: number | null
): string {
  if (mate !== null) {
    const prefix = mate > 0 ? "+" : "-";
    return `${prefix}M${Math.abs(mate)}`;
  }
  if (cp === null) return "0.0";
  const pawns = cp / 100;
  if (Math.abs(pawns) < 0.05) return "0.0";
  return `${pawns > 0 ? "+" : ""}${pawns.toFixed(1)}`;
}

/**
 * Converts centipawns or mate to a smooth 0..100% White advantage bar height.
 */
export function evalToWhitePercent(
  cp: number | null,
  mate: number | null
): number {
  if (mate !== null) {
    return mate > 0 ? 97 : 3;
  }
  if (cp === null) return 50;
  const clamped = Math.max(-1000, Math.min(1000, cp));
  // Logistic curve calibrated to Stockfish 19's normalized pawn scale
  const winProb = 1 / (1 + Math.exp(-0.0058 * clamped));
  return Math.max(4, Math.min(96, winProb * 100));
}

/**
 * Clamps eval into [-10, +10] pawns for graph Y-axis plotting.
 */
export function evalToGraphPawns(
  cp: number | null,
  mate: number | null
): number {
  if (mate !== null) {
    return mate > 0 ? 10 : -10;
  }
  if (cp === null) return 0;
  return Math.max(-10, Math.min(10, cp / 100));
}

/**
 * Builds legal step-by-step FENs and arrows for an EngineLine starting from move.fenBefore.
 */
export function buildLinePreview(
  fenBefore: string,
  line: EngineLine
): {
  fens: string[];
  sans: string[];
  arrows: { from: string; to: string }[];
} {
  const chess = new Chess(fenBefore);
  const fens: string[] = [];
  const sans: string[] = [];
  const arrows: { from: string; to: string }[] = [];

  for (const san of line.san) {
    try {
      const res = chess.move(san);
      if (!res) break;
      fens.push(chess.fen());
      sans.push(res.san);
      arrows.push({ from: res.from, to: res.to });
    } catch {
      break;
    }
  }

  return { fens, sans, arrows };
}

/**
 * Finds the active opening name at or before the current ply.
 */
export function getActiveOpeningName(
  moves: AnalyzedMove[],
  currentPly: number
): string | undefined {
  if (currentPly <= 0) return undefined;
  const current = moves[currentPly - 1];
  if (current?.openingName) return current.openingName;
  if (current?.classification === "book") {
    for (let i = currentPly - 1; i >= 0; i--) {
      if (moves[i].openingName) return moves[i].openingName;
    }
  }
  return undefined;
}

export const BOARD_THEMES: Record<
  BoardThemeId,
  { name: string; light: string; dark: string }
> = {
  walnut: { name: "Warm Walnut", light: "#e7dbc6", dark: "#9a7652" },
  olive: { name: "Tournament Olive", light: "#ebecd0", dark: "#779556" },
  slate: { name: "Charcoal Slate", light: "#cfd5de", dark: "#586375" },
  obsidian: { name: "Obsidian Brass", light: "#d6d1c4", dark: "#4e535d" },
};

/**
 * Lightweight Web Audio synthesizer for crisp move/capture/alert feedback without external MP3 dependencies.
 */
export function playMoveSound(
  type: "move" | "capture" | "error" | "success",
  enabled: boolean
): void {
  if (!enabled || typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;
    if (type === "move") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.055);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.start(now);
      osc.stop(now + 0.065);
    } else if (type === "capture") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.075);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.start(now);
      osc.stop(now + 0.085);
    } else if (type === "success") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.07);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now);
      osc.stop(now + 0.19);
    } else {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(185, now);
      osc.frequency.linearRampToValueAtTime(135, now + 0.12);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.start(now);
      osc.stop(now + 0.14);
    }
    setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 300);
  } catch {
    // Ignore audio context restrictions if not triggered by user gesture
  }
}

export interface PlayedSanResult {
  san: string;
  uci: string;
  from: string;
  to: string;
  captured: boolean;
  fenBefore: string;
  fenAfter: string;
}

/**
 * Plays a SAN move on `fen` and returns normalized exploration move fields,
 * or null if the SAN move is illegal or invalid.
 */
export function playSanFromFen(
  fen: string,
  san: string | undefined
): PlayedSanResult | null {
  if (!san) return null;
  try {
    const chess = new Chess(fen);
    const res = chess.move(san);
    if (!res) return null;
    return {
      san: res.san,
      uci: `${res.from}${res.to}${res.promotion ?? ""}`,
      from: res.from,
      to: res.to,
      captured: Boolean(res.captured),
      fenBefore: fen,
      fenAfter: chess.fen(),
    };
  } catch {
    return null;
  }
}

export const TOP_LINE_RANK_STYLES = [
  {
    badge: "bg-accent/20 text-accent border-accent/45",
    label: "#1",
  },
  {
    badge: "bg-brass/20 text-brass border-brass/45",
    label: "#2",
  },
  {
    badge: "bg-cls-great/20 text-cls-great border-cls-great/45",
    label: "#3",
  },
] as const;
