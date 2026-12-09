import { useEffect, useRef, useCallback } from "react";
import { useReview } from "./data/useReview";
import { useReviewStore } from "./store/useReviewStore";
import { disposeReviewEngine } from "./state/reviewService";
import { HomeScreen } from "./screens/HomeScreen";
import { AnalyzingScreen } from "./screens/AnalyzingScreen";
import { ReviewScreen } from "./screens/ReviewScreen";
import { BotChallengeScreen } from "./screens/BotChallengeScreen";
import { SettingsDrawer } from "./components/SettingsDrawer";
import { SettingsModal } from "./components/SettingsModal";
import { ShortcutsModal } from "./components/ShortcutsModal";
import { ToastContainer } from "./components/ToastContainer";

export function App() {
  const {
    review,
    recentGames,
    activeGameId,
    selectRecentGame,
    validatePgn,
    loadReviewForPgn,
  } = useReview();
  const screen = useReviewStore((s) => s.screen);
  const settings = useReviewStore((s) => s.settings);
  const setScreen = useReviewStore((s) => s.setScreen);
  const setCurrentPly = useReviewStore((s) => s.setCurrentPly);
  const setAnalysisProgress = useReviewStore((s) => s.setAnalysisProgress);
  const setErrorBanner = useReviewStore((s) => s.setErrorBanner);
  const addToast = useReviewStore((s) => s.addToast);

  const abortControllerRef = useRef<AbortController | null>(null);

  const cancelInFlightAnalysis = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      cancelInFlightAnalysis();
      disposeReviewEngine();
    };
  }, [cancelInFlightAnalysis]);

  const handleStartAnalysis = useCallback(
    (pgn: string, sourceLabel: string) => {
      const check = validatePgn(pgn);
      if (!check.valid) {
        setErrorBanner({
          title: "Invalid PGN",
          message: check.error ?? "Unable to parse this game.",
        });
        addToast("Could not parse PGN", "error");
        return;
      }

      setErrorBanner(null);
      cancelInFlightAnalysis();

      const controller = new AbortController();
      abortControllerRef.current = controller;

      const totalPlies = Math.max(1, check.totalPlies);
      setAnalysisProgress({ currentMove: 0, totalMoves: totalPlies, sourceLabel });
      setScreen("analyzing");

      loadReviewForPgn(pgn, {
        depth: settings.depth,
        multiPv: settings.multiPv,
        signal: controller.signal,
        sourceLabel,
        onProgress: (p) => {
          setAnalysisProgress({
            currentMove: p.currentMove,
            totalMoves: Math.max(1, p.totalMoves),
            sourceLabel,
          });
        },
      })
        .then(() => {
          if (controller.signal.aborted) return;
          abortControllerRef.current = null;
          setCurrentPly(0);
          setScreen("summary");
        })
        .catch((err) => {
          if (controller.signal.aborted) return;
          if (err instanceof Error && err.name === "AbortError") return;
          abortControllerRef.current = null;
          const message =
            err instanceof Error ? err.message : "Engine analysis failed.";
          setErrorBanner({
            title: "Analysis failed",
            message,
          });
          addToast("Analysis failed", "error");
          setScreen("home");
        });
    },
    [
      validatePgn,
      setErrorBanner,
      addToast,
      cancelInFlightAnalysis,
      setAnalysisProgress,
      setScreen,
      loadReviewForPgn,
      settings.depth,
      settings.multiPv,
      setCurrentPly,
    ]
  );

  const handleCancelAnalysis = useCallback(() => {
    cancelInFlightAnalysis();
    setScreen("home");
    addToast("Analysis cancelled", "info");
  }, [cancelInFlightAnalysis, setScreen, addToast]);

  return (
    <>
      <div key={screen === "summary" || screen === "review" ? "workspace" : screen} className="animate-screen-enter">
        {screen === "home" && <HomeScreen onStartAnalysis={handleStartAnalysis} />}
        {screen === "analyzing" && (
          <AnalyzingScreen onCancel={handleCancelAnalysis} />
        )}
        {(screen === "summary" || screen === "review") && (
          <ReviewScreen
            review={review}
            recentGames={recentGames}
            activeGameId={activeGameId}
            onSelectRecentGame={selectRecentGame}
          />
        )}
        {screen === "bot" && (
          <BotChallengeScreen
            recentGames={recentGames}
            activeGameId={activeGameId}
            onSelectRecentGame={(id) => {
              selectRecentGame(id);
              setCurrentPly(0);
              setScreen("summary");
            }}
            onReviewGame={handleStartAnalysis}
          />
        )}
      </div>

      <SettingsDrawer />
      <SettingsModal />
      <ShortcutsModal />
      <ToastContainer />
    </>
  );
}

export default App;
