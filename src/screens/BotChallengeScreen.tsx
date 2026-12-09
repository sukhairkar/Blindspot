import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Chess, type Square } from "chess.js";
import { Chessboard } from "react-chessboard";
import type {
  PieceDropHandlerArgs,
  PieceHandlerArgs,
  SquareHandlerArgs,
  SquareRenderer,
} from "react-chessboard";
import {
  Bot,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Copy,
  Cpu,
  Eye,
  EyeOff,
  Flag,
  FlipVertical2,
  Handshake,
  Home,
  Loader2,
  Menu,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Swords,
  Trophy,
} from "lucide-react";
import type { RecentGameEntry } from "../types";
import type { BotSideChoice, BotTierId } from "../types/backend";
import { useReviewStore } from "../store/useReviewStore";
import { BOT_TIERS, useBotGameStore } from "../store/useBotGameStore";
import { getEngineCapabilities, playBotMove } from "../state/reviewService";
import { EvalBar } from "../components/EvalBar";
import { WorkspaceSidebar } from "../components/WorkspaceSidebar";
import { BlindspotMark } from "../icons/CoachAvatar";
import {
  BOARD_THEMES,
  STARTING_FEN,
  formatEval,
  playMoveSound,
} from "../utils/chessHelpers";

interface BotChallengeScreenProps {
  recentGames: RecentGameEntry[];
  activeGameId: string;
  onSelectRecentGame: (id: string) => void;
  onReviewGame: (pgn: string, sourceLabel: string) => void;
}

const SIDE_CHOICES: {
  id: BotSideChoice;
  label: string;
  hint: string;
}[] = [
  { id: "w", label: "White", hint: "Move first" },
  { id: "b", label: "Black", hint: "Bot opens" },
  { id: "random", label: "Random", hint: "50 / 50 draw" },
];

const PIECE_UNICODE: Record<string, Record<"w" | "b", string>> = {
  q: { w: "♕", b: "♛" },
  r: { w: "♖", b: "♜" },
  b: { w: "♗", b: "♝" },
  n: { w: "♘", b: "♞" },
  p: { w: "♙", b: "♟" },
};

const START_PIECE_COUNTS: Record<string, number> = {
  p: 8,
  n: 2,
  b: 2,
  r: 2,
  q: 1,
};

const PIECE_POINTS: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
};

function computeMaterialSummary(fen: string): {
  capturedByWhite: string[];
  capturedByBlack: string[];
  whiteAdvantage: number;
} {
  const counts: Record<"w" | "b", Record<string, number>> = {
    w: { p: 0, n: 0, b: 0, r: 0, q: 0 },
    b: { p: 0, n: 0, b: 0, r: 0, q: 0 },
  };
  try {
    const chess = new Chess(fen);
    for (const row of chess.board()) {
      for (const cell of row) {
        if (!cell || cell.type === "k") continue;
        counts[cell.color][cell.type] =
          (counts[cell.color][cell.type] ?? 0) + 1;
      }
    }
  } catch {
    return { capturedByWhite: [], capturedByBlack: [], whiteAdvantage: 0 };
  }

  const order = ["q", "r", "b", "n", "p"] as const;
  const capturedByWhite: string[] = [];
  const capturedByBlack: string[] = [];
  let whiteMat = 0;
  let blackMat = 0;

  for (const pt of order) {
    whiteMat += counts.w[pt] * PIECE_POINTS[pt];
    blackMat += counts.b[pt] * PIECE_POINTS[pt];

    const missingBlack = Math.max(0, START_PIECE_COUNTS[pt] - counts.b[pt]);
    for (let i = 0; i < missingBlack; i++) {
      capturedByWhite.push(PIECE_UNICODE[pt].b);
    }

    const missingWhite = Math.max(0, START_PIECE_COUNTS[pt] - counts.w[pt]);
    for (let i = 0; i < missingWhite; i++) {
      capturedByBlack.push(PIECE_UNICODE[pt].w);
    }
  }

  return {
    capturedByWhite,
    capturedByBlack,
    whiteAdvantage: whiteMat - blackMat,
  };
}

function findCheckedKingSquare(fen: string): string | null {
  try {
    const chess = new Chess(fen);
    if (!chess.inCheck()) return null;
    const turn = chess.turn();
    for (const row of chess.board()) {
      for (const cell of row) {
        if (cell && cell.type === "k" && cell.color === turn) {
          return cell.square;
        }
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function BotChallengeScreen({
  recentGames,
  activeGameId,
  onSelectRecentGame,
  onReviewGame,
}: BotChallengeScreenProps) {
  const settings = useReviewStore((s) => s.settings);
  const setScreen = useReviewStore((s) => s.setScreen);
  const setMobileSidebarOpen = useReviewStore((s) => s.setMobileSidebarOpen);
  const addToast = useReviewStore((s) => s.addToast);

  const sideChoice = useBotGameStore((s) => s.sideChoice);
  const playerColor = useBotGameStore((s) => s.playerColor);
  const tier = useBotGameStore((s) => s.tier);
  const status = useBotGameStore((s) => s.status);
  const fen = useBotGameStore((s) => s.fen);
  const moves = useBotGameStore((s) => s.moves);
  const viewPly = useBotGameStore((s) => s.viewPly);
  const boardOrientation = useBotGameStore((s) => s.boardOrientation);
  const isBotThinking = useBotGameStore((s) => s.isBotThinking);
  const lastEval = useBotGameStore((s) => s.lastEval);
  const peekEval = useBotGameStore((s) => s.peekEval);
  const drawFeedback = useBotGameStore((s) => s.drawFeedback);
  const result = useBotGameStore((s) => s.result);
  const resultReason = useBotGameStore((s) => s.resultReason);
  const error = useBotGameStore((s) => s.error);

  const setSideChoice = useBotGameStore((s) => s.setSideChoice);
  const setTier = useBotGameStore((s) => s.setTier);
  const startNewMatch = useBotGameStore((s) => s.startNewMatch);
  const resetToSetup = useBotGameStore((s) => s.resetToSetup);
  const applyHumanMove = useBotGameStore((s) => s.applyHumanMove);
  const applyBotMove = useBotGameStore((s) => s.applyBotMove);
  const setBotThinking = useBotGameStore((s) => s.setBotThinking);
  const setBotError = useBotGameStore((s) => s.setBotError);
  const resignMatch = useBotGameStore((s) => s.resignMatch);
  const offerDraw = useBotGameStore((s) => s.offerDraw);
  const flipBoard = useBotGameStore((s) => s.flipBoard);
  const setPeekEval = useBotGameStore((s) => s.setPeekEval);
  const setViewPly = useBotGameStore((s) => s.setViewPly);
  const exportPgn = useBotGameStore((s) => s.exportPgn);

  const [engineLabel, setEngineLabel] = useState(
    "Stockfish 19 · Max Strength"
  );
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: string;
    to: string;
  } | null>(null);
  const botAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let active = true;
    getEngineCapabilities()
      .then((cap) => {
        if (active) setEngineLabel(cap.label);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Automatically trigger bot move whenever it is the bot's turn in an active game
  useEffect(() => {
    if (status !== "playing") {
      botAbortRef.current?.abort();
      botAbortRef.current = null;
      return;
    }

    let turn: "w" | "b" = "w";
    try {
      turn = new Chess(fen).turn();
    } catch {
      return;
    }

    if (turn === playerColor) return;

    const controller = new AbortController();
    botAbortRef.current = controller;
    const tierCfg = BOT_TIERS[tier];
    setBotThinking(true);

    playBotMove(fen, {
      depth: tierCfg.depth,
      movetimeMs: tierCfg.movetimeMs,
      signal: controller.signal,
    })
      .then((botMove) => {
        if (controller.signal.aborted) return;
        botAbortRef.current = null;
        if (!botMove) {
          setBotThinking(false);
          return;
        }
        playMoveSound(
          botMove.san.includes("x") ? "capture" : "move",
          settings.soundEnabled
        );
        applyBotMove(botMove);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (err instanceof Error && err.name === "AbortError") return;
        botAbortRef.current = null;
        setBotError(
          err instanceof Error
            ? err.message
            : "Stockfish failed to compute a reply."
        );
      });

    return () => {
      controller.abort();
      if (botAbortRef.current === controller) {
        botAbortRef.current = null;
      }
    };
  }, [
    status,
    fen,
    playerColor,
    tier,
    settings.soundEnabled,
    applyBotMove,
    setBotThinking,
    setBotError,
  ]);

  // Displayed position (supports stepping through move history via viewPly)
  const displayedMove =
    viewPly !== null && viewPly > 0 ? moves[viewPly - 1] : moves[moves.length - 1];
  const displayFen =
    viewPly === 0
      ? STARTING_FEN
      : viewPly !== null
        ? moves[viewPly - 1]?.fenAfter ?? fen
        : fen;
  const isViewingLive = viewPly === null;

  useEffect(() => {
    setSelectedSquare(null);
    setPendingPromotion(null);
  }, [displayFen]);

  const liveTurn: "w" | "b" = useMemo(() => {
    try {
      return new Chess(displayFen).turn();
    } catch {
      return "w";
    }
  }, [displayFen]);

  const canHumanMove =
    status === "playing" &&
    !isBotThinking &&
    isViewingLive &&
    liveTurn === playerColor;

  const legalDestinations = useMemo(() => {
    const map = new Map<string, { isCapture: boolean; isPromotion: boolean }>();
    if (!selectedSquare || !canHumanMove) return map;
    try {
      const chess = new Chess(displayFen);
      const verbose = chess.moves({
        square: selectedSquare as Square,
        verbose: true,
      });
      for (const m of verbose) {
        map.set(m.to, {
          isCapture: Boolean(m.captured),
          isPromotion: Boolean(m.promotion),
        });
      }
    } catch {
      // Ignore
    }
    return map;
  }, [selectedSquare, displayFen, canHumanMove]);

  const checkedSquare = useMemo(
    () => findCheckedKingSquare(displayFen),
    [displayFen]
  );

  const squareStyles: Record<string, CSSProperties> = {};
  if (displayedMove && viewPly !== 0) {
    squareStyles[displayedMove.from] = {
      backgroundColor: "var(--hl-last-move)",
    };
    squareStyles[displayedMove.to] = {
      backgroundColor: "var(--hl-last-move)",
    };
  }
  if (checkedSquare) {
    squareStyles[checkedSquare] = {
      background:
        "radial-gradient(circle, rgba(224,79,79,0.72) 0%, rgba(224,79,79,0.35) 62%, transparent 75%)",
    };
  }
  if (selectedSquare && canHumanMove) {
    squareStyles[selectedSquare] = {
      backgroundColor: "rgba(129, 182, 76, 0.45)",
    };
  }

  const commitHumanMove = (
    from: string,
    to: string,
    promotion?: string
  ): boolean => {
    if (!canHumanMove) return false;
    try {
      const chess = new Chess(displayFen);
      const candidates = chess.moves({
        square: from as Square,
        verbose: true,
      });
      const isPromoMove = candidates.some(
        (m) => m.to === to && Boolean(m.promotion)
      );
      if (isPromoMove && !promotion) {
        setPendingPromotion({ from, to });
        return false;
      }
    } catch {
      return false;
    }

    const played = applyHumanMove(from, to, promotion);
    if (!played) return false;
    playMoveSound(
      played.san.includes("x") ? "capture" : "move",
      settings.soundEnabled
    );
    setSelectedSquare(null);
    setPendingPromotion(null);
    return true;
  };

  const handlePieceDrop = ({
    sourceSquare,
    targetSquare,
  }: PieceDropHandlerArgs): boolean => {
    if (!targetSquare) {
      setSelectedSquare(null);
      return false;
    }
    const moved = commitHumanMove(sourceSquare, targetSquare);
    if (!moved) setSelectedSquare(null);
    return moved;
  };

  const handleSquareClick = ({ square }: SquareHandlerArgs) => {
    if (!canHumanMove) return;

    if (selectedSquare) {
      if (selectedSquare === square) {
        setSelectedSquare(null);
        return;
      }
      if (legalDestinations.has(square)) {
        commitHumanMove(selectedSquare, square);
        return;
      }
    }

    try {
      const chess = new Chess(displayFen);
      const piece = chess.get(square as Square);
      if (piece && piece.color === playerColor) {
        const hasMoves =
          chess.moves({ square: square as Square, verbose: true }).length > 0;
        setSelectedSquare(hasMoves ? square : null);
      } else {
        setSelectedSquare(null);
      }
    } catch {
      setSelectedSquare(null);
    }
  };

  const handlePieceDrag = ({ square }: PieceHandlerArgs) => {
    if (!canHumanMove || !square) return;
    try {
      const chess = new Chess(displayFen);
      const piece = chess.get(square as Square);
      if (piece && piece.color === playerColor) {
        setSelectedSquare(square);
      }
    } catch {
      // Ignore
    }
  };

  const handleCanDragPiece = ({ piece }: PieceHandlerArgs): boolean => {
    if (!canHumanMove) return false;
    return piece.pieceType.startsWith(playerColor);
  };

  const theme = BOARD_THEMES[settings.boardTheme];
  const material = useMemo(() => computeMaterialSummary(displayFen), [displayFen]);

  const squareRenderer: SquareRenderer = ({ square, children }) => {
    const legalInfo = legalDestinations.get(square);
    return (
      <div
        className="relative w-full h-full transition-colors duration-150"
        style={squareStyles[square]}
      >
        {children}
        {legalInfo && !legalInfo.isCapture && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center z-10"
          >
            <span
              className="animate-dot-pop w-[28%] h-[28%] rounded-full"
              style={{
                backgroundColor: "rgba(18, 22, 28, 0.34)",
                boxShadow: "0 0 0 1px rgba(255, 255, 255, 0.24)",
              }}
            />
          </div>
        )}
        {legalInfo && legalInfo.isCapture && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[6%] rounded-full z-10 animate-dot-pop"
            style={{
              border: "4px solid rgba(18, 22, 28, 0.38)",
              boxShadow:
                "inset 0 0 0 1px rgba(255, 255, 255, 0.2), 0 0 0 1px rgba(255, 255, 255, 0.2)",
            }}
          />
        )}
      </div>
    );
  };

  const topSide: "w" | "b" = boardOrientation === "white" ? "b" : "w";
  const bottomSide: "w" | "b" = boardOrientation === "white" ? "w" : "b";
  const tierCfg = BOT_TIERS[tier];

  const renderBotPlayerBar = (side: "w" | "b") => {
    const isHuman = side === playerColor;
    const isTurn = status === "playing" && liveTurn === side;
    const captured =
      side === "w" ? material.capturedByWhite : material.capturedByBlack;
    const advantage =
      side === "w" ? material.whiteAdvantage : -material.whiteAdvantage;

    return (
      <div
        className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2 border transition-colors ${
          isTurn
            ? "bg-surface-elevated border-accent/60"
            : "bg-surface/85 border-border-subtle"
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 border ${
              side === "w"
                ? "bg-eval-white text-canvas border-white/30"
                : "bg-eval-black text-ink-primary border-border-strong"
            }`}
          >
            {isHuman ? "YOU" : <Bot className="w-4 h-4 text-brass" />}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-ink-primary truncate">
                {isHuman
                  ? "You"
                  : `Stockfish 19 · ${tierCfg.label}`}
              </span>
              {!isHuman && (
                <span className="hidden sm:inline-flex items-center gap-1 rounded-md bg-brass/15 border border-brass/35 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-brass">
                  MAX
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 min-h-[16px] text-xs text-ink-secondary">
              {captured.length > 0 && (
                <span className="tracking-tight leading-none">
                  {captured.join("")}
                </span>
              )}
              {advantage > 0 && (
                <span className="font-mono text-[11px] font-semibold text-ink-muted">
                  +{advantage}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!isHuman && isBotThinking && status === "playing" && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-brass">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span className="hidden sm:inline">Thinking...</span>
            </span>
          )}
          {isTurn && !( !isHuman && isBotThinking ) && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-accent">
              <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
              <span>Your turn</span>
            </span>
          )}
        </div>
      </div>
    );
  };

  // Build 2-column move pairs
  const movePairs = useMemo(() => {
    const pairs: {
      moveNumber: number;
      white?: (typeof moves)[number];
      black?: (typeof moves)[number];
    }[] = [];
    for (let i = 0; i < moves.length; i += 2) {
      pairs.push({
        moveNumber: Math.floor(i / 2) + 1,
        white: moves[i],
        black: moves[i + 1],
      });
    }
    return pairs;
  }, [moves]);

  const activeStepPly = viewPly ?? moves.length;

  const outcomeBanner = useMemo(() => {
    if (status !== "gameover" || !result) return null;
    const humanWon =
      (result === "1-0" && playerColor === "w") ||
      (result === "0-1" && playerColor === "b");
    const isDraw = result === "1/2-1/2";
    return {
      title: isDraw
        ? "Draw"
        : humanWon
          ? "Victory vs Max Stockfish!"
          : "Stockfish Wins",
      humanWon,
      isDraw,
    };
  }, [status, result, playerColor]);

  const handleCopyPgn = async () => {
    const pgn = exportPgn();
    try {
      await navigator.clipboard.writeText(pgn);
      addToast("Copied match PGN to clipboard", "success");
    } catch {
      addToast("Could not copy PGN", "error");
    }
  };

  const handleReviewMatch = () => {
    const pgn = exportPgn();
    onReviewGame(pgn, `vs Stockfish (${tierCfg.label})`);
  };

  return (
    <div className="min-h-dvh lg:h-dvh flex flex-col lg:flex-row lg:overflow-hidden bg-canvas">
      {/* Mobile top bar */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between gap-2 px-3 py-2.5 bg-surface/95 backdrop-blur-md border-b border-border-subtle">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(true)}
            aria-label="Open navigation menu"
            className="p-2 rounded-xl bg-surface-elevated border border-border-subtle text-ink-primary"
          >
            <Menu className="w-4 h-4" />
          </button>
          <BlindspotMark size={24} />
          <span className="text-xs font-semibold text-ink-primary truncate">
            Challenge Max Bot
          </span>
        </div>

        <button
          type="button"
          onClick={() => setScreen("home")}
          className="inline-flex items-center gap-1.5 rounded-xl bg-surface-elevated border border-border-subtle px-2.5 py-1.5 text-xs font-semibold text-ink-secondary hover:text-ink-primary"
        >
          <Home className="w-3.5 h-3.5" />
          <span>Home</span>
        </button>
      </header>

      {/* Left Sidebar */}
      <WorkspaceSidebar
        recentGames={recentGames}
        activeGameId={activeGameId}
        onSelectRecentGame={onSelectRecentGame}
        keyMomentsCount={0}
        currentKeyIndex={-1}
      />

      {/* Center Column: Interactive Match Board */}
      <main
        aria-label="Bot challenge board"
        className="flex-1 min-w-0 flex flex-col items-center justify-center px-3 pt-3 pb-4 lg:px-6 lg:py-3"
      >
        <div
          className="w-full flex flex-col gap-2 mx-auto"
          style={{ maxWidth: "min(100%, calc(100dvh - 196px + 38px))" }}
        >
          {renderBotPlayerBar(topSide)}

          <div className="flex items-stretch gap-2 sm:gap-2.5">
            {(peekEval || status === "gameover") && (
              <EvalBar
                cp={lastEval?.cp ?? 20}
                mate={lastEval?.mate ?? null}
                orientation={boardOrientation}
              />
            )}

            <div className="relative flex-1 aspect-square max-w-full rounded-xl overflow-hidden border border-border-subtle shadow-[var(--shadow-card)] select-none">
              <Chessboard
                options={{
                  id: "blindspot-bot-board",
                  position: displayFen,
                  boardOrientation,
                  allowDragging: canHumanMove,
                  dragActivationDistance: 5,
                  canDragPiece: handleCanDragPiece,
                  allowDrawingArrows: true,
                  squareStyles,
                  dropSquareStyle: {
                    boxShadow: "inset 0 0 0 3px rgba(129, 182, 76, 0.72)",
                  },
                  lightSquareStyle: { backgroundColor: theme.light },
                  darkSquareStyle: { backgroundColor: theme.dark },
                  showNotation: true,
                  showAnimations: true,
                  animationDurationInMs: 200,
                  onPieceDrag: handlePieceDrag,
                  onPieceDragCancel: () => setSelectedSquare(null),
                  onPieceDrop: handlePieceDrop,
                  onSquareClick: handleSquareClick,
                  squareRenderer,
                }}
              />

              {/* Status overlays */}
              {status === "setup" && (
                <div className="pointer-events-none absolute top-2.5 left-2.5 z-30 rounded-lg bg-canvas/90 border border-border-strong px-2.5 py-1 text-[11px] font-semibold text-ink-primary shadow-md">
                  Pick your side &amp; click Start Match
                </div>
              )}
              {status === "playing" && isBotThinking && (
                <div className="pointer-events-none absolute top-2.5 left-2.5 z-30 inline-flex items-center gap-1.5 rounded-lg bg-canvas/90 border border-brass/70 px-2.5 py-1 text-[11px] font-semibold text-brass shadow-md">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>Stockfish (Max) is calculating...</span>
                </div>
              )}
              {!isViewingLive && (
                <button
                  type="button"
                  onClick={() => setViewPly(null)}
                  className="absolute top-2.5 right-2.5 z-30 rounded-lg bg-accent text-accent-ink px-2.5 py-1 text-[11px] font-bold shadow-md hover:bg-accent-hover transition-colors"
                >
                  Viewing ply {viewPly} · Return to live
                </button>
              )}

              {/* Pawn promotion chooser */}
              {pendingPromotion && (
                <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/55 backdrop-blur-[2px]">
                  <div className="rounded-2xl bg-surface border border-border-strong p-4 shadow-[var(--shadow-popover)] space-y-3">
                    <div className="text-xs font-bold text-ink-primary text-center">
                      Choose promotion piece
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {(["q", "r", "b", "n"] as const).map((promo) => (
                        <button
                          key={promo}
                          type="button"
                          onClick={() =>
                            commitHumanMove(
                              pendingPromotion.from,
                              pendingPromotion.to,
                              promo
                            )
                          }
                          className="w-12 h-12 rounded-xl bg-surface-elevated hover:bg-accent/20 border border-border-subtle hover:border-accent text-2xl flex items-center justify-center text-ink-primary transition-colors"
                          aria-label={`Promote to ${promo}`}
                        >
                          {PIECE_UNICODE[promo][playerColor]}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setPendingPromotion(null)}
                      className="w-full rounded-lg py-1 text-xs text-ink-muted hover:text-ink-primary"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {renderBotPlayerBar(bottomSide)}

          {/* Compact History Navigation & Quick Flip */}
          <div className="flex items-center justify-between gap-2 rounded-xl bg-surface border border-border-subtle px-2.5 py-1.5">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setViewPly(0)}
                disabled={moves.length === 0 || activeStepPly === 0}
                aria-label="First position"
                className="p-2 rounded-lg text-ink-secondary hover:text-ink-primary hover:bg-surface-elevated disabled:opacity-35"
              >
                <ChevronsLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setViewPly(Math.max(0, activeStepPly - 1))
                }
                disabled={moves.length === 0 || activeStepPly === 0}
                aria-label="Previous move"
                className="p-2 rounded-lg text-ink-secondary hover:text-ink-primary hover:bg-surface-elevated disabled:opacity-35"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = activeStepPly + 1;
                  setViewPly(next >= moves.length ? null : next);
                }}
                disabled={isViewingLive}
                aria-label="Next move"
                className="p-2 rounded-lg text-ink-secondary hover:text-ink-primary hover:bg-surface-elevated disabled:opacity-35"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewPly(null)}
                disabled={isViewingLive}
                aria-label="Live position"
                className="p-2 rounded-lg text-ink-secondary hover:text-ink-primary hover:bg-surface-elevated disabled:opacity-35"
              >
                <ChevronsRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={flipBoard}
              className="inline-flex items-center gap-1.5 rounded-lg bg-surface-elevated hover:bg-surface-hover border border-border-subtle px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:text-ink-primary transition-colors"
            >
              <FlipVertical2 className="w-3.5 h-3.5" />
              <span>Flip</span>
            </button>
          </div>
        </div>
      </main>

      {/* Right Column: Match Setup, Strength, Controls & Move History */}
      <aside
        aria-label="Bot match controls and move history"
        className="w-full lg:w-[420px] xl:w-[460px] 2xl:w-[490px] lg:h-full shrink-0 bg-surface border-t lg:border-t-0 lg:border-l border-border-subtle flex flex-col pb-6 lg:pb-0"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-border-subtle bg-surface-elevated/45 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Swords className="w-4 h-4 text-brass shrink-0" />
            <h1 className="text-sm font-bold text-ink-primary truncate">
              Challenge Max Bot
            </h1>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-canvas border border-border-subtle px-2 py-1 text-[11px] font-mono text-ink-secondary shrink-0">
            <Cpu className="w-3 h-3 text-accent" />
            <span className="truncate max-w-[170px]">{engineLabel}</span>
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Error message */}
          {error && (
            <div className="rounded-xl bg-cls-blunder/15 border border-cls-blunder/40 px-3.5 py-2.5 text-xs text-ink-primary">
              {error}
            </div>
          )}

          {/* Game Over Card */}
          {outcomeBanner && (
            <div className="rounded-2xl bg-surface-elevated border border-brass/50 p-4 space-y-3 animate-panel-enter">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Trophy
                    className={`w-5 h-5 ${
                      outcomeBanner.humanWon
                        ? "text-accent"
                        : outcomeBanner.isDraw
                          ? "text-brass"
                          : "text-cls-blunder"
                    }`}
                  />
                  <div>
                    <div className="text-sm font-bold text-ink-primary">
                      {outcomeBanner.title}
                    </div>
                    <div className="text-xs text-ink-muted">
                      {result} · {resultReason} · You played{" "}
                      {playerColor === "w" ? "White" : "Black"}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleReviewMatch}
                  disabled={moves.length === 0}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent hover:bg-accent-hover disabled:opacity-45 text-accent-ink font-semibold text-xs px-3.5 py-2.5 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Review This Game</span>
                </button>
                <button
                  type="button"
                  onClick={() => startNewMatch()}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-canvas hover:bg-surface-hover border border-border-subtle text-ink-primary font-semibold text-xs px-3.5 py-2.5 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-brass" />
                  <span>Rematch ({sideChoice === "random" ? "Random" : sideChoice === "w" ? "White" : "Black"})</span>
                </button>
              </div>
            </div>
          )}

          {/* Side Selection (White / Black / Random) + Max-Level Presets */}
          <section className="rounded-2xl bg-canvas/60 border border-border-subtle p-3.5 space-y-3.5">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-primary">
                  Choose Your Side
                </span>
                {status !== "setup" && (
                  <span className="text-[11px] text-ink-muted">
                    Playing as{" "}
                    <strong className="text-ink-primary">
                      {playerColor === "w" ? "White" : "Black"}
                    </strong>
                    {sideChoice === "random" ? " (Random draw)" : ""}
                  </span>
                )}
              </div>

              <div
                role="radiogroup"
                aria-label="Choose side against bot"
                className="grid grid-cols-3 gap-1.5"
              >
                {SIDE_CHOICES.map((opt) => {
                  const selected = sideChoice === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setSideChoice(opt.id)}
                      className={`flex flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-2.5 border text-center transition-colors ${
                        selected
                          ? "bg-accent/18 border-accent text-ink-primary"
                          : "bg-surface-elevated/60 hover:bg-surface-hover border-border-subtle text-ink-secondary"
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                        {opt.id === "w" && (
                          <span className="w-3 h-3 rounded-full bg-eval-white border border-white/40 inline-block" />
                        )}
                        {opt.id === "b" && (
                          <span className="w-3 h-3 rounded-full bg-eval-black border border-border-strong inline-block" />
                        )}
                        {opt.id === "random" && (
                          <Shuffle className="w-3 h-3 text-brass" />
                        )}
                        <span>{opt.label}</span>
                      </span>
                      <span className="text-[10px] text-ink-muted">
                        {opt.hint}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-primary">
                  Bot Performance Level (Max Skill)
                </span>
                <span className="text-[10px] font-mono text-brass">
                  MultiPV=1 · Uncapped
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {(Object.keys(BOT_TIERS) as BotTierId[]).map((id) => {
                  const cfg = BOT_TIERS[id];
                  const active = tier === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setTier(id)}
                      className={`flex flex-col items-start rounded-xl px-2.5 py-2 border text-left transition-colors ${
                        active
                          ? "bg-brass/18 border-brass text-ink-primary"
                          : "bg-surface-elevated/60 hover:bg-surface-hover border-border-subtle text-ink-secondary"
                      }`}
                    >
                      <span className="text-xs font-bold truncate w-full">
                        {cfg.label}
                      </span>
                      <span className="font-mono text-[10px] text-ink-muted">
                        {cfg.shortLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-ink-muted leading-relaxed">
                {tierCfg.description}
              </p>
            </div>

            <button
              type="button"
              onClick={() => startNewMatch()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-accent hover:bg-accent-hover text-accent-ink font-semibold text-sm py-2.5 transition-colors"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>
                {status === "playing"
                  ? "Restart Match with Selected Side"
                  : "Start Challenge Match"}
              </span>
            </button>
          </section>

          {/* Active Match Actions */}
          {status === "playing" && (
            <section className="rounded-xl bg-canvas/55 border border-border-subtle p-3 space-y-2.5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={resignMatch}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-surface-elevated hover:bg-cls-blunder/20 border border-border-subtle hover:border-cls-blunder/50 py-2 px-2 text-xs font-medium text-ink-primary transition-colors"
                >
                  <Flag className="w-3.5 h-3.5 text-cls-blunder" />
                  <span>Resign</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    offerDraw();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-surface-elevated hover:bg-surface-hover border border-border-subtle py-2 px-2 text-xs font-medium text-ink-primary transition-colors"
                >
                  <Handshake className="w-3.5 h-3.5 text-brass" />
                  <span>Draw</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPeekEval(!peekEval)}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-2 px-2 text-xs font-medium transition-colors ${
                    peekEval
                      ? "bg-accent/15 border-accent/50 text-ink-primary"
                      : "bg-surface-elevated hover:bg-surface-hover border-border-subtle text-ink-secondary"
                  }`}
                >
                  {peekEval ? (
                    <Eye className="w-3.5 h-3.5 text-accent" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {peekEval && lastEval
                      ? formatEval(lastEval.cp, lastEval.mate)
                      : "Eval"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyPgn}
                  disabled={moves.length === 0}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-surface-elevated hover:bg-surface-hover disabled:opacity-40 border border-border-subtle py-2 px-2 text-xs font-medium text-ink-secondary hover:text-ink-primary transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>PGN</span>
                </button>
              </div>

              {drawFeedback && (
                <p className="text-xs text-brass px-1">{drawFeedback}</p>
              )}
            </section>
          )}

          {/* Move List */}
          <section
            aria-label="Match move list"
            className="rounded-xl bg-canvas/55 border border-border-subtle overflow-hidden"
          >
            <div className="flex items-center justify-between px-3 py-2 border-b border-border-subtle bg-surface-elevated/40 text-xs font-medium text-ink-secondary">
              <span>Moves ({moves.length} plies)</span>
              {status !== "setup" && moves.length > 0 && (
                <button
                  type="button"
                  onClick={handleCopyPgn}
                  className="inline-flex items-center gap-1 text-[11px] text-ink-muted hover:text-ink-primary"
                >
                  <Copy className="w-3 h-3" />
                  <span>Copy PGN</span>
                </button>
              )}
            </div>

            {movePairs.length === 0 ? (
              <div className="px-3 py-4 text-xs text-ink-muted text-center">
                {status === "setup"
                  ? "Select White, Black, or Random and start your match."
                  : isBotThinking
                    ? "Stockfish is calculating its opening move..."
                    : "Make the first move on the board."}
              </div>
            ) : (
              <div className="max-h-64 overflow-y-auto divide-y divide-border-subtle/40">
                {movePairs.map((pair) => (
                  <div
                    key={pair.moveNumber}
                    className="grid grid-cols-[40px_1fr_1fr] items-center text-xs font-mono"
                  >
                    <span className="px-2.5 py-1.5 text-ink-muted tabular-nums">
                      {pair.moveNumber}.
                    </span>
                    {pair.white ? (
                      <button
                        type="button"
                        onClick={() =>
                          setViewPly(
                            pair.white!.ply === moves.length
                              ? null
                              : pair.white!.ply
                          )
                        }
                        className={`px-2.5 py-1.5 text-left transition-colors ${
                          activeStepPly === pair.white.ply
                            ? "bg-accent/20 text-ink-primary font-bold"
                            : "text-ink-primary hover:bg-surface-elevated/70"
                        }`}
                      >
                        {pair.white.san}
                      </button>
                    ) : (
                      <span />
                    )}
                    {pair.black ? (
                      <button
                        type="button"
                        onClick={() =>
                          setViewPly(
                            pair.black!.ply === moves.length
                              ? null
                              : pair.black!.ply
                          )
                        }
                        className={`px-2.5 py-1.5 text-left transition-colors ${
                          activeStepPly === pair.black.ply
                            ? "bg-accent/20 text-ink-primary font-bold"
                            : "text-ink-primary hover:bg-surface-elevated/70"
                        }`}
                      >
                        {pair.black.san}
                      </button>
                    ) : (
                      <span />
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {status === "gameover" && (
            <button
              type="button"
              onClick={resetToSetup}
              className="w-full rounded-xl bg-surface-elevated hover:bg-surface-hover border border-border-subtle py-2 text-xs font-medium text-ink-secondary hover:text-ink-primary transition-colors"
            >
              Reset board to setup
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}
