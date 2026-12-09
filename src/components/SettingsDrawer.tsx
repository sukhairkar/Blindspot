import { useEffect } from "react";
import { X, Cpu, Layers } from "lucide-react";
import { useReviewStore } from "../store/useReviewStore";

const DEPTH_OPTIONS: { value: 12 | 16 | 20; label: string; note: string }[] = [
  { value: 12, label: "Depth 12", note: "Turbo scan (~1–2s)" },
  { value: 16, label: "Depth 16", note: "Balanced depth (~2–4s)" },
  { value: 20, label: "Depth 20", note: "Deep tactical check (~5–9s)" },
];

const LINE_OPTIONS: (1 | 2 | 3 | 4 | 5)[] = [1, 2, 3, 4, 5];

export function SettingsDrawer() {
  const open = useReviewStore((s) => s.settingsDrawerOpen);
  const setOpen = useReviewStore((s) => s.setSettingsDrawerOpen);
  const settings = useReviewStore((s) => s.settings);
  const updateSettings = useReviewStore((s) => s.updateSettings);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-[2px] animate-backdrop-in"
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        className="relative z-10 w-full max-w-sm bg-surface border-l border-border-subtle h-full flex flex-col shadow-[var(--shadow-popover)] animate-drawer-in"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-border-subtle">
          <div>
            <h2 id="drawer-title" className="font-display font-bold text-base text-ink-primary">
              Engine Settings
            </h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              Applied to your next game analysis
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-2 rounded-lg text-ink-secondary hover:text-ink-primary hover:bg-surface-elevated transition-colors"
            aria-label="Close engine settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-6 overflow-y-auto flex-1">
          <section aria-labelledby="depth-label">
            <div className="flex items-center gap-2 mb-3">
              <Cpu className="w-4 h-4 text-accent" />
              <h3 id="depth-label" className="text-sm font-semibold text-ink-primary">
                Engine Depth
              </h3>
            </div>
            <div className="space-y-2">
              {DEPTH_OPTIONS.map((opt) => {
                const selected = settings.depth === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => updateSettings({ depth: opt.value })}
                    className={`w-full flex items-center justify-between rounded-xl px-3.5 py-2.5 border text-left transition-colors ${
                      selected
                        ? "bg-accent/12 border-accent text-ink-primary"
                        : "bg-surface-elevated border-border-subtle text-ink-secondary hover:border-border-strong hover:text-ink-primary"
                    }`}
                  >
                    <div>
                      <div className="text-sm font-semibold">{opt.label}</div>
                      <div className="text-xs text-ink-muted">{opt.note}</div>
                    </div>
                    <span
                      className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                        selected ? "border-accent" : "border-border-strong"
                      }`}
                    >
                      {selected && <span className="w-2 h-2 rounded-full bg-accent" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section aria-labelledby="lines-label">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-accent" />
                <h3 id="lines-label" className="text-sm font-semibold text-ink-primary">
                  Engine Lines (MultiPV)
                </h3>
              </div>
              <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-surface-elevated text-ink-primary tabular-nums">
                {settings.multiPv} {settings.multiPv === 1 ? "line" : "lines"}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {LINE_OPTIONS.map((num) => {
                const active = settings.multiPv === num;
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => updateSettings({ multiPv: num })}
                    className={`py-2.5 rounded-xl font-mono text-sm font-semibold border transition-colors ${
                      active
                        ? "bg-accent text-accent-ink border-accent"
                        : "bg-surface-elevated text-ink-secondary border-border-subtle hover:border-border-strong hover:text-ink-primary"
                    }`}
                    aria-pressed={active}
                  >
                    {num}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-ink-muted mt-2.5 leading-relaxed">
              Shows up to {settings.multiPv} candidate continuations per position during review.
            </p>
          </section>
        </div>

        <div className="p-4 border-t border-border-subtle">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="w-full py-2.5 rounded-xl bg-accent hover:bg-accent-hover active:bg-accent-active text-accent-ink font-semibold text-sm transition-colors"
          >
            Done
          </button>
        </div>
      </aside>
    </div>
  );
}
