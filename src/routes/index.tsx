import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { Bot, Check, Play, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import portrait from "@/assets/fischer-portrait.jpg.asset.json";
import { COACH_LIST, getCoach } from "@/coach/coaches";
import { ClassificationBadge } from "@/components/ClassificationBadge";
import { AsciiCanvas } from "@/components/fx/AsciiCanvas";
import { cta, Emblem, SpotlightCard, Wordmark } from "@/components/fx";
import { ImportWorkbench } from "@/components/home/ImportWorkbench";
import { OrbitShowcase, PhotoShowcase } from "@/components/home/Showcase";
import { useReview } from "@/data/useReview";
import { CLASSIFICATION_META, CLASSIFICATION_ORDER } from "@/lib/classification";
import { cn } from "@/lib/utils";
import { useApp } from "@/store/app";
import type { Classification } from "@/types";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Blindspot — See the move you didn't" },
      {
        name: "description",
        content: "Import a chess game from PGN, Chess.com or Lichess and get a move-by-move review, or challenge the Max Bot.",
      },
      { property: "og:title", content: "Blindspot — See the move you didn't" },
      {
        property: "og:description",
        content: "Move-by-move chess game review with coach notes, key moments, retry mode and a max-strength bot.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const CHIP_TEXT: Record<Classification, string> = {
  brilliant: "A sacrifice or deep idea that is hard to find and clearly best.",
  great: "The one move that keeps or wins the advantage.",
  best: "Exactly what the engine would play.",
  excellent: "Almost as good as the best move.",
  good: "Solid. Gives up very little.",
  book: "Known opening theory.",
  inaccuracy: "Slightly off. A better move was available.",
  mistake: "Hands the opponent a real advantage.",
  miss: "A chance to punish an error went unused.",
  blunder: "Loses material or the game.",
};

const HEADLINE = ["See", "the", "move", "you", "didn't."];

function Index() {
  const navigate = useNavigate();
  const { analyzeSample } = useReview();
  const settings = useApp((s) => s.settings);
  const openSettings = useApp((s) => s.setSettingsOpen);
  const coachId = useApp((s) => s.coachId);
  const setCoachId = useApp((s) => s.setCoachId);
  const openCoachPicker = useApp((s) => s.setCoachPickerOpen);
  const activeCoach = getCoach(coachId);
  const [chip, setChip] = useState<Classification>("brilliant");

  return (
    <div className="relative min-h-dvh overflow-x-clip">
      {/* living backdrop: the photo as a glyph field, under glows, vignette and grain */}
      <div aria-hidden className="pointer-events-none fixed inset-0">
        <div className="absolute inset-0 opacity-25">
          <AsciiCanvas src={portrait.url} cell={11} global />
        </div>
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_10%,var(--background)_82%)]" />
        <div className="ambient absolute inset-0" />
        <div className="grain absolute inset-0" />
      </div>

      <div className="relative mx-auto flex max-w-7xl flex-col gap-4 px-4 pt-4 pb-10 sm:px-6 sm:pt-6">
        <header className="glass grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-full py-2 pr-2 pl-3">
          <Link to="/" className="flex min-w-0 items-center gap-2.5" aria-label="Blindspot home">
            <Emblem />
            <Wordmark className="truncate" />
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openCoachPicker(true)}
              aria-label={`Active coach: ${activeCoach.name}. Click to switch`}
              className="flex h-10 items-center gap-2 rounded-full border border-border bg-foreground/5 pr-3 pl-1.5 text-xs font-semibold transition-colors hover:border-foreground/30"
            >
              <img
                src={activeCoach.avatarUrl}
                alt={activeCoach.name}
                className="size-7 rounded-full border object-cover"
                style={{ borderColor: activeCoach.accent }}
              />
              <span className="hidden sm:inline">{activeCoach.name}</span>
            </button>
            <button
              type="button"
              onClick={() => openSettings(true)}
              aria-label={`Engine settings: depth ${settings.depth}, ${settings.lines} lines`}
              className="hidden h-10 items-center gap-2 rounded-full border border-border bg-foreground/5 px-4 font-mono text-xs text-muted-foreground transition-colors hover:text-foreground sm:flex"
            >
              <SlidersHorizontal className="size-3.5" />
              Depth {settings.depth} · {settings.lines} {settings.lines === 1 ? "line" : "lines"}
            </button>
            <Link to="/play" className={cn(cta("brass"), "h-10")}>
              <Bot className="size-4" /> Play Max Bot
            </Link>
          </div>
        </header>

        <main className="grid gap-4 lg:grid-cols-12">
          <SpotlightCard className="p-6 sm:p-10 lg:col-span-7">
            <div className="flex h-full flex-col">
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-6 inline-flex w-fit items-center gap-2 rounded-full border border-emerald/30 bg-emerald/10 px-3 py-1 font-mono text-[11px] tracking-widest text-emerald uppercase"
              >
                <span className="size-1.5 animate-pulse rounded-full bg-emerald" /> Game review + Max Bot
              </motion.div>
              <h1 className="font-display text-[clamp(3rem,9vw,6.5rem)] leading-[0.88] font-extrabold tracking-[-0.045em]">
                {HEADLINE.map((w, i) => (
                  <span key={w} className="mr-[0.2em] inline-block overflow-hidden pb-[0.1em] align-bottom">
                    <motion.span
                      className={cn("inline-block", i >= 3 && "text-emerald")}
                      initial={{ y: "110%", rotate: 6 }}
                      animate={{ y: 0, rotate: 0 }}
                      transition={{ delay: 0.08 + i * 0.07, type: "spring", stiffness: 180, damping: 20 }}
                    >
                      {w}
                    </motion.span>
                  </span>
                ))}
              </h1>
              <motion.p
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
                className="mt-5 max-w-xl text-base text-muted-foreground sm:text-lg"
              >
                Blindspot walks through every move of your game, marks the turning points and lets you replay them
                until the better move sticks.
              </motion.p>
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.62 }}
                className="mt-7 flex flex-wrap items-center gap-3"
              >
                <button
                  type="button"
                  className={cta("emerald", "lg")}
                  onClick={() => {
                    analyzeSample();
                    void navigate({ to: "/analyze" });
                  }}
                >
                  <Play className="size-4 fill-current" /> Review sample game
                </button>
                <Link to="/play" className={cta("brass", "lg")}>
                  <Bot className="size-5" /> Challenge Max Bot
                </Link>
                <button type="button" className={cta("ghost", "lg")} onClick={() => openSettings(true)}>
                  <SlidersHorizontal className="size-4" /> Engine options
                </button>
              </motion.div>

              <div className="mt-6">
                <div className="mb-2 font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
                  Review Coach
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {COACH_LIST.map((c) => {
                    const selected = c.id === coachId;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setCoachId(c.id)}
                        className={cn(
                          "group grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-2xl border p-2.5 text-left transition-all",
                          selected
                            ? "bg-foreground/[0.06]"
                            : "border-border bg-background/40 hover:border-foreground/30",
                        )}
                        style={
                          selected
                            ? { borderColor: c.accent, boxShadow: `0 0 24px -10px ${c.accent}` }
                            : undefined
                        }
                      >
                        <img
                          src={c.avatarUrl}
                          alt={c.name}
                          className="size-12 shrink-0 rounded-xl border object-cover"
                          style={{ borderColor: `${c.accent}88` }}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="font-display text-sm font-bold">{c.name}</span>
                            {selected && (
                              <span
                                className="inline-flex size-4 items-center justify-center rounded-full text-background"
                                style={{ background: c.accent }}
                              >
                                <Check className="size-2.5" />
                              </span>
                            )}
                          </div>
                          <div className="truncate text-[11px] text-muted-foreground">{c.role}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-auto pt-9">
                <div className="flex flex-wrap gap-2" role="group" aria-label="Move classifications">
                  {CLASSIFICATION_ORDER.map((c, i) => {
                    const meta = CLASSIFICATION_META[c];
                    const on = chip === c;
                    return (
                      <motion.button
                        key={c}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setChip(c)}
                        onMouseEnter={() => setChip(c)}
                        initial={{ opacity: 0, scale: 0.6 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.75 + i * 0.04, type: "spring", stiffness: 400, damping: 22 }}
                        whileHover={{ y: -3 }}
                        className="flex items-center gap-1.5 rounded-full border bg-background/50 py-1 pr-3 pl-1 text-xs font-medium transition-shadow"
                        style={{
                          borderColor: on ? meta.color : "var(--border)",
                          boxShadow: on ? `0 0 24px -4px ${meta.color}` : "none",
                        }}
                      >
                        <ClassificationBadge type={c} size={22} />
                        {meta.label}
                      </motion.button>
                    );
                  })}
                </div>
                <div className="mt-3 h-5 text-sm text-muted-foreground">
                  <AnimatePresence mode="wait">
                    <motion.p
                      key={chip}
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.15 }}
                    >
                      <span className="font-semibold text-foreground">{CLASSIFICATION_META[chip].label}:</span>{" "}
                      {CHIP_TEXT[chip]}
                    </motion.p>
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </SpotlightCard>

          <div className="lg:col-span-5">
            <ImportWorkbench />
          </div>

          <div className="lg:col-span-7">
            <OrbitShowcase />
          </div>
          <div className="lg:col-span-5">
            <PhotoShowcase />
          </div>
        </main>
      </div>
    </div>
  );
}
