import { create } from "zustand";

export type BoardThemeId = "emerald" | "walnut" | "glacier" | "slate";
export type PieceStyleId = "classic" | "brass" | "neon";

export const BOARD_THEMES: Record<BoardThemeId, { name: string; light: string; dark: string }> = {
  emerald: { name: "Emerald", light: "#E9EDD0", dark: "#6F9A4B" },
  walnut: { name: "Walnut", light: "#EAD3A9", dark: "#A87545" },
  glacier: { name: "Glacier", light: "#DCE6EE", dark: "#5E87A6" },
  slate: { name: "Slate", light: "#C9CDD6", dark: "#565D6E" },
};

export const PIECE_STYLES: Record<PieceStyleId, { name: string; filter: string }> = {
  classic: { name: "Classic", filter: "drop-shadow(0 2px 2px rgba(0,0,0,.35))" },
  brass: { name: "Brass", filter: "sepia(.55) saturate(1.5) drop-shadow(0 2px 2px rgba(0,0,0,.4))" },
  neon: { name: "Neon", filter: "contrast(1.15) drop-shadow(0 0 5px rgba(129,182,76,.75))" },
};

export type Settings = {
  depth: 12 | 16 | 20;
  lines: number;
  arrows: boolean;
  coach: boolean;
  sound: boolean;
  boardTheme: BoardThemeId;
  pieceStyle: PieceStyleId;
};

type AppState = {
  settings: Settings;
  setSettings: (patch: Partial<Settings>) => void;
  settingsOpen: boolean;
  shortcutsOpen: boolean;
  setSettingsOpen: (v: boolean) => void;
  setShortcutsOpen: (v: boolean) => void;
  perspective: "w" | "b";
  setPerspective: (p: "w" | "b") => void;
  flipped: boolean;
  toggleFlip: () => void;
  keyMomentsOnly: boolean;
  toggleKeyMoments: () => void;
};

export const useApp = create<AppState>((set) => ({
  settings: {
    depth: 16,
    lines: 3,
    arrows: true,
    coach: true,
    sound: false,
    boardTheme: "emerald",
    pieceStyle: "classic",
  },
  setSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
  settingsOpen: false,
  shortcutsOpen: false,
  setSettingsOpen: (v) => set({ settingsOpen: v }),
  setShortcutsOpen: (v) => set({ shortcutsOpen: v }),
  perspective: "w",
  setPerspective: (p) => set({ perspective: p, flipped: false }),
  flipped: false,
  toggleFlip: () => set((s) => ({ flipped: !s.flipped })),
  keyMomentsOnly: false,
  toggleKeyMoments: () => set((s) => ({ keyMomentsOnly: !s.keyMomentsOnly })),
}));
