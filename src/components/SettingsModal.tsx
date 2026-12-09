import { useEffect } from "react";
import { X, Volume2, ArrowUpRight, MessageSquare, Palette } from "lucide-react";
import { useReviewStore } from "../store/useReviewStore";
import { BOARD_THEMES } from "../utils/chessHelpers";
import type { BoardThemeId, PieceSetId } from "../types";

const THEME_IDS: BoardThemeId[] = ["walnut", "olive", "slate", "obsidian"];
const PIECE_SETS: { id: PieceSetId; label: string }[] = [
  { id: "classic", label: "Classic" },
  { id: "neo", label: "Crisp Neo" },
  { id: "blindspot", label: "Warm Brass" },
];
const DEPTHS: (12 | 16 | 20)[] = [12, 16, 20];
const LINES: (1 | 2 | 3 | 4 | 5)[] = [1, 2, 3, 4, 5];

function ToggleRow({
  icon,
  label,
  description,
  checked,
  onToggle,
}: {
  icon: React.ReactNode;
  label: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 text-ink-secondary">{icon}</div>
        <div>
          <div className="text-sm font-medium text-ink-primary">{label}</div>
          <div className="text-xs text-ink-muted">{description}</div>
        </div>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={onToggle}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
          checked ? "bg-accent" : "bg-surface-hover"
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-ink-primary shadow transition-transform ${
            checked ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </button>
    </div>
  );
}

export function SettingsModal() {
  const open = useReviewStore((s) => s.settingsOpen);
  const setOpen = useReviewStore((s) => s.setSettingsOpen);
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-[2px] animate-backdrop-in"
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        className="relative z-10 w-full max-w-md rounded-2xl bg-surface border border-border-subtle shadow-[var(--shadow-popover)] overflow-hidden animate-panel-enter"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-border-subtle">
          <h2
            id="settings-modal-title"
            className="font-display font-bold text-base text-ink-primary"
          >
            Review Settings
          </h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1.5 rounded-lg text-ink-secondary hover:text-ink-primary hover:bg-surface-elevated transition-colors"
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[75dvh] overflow-y-auto">
          {/* Toggles */}
          <div className="divide-y divide-border-subtle/70">
            <ToggleRow
              icon={<ArrowUpRight className="w-4 h-4 text-accent" />}
              label="Best move arrows"
              description="Draw the engine's top move arrow on the board"
              checked={settings.showBestArrow}
              onToggle={() =>
                updateSettings({ showBestArrow: !settings.showBestArrow })
              }
            />
            <ToggleRow
              icon={<MessageSquare className="w-4 h-4 text-accent" />}
              label="Coach commentary"
              description="Display tactical explanations and tips"
              checked={settings.showCoachText}
              onToggle={() =>
                updateSettings({ showCoachText: !settings.showCoachText })
              }
            />
            <ToggleRow
              icon={<Volume2 className="w-4 h-4 text-accent" />}
              label="Board sound effects"
              description="Play audio cues for moves, captures, and retries"
              checked={settings.soundEnabled}
              onToggle={() =>
                updateSettings({ soundEnabled: !settings.soundEnabled })
              }
            />
          </div>

          {/* Board Theme */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-ink-secondary">
              <Palette className="w-3.5 h-3.5 text-accent" />
              <span>Board Theme</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {THEME_IDS.map((id) => {
                const theme = BOARD_THEMES[id];
                const active = settings.boardTheme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => updateSettings({ boardTheme: id })}
                    className={`flex items-center gap-2.5 rounded-xl px-3 py-2 border text-left transition-colors ${
                      active
                        ? "border-accent bg-accent/12 text-ink-primary"
                        : "border-border-subtle bg-surface-elevated text-ink-secondary hover:border-border-strong"
                    }`}
                  >
                    <div className="grid grid-cols-2 w-6 h-6 rounded overflow-hidden shrink-0 border border-border-strong">
                      <span style={{ backgroundColor: theme.light }} />
                      <span style={{ backgroundColor: theme.dark }} />
                      <span style={{ backgroundColor: theme.dark }} />
                      <span style={{ backgroundColor: theme.light }} />
                    </div>
                    <span className="text-xs font-medium">{theme.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Piece Set */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-ink-secondary">
              Piece Style
            </div>
            <div className="grid grid-cols-3 gap-2">
              {PIECE_SETS.map((p) => {
                const active = settings.pieceSet === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => updateSettings({ pieceSet: p.id })}
                    className={`py-2 px-2.5 rounded-xl text-xs font-semibold border transition-colors ${
                      active
                        ? "bg-accent text-accent-ink border-accent"
                        : "bg-surface-elevated text-ink-secondary border-border-subtle hover:border-border-strong"
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Engine Depth & Lines */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-ink-secondary">
                Depth
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {DEPTHS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => updateSettings({ depth: d })}
                    className={`py-1.5 rounded-lg font-mono text-xs font-semibold border ${
                      settings.depth === d
                        ? "bg-accent text-accent-ink border-accent"
                        : "bg-surface-elevated text-ink-secondary border-border-subtle"
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-ink-secondary">
                Lines
              </div>
              <div className="grid grid-cols-5 gap-1">
                {LINES.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => updateSettings({ multiPv: n })}
                    className={`py-1.5 rounded-lg font-mono text-xs font-semibold border ${
                      settings.multiPv === n
                        ? "bg-accent text-accent-ink border-accent"
                        : "bg-surface-elevated text-ink-secondary border-border-subtle"
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-border-subtle flex justify-end">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-xl bg-accent hover:bg-accent-hover text-accent-ink font-semibold text-xs px-5 py-2 transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
