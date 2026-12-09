import { Chess } from "chess.js";

export function squarePos(square: string, orientation: "white" | "black") {
  const f = square.charCodeAt(0) - 97;
  const r = Number(square.charAt(1));
  const white = orientation === "white";
  return { left: `${(white ? f : 7 - f) * 12.5}%`, top: `${(white ? 8 - r : r - 1) * 12.5}%` };
}

const START: Record<string, number> = { p: 8, n: 2, b: 2, r: 2, q: 1 };
const WORTH: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };
export const GLYPH: Record<string, string> = { p: "♟", n: "♞", b: "♝", r: "♜", q: "♛", k: "♚" };

/** Pieces each side has lost and the material balance (positive = White ahead). */
export function materialFromFen(fen: string) {
  const placement = fen.split(" ")[0] ?? "";
  const w: Record<string, number> = { p: 0, n: 0, b: 0, r: 0, q: 0 };
  const b: Record<string, number> = { p: 0, n: 0, b: 0, r: 0, q: 0 };
  for (const ch of placement) {
    const lower = ch.toLowerCase();
    if (!(lower in START)) continue;
    const side = ch === lower ? b : w;
    side[lower] = (side[lower] ?? 0) + 1;
  }
  const lost = (side: Record<string, number>) =>
    ["q", "r", "b", "n", "p"].flatMap((t) =>
      Array.from({ length: Math.max(0, (START[t] ?? 0) - (side[t] ?? 0)) }, () => t),
    );
  const total = (side: Record<string, number>) =>
    Object.entries(side).reduce((s, [t, n]) => s + n * (WORTH[t] ?? 0), 0);
  return { whiteLost: lost(w), blackLost: lost(b), delta: total(w) - total(b) };
}

/** Square of the king that is currently in check, if any. */
export function checkedKingSquare(fen: string): string | null {
  try {
    const c = new Chess(fen);
    if (!c.inCheck()) return null;
    const turn = c.turn();
    for (const row of c.board()) for (const p of row) if (p && p.type === "k" && p.color === turn) return p.square;
  } catch {
    return null;
  }
  return null;
}

/** From/to squares for a SAN move in a position, or null when it isn't legal. */
export function sanToSquares(fen: string, san: string): { from: string; to: string } | null {
  try {
    const m = new Chess(fen).move(san);
    return { from: m.from, to: m.to };
  } catch {
    return null;
  }
}

/** Normalizes a move object for `chess.js` without passing `promotion: undefined`. */
export function moveArg(m: { from: string; to: string; promotion?: string | undefined }) {
  return m.promotion ? { from: m.from, to: m.to, promotion: m.promotion } : { from: m.from, to: m.to };
}
