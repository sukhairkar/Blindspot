import { Chess } from "chess.js";
import { AnimatePresence, motion, useAnimationControls } from "framer-motion";
import { lazy, Suspense, useEffect, useId, useMemo, useState } from "react";
import type { Arrow } from "react-chessboard";
import type { Classification } from "@/types";
import { ClassificationBadge } from "@/components/ClassificationBadge";
import { Burst } from "@/components/fx";
import { checkedKingSquare, GLYPH, squarePos } from "@/lib/board";
import { BOARD_THEMES, PIECE_STYLES, useApp } from "@/store/app";

const BoardCanvas = lazy(() => import("./BoardCanvas"));

export type BoardMove = { from: string; to: string; promotion?: string };

type Props = {
  fen: string;
  orientation: "white" | "black";
  /** Which side the user may move. */
  movable?: "w" | "b" | "both" | "none";
  /** Return false to reject the move (the piece snaps back). */
  onMove?: (m: BoardMove) => boolean;
  arrows?: Arrow[];
  lastMove?: { from: string; to: string } | null;
  badge?: { square: string; classification: Classification; key: string } | null;
  burst?: { square: string; key: number } | null;
  shakeKey?: number;
};

function Skeleton({ light, dark }: { light: string; dark: string }) {
  return (
    <div
      className="size-full animate-pulse rounded-xl opacity-40"
      style={{ background: `repeating-conic-gradient(${dark} 0 25%, ${light} 0 50%) 0 0 / 25% 25%` }}
    />
  );
}

export function ChessBoardView({
  fen,
  orientation,
  movable = "none",
  onMove,
  arrows = [],
  lastMove,
  badge,
  burst,
  shakeKey = 0,
}: Props) {
  const id = useId();
  const theme = BOARD_THEMES[useApp((s) => s.settings.boardTheme)];
  const pieceFilter = PIECE_STYLES[useApp((s) => s.settings.pieceStyle)].filter;
  // Selection and the promotion prompt belong to one position; they lapse when it changes.
  const [sel, setSel] = useState<{ fen: string; square: string } | null>(null);
  const [pr, setPr] = useState<{ fen: string; from: string; to: string; color: "w" | "b" } | null>(null);
  const selected = sel && sel.fen === fen ? sel.square : null;
  const promo = pr && pr.fen === fen ? pr : null;
  const setSelected = (square: string | null) => setSel(square ? { fen, square } : null);
  const setPromo = (v: { from: string; to: string; color: "w" | "b" } | null) => setPr(v ? { fen, ...v } : null);
  const shake = useAnimationControls();

  useEffect(() => {
    if (shakeKey > 0) void shake.start({ x: [0, -12, 12, -7, 7, 0], transition: { duration: 0.4 } });
  }, [shakeKey, shake]);

  const game = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);
  const turn = game.turn();
  const canMove = !!onMove && (movable === "both" || movable === turn);
  const targets = useMemo(
    () => (selected && canMove ? game.moves({ square: selected as never, verbose: true }) : []),
    [selected, canMove, game],
  );
  const checkSq = useMemo(() => checkedKingSquare(fen), [fen]);

  function attempt(from: string, to: string): boolean {
    if (!canMove || !onMove) return false;
    const legal = game.moves({ square: from as never, verbose: true }).filter((m) => m.to === to);
    const first = legal[0];
    if (!first) return false;
    if (first.promotion) {
      setPromo({ from, to, color: first.color });
      return false;
    }
    setSelected(null);
    return onMove({ from, to });
  }

  function onSquare(square: string) {
    if (!canMove) return;
    if (selected && selected !== square && targets.some((t) => t.to === square)) {
      attempt(selected, square);
      return;
    }
    const piece = game.get(square as never);
    setSelected(piece && piece.color === turn && square !== selected ? square : null);
  }

  const squareStyles = useMemo(() => {
    const s: Record<string, React.CSSProperties> = {};
    if (lastMove) {
      s[lastMove.from] = { boxShadow: "inset 0 0 0 100px rgba(212,154,69,.32)" };
      s[lastMove.to] = {
        boxShadow: "inset 0 0 0 100px rgba(212,154,69,.42), inset 0 0 18px rgba(255,214,140,.7)",
      };
    }
    if (selected) s[selected] = { boxShadow: "inset 0 0 0 100px rgba(129,182,76,.5)" };
    return s;
  }, [lastMove, selected]);

  return (
    <motion.div animate={shake} className="relative aspect-square w-full select-none">
      <Suspense fallback={<Skeleton light={theme.light} dark={theme.dark} />}>
        <BoardCanvas
          id={`board${id.replace(/[^a-zA-Z0-9]/g, "")}`}
          fen={fen}
          orientation={orientation}
          arrows={arrows}
          squareStyles={squareStyles}
          light={theme.light}
          dark={theme.dark}
          pieceFilter={pieceFilter}
          draggable={canMove}
          canDrag={(pieceType) => canMove && pieceType.charAt(0) === turn}
          onDrop={(from, to) => (to ? attempt(from, to) : false)}
          onSquare={onSquare}
        />
      </Suspense>

      {/* overlays: legal-move dots, check pulse, badge, burst */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {checkSq && (
          <span
            className="check-pulse absolute size-[12.5%] rounded-full"
            style={{
              ...squarePos(checkSq, orientation),
              background: "radial-gradient(circle, rgba(224,45,60,.95) 0%, rgba(224,45,60,.45) 45%, transparent 72%)",
            }}
          />
        )}
        <AnimatePresence>
          {targets.map((t) => (
            <motion.span
              key={`${selected}-${t.to}`}
              className="absolute flex size-[12.5%] items-center justify-center"
              style={squarePos(t.to, orientation)}
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              transition={{ type: "spring", stiffness: 500, damping: 28 }}
            >
              {t.captured ? (
                <span className="size-[88%] rounded-full border-[5px] border-black/30" />
              ) : (
                <span className="size-[30%] rounded-full bg-black/30" />
              )}
            </motion.span>
          ))}
        </AnimatePresence>
        <AnimatePresence>
          {badge && (
            <motion.span
              key={badge.key}
              className="absolute z-20 size-[12.5%]"
              style={squarePos(badge.square, orientation)}
              initial={{ scale: 0, rotate: -30 }}
              animate={{ scale: 1, rotate: 0 }}
              exit={{ scale: 0, opacity: 0, transition: { duration: 0.1 } }}
              transition={{ type: "spring", stiffness: 520, damping: 16, delay: 0.16 }}
            >
              <span className="absolute -top-[22%] -right-[22%] block w-[48%]">
                <ClassificationBadge type={badge.classification} size={64} className="h-auto w-full" />
              </span>
            </motion.span>
          )}
        </AnimatePresence>
        {burst && (
          <span key={burst.key} className="absolute size-[12.5%]" style={squarePos(burst.square, orientation)}>
            <Burst />
          </span>
        )}
      </div>

      {/* promotion chooser */}
      <AnimatePresence>
        {promo && (
          <motion.div
            className="absolute inset-0 z-40 flex items-center justify-center rounded-xl bg-background/60 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPromo(null)}
          >
            <motion.div
              role="dialog"
              aria-label="Choose a piece to promote to"
              className="glass flex gap-2 rounded-2xl p-3"
              initial={{ scale: 0.7, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{ type: "spring", stiffness: 420, damping: 24 }}
              onClick={(e) => e.stopPropagation()}
            >
              {(["q", "r", "b", "n"] as const).map((pc, i) => (
                <motion.button
                  key={pc}
                  type="button"
                  aria-label={`Promote to ${{ q: "queen", r: "rook", b: "bishop", n: "knight" }[pc]}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  whileHover={{ scale: 1.1 }}
                  className="flex size-14 items-center justify-center rounded-xl border border-border bg-foreground/5 text-4xl hover:border-emerald hover:shadow-[var(--glow-emerald)] sm:size-16"
                  onClick={() => {
                    const m = { from: promo.from, to: promo.to, promotion: pc };
                    setPromo(null);
                    onMove?.(m);
                  }}
                >
                  <span className={promo.color === "w" ? "text-ivory" : "text-muted-foreground"}>{GLYPH[pc]}</span>
                </motion.button>
              ))}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
