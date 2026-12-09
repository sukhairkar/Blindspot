import { useEffect, useMemo } from "react";
import { Heart, Menu, Search } from "lucide-react";
import type { GameReview, RecentGameEntry } from "../types";
import { useReviewStore } from "../store/useReviewStore";
import { EvalBar } from "../components/EvalBar";
import { BoardView } from "../components/BoardView";
import { PlayerBar } from "../components/PlayerBar";
import { MoveList } from "../components/MoveList";
import { MoveNavBar } from "../components/MoveNavBar";
import { CoachPanel } from "../components/CoachPanel";
import { EngineLines } from "../components/EngineLines";
import { EvalGraph } from "../components/EvalGraph";
import { WorkspaceSidebar } from "../components/WorkspaceSidebar";
import { SummaryPanelContent } from "../components/SummaryPanelContent";
import { BlindspotMark } from "../icons/CoachAvatar";
import { STARTING_FEN, playMoveSound } from "../utils/chessHelpers";
import { buildLiveCacheKey, useLiveExploration } from "../hooks/useLiveExploration";

interface ReviewScreenProps {
  review: GameReview;
  recentGames: RecentGameEntry[];
  activeGameId: string;
  onSelectRecentGame: (id: string) => void;
}

export function ReviewScreen({
  review,
  recentGames,
  activeGameId,
  onSelectRecentGame,
}: ReviewScreenProps) {
  const screen = useReviewStore((s) => s.screen);
  const currentPly = useReviewStore((s) => s.currentPly);
  const boardOrientation = useReviewStore((s) => s.boardOrientation);
  const reviewAs = useReviewStore((s) => s.reviewAs);
  const keyMomentsOnly = useReviewStore((s) => s.keyMomentsOnly);
  const isAutoplay = useReviewStore((s) => s.isAutoplay);
  const savedReview = useReviewStore((s) => s.savedReview);
  const settings = useReviewStore((s) => s.settings);
  const settingsOpen = useReviewStore((s) => s.settingsOpen);
  const shortcutsOpen = useReviewStore((s) => s.shortcutsOpen);
  const previewMode = useReviewStore((s) => s.previewMode);
  const exploration = useReviewStore((s) => s.exploration);
  const livePositionCache = useReviewStore((s) => s.livePositionCache);
  const retryState = useReviewStore((s) => s.retryState);

  const setScreen = useReviewStore((s) => s.setScreen);
  const setCurrentPly = useReviewStore((s) => s.setCurrentPly);
  const stepMove = useReviewStore((s) => s.stepMove);
  const stepExploration = useReviewStore((s) => s.stepExploration);
  const exitExploration = useReviewStore((s) => s.exitExploration);
  const goFirst = useReviewStore((s) => s.goFirst);
  const goLast = useReviewStore((s) => s.goLast);
  const flipBoard = useReviewStore((s) => s.flipBoard);
  const toggleKeyMomentsOnly = useReviewStore((s) => s.toggleKeyMomentsOnly);
  const setAutoplay = useReviewStore((s) => s.setAutoplay);
  const toggleSavedReview = useReviewStore((s) => s.toggleSavedReview);
  const setShortcutsOpen = useReviewStore((s) => s.setShortcutsOpen);
  const setMobileSidebarOpen = useReviewStore((s) => s.setMobileSidebarOpen);
  const enterRetry = useReviewStore((s) => s.enterRetry);
  const exitRetry = useReviewStore((s) => s.exitRetry);
  const startBestPreview = useReviewStore((s) => s.startBestPreview);
  const clearPreview = useReviewStore((s) => s.clearPreview);

  const moves = review.moves;
  const currentMove = currentPly > 0 ? moves[currentPly - 1] : undefined;
  const isSummaryMode = screen === "summary";

  useLiveExploration();

  const filteredKeyMoments = useMemo(() => {
    return moves.filter((m) => m.isKeyMoment && m.color === reviewAs);
  }, [moves, reviewAs]);

  const currentKeyIndex = useMemo(() => {
    if (!currentMove) return -1;
    return filteredKeyMoments.findIndex((m) => m.ply === currentMove.ply);
  }, [filteredKeyMoments, currentMove]);

  const navigatePlyWithSound = (nextPly: number) => {
    const move = nextPly > 0 ? moves[nextPly - 1] : undefined;
    if (move) {
      playMoveSound(
        move.san.includes("x") ? "capture" : "move",
        settings.soundEnabled
      );
    }
    if (isSummaryMode) {
      setScreen("review");
    }
    setCurrentPly(nextPly);
  };

  const stepWithSound = (delta: -1 | 1) => {
    const before = useReviewStore.getState().currentPly;
    stepMove(delta, moves);
    const after = useReviewStore.getState().currentPly;
    if (after !== before && after > 0) {
      const m = moves[after - 1];
      playMoveSound(
        m?.san.includes("x") ? "capture" : "move",
        settings.soundEnabled
      );
    }
  };

  // Autoplay loop
  useEffect(() => {
    if (!isAutoplay) return;
    const timer = window.setInterval(() => {
      const state = useReviewStore.getState();
      if (state.currentPly >= moves.length) {
        state.setAutoplay(false);
        return;
      }
      state.stepMove(1, moves);
      const nextPly = useReviewStore.getState().currentPly;
      if (nextPly > 0) {
        const m = moves[nextPly - 1];
        playMoveSound(
          m?.san.includes("x") ? "capture" : "move",
          state.settings.soundEnabled
        );
      }
      if (nextPly >= moves.length) {
        state.setAutoplay(false);
      }
    }, 950);
    return () => window.clearInterval(timer);
  }, [isAutoplay, moves]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (settingsOpen || shortcutsOpen) {
        return;
      }

      if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        setAutoplay(false);
        if (exploration) stepExploration(-1);
        else stepWithSound(-1);
      } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        setAutoplay(false);
        if (exploration) stepExploration(1);
        else stepWithSound(1);
      } else if (e.key === "Home") {
        e.preventDefault();
        goFirst();
      } else if (e.key === "End") {
        e.preventDefault();
        goLast(moves.length);
      } else if (e.key === " ") {
        e.preventDefault();
        setAutoplay(!isAutoplay);
      } else if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        flipBoard();
      } else if (e.key === "k" || e.key === "K") {
        e.preventDefault();
        toggleKeyMomentsOnly(moves);
      } else if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        if (currentMove) {
          if (retryState.active) exitRetry();
          else enterRetry();
        }
      } else if (e.key === "b" || e.key === "B") {
        e.preventDefault();
        if (currentMove) {
          if (previewMode?.type === "best") clearPreview();
          else startBestPreview();
        }
      } else if (e.key === "?") {
        e.preventDefault();
        setShortcutsOpen(true);
      } else if (e.key === "Escape") {
        if (retryState.active) exitRetry();
        else if (exploration) exitExploration();
        else if (previewMode) clearPreview();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const topSide = boardOrientation === "white" ? "b" : "w";
  const bottomSide = boardOrientation === "white" ? "w" : "b";
  const topPlayer = topSide === "w" ? review.white : review.black;
  const bottomPlayer = bottomSide === "w" ? review.white : review.black;

  const baseSideToMove: "w" | "b" = currentMove
    ? currentMove.color === "w"
      ? "b"
      : "w"
    : "w";
  const activeExpMoveSide = exploration?.moves[exploration.stepIndex]?.fenAfter
    ?.split(" ")[1];
  const sideToMove: "w" | "b" =
    activeExpMoveSide === "b" || activeExpMoveSide === "w"
      ? activeExpMoveSide
      : baseSideToMove;

  const activeExpMove = exploration
    ? exploration.moves[exploration.stepIndex]
    : undefined;
  const startCacheKey = buildLiveCacheKey(
    STARTING_FEN,
    settings.depth,
    Math.max(3, settings.multiPv)
  );
  const startEval = livePositionCache[startCacheKey]?.eval;

  let activeEval: { cp: number | null; mate: number | null } = currentMove
    ? currentMove.evalAfter
    : startEval ?? { cp: 20, mate: null };

  if (activeExpMove) {
    activeEval = activeExpMove.eval ?? exploration?.baseEval ?? activeEval;
  } else if (previewMode?.type === "line" && currentMove) {
    const previewFen = previewMode.fens[previewMode.stepIndex];
    const previewLive = previewFen
      ? livePositionCache[
          buildLiveCacheKey(
            previewFen,
            settings.depth,
            Math.max(3, settings.multiPv)
          )
        ]
      : undefined;
    const lineEval = currentMove.lines[previewMode.lineIndex];
    activeEval =
      previewLive?.eval ??
      (lineEval
        ? { cp: lineEval.evalCp, mate: lineEval.mate }
        : activeEval);
  } else if (previewMode?.type === "best" && currentMove?.lines[0]) {
    activeEval = {
      cp: currentMove.lines[0].evalCp,
      mate: currentMove.lines[0].mate,
    };
  }

  const evalCp = activeEval.cp;
  const evalMate = activeEval.mate;

  const canGoPrev = exploration
    ? true
    : keyMomentsOnly
      ? filteredKeyMoments.length > 0 && currentPly > filteredKeyMoments[0].ply
      : currentPly > 0;
  const canGoNext = exploration
    ? exploration.stepIndex < exploration.moves.length - 1
    : keyMomentsOnly
      ? filteredKeyMoments.length > 0 &&
        currentPly < filteredKeyMoments[filteredKeyMoments.length - 1].ply
      : currentPly < moves.length;

  const navProps = {
    canGoPrev,
    canGoNext,
    canGoFirst: exploration ? true : currentPly > 0,
    canGoLast: exploration
      ? exploration.stepIndex < exploration.moves.length - 1
      : currentPly < moves.length,
    isAutoplay,
    onFirst: () => {
      if (exploration) exitExploration();
      else goFirst();
    },
    onPrev: () => {
      setAutoplay(false);
      if (exploration) stepExploration(-1);
      else stepWithSound(-1);
    },
    onToggleAutoplay: () => setAutoplay(!isAutoplay),
    onNext: () => {
      setAutoplay(false);
      if (exploration) stepExploration(1);
      else stepWithSound(1);
    },
    onLast: () => {
      if (exploration) {
        useReviewStore
          .getState()
          .jumpExploration(exploration.moves.length - 1);
      } else {
        goLast(moves.length);
      }
    },
    onFlip: flipBoard,
  };

  return (
    <div className="min-h-dvh lg:h-dvh flex flex-col lg:flex-row lg:overflow-hidden bg-canvas">
      {/* Mobile top bar */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between gap-2 px-3 py-2.5 bg-surface/95 backdrop-blur-md border-b border-border-subtle">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(true)}
            aria-label="Open navigation menu"
            className="p-2 rounded-xl bg-surface-elevated border border-border-subtle text-ink-primary"
          >
            <Menu className="w-4 h-4" />
          </button>
          <BlindspotMark size={24} />
          <span className="text-xs font-semibold text-ink-primary truncate">
            {review.white.name} vs {review.black.name}
          </span>
        </div>

        <div className="inline-flex rounded-xl bg-canvas border border-border-subtle p-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setScreen("summary")}
            className={`px-2.5 py-1 rounded-[10px] text-xs font-semibold transition-colors ${
              isSummaryMode
                ? "bg-accent text-accent-ink"
                : "text-ink-secondary hover:text-ink-primary"
            }`}
          >
            Summary
          </button>
          <button
            type="button"
            onClick={() => setScreen("review")}
            className={`px-2.5 py-1 rounded-[10px] text-xs font-semibold transition-colors ${
              !isSummaryMode
                ? "bg-accent text-accent-ink"
                : "text-ink-secondary hover:text-ink-primary"
            }`}
          >
            Review
          </button>
        </div>
      </header>

      {/* Left Column: Persistent Nav + Quick Filters + Recent Games */}
      <WorkspaceSidebar
        recentGames={recentGames}
        activeGameId={activeGameId}
        onSelectRecentGame={onSelectRecentGame}
        keyMomentsCount={filteredKeyMoments.length}
        currentKeyIndex={currentKeyIndex}
      />

      {/* Center Column: Full-height Giant Chessboard + Eval Bar + Player Bars + Controls */}
      <main
        aria-label="Chessboard workspace"
        className="flex-1 min-w-0 flex flex-col items-center justify-center px-3 pt-3 pb-4 lg:px-6 lg:py-3"
      >
        <div
          className="w-full flex flex-col gap-2 mx-auto"
          style={{ maxWidth: "min(100%, calc(100dvh - 196px + 38px))" }}
        >
          <PlayerBar
            player={topPlayer}
            side={topSide}
            isTurn={sideToMove === topSide}
            isHighlighted={reviewAs === topSide}
          />

          <div className="flex items-stretch gap-2 sm:gap-2.5">
            <EvalBar
              cp={evalCp}
              mate={evalMate}
              orientation={boardOrientation}
            />
            <BoardView moves={moves} />
          </div>

          <PlayerBar
            player={bottomPlayer}
            side={bottomSide}
            isTurn={sideToMove === bottomSide}
            isHighlighted={reviewAs === bottomSide}
          />

          <MoveNavBar {...navProps} />
        </div>
      </main>

      {/* Right Column: Full-height Summary / Review Panel */}
      <aside
        aria-label={isSummaryMode ? "Game Review summary" : "Analysis and coach panel"}
        className="w-full lg:w-[420px] xl:w-[460px] 2xl:w-[490px] lg:h-full shrink-0 bg-surface border-t lg:border-t-0 lg:border-l border-border-subtle flex flex-col pb-20 lg:pb-0"
      >
        {/* Right Panel Header matching Game Review / Review Tabs */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-border-subtle bg-surface-elevated/45 shrink-0">
          <button
            type="button"
            onClick={toggleSavedReview}
            aria-label={savedReview ? "Remove saved review" : "Save game review"}
            aria-pressed={savedReview}
            className={`p-2 rounded-xl transition-colors ${
              savedReview
                ? "text-cls-miss bg-cls-miss/15"
                : "text-ink-secondary hover:text-ink-primary hover:bg-surface-hover"
            }`}
          >
            <Heart className={`w-4 h-4 ${savedReview ? "fill-current" : ""}`} />
          </button>

          <div
            role="tablist"
            aria-label="Review panel mode"
            className="inline-flex rounded-xl bg-canvas border border-border-subtle p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={isSummaryMode}
              onClick={() => setScreen("summary")}
              className={`px-3.5 py-1.5 rounded-[10px] text-xs font-bold transition-colors ${
                isSummaryMode
                  ? "bg-surface-elevated text-ink-primary"
                  : "text-ink-secondary hover:text-ink-primary"
              }`}
            >
              Game Review
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={!isSummaryMode}
              onClick={() => setScreen("review")}
              className={`px-3.5 py-1.5 rounded-[10px] text-xs font-bold transition-colors ${
                !isSummaryMode
                  ? "bg-surface-elevated text-ink-primary"
                  : "text-ink-secondary hover:text-ink-primary"
              }`}
            >
              Moves &amp; Coach
            </button>
          </div>

          <button
            type="button"
            onClick={() => setScreen("home")}
            aria-label="Analyze another game"
            title="Analyze another game"
            className="p-2 rounded-xl text-ink-secondary hover:text-ink-primary hover:bg-surface-hover transition-colors"
          >
            <Search className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Right Panel Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {isSummaryMode ? (
            <SummaryPanelContent
              review={review}
              onJumpToMove={navigatePlyWithSound}
              onStartReview={() => {
                setScreen("review");
                setCurrentPly(moves.length > 0 ? 1 : 0);
              }}
            />
          ) : (
            <>
              {keyMomentsOnly && filteredKeyMoments.length > 0 && (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-brass/12 border border-brass/40 px-3 py-2 text-xs">
                  <span className="font-semibold text-ink-primary">
                    Key moment{" "}
                    <span className="font-mono text-brass tabular-nums">
                      {currentKeyIndex >= 0 ? currentKeyIndex + 1 : 1} of{" "}
                      {filteredKeyMoments.length}
                    </span>
                  </span>
                  <span className="text-ink-muted">
                    Steps {reviewAs === "w" ? "White" : "Black"} turning points
                  </span>
                </div>
              )}

              <CoachPanel
                moves={moves}
                coachSummary={review.coachSummary}
                onNextMove={() => {
                  exitRetry();
                  stepWithSound(1);
                }}
              />

              <EngineLines move={currentMove} />

              <MoveList
                moves={moves}
                currentPly={currentPly}
                keyMomentsOnly={keyMomentsOnly}
                reviewAs={reviewAs}
                onSelectPly={navigatePlyWithSound}
              />

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-ink-muted px-0.5">
                  <span>Evaluation timeline</span>
                  <span>Click a dot to jump</span>
                </div>
                <EvalGraph
                  moves={moves}
                  currentPly={currentPly}
                  onSelectPly={navigatePlyWithSound}
                  height={96}
                />
              </div>
            </>
          )}
        </div>
      </aside>

      {/* Sticky mobile bottom move controls */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-canvas/95 backdrop-blur-md border-t border-border-subtle px-3 py-2">
        <div className="max-w-lg mx-auto">
          <MoveNavBar {...navProps} compact />
        </div>
      </div>
    </div>
  );
}
