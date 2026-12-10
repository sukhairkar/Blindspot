import { create } from "zustand";
import type { CoachId } from "@/coach/coaches";

export type BoardThemeId = "emerald" | "walnut" | "glacier" | "slate";
export type PieceStyleId = "classic" | "brass" | "neon";
export type RemoteSite = "chesscom" | "lichess";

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
  coachInBot: boolean;
  sound: boolean;
  boardTheme: BoardThemeId;
  pieceStyle: PieceStyleId;
};

export type SavedUsernames = Record<RemoteSite, string[]>;

const SETTINGS_STORAGE_KEY = "blindspot:settings";
const USERNAMES_STORAGE_KEY = "blindspot:recent-users";
const COACH_STORAGE_KEY = "blindspot:coach";
const MAX_SAVED_USERNAMES = 5;

export const DEFAULT_SETTINGS: Settings = {
  depth: 16,
  lines: 3,
  arrows: true,
  coach: true,
  coachInBot: true,
  sound: true,
  boardTheme: "emerald",
  pieceStyle: "classic",
};

const EMPTY_USERNAMES: SavedUsernames = {
  chesscom: [],
  lichess: [],
};

function readStorage<T>(key: string): T | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: unknown): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

function loadSettings(): Settings {
  const saved = readStorage<Partial<Settings>>(SETTINGS_STORAGE_KEY);
  if (!saved || typeof saved !== "object") return DEFAULT_SETTINGS;

  const depth = saved.depth === 12 || saved.depth === 16 || saved.depth === 20 ? saved.depth : DEFAULT_SETTINGS.depth;
  const lines =
    typeof saved.lines === "number" && Number.isInteger(saved.lines) && saved.lines >= 1 && saved.lines <= 5
      ? saved.lines
      : DEFAULT_SETTINGS.lines;
  const boardTheme =
    typeof saved.boardTheme === "string" && saved.boardTheme in BOARD_THEMES
      ? (saved.boardTheme as BoardThemeId)
      : DEFAULT_SETTINGS.boardTheme;
  const pieceStyle =
    typeof saved.pieceStyle === "string" && saved.pieceStyle in PIECE_STYLES
      ? (saved.pieceStyle as PieceStyleId)
      : DEFAULT_SETTINGS.pieceStyle;

  return {
    depth,
    lines,
    arrows: typeof saved.arrows === "boolean" ? saved.arrows : DEFAULT_SETTINGS.arrows,
    coach: typeof saved.coach === "boolean" ? saved.coach : DEFAULT_SETTINGS.coach,
    coachInBot: typeof saved.coachInBot === "boolean" ? saved.coachInBot : DEFAULT_SETTINGS.coachInBot,
    sound: typeof saved.sound === "boolean" ? saved.sound : DEFAULT_SETTINGS.sound,
    boardTheme,
    pieceStyle,
  };
}

function loadCoachId(): CoachId {
  const saved = readStorage<string>(COACH_STORAGE_KEY);
  return saved === "rei" ? "rei" : "klara";
}

function sanitizeUserList(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of list) {
    if (typeof item !== "string") continue;
    const clean = item.trim();
    if (!clean) continue;
    const lower = clean.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    out.push(clean);
    if (out.length >= MAX_SAVED_USERNAMES) break;
  }
  return out;
}

function loadSavedUsernames(): SavedUsernames {
  const saved = readStorage<Partial<SavedUsernames>>(USERNAMES_STORAGE_KEY);
  if (!saved || typeof saved !== "object") return EMPTY_USERNAMES;
  return {
    chesscom: sanitizeUserList(saved.chesscom),
    lichess: sanitizeUserList(saved.lichess),
  };
}

type AppState = {
  settings: Settings;
  setSettings: (patch: Partial<Settings>) => void;
  coachId: CoachId;
  setCoachId: (id: CoachId) => void;
  coachPickerOpen: boolean;
  setCoachPickerOpen: (v: boolean) => void;
  savedUsernames: SavedUsernames;
  rememberUsername: (site: RemoteSite, username: string) => void;
  removeSavedUsername: (site: RemoteSite, username: string) => void;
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
  settings: loadSettings(),
  setSettings: (patch) =>
    set((s) => {
      const next = { ...s.settings, ...patch };
      writeStorage(SETTINGS_STORAGE_KEY, next);
      return { settings: next };
    }),
  coachId: loadCoachId(),
  setCoachId: (id) => {
    writeStorage(COACH_STORAGE_KEY, id);
    set({ coachId: id });
  },
  coachPickerOpen: false,
  setCoachPickerOpen: (v) => set({ coachPickerOpen: v }),
  savedUsernames: loadSavedUsernames(),
  rememberUsername: (site, username) =>
    set((s) => {
      const clean = username.trim();
      if (!clean) return s;
      const filtered = s.savedUsernames[site].filter(
        (existing) => existing.toLowerCase() !== clean.toLowerCase()
      );
      const nextSiteList = [clean, ...filtered].slice(0, MAX_SAVED_USERNAMES);
      const next: SavedUsernames = {
        ...s.savedUsernames,
        [site]: nextSiteList,
      };
      writeStorage(USERNAMES_STORAGE_KEY, next);
      return { savedUsernames: next };
    }),
  removeSavedUsername: (site, username) =>
    set((s) => {
      const lower = username.trim().toLowerCase();
      const next: SavedUsernames = {
        ...s.savedUsernames,
        [site]: s.savedUsernames[site].filter((u) => u.toLowerCase() !== lower),
      };
      writeStorage(USERNAMES_STORAGE_KEY, next);
      return { savedUsernames: next };
    }),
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
