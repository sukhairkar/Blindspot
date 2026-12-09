import { AnimatePresence, motion } from "framer-motion";
import { Gauge, GitBranch, MessageSquareText, RotateCcw, Zap } from "lucide-react";
import { useState } from "react";
import portrait from "@/assets/fischer-portrait.jpg.asset.json";
import { AsciiCanvas } from "@/components/fx/AsciiCanvas";
import { Emblem, Pills, SpotlightCard } from "@/components/fx";
import { cn } from "@/lib/utils";

const FEATURES = [
  { id: "eval", icon: Gauge, title: "Instant Eval", text: "A live bar shows who is ahead after every move, and by how much.", ring: 0, angle: 20 },
  { id: "key", icon: Zap, title: "Key Moments", text: "Jump straight to the handful of moves that actually decided the game.", ring: 0, angle: 140 },
  { id: "coach", icon: MessageSquareText, title: "Coach Notes", text: "Plain-language notes explain why a move worked or where it went wrong.", ring: 0, angle: 260 },
  { id: "retry", icon: RotateCcw, title: "Move Retry", text: "Rewind to a mistake and try again until you find the stronger move.", ring: 1, angle: 80 },
  { id: "lines", icon: GitBranch, title: "Engine Lines", text: "See the top candidate moves and play them out on the board.", ring: 1, angle: 250 },
] as const;

export function OrbitShowcase() {
  const [active, setActive] = useState<(typeof FEATURES)[number]["id"]>("eval");
  const current = FEATURES.find((f) => f.id === active) ?? FEATURES[0];
  return (
    <SpotlightCard tone="cyan" className="h-full p-5 sm:p-6">
      <div className="grid h-full items-center gap-6 md:grid-cols-[minmax(0,19rem)_minmax(0,1fr)]">
        <div className="relative mx-auto aspect-square w-full max-w-[19rem]">
          {[0, 1].map((ring) => (
            <div
              key={ring}
              className={cn("absolute rounded-full border border-dashed border-foreground/15", ring === 0 ? "inset-0" : "inset-[21%]")}
              style={{ animation: `${ring === 0 ? "orbit" : "orbit-rev"} ${ring === 0 ? 46 : 34}s linear infinite` }}
            >
              {FEATURES.filter((f) => f.ring === ring).map((f) => {
                const on = f.id === active;
                return (
                  <div key={f.id} className="absolute inset-0" style={{ transform: `rotate(${f.angle}deg)` }}>
                    <div
                      className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2"
                      style={{ animation: `${ring === 0 ? "orbit-rev" : "orbit"} ${ring === 0 ? 46 : 34}s linear infinite` }}
                    >
                      <button
                        type="button"
                        aria-label={f.title}
                        aria-pressed={on}
                        onClick={() => setActive(f.id)}
                        style={{ transform: `rotate(${-f.angle}deg)` }}
                        className={cn(
                          "flex size-11 items-center justify-center rounded-2xl border backdrop-blur-md transition-all hover:scale-110",
                          on
                            ? "border-emerald bg-emerald text-primary-foreground shadow-[var(--glow-emerald)]"
                            : "border-border bg-surface/90 text-foreground hover:border-emerald/60",
                        )}
                      >
                        <f.icon className="size-5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
          <div className="absolute inset-[34%] flex items-center justify-center rounded-full border border-border bg-background/80 shadow-[var(--glow-emerald)]">
            <AnimatePresence mode="wait">
              <motion.div
                key={current.id}
                initial={{ scale: 0.5, opacity: 0, rotate: -30 }}
                animate={{ scale: 1, opacity: 1, rotate: 0 }}
                exit={{ scale: 0.5, opacity: 0, rotate: 30 }}
                transition={{ type: "spring", stiffness: 380, damping: 22 }}
                className="text-emerald"
              >
                <current.icon className="size-9" />
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        <div className="min-w-0">
          <div className="mb-1 font-mono text-[10px] tracking-widest text-muted-foreground uppercase">What you get</div>
          <AnimatePresence mode="wait">
            <motion.div
              key={current.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="min-h-24"
            >
              <h3 className="font-display text-3xl font-extrabold tracking-tight">{current.title}</h3>
              <p className="mt-2 max-w-sm text-sm text-muted-foreground">{current.text}</p>
            </motion.div>
          </AnimatePresence>
          <div className="mt-4 flex flex-wrap gap-2">
            {FEATURES.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setActive(f.id)}
                className={cn(
                  "relative rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                  f.id === active ? "border-transparent text-primary-foreground" : "border-border text-muted-foreground hover:text-foreground",
                )}
              >
                {f.id === active && (
                  <motion.span
                    layoutId="orbit-chip"
                    className="absolute inset-0 rounded-full bg-emerald"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
                <span className="relative">{f.title}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </SpotlightCard>
  );
}

export function PhotoShowcase() {
  const [mode, setMode] = useState<"matrix" | "photo">("matrix");
  const [sweep, setSweep] = useState(0);
  return (
    <SpotlightCard tone="brass" className="h-full overflow-hidden p-0">
      <div className="relative h-full min-h-[22rem] overflow-hidden rounded-[inherit] bg-background">
        <AnimatePresence initial={false}>
          {mode === "matrix" ? (
            <motion.div
              key="matrix"
              className="absolute inset-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.6 }}
            >
              <AsciiCanvas src={portrait.url} cell={7} label="Bobby Fischer sitting on the floor against a wall, rendered in glowing text characters" />
            </motion.div>
          ) : (
            <motion.img
              key="photo"
              src={portrait.url}
              alt="Bobby Fischer sitting on the floor against a wall, holding a paper cup"
              loading="lazy"
              className="absolute inset-0 size-full object-cover grayscale"
              initial={{ opacity: 0, scale: 1.04 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.6 }}
            />
          )}
        </AnimatePresence>
        {sweep > 0 && <div key={sweep} aria-hidden className="scanline pointer-events-none absolute inset-x-0 top-0 h-1/6" />}
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-linear-to-t from-background via-transparent to-background/50" />
        <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-2 rounded-full border border-border bg-background/70 py-1 pr-3 pl-1 backdrop-blur-md">
            <Emblem size={22} animated={false} />
            <span className="font-mono text-[10px] tracking-widest uppercase">Spotlight</span>
          </div>
          <Pills
            label="Photo treatment"
            size="sm"
            value={mode}
            onChange={(m) => {
              setMode(m);
              setSweep((s) => s + 1);
            }}
            className="bg-background/70 backdrop-blur-md"
            options={[
              { value: "matrix", label: "Matrix ASCII" },
              { value: "photo", label: "Original Photo" },
            ]}
          />
        </div>
        <div className="absolute inset-x-0 bottom-0 p-5">
          <p className="font-display text-2xl leading-tight font-extrabold tracking-tight">
            “All that matters on the chessboard is good moves.”
          </p>
          <p className="mt-1 text-sm text-muted-foreground">Bobby Fischer · move your cursor over the picture</p>
        </div>
      </div>
    </SpotlightCard>
  );
}
