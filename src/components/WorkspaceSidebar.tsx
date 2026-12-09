import {
  BarChart3,
  FlipVertical2,
  History,
  Keyboard,
  ListChecks,
  PlusCircle,
  Settings,
  Sparkles,
  Swords,
  X,
} from "lucide-react";
import type { RecentGameEntry, ReviewAs } from "../types";
import { useReviewStore } from "../store/useReviewStore";
import { BlindspotMark } from "../icons/CoachAvatar";

interface WorkspaceSidebarProps {
  recentGames: RecentGameEntry[];
  activeGameId: string;
  onSelectRecentGame: (id: string) => void;
  keyMomentsCount: number;
  currentKeyIndex: number;
}

const REVIEW_AS_OPTIONS: { value: ReviewAs; label: string }[] = [
  { value: "w", label: "White" },
  { value: "b", label: "Black" },
];

export function WorkspaceSidebar({
  recentGames,
  activeGameId,
  onSelectRecentGame,
  keyMomentsCount,
  currentKeyIndex,
}: WorkspaceSidebarProps) {
  const screen = useReviewStore((s) => s.screen);
  const reviewAs = useReviewStore((s) => s.reviewAs);
  const keyMomentsOnly = useReviewStore((s) => s.keyMomentsOnly);
  const mobileSidebarOpen = useReviewStore((s) => s.mobileSidebarOpen);

  const setScreen = useReviewStore((s) => s.setScreen);
  const setReviewAs = useReviewStore((s) => s.setReviewAs);
  const toggleKeyMomentsOnly = useReviewStore((s) => s.toggleKeyMomentsOnly);
  const flipBoard = useReviewStore((s) => s.flipBoard);
  const setSettingsOpen = useReviewStore((s) => s.setSettingsOpen);
  const setShortcutsOpen = useReviewStore((s) => s.setShortcutsOpen);
  const setMobileSidebarOpen = useReviewStore((s) => s.setMobileSidebarOpen);
  const setCurrentPly = useReviewStore((s) => s.setCurrentPly);

  const closeMobile = () => setMobileSidebarOpen(false);

  const sidebarBody = (
    <div className="flex flex-col h-full bg-surface border-r border-border-subtle select-none">
      {/* Brand header */}
      <div className="px-4 py-3.5 border-b border-border-subtle flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            setScreen("home");
            closeMobile();
          }}
          className="flex items-center gap-2.5 text-left hover:opacity-90 transition-opacity"
        >
          <BlindspotMark size={28} />
          <span className="font-display font-bold text-base tracking-tight text-ink-primary">
            Blindspot
          </span>
        </button>

        <button
          type="button"
          onClick={closeMobile}
          className="lg:hidden p-1.5 rounded-lg text-ink-secondary hover:text-ink-primary hover:bg-surface-elevated"
          aria-label="Close sidebar"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Primary navigation */}
      <div className="p-3 space-y-1 border-b border-border-subtle">
        <button
          type="button"
          onClick={() => {
            setScreen("home");
            closeMobile();
          }}
          className="w-full flex items-center gap-2.5 rounded-xl bg-accent hover:bg-accent-hover text-accent-ink font-semibold text-xs px-3 py-2.5 transition-colors mb-2"
        >
          <PlusCircle className="w-4 h-4 shrink-0" />
          <span>Analyze New Game</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setScreen("summary");
            closeMobile();
          }}
          aria-current={screen === "summary" ? "page" : undefined}
          className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
            screen === "summary"
              ? "bg-surface-elevated text-ink-primary border border-border-strong"
              : "text-ink-secondary hover:text-ink-primary hover:bg-surface-elevated/60"
          }`}
        >
          <BarChart3 className="w-4 h-4 text-accent shrink-0" />
          <span>Summary</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setScreen("review");
            closeMobile();
          }}
          aria-current={screen === "review" ? "page" : undefined}
          className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
            screen === "review"
              ? "bg-surface-elevated text-ink-primary border border-border-strong"
              : "text-ink-secondary hover:text-ink-primary hover:bg-surface-elevated/60"
          }`}
        >
          <ListChecks className="w-4 h-4 text-accent shrink-0" />
          <span>Move Review</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setScreen("bot");
            closeMobile();
          }}
          aria-current={screen === "bot" ? "page" : undefined}
          className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
            screen === "bot"
              ? "bg-surface-elevated text-ink-primary border border-brass/60"
              : "text-ink-secondary hover:text-ink-primary hover:bg-surface-elevated/60"
          }`}
        >
          <Swords className="w-4 h-4 text-brass shrink-0" />
          <span>Play Max Bot</span>
        </button>
      </div>

      {/* Quick Review Controls */}
      {screen !== "bot" && (
        <div className="p-3 space-y-2.5 border-b border-border-subtle">
        <div className="text-[11px] font-medium text-ink-muted px-1">
          Review Perspective
        </div>
        <div
          role="group"
          aria-label="Review as side"
          className="grid grid-cols-2 rounded-xl bg-canvas border border-border-subtle p-0.5"
        >
          {REVIEW_AS_OPTIONS.map((opt) => {
            const active = reviewAs === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setReviewAs(opt.value)}
                aria-pressed={active}
                className={`py-1.5 rounded-[10px] text-xs font-semibold transition-colors ${
                  active
                    ? "bg-accent text-accent-ink"
                    : "text-ink-secondary hover:text-ink-primary"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            const activeReview = recentGames.find((g) => g.id === activeGameId)?.review;
            toggleKeyMomentsOnly(activeReview?.moves);
          }}
          aria-pressed={keyMomentsOnly}
          className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold border transition-colors ${
            keyMomentsOnly
              ? "bg-brass/20 border-brass text-ink-primary"
              : "bg-surface-elevated/60 hover:bg-surface-hover border-border-subtle text-ink-secondary hover:text-ink-primary"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-brass shrink-0" />
            <span>Key moments</span>
          </span>
          {keyMomentsCount > 0 && (
            <span className="font-mono text-[11px] text-brass tabular-nums">
              {keyMomentsOnly && currentKeyIndex >= 0
                ? `${currentKeyIndex + 1}/${keyMomentsCount}`
                : keyMomentsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={flipBoard}
          className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium bg-surface-elevated/60 hover:bg-surface-hover border border-border-subtle text-ink-secondary hover:text-ink-primary transition-colors"
        >
          <FlipVertical2 className="w-3.5 h-3.5 shrink-0" />
          <span>Flip board</span>
          <kbd className="ml-auto font-mono text-[10px] text-ink-muted">F</kbd>
        </button>
        </div>
      )}

      {/* Recent Games History */}
      <div className="flex-1 min-h-0 flex flex-col p-3">
        <div className="flex items-center gap-1.5 px-1 mb-2 text-[11px] font-medium text-ink-muted">
          <History className="w-3.5 h-3.5" />
          <span>Recent Games</span>
        </div>

        <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5">
          {recentGames.map((entry) => {
            const isActive = entry.id === activeGameId;
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => {
                  onSelectRecentGame(entry.id);
                  setCurrentPly(0);
                  closeMobile();
                }}
                aria-current={isActive ? "true" : undefined}
                className={`w-full text-left rounded-xl px-2.5 py-2 border transition-colors ${
                  isActive
                    ? "bg-accent/14 border-accent/60 text-ink-primary"
                    : "bg-canvas/50 hover:bg-surface-elevated border-border-subtle text-ink-secondary hover:text-ink-primary"
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-xs font-semibold text-ink-primary truncate">
                    {entry.review.white.name} vs {entry.review.black.name}
                  </span>
                  <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-surface-elevated text-ink-primary shrink-0">
                    {entry.review.result}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 mt-1 text-[10px] text-ink-muted font-mono tabular-nums">
                  <span>
                    {entry.review.white.accuracy.toFixed(0)}% /{" "}
                    {entry.review.black.accuracy.toFixed(0)}%
                  </span>
                  <span className="truncate">{entry.createdAt}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom utilities */}
      <div className="p-3 border-t border-border-subtle grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => {
            setShortcutsOpen(true);
            closeMobile();
          }}
          className="flex items-center justify-center gap-1.5 rounded-xl bg-surface-elevated hover:bg-surface-hover border border-border-subtle py-2 text-xs font-medium text-ink-secondary hover:text-ink-primary transition-colors"
        >
          <Keyboard className="w-3.5 h-3.5" />
          <span>Keys</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setSettingsOpen(true);
            closeMobile();
          }}
          className="flex items-center justify-center gap-1.5 rounded-xl bg-surface-elevated hover:bg-surface-hover border border-border-subtle py-2 text-xs font-medium text-ink-secondary hover:text-ink-primary transition-colors"
        >
          <Settings className="w-3.5 h-3.5" />
          <span>Settings</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent left rail */}
      <aside
        aria-label="Workspace navigation and recent games"
        className="hidden lg:block w-[224px] xl:w-[244px] h-full shrink-0"
      >
        {sidebarBody}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-[2px]"
            onClick={closeMobile}
            aria-hidden="true"
          />
          <aside
            aria-label="Workspace navigation"
            className="relative z-10 w-72 max-w-[85vw] h-full shadow-[var(--shadow-popover)]"
          >
            {sidebarBody}
          </aside>
        </div>
      )}
    </>
  );
}
