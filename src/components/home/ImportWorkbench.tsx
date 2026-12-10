import { useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, ClipboardPaste, FileUp, History, Search, Sparkles, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cta, Pills, SpotlightCard } from "@/components/fx";
import { useReview } from "@/data/useReview";
import { importChessComGames, importLichessGames } from "@/state/reviewService";
import { useApp } from "@/store/app";
import type { RemoteGameSummary } from "@/types/backend";
import { SAMPLE_PGN } from "@/mock/samplePgn";
import { cn } from "@/lib/utils";

type Tab = "paste" | "chesscom" | "lichess" | "upload";

function ErrorBanner({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <motion.div
      role="alert"
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="mb-3 grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2 rounded-xl border border-coral/40 bg-coral/10 p-3 text-sm"
    >
      <AlertTriangle className="mt-0.5 size-4 text-coral" />
      <span className="min-w-0">{message}</span>
      <button type="button" aria-label="Dismiss error" onClick={onClose} className="text-muted-foreground hover:text-foreground">
        <X className="size-4" />
      </button>
    </motion.div>
  );
}

function GamePicker({ site, onAnalyze }: { site: "chesscom" | "lichess"; onAnalyze: (pgn: string) => void }) {
  const savedUsers = useApp((s) => s.savedUsernames[site]);
  const rememberUsername = useApp((s) => s.rememberUsername);
  const removeSavedUsername = useApp((s) => s.removeSavedUsername);

  const [user, setUser] = useState(() => savedUsers[0] ?? "");
  const [state, setState] = useState<
    { kind: "idle" } | { kind: "loading" } | { kind: "error"; message: string } | { kind: "done"; games: RemoteGameSummary[] }
  >({ kind: "idle" });
  const requestIdRef = useRef(0);
  const initialAutoLoadedRef = useRef(false);
  const name = site === "chesscom" ? "Chess.com" : "Lichess";

  const search = useCallback(
    async (usernameOverride?: string) => {
      const target = (usernameOverride ?? user).trim();
      if (!target) return;
      const reqId = ++requestIdRef.current;
      setState({ kind: "loading" });
      try {
        const games =
          site === "chesscom"
            ? await importChessComGames(target, 20)
            : await importLichessGames(target, 20);
        if (requestIdRef.current !== reqId) return;
        if (games.length === 0) {
          setState({ kind: "error", message: `No recent standard games found for "${target}".` });
          return;
        }
        rememberUsername(site, target);
        setState({ kind: "done", games });
      } catch (e) {
        if (requestIdRef.current !== reqId) return;
        setState({ kind: "error", message: e instanceof Error ? e.message : "Couldn't load games." });
      }
    },
    [rememberUsername, site, user],
  );

  useEffect(() => {
    if (initialAutoLoadedRef.current) return;
    const initialUser = savedUsers[0]?.trim();
    if (!initialUser) return;
    initialAutoLoadedRef.current = true;
    void search(initialUser);
  }, [savedUsers, search]);

  return (
    <div>
      <form
        className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void search();
        }}
      >
        <label className="relative block min-w-0">
          <span className="sr-only">{name} username</span>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={user}
            onChange={(e) => setUser(e.target.value)}
            placeholder={`${name} username`}
            autoComplete="username"
            className="h-11 w-full rounded-full border border-input bg-background/60 pr-4 pl-10 text-sm outline-hidden transition-shadow placeholder:text-muted-foreground focus:border-emerald focus:shadow-[var(--glow-emerald)]"
          />
        </label>
        <button type="submit" disabled={!user.trim() || state.kind === "loading"} className={cta("ghost")}>
          Find games
        </button>
      </form>

      {savedUsers.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5" aria-label={`Recent ${name} usernames`}>
          <span className="inline-flex items-center gap-1 pr-1 text-[11px] text-muted-foreground">
            <History className="size-3" /> Recent:
          </span>
          {savedUsers.map((savedName) => {
            const active = savedName.toLowerCase() === user.trim().toLowerCase();
            return (
              <span
                key={savedName}
                className={cn(
                  "inline-flex items-center rounded-full border text-xs transition-colors",
                  active
                    ? "border-emerald/50 bg-emerald/15 text-emerald"
                    : "border-border bg-foreground/5 text-muted-foreground hover:border-foreground/30 hover:text-foreground",
                )}
              >
                <button
                  type="button"
                  onClick={() => {
                    setUser(savedName);
                    void search(savedName);
                  }}
                  className="py-1 pr-1.5 pl-2.5 font-medium"
                >
                  {savedName}
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${savedName} from recent ${name} usernames`}
                  onClick={() => removeSavedUsername(site, savedName)}
                  className="rounded-r-full py-1 pr-2 pl-0.5 opacity-60 transition-opacity hover:opacity-100"
                >
                  <X className="size-3" />
                </button>
              </span>
            );
          })}
        </div>
      )}

      <div
        className={cn(
          "mt-3 overflow-y-auto pr-1",
          savedUsers.length > 0 ? "h-[15.5rem] lg:h-[20.5rem]" : "h-[17.5rem] lg:h-[22.5rem]",
        )}
      >
        <AnimatePresence>
          {state.kind === "error" && (
            <ErrorBanner message={state.message} onClose={() => setState({ kind: "idle" })} />
          )}
        </AnimatePresence>
        {state.kind === "idle" && (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-sm text-muted-foreground">
            <Search className="size-6 opacity-60" />
            Enter a {name} username to fetch recent games.
          </div>
        )}
        {state.kind === "loading" && (
          <ul aria-label="Loading games" className="space-y-2">
            {[0, 1, 2, 3].map((i) => (
              <li key={i} className="h-[4.25rem] animate-pulse rounded-xl border border-border bg-foreground/5" style={{ animationDelay: `${i * 120}ms` }} />
            ))}
          </ul>
        )}
        {state.kind === "done" && (
          <motion.ul
            className="space-y-2"
            initial="hidden"
            animate="show"
            variants={{ show: { transition: { staggerChildren: 0.04 } } }}
          >
            {state.games.map((g) => (
              <motion.li
                key={g.id}
                variants={{ hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } }}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border bg-foreground/[0.03] p-3 transition-colors hover:border-emerald/50"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold">
                    {g.white.name}{" "}
                    {g.white.rating !== undefined && (
                      <span className="font-normal text-muted-foreground">({g.white.rating})</span>
                    )}
                    <span className="mx-1.5 text-muted-foreground">vs</span>
                    {g.black.name}{" "}
                    {g.black.rating !== undefined && (
                      <span className="font-normal text-muted-foreground">({g.black.rating})</span>
                    )}
                  </div>
                  <div className="truncate text-xs text-muted-foreground">
                    {g.opening ? `${g.opening} · ` : ""}
                    {g.timeControl} · {g.date} ·{" "}
                    <span className="font-mono text-foreground/80">{g.result}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onAnalyze(g.pgn)}
                  aria-label={`Analyze ${g.white.name} vs ${g.black.name}, ${g.date}`}
                  className="h-9 shrink-0 rounded-full bg-emerald/15 px-4 text-xs font-semibold text-emerald transition-colors hover:bg-emerald hover:text-primary-foreground"
                >
                  Analyze
                </button>
              </motion.li>
            ))}
          </motion.ul>
        )}
      </div>
    </div>
  );
}

export function ImportWorkbench() {
  const [tab, setTab] = useState<Tab>("paste");
  const [pgn, setPgn] = useState("");
  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const { analyzePgn, error, clearError } = useReview();
  const navigate = useNavigate();

  function analyze(text: string) {
    if (analyzePgn(text)) void navigate({ to: "/analyze" });
  }

  async function readFile(file: File | undefined) {
    if (!file) return;
    setFileName(file.name);
    analyze(await file.text());
  }

  return (
    <SpotlightCard beam tone="emerald" className="h-full p-5 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold">Import a game</h2>
        <span className="rounded-full border border-border px-2.5 py-1 font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
          Workbench
        </span>
      </div>
      <Pills
        label="Import source"
        value={tab}
        onChange={(t) => {
          setTab(t);
          clearError();
        }}
        className="mb-4 w-full"
        size="sm"
        options={[
          { value: "paste", label: "Paste PGN" },
          { value: "chesscom", label: "Chess.com" },
          { value: "lichess", label: "Lichess" },
          { value: "upload", label: "Upload" },
        ]}
      />
      <AnimatePresence>{error && <ErrorBanner message={error} onClose={clearError} />}</AnimatePresence>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.18 }}
        >
          {tab === "paste" && (
            <div>
              <label className="block">
                <span className="sr-only">PGN text</span>
                <textarea
                  value={pgn}
                  onChange={(e) => setPgn(e.target.value)}
                  spellCheck={false}
                  placeholder={'[White "You"]\n[Black "Opponent"]\n\n1. e4 e5 2. Nf3 Nc6 ...'}
                  className="h-52 w-full resize-none lg:h-[22rem] rounded-2xl border border-input bg-background/70 p-4 font-mono text-xs leading-relaxed outline-hidden transition-shadow placeholder:text-muted-foreground/60 focus:border-emerald focus:shadow-[var(--glow-emerald)]"
                />
              </label>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => setPgn(SAMPLE_PGN)} className={cn(cta("ghost"), "h-10 px-4")}>
                  <ClipboardPaste className="size-4" /> Load sample
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPgn("");
                    clearError();
                  }}
                  disabled={!pgn}
                  className={cn(cta("ghost"), "h-10 px-4")}
                >
                  <Trash2 className="size-4" /> Clear
                </button>
                <button
                  type="button"
                  onClick={() => analyze(pgn)}
                  disabled={!pgn.trim()}
                  className={cn(cta("emerald"), "ml-auto")}
                >
                  <Sparkles className="size-4" /> Analyze
                </button>
              </div>
            </div>
          )}
          {tab === "chesscom" && <GamePicker site="chesscom" onAnalyze={analyze} />}
          {tab === "lichess" && <GamePicker site="lichess" onAnalyze={analyze} />}
          {tab === "upload" && (
            <div>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  void readFile(e.dataTransfer.files[0]);
                }}
                className={cn(
                  "flex h-64 w-full flex-col lg:h-[26rem] items-center justify-center gap-3 rounded-2xl border-2 border-dashed text-center transition-all",
                  dragging
                    ? "scale-[1.01] border-emerald bg-emerald/10 shadow-[var(--glow-emerald)]"
                    : "border-input bg-background/50 hover:border-emerald/60 hover:bg-emerald/5",
                )}
              >
                <motion.span
                  animate={{ y: dragging ? -6 : [0, -5, 0] }}
                  transition={dragging ? { type: "spring" } : { duration: 2.4, repeat: Infinity }}
                  className="flex size-14 items-center justify-center rounded-2xl bg-emerald/15 text-emerald"
                >
                  <FileUp className="size-6" />
                </motion.span>
                <span className="text-sm font-semibold">Drop a .pgn file here</span>
                <span className="text-xs text-muted-foreground">{fileName ?? "or click to choose one from your device"}</span>
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".pgn,text/plain"
                aria-label="Upload a PGN file"
                className="sr-only"
                onChange={(e) => {
                  void readFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </SpotlightCard>
  );
}
