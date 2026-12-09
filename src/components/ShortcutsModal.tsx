import { useEffect } from "react";
import { X, Keyboard } from "lucide-react";
import { useReviewStore } from "../store/useReviewStore";

const SHORTCUTS = [
  { keys: ["←", "→"], label: "Previous / Next move" },
  { keys: ["Home", "End"], label: "Jump to start / end of game" },
  { keys: ["Space"], label: "Play or pause autoplay" },
  { keys: ["F"], label: "Flip board orientation" },
  { keys: ["K"], label: "Toggle Key Moments mode" },
  { keys: ["R"], label: "Retry current mistake / move" },
  { keys: ["B"], label: "Preview best move on board" },
  { keys: ["?"], label: "Open keyboard shortcuts" },
  { keys: ["Esc"], label: "Exit preview, retry, or modal" },
];

export function ShortcutsModal() {
  const open = useReviewStore((s) => s.shortcutsOpen);
  const setOpen = useReviewStore((s) => s.setShortcutsOpen);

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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-[2px] animate-backdrop-in"
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-title"
        className="relative z-10 w-full max-w-sm rounded-2xl bg-surface border border-border-subtle shadow-[var(--shadow-popover)] overflow-hidden animate-panel-enter"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-border-subtle">
          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-accent" />
            <h2
              id="shortcuts-title"
              className="font-display font-bold text-base text-ink-primary"
            >
              Keyboard Shortcuts
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1.5 rounded-lg text-ink-secondary hover:text-ink-primary hover:bg-surface-elevated transition-colors"
            aria-label="Close shortcuts help"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 divide-y divide-border-subtle/60">
          {SHORTCUTS.map((item) => (
            <div
              key={item.label}
              className="flex items-center justify-between gap-3 py-2.5 text-xs"
            >
              <span className="text-ink-secondary">{item.label}</span>
              <div className="flex items-center gap-1 shrink-0">
                {item.keys.map((k) => (
                  <kbd
                    key={k}
                    className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md bg-surface-elevated border border-border-strong text-ink-primary"
                  >
                    {k}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
