"use client";

import { useEffect, useState, type CSSProperties } from "react";
import {
  type LucideIcon,
  Palette,
  Rocket,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";

const spotlightOrbitKeyframes = `
@keyframes spotlight-orbit {
  0% {
    transform: rotate(var(--angle, 0deg)) translateY(var(--radius, 140px))
      rotate(calc(var(--angle, 0deg) * -1));
  }
  100% {
    transform: rotate(calc(var(--angle, 0deg) + 360deg))
      translateY(var(--radius, 140px))
      rotate(calc(var(--angle, 0deg) * -1 - 360deg));
  }
}
`;

export type OrbitFeature = {
  IconComponent: LucideIcon;
  title: string;
  description: string;
};

const DEFAULT_FEATURES: OrbitFeature[] = [
  {
    IconComponent: Zap,
    title: "Fast",
    description: "Optimized rendering keeps every interaction instant.",
  },
  {
    IconComponent: ShieldCheck,
    title: "Secure",
    description: "Built-in guards protect data at every layer.",
  },
  {
    IconComponent: Palette,
    title: "Themable",
    description: "Swap tokens once, restyle the entire interface.",
  },
  {
    IconComponent: Rocket,
    title: "Scalable",
    description: "Grows from a prototype to a production workload.",
  },
  {
    IconComponent: Sparkles,
    title: "Delightful",
    description: "Small, purposeful motion makes the UI feel alive.",
  },
];

const DEFAULT_RADIUS = 140;
const DEFAULT_DURATION = 26;
const DEFAULT_CYCLE_MS = 2600;

export interface OrbitingCirclesSpotlightProps {
  features?: OrbitFeature[];
  radius?: number;
  duration?: number;
  cycleMs?: number;
  className?: string;
}

export default function OrbitingCirclesSpotlightDemo({
  features = DEFAULT_FEATURES,
  radius = DEFAULT_RADIUS,
  duration = DEFAULT_DURATION,
  cycleMs = DEFAULT_CYCLE_MS,
  className,
}: OrbitingCirclesSpotlightProps) {
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (features.length <= 1) return;
    const timer = setInterval(() => {
      setActive((prev) => (prev + 1) % features.length);
    }, cycleMs);
    return () => clearInterval(timer);
  }, [features.length, cycleMs]);

  const safeIndex = features.length > 0 ? active % features.length : 0;
  const activeFeature = features[safeIndex];

  if (!activeFeature) return null;

  return (
    <div
      className={cn(
        "relative flex min-h-96 w-full items-center justify-center overflow-hidden",
        className
      )}
    >
      <style>{spotlightOrbitKeyframes}</style>

      <svg
        xmlns="http://www.w3.org/2000/svg"
        className="pointer-events-none absolute inset-0 size-full"
        aria-hidden="true"
      >
        <circle
          className="stroke-white/10 stroke-1"
          cx="50%"
          cy="50%"
          r={radius}
          fill="none"
        />
      </svg>

      <div className="relative z-10 flex w-44 flex-col items-center gap-1.5 text-center">
        {features.map((feature, index) => (
          <div
            key={feature.title}
            className={cn(
              "absolute flex flex-col items-center gap-1.5 transition-all duration-700 ease-in-out",
              index === safeIndex
                ? "scale-100 opacity-100 delay-150"
                : "scale-95 opacity-0 pointer-events-none"
            )}
          >
            <span className="flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md">
              <feature.IconComponent className="size-5" />
            </span>
            <p className="text-sm font-semibold text-foreground">
              {feature.title}
            </p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {feature.description}
            </p>
          </div>
        ))}

        <div className="invisible flex flex-col items-center gap-1.5" aria-hidden="true">
          <span className="flex size-11 items-center justify-center rounded-full">
            <activeFeature.IconComponent className="size-5" />
          </span>
          <p className="text-sm font-semibold">{activeFeature.title}</p>
          <p className="text-xs">{activeFeature.description}</p>
        </div>
      </div>

      {features.map((feature, index) => {
        const angle = (360 / features.length) * index;
        const isActive = index === safeIndex;
        return (
          <div
            key={feature.title}
            style={
              {
                "--angle": `${angle}deg`,
                "--radius": `${radius}px`,
                position: "absolute",
                animation: `spotlight-orbit ${duration}s linear 0s infinite normal`,
              } as CSSProperties
            }
          >
            <button
              type="button"
              onClick={() => setActive(index)}
              aria-label={`Highlight ${feature.title}`}
              aria-pressed={isActive}
              className={cn(
                "flex size-11 items-center justify-center rounded-full border bg-background transition-all duration-500 cursor-pointer",
                isActive
                  ? "scale-110 border-primary text-primary ring-4 ring-primary/15"
                  : "border-border text-muted-foreground hover:text-foreground hover:border-border-strong"
              )}
            >
              <feature.IconComponent className="size-5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
