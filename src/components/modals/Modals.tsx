import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { COACH_LIST } from "@/coach/coaches";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Pills } from "@/components/fx";
import { cn } from "@/lib/utils";
import {
  clearAnalysisCache,
  getAnalysisCacheStats,
  type AnalysisCacheStats,
} from "@/storage/analysisCache";
import {
  BOARD_THEMES,
  PIECE_STYLES,
  useApp,
  type BoardThemeId,
  type PieceStyleId,
  type Settings,
} from "@/store/app";

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-3">
      <div className="min-w-0">
        <div className="text-sm font-medium">{label}</div>
        {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

export function SettingsModal() {
  const open = useApp((s) => s.settingsOpen);
  const setOpen = useApp((s) => s.setSettingsOpen);
  const settings = useApp((s) => s.settings);
  const set = useApp((s) => s.setSettings);
  const [cacheStats, setCacheStats] = useState<AnalysisCacheStats | null>(null);
  const [clearingCache, setClearingCache] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void getAnalysisCacheStats().then((stats) => {
      if (active) setCacheStats(stats);
    });
    return () => {
      active = false;
    };
  }, [open]);

  async function handleClearCache() {
    setClearingCache(true);
    try {
      await clearAnalysisCache();
      const stats = await getAnalysisCacheStats();
      setCacheStats(stats);
      toast.success("Cached game analyses cleared");
    } finally {
      setClearingCache(false);
    }
  }
  const toggles: { key: "arrows" | "coach" | "coachInBot" | "sound"; label: string; hint: string }[] = [
    { key: "arrows", label: "Best move arrows", hint: "Draw the engine's suggestion on the board" },
    { key: "coach", label: "Coach commentary", hint: "Show Klara or Rei's note on each move" },
    { key: "coachInBot", label: "Coach in Max Bot", hint: "Show live coach reactions while playing the bot" },
    { key: "sound", label: "Sound effects", hint: "Crisp board sounds for moves and captures" },
  ];
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="glass max-h-[90dvh] overflow-y-auto rounded-3xl sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Settings</DialogTitle>
          <DialogDescription>Engine options apply to the next game you analyze.</DialogDescription>
        </DialogHeader>
        <div className="divide-y divide-border">
          <Row label="Engine depth" hint="Deeper is slower but sees further">
            <Pills
              label="Engine depth"
              size="sm"
              value={String(settings.depth)}
              onChange={(v) => set({ depth: Number(v) as Settings["depth"] })}
              options={[12, 16, 20].map((d) => ({ value: String(d), label: String(d) }))}
            />
          </Row>
          <Row label="Engine lines" hint="How many candidate moves to show">
            <Pills
              label="Engine lines"
              size="sm"
              value={String(settings.lines)}
              onChange={(v) => set({ lines: Number(v) })}
              options={[1, 2, 3, 4, 5].map((d) => ({ value: String(d), label: String(d) }))}
            />
          </Row>
          {toggles.map((t) => (
            <Row key={t.key} label={t.label} hint={t.hint}>
              <Switch
                aria-label={t.label}
                checked={settings[t.key]}
                onCheckedChange={(v) => set({ [t.key]: v })}
              />
            </Row>
          ))}
          <div className="py-3">
            <div className="mb-2 text-sm font-medium">Board theme</div>
            <div className="grid grid-cols-4 gap-2">
              {(Object.keys(BOARD_THEMES) as BoardThemeId[]).map((id) => {
                const t = BOARD_THEMES[id];
                const active = settings.boardTheme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    aria-label={`${t.name} board theme`}
                    onClick={() => set({ boardTheme: id })}
                    className={cn(
                      "rounded-xl border p-1.5 text-xs transition-all",
                      active ? "border-emerald shadow-[var(--glow-emerald)]" : "border-border hover:border-foreground/30",
                    )}
                  >
                    <span
                      className="mb-1 block aspect-square rounded-lg"
                      style={{ background: `repeating-conic-gradient(${t.dark} 0 25%, ${t.light} 0 50%) 0 0 / 50% 50%` }}
                    />
                    {t.name}
                  </button>
                );
              })}
            </div>
          </div>
          <Row label="Piece style">
            <Pills
              label="Piece style"
              size="sm"
              value={settings.pieceStyle}
              onChange={(v) => set({ pieceStyle: v })}
              options={(Object.keys(PIECE_STYLES) as PieceStyleId[]).map((id) => ({
                value: id,
                label: PIECE_STYLES[id].name,
              }))}
            />
          </Row>
          <Row
            label="Local analysis cache"
            hint={
              cacheStats === null
                ? "Checking cached games…"
                : `${cacheStats.count} / ${cacheStats.maxEntries} games saved in browser`
            }
          >
            <button
              type="button"
              disabled={clearingCache || !cacheStats || cacheStats.count === 0}
              onClick={() => void handleClearCache()}
              className="rounded-xl border border-border bg-foreground/5 px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-foreground/30 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {clearingCache ? "Clearing…" : "Clear cache"}
            </button>
          </Row>
        </div>
      </DialogContent>
    </Dialog>
  );
}

const SHORTCUTS: [string, string][] = [
  ["← / →", "Previous / next move"],
  ["Home / End", "Jump to start / end"],
  ["Space", "Auto-play the game"],
  ["F", "Flip the board"],
  ["K", "Key moments only"],
  ["R", "Retry the current move"],
  ["B", "Preview the best move"],
  ["?", "Show this list"],
  ["Esc", "Back to the game"],
];

export function ShortcutsModal() {
  const open = useApp((s) => s.shortcutsOpen);
  const setOpen = useApp((s) => s.setShortcutsOpen);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="glass rounded-3xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Keyboard shortcuts</DialogTitle>
          <DialogDescription>Available while reviewing a game.</DialogDescription>
        </DialogHeader>
        <ul className="divide-y divide-border">
          {SHORTCUTS.map(([keys, what]) => (
            <li key={keys} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-2.5 text-sm">
              <span className="text-muted-foreground">{what}</span>
              <kbd className="rounded-md border border-border bg-background px-2 py-1 font-mono text-xs">{keys}</kbd>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

export function CoachPickerModal() {
  const open = useApp((s) => s.coachPickerOpen);
  const setOpen = useApp((s) => s.setCoachPickerOpen);
  const coachId = useApp((s) => s.coachId);
  const setCoachId = useApp((s) => s.setCoachId);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="glass max-h-[90dvh] overflow-y-auto rounded-3xl sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Choose your AI Coach</DialogTitle>
          <DialogDescription>
            Switch anytime—commentary updates immediately across Game Review and Max Bot.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          {COACH_LIST.map((c) => {
            const active = c.id === coachId;
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setCoachId(c.id);
                  setOpen(false);
                  toast.success(`Coach switched to ${c.name}`);
                }}
                className={cn(
                  "flex flex-col rounded-2xl border p-4 text-left transition-all",
                  active
                    ? "bg-foreground/[0.06]"
                    : "border-border bg-foreground/[0.02] hover:border-foreground/30",
                )}
                style={
                  active
                    ? { borderColor: c.accent, boxShadow: `0 0 28px -8px ${c.accent}` }
                    : undefined
                }
              >
                <div className="flex items-center gap-3">
                  <img
                    src={c.avatarUrl}
                    alt={c.name}
                    className="size-16 shrink-0 rounded-2xl border object-cover"
                    style={{ borderColor: `${c.accent}88` }}
                  />
                  <div className="min-w-0 grow">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-lg font-bold">{c.name}</span>
                      {active && (
                        <span
                          className="inline-flex size-5 items-center justify-center rounded-full text-background"
                          style={{ background: c.accent }}
                        >
                          <Check className="size-3.5" />
                        </span>
                      )}
                    </div>
                    <div className="font-mono text-[11px] text-muted-foreground">{c.role}</div>
                  </div>
                </div>
                <p className="mt-3 text-xs text-muted-foreground">{c.tagline}</p>
                <blockquote
                  className="mt-3 rounded-xl border border-border bg-background/60 p-2.5 text-xs leading-relaxed italic text-foreground/90"
                  style={{ borderLeftColor: c.accent, borderLeftWidth: 3 }}
                >
                  &ldquo;{c.sampleQuote}&rdquo;
                </blockquote>
              </button>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
