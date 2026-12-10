import { Link } from "@tanstack/react-router";
import { Chess } from "chess.js";
import { motion } from "framer-motion";
import { Cpu, Heart, ListOrdered, Search } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Arrow } from "react-chessboard";
import { toast } from "sonner";
import type { EngineLine, GameReview } from "@/types";
import { ChessBoardView, type BoardMove } from "@/components/board/ChessBoardView";
import { EvalBar, MoveNavBar, PlayerBar } from "@/components/board/parts";
import { Pills } from "@/components/fx";
import { CoachPanel, LineList, MoveList, RANK_COLORS, type VariationView } from "@/components/workspace/ReviewPanels";
import { SummaryPanel } from "@/components/workspace/SummaryPanel";
import { evalFromLines, useEngineLines, useReview } from "@/data/useReview";
import { evaluateRetryMove } from "@/state/reviewService";
import { materialFromFen, sanToSquares } from "@/lib/board";
import { playSound } from "@/lib/sound";
import { cn } from "@/lib/utils";
import { useApp } from "@/store/app";

type Eval = { cp: number | null; mate: number | null };
type Variation = {
  kind: "whatif" | "line" | "best";
  baseFen: string;
  sans: string[];
  fens: string[];
  squares: { from: string; to: string }[];
  idx: number;
};

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

function buildVariation(kind: Variation["kind"], baseFen: string, sans: string[], idx: number): Variation | null {
  const c = new Chess(baseFen);
  const fens = [baseFen];
  const squares: Variation["squares"] = [];
  const ok: string[] = [];
  for (const san of sans) {
    try {
      const m = c.move(san);
      ok.push(m.san);
      fens.push(m.after);
      squares.push({ from: m.from, to: m.to });
    } catch {
      break;
    }
  }
  if (ok.length === 0) return null;
  return { kind, baseFen, sans: ok, fens, squares, idx: Math.min(idx, ok.length) };
}

/** Ply number of the first move played from a FEN. */
function plyOfFen(fen: string) {
  const parts = fen.split(" ");
  return (Number(parts[5] ?? 1) - 1) * 2 + (parts[1] === "b" ? 2 : 1);
}

export function ReviewWorkspace({
  review,
  view,
  onView,
}: {
  review: GameReview;
  view: "summary" | "moves";
  onView: (v: "summary" | "moves") => void;
}) {
  const moves = review.moves;
  const N = moves.length;
  const [ply, setPly] = useState(view === "summary" ? N : 0);
  const [variation, setVariation] = useState<Variation | null>(null);
  const [retry, setRetry] = useState<{ state: "idle" | "wrong" | "solved"; showBest: boolean } | null>(null);
  const [playing, setPlaying] = useState(false);
  const [burst, setBurst] = useState<{ square: string; key: number } | null>(null);
  const [shakeKey, setShakeKey] = useState(0);

  const perspective = useApp((s) => s.perspective);
  const flipped = useApp((s) => s.flipped);
  const keyMomentsOnly = useApp((s) => s.keyMomentsOnly);
  const settings = useApp((s) => s.settings);
  const { saved, reviewId, toggleSaved } = useReview();
  const isSaved = !!reviewId && saved.includes(reviewId);
  const orientation: "white" | "black" = (perspective === "w") !== flipped ? "white" : "black";

  const current = ply > 0 ? moves[ply - 1] : undefined;
  const gameFen = current?.fenAfter ?? moves[0]?.fenBefore ?? START_FEN;
  const retryOn = !!retry && !!current && !variation;
  const solvedFen = useMemo(() => {
    if (!current) return gameFen;
    try {
      return new Chess(current.fenBefore).move(current.bestMoveSan).after;
    } catch {
      return current.fenBefore;
    }
  }, [current, gameFen]);
  const boardFen = variation
    ? (variation.fens[variation.idx] ?? gameFen)
    : retryOn && current
      ? retry.state === "solved"
        ? solvedFen
        : current.fenBefore
      : gameFen;

  // Live engine lines for positions the stored review doesn't cover.
  const liveFen = variation ? boardFen : ply === N ? gameFen : null;
  const live = useEngineLines(liveFen, Math.max(3, settings.lines));
  const panelLines: EngineLine[] | null = variation || ply === N ? live : (moves[ply]?.lines ?? []);

  const lastEval = useRef<Eval>({ cp: 15, mate: null });
  let evalNow: Eval;
  if (variation) evalNow = evalFromLines(live, boardFen) ?? lastEval.current;
  else if (retryOn && retry.state !== "solved") evalNow = moves[ply - 2]?.evalAfter ?? { cp: 15, mate: null };
  else evalNow = current?.evalAfter ?? { cp: 15, mate: null };
  useEffect(() => {
    lastEval.current = evalNow;
  });

  const arrows = useMemo<Arrow[]>(() => {
    const out: Arrow[] = [];
    if (variation) {
      (live ?? []).slice(0, 3).forEach((l, i) => {
        const first = l.san[0];
        const sq = first ? sanToSquares(boardFen, first) : null;
        if (sq) out.push({ startSquare: sq.from, endSquare: sq.to, color: RANK_COLORS[i] ?? "#81B64C" });
      });
    } else if (current && (retryOn ? retry.showBest && retry.state !== "solved" : settings.arrows && view === "moves" && current.bestMoveUci !== current.uci)) {
      out.push({ startSquare: current.bestMoveUci.slice(0, 2), endSquare: current.bestMoveUci.slice(2, 4), color: "#81B64C" });
    }
    return out;
  }, [variation, live, boardFen, current, retryOn, retry, settings.arrows, view]);

  const lastMove = variation
    ? (variation.squares[variation.idx - 1] ?? null)
    : retryOn && current
      ? retry.state === "solved"
        ? { from: current.bestMoveUci.slice(0, 2), to: current.bestMoveUci.slice(2, 4) }
        : null
      : current
        ? { from: current.uci.slice(0, 2), to: current.uci.slice(2, 4) }
        : null;
  const badge = !variation && !retryOn && current ? { square: current.uci.slice(2, 4), classification: current.classification, key: `p${current.ply}` } : null;

  const goto = useCallback(
    (p: number) => {
      setVariation(null);
      setRetry(null);
      setPly(Math.min(N, Math.max(0, p)));
    },
    [N],
  );

  const step = useCallback(
    (d: -1 | 1) => {
      setPlaying(false);
      if (variation) {
        setVariation({ ...variation, idx: Math.min(variation.sans.length, Math.max(0, variation.idx + d)) });
        return;
      }
      if (keyMomentsOnly) {
        const keys = moves.filter((m) => m.isKeyMoment).map((m) => m.ply);
        const next = d === 1 ? keys.find((k) => k > ply) : [...keys].reverse().find((k) => k < ply);
        goto(next ?? (d === 1 ? N : 0));
        return;
      }
      goto(ply + d);
    },
    [variation, keyMomentsOnly, moves, ply, goto, N],
  );

  const exit = useCallback(() => {
    setVariation(null);
    setRetry(null);
  }, []);

  function enterVariation(v: Variation | null) {
    if (!v) return;
    setPlaying(false);
    setRetry(null);
    setVariation(v);
  }

  function playSan(san: string) {
    if (variation) enterVariation(buildVariation("whatif", variation.baseFen, [...variation.sans.slice(0, variation.idx), san], 99));
    else enterVariation(buildVariation("whatif", boardFen, [san], 1));
    if (view !== "moves") onView("moves");
  }

  function onBoardMove(m: BoardMove): boolean {
    if (retryOn && current && retry.state !== "solved") {
      const check = evaluateRetryMove(current, m.from, m.to, m.promotion);
      if (!check.isLegal) return false;
      if (check.isBest || check.isAcceptable) {
        setRetry({ state: "solved", showBest: false });
        setBurst({ square: m.to, key: Date.now() });
        toast.success(check.feedback);
        if (settings.sound) playSound("success");
        return true;
      }
      setRetry({ ...retry, state: "wrong" });
      setShakeKey((k) => k + 1);
      toast(check.feedback);
      if (settings.sound) playSound("error");
      return false;
    }
    try {
      const mv = new Chess(boardFen).move(m.promotion ? { from: m.from, to: m.to, promotion: m.promotion } : { from: m.from, to: m.to });
      if (settings.sound) playSound(mv.captured ? "capture" : "move");
      playSan(mv.san);
      return true;
    } catch {
      return false;
    }
  }

  function previewLine(line: EngineLine) {
    if (variation) {
      enterVariation(buildVariation("whatif", variation.baseFen, [...variation.sans.slice(0, variation.idx), ...line.san], variation.idx + 1));
    } else enterVariation(buildVariation("line", gameFen, line.san, 1));
  }

  const previewBest = useCallback(() => {
    if (!current || current.bestMoveUci === current.uci) return;
    const line = current.lines.find((l) => l.san[0] === current.bestMoveSan);
    const v = buildVariation("best", current.fenBefore, line?.san ?? [current.bestMoveSan], 1);
    if (v) {
      setPlaying(false);
      setRetry(null);
      setVariation(v);
    }
  }, [current]);

  const startRetry = useCallback(() => {
    if (!current || current.bestMoveUci === current.uci) return;
    setPlaying(false);
    setVariation(null);
    setRetry((r) => (r ? null : { state: "idle", showBest: false }));
  }, [current]);

  // auto-play
  useEffect(() => {
    if (!playing) return;
    if (ply >= N) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setPly((p) => Math.min(N, p + 1)), 1100);
    return () => clearTimeout(t);
  }, [playing, ply, N]);

  // board sounds while stepping through the game
  const prevPly = useRef(ply);
  useEffect(() => {
    if (settings.sound && ply !== prevPly.current && current) playSound(current.san.includes("x") ? "capture" : "move");
    prevPly.current = ply;
  }, [ply, current, settings.sound]);

  // keyboard shortcuts
  const api = useRef({ step, goto, exit, previewBest, startRetry, N, onView, view });
  useEffect(() => {
    api.current = { step, goto, exit, previewBest, startRetry, N, onView, view };
  });
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const app = useApp.getState();
      if (app.settingsOpen || app.shortcutsOpen) return;
      const a = api.current;
      const k = e.key;
      if (k === "ArrowRight") a.step(1);
      else if (k === "ArrowLeft") a.step(-1);
      else if (k === "Home") a.goto(0);
      else if (k === "End") a.goto(a.N);
      else if (k === " ") setPlaying((p) => !p);
      else if (k === "f" || k === "F") app.toggleFlip();
      else if (k === "k" || k === "K") app.toggleKeyMoments();
      else if (k === "r" || k === "R") {
        if (a.view !== "moves") a.onView("moves");
        a.startRetry();
      } else if (k === "b" || k === "B") {
        if (a.view !== "moves") a.onView("moves");
        a.previewBest();
      } else if (k === "?") app.setShortcutsOpen(true);
      else if (k === "Escape") a.exit();
      else return;
      e.preventDefault();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // touch swipe (outside the board itself, where touches move pieces)
  const touch = useRef<{ x: number; y: number } | null>(null);

  const mat = materialFromFen(boardFen);
  const topColor: "w" | "b" = orientation === "white" ? "b" : "w";
  const bar = (color: "w" | "b") => {
    const p = color === "w" ? review.white : review.black;
    return (
      <PlayerBar
        name={p.name}
        rating={p.rating}
        avatarUrl={p.avatarUrl}
        color={color}
        lost={color === "w" ? mat.blackLost : mat.whiteLost}
        advantage={color === "w" ? mat.delta : -mat.delta}
        active={boardFen.split(" ")[1] === color}
        right={
          <span className="rounded-lg border border-border bg-background/60 px-2 py-1 font-mono text-xs text-muted-foreground">
            {color === (review.result === "1-0" ? "w" : review.result === "0-1" ? "b" : "") ? "1" : review.result === "1/2-1/2" ? "½" : review.result === "*" ? "–" : "0"}
          </span>
        }
      />
    );
  };

  const variationView: VariationView | null = variation
    ? { kind: variation.kind, sans: variation.sans, idx: variation.idx, startPly: plyOfFen(variation.baseFen) }
    : null;
  const atStart = variation ? variation.idx <= 0 : ply <= 0;
  const atEnd = variation ? variation.idx >= variation.sans.length : ply >= N;

  return (
    <div className="grid gap-3 pb-20 lg:grid-cols-[minmax(0,1fr)_25rem] lg:pb-0 xl:grid-cols-[minmax(0,1fr)_31rem] 2xl:grid-cols-[minmax(0,1fr)_34rem]">
      <section
        aria-label="Board"
        className="min-w-0"
        onTouchStart={(e) => {
          const t = e.touches[0];
          touch.current = t && !(e.target as HTMLElement).closest("[data-board]") ? { x: t.clientX, y: t.clientY } : null;
        }}
        onTouchEnd={(e) => {
          const s = touch.current;
          const t = e.changedTouches[0];
          touch.current = null;
          if (!s || !t) return;
          const dx = t.clientX - s.x;
          if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(t.clientY - s.y) * 1.5) step(dx < 0 ? 1 : -1);
        }}
      >
        <div className="mx-auto w-full space-y-2 lg:mx-0" style={{ maxWidth: "min(100%, calc(100dvh - 9.5rem))" }}>
          {bar(topColor)}
          <div className="flex items-stretch gap-2">
            <EvalBar value={evalNow} orientation={orientation} />
            <div className="min-w-0 grow" data-board>
              <ChessBoardView
                fen={boardFen}
                orientation={orientation}
                movable="both"
                onMove={onBoardMove}
                arrows={arrows}
                lastMove={lastMove}
                badge={badge}
                burst={burst}
                shakeKey={shakeKey}
              />
            </div>
          </div>
          {bar(topColor === "w" ? "b" : "w")}
          <div className="glass fixed inset-x-0 bottom-0 z-20 border-x-0 border-b-0 p-2 lg:static lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none lg:backdrop-blur-none">
            <MoveNavBar
              onFirst={() => (variation ? setVariation({ ...variation, idx: 0 }) : goto(0))}
              onLast={() => (variation ? setVariation({ ...variation, idx: variation.sans.length }) : goto(N))}
              onPrev={() => step(-1)}
              onNext={() => step(1)}
              playing={playing}
              onTogglePlay={() => {
                if (variation || retry) exit();
                setPlaying((p) => !p);
              }}
              atStart={atStart}
              atEnd={atEnd}
            />
          </div>
        </div>
      </section>

      <aside aria-label="Review panel" className="glass flex min-w-0 flex-col overflow-hidden rounded-3xl lg:sticky lg:top-3 lg:h-[calc(100dvh-1.5rem)]">
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b border-border p-3">
          <motion.button
            type="button"
            aria-label={isSaved ? "Remove from saved games" : "Save this game"}
            aria-pressed={isSaved}
            whileTap={{ scale: 0.8 }}
            onClick={() => {
              toggleSaved();
              toast(isSaved ? "Removed from saved games" : "Game saved");
            }}
            className="flex size-9 items-center justify-center rounded-full border border-border bg-foreground/5"
          >
            <motion.span animate={isSaved ? { scale: [1, 1.5, 1] } : { scale: 1 }} transition={{ duration: 0.35 }}>
              <Heart className={cn("size-4 transition-colors", isSaved ? "fill-coral text-coral" : "text-muted-foreground")} />
            </motion.span>
          </motion.button>
          <Pills
            label="Review view"
            size="sm"
            className="w-full"
            value={view}
            onChange={onView}
            options={[
              { value: "summary", label: "Game Review" },
              { value: "moves", label: "Moves & Coach" },
            ]}
          />
          <Link
            to="/"
            aria-label="Analyze a new game"
            title="Analyze a new game"
            className="flex size-9 items-center justify-center rounded-full border border-border bg-foreground/5 text-muted-foreground hover:text-foreground"
          >
            <Search className="size-4" />
          </Link>
        </div>

        {view === "summary" ? (
          <div className="min-h-0 grow overflow-y-auto p-3">
            <SummaryPanel
              review={review}
              currentPly={ply}
              onSelectPly={(p) => {
                goto(p);
                onView("moves");
              }}
              onStart={() => {
                goto(1);
                onView("moves");
              }}
            />
          </div>
        ) : (
          <div className="flex min-h-0 grow flex-col gap-4 overflow-y-auto p-3">
            <div className="shrink-0">
              <CoachPanel
                move={current}
                variation={variationView}
                liveLines={live}
                retry={retryOn ? retry : null}
                showCoach={settings.coach}
                onPreviewBest={previewBest}
                onRetry={startRetry}
                onShowBest={() => setRetry((r) => (r ? { ...r, showBest: true } : r))}
                onExit={exit}
                onVarStep={step}
                onVarJump={(idx) => variation && setVariation({ ...variation, idx })}
                onPlayLine={(l) => {
                  const first = l.san[0];
                  if (first) playSan(first);
                }}
              />
            </div>
            {!retryOn && (
              <div className="shrink-0">
                <div className="mb-2 flex items-center gap-2 font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
                  <Cpu className="size-3" /> Engine lines · depth {settings.depth}
                </div>
                <LineList
                  lines={panelLines ? panelLines.slice(0, variation ? Math.max(3, settings.lines) : settings.lines) : null}
                  onPick={previewLine}
                  startPly={plyOfFen(boardFen)}
                  pickLabel="Preview"
                />
              </div>
            )}
            <div className="flex min-h-44 grow flex-col">
              <div className="mb-2 flex shrink-0 items-center gap-2 font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
                <ListOrdered className="size-3" /> Moves
              </div>
              <MoveList moves={moves} currentPly={variation ? -1 : ply} onSelect={goto} />
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
