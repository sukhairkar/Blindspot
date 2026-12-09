export function GameListSkeleton() {
  return (
    <div className="space-y-2.5" aria-busy="true" aria-label="Loading games">
      {[0, 1, 2].map((idx) => (
        <div
          key={idx}
          className="rounded-xl bg-surface-elevated/70 border border-border-subtle p-3.5 animate-pulse"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-2 flex-1">
              <div className="h-3.5 w-44 rounded bg-surface-hover" />
              <div className="h-3 w-28 rounded bg-surface-hover/80" />
            </div>
            <div className="h-7 w-16 rounded-lg bg-surface-hover" />
          </div>
        </div>
      ))}
    </div>
  );
}
