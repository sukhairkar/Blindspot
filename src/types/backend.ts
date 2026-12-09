import type {
  AnalyzedMove,
  Classification,
  EngineLine,
  GameReview,
  PlayerSummary,
  ReviewSettings,
} from "../types";

export type {
  AnalyzedMove,
  Classification,
  EngineLine,
  GameReview,
  PlayerSummary,
  ReviewSettings,
};

export type AnalysisDepth = 12 | 16 | 20;
export type MultiPvCount = 1 | 2 | 3 | 4 | 5;

/** Always normalized to White's perspective (+ = White advantage, - = Black advantage). */
export interface PerspectiveEval {
  cp: number | null;
  mate: number | null;
  /** Optional Stockfish WDL per mille normalized to White: [whiteWin, draw, blackWin]. */
  wdl?: [number, number, number];
}

/** Raw UCI score reported directly by Stockfish (relative to side-to-move). */
export interface RawUciScore {
  type: "cp" | "mate";
  value: number;
}

export interface RawEngineLine {
  multipv: number;
  depth: number;
  seldepth?: number;
  nodes?: number;
  nps?: number;
  score: RawUciScore;
  wdl?: [number, number, number];
  pvUci: string[];
}

export interface EngineLineInternal {
  rank: number;
  evalCp: number | null;
  mate: number | null;
  wdl?: [number, number, number];
  uciMoves: string[];
  sanMoves: string[];
}

export interface PositionAnalysis {
  fen: string;
  depth: number;
  bestMoveUci: string;
  lines: EngineLineInternal[];
}

export interface EngineAnalyzeOptions {
  depth: number;
  multiPv: MultiPvCount;
  signal?: AbortSignal;
  /** Optional per-position time cap in milliseconds (`go depth D movetime T`). */
  movetimeMs?: number;
}

export type EngineMode = "native" | "full-nnue-wasm" | "lite-wasm";

export type BotSideChoice = "w" | "b" | "random";

export type BotTierId = "blitz-max" | "hardest" | "extreme";

export interface BotMoveResult {
  uci: string;
  san: string;
  from: string;
  to: string;
  promotion?: string;
  fenAfter: string;
  eval: PerspectiveEval;
  depth: number;
}

export interface GameHeaders {
  white: string;
  black: string;
  whiteElo?: number;
  blackElo?: number;
  result: string;
  event?: string;
  site?: string;
  date?: string;
  timeControl?: string;
  eco?: string;
  opening?: string;
}

export interface ParsedMove {
  ply: number;
  moveNumber: number;
  san: string;
  uci: string;
  color: "w" | "b";
  from: string;
  to: string;
  piece: string;
  captured?: string;
  promotion?: string;
  fenBefore: string;
  fenAfter: string;
}

export interface ParsedGame {
  pgn: string;
  pgnHash: string;
  startFen: string;
  headers: GameHeaders;
  moves: ParsedMove[];
}

export type ImportPlatform = "chesscom" | "lichess";

export interface RemoteGameSummary {
  id: string;
  platform: ImportPlatform;
  url?: string;
  white: { name: string; rating?: number; avatarUrl?: string };
  black: { name: string; rating?: number; avatarUrl?: string };
  result: string;
  timeControl: string;
  date: string;
  opening?: string;
  movesCount: number;
  pgn: string;
}

export interface OpeningEntry {
  eco: string;
  name: string;
  pgn?: string;
}

export interface OpeningMatchResult {
  eco: string | null;
  name: string | null;
  lastBookPly: number;
  leftBookBy: "w" | "b" | null;
  bookPlyNames: Record<number, { eco: string; name: string }>;
}

export interface MoveClassificationInput {
  ply: number;
  san: string;
  uci: string;
  color: "w" | "b";
  fenBefore: string;
  fenAfter: string;
  bestMoveUci: string;
  evalBeforeBest: PerspectiveEval;
  evalBeforeSecondBest: PerspectiveEval | null;
  evalAfterPlayed: PerspectiveEval;
  prevOpponentWinDrop: number;
  prevOpponentClassification: Classification | null;
  isBookMove: boolean;
}

export interface MoveClassificationOutput {
  classification: Classification;
  winPctBefore: number;
  winPctAfter: number;
  winPercentDrop: number;
  moveAccuracy: number;
  isKeyMoment: boolean;
}

export interface RatingEstimate {
  elo: number;
  isEstimate: true;
  basis: string;
  disclaimer: string;
}

export type TacticalMotifType =
  | "missed_mate"
  | "mate_threat_allowed"
  | "lost_material"
  | "hanging_piece"
  | "fork"
  | "pin_or_skewer"
  | "missed_capture"
  | "missed_check";

export interface TacticalMotif {
  type: TacticalMotifType;
  severity: number;
  description: string;
  piece?: string;
  targetSquare?: string;
  materialDiff?: number;
  refutationSan?: string[];
}

export interface CoachExplanationInput {
  ply: number;
  san: string;
  uci: string;
  color: "w" | "b";
  fenBefore: string;
  fenAfter: string;
  classification: Classification;
  bestMoveSan: string;
  bestMoveUci: string;
  bestLineSan: string[];
  refutationLineSan: string[];
  refutationLineUci: string[];
  evalBefore: PerspectiveEval;
  evalAfter: PerspectiveEval;
  winPercentDrop: number;
}

export interface CoachExplanationResult {
  text: string;
  motifs: TacticalMotif[];
}

export interface AnalysisProgress {
  phase: "cache" | "book" | "engine" | "classify" | "done";
  currentMove: number;
  totalMoves: number;
  percent: number;
  message: string;
}

export interface CachedGameAnalysis {
  cacheKey: string;
  pgnHash: string;
  depth: AnalysisDepth;
  multiPv: MultiPvCount;
  createdAt: number;
  positions: Record<string, PositionAnalysis>;
}

export interface RetryMoveResult {
  isLegal: boolean;
  isBest: boolean;
  isAcceptable: boolean;
  playedUci: string;
  playedSan?: string;
  bestMoveSan: string;
  bestMoveUci: string;
  feedback: string;
}

export interface ExtendedGameReview extends GameReview {
  pgnHash: string;
  openingEco?: string;
  openingName?: string;
  leftBookAtPly: number;
  leftBookBy: "w" | "b" | null;
  depth: AnalysisDepth;
  multiPv: MultiPvCount;
  ratingDisclaimer: string;
}
