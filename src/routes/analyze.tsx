import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { Cpu, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { cta, Emblem } from "@/components/fx";
import { useReview } from "@/data/useReview";
import { useApp } from "@/store/app";

export const Route = createFileRoute("/analyze")({
  head: () => ({
    meta: [
      { title: "Analyzing your game — Blindspot" },
      { name: "description", content: "Blindspot is analyzing your chess game move by move." },
      { property: "og:title", content: "Analyzing your game — Blindspot" },
      { property: "og:description", content: "Blindspot is analyzing your chess game move by move." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Analyze,
});

function Analyze() {
  const { status, progress, cancel, analyzeSample, error, review } = useReview();
  const settings = useApp((s) => s.settings);
  const navigate = useNavigate();

  const first = useRef(true);
  useEffect(() => {
    // Opening this page directly with nothing queued reviews the sample game.
    if (first.current && status === "idle") analyzeSample();
    first.current = false;
    if (status === "ready") void navigate({ to: "/review", search: { view: "summary" }, replace: true });
  }, [status, analyzeSample, navigate]);

  const total = progress.total || 1;
  const pct = Math.round((progress.done / total) * 100);
  const move = Math.max(1, Math.ceil(progress.done / 2));
  const moves = Math.ceil(total / 2);

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-6 py-12">
      <div aria-hidden className="ambient pointer-events-none absolute inset-0" />
      <div aria-hidden className="grain pointer-events-none absolute inset-0" />

      <div className="relative flex size-72 items-center justify-center sm:size-80">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            aria-hidden
            className="absolute inset-0 rounded-full border border-emerald/50"
            style={{ animation: `radar 2.7s ease-out ${i * 0.9}s infinite` }}
          />
        ))}
        <span aria-hidden className="absolute inset-6 rounded-full border border-dashed border-foreground/15" style={{ animation: "orbit 18s linear infinite" }}>
          <span className="absolute -top-1.5 left-1/2 size-3 -translate-x-1/2 rounded-full bg-emerald shadow-[var(--glow-emerald)]" />
        </span>
        <span aria-hidden className="absolute inset-16 rounded-full border border-foreground/10" style={{ animation: "orbit-rev 11s linear infinite" }}>
          <span className="absolute -bottom-1 left-1/2 size-2 -translate-x-1/2 rounded-full bg-brass shadow-[var(--glow-brass)]" />
        </span>
        <span
          aria-hidden
          className="absolute inset-6 rounded-full"
          style={{
            background: "conic-gradient(from 0deg, transparent 0 78%, color-mix(in oklab, var(--emerald) 45%, transparent))",
            animation: "orbit 2.4s linear infinite",
            mask: "radial-gradient(circle, transparent 38%, #000 39%)",
          }}
        />
        <motion.div animate={{ scale: [1, 1.07, 1] }} transition={{ duration: 1.8, repeat: Infinity }}>
          <Emblem size={88} />
        </motion.div>
      </div>

      <div className="relative mt-8 w-full max-w-md text-center">
        <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl" aria-live="polite">
          {status === "error" ? "Analysis stopped" : (
            <>
              Analyzing move <span className="text-emerald tabular-nums">{move}</span> of{" "}
              <span className="tabular-nums">{moves}</span>
            </>
          )}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {status === "error" ? error : "Finding the best moves, the turning points and what the coach should say."}
        </p>

        <div
          role="progressbar"
          aria-label="Analysis progress"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-7 h-3 overflow-hidden rounded-full border border-border bg-background/70"
        >
          <motion.div
            className="shimmer h-full rounded-full bg-emerald shadow-[var(--glow-emerald)]"
            initial={false}
            animate={{ width: `${pct}%` }}
            transition={{ ease: "easeOut", duration: 0.25 }}
          />
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <span className="flex h-10 items-center gap-2 rounded-full border border-border bg-foreground/5 px-4 font-mono text-xs text-muted-foreground">
            <Cpu className="size-3.5 text-emerald" /> Depth {settings.depth} · {settings.lines}{" "}
            {settings.lines === 1 ? "line" : "lines"}
          </span>
          <button
            type="button"
            className={cta("ghost")}
            onClick={() => {
              cancel();
              if (review) void navigate({ to: "/review", search: { view: "summary" } });
              else void navigate({ to: "/" });
            }}
          >
            <X className="size-4" /> Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
