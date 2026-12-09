import { animate, motion, useInView, useReducedMotion } from "framer-motion";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Glass card that lights up under the cursor, on its surface and along its border. */
export function SpotlightCard({
  children,
  className,
  tone = "emerald",
  beam = false,
}: {
  children: ReactNode;
  className?: string;
  tone?: "emerald" | "brass" | "cyan";
  beam?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const color = tone === "brass" ? "var(--brass)" : tone === "cyan" ? "var(--cyan)" : "var(--emerald)";
  return (
    <div
      ref={ref}
      onPointerMove={(e) => {
        const el = ref.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        el.style.setProperty("--mx", `${e.clientX - r.left}px`);
        el.style.setProperty("--my", `${e.clientY - r.top}px`);
      }}
      style={{ ["--spot" as string]: color, ["--beam-color" as string]: color }}
      className={cn("group/spot glass relative rounded-3xl", beam && "beam", className)}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-500 group-hover/spot:opacity-100"
        style={{
          background:
            "radial-gradient(420px circle at var(--mx, 50%) var(--my, 50%), color-mix(in oklab, var(--spot) 13%, transparent), transparent 65%)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-[inherit] p-px opacity-0 transition-opacity duration-500 group-hover/spot:opacity-100"
        style={{
          background:
            "radial-gradient(260px circle at var(--mx, 50%) var(--my, 50%), color-mix(in oklab, var(--spot) 85%, transparent), transparent 70%)",
          mask: "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
          maskComposite: "exclude",
        }}
      />
      <div className="relative z-[1] h-full">{children}</div>
    </div>
  );
}

/** Class names for the primary call-to-action look, usable on buttons and links. */
export function cta(variant: "emerald" | "brass" | "ghost" = "emerald", size: "md" | "lg" = "md") {
  return cn(
    "relative inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-semibold tracking-tight transition-transform duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-45",
    size === "lg" ? "h-13 px-7 text-base" : "h-11 px-5 text-sm",
    variant === "emerald" &&
      "shimmer bg-emerald text-primary-foreground shadow-[var(--glow-emerald)]",
    variant === "brass" &&
      "beam bg-brass/12 text-brass shadow-[var(--glow-brass)] [--beam-color:var(--brass)] [--beam-speed:3.5s]",
    variant === "ghost" && "border border-border bg-foreground/5 text-foreground hover:bg-foreground/10",
  );
}

/** Segmented control whose active pill slides with a spring. */
export function Pills<T extends string>({
  options,
  value,
  onChange,
  label,
  size = "md",
  className,
}: {
  options: { value: T; label: ReactNode; icon?: ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const id = useId();
  return (
    <div
      role="tablist"
      aria-label={label}
      className={cn(
        "inline-flex max-w-full gap-1 overflow-x-auto rounded-full border border-border bg-background/60 p-1",
        className,
      )}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "relative flex shrink-0 grow items-center justify-center gap-1.5 rounded-full font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-ring",
              size === "sm" ? "h-7 px-3 text-xs" : "h-9 px-4 text-sm",
              active ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {active && (
              <motion.span
                layoutId={`pill-${id}`}
                className="absolute inset-0 rounded-full bg-emerald shadow-[var(--glow-emerald)]"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
              />
            )}
            <span className="relative z-[1] flex items-center gap-1.5">
              {o.icon}
              {o.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Number that counts up from zero when it scrolls into view. */
export function CountUp({
  value,
  decimals = 0,
  suffix = "",
  className,
}: {
  value: number;
  decimals?: number;
  suffix?: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!inView) return;
    if (reduced) {
      setShown(value);
      return;
    }
    const c = animate(0, value, { duration: 1.3, ease: [0.16, 1, 0.3, 1], onUpdate: setShown });
    return () => c.stop();
  }, [inView, value, reduced]);
  return (
    <span ref={ref} className={cn("tabular-nums", className)} aria-label={`${value.toFixed(decimals)}${suffix}`}>
      {shown.toFixed(decimals)}
      {suffix}
    </span>
  );
}

/** Emerald ring + particle burst. Remount with a new `key` to replay. */
export function Burst({ className }: { className?: string }) {
  const parts = Array.from({ length: 12 }, (_, i) => i);
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 z-30", className)}>
      <motion.span
        className="absolute inset-0 rounded-full border-2 border-emerald"
        initial={{ scale: 0.3, opacity: 0.9 }}
        animate={{ scale: 3.4, opacity: 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
      />
      <motion.span
        className="absolute inset-0 rounded-full border border-emerald"
        initial={{ scale: 0.3, opacity: 0.7 }}
        animate={{ scale: 2.2, opacity: 0 }}
        transition={{ duration: 0.6, ease: "easeOut", delay: 0.08 }}
      />
      {parts.map((i) => {
        const a = (i / parts.length) * Math.PI * 2;
        return (
          <motion.span
            key={i}
            className="absolute top-1/2 left-1/2 size-1.5 rounded-full bg-emerald"
            initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
            animate={{ x: Math.cos(a) * 90, y: Math.sin(a) * 90, opacity: 0, scale: 0.3 }}
            transition={{ duration: 0.75, ease: "easeOut" }}
          />
        );
      })}
    </div>
  );
}

/** Blindspot mark: a board square with an eye whose pupil is the blind spot. */
export function Emblem({ size = 36, animated = true }: { size?: number; animated?: boolean }) {
  return (
    <span className="relative inline-flex shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden>
        <rect x="1" y="1" width="38" height="38" rx="11" fill="var(--surface)" stroke="var(--border)" />
        <path d="M20 1h8a11 11 0 0 1 11 11v8H20Z" fill="var(--emerald)" opacity=".16" />
        <path d="M1 20h19v19h-8A11 11 0 0 1 1 28Z" fill="var(--emerald)" opacity=".16" />
        <path
          d="M6 20c3.6-5.6 8.4-8.4 14-8.4S30.4 14.4 34 20c-3.6 5.6-8.4 8.4-14 8.400S9.6 25.6 6 20Z"
          fill="none"
          stroke="var(--ivory)"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <circle cx="20" cy="20" r="4.6" fill="var(--emerald)" />
        <circle cx="26.5" cy="13.5" r="2" fill="var(--brass)" />
      </svg>
      {animated && (
        <motion.span
          aria-hidden
          className="absolute inset-0 rounded-[28%] border border-emerald/60"
          animate={{ scale: [1, 1.35], opacity: [0.7, 0] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: "easeOut" }}
        />
      )}
    </span>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("font-display text-xl font-extrabold tracking-tight", className)}>
      Blind<span className="text-emerald">spot</span>
    </span>
  );
}
