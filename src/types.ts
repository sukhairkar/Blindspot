// Blindspot data contract. The UI is built strictly against these types;
// a real Stockfish backend only has to produce a `GameReview`.

import type { CoachId } from "./coach/coaches";

export type { CoachId };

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

export type EngineLine = {
  rank: number;
  evalCp: number | null;
  mate: number | null;
  san: string[];
};

export type AnalyzedMove = {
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
  lines: EngineLine[];
  coachText?: string;
  coachComments?: Record<CoachId, string>;
  openingName?: string;
  isKeyMoment: boolean;
};

export type PlayerSummary = {
  name: string;
  avatarUrl?: string;
  rating?: number;
  accuracy: number;
  gameRating: number;
  counts: Record<Classification, number>;
};

export type GameReview = {
  white: PlayerSummary;
  black: PlayerSummary;
  result: string;
  coachSummary: string;
  coachSummaries?: Record<CoachId, string>;
  moves: AnalyzedMove[];
};
