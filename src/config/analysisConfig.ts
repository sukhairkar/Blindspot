import type { Classification } from "../types";

export interface EloAnchor {
  accuracy: number;
  elo: number;
}

/**
 * Single source of truth for all tunable analysis constants, thresholds,
 * accuracy parameters, and performance rating anchors.
 */
export const ANALYSIS_CONFIG = {
  engine: {
    defaultDepth: 16 as 12 | 16 | 20,
    supportedDepths: [12, 16, 20] as const,
    defaultMultiPv: 3 as 1 | 2 | 3 | 4 | 5,
    minMultiPv: 1,
    maxMultiPv: 5,
    /** Max parallel Stockfish Web Workers spawned for game analysis */
    maxParallelWorkers: 6,
    /** Per-position time caps (ms) so complex positions never stall game analysis */
    movetimeByDepthMs: {
      12: 140,
      16: 420,
      20: 750,
    } as Record<12 | 16 | 20, number>,
    /** Fast pass settings for strictly-internal ECO opening book positions */
    bookPassDepth: 12 as 12 | 16 | 20,
    bookPassMovetimeMs: 40,
    /** Milliseconds before a single position search times out */
    positionTimeoutMs: 30_000,
  },

  winProbability: {
    /** Centipawn-to-win% sigmoid coefficient calibrated for Stockfish 19 normalized pawns */
    cpCoefficient: -0.0044,
    /** Blend weight for Stockfish WDL vs human-calibrated cp sigmoid (0..1) */
    wdlBlendWeight: 0.35,
    /** Synthetic centipawn base for mate ordering (10000 - mateDistance * 10) */
    mateBaseCp: 10_000,
    mateStepCp: 10,
  },

  accuracy: {
    /** Lichess per-move accuracy formula: A * exp(B * winPercentDrop) + C */
    multiplier: 103.1668,
    decayRate: -0.04354,
    offset: -3.1669,
    /** Sliding window size (in player moves) for volatility weighting */
    volatilityWindowSize: 4,
    volatilityFloor: 0.5,
    volatilityCap: 12.0,
    /** Minimum per-move accuracy used inside the harmonic mean to avoid 0-division */
    harmonicFloor: 1.0,
    /** Blend ratio between volatility-weighted mean and harmonic mean */
    volatilityWeight: 0.5,
    harmonicWeight: 0.5,
  },

  classification: {
    /** Max win% drop to still treat a non-PV1 move as Best (e.g., equal forced mates) */
    bestMaxWinLoss: 0.5,
    /** Excellent move maximum win% drop (Chess.com V2: <= 2%) */
    excellentMaxWinLoss: 2.0,
    /** Good move maximum win% drop (Chess.com V2: <= 5%) */
    goodMaxWinLoss: 5.0,
    /** Inaccuracy maximum win% drop (Chess.com V2: <= 10%) */
    inaccuracyMaxWinLoss: 10.0,
    /** Mistake maximum win% drop (Chess.com V2: <= 20%; above is Blunder) */
    mistakeMaxWinLoss: 20.0,

    /** Miss detection thresholds */
    miss: {
      /** Opponent's immediately preceding move must have lost at least this much win% */
      minOpponentWinLoss: 10.0,
      /** Mover's missed gain relative to best play */
      minMissedGain: 12.0,
      /** Mover's actual win% drop on the played move */
      minMoverWinLoss: 10.0,
    },

    /** Great move detection thresholds */
    great: {
      /** Maximum win% loss from best move allowed for a Great move */
      maxWinLoss: 1.5,
      /** Minimum win% gap between best move and 2nd-best move ("only good move") */
      minSecondBestGap: 15.0,
      /** Turnaround rule: mover was below this win% before and reaches >= turnaroundAfter */
      turnaroundBeforeMax: 45.0,
      turnaroundAfterMin: 52.0,
    },

    /** Brilliant move detection thresholds */
    brilliant: {
      /** Minimum material sacrificed in pawn units (3 = minor piece) */
      minSacrificePawns: 3,
      /** Maximum win% loss from best move allowed for a Brilliant sacrifice */
      maxWinLoss: 2.5,
      /** Mover must remain at least competitive (or improve a lost position) */
      minWinPctAfter: 45.0,
      /** Skip "brilliant" if mover was already crushing above this cp before the move */
      maxAlreadyWinningCp: 800,
    },

    /** Key-moment highlighting threshold */
    keyMomentMinSwingWinPct: 12.0,
    keyMomentClasses: [
      "brilliant",
      "great",
      "miss",
      "mistake",
      "blunder",
    ] as readonly Classification[],
  },

  ratingEstimate: {
    disclaimer:
      "Estimated single-game performance rating derived from accuracy; statistical approximation only.",
    /** Piecewise-linear anchor curve from player accuracy (0-100) to estimated Elo */
    anchors: [
      { accuracy: 0, elo: 200 },
      { accuracy: 50, elo: 500 },
      { accuracy: 62, elo: 800 },
      { accuracy: 72, elo: 1150 },
      { accuracy: 80, elo: 1500 },
      { accuracy: 87, elo: 1850 },
      { accuracy: 93, elo: 2250 },
      { accuracy: 98, elo: 2650 },
      { accuracy: 100, elo: 2900 },
    ] as readonly EloAnchor[],
    minElo: 200,
    maxElo: 3000,
  },

  coach: {
    /** Max plies of refutation PV inspected for tactical motifs */
    refutationLookaheadPlies: 6,
    /** Minimum material loss (in pawn units) to trigger lost_material motif */
    minMaterialLossPawns: 1,
    /** Retry mode: acceptable win% loss if user finds an alternative strong move */
    retryAcceptableMaxWinLoss: 2.0,
  },

  cache: {
    dbName: "blindspot-analysis-db",
    dbVersion: 5,
    storeName: "game-analyses",
    /** Max cached game analyses kept in IndexedDB (LRU eviction beyond cap). */
    maxEntries: 200,
  },
} as const;

export const PIECE_VALUES: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};
