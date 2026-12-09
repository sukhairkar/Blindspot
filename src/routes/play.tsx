import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { Shell } from "@/components/workspace/Shell";

const PlayArena = lazy(() =>
  import("@/components/play/PlayArena").then((m) => ({
    default: m.PlayArena,
  }))
);

export const Route = createFileRoute("/play")({
  component: Play,
});

function Play() {
  return (
    <Shell active="play">
      <Suspense
        fallback={
          <div
            className="h-[70dvh] animate-pulse rounded-3xl border border-border bg-foreground/5"
            aria-label="Loading bot arena"
          />
        }
      >
        <PlayArena />
      </Suspense>
    </Shell>
  );
}
