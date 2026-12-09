import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense, useEffect } from "react";
import { Shell } from "@/components/workspace/Shell";
import { useReview } from "@/data/useReview";

const ReviewWorkspace = lazy(() =>
  import("@/components/workspace/ReviewWorkspace").then((m) => ({
    default: m.ReviewWorkspace,
  }))
);

export const Route = createFileRoute("/review")({
  validateSearch: (search: Record<string, unknown>): { view?: "summary" | "moves" } => {
    const v = search["view"];
    return v === "summary" || v === "moves" ? { view: v } : {};
  },
  component: Review,
});

function Review() {
  const { view = "summary" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { review, reviewId, status, analyzeSample } = useReview();

  useEffect(() => {
    if (review) return;
    if (status === "idle") analyzeSample();
    void navigate({ to: "/analyze", replace: true });
  }, [review, status, analyzeSample, navigate]);

  return (
    <Shell active={view}>
      {review ? (
        <Suspense
          fallback={
            <div
              className="h-[70dvh] animate-pulse rounded-3xl border border-border bg-foreground/5"
              aria-label="Loading review"
            />
          }
        >
          <ReviewWorkspace
            key={reviewId}
            review={review}
            view={view}
            onView={(v) => void navigate({ to: ".", search: { view: v }, replace: true })}
          />
        </Suspense>
      ) : (
        <div
          className="h-[70dvh] animate-pulse rounded-3xl border border-border bg-foreground/5"
          aria-label="Loading review"
        />
      )}
    </Shell>
  );
}
