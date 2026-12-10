import { useNavigate } from "@tanstack/react-router";
import { Chess } from "chess.js";
import { AnimatePresence, motion } from "framer-motion";
import { Bot, Copy, Dices, Eye, Flag, Handshake, Radio, RotateCcw, Sparkles, Swords, Timer } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ChessBoardView, type BoardMove } from "@/components/board/ChessBoardView";
import { EvalBar, MoveNavBar, PlayerBar } from "@/components/board/parts";
import { Burst, cta, Pills, SpotlightCard } from "@/components/fx";
import { CoachBubble } from "@/components/workspace/SummaryPanel";
import { Switch } from "@/components/ui/switch";
import { generateBotCoachReaction } from "@/coach/personas";
import { evalFromLines, useEngineLines, useReview } from "@/data/useReview";
import {
  evaluatePositionLive,
  getEngineCapabilities,
  playBotMove,
} from "@/state/reviewService";
import type { PerspectiveEval } from "@/types/backend";
import { formatEval } from "@/lib/classification";
import { materialFromFen, moveArg } from "@/lib/board";
import { playSound } from "@/lib/sound";
import { cn } from "@/lib/utils";
import { useApp } from "@/store/app";

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

const TIERS = [
  { id: "blitz", name: "Blitz Max", time: 1.0, depth: 18, blurb: "Fast replies, full strength" },
  { id: "hardest", name: "Hardest", time: 2.5, depth: 22, blurb: "Deeper search on every move" },
  { id: "tournament", name: "Tournament Max", time: 5.0, depth: 24, blurb: "Slow, relentless, no mercy" },
] as const;
type Tier = (typeof TIERS)[number];
type Ply = { san: string; from: string; to: string; fen: string };
type Outcome = { title: string; detail: string; result: "1-0" | "0-1" | "1/2-1/2"; won: boolean | null };

const btn =
  "inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-border bg-foreground/5 px-3 text-sm font-medium transition-colors hover:bg-foreground/10 disabled:opacity-40";

export function PlayArena() {
  const navigate = useNavigate();
  const { analyzePgn } = useReview();
  const sound = useApp((s) => s.settings.sound);
  const coachInBot = useApp((s) => s.settings.coachInBot);
  const setSettings = useApp((s) => s.setSettings);
  const coachId = useApp((s) => s.coachId);
  const flipped = useApp((s) => s.flipped);

  const [phase, setPhase] = useState<"setup" | "playing" | "over">("setup");
  const [choice, setChoice] = useState<"w" | "b" | "random">("w");
  const [side, setSide] = useState<"w" | "b">("w");
  const [wasRandom, setWasRandom] = useState(false);
  const [tier, setTier] = useState<Tier>(TIERS[1]);
  const [history, setHistory] = useState<Ply[]>([]);
  const [viewIdx, setViewIdx] = useState<number | null>(null);
  const [peek, setPeek] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [winKey, setWinKey] = useState(0);
  const [engineLabel, setEngineLabel] = useState("Stockfish 19 · Max Strength");
  const [lastBotEval, setLastBotEval] = useState<PerspectiveEval>({ cp: 15, mate: null });
  const [drawChecking, setDrawChecking] = useState(false);

  useEffect(() => {
    let mounted = true;
    getEngineCapabilities()
      .then((cap) => {
        if (mounted) setEngineLabel(cap.label);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const fens = useMemo(() => [START_FEN, ...history.map((h) => h.fen)], [history]);
  const liveFen = fens[fens.length - 1] ?? START_FEN;
  const shownIdx = viewIdx ?? fens.length - 1;
  const shownFen = fens[shownIdx] ?? liveFen;
  const turn = liveFen.split(" ")[1] === "b" ? "b" : "w";
  const thinking = phase === "playing" && turn !== side;
  const live = viewIdx === null;
  const orientation: "white" | "black" = (side === "w") !== flipped ? "white" : "black";

  const peekLines = useEngineLines(peek ? shownFen : null, 1);
  const peekEval = evalFromLines(peekLines, shownFen) ?? { cp: 15, mate: null };

  const botCoachText = useMemo(() => {
    if (!coachInBot) return null;
    const last = history[history.length - 1];
    if (!last) {
      return generateBotCoachReaction(
        {
          ply: 0,
          san: "",
          isUserMove: false,
          isCapture: false,
          isCheck: false,
          isCheckmate: false,
          evalCpFromUser: 0,
          mateFromUser: null,
        },
        coachId,
      );
    }
    const moverColor = history.length % 2 === 1 ? "w" : "b";
    const cp = lastBotEval.cp;
    const mate = lastBotEval.mate;
    return generateBotCoachReaction(
      {
        ply: history.length,
        san: last.san,
        isUserMove: moverColor === side,
        isCapture: last.san.includes("x"),
        isCheck: last.san.includes("+"),
        isCheckmate: last.san.includes("#"),
        evalCpFromUser: cp === null ? null : side === "w" ? cp : -cp,
        mateFromUser: mate === null ? null : side === "w" ? mate : -mate,
      },
      coachId,
    );
  }, [coachId, coachInBot, history, lastBotEval.cp, lastBotEval.mate, side]);

  function finish(o: Outcome) {
    setOutcome(o);
    setPhase("over");
    if (o.won) {
      setWinKey((k) => k + 1);
      toast.success("You beat the Max Bot!");
      if (sound) playSound("success");
    }
  }

  function push(arg: { from: string; to: string; promotion?: string | undefined }): boolean {
    const c = new Chess(liveFen);
    let mv;
    try {
      mv = c.move(moveArg(arg));
    } catch {
      return false;
    }
    if (sound) playSound(mv.captured ? "capture" : "move");
    setHistory((h) => [...h, { san: mv.san, from: mv.from, to: mv.to, fen: mv.after }]);
    setViewIdx(null);
    if (c.isCheckmate()) {
      const youWon = mv.color === side;
      finish({
        title: youWon ? "Checkmate — you win!" : "Checkmate",
        detail: youWon ? "You beat the Max Bot. Frame this one." : "The Max Bot wins this time.",
        result: mv.color === "w" ? "1-0" : "0-1",
        won: youWon,
      });
    } else if (c.isDraw()) {
      finish({
        title: "Draw",
        detail: c.isStalemate() ? "Stalemate." : c.isInsufficientMaterial() ? "Not enough material to win." : "Drawn by the 50-move rule.",
        result: "1/2-1/2",
        won: null,
      });
    }
    return true;
  }

  // The bot's turn: real Stockfish MultiPV=1 max-strength search.
  const pushRef = useRef(push);
  useEffect(() => {
    pushRef.current = push;
  });
  useEffect(() => {
    if (!thinking) return;
    const controller = new AbortController();
    playBotMove(liveFen, {
      depth: tier.depth,
      movetimeMs: Math.round(tier.time * 1000),
      signal: controller.signal,
    })
      .then((botMove) => {
        if (controller.signal.aborted || !botMove) return;
        setLastBotEval(botMove.eval);
        pushRef.current({
          from: botMove.from,
          to: botMove.to,
          promotion: botMove.promotion,
        });
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (err instanceof Error && err.name === "AbortError") return;
        toast.error(
          err instanceof Error ? err.message : "Stockfish failed to compute a reply."
        );
      });
    return () => {
      controller.abort();
    };
  }, [thinking, liveFen, tier]);

  function start() {
    const random = choice === "random";
    setSide(random ? (Math.random() < 0.5 ? "w" : "b") : choice);
    setWasRandom(random);
    setHistory([]);
    setViewIdx(null);
    setOutcome(null);
    setLastBotEval({ cp: 15, mate: null });
    setPhase("playing");
  }

  function pgn() {
    const c = new Chess();
    for (const h of history) c.move(h.san);
    const bot = `Max Bot (${tier.name})`;
    c.setHeader("Event", "Blindspot Max Bot challenge");
    c.setHeader("White", side === "w" ? "You" : bot);
    c.setHeader("Black", side === "b" ? "You" : bot);
    c.setHeader("Result", outcome?.result ?? "*");
    return c.pgn();
  }

  const lastMove = shownIdx > 0 ? (history[shownIdx - 1] ?? null) : null;
  const mat = materialFromFen(shownFen);
  const botColor: "w" | "b" = side === "w" ? "b" : "w";
  const bar = (color: "w" | "b") => (
    <PlayerBar
      name={color === side ? "You" : "Max Bot"}
      rating={color === side ? undefined : 3600}
      color={color}
      lost={color === "w" ? mat.blackLost : mat.whiteLost}
      advantage={color === "w" ? mat.delta : -mat.delta}
      active={phase === "playing" && turn === color}
      right={
        color === botColor && thinking ? (
          <motion.span
            role="status"
            className="flex items-center gap-2 rounded-full border border-brass/40 bg-brass/10 px-3 py-1 text-xs font-medium text-brass"
            animate={{ opacity: [0.55, 1, 0.55] }}
            transition={{ duration: 1.2, repeat: Infinity }}
          >
            <Radio className="size-3.5" /> Stockfish is thinking...
          </motion.span>
        ) : color === side && phase === "playing" && turn === side ? (
          <span className="rounded-full border border-emerald/40 bg-emerald/10 px-3 py-1 text-xs font-medium text-emerald">Your move</span>
        ) : null
      }
    />
  );

  if (phase === "setup") {
    return (
      <div className="mx-auto max-w-3xl py-4 lg:py-10">
        <SpotlightCard tone="brass" beam className="p-6 sm:p-9">
          <div className="mb-1 flex items-center gap-2 font-mono text-[11px] tracking-widest text-brass uppercase">
            <Swords className="size-3.5" /> Max Bot challenge
          </div>
          <h1 className="font-display text-4xl leading-none font-extrabold tracking-tight sm:text-6xl">
            No handicaps. <span className="text-brass">No mercy.</span>
          </h1>
          <p className="mt-3 max-w-lg text-muted-foreground">
            Pick a side and a time budget. The bot always plays at full strength, then you can send the game straight
            into review.
          </p>

          <h2 className="mt-8 mb-2 text-sm font-semibold">Your side</h2>
          <Pills
            label="Your side"
            value={choice}
            onChange={setChoice}
            options={[
              { value: "w", label: "White", icon: <span className="text-base leading-none">♔</span> },
              { value: "b", label: "Black", icon: <span className="text-base leading-none">♚</span> },
              { value: "random", label: "Random", icon: <Dices className="size-4" /> },
            ]}
          />

          <h2 className="mt-7 mb-2 text-sm font-semibold">Strength</h2>
          <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Bot strength">
            {TIERS.map((t) => {
              const on = t.id === tier.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setTier(t)}
                  className={cn("relative rounded-2xl border p-4 text-left transition-colors", on ? "border-transparent" : "border-border hover:border-foreground/25")}
                >
                  {on && (
                    <motion.span
                      layoutId="tier-active"
                      className="absolute inset-0 rounded-2xl border border-brass bg-brass/10 shadow-[var(--glow-brass)]"
                      transition={{ type: "spring", stiffness: 400, damping: 32 }}
                    />
                  )}
                  <span className="relative block font-display text-lg font-bold">{t.name}</span>
                  <span className="relative mt-0.5 flex items-center gap-1.5 font-mono text-xs text-brass">
                    <Timer className="size-3" /> {t.time.toFixed(1)}s · d{t.depth}
                  </span>
                  <span className="relative mt-2 block text-xs text-muted-foreground">{t.blurb}</span>
                </button>
              );
            })}
          </div>
          <p className="mt-3 font-mono text-[11px] text-muted-foreground">
            {engineLabel} · Uncapped skill · MultiPV = 1
          </p>

          <button type="button" onClick={start} className={cn(cta("emerald", "lg"), "mt-8 w-full sm:w-auto")}>
            <Swords className="size-4" /> Start match
          </button>
        </SpotlightCard>
      </div>
    );
  }

  const pairs: [Ply | undefined, Ply | undefined][] = [];
  for (let i = 0; i < history.length; i += 2) pairs.push([history[i], history[i + 1]]);

  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_25rem] xl:grid-cols-[minmax(0,1fr)_31rem] 2xl:grid-cols-[minmax(0,1fr)_34rem]">
      <section aria-label="Match board">
        <div className="mx-auto w-full space-y-2 lg:mx-0" style={{ maxWidth: "min(100%, calc(100dvh - 9.5rem))" }}>
          {bar(orientation === "white" ? "b" : "w")}
          <div className="flex items-stretch gap-2">
            {peek && <EvalBar value={peekEval} orientation={orientation} />}
            <div className="relative min-w-0 grow">
              <ChessBoardView
                fen={shownFen}
                orientation={orientation}
                movable={phase === "playing" && live && turn === side ? side : "none"}
                onMove={(m: BoardMove) => push(m)}
                lastMove={lastMove}
              />
              {winKey > 0 && (
                <div key={winKey} className="pointer-events-none absolute top-1/2 left-1/2 size-24 -translate-x-1/2 -translate-y-1/2">
                  <Burst />
                </div>
              )}
            </div>
          </div>
          {bar(orientation === "white" ? "w" : "b")}
          <div className="flex items-center gap-2">
            <div className="min-w-0 grow">
              <MoveNavBar
                onFirst={() => setViewIdx(0)}
                onPrev={() => setViewIdx(Math.max(0, shownIdx - 1))}
                onNext={() => setViewIdx(shownIdx + 1 >= fens.length - 1 ? null : shownIdx + 1)}
                onLast={() => setViewIdx(null)}
                atStart={shownIdx <= 0}
                atEnd={live}
              />
            </div>
            <AnimatePresence>
              {!live && (
                <motion.button
                  type="button"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  onClick={() => setViewIdx(null)}
                  className="h-11 shrink-0 rounded-xl bg-emerald px-4 text-sm font-semibold text-primary-foreground shadow-[var(--glow-emerald)]"
                >
                  Return to live
                </motion.button>
              )}
            </AnimatePresence>
          </div>
        </div>
      </section>

      <aside aria-label="Match panel" className="glass flex min-w-0 flex-col gap-4 rounded-3xl p-4 lg:sticky lg:top-3 lg:h-[calc(100dvh-1.5rem)]">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 font-mono text-[10px] tracking-widest text-brass uppercase">
              <Bot className="size-3.5" /> {tier.name} · {tier.time.toFixed(1)}s · d{tier.depth}
            </div>
            <h1 className="truncate font-display text-2xl font-extrabold tracking-tight">You vs Max Bot</h1>
          </div>
          {wasRandom && (
            <motion.span
              initial={{ rotateY: 540, scale: 0.4, opacity: 0 }}
              animate={{ rotateY: 0, scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 120, damping: 14 }}
              className="flex shrink-0 items-center gap-1.5 rounded-full border border-brass/50 bg-brass/10 px-3 py-1 text-xs font-semibold text-brass"
            >
              <Dices className="size-3.5" /> Drew {side === "w" ? "White" : "Black"}
            </motion.span>
          )}
        </div>

        <AnimatePresence>
          {outcome && (
            <motion.div
              role="status"
              initial={{ opacity: 0, y: -8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              className={cn(
                "rounded-2xl border p-4",
                outcome.won ? "border-emerald/60 bg-emerald/10" : outcome.won === false ? "border-coral/50 bg-coral/10" : "border-border bg-foreground/5",
              )}
            >
              <div className="font-display text-xl font-bold">{outcome.title}</div>
              <p className="text-sm text-muted-foreground">
                {outcome.detail} <span className="font-mono text-foreground">{outcome.result}</span>
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {botCoachText && <CoachBubble text={botCoachText} />}

        <ol aria-label="Move history" className="min-h-32 grow overflow-y-auto rounded-2xl border border-border bg-background/40 p-2 lg:min-h-0">
          {pairs.length === 0 && <li className="p-3 text-sm text-muted-foreground">{side === "w" ? "Make your first move." : "The bot opens the game."}</li>}
          {pairs.map(([w, b], i) => (
            <li key={i} className="grid grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)] items-center gap-1 font-mono text-[13px]">
              <span className="text-right text-xs text-muted-foreground/70">{i + 1}.</span>
              {[w, b].map((m, k) => {
                const idx = i * 2 + k + 1;
                return m ? (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setViewIdx(idx === fens.length - 1 ? null : idx)}
                    aria-current={idx === shownIdx ? "step" : undefined}
                    className={cn("h-7 rounded-md px-2 text-left", idx === shownIdx ? "bg-emerald/15 font-bold text-foreground" : "text-muted-foreground hover:bg-foreground/5")}
                  >
                    {m.san}
                  </button>
                ) : (
                  <span key={k} />
                );
              })}
            </li>
          ))}
        </ol>

        <label className="grid cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border bg-foreground/[0.03] px-3 py-2 text-sm">
          <Eye className="size-4 text-muted-foreground" />
          <span className="min-w-0">
            Eval Peek
            {peek && <span className="ml-2 font-mono text-xs text-emerald">{formatEval(peekEval)}</span>}
          </span>
          <Switch aria-label="Eval Peek" checked={peek} onCheckedChange={setPeek} />
        </label>

        <label className="grid cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border bg-foreground/[0.03] px-3 py-2 text-sm">
          <Sparkles className="size-4 text-muted-foreground" />
          <span className="min-w-0">Coach reactions</span>
          <Switch
            aria-label="Coach reactions"
            checked={coachInBot}
            onCheckedChange={(v) => setSettings({ coachInBot: v })}
          />
        </label>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className={btn}
            disabled={phase !== "playing"}
            onClick={() =>
              finish({ title: "You resigned", detail: "The Max Bot takes the point.", result: side === "w" ? "0-1" : "1-0", won: false })
            }
          >
            <Flag className="size-4" /> Resign
          </button>
          <button
            type="button"
            className={btn}
            disabled={phase !== "playing" || drawChecking}
            onClick={async () => {
              if (history.length < 10) {
                toast("Play at least 5 full moves before offering a draw.");
                return;
              }
              setDrawChecking(true);
              try {
                const liveRes = await evaluatePositionLive(liveFen, {
                  depth: 12,
                  multiPv: 1,
                  movetimeMs: 400,
                });
                const ev = liveRes.eval ?? lastBotEval;
                const cp = ev.cp ?? 0;
                const botCp = side === "w" ? -cp : cp;
                const botMating =
                  ev.mate !== null && (side === "w" ? ev.mate < 0 : ev.mate > 0);
                if (!botMating && botCp <= 15) {
                  finish({
                    title: "Draw agreed",
                    detail: "Stockfish accepted your draw offer.",
                    result: "1/2-1/2",
                    won: null,
                  });
                } else {
                  toast("Stockfish declines the draw.");
                }
              } catch {
                toast("Stockfish declines the draw.");
              } finally {
                setDrawChecking(false);
              }
            }}
          >
            <Handshake className="size-4" /> {drawChecking ? "Evaluating..." : "Offer Draw"}
          </button>
          <button
            type="button"
            className={btn}
            disabled={history.length === 0}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(pgn());
                toast.success("PGN copied");
              } catch {
                toast.error("Couldn't copy. Your browser blocked clipboard access.");
              }
            }}
          >
            <Copy className="size-4" /> Copy PGN
          </button>
          <button type="button" className={btn} onClick={start}>
            <RotateCcw className="size-4" /> Rematch
          </button>
        </div>
        <button
          type="button"
          disabled={history.length < 2}
          className={cn(cta("emerald"), "w-full")}
          onClick={() => {
            if (analyzePgn(pgn())) void navigate({ to: "/analyze" });
          }}
        >
          <Sparkles className="size-4" /> Review This Game
        </button>
        <button type="button" className="text-xs text-muted-foreground underline-offset-4 hover:underline" onClick={() => setPhase("setup")}>
          Change side or strength
        </button>
      </aside>
    </div>
  );
}
