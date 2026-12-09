export type Classification =
  | "brilliant"
  | "great"
  | "best"
  | "excellent"
  | "good"
  | "book"
  | "inaccuracy"
  | "mistake"
  | "miss"
  | "blunder";

export interface EngineLine {
  rank: number;
  evalCp: number | null;
  mate: number | null;
  san: string[];
}

export interface AnalyzedMove {
  ply: number;
  san: string;
  uci: string;
  color: "w" | "b";
  fenBefore: string;
  fenAfter: string;
  classification: Classification;
  evalAfter: { cp: number | null; mate: number | null };
  bestMoveSan: string;
  bestMoveUci: string;
  lines: EngineLine[]; // top 3 from fenBefore
  coachText?: string; // explanation for inaccuracy/mistake/miss/blunder
  openingName?: string;
  isKeyMoment: boolean;
}

export interface PlayerSummary {
  name: string;
  avatarUrl?: string;
  rating?: number;
  accuracy: number;
  gameRating: number;
  counts: Record<Classification, number>;
}

export interface GameReview {
  white: PlayerSummary;
  black: PlayerSummary;
  result: string;
  coachSummary: string;
  moves: AnalyzedMove[];
}

// --- Frontend UI & Navigation Types ---

export type AppScreen = "home" | "analyzing" | "summary" | "review" | "bot";

export type ImportTab = "pgn" | "chesscom" | "lichess" | "upload";

export type ReviewAs = "w" | "b";

export type BoardThemeId = "walnut" | "slate" | "olive" | "obsidian";

export type PieceSetId = "classic" | "neo" | "blindspot";

export interface MockRemoteGame {
  id: string;
  platform: "chesscom" | "lichess";
  white: { name: string; rating: number };
  black: { name: string; rating: number };
  result: string;
  timeControl: string;
  date: string;
  opening: string;
  movesCount: number;
  pgn: string;
}

export interface ReviewSettings {
  depth: 12 | 16 | 20;
  multiPv: 1 | 2 | 3 | 4 | 5;
  showBestArrow: boolean;
  showCoachText: boolean;
  soundEnabled: boolean;
  boardTheme: BoardThemeId;
  pieceSet: PieceSetId;
}

export interface ToastItem {
  id: string;
  variant: "info" | "success" | "error";
  message: string;
}

export interface RecentGameEntry {
  id: string;
  sourceLabel: string;
  createdAt: string;
  review: GameReview;
}
