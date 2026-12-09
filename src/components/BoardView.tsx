import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Chess, type Square } from "chess.js";
import { Chessboard } from "react-chessboard";
import type {
  Arrow,
  PieceDropHandlerArgs,
  PieceHandlerArgs,
  SquareHandlerArgs,
  SquareRenderer,
} from "react-chessboard";
import type { AnalyzedMove } from "../types";
import { useReviewStore } from "../store/useReviewStore";
import { evaluateRetryMove } from "../state/reviewService";
import { buildLiveCacheKey } from "../hooks/useLiveExploration";
import {
  BOARD_THEMES,
  STARTING_FEN,
  parseUciSquares,
  playMoveSound,
} from "../utils/chessHelpers";
import {
  CLASSIFICATION_META,
  ClassificationIcon,
} from "../icons/ClassificationIcon";

interface BoardViewProps {
  moves: AnalyzedMove[];
}

function resolveFirstSanArrow(
  fen: string,
  san: string | undefined
): { from: string; to: string } | null {
  if (!san) return null;
  try {
    const chess = new Chess(fen);
    const res = chess.move(san);
    if (!res) return null;
    return { from: res.from, to: res.to };
  } catch {
    return null;
  }
}

export function BoardView({ moves }: BoardViewProps) {
  const currentPly = useReviewStore((s) => s.currentPly);
  const boardOrientation = useReviewStore((s) => s.boardOrientation);
  const settings = useReviewStore((s) => s.settings);
  const previewMode = useReviewStore((s) => s.previewMode);
  const exploration = useReviewStore((s) => s.exploration);
  const livePositionCache = useReviewStore((s) => s.livePositionCache);
  const retryState = useReviewStore((s) => s.retryState);
  const stepMove = useReviewStore((s) => s.stepMove);
  const submitRetryResult = useReviewStore((s) => s.submitRetryResult);
  const playExplorationMove = useReviewStore((s) => s.playExplorationMove);

  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);

  const currentMove = currentPly > 0 ? moves[currentPly - 1] : undefined;
  const theme = BOARD_THEMES[settings.boardTheme];

  // Determine displayed FEN
  let positionFen = STARTING_FEN;
  const activeExplorationMove = exploration
    ? exploration.moves[exploration.stepIndex]
    : undefined;

  if (retryState.active && currentMove) {
    if (retryState.status === "success") {
      try {
        const sim = new Chess(currentMove.fenBefore);
        const { from, to, promotion } = parseUciSquares(currentMove.bestMoveUci);
        sim.move({ from, to, promotion });
        positionFen = sim.fen();
      } catch {
        positionFen = currentMove.fenBefore;
      }
    } else {
      positionFen = currentMove.fenBefore;
    }
  } else if (activeExplorationMove) {
    positionFen = activeExplorationMove.fenAfter;
  } else if (previewMode?.type === "best" && currentMove) {
    try {
      const sim = new Chess(currentMove.fenBefore);
      const { from, to, promotion } = parseUciSquares(currentMove.bestMoveUci);
      sim.move({ from, to, promotion });
      positionFen = sim.fen();
    } catch {
      positionFen = currentMove.fenBefore;
    }
  } else if (previewMode?.type === "line") {
    positionFen =
      previewMode.fens[previewMode.stepIndex] ??
      currentMove?.fenBefore ??
      STARTING_FEN;
  } else if (currentMove) {
    positionFen = currentMove.fenAfter;
  }

  // Clear click-to-move selection whenever displayed position changes
  useEffect(() => {
    setSelectedSquare(null);
  }, [positionFen]);

  const canPlayOnBoard = !(retryState.active && retryState.status === "success");

  const activeTurn = useMemo(() => {
    const parts = positionFen.split(" ");
    return parts[1] === "b" ? "b" : "w";
  }, [positionFen]);

  const legalDestinations = useMemo(() => {
    const map = new Map<string, { isCapture: boolean }>();
    if (!selectedSquare || !canPlayOnBoard) return map;
    try {
      const chess = new Chess(positionFen);
      const verbose = chess.moves({
        square: selectedSquare as Square,
        verbose: true,
      });
      for (const m of verbose) {
        map.set(m.to, { isCapture: Boolean(m.captured) });
      }
    } catch {
      // Ignore invalid FEN
    }
    return map;
  }, [selectedSquare, positionFen, canPlayOnBoard]);

  // Last move highlight squares + selected square highlight
  const squareStyles: Record<string, CSSProperties> = {};
  let badgeSquare: string | null = null;

  if (retryState.active && currentMove) {
    if (retryState.status === "wrong" && retryState.lastTriedUci) {
      const { from, to } = parseUciSquares(retryState.lastTriedUci);
      squareStyles[from] = { backgroundColor: "var(--hl-retry-bad)" };
      squareStyles[to] = { backgroundColor: "var(--hl-retry-bad)" };
    } else if (retryState.status === "success") {
      const { from, to } = parseUciSquares(currentMove.bestMoveUci);
      squareStyles[from] = { backgroundColor: "var(--hl-retry-ok)" };
      squareStyles[to] = { backgroundColor: "var(--hl-retry-ok)" };
    }
  } else if (activeExplorationMove) {
    squareStyles[activeExplorationMove.from] = {
      backgroundColor: "var(--hl-last-move)",
    };
    squareStyles[activeExplorationMove.to] = {
      backgroundColor: "var(--hl-last-move)",
    };
  } else if (previewMode?.type === "best" && currentMove) {
    const { from, to } = parseUciSquares(currentMove.bestMoveUci);
    squareStyles[from] = { backgroundColor: "var(--hl-retry-ok)" };
    squareStyles[to] = { backgroundColor: "var(--hl-retry-ok)" };
  } else if (previewMode?.type === "line") {
    const stepArrow = previewMode.arrows[previewMode.stepIndex];
    if (stepArrow) {
      squareStyles[stepArrow.from] = {
        backgroundColor: "rgba(75, 156, 211, 0.3)",
      };
      squareStyles[stepArrow.to] = {
        backgroundColor: "rgba(75, 156, 211, 0.35)",
      };
    }
  } else if (currentMove) {
    const { from, to } = parseUciSquares(currentMove.uci);
    squareStyles[from] = { backgroundColor: "var(--hl-last-move)" };
    squareStyles[to] = { backgroundColor: "var(--hl-last-move)" };
    badgeSquare = to;
  }

  if (selectedSquare && canPlayOnBoard) {
    squareStyles[selectedSquare] = {
      backgroundColor: "rgba(129, 182, 76, 0.45)",
    };
  }

  // Arrows: Best move arrow, retry hint, preview arrow, or top-3 live exploration arrows
  const TOP_ARROW_COLORS = [
    "var(--hl-best-arrow)",
    "rgba(212, 154, 69, 0.82)",
    "rgba(75, 156, 211, 0.74)",
  ];

  const pushTopThreeArrows = (
    targetFen: string,
    lines: { san: string[] }[] | undefined
  ) => {
    if (!lines || lines.length === 0) return;
    const seen = new Set<string>();
    for (let i = 0; i < Math.min(3, lines.length); i++) {
      const firstSan = lines[i]?.san[0];
      const arrow = resolveFirstSanArrow(targetFen, firstSan);
      if (!arrow) continue;
      const key = `${arrow.from}-${arrow.to}`;
      if (seen.has(key)) continue;
      seen.add(key);
      arrows.push({
        startSquare: arrow.from,
        endSquare: arrow.to,
        color: TOP_ARROW_COLORS[i] ?? TOP_ARROW_COLORS[2],
      });
    }
  };

  const arrows: Arrow[] = [];
  if (retryState.active && currentMove) {
    if (retryState.showHintArrow || retryState.status === "success") {
      const best = parseUciSquares(currentMove.bestMoveUci);
      arrows.push({
        startSquare: best.from,
        endSquare: best.to,
        color: "var(--hl-best-arrow)",
      });
    }
  } else if (activeExplorationMove) {
    if (settings.showBestArrow) {
      pushTopThreeArrows(
        activeExplorationMove.fenAfter,
        activeExplorationMove.lines
      );
    }
  } else if (previewMode?.type === "line") {
    const stepArrow = previewMode.arrows[previewMode.stepIndex];
    if (stepArrow) {
      arrows.push({
        startSquare: stepArrow.from,
        endSquare: stepArrow.to,
        color: "var(--hl-preview-arrow)",
      });
    }
  } else if (previewMode?.type === "best" && currentMove) {
    const best = parseUciSquares(currentMove.bestMoveUci);
    arrows.push({
      startSquare: best.from,
      endSquare: best.to,
      color: "var(--hl-best-arrow)",
    });
  } else if (currentMove && settings.showBestArrow) {
    const best = parseUciSquares(currentMove.bestMoveUci);
    arrows.push({
      startSquare: best.from,
      endSquare: best.to,
      color: "var(--hl-best-arrow)",
    });
  } else if (!currentMove && settings.showBestArrow) {
    const cacheKey = buildLiveCacheKey(
      STARTING_FEN,
      settings.depth,
      Math.max(3, settings.multiPv)
    );
    pushTopThreeArrows(STARTING_FEN, livePositionCache[cacheKey]?.lines);
  }

  const executeBoardMove = (sourceSquare: string, targetSquare: string): boolean => {
    if (!canPlayOnBoard) return false;

    if (retryState.active && currentMove) {
      const result = evaluateRetryMove(currentMove, sourceSquare, targetSquare);
      if (!result.isLegal) return false;
      const matched = result.isBest || result.isAcceptable;
      playMoveSound(matched ? "success" : "error", settings.soundEnabled);
      submitRetryResult(matched, result.playedUci);
      setSelectedSquare(null);
      return true;
    }

    let chess: Chess;
    try {
      chess = new Chess(positionFen);
    } catch {
      return false;
    }

    let moveRes = null;
    try {
      moveRes = chess.move({
        from: sourceSquare,
        to: targetSquare,
        promotion: "q",
      });
    } catch {
      return false;
    }

    if (!moveRes) return false;

    const uci = `${moveRes.from}${moveRes.to}${moveRes.promotion ?? ""}`;
    const baseEval = currentMove
      ? currentMove.evalAfter
      : { cp: 20, mate: null };

    playMoveSound(
      moveRes.captured ? "capture" : "move",
      settings.soundEnabled
    );
    playExplorationMove(currentPly, positionFen, baseEval, {
      san: moveRes.san,
      uci,
      from: moveRes.from,
      to: moveRes.to,
      fenBefore: positionFen,
      fenAfter: chess.fen(),
    });
    setSelectedSquare(null);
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
    const moved = executeBoardMove(sourceSquare, targetSquare);
    if (!moved) {
      setSelectedSquare(null);
    }
    return moved;
  };

  const handleSquareClick = ({ square }: SquareHandlerArgs) => {
    if (!canPlayOnBoard) return;

    if (selectedSquare) {
      if (selectedSquare === square) {
        setSelectedSquare(null);
        return;
      }
      if (legalDestinations.has(square)) {
        executeBoardMove(selectedSquare, square);
        return;
      }
    }

    try {
      const chess = new Chess(positionFen);
      const piece = chess.get(square as Square);
      if (piece && piece.color === chess.turn()) {
        const hasLegalMoves =
          chess.moves({ square: square as Square, verbose: true }).length > 0;
        setSelectedSquare(hasLegalMoves ? square : null);
      } else {
        setSelectedSquare(null);
      }
    } catch {
      setSelectedSquare(null);
    }
  };

  const handlePieceDrag = ({ square }: PieceHandlerArgs) => {
    if (!canPlayOnBoard || !square) return;
    try {
      const chess = new Chess(positionFen);
      const piece = chess.get(square as Square);
      if (piece && piece.color === chess.turn()) {
        setSelectedSquare(square);
      }
    } catch {
      // Ignore invalid FEN
    }
  };

  const handleCanDragPiece = ({ piece }: PieceHandlerArgs): boolean => {
    if (!canPlayOnBoard) return false;
    return piece.pieceType.startsWith(activeTurn);
  };

  // Piece set subtle visual filter to differentiate classic / neo / blindspot styles
  const pieceSetStyle: CSSProperties =
    settings.pieceSet === "neo"
      ? { filter: "contrast(1.06) saturate(1.1)" }
      : settings.pieceSet === "blindspot"
      ? { filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.45)) sepia(0.12)" }
      : {};

  // Render square highlights, legal move dots/capture rings, and classification badge.
  // Note: react-chessboard skips `squareStyles[square]` when `squareRenderer` is provided,
  // so we explicitly merge `squareStyles[square]` here.
  const squareRenderer: SquareRenderer = ({ square, children }) => {
    const showBadge =
      !exploration &&
      !previewMode &&
      !retryState.active &&
      badgeSquare === square &&
      currentMove;
    const legalInfo = legalDestinations.get(square);

    return (
      <div
        className="relative w-full h-full transition-colors duration-150"
        style={squareStyles[square]}
      >
        {children}

        {/* Legal move dot (empty square) or capture ring (enemy piece) */}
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

        {showBadge && currentMove && (
          <div
            className="pointer-events-none absolute top-0.5 right-0.5 z-20 rounded-full shadow-md animate-panel-enter"
            title={`${currentMove.san}: ${CLASSIFICATION_META[currentMove.classification].label}`}
          >
            <ClassificationIcon
              classification={currentMove.classification}
              size={22}
              decorative
            />
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className="relative flex-1 aspect-square max-w-full rounded-xl overflow-hidden border border-border-subtle shadow-[var(--shadow-card)] select-none"
      style={pieceSetStyle}
      onTouchStart={(e) => {
        if (retryState.active || exploration) return;
        touchStartX.current = e.touches[0].clientX;
        touchStartY.current = e.touches[0].clientY;
      }}
      onTouchEnd={(e) => {
        if (retryState.active || exploration) return;
        if (touchStartX.current === null || touchStartY.current === null) return;
        const dx = e.changedTouches[0].clientX - touchStartX.current;
        const dy = e.changedTouches[0].clientY - touchStartY.current;
        touchStartX.current = null;
        touchStartY.current = null;

        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.3) {
          stepMove(dx < 0 ? 1 : -1, moves);
        }
      }}
    >
      <Chessboard
        options={{
          id: "blindspot-review-board",
          position: positionFen,
          boardOrientation,
          allowDragging: canPlayOnBoard,
          dragActivationDistance: 5,
          canDragPiece: handleCanDragPiece,
          allowDrawingArrows: true,
          arrows,
          squareStyles,
          dropSquareStyle: {
            boxShadow: "inset 0 0 0 3px rgba(129, 182, 76, 0.72)",
          },
          lightSquareStyle: { backgroundColor: theme.light },
          darkSquareStyle: { backgroundColor: theme.dark },
          showNotation: true,
          showAnimations: true,
          animationDurationInMs: 220,
          onPieceDrag: handlePieceDrag,
          onPieceDragCancel: () => setSelectedSquare(null),
          onPieceDrop: handlePieceDrop,
          onSquareClick: handleSquareClick,
          squareRenderer,
        }}
      />

      {/* Subtle top-left status pill when in Retry, What-If Exploration, or Preview */}
      {retryState.active && (
        <div className="pointer-events-none absolute top-2.5 left-2.5 z-30 rounded-lg bg-canvas/90 border border-accent/60 px-2.5 py-1 text-[11px] font-semibold text-accent shadow-md animate-panel-enter">
          Retry mode — find the best move
        </div>
      )}
      {!retryState.active && exploration && (
        <div className="pointer-events-none absolute top-2.5 left-2.5 z-30 rounded-lg bg-canvas/90 border border-brass/70 px-2.5 py-1 text-[11px] font-semibold text-brass shadow-md animate-panel-enter">
          What-if exploration ({exploration.stepIndex + 1}/{exploration.moves.length})
        </div>
      )}
      {!retryState.active && !exploration && previewMode && (
        <div className="pointer-events-none absolute top-2.5 left-2.5 z-30 rounded-lg bg-canvas/90 border border-cls-great/60 px-2.5 py-1 text-[11px] font-semibold text-cls-great shadow-md animate-panel-enter">
          {previewMode.type === "best"
            ? "Previewing best move"
            : `Previewing line ${previewMode.lineIndex + 1} (${previewMode.stepIndex + 1}/${previewMode.fens.length})`}
        </div>
      )}
    </div>
  );
}
