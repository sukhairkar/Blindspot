import { useState, useRef, type ChangeEvent, type FormEvent } from "react";
import {
  FileText,
  Upload,
  Search,
  SlidersHorizontal,
  AlertTriangle,
  Play,
  Sparkles,
  Clock,
  Zap,
  Target,
  MessageSquare,
  RotateCcw,
  Cpu,
  Swords,
} from "lucide-react";
import { useReviewStore } from "../store/useReviewStore";
import { SAMPLE_PGN } from "../mock/sampleGames";
import {
  importChessComGames,
  importLichessGames,
} from "../state/reviewService";
import type { ImportTab } from "../types";
import type { RemoteGameSummary } from "../types/backend";
import { BlindspotMark } from "../icons/CoachAvatar";
import { ClassificationIcon } from "../icons/ClassificationIcon";
import { GameListSkeleton } from "../components/SkeletonCard";
import OrbitingCircles03, {
  type OrbitFeature,
} from "@/components/ui/orbiting-circles-03";
import { AsciiArtCanvas } from "@/components/ui/AsciiArtCanvas";

const BLINDSPOT_ORBIT_FEATURES: OrbitFeature[] = [
  {
    IconComponent: Zap,
    title: "Instant Eval",
    description: "Follow every centipawn swing from opening book to endgame.",
  },
  {
    IconComponent: Target,
    title: "Key Moments",
    description: "Jump straight to critical blunders, misses, and brilliant shots.",
  },
  {
    IconComponent: MessageSquare,
    title: "Coach Notes",
    description: "Plain-language takeaways explaining why a move slipped.",
  },
  {
    IconComponent: RotateCcw,
    title: "Move Retry",
    description: "Replay missed tactics on the board until the best move clicks.",
  },
  {
    IconComponent: Cpu,
    title: "Engine Lines",
    description: "Preview top continuations move-by-move without losing your place.",
  },
];

interface HomeScreenProps {
  onStartAnalysis: (pgn: string, sourceLabel: string) => void;
}

const TABS: { id: ImportTab; label: string }[] = [
  { id: "pgn", label: "Paste PGN" },
  { id: "chesscom", label: "Chess.com username" },
  { id: "lichess", label: "Lichess username" },
  { id: "upload", label: "Upload .pgn" },
];

export function HomeScreen({ onStartAnalysis }: HomeScreenProps) {
  const importTab = useReviewStore((s) => s.importTab);
  const setImportTab = useReviewStore((s) => s.setImportTab);
  const setScreen = useReviewStore((s) => s.setScreen);
  const settings = useReviewStore((s) => s.settings);
  const setSettingsDrawerOpen = useReviewStore((s) => s.setSettingsDrawerOpen);
  const errorBanner = useReviewStore((s) => s.errorBanner);
  const setErrorBanner = useReviewStore((s) => s.setErrorBanner);

  const [pgnText, setPgnText] = useState(SAMPLE_PGN);
  const [chessComUser, setChessComUser] = useState("");
  const [lichessUser, setLichessUser] = useState("");
  const [remoteGames, setRemoteGames] = useState<RemoteGameSummary[] | null>(
    null
  );
  const [isSearchingGames, setIsSearchingGames] = useState(false);
  const [hasSearchedOnce, setHasSearchedOnce] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [showOriginalArt, setShowOriginalArt] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleTabSwitch = (tab: ImportTab) => {
    setImportTab(tab);
    setRemoteGames(null);
    setHasSearchedOnce(false);
  };

  const handleAnalyzePgnSubmit = (e: FormEvent) => {
    e.preventDefault();
    onStartAnalysis(pgnText, "Pasted PGN");
  };

  const handleUsernameSearch = async (
    e: FormEvent,
    platform: "chesscom" | "lichess"
  ) => {
    e.preventDefault();
    setErrorBanner(null);
    const query = platform === "chesscom" ? chessComUser : lichessUser;
    if (!query.trim()) {
      setErrorBanner({
        title: "Username required",
        message: `Enter a ${platform === "chesscom" ? "Chess.com" : "Lichess"} handle to fetch recent games.`,
      });
      return;
    }

    setIsSearchingGames(true);
    setHasSearchedOnce(true);
    try {
      const results =
        platform === "chesscom"
          ? await importChessComGames(query, 20)
          : await importLichessGames(query, 20);
      setRemoteGames(results);
      if (results.length === 0) {
        setErrorBanner({
          title: "No games found",
          message: `No recent standard games were found for "${query.trim()}".`,
        });
      }
    } catch (err) {
      setRemoteGames([]);
      setErrorBanner({
        title: "Lookup failed",
        message:
          err instanceof Error
            ? err.message
            : `Unable to fetch games for "${query.trim()}".`,
      });
    } finally {
      setIsSearchingGames(false);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorBanner(null);
    setUploadedFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === "string" ? reader.result : "";
      onStartAnalysis(text, file.name);
    };
    reader.onerror = () => {
      setErrorBanner({
        title: "Could not read file",
        message: "Select a valid plain-text .pgn file and try again.",
      });
    };
    reader.readAsText(file);
  };

  return (
    <div className="relative min-h-dvh flex flex-col">
      {/* Full-screen ambient Matrix ASCII backdrop */}
      <div
        className="fixed inset-0 z-0 pointer-events-none overflow-hidden"
        aria-hidden="true"
      >
        <AsciiArtCanvas
          src="/images/fischer.jpg"
          alt="Ambient Matrix ASCII portrait background"
          fillViewport
          focusX={0.35}
          focusY={0.48}
          photoUnderlay={0.28}
          glyphOpacity={0.85}
          className="opacity-70"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-canvas/65 via-canvas/35 to-canvas/45" />
        <div className="absolute inset-0 bg-gradient-to-b from-canvas/40 via-transparent to-canvas/60" />
      </div>

      {/* Top utility header */}
      <header className="relative z-10 w-full max-w-[1640px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16 pt-5 pb-2 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <BlindspotMark size={34} />
          <span className="font-display font-bold text-xl tracking-tight text-ink-primary">
            Blindspot
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setScreen("bot")}
            className="inline-flex items-center gap-2 rounded-xl bg-brass/18 hover:bg-brass/28 border border-brass/50 px-3.5 py-2 text-xs font-semibold text-ink-primary transition-colors"
          >
            <Swords className="w-3.5 h-3.5 text-brass" />
            <span>Play Max Bot</span>
          </button>

          <button
            type="button"
            onClick={() => setSettingsDrawerOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-surface/65 backdrop-blur-md border border-white/10 hover:border-border-strong px-3.5 py-2 text-xs font-medium text-ink-secondary hover:text-ink-primary transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-accent" />
            <span>
              Depth {settings.depth} · {settings.multiPv}{" "}
              {settings.multiPv === 1 ? "line" : "lines"}
            </span>
          </button>
        </div>
      </header>

      {/* Main content */}
      <main className="relative z-10 flex-1 w-full max-w-[1640px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16 py-6 sm:py-10 space-y-8 lg:space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
        {/* Left Hero Column */}
        <section className="lg:col-span-5 space-y-6 rounded-2xl bg-canvas/55 backdrop-blur-md border border-white/10 p-6 sm:p-8 shadow-[var(--shadow-card)]">
          <div className="space-y-4">
            <h1 className="font-display font-extrabold text-3xl sm:text-4xl lg:text-[2.65rem] leading-[1.12] tracking-tight text-ink-primary">
              Spot every turning point you missed on the board.
            </h1>
            <p className="text-base text-ink-secondary leading-relaxed max-w-[46ch]">
              Step through move-by-move evaluations, inspect coach explanations for critical slips, and replay your blindspots until the winning tactic sticks.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onStartAnalysis(SAMPLE_PGN, "Featured Italian Game")}
              className="inline-flex items-center gap-2.5 rounded-xl bg-accent hover:bg-accent-hover active:bg-accent-active text-accent-ink font-semibold text-sm px-5 py-3 shadow-[var(--shadow-card)] transition-colors"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Review sample game</span>
            </button>
            <button
              type="button"
              onClick={() => setScreen("bot")}
              className="inline-flex items-center gap-2 rounded-xl bg-brass/20 hover:bg-brass/30 border border-brass/55 text-ink-primary font-semibold text-sm px-4 py-3 transition-colors"
            >
              <Swords className="w-4 h-4 text-brass" />
              <span>Challenge Max Bot</span>
            </button>
            <button
              type="button"
              onClick={() => setSettingsDrawerOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-surface/65 backdrop-blur-md hover:bg-surface-elevated/80 border border-white/10 text-ink-primary font-medium text-sm px-4 py-3 transition-colors"
            >
              <SlidersHorizontal className="w-4 h-4 text-ink-secondary" />
              <span>Engine options</span>
            </button>
          </div>

          {/* Compact classification legend preview */}
          <div className="pt-2 border-t border-border-subtle/70">
            <p className="text-xs text-ink-muted mb-3">
              Ten-tier move breakdown included in every review
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              {(
                [
                  ["brilliant", "Brilliant"],
                  ["great", "Great"],
                  ["best", "Best"],
                  ["inaccuracy", "Inaccuracy"],
                  ["mistake", "Mistake"],
                  ["miss", "Miss"],
                  ["blunder", "Blunder"],
                ] as const
              ).map(([cls, label]) => (
                <div
                  key={cls}
                  className="inline-flex items-center gap-1.5 rounded-full bg-surface/65 backdrop-blur-md border border-white/10 px-2.5 py-1 text-xs text-ink-secondary"
                >
                  <ClassificationIcon classification={cls} size={15} decorative />
                  <span>{label}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Right Import Workbench Card */}
        <section
          aria-label="Import chess game"
          className="lg:col-span-7 rounded-2xl bg-surface/58 backdrop-blur-md border border-white/10 shadow-[var(--shadow-card)] overflow-hidden"
        >
          {/* Tabs */}
          <div
            role="tablist"
            aria-label="Game import methods"
            className="grid grid-cols-2 sm:grid-cols-4 border-b border-border-subtle bg-surface-elevated/50"
          >
            {TABS.map((tab) => {
              const active = importTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => handleTabSwitch(tab.id)}
                  className={`px-3 py-3.5 text-xs sm:text-sm font-medium border-b-2 transition-colors text-center ${
                    active
                      ? "border-accent text-ink-primary bg-surface"
                      : "border-transparent text-ink-secondary hover:text-ink-primary hover:bg-surface-elevated/60"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="p-5 sm:p-6 space-y-4">
            {/* Error banner */}
            {errorBanner && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-xl bg-cls-blunder/12 border border-cls-blunder/40 px-4 py-3 text-sm"
              >
                <AlertTriangle className="w-4 h-4 text-cls-blunder shrink-0 mt-0.5" />
                <div className="flex-1">
                  <div className="font-semibold text-ink-primary">
                    {errorBanner.title}
                  </div>
                  <p className="text-xs text-ink-secondary mt-0.5 leading-relaxed">
                    {errorBanner.message}
                  </p>
                </div>
              </div>
            )}

            {/* Tab 1: Paste PGN */}
            {importTab === "pgn" && (
              <form onSubmit={handleAnalyzePgnSubmit} className="space-y-4">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="pgn-textarea"
                    className="text-sm font-medium text-ink-primary flex items-center gap-2"
                  >
                    <FileText className="w-4 h-4 text-accent" />
                    <span>Game PGN</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setErrorBanner(null);
                        setPgnText(SAMPLE_PGN);
                      }}
                      className="text-xs text-accent hover:text-accent-hover font-medium"
                    >
                      Load sample PGN
                    </button>
                    <span className="text-border-strong">/</span>
                    <button
                      type="button"
                      onClick={() => {
                        setErrorBanner(null);
                        setPgnText("");
                      }}
                      className="text-xs text-ink-muted hover:text-ink-primary"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <textarea
                  id="pgn-textarea"
                  value={pgnText}
                  onChange={(e) => {
                    setPgnText(e.target.value);
                    if (errorBanner) setErrorBanner(null);
                  }}
                  rows={8}
                  spellCheck={false}
                  placeholder='[White "Player 1"]&#10;[Black "Player 2"]&#10;&#10;1. e4 e5 2. Nf3 Nc6 3. Bc4 ...'
                  className="w-full rounded-xl bg-canvas border border-border-subtle focus:border-accent px-3.5 py-3 font-mono text-xs leading-relaxed text-ink-primary placeholder:text-ink-muted resize-y transition-colors"
                />

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs text-ink-muted">
                    Runs locally with mock review data until Stockfish WASM is attached.
                  </p>
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent hover:bg-accent-hover active:bg-accent-active text-accent-ink font-semibold text-sm px-6 py-2.5 transition-colors shrink-0"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Analyze</span>
                  </button>
                </div>
              </form>
            )}

            {/* Tab 2 & 3: Chess.com / Lichess username */}
            {(importTab === "chesscom" || importTab === "lichess") && (
              <div className="space-y-4">
                <form
                  onSubmit={(e) => handleUsernameSearch(e, importTab)}
                  className="flex flex-col sm:flex-row gap-2.5"
                >
                  <label htmlFor="username-input" className="sr-only">
                    {importTab === "chesscom"
                      ? "Chess.com username"
                      : "Lichess username"}
                  </label>
                  <input
                    id="username-input"
                    type="text"
                    value={importTab === "chesscom" ? chessComUser : lichessUser}
                    onChange={(e) => {
                      if (importTab === "chesscom") setChessComUser(e.target.value);
                      else setLichessUser(e.target.value);
                      if (errorBanner) setErrorBanner(null);
                    }}
                    placeholder={
                      importTab === "chesscom"
                        ? "Enter Chess.com username (e.g. hikaru)"
                        : "Enter Lichess username (e.g. DrNykterstein)"
                    }
                    className="flex-1 rounded-xl bg-canvas border border-border-subtle focus:border-accent px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-muted transition-colors"
                  />
                  <button
                    type="submit"
                    disabled={isSearchingGames}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent hover:bg-accent-hover disabled:opacity-60 text-accent-ink font-semibold text-sm px-5 py-2.5 transition-colors"
                  >
                    <Search className="w-4 h-4" />
                    <span>Find games</span>
                  </button>
                </form>

                {isSearchingGames ? (
                  <GameListSkeleton />
                ) : remoteGames && remoteGames.length > 0 ? (
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {remoteGames.map((game) => (
                      <button
                        key={game.id}
                        type="button"
                        onClick={() =>
                          onStartAnalysis(
                            game.pgn,
                            `${game.white.name} vs ${game.black.name}`
                          )
                        }
                        className="w-full text-left rounded-xl bg-surface-elevated hover:bg-surface-hover border border-border-subtle hover:border-accent/60 p-3.5 transition-colors group"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-ink-primary truncate">
                              {game.white.name}{" "}
                              {game.white.rating !== undefined && (
                                <span className="text-ink-muted font-mono text-xs">
                                  ({game.white.rating})
                                </span>
                              )}{" "}
                              <span className="text-ink-muted font-normal">vs</span>{" "}
                              {game.black.name}{" "}
                              {game.black.rating !== undefined && (
                                <span className="text-ink-muted font-mono text-xs">
                                  ({game.black.rating})
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-secondary mt-1">
                              {game.opening && <span>{game.opening}</span>}
                              <span className="inline-flex items-center gap-1 text-ink-muted">
                                <Clock className="w-3 h-3" />
                                {game.timeControl}
                              </span>
                              <span className="text-ink-muted">{game.date}</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2.5 shrink-0">
                            <span className="font-mono text-xs font-semibold px-2 py-1 rounded-md bg-canvas text-ink-primary border border-border-subtle tabular-nums">
                              {game.result}
                            </span>
                            <span className="text-xs font-semibold text-accent group-hover:underline">
                              Analyze
                            </span>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                ) : !hasSearchedOnce ? (
                  <div className="rounded-xl border border-dashed border-border-strong bg-canvas/50 p-6 text-center space-y-1.5">
                    <p className="text-sm font-medium text-ink-primary">
                      Fetch recent{" "}
                      {importTab === "chesscom" ? "Chess.com" : "Lichess"} matches
                    </p>
                    <p className="text-xs text-ink-muted">
                      Search a username above to pick a recent game to review.
                    </p>
                  </div>
                ) : null}
              </div>
            )}

            {/* Tab 4: Upload .pgn */}
            {importTab === "upload" && (
              <div className="space-y-4">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pgn,text/plain"
                  onChange={handleFileChange}
                  className="sr-only"
                  id="pgn-file-input"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full rounded-2xl border-2 border-dashed border-border-strong hover:border-accent bg-canvas/60 hover:bg-surface-elevated/60 p-8 text-center transition-colors cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-xl bg-surface-elevated border border-border-subtle flex items-center justify-center mx-auto mb-3">
                    <Upload className="w-5 h-5 text-accent" />
                  </div>
                  <div className="text-sm font-semibold text-ink-primary">
                    {uploadedFileName
                      ? `Selected: ${uploadedFileName}`
                      : "Choose a .pgn file from your device"}
                  </div>
                  <p className="text-xs text-ink-muted mt-1">
                    Standard single-game PGN files are validated immediately before review.
                  </p>
                </button>
              </div>
            )}
          </div>
        </section>
        </div>

        {/* Bottom Row: Interactive Feature Spotlight + Bobby Fischer Matrix ASCII Portrait */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-stretch">
          <section
            aria-label="Review capabilities"
            className="lg:col-span-6 rounded-2xl bg-surface/65 backdrop-blur-md border border-white/10 px-6 py-7 sm:px-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-center shadow-[var(--shadow-card)]"
          >
            <div className="md:col-span-5 space-y-3">
              <h2 className="font-display font-bold text-2xl tracking-tight text-ink-primary">
                Built for focused post-game study.
              </h2>
              <p className="text-sm text-ink-secondary leading-relaxed">
                Every imported game flows from a quick summary graph into an interactive board where you can test lines and retry key decisions.
              </p>
              <p className="text-xs text-ink-muted">
                Click any icon on the ring to inspect that review step.
              </p>
            </div>

            <div className="md:col-span-7 flex items-center justify-center">
              <OrbitingCircles03
                features={BLINDSPOT_ORBIT_FEATURES}
                radius={122}
              />
            </div>
          </section>

          <section
            aria-label="Bobby Fischer Matrix ASCII showcase"
            className="lg:col-span-6 rounded-2xl bg-surface/65 backdrop-blur-md border border-white/10 p-4 sm:p-5 flex flex-col justify-between gap-3 shadow-[var(--shadow-card)]"
          >
            <div className="relative flex-1 overflow-hidden rounded-xl border border-white/10 bg-canvas min-h-[260px]">
              <AsciiArtCanvas
                src="/images/fischer.jpg"
                alt="Bobby Fischer resting below a chalkboard rendered in Matrix ASCII style"
                showOriginal={showOriginalArt}
                photoUnderlay={0.58}
                glyphOpacity={0.76}
                className="h-full w-full object-cover border-0 rounded-none"
              />
              <button
                type="button"
                onClick={() => setShowOriginalArt((prev) => !prev)}
                aria-pressed={showOriginalArt}
                className="absolute bottom-3 right-3 rounded-lg bg-canvas/85 hover:bg-surface-elevated border border-white/15 px-3 py-1.5 text-xs font-semibold text-ink-primary backdrop-blur-sm transition-colors cursor-pointer"
              >
                {showOriginalArt ? "Matrix ASCII" : "View original"}
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 px-1">
              <p className="text-xs sm:text-sm text-ink-secondary">
                See the pattern beneath the surface — inspect every turning point after the clock stops.
              </p>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
