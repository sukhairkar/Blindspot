import { Link, useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  Bot,
  FlipVertical2,
  History,
  Keyboard,
  ListOrdered,
  Menu,
  Plus,
  Settings as SettingsIcon,
  X,
  Zap,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { Emblem, Pills, Wordmark } from "@/components/fx";
import { getCoach } from "@/coach/coaches";
import { Switch } from "@/components/ui/switch";
import { useReview } from "@/data/useReview";
import { cn } from "@/lib/utils";
import { useApp } from "@/store/app";

type Active = "summary" | "moves" | "play";

const itemClass = (active: boolean) =>
  cn(
    "relative grid h-10 w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-3 text-left text-sm font-medium transition-colors",
    active ? "text-foreground" : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
  );

function ActiveGlow() {
  return (
    <motion.span
      layoutId="rail-active"
      className="absolute inset-0 rounded-xl border border-emerald/40 bg-emerald/12"
      transition={{ type: "spring", stiffness: 420, damping: 36 }}
    />
  );
}

function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="relative rounded border border-border bg-background px-1.5 font-mono text-[10px] text-muted-foreground">{children}</kbd>;
}

function Rail({ active, onNavigate }: { active: Active; onNavigate: () => void }) {
  const app = useApp();
  const { review, recents, openRecent, reviewId } = useReview();
  const navigate = useNavigate();
  const keyCount = review?.moves.filter((m) => m.isKeyMoment).length ?? 0;

  return (
    <nav aria-label="Workspace" className="flex h-full flex-col gap-1 overflow-y-auto p-3">
      <Link to="/" className="mb-3 flex items-center gap-2.5 px-2 pt-1" aria-label="Blindspot home" onClick={onNavigate}>
        <Emblem size={32} />
        <Wordmark />
      </Link>

      <Link
        to="/"
        onClick={onNavigate}
        className="mb-2 flex h-10 items-center justify-center gap-2 rounded-xl border border-dashed border-emerald/50 text-sm font-semibold text-emerald transition-colors hover:bg-emerald/10"
      >
        <Plus className="size-4" /> Analyze New Game
      </Link>

      <Link to="/review" search={{ view: "summary" }} onClick={onNavigate} className={itemClass(active === "summary")} aria-current={active === "summary" ? "page" : undefined}>
        {active === "summary" && <ActiveGlow />}
        <BarChart3 className="relative size-4" /> <span className="relative truncate">Summary</span>
      </Link>
      <Link to="/review" search={{ view: "moves" }} onClick={onNavigate} className={itemClass(active === "moves")} aria-current={active === "moves" ? "page" : undefined}>
        {active === "moves" && <ActiveGlow />}
        <ListOrdered className="relative size-4" /> <span className="relative truncate">Move Review</span>
      </Link>
      <Link to="/play" onClick={onNavigate} className={itemClass(active === "play")} aria-current={active === "play" ? "page" : undefined}>
        {active === "play" && <ActiveGlow />}
        <Bot className="relative size-4" /> <span className="relative truncate">Play Max Bot</span>
      </Link>

      <div className="mt-4 mb-1 px-3 font-mono text-[10px] tracking-widest text-muted-foreground uppercase">Board</div>
      <div className="px-1">
        <Pills
          label="Perspective"
          size="sm"
          className="w-full"
          value={app.perspective}
          onChange={app.setPerspective}
          options={[
            { value: "w", label: "White" },
            { value: "b", label: "Black" },
          ]}
        />
      </div>
      <label className={cn(itemClass(false), "cursor-pointer")}>
        <Zap className="size-4" />
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate">Key Moments</span>
          <span className="shrink-0 rounded-full bg-brass/20 px-1.5 text-[10px] font-bold text-brass tabular-nums">{keyCount}</span>
        </span>
        <Switch aria-label="Key moments only" checked={app.keyMomentsOnly} onCheckedChange={app.toggleKeyMoments} />
      </label>
      <button type="button" className={itemClass(false)} onClick={app.toggleFlip}>
        <FlipVertical2 className="size-4" /> <span className="truncate">Flip Board</span> <Kbd>F</Kbd>
      </button>

      <div className="mt-4 mb-1 flex items-center gap-2 px-3 font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
        <History className="size-3" /> Recent games
      </div>
      {recents.length === 0 ? (
        <p className="px-3 text-xs text-muted-foreground">Games you analyze show up here.</p>
      ) : (
        <ul className="space-y-0.5">
          {recents.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => {
                  onNavigate();
                  if (r.id === reviewId) {
                    void navigate({ to: "/review", search: { view: "summary" } });
                  } else {
                    openRecent(r.id);
                    void navigate({ to: "/analyze" });
                  }
                }}
                className={cn(itemClass(false), "h-auto grid-cols-[minmax(0,1fr)_auto] py-2", r.id === reviewId && "text-foreground")}
              >
                <span className="truncate text-xs">{r.title}</span>
                <span className="font-mono text-[10px]">{r.result}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-auto pt-4">
        <button
          type="button"
          className={itemClass(false)}
          onClick={() => app.setCoachPickerOpen(true)}
        >
          <img
            src={getCoach(app.coachId).avatarUrl}
            alt={getCoach(app.coachId).name}
            className="size-4 rounded-full object-cover"
          />
          <span className="truncate">Coach: {getCoach(app.coachId).name}</span>
        </button>
        <button type="button" className={itemClass(false)} onClick={() => app.setShortcutsOpen(true)}>
          <Keyboard className="size-4" /> <span className="truncate">Keyboard Shortcuts</span> <Kbd>?</Kbd>
        </button>
        <button type="button" className={itemClass(false)} onClick={() => app.setSettingsOpen(true)}>
          <SettingsIcon className="size-4" /> <span className="truncate">Settings</span>
        </button>
      </div>
    </nav>
  );
}

export function Shell({ active, children }: { active: Active; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative min-h-dvh">
      <div aria-hidden className="ambient pointer-events-none fixed inset-0" />
      <div aria-hidden className="grain pointer-events-none fixed inset-0" />

      <aside className="glass fixed inset-y-3 left-3 z-30 hidden w-60 rounded-3xl lg:block">
        <Rail active={active} onNavigate={() => {}} />
      </aside>

      <header className="glass sticky top-0 z-30 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 border-x-0 border-t-0 px-3 py-2 lg:hidden">
        <button
          type="button"
          aria-label="Open menu"
          aria-expanded={open}
          onClick={() => setOpen(true)}
          className="flex size-10 items-center justify-center rounded-xl border border-border bg-foreground/5"
        >
          <Menu className="size-5" />
        </button>
        <div className="flex min-w-0 items-center gap-2">
          <Emblem size={28} animated={false} />
          <Wordmark className="truncate text-lg" />
        </div>
      </header>

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              className="fixed inset-0 z-40 bg-background/70 backdrop-blur-sm lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
            />
            <motion.aside
              role="dialog"
              aria-label="Menu"
              className="glass fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] rounded-r-3xl lg:hidden"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 380, damping: 38 }}
            >
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setOpen(false)}
                className="absolute top-3 right-3 z-10 flex size-9 items-center justify-center rounded-xl border border-border bg-foreground/5"
              >
                <X className="size-4" />
              </button>
              <Rail active={active} onNavigate={() => setOpen(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className="relative p-3 lg:pl-[16.5rem]">{children}</div>
    </div>
  );
}
