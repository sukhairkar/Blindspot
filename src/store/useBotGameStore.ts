import { Chess } from "chess.js";
import { create } from "zustand";
import type {
  BotMoveResult,
  BotSideChoice,
  BotTierId,
  PerspectiveEval,
} from "../types/backend";
import { STARTING_FEN } from "../utils/chessHelpers";

export interface BotTierConfig {
  id: BotTierId;
  label: string;
  shortLabel: string;
  depth: number;
  movetimeMs: number;
  description: string;
}

export const BOT_TIERS: Record<BotTierId, BotTierConfig> = {
  "blitz-max": {
    id: "blitz-max",
    label: "Blitz Max",
    shortLabel: "1.0s · d18",
    depth: 18,
    movetimeMs: 1000,
    description: "Uncapped Stockfish skill with fast 1.0s replies.",
  },
  hardest: {
    id: "hardest",
    label: "Hardest (Max)",
    shortLabel: "2.5s · d22",
    depth: 22,
    movetimeMs: 2500,
    description: "Maximum-strength default · 100% search on best move.",
  },
  extreme: {
    id: "extreme",
    label: "Tournament Max",
    shortLabel: "5.0s · d24",
    depth: 24,
    movetimeMs: 5000,
    description: "Deepest calculation budget per move.",
  },
};

export interface BotPlayedMove {
  ply: number;
  san: string;
  uci: string;
  from: string;
  to: string;
  color: "w" | "b";
  fenAfter: string;
}

export type BotMatchStatus = "setup" | "playing" | "gameover";

interface BotGameStoreState {
  sideChoice: BotSideChoice;
  playerColor: "w" | "b";
  tier: BotTierId;
  status: BotMatchStatus;
  fen: string;
  moves: BotPlayedMove[];
  viewPly: number | null;
  boardOrientation: "white" | "black";
  isBotThinking: boolean;
  lastEval: PerspectiveEval | null;
  peekEval: boolean;
  drawFeedback: string | null;
  result: string | null;
  resultReason: string | null;
  error: string | null;

  setSideChoice: (choice: BotSideChoice) => void;
  setTier: (tier: BotTierId) => void;
  startNewMatch: (randomFn?: () => number) => void;
  resetToSetup: () => void;
  applyHumanMove: (
    from: string,
    to: string,
    promotion?: string
  ) => BotPlayedMove | null;
  applyBotMove: (move: BotMoveResult) => void;
  setBotThinking: (thinking: boolean) => void;
  setBotError: (error: string | null) => void;
  resignMatch: () => void;
  offerDraw: () => boolean;
  flipBoard: () => void;
  setPeekEval: (peek: boolean) => void;
  setViewPly: (ply: number | null) => void;
  exportPgn: () => string;
}

function detectTerminalState(chess: Chess): {
  result: string;
  reason: string;
} | null {
  if (chess.isCheckmate()) {
    const winner = chess.turn() === "w" ? "0-1" : "1-0";
    return { result: winner, reason: "Checkmate" };
  }
  if (chess.isStalemate()) {
    return { result: "1/2-1/2", reason: "Stalemate" };
  }
  if (chess.isThreefoldRepetition()) {
    return { result: "1/2-1/2", reason: "Threefold repetition" };
  }
  if (chess.isInsufficientMaterial()) {
    return { result: "1/2-1/2", reason: "Insufficient material" };
  }
  if (chess.isDraw()) {
    return { result: "1/2-1/2", reason: "50-move rule" };
  }
  return null;
}

function resolveColor(
  choice: BotSideChoice,
  randomFn: () => number
): "w" | "b" {
  if (choice === "w" || choice === "b") return choice;
  return randomFn() < 0.5 ? "w" : "b";
}

export const useBotGameStore = create<BotGameStoreState>((set, get) => ({
  sideChoice: "random",
  playerColor: "w",
  tier: "hardest",
  status: "setup",
  fen: STARTING_FEN,
  moves: [],
  viewPly: null,
  boardOrientation: "white",
  isBotThinking: false,
  lastEval: null,
  peekEval: false,
  drawFeedback: null,
  result: null,
  resultReason: null,
  error: null,

  setSideChoice: (sideChoice) =>
    set((s) => ({
      sideChoice,
      boardOrientation:
        s.status === "setup" && sideChoice !== "random"
          ? sideChoice === "w"
            ? "white"
            : "black"
          : s.boardOrientation,
    })),

  setTier: (tier) => set({ tier }),

  startNewMatch: (randomFn = Math.random) => {
    const { sideChoice } = get();
    const resolved = resolveColor(sideChoice, randomFn);
    set({
      playerColor: resolved,
      status: "playing",
      fen: STARTING_FEN,
      moves: [],
      viewPly: null,
      boardOrientation: resolved === "w" ? "white" : "black",
      isBotThinking: false,
      lastEval: { cp: 20, mate: null },
      drawFeedback: null,
      result: null,
      resultReason: null,
      error: null,
    });
  },

  resetToSetup: () =>
    set((s) => ({
      status: "setup",
      fen: STARTING_FEN,
      moves: [],
      viewPly: null,
      isBotThinking: false,
      lastEval: null,
      drawFeedback: null,
      result: null,
      resultReason: null,
      error: null,
      boardOrientation:
        s.sideChoice === "b" ? "black" : "white",
    })),

  applyHumanMove: (from, to, promotion) => {
    const state = get();
    if (state.status !== "playing" || state.isBotThinking) return null;

    let chess: Chess;
    try {
      chess = new Chess(state.fen);
    } catch {
      return null;
    }

    if (chess.turn() !== state.playerColor) return null;

    let res = null;
    try {
      res = chess.move({
        from,
        to,
        promotion: promotion ?? "q",
      });
    } catch {
      return null;
    }
    if (!res) return null;

    const played: BotPlayedMove = {
      ply: state.moves.length + 1,
      san: res.san,
      uci: `${res.from}${res.to}${res.promotion ?? ""}`,
      from: res.from,
      to: res.to,
      color: res.color,
      fenAfter: chess.fen(),
    };

    const terminal = detectTerminalState(chess);

    set({
      fen: played.fenAfter,
      moves: [...state.moves, played],
      viewPly: null,
      drawFeedback: null,
      error: null,
      status: terminal ? "gameover" : "playing",
      result: terminal ? terminal.result : null,
      resultReason: terminal ? terminal.reason : null,
    });

    return played;
  },

  applyBotMove: (botMove) => {
    const state = get();
    if (state.status !== "playing") return;

    let chess: Chess;
    try {
      chess = new Chess(state.fen);
    } catch {
      return;
    }

    if (chess.turn() === state.playerColor) return;

    let res = null;
    try {
      res = chess.move(
        botMove.promotion
          ? { from: botMove.from, to: botMove.to, promotion: botMove.promotion }
          : { from: botMove.from, to: botMove.to }
      );
    } catch {
      res = null;
    }

    if (!res) {
      set({
        isBotThinking: false,
        error: `Bot returned invalid move (${botMove.uci}).`,
      });
      return;
    }

    const played: BotPlayedMove = {
      ply: state.moves.length + 1,
      san: res.san,
      uci: `${res.from}${res.to}${res.promotion ?? ""}`,
      from: res.from,
      to: res.to,
      color: res.color,
      fenAfter: chess.fen(),
    };

    const terminal = detectTerminalState(chess);

    set({
      fen: played.fenAfter,
      moves: [...state.moves, played],
      viewPly: null,
      isBotThinking: false,
      lastEval: botMove.eval,
      error: null,
      status: terminal ? "gameover" : "playing",
      result: terminal ? terminal.result : null,
      resultReason: terminal ? terminal.reason : null,
    });
  },

  setBotThinking: (isBotThinking) => set({ isBotThinking }),
  setBotError: (error) => set({ isBotThinking: false, error }),

  resignMatch: () => {
    const { status, playerColor } = get();
    if (status !== "playing") return;
    set({
      status: "gameover",
      isBotThinking: false,
      result: playerColor === "w" ? "0-1" : "1-0",
      resultReason: "Resignation",
    });
  },

  offerDraw: () => {
    const { status, moves, playerColor, lastEval } = get();
    if (status !== "playing") return false;
    if (moves.length < 10) {
      set({ drawFeedback: "Play at least 5 full moves before offering a draw." });
      return false;
    }

    const botColor = playerColor === "w" ? "b" : "w";
    let botScoreCp = 0;
    if (lastEval) {
      if (lastEval.mate !== null) {
        botScoreCp =
          (botColor === "w" ? lastEval.mate : -lastEval.mate) > 0
            ? 10_000
            : -10_000;
      } else if (lastEval.cp !== null) {
        botScoreCp = botColor === "w" ? lastEval.cp : -lastEval.cp;
      }
    }

    // Max-level bot accepts draws only if it evaluates the game as equal or worse (<= +15cp).
    if (botScoreCp <= 15) {
      set({
        status: "gameover",
        isBotThinking: false,
        result: "1/2-1/2",
        resultReason: "Draw agreed",
        drawFeedback: "Stockfish accepted your draw offer.",
      });
      return true;
    }

    set({
      drawFeedback: "Draw declined — Stockfish sees an advantage.",
    });
    return false;
  },

  flipBoard: () =>
    set((s) => ({
      boardOrientation: s.boardOrientation === "white" ? "black" : "white",
    })),

  setPeekEval: (peekEval) => set({ peekEval }),
  setViewPly: (viewPly) => set({ viewPly }),

  exportPgn: () => {
    const { moves, playerColor, tier, result } = get();
    const tierCfg = BOT_TIERS[tier];
    const botLabel = `Blindspot Stockfish (${tierCfg.label})`;
    const whiteName = playerColor === "w" ? "You" : botLabel;
    const blackName = playerColor === "b" ? "You" : botLabel;
    const finalResult = result ?? "*";

    const chess = new Chess();
    chess.setHeader("Event", "Blindspot Max Bot Challenge");
    chess.setHeader("Site", "Blindspot");
    chess.setHeader("Date", new Date().toISOString().slice(0, 10).replace(/-/g, "."));
    chess.setHeader("White", whiteName);
    chess.setHeader("Black", blackName);
    chess.setHeader("Result", finalResult);

    for (const m of moves) {
      chess.move(m.san);
    }

    return chess.pgn();
  },
}));
